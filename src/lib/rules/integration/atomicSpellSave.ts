import {classFeatSpatialSaveModifiers} from '../combat/classFeatPassives';
import {checkCreatureLine as classFeatAuraLine} from '../combat/visibility';
import {planCastExecution} from './spellCastResources';
import {gustingSource,gustingEligible,gustingShapeIssue,planGustingFlight,gustingMoveChange,type GustingChoice} from './directGustingSpell';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {avoidsSaveDamage} from '../resolution/damage';
import {CONSUME_SPELL_DEFENSE,consumeSpellDefense,spellDefenseChanges,armedDefenseModifiers} from './armedDefense';
import {sereneSpellDamageFormula} from './sereneMutagenRules';
import {commanderBannerFearModifiers} from './commanderBannerAura';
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
import {spellCastingIssue,spellActionTraits,spellEffectImmunity,rollSpellDisruption} from './spellDisruption';
import {planAtomicSaveTargets} from './atomicSpellTargetPlan';
import {resolveSpellDC,resolveSpellSave} from './spellChecks';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover,getTargetVisibilityState} from '../../combatEngine';
import {rollFormula} from '../../pf2eRules';
import {rollSpellDamagePackets,addSpellStatusDamage,sorcerousPotency} from '../../spellEffects';
import {applyBurnItPersistentFire} from '../../ancestryFeatEffects';
import {parseDamageFormula} from '../resolution/damageFormula';
import {dieRollerFromRandom,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {nativeRegenerationIssue,regenerationPhaseKind} from './nativeRegenerationAuthority';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {createDamageWindows,damageWindowsForReceipt,damagePhase,resumeDamagePhase,type DamageDecision} from './nativeDamageWindows';
import {consumeOwnedCompiledSpell,VEIL_OF_CONFIDENCE_SOURCE} from '../effects/compiledEffects';
import {resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData,type SaveResponseReceipt} from './nativeSaveResponses';
import {recipientCapabilityIssue} from './atomicSpellSaveRecipients';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {mitigationEventFields} from '../combat/attackVfx';
import {composeSaveBatch} from './saveOutcomeBatch';
import {deduceSaveModFromHiddenSave,mergeBound,updateCombatantsWithEnemyIntel} from '../../enemyIntel';
import {equalJson} from '../core/predicates';
import {reviewedAtomicDirectSaveSource} from '../../pf2eRulesCompendium';
import {bloodMagicChoice,settleBloodMagicModifier} from './sorcererBloodMagic';

import {costs,actionId,isAreaRequest,targetPlan,selectionFor,gustingActionId,gustingChoiceFor} from './atomicSpellSaveRequest';
const source:RuleSource={id:'spell:direct-save',kind:'spell',name:'Cast a Spell (direct save pilot)'};
const registry=new RuleRegistry();
for(const cost of costs)for(const area of [false,true])registry.registerAction({id:actionId(cost,area),source,automation:'automated',traits:{},
 costs:[{id:actionId(cost,area)+':actions',resource:'actions',amount:cost}],
 // Source-bound targetPlan enforces the actual spell's count; the registry
 // ceiling must not prevent an ordinary heightened multi-target cast.
 target:{min:area?0:1,max:128,kind:'creature'},effects:[{id:actionId(cost,area)+':resolve',type:'spell.direct-save',data:{}}]});
for(const cost of [1,2] as const)registry.registerAction({id:gustingActionId(cost),source:gustingSource,automation:'automated',traits:{},costs:[{id:gustingActionId(cost)+':actions',resource:'actions',amount:cost+1}],target:{min:1,max:128,kind:'creature'},effects:[{id:gustingActionId(cost)+':resolve',type:'spell.direct-save',data:{}}]});
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
export function directSaveSpellRequest(id:string,selection:CastExecutionSelection,targetId:string|readonly string[],bloodMagic?:string):ActionRequest{
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost),targetIds:typeof targetId==='string'?[targetId]:[...targetId],choices:{optionKey:selection.optionKey,rank:selection.rank,...(bloodMagic?{bloodMagic}:{})}};
}
export function gustingSaveSpellRequest(id:string,selection:CastExecutionSelection,targetId:string|readonly string[],choice:GustingChoice):ActionRequest|undefined{
 if(selection.actionCost!==1&&selection.actionCost!==2)return;
 return {id,actorId:selection.actorId,actionId:gustingActionId(selection.actionCost),targetIds:typeof targetId==='string'?[targetId]:[...targetId],choices:{optionKey:selection.optionKey,rank:selection.rank,gustingOrder:choice.order,gustingX:choice.x,gustingY:choice.y}};
}
/** Recipients must match the freshly derived area plan. */
export function areaSaveSpellRequest(id:string,selection:CastExecutionSelection,aim:{x:number;y:number}|undefined,state:readonly Combatant[],spell:SpellEntry,g:StrikeGeometry):ActionRequest|undefined{
 const planned=planAtomicSaveTargets(state,selection.actorId,spell,{kind:'area',aim},g.encounter,g.tileMap);
 if(!planned.ok)return;
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost,true),targetIds:planned.plan.targets.map(t=>t.id),choices:{optionKey:selection.optionKey,rank:selection.rank,...(aim?{aimX:aim.x,aimY:aim.y}:{})}};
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
 const castingIssue=spellCastingIssue(caster,spell,g.tileMap);if(castingIssue)return castingIssue;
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
 if(hasLegacyDynamicEffects(state,false))return 'Dynamic combat projections not migrated';
 if(caster.conditions.some(c=>['Hidden','Undetected','Confused','Fleeing','Sure Strike','Guidance'].includes(c.name)))return 'Caster action or check effects not migrated';
 if(spellActionTraits(spell).includes('manipulate')&&reactiveStrikeCandidates(caster,caster,state,'manipulate',(a,p)=>!checkLineAndCover(a.x,a.y,p.x,p.y,g.tileMap).blocked).length)return 'Casting reaction window not migrated';
 }
