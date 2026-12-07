import { hasLegacyDynamicEffects } from './combatReadProjection';
import {reviewedAuraCheckClock} from './reviewedAuraBoundary';
import {boneArmorTemplate} from './ruggedTravel';
import {planMidTurnStunSettlement,applyMidTurnStunSettlement} from './combatTurnSettlement';
import {witchConditionValue} from './witchHexEffects';
import {psycheDamageBonus} from './psychicPsyche';
import {combatLightsForState} from './wispAbilities';
import {consumeMonsterHunterReward} from './monsterHunter';
import type {Combatant,SpellEntry,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionRequest,Json,RandomSource,RuleEvent,RuleSource,StateChange,ReactionDecision} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {planSpellCastDebit} from './spellCastDebit';
import type {CastExecutionSelection} from './spellCastResources';
import {validateSpellSaveOutcomes,resolveSpellSaveOutcome} from './spellSaveOutcomes';
import {isImmuneToSpell,validateSpellImmunity,applySpellSaveImmunity} from './spellImmunity';
import {spellActionTraits,spellEffectImmunity,rollSpellDisruption} from './spellDisruption';
import {planAtomicSaveTargets} from './atomicSpellTargetPlan';
import {resolveSpellDC,resolveSpellSave} from './spellChecks';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover,getTargetVisibilityState,hasCondition} from '../../combatEngine';
import {rollFormula} from '../../pf2eRules';
import {rollSpellDamagePackets,addSpellStatusDamage,sorcerousPotency} from '../../spellEffects';
import {applyBurnItPersistentFire} from '../../ancestryFeatEffects';
import {parseDamageFormula} from '../resolution/damageFormula';
import {dieRollerFromRandom,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {nativeRegenerationIssue,regenerationPhaseKind} from './nativeRegenerationAuthority';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {createDamageWindows,damageWindowsForReceipt,damagePhase,resumeDamagePhase,paySaveHeroPoint,resolveSaveWithHeroPoint,type DamageDecision} from './nativeDamageWindows';
import {ancestryLuckOptions,ancestryMagicSaveReactions} from '../../ancestryReactions';
import {damageReactionCandidate} from './damageReactionEligibility';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {mitigationEventFields} from '../combat/attackVfx';
import {composeSaveBatch} from './saveOutcomeBatch';
import {deduceSaveModFromHiddenSave,mergeBound,updateCombatantsWithEnemyIntel} from '../../enemyIntel';
import {equalJson} from '../core/predicates';
import {reviewedAtomicDirectSaveSource} from '../../pf2eRulesCompendium';
import {bloodMagicChoice,settleBloodMagicModifier} from './sorcererBloodMagic';

const costs=[1,2,3] as const;
type Cost=typeof costs[number];
const actionId=(cost:Cost,area=false)=>'spell:direct-save:'+(area?'area:':'')+cost;
const isAreaRequest=(r:ActionRequest)=>costs.some(c=>r.actionId===actionId(c,true));
const source:RuleSource={id:'spell:direct-save',kind:'spell',name:'Cast a Spell (direct save pilot)'};
const registry=new RuleRegistry();
for(const cost of costs)for(const area of [false,true])registry.registerAction({id:actionId(cost,area),source,automation:'automated',traits:{},
 costs:[{id:actionId(cost,area)+':actions',resource:'actions',amount:cost}],
 target:{min:area?0:1,max:area?128:2,kind:'creature'},effects:[{id:actionId(cost,area)+':resolve',type:'spell.direct-save',data:{}}]});
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export function directSaveSpellRequest(id:string,selection:CastExecutionSelection,targetId:string|readonly string[],bloodMagic?:string):ActionRequest{
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost),targetIds:typeof targetId==='string'?[targetId]:[...targetId],choices:{optionKey:selection.optionKey,rank:selection.rank,...(bloodMagic?{bloodMagic}:{})}};
}
/** Recipients must match the freshly derived area plan. */
export function areaSaveSpellRequest(id:string,selection:CastExecutionSelection,aim:{x:number;y:number}|undefined,state:readonly Combatant[],spell:SpellEntry,g:StrikeGeometry):ActionRequest|undefined{
 const planned=planAtomicSaveTargets(state,selection.actorId,spell,{kind:'area',aim},g.encounter,g.tileMap);
 if(!planned.ok)return;
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost,true),targetIds:planned.plan.targets.map(t=>t.id),choices:{optionKey:selection.optionKey,rank:selection.rank,...(aim?{aimX:aim.x,aimY:aim.y}:{})}};
}
function targetPlan(state:readonly Combatant[],request:ActionRequest,spell:SpellEntry,g:StrikeGeometry){
 const area=isAreaRequest(request);
 const x=request.choices?.aimX,y=request.choices?.aimY;
 const planned=planAtomicSaveTargets(state,request.actorId,spell,area?{kind:'area',aim:typeof x==='number'&&typeof y==='number'?{x,y}:undefined}:{kind:'direct',targetIds:request.targetIds},g.encounter,g.tileMap);
 if(planned.ok&&(planned.plan.targets.length!==request.targetIds.length||planned.plan.targets.some((t,i)=>t.id!==request.targetIds[i])))return {ok:false as const,reason:'Area recipients changed or incomplete'};
 return planned;
}
function selectionFor(request:ActionRequest):CastExecutionSelection|undefined{
 const area=isAreaRequest(request),actionCost=costs.find(c=>actionId(c,area)===request.actionId),key=request.choices?.optionKey,rank=request.choices?.rank;
 if(!actionCost||typeof key!=='string'||typeof rank!=='number'||Object.keys(request.choices??{}).some(k=>!(area?['optionKey','rank','aimX','aimY']:['optionKey','rank','bloodMagic']).includes(k))||(area&&!(request.choices?.aimX===undefined&&request.choices?.aimY===undefined)&&(!Number.isSafeInteger(request.choices?.aimX)||!Number.isSafeInteger(request.choices?.aimY)))||(request.choices?.bloodMagic!==undefined&&typeof request.choices.bloodMagic!=='string'))return;
 return {actorId:request.actorId,optionKey:key,rank,actionCost};
}
const actorFor=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
function saveEffectClock(state:readonly Combatant[],g:StrikeGeometry){
 if(g.reviewedAuras){
  if(g.nowSeconds!==g.reviewedAuras.nowSeconds)throw Error('Aura clock differs from encounter clock');
  return reviewedAuraCheckClock(state,g.encounter,g.tileMap,g.reviewedAuras);
 }
 if(state.some(a=>a.compiledEffects?.groups.some(k=>k.auraParent)))throw Error('Missing reviewed aura authority');
 return {encounterId:g.encounter.id,nowSeconds:g.nowSeconds};
}
function castCapabilityIssue(state:readonly Combatant[],selection:CastExecutionSelection,spell:SpellEntry,casterIndex:number,g:StrikeGeometry,area:boolean):string|undefined{
 const caster=actorFor(state,selection.actorId);
 if(!caster||caster.side!=='pc'||caster.defeated)return 'Invalid caster';
 try{saveEffectClock(state,g);}catch(e){return e instanceof Error?e.message:String(e);}
 if(g.reviewedAuras&&state.some(c=>boneArmorTemplate(c)!==undefined)&&(spell.damageType==='bludgeoning'||spell.damageComponents?.some(c=>c.type==='bludgeoning')))return 'Aura-aware nested damage retaliation not migrated';
 if(g.turnOwnerId!==caster.id||caster.masterCombatantId||caster.companionKind)return 'Linked or off-turn casting not migrated';
 if(spell.manualOnly||(spell.ruleStatus==='resolved'&&!reviewedAtomicDirectSaveSource(spell,caster.level))||(area?!['aoeCone','aoeBurst','aoeLine','emanation'].includes(spell.targetType)||!reviewedAtomicDirectSaveSource(spell,caster.level):!['singleEnemy','multiEnemy'].includes(spell.targetType))||(spell.targetType==='multiEnemy'&&(!spell.targetCount||!reviewedAtomicDirectSaveSource(spell,caster.level)))||!spell.saveType||!spell.saveOutcomes||spell.isSpellAttack||spell.lightEffect||spell.summonSubtype||spell.healFormula||!Array.isArray(spell.traits))return 'Unsupported direct save spell definition';
 const name=spell.name.toLowerCase();
 if(['heal','harm','lay on hands','heal animal','shield','guidance','bless','bane','sure strike','true strike','runic weapon','magic weapon','force barrage','magic missile','force bolt','soothe','hydraulic push'].includes(name)||name.includes('eidolon'))return 'Special spell handler not migrated';
 if(spell.rangeFt<=0||spell.traits.some(t=>['attack','flourish','finisher','stance'].includes(t.trim().toLowerCase())))return 'Unsupported spell action or range';
 const definitionIssue=validateSpellSaveOutcomes(spell,caster.level)??validateSpellImmunity(spell);
 if(definitionIssue)return definitionIssue;
 if(Object.values(spell.saveOutcomes).some(outcome=>outcome.forcedMovement))return 'Forced movement uses the board settlement route';
 const sc=caster.spellcasters?.[casterIndex];
 if(!sc||!Number.isSafeInteger(sc.spellDC))return 'Verified caster DC unavailable';
 if(spell.damageFormula&&(!spell.damageType||!parseDamageFormula(spell.damageFormula))||spell.damageComponents?.some(c=>!parseDamageFormula(c.formula)||!c.type||c.category&&c.category!=='normal'&&c.category!=='precision'))return 'Unsupported damage formula or component';
 if(hasLegacyDynamicEffects(state))return 'Dynamic combat projections not migrated';
 if(caster.conditions.some(c=>['Hidden','Undetected','Confused','Fleeing','Sure Strike','Guidance'].includes(c.name)))return 'Caster action or check effects not migrated';
 if(spellActionTraits(spell).includes('manipulate')&&reactiveStrikeCandidates(caster,caster,state,'manipulate',(a,p)=>!checkLineAndCover(a.x,a.y,p.x,p.y,g.tileMap).blocked).length)return 'Casting reaction window not migrated';
 }
