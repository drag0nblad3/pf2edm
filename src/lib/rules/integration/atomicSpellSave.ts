import {touchSpellReachBonus} from '../../ancestryCombatPassives';
import {longerTouch} from '../spellcasting/wizardSpellshape';
import type {EventResolution} from '../core/contracts';
import {cannotAct} from '../combat/conditionState';
import {shapeProvokes} from './spellshapes';
import {createCastReactionStart} from './spellCastReaction';
import {mutate as combatMutate} from './basicCombatState';
import {planHostileTargetHistory,applyHostileTargetHistory,OBSERVED_TARGET_CHANGE} from './classFeatsL4NonCoreMartial';
import {movementSaveContext} from './deadweightMutagenRules';
import {SPELL_ANSWER,answerSpell,applySpellAnswer} from './spellAnswer';
import {castsThisTurn} from './constructCompanion';
import {classFeatSpatialSaveModifiers} from '../combat/classFeatPassives';
import {planHostileSaveActionExpiry,applyHostileConditionExpiry,HOSTILE_CONDITION_EXPIRY} from './hostileConditionExpiry';
import {checkCreatureLine as classFeatAuraLine} from '../combat/visibility';
import {planCastExecution} from './spellCastResources';
import {gustingSource,gustingEligible,gustingShapeIssue,planGustingFlight,gustingMoveChange,type GustingChoice} from './directGustingSpell';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {CONSUME_SPELL_DEFENSE,consumeSpellDefense,spellDefenseChanges,armedDefenseModifiers} from './armedDefense';
import {auraSaveModifiers} from './commanderBannerAura';
import {combatEffectClock} from './reviewedAuraBoundary';
import {boneArmorTemplate} from './ruggedTravel';
import {planMidTurnStunSettlement,applyMidTurnStunSettlement} from './combatTurnSettlement';
import {witchConditionValue} from './witchHexEffects';
import {psycheDamageBonus} from './psychicPsyche';
import {combatLightsForState} from './wispAbilities';
import type {Combatant,SpellEntry,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionRequest,Json,RandomSource,RuleEvent,RuleSource,StateChange,ReactionDecision} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {planSpellCastDebit,type SpellCastDebitResult} from './spellCastDebit';
import type {SaveTargetPlan} from './atomicSpellTargetPlan';
import type {CastExecutionSelection} from './spellCastResources';
import {validateSpellSaveOutcomes} from './spellSaveOutcomes';
import {isImmuneToSpell,validateSpellImmunity} from './spellImmunity';
import {spellCastingIssue,spellActionTraits,spellEffectImmunity,rollSpellDisruption} from './spellDisruption';
import {planAtomicSaveTargets} from './atomicSpellTargetPlan';
import {resolveSpellDC,resolveSpellSave} from './spellChecks';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {getTargetVisibilityState} from '../../combatEngine';
import {rollFormula} from '../../pf2eRules';
import {rollSpellDamagePackets,addSpellStatusDamage,sorcerousPotency} from '../../spellEffects';
import {parseDamageFormula} from '../resolution/damageFormula';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {nativeRegenerationIssue,regenerationPhaseKind} from './nativeRegenerationAuthority';
import {settleSpellSaveOutcome as settle} from './saveOutcomeSettlement';
import {createDamageWindows,damagePhase,resumeDamagePhase,type DamageDecision} from './nativeDamageWindows';
import {resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData,type SaveResponseReceipt} from './nativeSaveResponses';
import {recipientCapabilityIssue} from './atomicSpellSaveRecipients';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {mitigationEventFields} from '../combat/attackVfx';
import {composeSaveBatch,replaySaveBatchRecipient} from './saveOutcomeBatch';
import {deduceSaveModFromHiddenSave,mergeBound,updateCombatantsWithEnemyIntel} from '../../enemyIntel';
import {equalJson} from '../core/predicates';
import {reviewedAtomicDirectSaveSource} from '../../pf2eRulesCompendium';
import {bloodMagicChoice,bloodMoveIssue,settleBloodMagicModifier} from './sorcererBloodMagic';

