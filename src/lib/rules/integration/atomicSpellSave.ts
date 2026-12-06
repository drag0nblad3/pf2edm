import {planMidTurnStunSettlement,applyMidTurnStunSettlement} from './combatTurnSettlement';
import {witchConditionValue} from './witchHexEffects';
import {psycheDamageBonus} from './psychicPsyche';
import {combatLightsForState} from './wispAbilities';
import {consumeMonsterHunterReward} from './monsterHunter';
import type {Combatant,SpellEntry,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionRequest,Json,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {planSpellCastDebit} from './spellCastDebit';
import type {CastExecutionSelection} from './spellCastResources';
import {validateSpellSaveOutcomes,resolveSpellSaveOutcome} from './spellSaveOutcomes';
import {isImmuneToSpell,validateSpellImmunity,applySpellSaveImmunity} from './spellImmunity';
import {spellActionTraits,spellEffectImmunity,rollSpellDisruption} from './spellDisruption';
import {validateSpellPoint} from './spellTargeting';
import {resolveSpellDC,resolveSpellSave} from './spellChecks';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover,getTargetVisibilityState,hasCondition} from '../../combatEngine';
import {rollFormula} from '../../pf2eRules';
import {rollSpellDamagePackets,addSpellStatusDamage,sorcerousPotency} from '../../spellEffects';
import {applyBurnItPersistentFire} from '../../ancestryFeatEffects';
import {parseDamageFormula} from '../resolution/damageFormula';
import {dieRollerFromRandom,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {mitigationEventFields} from '../combat/attackVfx';
import {composeSaveBatch} from './saveOutcomeBatch';
import {deduceSaveModFromHiddenSave,mergeBound,updateCombatantsWithEnemyIntel} from '../../enemyIntel';
import {equalJson} from '../core/predicates';
import {reviewedAtomicDirectSaveSource} from '../../pf2eRulesCompendium';
import {bloodMagicChoice,settleBloodMagicModifier} from './sorcererBloodMagic';

const costs=[1,2,3] as const;
type Cost=typeof costs[number];
const actionId=(cost:Cost)=>'spell:direct-save:'+cost;
const source:RuleSource={id:'spell:direct-save',kind:'spell',name:'Cast a Spell (direct save pilot)'};
const registry=new RuleRegistry();
for(const cost of costs)registry.registerAction({id:actionId(cost),source,automation:'automated',traits:{},
 costs:[{id:actionId(cost)+':actions',resource:'actions',amount:cost}],
 target:{min:1,max:1,kind:'creature'},effects:[{id:actionId(cost)+':resolve',type:'spell.direct-save',data:{}}]});
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export function directSaveSpellRequest(id:string,selection:CastExecutionSelection,targetId:string,bloodMagic?:string):ActionRequest{
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost),targetIds:[targetId],choices:{optionKey:selection.optionKey,rank:selection.rank,...(bloodMagic?{bloodMagic}:{})}};
}
function selectionFor(request:ActionRequest):CastExecutionSelection|undefined{
 const actionCost=costs.find(c=>actionId(c)===request.actionId),key=request.choices?.optionKey,rank=request.choices?.rank;
 if(!actionCost||typeof key!=='string'||typeof rank!=='number'||Object.keys(request.choices??{}).some(k=>k!=='optionKey'&&k!=='rank'&&k!=='bloodMagic')||(request.choices?.bloodMagic!==undefined&&typeof request.choices.bloodMagic!=='string'))return;
 return {actorId:request.actorId,optionKey:key,rank,actionCost};
}
const actorFor=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
function capabilityIssue(state:readonly Combatant[],selection:CastExecutionSelection,spell:SpellEntry,casterIndex:number,targetId:string,g:StrikeGeometry):string|undefined{
 const caster=actorFor(state,selection.actorId),target=actorFor(state,targetId);
 if(!caster||!target||caster.side!=='pc'||target.side!=='enemy'||target.defeated||caster.id===target.id||state.filter(c=>c.id===targetId).length!==1)return 'Invalid hostile target';
 if(g.turnOwnerId!==caster.id||caster.masterCombatantId||caster.companionKind)return 'Linked or off-turn casting not migrated';
 if(spell.manualOnly||(spell.ruleStatus==='resolved'&&!reviewedAtomicDirectSaveSource(spell,caster.level))||spell.targetType!=='singleEnemy'||!spell.saveType||!spell.saveOutcomes||spell.isSpellAttack||spell.targetCount||spell.lightEffect||spell.summonSubtype||spell.healFormula||!Array.isArray(spell.traits))return 'Unsupported direct save spell definition';
 // Retain all name-owned special handlers until explicitly migrated.
 const name=spell.name.toLowerCase();
 if(['heal','harm','lay on hands','heal animal','shield','guidance','bless','bane','sure strike','true strike','runic weapon','magic weapon','force barrage','magic missile','force bolt','soothe','hydraulic push'].includes(name)||name.includes('eidolon'))return 'Special spell handler not migrated';
 if(spell.rangeFt<=0||spell.traits.some(t=>['attack','flourish','finisher','stance'].includes(t.trim().toLowerCase())))return 'Unsupported spell action or range';
 if(target.masterCombatantId||target.companionKind||state.some(c=>c.masterCombatantId===target.id&&c.companionKind==='eidolon'))return 'Linked target not migrated';
 const definitionIssue=validateSpellSaveOutcomes(spell,caster.level)??validateSpellImmunity(spell);
 if(definitionIssue)return definitionIssue;
 if(Object.values(spell.saveOutcomes).some(outcome=>outcome.forcedMovement))return 'Forced movement uses the board settlement route';
 const sc=caster.spellcasters?.[casterIndex];
 if(!sc||!Number.isSafeInteger(sc.spellDC))return 'Verified caster DC unavailable';
 if(spell.damageFormula&&(!spell.damageType||!parseDamageFormula(spell.damageFormula))||spell.damageComponents?.some(c=>!parseDamageFormula(c.formula)||!c.type||c.category&&c.category!=='normal'&&c.category!=='precision'))return 'Unsupported damage formula or component';
 if(!validateSpellPoint(caster,target,spell.rangeFt,g.encounter,g.tileMap).ok)return 'Target out of range or blocked';
 if(state.some(c=>c.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return 'Dynamic combat projections not migrated';
 if(caster.conditions.some(c=>['Hidden','Undetected','Confused','Fleeing','Sure Strike','Guidance'].includes(c.name)))return 'Caster action or check effects not migrated';
 if(spellActionTraits(spell).includes('manipulate')&&reactiveStrikeCandidates(caster,caster,state,'manipulate',(a,p)=>!checkLineAndCover(a.x,a.y,p.x,p.y,g.tileMap).blocked).length)return 'Casting reaction window not migrated';
 if(target.reactionAvailable&&hasCondition(target,'Magic Shield'))return 'Defensive reaction window not migrated';
 const vis=getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones);
 if(vis.state==='hidden')return 'Hidden/undetected target selection not migrated';
}
function settle(state:readonly Combatant[],spell:SpellEntry,casterId:string,targetId:string,degree:DegreeOfSuccess,base:DamagePacket[],g:StrikeGeometry,roll:DieRoller,spellDC:number,applicationId:string){
 const caster=actorFor(state,casterId)!;
 const rawOutcome=resolveSpellSaveOutcome(spell,degree,base,{casterId,casterLevel:caster.level,targetId,spellDC});
 const outcome={...rawOutcome,persistent:applyBurnItPersistentFire(caster,rawOutcome.persistent)};
 const consumed=state.map(c=>c.id===targetId?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',casterId)}:c);
 const result=settleSaveOutcome(consumed,outcome,{spell:true,originId:casterId,applicationId,targetId,turnOwnerId:g.turnOwnerId,fallbackDamageType:spell.damageType??'force',criticalDamage:degree==='criticalFailure',magical:true,damageSource:{magical:true,ghostTouch:false},tileMap:g.tileMap},roll);
 return {...result,outcome,state:result.state.map(c=>c.id===targetId?applySpellSaveImmunity(c,spell,degree,casterId,g.encounter.id):c)};
}
/** Headless guarded pilot. The current board is still the legacy owner;
 * unsupported reaction and special-handler paths must not dispatch here. */
function createPilot(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 const selection=selectionFor(request);
 const plan=selection?planSpellCastDebit(snapshot.state,selection):undefined;
 const spell=plan?.ok?plan.spell:undefined;
 const actualSource:RuleSource=spell?{id:reviewedAtomicDirectSaveSource(spell,actorFor(snapshot.state,request.actorId)?.level)??spell.id,kind:'spell',name:spell.name,...(spell.sourceBook?{origin:spell.sourceBook}:{})}:source;
 const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:request.id+':'+suffix,type,transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:request.targetIds,data});
 const bloodMagic=typeof request.choices?.bloodMagic==='string'?request.choices.bloodMagic:undefined;
 const validate=(state:readonly Combatant[])=>{
   const caster=actorFor(state,request.actorId);
   const issue=!selection||!plan?.ok||!spell?'Invalid or unavailable casting selection':bloodMagic&&(!caster||!bloodMagicChoice(caster,plan,bloodMagic))?'Invalid Blood Magic choice':capabilityIssue(state,selection,spell,plan.casterIndex,request.targetIds[0],g);
   return issue?[{code:'spell-pilot-unavailable',ruleId:request.actionId,message:issue,source:actualSource}]:[];
 };
 const ports:ResolverPorts<Combatant[]>={
   context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,source:d.source,actionId:d.id,traits:spell?{action:spellActionTraits(spell).map(id=>({id}))}:{},options:[],facts:{}}),
   validate:(state)=>validate(state),
   effectSupport:(state)=>validate(state),
   pay:(_state,action)=>{
     if(!selection||!spell||action.costs.length!==1||action.costs[0].amount!==selection.actionCost)throw Error('Invalid cast payment');
     return [{id:request.id+':debit',entityId:request.actorId,type:'spell.debit',source:actualSource,data:{optionKey:selection.optionKey,rank:selection.rank,cost:selection.actionCost}}];
   },
   finalize:(initial,state,request,action)=>planMidTurnStunSettlement(initial,state,g.turnOwnerId,request,action.definition.source),
   mutate:(state,change)=>{
     if(change.type==='combat.midturn-stun')return applyMidTurnStunSettlement(state,change);
     if(!spell||!selection)throw Error('Spell definition unavailable');
     if(change.type==='spell.debit'){
       const result=planSpellCastDebit(state,selection,spell);
       if(!result.ok)throw Error(result.reason);
       return result.state;
     }
     if(change.type==='spell.blood-magic'){
       if(!plan?.ok||!bloodMagic)throw Error('Blood Magic unavailable');
       return settleBloodMagicModifier(state,request.actorId,request.targetIds[0],plan,bloodMagic,{kind:'save',degree:change.data.degree as DegreeOfSuccess|undefined,completed:true},{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,applicationId:request.id+':blood-magic'});
     }
     if(change.type==='spell.save-outcome'){
       const tape=[...(change.data.recoveryDice as readonly number[])];
       const result=settle(state,spell,selection.actorId,change.entityId,change.data.degree as DegreeOfSuccess,change.data.basePackets as unknown as DamagePacket[],g,sides=>{
         const n=tape.shift();
         if(n===undefined||n<1||n>sides||!Number.isInteger(n))throw Error('Invalid recovery die');
         return n;
       },Number(change.data.dc),request.id);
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
     if(!spell||!plan?.ok||!spell.saveType)throw Error('Spell unavailable');
     const caster=actorFor(state,request.actorId)!,target=actorFor(state,request.targetIds[0])!,roll=dieRollerFromRandom(random);
     const bloodChange=(degree?:DegreeOfSuccess):StateChange[]=>bloodMagic?[{id:request.id+':blood-magic',entityId:caster.id,type:'spell.blood-magic',source:actualSource,data:{...(degree?{degree}:{})}}]:[];
     const immune=spellEffectImmunity(target,spell);
     if(immune.length||isImmuneToSpell(target,spell,caster.id,g.encounter.id))return {changes:bloodChange(),events:[event('immune','check.after',{immune:true})],trace:[{phase:'effect',ruleId:spell.id,outcome:'suppressed',detail:'Target immune',source:actualSource}]};
     const visibility=getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones);
     const events:RuleEvent[]=[];
     if(visibility.flatCheckDC){
       const flat=resolveFlatCheck(visibility.flatCheckDC,roll);
       events.push(event('target-flat','check.after',{natural:flat.natural,dc:visibility.flatCheckDC,success:flat.success}));
       if(!flat.success)return {changes:bloodChange(),events,trace:[]};
     }
     const sc=caster.spellcasters![plan.casterIndex],dc=resolveSpellDC(caster,sc.spellDC,sc.ability).total;
     const save=spell.saveType;
     const batch=composeSaveBatch(state,caster.id,[{id:target.id,coverBonus:0}],{
       check:(_snapshot,origin,recipient,_plan,die)=>({kind:'resolved',check:resolveSpellSave(origin,recipient,spell,save,die(20),dc)}),
       rollDamage:die=>addSpellStatusDamage(rollSpellDamagePackets(spell,f=>rollFormula(f,die).total),Math.max(sorcerousPotency(caster,plan.castKind,spell.rank),witchConditionValue(caster,'Stoke the Heart'),psycheDamageBonus(caster,spell,plan.castKind,sc)),caster,spell.rank),
       settle:(working,recipient,result,base,die)=>settle(working,spell,caster.id,recipient.id,result.degree,base,g,die,dc,request.id)
     },roll);
     const entry=batch.entries[0];
     if(!entry||entry.kind!=='resolved')throw Error('Expected direct save outcome');
     const {check:result,basePackets:base,recoveryDice,settlement:preview}=entry;
     const change:StateChange={id:request.id+':outcome',type:'spell.save-outcome',entityId:target.id,source:actualSource,data:{degree:result.degree,rawDegree:result.rawDegree,dc,saveDelta:result.total-target.saves[spell.saveType],basePackets:json(base),recoveryDice}};
     events.push(event('save','check.degree',{subjectId:target.id,degree:result.degree}));
     if(preview.outcome.packets.length||preview.outcome.persistent.length)events.push(event('damage','damage.after',{amount:preview.damage,hpLost:preview.hpDamage,...mitigationEventFields('mitigation' in preview?preview.mitigation:undefined)}));
     if('boneArmor' in preview)for(const hit of preview.boneArmor?.hits??[]){
       const reactionEvent=(phase:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({...event('bone-armor:'+phase+':'+hit.targetId,phase,data),actorId:target.id,actionId:'creature:bone-armor',targetIds:[hit.targetId]});
       events.push(reactionEvent('check.degree',{degree:hit.degree,saveType:'reflex'}),reactionEvent('damage.after',{amount:hit.amount,hpLost:hit.hpLost}));
     }
     for(const [i,condition] of preview.outcome.conditions.entries())events.push(event('condition:'+i,'condition.apply',{condition:condition.name,...(condition.value===undefined?{}:{value:condition.value})}));
     return {changes:[change,...bloodChange(result.degree)],events,trace:[]};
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
export function canRouteDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,expectedSpell:SpellEntry):boolean{
 const selection=selectionFor(request);
 if(!selection)return false;
 const plan=planSpellCastDebit(snapshot.state,selection);
 if(!plan.ok||!equalJson(json(plan.spell),json(expectedSpell)))return false;
 return previewDirectSaveSpell(snapshot,request,g).allowed;
}