function recipientCapabilityIssue(state:readonly Combatant[],caster:Combatant,targetId:string,g:StrikeGeometry,area:boolean,spell:SpellEntry):string|undefined{
 const target=actorFor(state,targetId);
 if(!target||target.defeated||state.filter(c=>c.id===targetId).length!==1||(!area&&(target.side!=='enemy'||caster.id===target.id)))return 'Invalid recipient';
 const familiar=g.defensiveWindows&&!g.reviewedAuras&&target.companionKind==='familiar'&&!!target.masterCombatantId&&!target.mountedOnId&&!target.mountedRiderId;
 if(!familiar&&(target.masterCombatantId||target.companionKind||state.some(c=>c.masterCombatantId===target.id&&c.companionKind==='eidolon')))return 'Linked target not migrated';
 if((!g.defensiveWindows||g.reviewedAuras)&&(target.reactionAvailable&&hasCondition(target,'Magic Shield')||damageReactionCandidate(state,target.id,true)))return 'Defensive reaction window not migrated';
 if(target.side==='pc'&&(target.heroPoints>0&&(!g.outcomeWindows||g.reviewedAuras)||ancestryLuckOptions(target,{kind:'save',save:spell.saveType!},'failure').length||ancestryMagicSaveReactions(target,spell.traits,true).length))return 'Save outcome choice or ancestry reaction not yet migrated';
 if(!area&&getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state==='hidden')return 'Hidden/undetected target selection not migrated';
}
function settle(state:readonly Combatant[],spell:SpellEntry,casterId:string,targetId:string,degree:DegreeOfSuccess,base:DamagePacket[],g:StrikeGeometry,roll:DieRoller,spellDC:number,applicationId:string,windows?:ReturnType<typeof createDamageWindows>){
 const caster=actorFor(state,casterId)!;
 const rawOutcome=resolveSpellSaveOutcome(spell,degree,base,{casterId,casterLevel:caster.level,targetId,spellDC});
 const outcome={...rawOutcome,persistent:applyBurnItPersistentFire(caster,rawOutcome.persistent)};
 const consumed=state.map(c=>c.id===targetId?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',casterId)}:c);
 const result=settleSaveOutcome(consumed,outcome,{spell:true,originId:casterId,applicationId,targetId,turnOwnerId:g.turnOwnerId,fallbackDamageType:spell.damageType??'force',criticalDamage:degree==='criticalFailure',magical:true,damageSource:{magical:true,ghostTouch:false},tileMap:g.tileMap,regeneration:g.regeneration,...(windows?{protectDamage:(s,packets,die)=>windows.protect(s,targetId,true,packets,spell.name,die)}:{})},roll);
 return {...result,outcome,state:result.state.map(c=>c.id===targetId?applySpellSaveImmunity(c,spell,degree,casterId,g.encounter.id,{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',nowSeconds:g.nowSeconds}):c)};
}
function createPilot(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 const phaseKind=regenerationPhaseKind('spell-save-v1',g.regeneration);
 const selection=selectionFor(request);
 const plan=selection?planSpellCastDebit(snapshot.state,selection):undefined;
 const spell=plan?.ok?plan.spell:undefined;
 const actualSource:RuleSource=spell?{id:reviewedAtomicDirectSaveSource(spell,actorFor(snapshot.state,request.actorId)?.level)??spell.id,kind:'spell',name:spell.name,...(spell.sourceBook?{origin:spell.sourceBook}:{})}:source;
 const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:request.id+':'+suffix,type,transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:request.targetIds,data});
 const area=isAreaRequest(request),bloodMagic=typeof request.choices?.bloodMagic==='string'?request.choices.bloodMagic:undefined;
 const validate=(state:readonly Combatant[])=>{
   const caster=actorFor(state,request.actorId);
   let issue=nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??(g.regeneration?.grants.length&&(g.reviewedAuras||bloodMagic)?'Combined regeneration spell effects not migrated':g.reviewedAuras&&bloodMagic?'Aura-aware Blood Magic not migrated':!selection||!plan?.ok||!spell?'Invalid or unavailable casting selection':bloodMagic&&(!caster||!bloodMagicChoice(caster,plan,bloodMagic)||request.targetIds.length!==1||spell.targetType==='multiEnemy')?'Invalid Blood Magic choice':undefined);
   if(!issue&&selection&&plan?.ok&&spell){
     const targets=targetPlan(state,request,spell,g);
     issue=targets.ok?castCapabilityIssue(state,selection,spell,plan.casterIndex,g,area):targets.reason;
     if(!issue&&targets.ok&&caster)for(const recipient of targets.plan.targets){
       issue=recipientCapabilityIssue(state,caster,recipient.id,g,area,spell);
       if(issue)break;
     }
   }
   return issue?[{code:'spell-pilot-unavailable',ruleId:request.actionId,message:issue,source:actualSource}]:[];
 };
 const run=(state:readonly Combatant[],random:RandomSource,decisions:readonly DamageDecision[]=[])=>{
     if(!spell||!plan?.ok||!spell.saveType)throw Error('Spell unavailable');
     const caster=actorFor(state,request.actorId)!,roll=dieRollerFromRandom(random),effectClock=saveEffectClock(state,g);
     const bloodChange=(degree?:DegreeOfSuccess):StateChange[]=>bloodMagic?[{id:request.id+':blood-magic',entityId:caster.id,type:'spell.blood-magic',source:actualSource,data:{...(degree?{degree}:{})}}]:[];
     const planned=targetPlan(state,request,spell,g);
     if(!planned.ok)throw Error(planned.reason);
     const events:RuleEvent[]=planned.plan.targets.length?[]:[event('empty-area','check.after',{emptyArea:true})],changes:StateChange[]=[];
     const trace:{phase:'effect';ruleId:string;outcome:'suppressed';detail:string;source:RuleSource}[]=[];
     const suffix=(key:string,id:string)=>request.targetIds.length===1?key:key+':'+id;
     const perTarget=(id:string,key:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({...event(suffix(key,id),type,data),targetIds:[id]});
     const sc=caster.spellcasters![plan.casterIndex],dc=resolveSpellDC(caster,sc.spellDC,sc.ability).total;
     const save=spell.saveType;
     const fortuneEnabled=g.outcomeWindows===true&&!g.reviewedAuras;
     const defensiveEnabled=g.defensiveWindows===true&&!g.reviewedAuras;
     const windows=defensiveEnabled||fortuneEnabled?createDamageWindows(request,decisions):undefined;
     const batch=composeSaveBatch<ReturnType<typeof resolveSpellSave>&{heroPointSpent:boolean},'immune'|'visibility',ReturnType<typeof settle>>(state,caster.id,planned.plan.targets,{
       check:(preEffect,origin,recipient,_plan,die)=>{
         const immune=spellEffectImmunity(recipient,spell);
         if(immune.length||isImmuneToSpell(recipient,spell,origin.id,g.encounter.id)){
           events.push(perTarget(recipient.id,'immune','check.after',{immune:true}));
           trace.push({phase:'effect',ruleId:spell.id,outcome:'suppressed',detail:'Target immune',source:actualSource});
           return {kind:'skipped',detail:'immune'};
         }
         const visibility=getTargetVisibilityState(origin,recipient,g.encounter,g.tileMap,combatLightsForState(g.lightSources,preEffect),g.darknessZones);
         if(!area&&visibility.flatCheckDC){
           const flat=resolveFlatCheck(visibility.flatCheckDC,die);
           events.push(perTarget(recipient.id,'target-flat','check.after',{natural:flat.natural,dc:visibility.flatCheckDC,success:flat.success}));
           if(!flat.success)return {kind:'skipped',detail:'visibility'};
         }
         return {kind:'resolved',check:resolveSaveWithHeroPoint(recipient,natural=>resolveSpellSave(origin,recipient,spell,save,natural,dc,_plan.coverBonus?[{source:'area:cover',type:'circumstance',value:_plan.coverBonus}]:[],{effectClock}),die,windows,fortuneEnabled)};
       },
       rollDamage:die=>addSpellStatusDamage(rollSpellDamagePackets(spell,f=>rollFormula(f,die).total),Math.max(sorcerousPotency(caster,plan.castKind,spell.rank),witchConditionValue(caster,'Stoke the Heart'),psycheDamageBonus(caster,spell,plan.castKind,sc)),caster,spell.rank),
       settle:(working,recipient,result,base,die)=>{
         const run=()=>settle(paySaveHeroPoint(working,recipient.id,result.heroPointSpent),spell,caster.id,recipient.id,result.degree,base,g,die,dc,request.id,defensiveEnabled?windows:undefined);
         return windows?windows.record(recipient.id,run):run();
       }
     },roll);
     windows?.finish();
     let bloodDegree:DegreeOfSuccess|undefined;
     for(const entry of batch.entries){
       if(entry.kind!=='resolved')continue;
       const target=actorFor(state,entry.recipient.id)!;
       const {check:result,basePackets:base,recoveryDice,settlement:preview}=entry;
       bloodDegree=result.degree;
       changes.push({id:request.id+':'+suffix('outcome',target.id),type:'spell.save-outcome',entityId:target.id,source:actualSource,data:{degree:result.degree,rawDegree:result.rawDegree,dc,saveDelta:result.total-target.saves[save],basePackets:json(base),recoveryDice,...(result.heroPointSpent?{heroPointSpent:true}:{}),...windows?.receipt(target.id)}});
       events.push(perTarget(target.id,'save','check.degree',{subjectId:target.id,degree:result.degree}));
       if(preview.outcome.packets.length||preview.outcome.persistent.length)events.push(perTarget(target.id,'damage','damage.after',{amount:preview.damage,hpLost:preview.hpDamage,damageType:spell.damageType??'force',...mitigationEventFields('mitigation' in preview?preview.mitigation:undefined)}));
       if('boneArmor' in preview)for(const hit of preview.boneArmor?.hits??[]){
         const reactionEvent=(phase:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({...perTarget(target.id,'bone-armor:'+phase+':'+hit.targetId,phase,data),actorId:target.id,actionId:'creature:bone-armor',targetIds:[hit.targetId]});
         events.push(reactionEvent('check.degree',{degree:hit.degree,saveType:'reflex'}),reactionEvent('damage.after',{amount:hit.amount,hpLost:hit.hpLost}));
       }
       for(const [i,condition] of preview.outcome.conditions.entries())events.push(perTarget(target.id,'condition:'+i,'condition.apply',{condition:condition.name,...(condition.value===undefined?{}:{value:condition.value})}));
     }
     return {changes:[...changes,...bloodChange(bloodDegree)],events,trace};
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
       const windows=damageWindowsForReceipt(request,change.data);
       const spent=change.data.heroPointSpent;
       if(spent!==undefined&&(spent!==true||!g.outcomeWindows||g.reviewedAuras))throw Error('Unexpected save fortune expenditure');
       const result=settle(paySaveHeroPoint(state,change.entityId,spent===true),spell,selection.actorId,change.entityId,change.data.degree as DegreeOfSuccess,change.data.basePackets as unknown as DamagePacket[],g,sides=>{
         const n=tape.shift();
         if(n===undefined||n<1||n>sides||!Number.isInteger(n))throw Error('Invalid recovery die');
         return n;
       },Number(change.data.dc),request.id,windows);
       windows?.finish();
       if(tape.length)throw Error('Unused recovery dice');
       const target=actorFor(state,change.entityId)!;
       const save=spell.saveType!;
       const bound=deduceSaveModFromHiddenSave(Number(change.data.dc),change.data.rawDegree as DegreeOfSuccess,Number(change.data.saveDelta));
       return target.side!=='enemy'||bound.min===undefined&&bound.max===undefined?result.state:updateCombatantsWithEnemyIntel(result.state,target.id,intel=>({...intel,saves:{...intel.saves,[save]:mergeBound(intel.saves[save],bound)}}));
     }
     throw Error('Unknown spell state change');
   },
   onStart:(state,_action,_event,random)=>{
     if(!spell)throw Error('Spell unavailable');
     const interruption=rollSpellDisruption(actorFor(state,request.actorId)!,spell,dieRollerFromRandom(random));
     return {status:interruption.success?'continue':'disrupted',changes:[],events:interruption.dc===null?[]:[event('casting-flat','check.after',{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:interruption.sources})],trace:[]};
   },
   resolve:(state,_action,random)=>run(state,random),
   resolvePhased:(state,_action,random)=>damagePhase(phaseKind,random,(rng,decisions)=>run(state,rng,decisions),[],[],false),
   resumeResolution:(state,_action,value,decision,random,history)=>resumeDamagePhase(phaseKind,random,value,decision,history,(rng,decisions)=>run(state,rng,decisions),false)
 };
 return new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
}
export function previewDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 return createPilot(snapshot,request,g).availability(snapshot,request);
}
export function executeDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,expectedRevision:number,g:StrikeGeometry,random:RandomSource){
 return createPilot(snapshot,request,g).execute(snapshot,request,expectedRevision,random);
}

/** Validate owned source before execution. */
export function canRouteDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,expectedSpell:SpellEntry):boolean{
 const selection=selectionFor(request);
 if(!selection)return false;
 const plan=planSpellCastDebit(snapshot.state,selection);
 if(!plan.ok||!equalJson(json(plan.spell),json(expectedSpell)))return false;
 return previewDirectSaveSpell(snapshot,request,g).allowed;
}

export function resumeDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,decision:ReactionDecision,g:StrikeGeometry,random:RandomSource){
 return createPilot(snapshot,request,g).resume(snapshot,decision,snapshot.revision,random);
}