import {costs,actionId,isAreaRequest,targetPlan as ordinaryTargetPlan,selectionFor,gustingActionId,gustingChoiceFor,shapedActionId,spellshapeFor,relayFor} from './atomicSpellSaveRequest';
import {effectiveSpellRank as castRank} from './spellChecks';
import {SPELL_RELAY_DEBIT,payForRelay,relayOk} from './warpSpace';
import {shapeSpell,spellshapeAction,spellshapeIssue,payForSpellshape,spellshapeSource,SPELLSHAPE_DEBIT,VAMPIRIC_SPELL_TEMP_HP,spellshapeKind,spellshapeCost,type SpellshapeChoice} from './spellshapes';
import {planBlessedSpell,planGraspingSpirits,planSpellshapeRiders,applySpellshapeRider,spellshapeTargetIssue,SPELLSHAPE_RIDER} from './spellshapeRiders';
import {channelersStanceDamageBonus} from './classFeatsL4NonCoreCasters';
import {meddlingSpellDamage} from './meddlingFutures';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
const source:RuleSource={id:'spell:direct-save',kind:'spell',name:'Cast a Spell (direct save pilot)'};
const registry=new RuleRegistry();
for(const cost of costs)for(const area of [false,true])registry.registerAction({id:actionId(cost,area),source,automation:'automated',traits:{},
 costs:[{id:actionId(cost,area)+':actions',resource:'actions',amount:cost}],
 // Source-bound targetPlan enforces the actual spell's count; the registry
 // ceiling must not prevent an ordinary heightened multi-target cast.
 target:{min:area?0:1,max:128,kind:'creature'},effects:[{id:actionId(cost,area)+':resolve',type:'spell.direct-save',data:{}}]});
for(const cost of costs)for(const area of [false,true])for(const free of [false,true]){
 const id=shapedActionId(cost,area,free);
 registry.registerAction({id,source,automation:'automated',traits:{},costs:[{id:id+':actions',resource:'actions',amount:cost+(free?0:1)}],
  target:{min:area?0:1,max:128,kind:'creature'},effects:[{id:id+':resolve',type:'spell.direct-save',data:{}}]});
}
for(const cost of [1,2] as const)registry.registerAction({id:gustingActionId(cost),source:gustingSource,automation:'automated',traits:{},costs:[{id:gustingActionId(cost)+':actions',resource:'actions',amount:cost+1}],target:{min:1,max:128,kind:'creature'},effects:[{id:gustingActionId(cost)+':resolve',type:'spell.direct-save',data:{}}]});
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
/** Spell Relay's origin travels with the casting choice. */
const relayChoice=(selection:CastExecutionSelection):Record<string,Json>=>selection.warpFrom?.relayId===undefined?{}:{warpFrom:{...selection.warpFrom}};
export function directSaveSpellRequest(id:string,selection:CastExecutionSelection,targetId:string|readonly string[],bloodMagic?:string):ActionRequest{
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost),targetIds:typeof targetId==='string'?[targetId]:[...targetId],choices:{optionKey:selection.optionKey,rank:selection.rank,...(bloodMagic?{bloodMagic}:{}),...relayChoice(selection)}};
}
export function gustingSaveSpellRequest(id:string,selection:CastExecutionSelection,targetId:string|readonly string[],choice:GustingChoice):ActionRequest|undefined{
 if(selection.actionCost!==1&&selection.actionCost!==2)return;
 return {id,actorId:selection.actorId,actionId:gustingActionId(selection.actionCost),targetIds:typeof targetId==='string'?[targetId]:[...targetId],choices:{optionKey:selection.optionKey,rank:selection.rank,gustingOrder:choice.order,gustingX:choice.x,gustingY:choice.y}};
}
/** A spellshape composed with a direct or area save spell. Area recipients
 * come from the shaped spell (Widen Spell changes the area). */
