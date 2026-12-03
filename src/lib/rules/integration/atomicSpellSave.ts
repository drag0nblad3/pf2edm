import type {Combatant,SpellEntry,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionRequest,Json,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {planSpellCastDebit} from './spellCastDebit';
import type {CastExecutionSelection} from './spellCastResources';
import {validateSpellSaveOutcomes,resolveSpellSaveOutcome,applySpellOutcomeConditions} from './spellSaveOutcomes';
import {isImmuneToSpell,validateSpellImmunity,applySpellSaveImmunity} from './spellImmunity';
import {spellActionTraits,spellEffectImmunity,rollSpellDisruption} from './spellDisruption';
import {planAtomicSaveTargets,type SaveTargetChoice,type SaveTargetPlan} from './atomicSpellTargetPlan';
import type {SpellArea} from './spellTargeting';
import {resolveSpellDC,resolveSpellSave} from './spellChecks';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover,getTargetVisibilityState,hasCondition} from '../../combatEngine';
import {rollFormula} from '../../pf2eRules';
import {rollSpellDamagePackets} from '../../spellEffects';
import {parseDamageFormula} from '../resolution/damageFormula';
import {dieRollerFromRandom,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';
import {deduceSaveModFromHiddenSave,mergeBound,updateCombatantsWithEnemyIntel} from '../../enemyIntel';
import {equalJson} from '../core/predicates';

const costs=[1,2,3] as const;
type Cost=typeof costs[number];
type Route='direct'|'multi'|'area';
const routes:readonly Route[]=['direct','multi','area'];
const actionId=(cost:Cost,route:Route='direct')=>'spell:'+route+'-save:'+cost;
const source:RuleSource={id:'spell:direct-save',kind:'spell',name:'Cast a Spell (save resolver)'};
const registry=new RuleRegistry();
for(const route of routes)for(const cost of costs){
 const id=actionId(cost,route);
 registry.registerAction({id,source,automation:'automated',traits:{},
  costs:[{id:id+':actions',resource:'actions',amount:cost}],
  target:{min:route==='area'?0:1,max:route==='area'?0:route==='multi'?100:1,kind:route==='area'?'area':'creature'},
  effects:[{id:id+':resolve',type:'spell.save',data:{}}]});
}
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export function directSaveSpellRequest(id:string,selection:CastExecutionSelection,targetId:string):ActionRequest{
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost),targetIds:[targetId],choices:{optionKey:selection.optionKey,rank:selection.rank}};
}
export function batchSaveSpellRequest(id:string,selection:CastExecutionSelection,choice:SaveTargetChoice):ActionRequest{
 const common={id,actorId:selection.actorId,actionId:actionId(selection.actionCost,choice.kind==='area'?'area':'multi')};
 return choice.kind==='direct'?{...common,targetIds:[...choice.targetIds],choices:{optionKey:selection.optionKey,rank:selection.rank}}:
   {...common,targetIds:[],choices:{optionKey:selection.optionKey,rank:selection.rank,...(choice.aim?{aimX:choice.aim.x,aimY:choice.aim.y}:{})}};
}
function routeFor(request:ActionRequest){return routes.find(route=>costs.some(c=>actionId(c,route)===request.actionId));}
function selectionFor(request:ActionRequest):CastExecutionSelection|undefined{
 const route=routeFor(request),actionCost=costs.find(c=>route&&actionId(c,route)===request.actionId),key=request.choices?.optionKey,rank=request.choices?.rank;
 if(!actionCost||typeof key!=='string'||typeof rank!=='number'||Object.keys(request.choices??{}).some(k=>k!=='optionKey'&&k!=='rank'&&!(route==='area'&&['aimX','aimY'].includes(k))))return;
 return {actorId:request.actorId,optionKey:key,rank,actionCost};
}
function choiceFor(request:ActionRequest):SaveTargetChoice|undefined{
 const route=routeFor(request);
 if(route==='direct'||route==='multi')return {kind:'direct',targetIds:request.targetIds};
 if(route!=='area'||request.targetIds.length!==0)return;
 const x=request.choices?.aimX,y=request.choices?.aimY;
 if(x===undefined&&y===undefined)return {kind:'area'};
 if(typeof x!=='number'||typeof y!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return;
 return {kind:'area',aim:{x,y}};
}
const actorFor=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
function capabilityIssue(state:readonly Combatant[],selection:CastExecutionSelection,spell:SpellEntry,casterIndex:number,targets:SaveTargetPlan,g:StrikeGeometry):string|undefined{
 const caster=actorFor(state,selection.actorId);
 if(!caster||caster.side!=='pc')return 'Invalid player caster';
 if(g.turnOwnerId!==caster.id||caster.masterCombatantId||caster.companionKind)return 'Linked or off-turn casting not migrated';
 if(spell.manualOnly||spell.ruleStatus==='resolved'||!spell.saveType||!spell.saveOutcomes||spell.isSpellAttack||spell.lightEffect||spell.summonSubtype||spell.healFormula||!Array.isArray(spell.traits))return 'Unsupported direct save spell definition';
 // Retain all name-owned special handlers until explicitly migrated.
 const name=spell.name.toLowerCase();
 if(['heal','harm','lay on hands','heal animal','shield','guidance','bless','bane','sure strike','true strike','runic weapon','magic weapon','force barrage','magic missile','force bolt','soothe','hydraulic push'].includes(name)||name.includes('eidolon'))return 'Special spell handler not migrated';
 if(spell.rangeFt<=0||spell.traits.some(t=>['attack','flourish','finisher','stance'].includes(t.trim().toLowerCase())))return 'Unsupported spell action or range';
 const definitionIssue=validateSpellSaveOutcomes(spell,caster.level)??validateSpellImmunity(spell);
 if(definitionIssue)return definitionIssue;
 const sc=caster.spellcasters?.[casterIndex];
 if(!sc||!Number.isSafeInteger(sc.spellDC))return 'Verified caster DC unavailable';
 if(spell.damageFormula&&(!spell.damageType||!parseDamageFormula(spell.damageFormula))||spell.damageComponents?.some(c=>!parseDamageFormula(c.formula)||!c.type||c.category&&c.category!=='normal'&&c.category!=='precision'))return 'Unsupported damage formula or component';
 if(state.some(c=>c.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return 'Dynamic combat projections not migrated';
 if(caster.conditions.some(c=>['Hidden','Undetected','Confused','Fleeing','Sure Strike','Guidance'].includes(c.name)))return 'Caster action or check effects not migrated';
 if(spellActionTraits(spell).includes('manipulate')&&reactiveStrikeCandidates(caster,caster,state,'manipulate',(a,p)=>!checkLineAndCover(a.x,a.y,p.x,p.y,g.tileMap).blocked).length)return 'Casting reaction window not migrated';
 for(const recipient of targets.targets){
   const target=actorFor(state,recipient.id);
   if(!target||target.defeated||target.side!=='enemy')return 'Non-enemy recipient and initiative settlement not migrated';
   if(target.masterCombatantId||target.companionKind||state.some(c=>c.masterCombatantId===target.id&&c.companionKind==='eidolon'))return 'Linked target not migrated';
   if(target.reactionAvailable&&hasCondition(target,'Magic Shield'))return 'Defensive reaction window not migrated';
   if(!targets.area&&getTargetVisibilityState(caster,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state==='hidden')return 'Hidden/undetected target selection not migrated';
 }
}
function settle(state:readonly Combatant[],spell:SpellEntry,casterId:string,targetId:string,degree:DegreeOfSuccess,base:DamagePacket[],g:StrikeGeometry,roll:DieRoller){
 const caster=actorFor(state,casterId)!;
 const outcome=resolveSpellSaveOutcome(spell,degree,base,{casterId,casterLevel:caster.level,targetId});
 const amount=outcome.packets.reduce((s,p)=>s+p.amount,0);
 const result=amount||outcome.persistent.length?applyCombatDamage([...state],{targetId,rawDamage:amount,damageType:spell.damageType??'force',isCrit:degree==='criticalFailure',extra:{packets:outcome.packets,persistent:outcome.persistent,attackerId:casterId,magical:true}},g.turnOwnerId,roll):{state:[...state],damage:0,hpDamage:0};
 return {...result,outcome,state:result.state.map(c=>c.id===targetId?applySpellSaveImmunity(applySpellOutcomeConditions(c,outcome.conditions),spell,degree,casterId,g.encounter.id):c)};
}
/** Guarded saving-throw resolver. The board owns route selection;
 * unsupported reaction and special-handler paths must not dispatch here. */
function createPilot(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 const selection=selectionFor(request);
 const plan=selection?planSpellCastDebit(snapshot.state,selection):undefined;
 const spell=plan?.ok?plan.spell:undefined;
 const choice=choiceFor(request),route=routeFor(request);
 const targetPlan=spell&&selection&&choice?planAtomicSaveTargets(snapshot.state,selection.actorId,spell,choice,g.encounter,g.tileMap):undefined;
 const actualSource:RuleSource=spell?{id:spell.id,kind:'spell',name:spell.name,...(spell.sourceBook?{origin:spell.sourceBook}:{})}:source;
 const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data'],targetId?:string):RuleEvent=>({id:request.id+':'+suffix,type,transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:targetId?[targetId]:request.targetIds,data});
 const validate=(state:readonly Combatant[])=>{
   const issue=!selection||!plan?.ok||!spell||!choice||!route?'Invalid or unavailable casting selection':
     route==='direct'&&spell.targetType!=='singleEnemy'||route==='multi'&&spell.targetType!=='multiEnemy'?'Spell target route mismatch':
     !targetPlan?.ok?targetPlan?.reason??'Invalid target plan':capabilityIssue(state,selection,spell,plan.casterIndex,targetPlan.plan,g);
   return issue?[{code:'spell-pilot-unavailable',ruleId:request.actionId,message:issue,source:actualSource}]:[];
 };
 const ports:ResolverPorts<Combatant[]>={
   context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,source:d.source,actionId:d.id,traits:spell?{action:spellActionTraits(spell).map(id=>({id}))}:{},options:[],facts:{}}),
   validate:(state)=>validate(state),
   effectSupport:(state)=>validate(state),
   pay:(_state,action)=>{
     if(!selection||!spell||action.costs.length!==1||action.costs[0].amount!==selection.actionCost)throw Error('Invalid cast payment');
     return [{id:request.id+':debit',entityId:request.actorId,type:'spell.debit',source:actualSource,data:{optionKey:selection.optionKey,rank:selection.rank,cost:selection.actionCost,...(targetPlan?.ok&&targetPlan.plan.area?{area:json({shape:targetPlan.plan.area.shape,sizeFt:targetPlan.plan.area.sizeFt,aim:targetPlan.plan.area.aim})}:{})}}];
   },
   mutate:(state,change)=>{
     if(!spell||!selection)throw Error('Spell definition unavailable');
     if(change.type==='spell.debit'){
       const result=planSpellCastDebit(state,selection,spell);
       if(!result.ok)throw Error(result.reason);
       return result.state;
     }
     if(change.type==='spell.save-outcome'){
       const tape=[...(change.data.recoveryDice as readonly number[])];
       const result=settle(state,spell,selection.actorId,change.entityId,change.data.degree as DegreeOfSuccess,change.data.basePackets as unknown as DamagePacket[],g,sides=>{
         const n=tape.shift();
         if(n===undefined||n<1||n>sides||!Number.isInteger(n))throw Error('Invalid recovery die');
         return n;
       });
       if(tape.length)throw Error('Unused recovery dice');
       const target=actorFor(state,change.entityId)!;
       const save=spell.saveType!;
       const bound=deduceSaveModFromHiddenSave(Number(change.data.dc),change.data.rawDegree as DegreeOfSuccess,Number(change.data.saveDelta));
       return bound.min===undefined&&bound.max===undefined?result.state:updateCombatantsWithEnemyIntel(result.state,target.id,intel=>({...intel,saves:{...intel.saves,[save]:mergeBound(intel.saves[save],bound)}}));
     }
     throw Error('Unknown spell state change');
   },
   onStart:(state,_action,_event,random)=>{
     if(!spell)throw Error('Spell unavailable');
     const interruption=rollSpellDisruption(actorFor(state,request.actorId)!,spell,dieRollerFromRandom(random));
     return {status:interruption.success?'continue':'disrupted',changes:[],events:interruption.dc===null?[]:[event('casting-flat','check.after',{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:interruption.sources})],trace:[]};
   },
   resolve:(state,_action,random)=>{
     if(!spell||!plan?.ok||!spell.saveType||!targetPlan?.ok)throw Error('Spell unavailable');
     const caster=actorFor(state,request.actorId)!,roll=dieRollerFromRandom(random);
     const sc=caster.spellcasters![plan.casterIndex],dc=resolveSpellDC(caster,sc.spellDC,sc.ability).total;
     const events:RuleEvent[]=[],changes:StateChange[]=[];
     const trace:import('../core/contracts').RuleTrace[]=[];
     let base:DamagePacket[]|undefined;
     let working=[...state];
     for(const [index,recipient] of targetPlan.plan.targets.entries()){
       const target=actorFor(state,recipient.id)!;
       const prefix='recipient:'+index+':';
       const immune=spellEffectImmunity(target,spell);
       if(immune.length||isImmuneToSpell(target,spell,caster.id,g.encounter.id)){
         events.push(event(prefix+'immune','check.after',{immune:true},target.id));
         trace.push({phase:'effect',ruleId:spell.id,outcome:'suppressed',detail:'Target immune',source:actualSource});
         continue;
       }
       if(!targetPlan.plan.area){
         const visibility=getTargetVisibilityState(caster,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
         if(visibility.flatCheckDC){
           const flat=resolveFlatCheck(visibility.flatCheckDC,roll);
           events.push(event(prefix+'target-flat','check.after',{natural:flat.natural,dc:visibility.flatCheckDC,success:flat.success},target.id));
           if(!flat.success)continue;
         }
       }
       // Save modifiers come from the paid, pre-effect snapshot. Damage is
       // shared across recipients, but settlement uses the sequential working
       // state to preserve accumulated intel and deterministic recovery dice.
       const natural=roll(20),result=resolveSpellSave(caster,target,spell,spell.saveType,natural,dc,[{source:'area:cover',type:'circumstance',value:recipient.coverBonus}]);
       base??=rollSpellDamagePackets(spell,f=>rollFormula(f,roll).total);
       const recoveryDice:number[]=[];
       const preview=settle(working,spell,caster.id,target.id,result.degree,base,g,sides=>{const n=roll(sides);recoveryDice.push(n);return n;});
       const change:StateChange={id:request.id+':'+prefix+'outcome',type:'spell.save-outcome',entityId:target.id,source:actualSource,data:{degree:result.degree,rawDegree:result.rawDegree,dc,saveDelta:result.total-target.saves[spell.saveType],basePackets:json(base),recoveryDice}};
       changes.push(change);
       working=preview.state;
       const bound=deduceSaveModFromHiddenSave(dc,result.rawDegree,result.total-target.saves[spell.saveType]);
       if(bound.min!==undefined||bound.max!==undefined)working=updateCombatantsWithEnemyIntel(working,target.id,intel=>({...intel,saves:{...intel.saves,[spell.saveType!]:mergeBound(intel.saves[spell.saveType!],bound)}}));
       events.push(event(prefix+'save','check.degree',{subjectId:target.id,degree:result.degree},target.id));
       if(preview.outcome.packets.length||preview.outcome.persistent.length)events.push(event(prefix+'damage','damage.after',{amount:preview.damage,hpLost:preview.hpDamage},target.id));
       for(const [i,condition] of preview.outcome.conditions.entries())events.push(event(prefix+'condition:'+i,'condition.apply',{condition:condition.name,...(condition.value===undefined?{}:{value:condition.value})},target.id));
     }
     return {changes,events,trace};
   }
 };
 return new ActionResolver(registry,ports);
}
export function previewDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 return createPilot(snapshot,request,g).availability(snapshot,request);
}
export function executeDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,expectedRevision:number,g:StrikeGeometry,random:RandomSource){
 return createPilot(snapshot,request,g).execute(snapshot,request,expectedRevision,random);
}

/** Classify ownership before any transaction or legacy effects. The board
 * supplies an already selected materialized definition, not a new authority. */
export function canRouteSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,expectedSpell:SpellEntry,expectedArea?:SpellArea):boolean{
 const selection=selectionFor(request);
 if(!selection)return false;
 const plan=planSpellCastDebit(snapshot.state,selection);
 if(!plan.ok||!equalJson(json(plan.spell),json(expectedSpell)))return false;
 const choice=choiceFor(request);
 if(!choice)return false;
 if(choice.kind==='area'){
   if(!expectedArea)return false;
   const targetPlan=planAtomicSaveTargets(snapshot.state,selection.actorId,plan.spell,choice,g.encounter,g.tileMap);
   if(!targetPlan.ok||!targetPlan.plan.area)return false;
   const area=targetPlan.plan.area;
   if(area.shape!==expectedArea.shape||area.sizeFt!==expectedArea.sizeFt||area.origin.x!==expectedArea.origin.x||area.origin.y!==expectedArea.origin.y||
      area.cells.size!==expectedArea.cells.size||[...area.cells].some(cell=>!expectedArea.cells.has(cell)))return false;
 }else if(expectedArea)return false;
 return previewDirectSaveSpell(snapshot,request,g).allowed;
}
export function canRouteDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,expectedSpell:SpellEntry):boolean{
 return routeFor(request)==='direct'&&canRouteSaveSpell(snapshot,request,g,expectedSpell);
}