function settle(state:readonly Combatant[],spell:SpellEntry,casterId:string,targetId:string,degree:DegreeOfSuccess,base:DamagePacket[],g:StrikeGeometry,roll:DieRoller,spellDC:number,applicationId:string,windows?:ReturnType<typeof createDamageWindows>){
 const caster=actorFor(state,casterId)!;
 const rawOutcome=resolveSpellSaveOutcome(spell,degree,base,{casterId,casterLevel:caster.level,targetId,spellDC});
 const outcome={...rawOutcome,persistent:applyBurnItPersistentFire(caster,rawOutcome.persistent.map(p=>({...p,formula:sereneSpellDamageFormula(caster.conditions,p.formula)})))};
 if(avoidsSaveDamage(state.find(c=>c.id===targetId),spell.saveType,degree))outcome.packets=[];
 const consumed=state.map(c=>c.id===targetId?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',casterId)}:c);
 const result=settleSaveOutcome(consumed,outcome,{spell:true,originId:casterId,applicationId,targetId,turnOwnerId:g.turnOwnerId,fallbackDamageType:spell.damageType??'force',criticalDamage:degree==='criticalFailure',criticalDamagingSave:degree==='criticalFailure',magical:true,damageSource:{magical:true,ghostTouch:false,directEffectTraits:spell.traits??[]},tileMap:g.tileMap,regeneration:g.regeneration,...(windows?{protectDamage:(s,packets,die,mitigated)=>windows.protect(s,targetId,true,packets,spell.name,die,mitigated)}:{})},roll);
 const after=result.state.map(c=>{
  if(c.id!==targetId)return c;
  const immune=applySpellSaveImmunity(c,spell,degree,casterId,g.encounter.id,{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',nowSeconds:g.nowSeconds});
  // The native fear outcome grants its reduced Frightened first. Only the
  // actual final critical failure then ends Veil of Confidence.
  return degree==='criticalFailure'&&spell.traits?.some(t=>t.toLowerCase()==='fear')?consumeOwnedCompiledSpell(immune,VEIL_OF_CONFIDENCE_SOURCE):immune;
 });
 const final=windows&&g.defensiveWindows&&result.hpDamage>0&&!spell.traits?.some(t=>t.toLowerCase()==='nonlethal')?windows.afterDeath(state,after,targetId,g):after;
 return {...result,outcome,state:final};
}
function createPilot(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 const phaseKind=regenerationPhaseKind('spell-save-v1',g.regeneration);
 const selection=selectionFor(request);
 const gusting=gustingChoiceFor(request);
 const shapeDebit=gusting&&selection?planCombatActionDebit(snapshot.state,request.actorId,1):undefined;
 const preCast=shapeDebit?applyCombatActionDebit(snapshot.state,shapeDebit):snapshot.state;
 const plan=selection&&(!gusting||shapeDebit)?planSpellCastDebit(preCast,selection):undefined;
 const spell=plan?.ok?plan.spell:undefined;
 const actualSource:RuleSource=spell?{id:reviewedAtomicDirectSaveSource(spell,actorFor(snapshot.state,request.actorId)?.level)??spell.id,kind:'spell',name:spell.name,...(spell.sourceBook?{origin:spell.sourceBook}:{})}:source;
 const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:request.id+':'+suffix,type,transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:request.targetIds,data});
 const area=isAreaRequest(request),bloodMagic=typeof request.choices?.bloodMagic==='string'?request.choices.bloodMagic:undefined;
 const validate=(state:readonly Combatant[])=>{
   const caster=actorFor(state,request.actorId);
   let issue=nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??(g.regeneration?.grants.length&&(g.reviewedAuras||bloodMagic)?'Combined regeneration spell effects not migrated':g.reviewedAuras&&bloodMagic?'Aura-aware Blood Magic not migrated':!selection||!plan?.ok||!spell?'Invalid or unavailable casting selection':bloodMagic&&(!caster||!bloodMagicChoice(caster,plan,bloodMagic)||request.targetIds.length!==1||spell.targetType==='multiEnemy')?'Invalid Blood Magic choice':undefined);
   if(!issue&&selection&&plan?.ok&&spell){
     let castingState=state;
     if(gusting){
       const castOption=caster&&planCastExecution(caster,selection);
       issue=!caster||!gustingEligible(caster,spell)||!shapeDebit||!castOption?.ok||castOption.option.psiAmp||castOption.option.bondedRecall||plan.castKind==='item'||plan.castKind==='staff'||plan.castKind==='scroll'?'Gusting Spell needs an eligible owned spell and spellshape action':gustingShapeIssue(caster,state,g);
       if(!issue){
         const flight=planGustingFlight(plan.state,request,gusting,g);
         if(!flight)issue='Choose a legal Fly of up to 10 feet without an unsupported movement reaction';
         else if(gusting.order==='before')castingState=flight.state;
       }
     }
     const targets=targetPlan(castingState,request,spell,g);
     issue=issue??(targets.ok?castCapabilityIssue(castingState,selection,spell,plan.casterIndex,g,area):targets.reason);
     const castingActor=actorFor(castingState,request.actorId);
     if(!issue&&targets.ok&&castingActor)for(const recipient of targets.plan.targets){
       issue=recipientCapabilityIssue(castingState,castingActor,recipient.id,g,area,spell);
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
     const sc=caster.spellcasters![plan.casterIndex],dc=resolveSpellDC(caster,sc.spellDC,sc.ability,[],true).total;
     const save=spell.saveType;
     const fortuneEnabled=g.outcomeWindows===true&&!g.reviewedAuras;
     const defensiveEnabled=g.defensiveWindows===true&&!g.reviewedAuras;
     const windows=defensiveEnabled||fortuneEnabled?createDamageWindows(request,decisions,0,g.nowSeconds):undefined;
     const batch=composeSaveBatch<ReturnType<typeof resolveSpellSave>&SaveResponseReceipt,'immune'|'visibility',ReturnType<typeof settle>>(state,caster.id,planned.plan.targets,{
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
         return {kind:'resolved',check:resolveNativeSaveResponses(recipient,{save,traits:spell.traits??[],magical:true},(subject,natural,extra)=>resolveSpellSave(origin,subject,spell,save,natural,dc,[...(area?[]:armedDefenseModifiers(subject,'targeted-spell')),...(_plan.coverBonus?[{source:'area:cover',type:'circumstance' as const,value:_plan.coverBonus}]:[]),...extra,...commanderBannerFearModifiers(preEffect,subject,save,spell.traits,g),...classFeatSpatialSaveModifiers(preEffect,subject,save,spell.traits,area,(a,b)=>!classFeatAuraLine(a,b,g.tileMap).blocked)],{effectClock}),die,windows,fortuneEnabled)};
       },
       rollDamage:die=>addSpellStatusDamage(rollSpellDamagePackets(spell,f=>rollFormula(f,die).total,caster),Math.max(sorcerousPotency(caster,plan.castKind,spell.rank),witchConditionValue(caster,'Stoke the Heart'),psycheDamageBonus(caster,spell,plan.castKind,sc)),caster,spell.rank),
       settle:(working,recipient,result,base,die)=>{
         const run=()=>settle(applyNativeSaveResponses(working,recipient.id,{save,traits:spell.traits??[],magical:true},saveResponseData(result),fortuneEnabled),spell,caster.id,recipient.id,result.degree,base,g,die,dc,request.id,defensiveEnabled?windows:undefined);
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
       changes.push({id:request.id+':'+suffix('outcome',target.id),type:'spell.save-outcome',entityId:target.id,source:actualSource,data:{degree:result.degree,rawDegree:result.rawDegree,dc,saveDelta:result.total-target.saves[save],basePackets:json(base),recoveryDice,...saveResponseData(result),...windows?.receipt(target.id)}});
       events.push(perTarget(target.id,'save','check.degree',{subjectId:target.id,degree:result.degree}));
       if(preview.outcome.packets.length||preview.outcome.persistent.length)events.push({...perTarget(target.id,'damage','damage.after',{amount:preview.damage,hpLost:preview.hpDamage,damageType:spell.damageType??'force',...mitigationEventFields('mitigation' in preview?preview.mitigation:undefined)}),targetIds:[preview.damageRecipientId]});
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
   pay:(_state,action):readonly StateChange[]=>{
     if(!selection||!spell||action.costs.length!==1||action.costs[0].amount!==selection.actionCost+(gusting?1:0))throw Error('Invalid cast payment');
     return [...(gusting?[{id:request.id+':gusting-debit',entityId:request.actorId,type:'spell.gusting-debit',source:gustingSource,data:{}}]:[]),{id:request.id+':debit',entityId:request.actorId,type:'spell.debit',source:actualSource,data:{optionKey:selection.optionKey,rank:selection.rank,cost:selection.actionCost}}];
   },
   finalize:(initial,state,request,action,status)=>[
     ...planMidTurnStunSettlement(initial,state,g.turnOwnerId,request,action.definition.source),
     ...(status==='completed'&&!area?spellDefenseChanges(state,request,actualSource):[]),
   ],
   mutate:(state,change)=>{
     if(gusting&&change.type==='spell.gusting-debit'){
       const debit=planCombatActionDebit(state,request.actorId,1);
       if(!debit||change.entityId!==request.actorId||change.source.id!==gustingSource.id)throw Error('Invalid Gusting Spell debit');
       return applyCombatActionDebit(state,debit);
     }
     if(gusting&&['ground.move','movement.reconcile-breath','movement.extinguish-fire'].includes(change.type)&&change.entityId===request.actorId)return gustingMoveChange(state,change,g);
     if(change.type===CONSUME_SPELL_DEFENSE)return consumeSpellDefense(state,change,request,actualSource);
    if(change.type==='combat.midturn-stun')return applyMidTurnStunSettlement(state,change);
     if(!spell||!selection)throw Error('Spell definition unavailable');
     if(change.type==='spell.debit'){
       const result=planSpellCastDebit(state,selection,spell);
       if(!result.ok)throw Error(result.reason);
       return result.state.map(a=>a.id===selection.actorId&&a.aquaticBreathing==='air'?{...a,aquaticCastThisTurn:true}:a);
     }
     if(change.type==='spell.blood-magic'){
       if(!plan?.ok||!bloodMagic)throw Error('Blood Magic unavailable');
       return settleBloodMagicModifier(state,request.actorId,request.targetIds[0],plan,bloodMagic,{kind:'save',degree:change.data.degree as DegreeOfSuccess|undefined,completed:true},{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,applicationId:request.id+':blood-magic'});
     }
     if(change.type==='spell.save-outcome'){
       const tape=[...(change.data.recoveryDice as readonly number[])];
       const windows=damageWindowsForReceipt(request,change.data,g.nowSeconds);
       const paid=applyNativeSaveResponses(state,change.entityId,{save:spell.saveType!,traits:spell.traits??[],magical:true},change.data,g.outcomeWindows===true&&!g.reviewedAuras);
       const result=settle(paid,spell,selection.actorId,change.entityId,change.data.degree as DegreeOfSuccess,change.data.basePackets as unknown as DamagePacket[],g,sides=>{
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
     const flight=gusting?.order==='before'?planGustingFlight(state,request,gusting,g,random):undefined;
     if(gusting?.order==='before'&&!flight)throw Error('Gusting Spell flight is no longer available');
     const interruption=rollSpellDisruption(actorFor(flight?.state??state,request.actorId)!,spell,dieRollerFromRandom(random));
     return {status:interruption.success?'continue':'disrupted',changes:flight?.outcome.changes??[],events:[...(flight?.outcome.events??[]),...(interruption.dc===null?[]:[event('casting-flat','check.after',{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:interruption.sources})])],trace:flight?.outcome.trace??[]};
   },
   settleLifecycle:(state,_request,_output,context)=>{
     const flight=gusting?.order==='after'&&context.status==='completed'?planGustingFlight(state,request,gusting,g,context.random):undefined;
     return {changes:flight?.outcome.changes??[],events:flight?.outcome.events??[],trace:flight?.outcome.trace??[]};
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