export function shapedSaveSpellRequest(id:string,selection:CastExecutionSelection,kind:SpellshapeChoice,target:{targetIds:string|readonly string[]}|{aim:{x:number;y:number}|undefined;state:readonly Combatant[];spell:SpellEntry;g:StrikeGeometry}):ActionRequest|undefined{
 if('targetIds' in target)return {id,actorId:selection.actorId,actionId:shapedActionId(selection.actionCost,false,!spellshapeCost(kind)),targetIds:typeof target.targetIds==='string'?[target.targetIds]:[...target.targetIds],choices:{optionKey:selection.optionKey,rank:selection.rank,spellshape:kind}};
 const shapeKind=spellshapeKind(kind),shaped=shapeKind&&shapeSpell(target.spell,shapeKind,selection.actionCost);
 if(!shaped)return;
 const planned=planAtomicSaveTargets(target.state,selection.actorId,shaped,{kind:'area',aim:target.aim},target.g.encounter,target.g.tileMap);
 if(!planned.ok)return;
 return {id,actorId:selection.actorId,actionId:shapedActionId(selection.actionCost,true,!spellshapeCost(kind)),targetIds:planned.plan.targets.map(t=>t.id),choices:{optionKey:selection.optionKey,rank:selection.rank,...(target.aim?{aimX:target.aim.x,aimY:target.aim.y}:{}),spellshape:kind}};
}
/** Recipients must match the freshly derived area plan. */
export function areaSaveSpellRequest(id:string,selection:CastExecutionSelection,aim:{x:number;y:number}|undefined,state:readonly Combatant[],spell:SpellEntry,g:StrikeGeometry):ActionRequest|undefined{
 const planned=planAtomicSaveTargets(state,selection.actorId,spell,{kind:'area',aim},g.encounter,g.tileMap,undefined,selection.warpFrom);
 if(!planned.ok)return;
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost,true),targetIds:planned.plan.targets.map(t=>t.id),choices:{optionKey:selection.optionKey,rank:selection.rank,...(aim?{aimX:aim.x,aimY:aim.y}:{}),...relayChoice(selection)}};
}
const actorFor=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
function castCapabilityIssue(state:readonly Combatant[],selection:CastExecutionSelection,spell:SpellEntry,casterIndex:number,g:StrikeGeometry,area:boolean):string|undefined{
 const caster=actorFor(state,selection.actorId);
 if(!caster||caster.side!=='pc'||caster.defeated)return 'Invalid caster';
 const castingIssue=spellCastingIssue(caster,spell,g.tileMap);if(castingIssue)return castingIssue;
 try{combatEffectClock(state,g);}catch(e){return e instanceof Error?e.message:String(e);}
 if(g.reviewedAuras&&state.some(c=>boneArmorTemplate(c)!==undefined)&&(spell.damageType==='bludgeoning'||spell.damageComponents?.some(c=>c.type==='bludgeoning')))return 'Aura-aware nested damage retaliation not migrated';
 if(!castsThisTurn(caster,g.turnOwnerId))return 'Linked or off-turn casting not migrated';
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
 if(caster.conditions.some(c=>['Hidden','Undetected','Confused','Fleeing','Sure Strike','Guidance'].includes(c.name)))return 'Caster action or check effects not migrated';
 }
export type DeliveredSavePlan=Pick<Extract<SpellCastDebitResult,{ok:true}>,'spell'|'casterIndex'|'castKind'>;
type DeliveredSave={cast:DeliveredSavePlan;targets:SaveTargetPlan;area:boolean;deferDamageIds?:readonly string[]};
function createPilot(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,delivered?:DeliveredSave){
 const targetPlan=delivered?()=>({ok:true as const,plan:delivered.targets}):ordinaryTargetPlan;
 const phaseKind=regenerationPhaseKind('spell-save-v1',g.regeneration);
 const selection=selectionFor(request);
 const gusting=gustingChoiceFor(request);
 const shape=spellshapeFor(request);
 const relay=relayFor(request);
 const shapeActions=gusting?1:shape?spellshapeCost(request.choices?.spellshape):0;
 const shapeDebit=shapeActions&&selection?planCombatActionDebit(snapshot.state,request.actorId,1,0,shape?spellshapeAction(shape,snapshot.state.find(a=>a.id===request.actorId)).id:'ordinary'):undefined;
 const preCast=shapeDebit?applyCombatActionDebit(snapshot.state,shapeDebit):snapshot.state;
 const plan=delivered?{ok:true as const,...delivered.cast,state:[...snapshot.state]}:selection&&(!shapeActions||shapeDebit)?planSpellCastDebit(preCast,selection):undefined;
 const spell=plan?.ok?plan.spell:undefined;
 // The spell as cast: a spellshape changes range, area or traits. Source
 // admission still checks the unshaped published spell.
 const touchCaster=actorFor(snapshot.state,request.actorId),touched=spell&&selection&&touchCaster?longerTouch(spell,selection.actionCost,touchSpellReachBonus(touchCaster)):spell;
 const cast=touched&&shape&&selection?shapeSpell(touched,shape,selection.actionCost):touched;
 const actualSource:RuleSource=spell?{id:reviewedAtomicDirectSaveSource(spell,actorFor(snapshot.state,request.actorId)?.level)??spell.id,kind:'spell',name:spell.name,...(spell.sourceBook?{origin:spell.sourceBook}:{})}:source;
 const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:request.id+':'+suffix,type,transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:request.targetIds,data});
 const area=delivered?.area??isAreaRequest(request),bloodMagic=typeof request.choices?.bloodMagic==='string'?request.choices.bloodMagic:undefined;
 const validate=(state:readonly Combatant[])=>{
   const caster=actorFor(state,request.actorId);
   let issue=nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??(g.regeneration?.grants.length&&(g.reviewedAuras||bloodMagic)?'Combined regeneration spell effects not migrated':g.reviewedAuras&&bloodMagic?'Aura-aware Blood Magic not migrated':!selection||!plan?.ok||!spell?'Invalid or unavailable casting selection':bloodMagic&&(!caster||!bloodMagicChoice(caster,plan,bloodMagic)||request.targetIds.length!==1||spell.targetType==='multiEnemy')?'Invalid Blood Magic choice':undefined)??
    (bloodMagic&&caster&&plan?.ok?bloodMoveIssue(state,caster.id,bloodMagicChoice(caster,plan,bloodMagic)!,request.choices?.bloodMove,g):request.choices?.bloodMove!==undefined?'Unexpected blood magic movement':undefined);
   if(!issue&&relay&&spell&&!relayOk(state,request.actorId,spell,relay,g))issue='Spell Relay needs an ally with the feat, a reaction and a place within the range of this spell';
   if(!issue&&selection&&plan?.ok&&spell){
     let castingState=state;
     if(shape){
       const castOption=caster&&planCastExecution({...caster,castScene:state},selection);
       issue=!caster||!cast?'Spellshape unavailable for this spell':castOption?.ok&&castOption.option.psiAmp?'An amp cannot be combined with a spellshape':spellshapeIssue(state,caster,shape,spell,selection.actionCost,g,request.choices?.spellshape)??spellshapeTargetIssue(state,request,spell,plan.castKind);
     }
     if(gusting){
       const castOption=caster&&planCastExecution({...caster,castScene:state},selection);
       issue=!caster||!gustingEligible(caster,spell)||!shapeDebit||!castOption?.ok||castOption.option.psiAmp||castOption.option.bondedRecall||plan.castKind==='item'||plan.castKind==='staff'||plan.castKind==='scroll'||plan.castKind==='wand'?'Gusting Spell needs an eligible owned spell and spellshape action':gustingShapeIssue(caster,state,g);
       if(!issue){
         const flight=planGustingFlight(plan.state,request,gusting,g);
         if(!flight)issue='Choose a legal Fly of up to 10 feet without an unsupported movement reaction';
         else if(gusting.order==='before')castingState=flight.state;
       }
     }
     const targets=targetPlan(castingState,request,cast??spell,g);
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
     const caster=actorFor(state,request.actorId)!,roll=dieRollerFromRandom(random),effectClock=combatEffectClock(state,g);
     const bloodChange=(degree?:DegreeOfSuccess):StateChange[]=>bloodMagic?[{id:request.id+':blood-magic',entityId:caster.id,type:'spell.blood-magic',source:actualSource,data:{...(degree?{degree}:{})}}]:[];
     const planned=targetPlan(state,request,cast??spell,g);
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
       check:(preEffect,origin,recipient,_plan,die,around)=>{
         const immune=spellEffectImmunity(recipient,spell,origin);
         if(immune.length||isImmuneToSpell(recipient,spell,origin.id,g.encounter.id)){
           events.push(perTarget(recipient.id,'immune','check.after',{immune:true}));
           trace.push({phase:'effect',ruleId:spell.id,outcome:'suppressed',detail:'Target immune',source:actualSource});
           return {kind:'skipped',detail:'immune'};
         }
         const visibility=getTargetVisibilityState(origin,recipient,g.encounter,g.tileMap,combatLightsForState(g.lightSources,preEffect),g.darknessZones);
         if(!delivered&&!area&&visibility.flatCheckDC){
           const flat=resolveFlatCheck(visibility.flatCheckDC,die);
           events.push(perTarget(recipient.id,'target-flat','check.after',{natural:flat.natural,dc:visibility.flatCheckDC,success:flat.success}));
           if(!flat.success)return {kind:'skipped',detail:'visibility'};
         }
         return {kind:'resolved',check:resolveNativeSaveResponses(recipient,{save,traits:(cast??spell).traits??[],magical:true,spell:true,harmful:!!((cast??spell).damageFormula||(cast??spell).damageComponents?.length),turnOwnerId:g.turnOwnerId,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds}),originId:request.actorId,inflicts:movementSaveContext((cast??spell).saveOutcomes).inflictedConditions},(subject,natural,extra)=>resolveSpellSave(origin,subject,spell,save,natural,dc,[...(area?[]:armedDefenseModifiers(subject,'targeted-spell')),...(_plan.coverBonus?[{source:'area:cover',type:'circumstance' as const,value:_plan.coverBonus}]:[]),...extra,...auraSaveModifiers(preEffect,subject,save,spell.traits,g),...classFeatSpatialSaveModifiers(preEffect,subject,save,spell.traits,area,(a,b)=>!classFeatAuraLine(a,b,g.tileMap).blocked)],{effectClock,...(area&&origin.size?{areaOriginSize:origin.size}:{})}),die,windows,fortuneEnabled,around,g.tileMap)};
       },
       rollDamage:die=>addSpellStatusDamage(rollSpellDamagePackets(spell,f=>rollFormula(f,die).total,caster),Math.max(sorcerousPotency(caster,plan.castKind,spell.rank),witchConditionValue(caster,'Stoke the Heart'),psycheDamageBonus(caster,spell,plan.castKind,sc),channelersStanceDamageBonus(caster,spell,plan,spell.rank),meddlingSpellDamage(caster,spell.rank)),caster,spell.rank),
       settle:(working,recipient,result,base,die)=>{
         const run=()=>settle(applyNativeSaveResponses(working,recipient.id,{save,traits:(cast??spell).traits??[],magical:true,spell:true,harmful:!!((cast??spell).damageFormula||(cast??spell).damageComponents?.length),turnOwnerId:g.turnOwnerId,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds}),originId:request.actorId,inflicts:movementSaveContext((cast??spell).saveOutcomes).inflictedConditions},saveResponseData(result),fortuneEnabled),cast??spell,caster.id,recipient.id,result.degree,base,g,die,dc,request.id,defensiveEnabled?windows:undefined,delivered?.deferDamageIds?.includes(recipient.id)===true);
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
       if((!delivered?.deferDamageIds?.includes(target.id)&&preview.outcome.packets.length)||preview.outcome.persistent.length)events.push({...perTarget(target.id,'damage','damage.after',{amount:preview.damage,hpLost:preview.hpDamage,damageType:spell.damageType??'force',...mitigationEventFields('mitigation' in preview?preview.mitigation:undefined)}),targetIds:[preview.damageRecipientId]});
       if('boneArmor' in preview)for(const hit of preview.boneArmor?.hits??[]){
         const reactionEvent=(phase:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({...perTarget(target.id,'bone-armor:'+phase+':'+hit.targetId,phase,data),actorId:target.id,actionId:'creature:bone-armor',targetIds:[hit.targetId]});
         events.push(reactionEvent('check.degree',{degree:hit.degree,saveType:'reflex'}),reactionEvent('damage.after',{amount:hit.amount,hpLost:hit.hpLost}));
       }
       for(const [i,condition] of preview.outcome.conditions.entries())events.push(perTarget(target.id,'condition:'+i,'condition.apply',{condition:condition.name,...(condition.value===undefined?{}:{value:condition.value})}));
     }
     return {changes:[...changes,...bloodChange(bloodDegree)],events,trace,...(delivered?.deferDamageIds?{deferredPackets:Object.fromEntries(batch.entries.flatMap(e=>e.kind==='resolved'&&delivered.deferDamageIds!.includes(e.recipient.id)?[[e.recipient.id,e.settlement.outcome.packets]]:[]))}:{})};
   };
 const beginCast=(state:readonly Combatant[],random:RandomSource):EventResolution=>{
     if(!spell)throw Error('Spell unavailable');
     const casting=actorFor(state,request.actorId);
     if(!casting||casting.defeated||casting.currentHp<=0||cannotAct(casting))return {status:'disrupted',changes:[],events:[],trace:[]};
     const flight=gusting?.order==='before'?planGustingFlight(state,request,gusting,g,random):undefined;
     if(gusting?.order==='before'&&!flight)throw Error('Gusting Spell flight is no longer available');
     const interruption=rollSpellDisruption(actorFor(flight?.state??state,request.actorId)!,spell,dieRollerFromRandom(random));
     const working=flight?.state??state;
     const expiry=interruption.success?planHostileSaveActionExpiry(working,request.id,request.actorId,request.targetIds,actualSource):[];
     const answers=interruption.success&&plan?.ok?answerSpell(expiry.reduce((s,c)=>applyHostileConditionExpiry(s,c),[...working]),{id:request.id,casterId:request.actorId,tradition:actorFor(state,request.actorId)?.spellcasters?.[plan.casterIndex]?.tradition??spell.tradition,targetIds:request.targetIds},g,dieRollerFromRandom(random)):{changes:[],events:[]};
     return {status:interruption.success?'continue':'disrupted',changes:[...(flight?.outcome.changes??[]),...expiry,...answers.changes],events:[...(flight?.outcome.events??[]),...(interruption.dc===null?[]:[event('casting-flat','check.after',{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:interruption.sources})]),...answers.events],trace:flight?.outcome.trace??[]};
   };
 const castStart=spell&&selection?createCastReactionStart({encounter:g.encounter,tileMap:g.tileMap,strike:g},request,gusting||shapeProvokes(request,actorFor(snapshot.state,request.actorId))?{...(cast??spell),traits:[...(cast??spell).traits??[],'manipulate']}:cast??spell,false,(state,change)=>ports.mutate(state,change),beginCast):undefined;
 const ports:ResolverPorts<Combatant[]>={
   context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,source:d.source,actionId:d.id,traits:spell?{action:spellActionTraits(cast??spell).map(id=>({id}))}:{},options:[],facts:{}}),
   validate:(state)=>validate(state),
   effectSupport:(state)=>validate(state),
   pay:(_state,action):readonly StateChange[]=>{
     if(!selection||!spell||action.costs.length!==1||action.costs[0].amount!==selection.actionCost+shapeActions)throw Error('Invalid cast payment');
     return [...(relay?[{id:request.id+':spell-relay',entityId:relay.relayId!,type:SPELL_RELAY_DEBIT,source:actualSource,data:{}}]:[]),...(gusting?[{id:request.id+':gusting-debit',entityId:request.actorId,type:'spell.gusting-debit',source:gustingSource,data:{}}]:[]),...(shape?[{id:request.id+':spellshape-debit',entityId:request.actorId,type:SPELLSHAPE_DEBIT,source:spellshapeSource(shape,request.choices?.spellshape),data:{spellshape:request.choices!.spellshape!}}]:[]),{id:request.id+':debit',entityId:request.actorId,type:'spell.debit',source:actualSource,data:{optionKey:selection.optionKey,rank:selection.rank,cost:selection.actionCost}}];
   },
   finalize:(initial,state,request,action,status)=>[
     ...planMidTurnStunSettlement(initial,state,g.turnOwnerId,request,action.definition.source),
     ...(status==='completed'&&!area?planHostileTargetHistory(state,request.id,request.actorId,request.targetIds,actualSource):[]),
     ...(status==='completed'&&!area?spellDefenseChanges(state,request,actualSource):[]),
     ...(status==='completed'?planHostileSaveActionExpiry(state,request.id,request.actorId,request.targetIds,actualSource,true):[]),
   ],
   mutate:(state,change)=>{
     if(change.type===OBSERVED_TARGET_CHANGE){
       const [expected]=planHostileTargetHistory(state,request.id,request.actorId,request.targetIds,actualSource);
       if(area||!expected||JSON.stringify(expected)!==JSON.stringify(change))throw Error('Invalid spell targeting history');
       return applyHostileTargetHistory(state,change);
     }
     if(change.type===HOSTILE_CONDITION_EXPIRY)return applyHostileConditionExpiry(state,change);
     if(change.type===SPELL_ANSWER)return applySpellAnswer(state,change,g);
     if(shape&&change.type===SPELLSHAPE_DEBIT){
       if(change.entityId!==request.actorId||change.data.spellshape!==request.choices?.spellshape)throw Error('Invalid spellshape debit');
       return payForSpellshape(state,request.actorId,request.choices?.spellshape,spell,castRank(spell!,state.find(a=>a.id===request.actorId)?.level??1),g);
     }
     if(relay&&change.type===SPELL_RELAY_DEBIT){
       if(change.entityId!==relay.relayId)throw Error('Unbound Spell Relay payment');
       return payForRelay(state,relay.relayId!);
     }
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
       return result.state;
     }
     if(change.type==='spell.blood-magic'){
       if(!plan?.ok||!bloodMagic)throw Error('Blood Magic unavailable');
       return settleBloodMagicModifier(state,request.actorId,request.targetIds[0],plan,bloodMagic,{kind:'save',degree:change.data.degree as DegreeOfSuccess|undefined,completed:true},{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,applicationId:request.id+':blood-magic'},{encounter:g.encounter,tileMap:g.tileMap,move:request.choices?.bloodMove});
     }
     if(change.type===SPELLSHAPE_RIDER)return applySpellshapeRider(state,change,request,g);
     if(change.type===VAMPIRIC_SPELL_TEMP_HP){
       const amount=Number(change.data.amount);
       if(change.entityId!==request.actorId||!Number.isSafeInteger(amount)||amount<=0)throw Error('Invalid Vampiric Spell temp HP receipt');
       return state.map(c=>c.id===request.actorId?grantCombatTemporaryHp(c,amount,'Vampiric Spell',true):c);
     }
     if(change.type==='spell.save-outcome'){
       const result=replaySaveBatchRecipient(state,request,change,{save:spell.saveType!,traits:(cast??spell).traits??[],magical:true,spell:true,harmful:!!((cast??spell).damageFormula||(cast??spell).damageComponents?.length),turnOwnerId:g.turnOwnerId,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds}),originId:request.actorId,inflicts:movementSaveContext((cast??spell).saveOutcomes).inflictedConditions},g.outcomeWindows===true&&!g.reviewedAuras,g.nowSeconds,(paid,roll,windows)=>
         settle(paid,cast??spell,selection.actorId,change.entityId,change.data.degree as DegreeOfSuccess,change.data.basePackets as unknown as DamagePacket[],g,roll,Number(change.data.dc),request.id,windows,delivered?.deferDamageIds?.includes(change.entityId)===true));
       const target=actorFor(state,change.entityId)!;
       const save=spell.saveType!;
       const bound=deduceSaveModFromHiddenSave(Number(change.data.dc),change.data.rawDegree as DegreeOfSuccess,Number(change.data.saveDelta));
       return target.side!=='enemy'||bound.min===undefined&&bound.max===undefined?result.state:updateCombatantsWithEnemyIntel(result.state,target.id,intel=>({...intel,saves:{...intel.saves,[save]:mergeBound(intel.saves[save],bound)}}));
     }
     return combatMutate([...state],change,g.regeneration,g);
   },
   onStart:(state,action,_event,random)=>castStart?castStart.open(state,action,random):beginCast(state,random),
   resumeStart:(state,action,value,response,random)=>{if(!castStart)throw Error('No casting window');return castStart.resume(state,action,value,response,random);},
   settleLifecycle:(state,_request,output,context)=>{
     const riders=shape&&spell&&context.status==='completed'?planSpellshapeRiders(context.snapshot.state,request,spell,castRank(spell,actorFor(context.snapshot.state,request.actorId)?.level??1),output.events,g):[];
     const grasp=shape==='grasping-spirits'&&spell&&plan?.ok&&context.status==='completed'?planGraspingSpirits(state,request,spell,actorFor(state,request.actorId)?.spellcasters?.[plan.casterIndex],context.random):undefined;
     const blessed=shape==='blessed'&&spell&&plan?.ok&&context.status==='completed'?planBlessedSpell(state,request,castRank(spell,actorFor(state,request.actorId)?.level??1),actorFor(state,request.actorId)?.spellcasters?.[plan.casterIndex],context.random):undefined;
     const flight=gusting?.order==='after'&&context.status==='completed'?planGustingFlight(state,request,gusting,g,context.random):undefined;
     return {changes:[...riders,...(grasp?.changes??[]),...(blessed?.changes??[]),...(flight?.outcome.changes??[])],events:[...(grasp?.events??[]),...(blessed?.events??[]),...(flight?.outcome.events??[])],trace:flight?.outcome.trace??[]};
   },
   resolve:(state,_action,random)=>run(state,random),
   resolvePhased:(state,_action,random)=>damagePhase(phaseKind,random,(rng,decisions)=>run(state,rng,decisions),[],[],false),
   resumeResolution:(state,_action,value,decision,random,history)=>resumeDamagePhase(phaseKind,random,value,decision,history,(rng,decisions)=>run(state,rng,decisions),false)
 };
 return {resolver:new ActionResolver(registry,ports,COMBAT_RULESET_VERSION),run,mutate:ports.mutate};
}
export function previewDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry){
 return createPilot(snapshot,request,g).resolver.availability(snapshot,request);
}
export function executeDirectSaveSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,expectedRevision:number,g:StrikeGeometry,random:RandomSource){
 return createPilot(snapshot,request,g).resolver.execute(snapshot,request,expectedRevision,random);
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
 return createPilot(snapshot,request,g).resolver.resume(snapshot,decision,snapshot.revision,random);
}

/** Subordinate save effects reuse the normal save batch and deterministic receipt
 * mutation without paying a second Cast a Spell action or creating a second root. */
export function deliveredSaveEffects(state:Combatant[],request:ActionRequest,g:StrikeGeometry,delivery:DeliveredSave,random:RandomSource){
 const snapshot={state,revision:0,receipts:[]} as RuleSnapshot<Combatant[]>;
 return createPilot(snapshot,request,{...g,defensiveWindows:false,outcomeWindows:false},delivery).run(state,random);
}
export function applyDeliveredSaveEffect(state:Combatant[],request:ActionRequest,g:StrikeGeometry,delivery:DeliveredSave,change:StateChange){
 if(change.type!=='spell.save-outcome'||!request.targetIds.includes(change.entityId))throw Error('Invalid subordinate spell-save outcome');
 const snapshot={state,revision:0,receipts:[]} as RuleSnapshot<Combatant[]>;
 return createPilot(snapshot,request,{...g,defensiveWindows:false,outcomeWindows:false},delivery).mutate(state,change);
}
