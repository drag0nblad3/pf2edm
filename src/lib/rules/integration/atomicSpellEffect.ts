import {touchSpellReachBonus} from '../../ancestryCombatPassives';
import {longerTouch} from '../spellcasting/wizardSpellshape';
import {shapeProvokes} from './spellshapes';
import {recordSelfCast} from './vitalityRiders';
import {planHostileTargetHistory,applyHostileTargetHistory,OBSERVED_TARGET_CHANGE} from './classFeatsL4NonCoreMartial';
import {vengeanceOath} from '../combat/championOaths';
import {isLiving} from '../../spellEffects';
import {answerSpell} from './spellAnswer';
import {canReceiveItem,sendsItem} from './thoughtfulGift';
import {benefitsCaster,tetheredCreature} from './astralTether';
import {SPELL_RELAY_DEBIT,payForRelay,relayOk,warpSquareOk,warpedCaster,warpedState} from './warpSpace';
import {castsThisTurn} from './constructCompanion';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {mixedDamageTypes,spellStatusBonus} from './spellStatusBonus';
import {itemActivationDC} from '../spellcasting/itemSpellActivation';
import {counterspellUnasked} from './counterspell';
import {applyPreparedCounteractChange,PREPARED_COUNTERACT_CHANGE,type Countercast} from './preparedCounteractReaction';
import {gustingPoint,gustingCastDebit,planGustingFlight,gustingFlightEffect,createGustingFlightHandler,GUSTING_PAYMENT,gustingSource} from './gustingSpell';
import {applyCombatActionDebit,planCombatActionDebit} from './combatActionDebit';
import {deliveryFamiliar,deliveryRoute,settleDelivery} from './spellDelivery';
import {CONSUME_SPELL_DEFENSE,consumeSpellDefense,spellDefenseChanges} from './armedDefense';
import {isImmuneToSpell} from './spellImmunity';
import {accompanist} from './familiarSupport';
import {resolveCombatSkillCheck} from '../combat/statistics';
import {isBardComposition,clearBardComposition,fortissimoCheck,lingeringCompositionOutcome} from './bardComposition';
import {witchHex} from './witchPatrons';
import {openWitchPatronTrigger} from './witchPatronEffects';
import {illusionChoice,placesIllusion} from './nativePsychicLeaves';
import {revealed} from '../combat/stealthDetection';
import {MENTAL_BALM_CHANGE,applyMentalBalm,mentalBalmChange,mentalBalmChoice,mentalBalmIssue} from './mentalBalm';
import {planCastResources} from './spellCastResources';
import {grantedMoveChoice,grantsMove} from './nativePrimitiveGrantedMove';
import {primitiveSpellRow,primitiveSpellIssue,bindPrimitiveSpellAction,primitiveEmanationTargets,supportsNativeSpellAttackWard} from './primitiveSpellBinding';
import {compiledAllyTargets,withDirectedChannel} from './primitiveSpellRecipients';
import {compiledAllyArea} from '../../compendium/compiledSpells';
import {applyAttackWardSave,attackWardTurnId,planAttackWardSave} from './attackWard';
import {planMidTurnStunSettlement,applyMidTurnStunSettlement} from './combatTurnSettlement';
import {combatLightsForState} from './wispAbilities';
import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,RuleSource,RuleEvent,ReactionDecision,EventResolution,Json,StateChange} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {rangedAttackThreats,rootManipulateReactionIssue,rootReactionWindowsEnabled} from './manipulateReactionDriver';
import {createCastReactionStart} from './spellCastReaction';
import {mutate as combatMutate} from './basicCombatState';
import {planHostileConditionExpiry} from './hostileConditionExpiry';
import {RuleRegistry} from '../core/ruleRegistry';
import {EffectRegistry,effectOccurrenceKey,type EffectInvocation} from '../core/effectRegistry';
import {buildRecipientEffectPlan} from './recipientEffectPlan.mjs';
import {printedAfflictionImmunity} from './nativePrimitiveAffliction';
import {registerCompiledRecipientPrimitives,applyCompiledRecipientChange,type CompiledRecipientBinding} from './compiledRecipientEffect';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {planSpellCastDebit} from './spellCastDebit';
import type {CastExecutionSelection} from './spellCastResources';
import {MAGIC_HIDE_SOURCE,chosenEffect} from '../effects/compiledEffects';
import {applyLiveCompiledEffect,liveCompiledEffectIssue} from './liveCompiledEffects';
import {spellActionTraits,spellEffectImmunity,rollSpellDisruption,spellCastingIssue} from './spellDisruption';
import {planProjectileAllocation} from './spellAllocation';
import {resolveSpellTargetSelection} from './spellTargetSelection';
import {validateSpellPoint,resolveSpellArea} from './spellTargeting';
import {planAtomicSaveTargets,planReviewedMultiAreaCast} from './atomicSpellTargetPlan';
import {isRecord} from '../core/predicates';
import {getTargetVisibilityState} from '../../combatEngine';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {battleFormIssue} from './battleForms';
import {castsBattleForm} from './battleFormState';
import {selfConditionSpellBinding,registerSelfConditionSpellGrant,applySelfConditionSpellGrant,SELF_CONDITION_CHANGE,SELF_CONDITION_GRANT} from './selfConditionSpell';

import {costs,actionId,selectionFor,withBonusType} from './compiledSpellRequests';
import {effectiveSpellRank as castRank,resolveSpellDC} from './spellChecks';
import {planBlessedSpell,planGraspingSpirits,planSplitShot,planSpellshapeRiders,applySpellshapeRider,spellshapeTargetIssue,inTuneOrigin,SPELLSHAPE_RIDER} from './spellshapeRiders';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {castigationKind,withCastigation,withVengeanceOath,communalHealingIssue,planVitalityRiders,applyVitalityRider,VITALITY_RIDER} from './vitalityRiders';
import {bloodMagicChoice,bloodMoveIssue,settleBloodMagicModifier} from './sorcererBloodMagic';
import {devotionFeatChoice,devotionFeatIssue,withDevotionFeat,DEVOTION_FEAT_DEBIT} from './devotionFeats';
import {afterSpellheartCast,grantSpellheart} from '../effects/spellhearts';
import {skillForTradition} from '../spellcasting/archetypeSlots';
import {isFocusSpellshape,shapeSpell,shapePrimitiveProfile,spellshapeIssue,spellshapeKind,payForSpellshape,spellshapeSource,spellshapeCost,SPELLSHAPE_DEBIT,VAMPIRIC_SPELL_TEMP_HP} from './spellshapes';
export {compiledEffectSpellRequest,compiledAllocatedSpellRequest,compiledAllySpellRequest,compiledAreaSpellRequest,compiledMultiAreaSpellRequest,compiledEmanationSpellRequest,withBonusType} from './compiledSpellRequests';
const source:RuleSource={id:'spell:compiled-effect',kind:'spell',name:'Cast a reviewed effect'};
const compiledRegistry=new RuleRegistry();
const conditionRegistry=new RuleRegistry();
const applyEffectId='apply';
for(const cost of costs)compiledRegistry.registerAction({id:actionId(cost),source,automation:'automated',traits:{},
 costs:[{id:actionId(cost)+':actions',resource:'actions',amount:cost}],target:{min:1,max:1,kind:'creature'},
 effects:buildRecipientEffectPlan({applyId:applyEffectId})});
/** The same cast on several creatures applies the benefit to each of them. */
const severalRegistry=new RuleRegistry();
const severalAction=(cost:number,amount:number)=>({id:actionId(cost),source,automation:'automated' as const,traits:{},
 costs:[{id:actionId(cost)+':actions',resource:'actions',amount}],target:{min:1,max:128,kind:'creature' as const},
 effects:buildRecipientEffectPlan({applyId:applyEffectId,scope:'target'})});
for(const cost of costs)severalRegistry.registerAction(severalAction(cost,cost));
/** In Tune: the shape's action is paid with the composition. */
function shapedSeveralRegistry(cost:number){const r=new RuleRegistry();r.registerAction(severalAction(cost,cost+1));return r;}
const conditionAction=(cost:number,amount:number)=>({id:actionId(cost),source,automation:'automated' as const,traits:{},costs:[{id:actionId(cost)+':actions',resource:'actions',amount}],target:{min:1,max:1,kind:'creature' as const},effects:buildRecipientEffectPlan({applyId:applyEffectId}).map((effect,index)=>index===1?{...effect,type:SELF_CONDITION_GRANT,data:{}}:effect)});
for(const cost of costs)conditionRegistry.registerAction(conditionAction(cost,cost));
/** Security: the self-condition cast paid with one extra action. */
function devotionConditionRegistry(cost:number){const r=new RuleRegistry();r.registerAction(conditionAction(cost,cost+1));return r;}
function makeResolver(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,expectedSpell?:SpellEntry){
 const selection=selectionFor(request);
 const plan=selection?planSpellCastDebit(snapshot.state,selection,expectedSpell,g):undefined;
 const spell=plan?.ok?plan.spell:undefined;
 const owner=snapshot.state.find(c=>c.id===request.actorId);
 const castStatistic=owner&&plan?.ok?plan.publishedStatistic??owner.spellcasters?.[plan.casterIndex]:undefined;
 const counteractTarget=owner&&spell&&castStatistic?{kind:'spell' as const,rank:castRank(spell,owner.level),dc:resolveSpellDC(owner,castStatistic.spellDC,castStatistic.ability).total}:undefined;
 // An item states its own DC, or uses the one for its level.
 const itemDC=spell?.itemActivation&&itemActivationDC(spell.itemActivation),effectTarget=counteractTarget??(spell&&owner&&itemDC?{kind:'spell' as const,rank:castRank(spell,owner.level),dc:itemDC}:undefined);
 const chosen=spell?.compiledEffect&&!castsBattleForm(spell,selection?.programChoice)?chosenEffect(spell.compiledEffect,selection?.programChoice):undefined;
 const definition=chosen&&{...chosen,...(effectTarget?{counteractTarget:effectTarget}:{})};
 const gustingRequested=request.choices?.gustingAfter!==undefined;
 const gusting=gustingPoint(request.choices?.gustingAfter);
 // Cruelty/Mercy/Security: a 2-action devotion cast chosen by the player.
 const devotion=devotionFeatChoice(request.choices?.devotionFeat);
 const rawMarker=spell&&owner&&(request.choices?.devotionFeat===undefined||devotion)?selfConditionSpellBinding(spell,owner,devotion?.kind==='security'?devotion.allyId:undefined,request.targetIds[0],{choice:selection?.programChoice,casterIndex:plan?.ok?plan.casterIndex:undefined,geometry:g}):undefined;
 const marker=rawMarker&&counteractTarget&&!rawMarker.also&&!rawMarker.companion?{...rawMarker,condition:{...rawMarker.condition,counteractTarget}}:rawMarker;
 const rawProfile=spell&&owner&&selection?primitiveSpellRow(spell,owner,selection.actionCost,selection.programChoice,{target:request.targetIds.length===1?snapshot.state.find(c=>c.id===request.targetIds[0]):undefined,encounter:g.encounter}):undefined;
 // A composed spellshape: the shaped spell drives range, area and traits;
 // the unshaped published spell remains the source being cast.
 const shapeRequested=request.choices?.spellshape!==undefined,shape=spellshapeKind(request.choices?.spellshape);
 const shapeActions=shape?spellshapeCost(request.choices?.spellshape):0;
 const touched=spell&&owner&&selection?longerTouch(spell,selection.actionCost,touchSpellReachBonus(owner)):spell;
 const shaped=touched&&shape&&selection?shapeSpell(touched,shape,selection.actionCost):touched!==spell?touched:undefined;
 const touchProfile=rawProfile&&touched&&touched!==spell?shapePrimitiveProfile(rawProfile,touched,'reach'):rawProfile;
 const shapedProfile=touchProfile&&shaped&&shape?shapePrimitiveProfile(touchProfile,shaped,shape):touchProfile;
 // Divine Castigation: the cleric adds their holy/unholy trait to Heal/Harm.
 const castigation=request.choices?.castigation===true&&owner&&shapedProfile?.vitality?castigationKind(owner):undefined;
 const castigated=shapedProfile&&castigation?withCastigation(shapedProfile,castigation):shapedProfile;
 // A champion's oath of vengeance: Lay on Hands harms the sworn enemy.
 const vowed=request.targetIds.length===1?snapshot.state.find(c=>c.id===request.targetIds[0]):undefined;
 const oath=owner&&vowed&&vowed.side!==owner.side&&isLiving(vowed)?vengeanceOath(owner,vowed.id,spell?.publishedSpellSourceId):undefined;
 const sworn=castigated&&oath?withVengeanceOath(castigated,oath):castigated;
 // Directed Channel: an invalid aim leaves no profile, so the cast is refused.
 const directed=sworn&&owner&&request.choices?.directedChannel!==undefined?withDirectedChannel(sworn,owner,request.choices.directedChannel):sworn;
 // Cruelty/Mercy lower the feat's leaves into the devotion program.
 const profile=request.choices?.devotionFeat===undefined?directed:devotion&&directed?withDevotionFeat(directed,devotion):undefined;
 const castSpell=shaped??spell;
 const bloodMagic=typeof request.choices?.bloodMagic==='string'?request.choices.bloodMagic:undefined;
 const deliveryId=request.choices?.deliveryId;
 const courier=deliveryId!==undefined&&owner&&profile&&!spell?.itemActivation?deliveryFamiliar(snapshot.state,owner,profile):undefined;
 const castingSpell=castSpell&&profile?.vitality&&profile.cost>=2?{...castSpell,traits:[...new Set([...(castSpell.traits??[]),'concentrate'])]}:castSpell;
 const projectileTargets=request.choices?.projectileTargets;
 // Warp Space measures the spell from the chosen square; everything else still happens where the caster stands.
 const warp=spell?.warpSpace||selection?.warpFrom?.relayId!==undefined?selection?.warpFrom:undefined,relayId=warp?.relayId;
 const aimed=(state:readonly Combatant[])=>warpedState(state,request.actorId,warp,g.tileMap);
 const allocationFor=(state:readonly Combatant[])=>{
  state=aimed(state);
  const caster=state.find(c=>c.id===request.actorId);
  if(!profile?.allocation||!caster||!Array.isArray(projectileTargets)||!projectileTargets.every(id=>typeof id==='string'))return;
  const allocation=planProjectileAllocation(profile.allocation,caster,projectileTargets as string[],state,profile.row.rangeFt,g.encounter,g.tileMap);
  if(!allocation.ok||JSON.stringify(allocation.allocations.map(a=>a.target.id))!==JSON.stringify(request.targetIds))return;
  return new Map(allocation.allocations.map(a=>[a.target.id,a.count]));
 };
 const allocatedCounts=allocationFor(snapshot.state);
 const aim=request.choices?.areaAim,aims=request.choices?.areaAims,excluded=request.choices?.areaExcludedIds;
 const multiAreaPlanFor=(state:readonly Combatant[])=>{
  state=aimed(state);
  if(!profile?.multiArea||!spell||aim!==undefined||!Array.isArray(aims)||!aims.every(a=>isRecord(a)&&Object.keys(a).length===2&&Number.isSafeInteger(a.x)&&Number.isSafeInteger(a.y)))return;
  const result=planReviewedMultiAreaCast(state,request.actorId,spell,profile.multiArea,aims.map(a=>({x:Number((a as {x:number}).x),y:Number((a as {y:number}).y)})),g.encounter,g.tileMap);
  return result.ok&&JSON.stringify(result.targetIds)===JSON.stringify(request.targetIds)?result:undefined;
 };
 const multiAreaPlan=multiAreaPlanFor(snapshot.state);
 const areaGroupCover=multiAreaPlan&&new Map(multiAreaPlan.plans.map(p=>[p.key,new Map(p.targets.map(t=>[t.id,t.coverBonus]))]));
 const areaPlanFor=(state:readonly Combatant[])=>{
  if(!profile?.area||profile.multiArea||!spell||aim===undefined||aim!==null&&(!isRecord(aim)||Object.keys(aim).length!==2||!Number.isSafeInteger(aim.x)||!Number.isSafeInteger(aim.y)))return;
  const point=aim===null?undefined:{x:Number(aim.x),y:Number(aim.y)};
  if(profile.terrainOnly){
   const caster=aimed(state).find(a=>a.id===request.actorId&&!a.defeated);
   if(!caster||!point&&profile.area.type!=='emanation'||request.targetIds.length)return;
   const area=resolveSpellArea(castSpell!,caster,point,profile.rangeFt,g.encounter,g.tileMap);
   return area?{area,targets:[] as {id:string;coverBonus:number}[]}:undefined;
  }
  const p=planAtomicSaveTargets(state,request.actorId,castSpell!,{kind:'area',aim:point},g.encounter,g.tileMap,undefined,warp);
  if(!p.ok||JSON.stringify(p.plan.targets.map(t=>t.id))!==JSON.stringify(request.targetIds))return;
  return p.plan;
 };
 const areaPlan=areaPlanFor(snapshot.state);
 const areaCover=areaPlan&&new Map(areaPlan.targets.map(t=>[t.id,t.coverBonus]));
 const areaCells=profile?.areaTerrain?(state:readonly Combatant[])=>{const caster=aimed(state).find(a=>a.id===request.actorId&&!a.defeated);const around=profile.area?.type==='emanation'&&aim===null,area=caster&&spell&&(around||isRecord(aim)&&Number.isSafeInteger(aim.x)&&Number.isSafeInteger(aim.y))?resolveSpellArea(spell,caster,around?undefined:{x:Number((aim as {x:unknown}).x),y:Number((aim as {y:unknown}).y)},profile.rangeFt,g.encounter,g.tileMap):undefined;return area&&[...area.cells].filter(k=>g.tileMap.get(k)?.terrain!=='wall').map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});}:undefined;
 const allyArea=!profile&&!marker?compiledAllyArea(spell):undefined,several=!profile&&!marker&&!!definition&&(!!allyArea||!!spell?.targetCount);
 const registry=profile?new RuleRegistry():several?(shapeActions&&selection?shapedSeveralRegistry(selection.actionCost):severalRegistry):marker?(devotion&&selection?devotionConditionRegistry(selection.actionCost):conditionRegistry):compiledRegistry;
 const mixed=mixedDamageTypes(profile?.steps),bonusType=mixed.length===1||owner?.side!=='pc'?mixed[0]:mixed.find(t=>t===request.choices?.bonusType);
 const primitive=profile&&plan?.ok&&owner?bindPrimitiveSpellAction(registry,request.actionId,profile,plan,owner,g,allocatedCounts,areaCover,areaCells,courier?.id,gustingRequested&&selection&&selection.actionCost<=2?gustingFlightEffect:undefined,areaGroupCover,shapeActions+(devotion?1:0),{bonusType,...(isRecord(aim)?{aim:{x:Number(aim.x),y:Number(aim.y)}}:{}),grantedMove:grantedMoveChoice(request.choices?.grantedMove),illusion:illusionChoice(request.choices?.illusion),warpFrom:warp,tether:request.choices?.tether===true,sendItem:typeof request.choices?.sendItem==='string'?request.choices.sendItem:undefined}):undefined;
 const actualSource:RuleSource=primitive?registry.action(request.actionId)!.source:spell?{id:spell.id,kind:'spell',name:spell.name,...(spell.sourceBook?{origin:spell.sourceBook}:{})}:source;
 const application={id:request.id+':effect',originId:request.actorId,recipientId:profile?.areaTerrain?request.actorId:request.targetIds[0],encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds};
 const ground={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 // A ranged spell attack is a ranged attack for Reactive Strike's trigger.
 const rangedAttackCast=!!profile&&JSON.stringify(profile.steps).includes('"rangeMode":"ranged"');
 const getActors=(state:readonly Combatant[],recipientId=application.recipientId)=>({caster:state.find(c=>c.id===request.actorId),target:state.find(c=>c.id===recipientId)});
 const hiddenFrom=(state:readonly Combatant[],caster:Combatant,target:Combatant)=>getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state==='hidden';
 const issueFor=(state:readonly Combatant[])=>{
  if(!selection||!plan?.ok||!spell||(!definition&&!marker&&!primitive))return 'Invalid or unavailable reviewed effect cast';
  if(plan.publishedStatistic&&counterspellUnasked(state,request.actorId,spell,g))return 'A Counterspell needs reaction windows';
  if(gustingRequested&&(!gusting||!primitive||!profile||!owner||deliveryId!==undefined||spell.itemActivation||!profile.row.traits.some(t=>t==='air'||t==='electricity')||!gustingCastDebit(state,selection,spell,ground)||!planGustingFlight(state,request.actorId,gusting,ground)))return 'Gusting Spell requires an eligible native air or electricity cast and legal short flight';
  if(shapeRequested){
   const caster=state.find(c=>c.id===request.actorId);
   if(!shape||!shaped||!primitive&&!((shape==='in-tune'||shape==='lingering'||shape==='harmonize'||shape==='fortissimo')&&allyArea)||!caster||gustingRequested||deliveryId!==undefined||profile?.multiArea||spell.itemActivation||spell.sustainedRepeat)return 'Spellshape unavailable for this cast';
   const issue=spellshapeIssue(state,caster,shape,spell,selection.actionCost,g,request.choices?.spellshape)??spellshapeTargetIssue(state,request,spell,plan.castKind)??(planCombatActionDebit(state,caster.id,selection.actionCost+shapeActions,0,'cast-a-spell')?undefined:'Not enough actions for the spellshape and the spell');
   if(issue)return issue;
  }
  if(request.choices?.castigation!==undefined&&(request.choices.castigation!==true||!castigation||!primitive))return 'Divine Castigation unavailable';
  if(request.choices?.bonusType!==undefined&&!mixed.includes(String(request.choices.bonusType)))return 'Invalid damage type for the bonus';
  {const option=owner&&planCastResources({...owner,castScene:state},selection),issue=mentalBalmIssue(state,request.actorId,!!option&&option.ok&&option.option.balm===true,request.choices?.mentalBalm,g);if(issue)return issue;}
  if(request.choices?.grantedMove!==undefined&&(!grantsMove(profile?.steps)||!grantedMoveChoice(request.choices.grantedMove)))return 'Invalid square for the target to move to';
  if(relayId!==undefined){if(!primitive||shapeRequested||gustingRequested||deliveryId!==undefined||profile?.emanation||!relayOk(state,request.actorId,spell,warp!,g))return 'Spell Relay needs an ally with the feat, a reaction and a place within the range of this spell';}
  else if(!!spell.warpSpace!==!!selection.warpFrom||warp&&(shapeRequested||gustingRequested||deliveryId!==undefined||!state.some(c=>c.id===request.actorId&&warpSquareOk(c,warp,g))))return 'Choose a square within 30 feet you can see';
  const resources=owner&&planCastResources({...owner,castScene:state},selection),ampCast=!!resources&&resources.ok&&resources.option.psiAmp===true;
  if(request.choices?.tether!==undefined&&(request.choices.tether!==true||!ampCast||!benefitsCaster(profile?.steps)||!tetheredCreature(state,request.actorId)))return 'No tethered creature can take this benefit';
  if((typeof request.choices?.sendItem==='string')!==sendsItem(profile?.steps)||request.choices?.sendItem!==undefined&&!state.some(c=>c.id===request.targetIds[0]&&canReceiveItem(c)))return 'Choose a held object and an awake ally to receive it';
  if((request.choices?.illusion!==undefined)!==placesIllusion(profile?.steps)||request.choices?.illusion!==undefined&&!illusionChoice(request.choices.illusion))return 'Choose a square for the illusion';
  if(mixed.length&&!bonusType&&owner&&profile&&spellStatusBonus(state,owner,spell,plan,profile.rank,profile.row.traits,g.tileMap)>0)return 'Choose the damage type that gets the bonus';
  {const issue=devotionFeatIssue(state,request.actorId,spell.publishedSpellSourceId,request.targetIds,request.choices?.devotionFeat,selection.actionCost)??(devotion&&!planCombatActionDebit(state,request.actorId,selection.actionCost+1)?'Not enough actions for the 2-action devotion cast':undefined);if(issue)return issue;}
  {const issue=communalHealingIssue(state,request.actorId,spell.publishedSpellSourceId,request.targetIds,request.choices?.communalHealingId,profile?.rangeFt??0,!!primitive&&!profile?.area&&!profile?.emanation);if(issue)return issue;}
  if(bloodMagic!==undefined){
   // Blood magic follows the bloodline spell's outcome on one target (or the caster).
   const caster=state.find(c=>c.id===request.actorId),choice=caster&&plan?.ok?bloodMagicChoice(caster,plan,bloodMagic):undefined;
   if(!choice||!primitive||request.targetIds.length>1&&choice.recipient==='target'||profile?.area&&choice.recipient==='target'||g.reviewedAuras||g.regeneration?.grants.length)return 'Invalid Blood Magic choice';
   const moveIssue=bloodMoveIssue(state,caster!.id,choice,request.choices?.bloodMove,g);
   if(moveIssue)return moveIssue;
  }else if(request.choices?.bloodMove!==undefined){
   return 'Unexpected blood magic movement';
  }
  if(projectileTargets!==undefined&&!profile?.allocation)return 'Unexpected projectile allocation';
  if(excluded!==undefined&&(!profile?.emanation||!Array.isArray(excluded)||!excluded.every(id=>typeof id==='string')||gustingRequested||deliveryId!==undefined))return 'Invalid area exclusions';
  if(aim!==undefined&&!allyArea&&(!profile?.area||profile.multiArea)||aims!==undefined&&!profile?.multiArea)return 'Unexpected area aim';
  if(profile?.multiArea&&(gustingRequested||deliveryId!==undefined||!multiAreaPlanFor(state)))return 'Invalid reviewed multiple area placements';
  if(request.targetIds.length<(primitive&&profile?.areaTerrain?0:1)||request.targetIds.length>(primitive&&profile?profile.maxTargets:several?severalRegistry.action(request.actionId)!.target.max:1)||new Set(request.targetIds).size!==request.targetIds.length||new Set(state.map(c=>c.id)).size!==state.length)return 'Invalid target identity';
  const {caster,target}=getActors(state);
  const from=caster&&warpedCaster(caster,warp,g.tileMap);
  const ownAnimal=definition?.source.id===MAGIC_HIDE_SOURCE&&target?.companionKind==='animal_companion'&&target.masterCombatantId===caster?.id;
  if(!caster||!from||!target||target.mergedFamiliar||caster.side!=='pc'&&!plan.publishedStatistic||(!primitive&&target.side!==caster.side)||target.defeated||caster.defeated||!castsThisTurn(caster,g.turnOwnerId)||(!primitive&&!definition&&(target.masterCombatantId||target.companionKind)||definition?.source.id===MAGIC_HIDE_SOURCE&&!ownAnimal))return 'Unsupported recipient or caster';
  if(deliveryId!==undefined&&(!primitive||!courier||deliveryId!==courier.id||request.targetIds.length!==1||
     !deliveryRoute(state,caster,courier,target,g.encounter,g.tileMap)))return 'Spell Delivery requires an unused familiar in your space and a clear Stride to the target';
  if(!marker&&!primitive&&(spell.manualOnly||spell.ruleStatus==='resolved'||!spell.rankProfiles||spell.castVariants||!Array.isArray(spell.traits)||spell.saveType||spell.isSpellAttack||spell.damageFormula||spell.damageComponents||spell.damageType||spell.healFormula||spell.persistentDamage||spell.conditionApplied||spell.saveOutcomes||spell.saveImmunity||spell.areaRadiusFt||spell.lightEffect||spell.summonSubtype))return 'Only explicit rank-profile effect-only casts supported';
  if(primitive&&profile){
   if(profile.areaTerrain&&!areaCells?.(state)?.length)return 'Invalid ground area caster or placement';
   if(profile.allocation?!allocationFor(state):projectileTargets!==undefined)return 'Invalid projectile allocation';
   if(profile.area){if(profile.multiArea?!multiAreaPlanFor(state):!areaPlanFor(state))return 'Invalid area recipients or geometry';}
   else if(profile.emanation){
    const ids=primitiveEmanationTargets(state,caster,profile,g,excluded as readonly string[]|undefined);
    if(!ids||JSON.stringify(ids)!==JSON.stringify(request.targetIds))return 'Invalid emanation recipients';
   }else if(!profile.allocation&&profile.maxTargets>1){
    const targets=resolveSpellTargetSelection(from,castSpell!,request.targetIds,aimed(state),profile.row.rangeFt,g.encounter,g.tileMap);
    if(!targets.ok)return 'Invalid primitive target selection: '+targets.reason;
   }
   for(const id of request.targetIds){
    const recipient=state.find(c=>c.id===id);
    if(!recipient||recipient.mergedFamiliar||recipient.defeated)return 'Unsupported recipient';
    const issue=primitiveSpellIssue(aimed(state),from,recipient,spell,plan,profile,g,courier?.id);if(issue)return issue;
    if(!profile.linkedRecipient&&!profile.emanation&&!profile.area&&caster.id!==id&&getTargetVisibilityState(from,recipient,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state==='hidden')return 'Hidden target not migrated';
   }
  }else if(allyArea){
   const cone=isRecord(aim)&&Object.keys(aim).length===2&&Number.isSafeInteger(aim.x)&&Number.isSafeInteger(aim.y)?{x:Number(aim.x),y:Number(aim.y)}:undefined;
   if(aim!==undefined&&!cone||JSON.stringify(compiledAllyTargets(state,caster,spell,g,cone,inTuneOrigin(state,caster,request.choices?.spellshape)))!==JSON.stringify(request.targetIds))return 'Invalid allies in the area';
  }else if(several){
   const targets=resolveSpellTargetSelection(caster,spell,request.targetIds,state,spell.rangeFt,g.encounter,g.tileMap);
   if(!targets.ok)return 'Invalid target selection: '+targets.reason;
   if(targets.targets.some(t=>t.id!==caster.id&&(t.side!==caster.side||hiddenFrom(state,caster,t))))return 'Hidden target not migrated';
  }else if(spell.targetType==='self'){
   if(caster.id!==target.id||spell.rangeFt!==0)return 'Self target required';
  }else if(spell.targetType==='singleAlly'){
   if(!Number.isSafeInteger(spell.rangeFt)||spell.rangeFt<=0||!validateSpellPoint(from,target,spell.rangeFt,g.encounter,g.tileMap).ok)return 'Invalid allied target or range';
  }else return 'Unsupported effect target';
  if(castingSpell){const issue=spellCastingIssue(caster,castingSpell,g.tileMap);if(issue)return issue;}
  if((spell.traits??[]).some(t=>['flourish','finisher','stance',...(!primitive?['attack']:[])].includes(t.trim().toLowerCase())))return 'Unsupported casting trait';
  // A program shows a hidden caster (the debit below, or its attack); a held Guidance matters only to its attack roll.
  if(caster.conditions.some(c=>['Confused','Fleeing',...(!primitive?['Hidden','Undetected','Guidance','Sure Strike']:spell.isSpellAttack?['Guidance']:[])].includes(c.name)))return 'Unsupported caster condition';
  if(!profile?.linkedRecipient&&!profile?.emanation&&!profile?.area&&!allyArea&&caster.id!==target.id&&hiddenFrom(state,from,target))return 'Hidden target not migrated';
  // Every cast opens the shared Reactive Strike window (castReactionWindow).
  if(spellActionTraits(spell).includes('manipulate')&&rootManipulateReactionIssue(state,caster,ground))return 'Casting reaction requires manual resolution';
  if(primitive&&rangedAttackCast&&!spellActionTraits(spell).includes('manipulate')&&rangedAttackThreats(state,caster,ground).length&&!rootReactionWindowsEnabled(g))return 'Ranged casting reaction requires manual resolution';
  if(primitive)return;
  if(marker)return marker.prohibited.some(n=>caster.conditions.some(c=>c.name===n))?'Self condition spell on cooldown':marker.form?battleFormIssue(state,caster,marker.form.cast,marker.form.geometry):undefined;
  if(!definition)return spell.compiledEffect?'Choose what the spell grants':'Missing compiled effect';
  const issue=liveCompiledEffectIssue(definition);
  if(issue)return issue;
  try{for(const recipientId of request.targetIds)applyLiveCompiledEffect(state,definition,{...application,recipientId});}catch(e){return e instanceof Error?e.message:'Invalid effect application';}
 };
 const validate=(state:readonly Combatant[])=>{const issue=issueFor(state);return issue?[{code:'compiled-effect-cast',ruleId:request.actionId,message:issue,source:actualSource}]:[];};
 const event=(suffix:string,data:RuleEvent['data'],recipientId?:string):RuleEvent=>({id:request.id+':'+suffix+(recipientId?':'+recipientId:''),type:'check.after',transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:recipientId?[recipientId]:request.targetIds,data});
 const bind=():CompiledRecipientBinding=>{
  if(!definition)throw Error('Effect definition unavailable');
  return {definition,encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,changeType:'spell.compiled-effect'};
 };
 // The shared primitive owns the change payload. Retain the exact legacy
 // application and receipt identity; mutation revalidates the same invocation.
 const effectInvocation=(targetId?:string):EffectInvocation=>{
  const d=registry.action(request.actionId);if(!d)throw Error('Unknown effect action');
  return {action:{definition:d,context:{source:d.source,actionId:d.id,actorId:request.actorId,targetIds:request.targetIds,traits:{},options:[],facts:{},instance:{id:request.id,rootId:request.id,actionId:d.id,actorId:request.actorId,mode:'ordinary'}},costs:d.costs,modifiers:[],exceptions:[]},effect:d.effects[1],index:1,...(targetId===undefined?{}:{targetId}),occurrenceId:effectOccurrenceKey(request.id,applyEffectId,targetId)};
 };
 const effects=primitive?.effects??new EffectRegistry<Combatant[]>();
 if(gustingRequested&&primitive&&gusting)effects.register(createGustingFlightHandler(ground,request,gusting));
 if(marker)registerSelfConditionSpellGrant(effects,marker);
 registerCompiledRecipientPrimitives(effects,{bind,...(primitive||several?{targetScoped:true as const}:{}),eligibility:(state,v,random)=>{
   if(!spell)throw Error('Effect spell unavailable');
   const {caster,target}=getActors(state,v.targetId),events:RuleEvent[]=[];
   if(!caster||!target||target.mergedFamiliar||caster.defeated||target.defeated)throw Error('Effect recipient no longer eligible');
   if(spellEffectImmunity(target,spell,caster).length||printedAfflictionImmunity(profile?.row.sourceId,target)||profile?.row.allDegreeImmunity&&isImmuneToSpell(target,spell,caster.id,g.encounter.id))return {outcome:'immune',events:[event('immune',{immune:true},v.targetId)]};
   if(!profile?.linkedRecipient&&!profile?.emanation&&!profile?.area&&!allyArea&&caster.id!==target.id){
    const visibility=getTargetVisibilityState(relayId===undefined?warpedCaster(caster,warp,g.tileMap):caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones);
    if(visibility.flatCheckDC){
     const flat=resolveFlatCheck(visibility.flatCheckDC,dieRollerFromRandom(random));
     events.push(event('target-flat',{natural:flat.natural,dc:visibility.flatCheckDC,success:flat.success},v.targetId));
     if(!flat.success)return {outcome:'missed',events};
    }
   }
   return {outcome:'eligible',events};
 }});
 // How long the composition will last is decided before anyone hears it.
 const balm=mentalBalmChoice(request.choices?.mentalBalm);
 const balmCheck=(random:RandomSource):RuleEvent=>event('mental-balm',{kind:'mental-balm',natural:dieRollerFromRandom(random)(20)},balm!.recipientId);
 const lingeringCheck=(state:readonly Combatant[],random:RandomSource):RuleEvent=>{
  const caster=state.find(a=>a.id===request.actorId)!,natural=dieRollerFromRandom(random)(20),skill=shape==='extend-boost'?skillForTradition[caster.spellcasters?.find(sc=>(sc.castingSource??'class')==='class'&&sc.castingType!=='innate'&&!sc.archetypeDedicationSourceId)?.tradition??'innate']:'performance';
  if(!skill)throw Error('No skill for this eidolon\'s tradition');
  const modifier=resolveCombatSkillCheck(caster,skill,accompanist([...state],caster,skill)).total;
  if(shape==='fortissimo'){
   const result=fortissimoCheck(natural,modifier,state.filter(a=>request.targetIds.includes(a.id)));
   return event('fortissimo',{kind:'skill',natural,total:natural+modifier,...result});
  }
  const result=lingeringCompositionOutcome(natural,modifier,shape==='extend-boost'?[]:request.targetIds.flatMap(id=>state.filter(a=>a.id===id).map(a=>a.level)),caster.level);
  return event('lingering',{kind:'skill',natural,total:natural+modifier,dc:result.dc,degree:result.degree,rounds:result.rounds,refund:result.refund});
 };
 const castingStart=(state:readonly Combatant[],random:RandomSource):EventResolution=>{
   if(!spell)throw Error('Effect spell unavailable');
   const interruption=rollSpellDisruption(getActors(state).caster!,castingSpell??spell,dieRollerFromRandom(random));
   if(interruption.success&&courier){
     const {caster,target}=getActors(state);
     const active=caster&&deliveryFamiliar(state,caster,profile);
     const move=active&&caster&&target&&active.id===courier.id&&deliveryRoute(state,caster,active,target,g.encounter,g.tileMap);
     if(!move)return {status:'disrupted',changes:[],events:[event('delivery-failed',{success:false})],trace:[]};
     return {status:'continue',changes:[{id:request.id+':delivery',type:'spell.delivery',entityId:courier.id,source:actualSource,
       data:{targetId:target!.id,path:[...move.path]}}],events:[event('delivery',{success:true,familiarId:courier.id})],trace:[]};
   }
    const castingEvents=interruption.dc===null?[]:[event('casting-flat',{natural:interruption.natural,dc:interruption.dc,success:interruption.success,sources:interruption.sources})];
    if(interruption.success&&primitive&&profile&&request.targetIds.length===1&&supportsNativeSpellAttackWard(profile,courier?.id)){
      const targetId=request.targetIds[0];
      const ward=planAttackWardSave(state,request.id,request.actorId,targetId,attackWardTurnId(g.round,g.turnOwnerId),dieRollerFromRandom(random),actualSource);
      if(ward){
        const wardEvent=event('attack-ward',{kind:'save',save:'will',natural:ward.natural,total:ward.total,dc:ward.dc,degree:ward.degree,window:'attack-ward'},targetId);
        // Payment has already occurred. A failed ward save ends the root
        // before attack rolls, MAP, fortune, damage or recipient effects.
        const changes=[ward.change];
        if(!ward.proceeds)changes.push(...planHostileConditionExpiry(applyAttackWardSave(state,ward.change),request.id,request.actorId,[targetId],actualSource));
        return {status:ward.proceeds?'continue':'disrupted',changes,events:[...castingEvents,wardEvent],trace:[]};
      }
    }
    return {status:interruption.success?'continue':'disrupted',changes:interruption.success&&(primitive||definition)&&isBardComposition(spell)?[{id:request.id+':composition-replace',type:'spell.composition-replace',entityId:request.actorId,source:actualSource,data:{}}]:[],events:interruption.success&&isFocusSpellshape(shape)?[...castingEvents,lingeringCheck(state,random)]:interruption.success&&balm?.counteract?[...castingEvents,balmCheck(random)]:castingEvents,trace:[]};
 };
 const counterstat=owner&&plan?.ok?plan.publishedStatistic??owner.spellcasters?.[plan.casterIndex]:undefined;
 /** Whoever answers spells does so once the cast has held and before it does anything. */
 const disruptionStart=(state:readonly Combatant[],random:RandomSource):EventResolution=>{
  const cast=castingStart(state,random);
  if(cast.status!=='continue'||!castStart)return cast;
  const answers=answerSpell((cast.changes??[]).reduce((s,c)=>ports.mutate(s,c),[...state]),{id:request.id,casterId:request.actorId,tradition:(plan?.ok&&!plan.publishedStatistic?owner?.spellcasters?.[plan.casterIndex]?.tradition:undefined)??spell?.tradition,targetIds:request.targetIds},g,dieRollerFromRandom(random));
  return {...cast,changes:[...cast.changes,...answers.changes],events:[...cast.events,...answers.events]};
 };
 const countercast:Countercast|undefined=castingSpell&&spell&&selection&&counterstat&&owner?{rank:selection.rank,dc:resolveSpellDC(owner,counterstat.spellDC,counterstat.ability).total,traits:castingSpell.traits??[],actions:castingSpell.actions,...(spell.sustainedRepeat?{}:{spell:{name:spell.name,rank:castRank(spell,owner.level),traits:castingSpell.traits??[]}})}:undefined;
 const castStart=(primitive||marker||definition)&&castingSpell?createCastReactionStart(ground,request,shapeProvokes(request,getActors(snapshot.state).caster)?{...castingSpell,traits:[...castingSpell.traits??[],'manipulate']}:castingSpell,rangedAttackCast,(state,change)=>ports.mutate(state,change),disruptionStart,countercast):undefined;
 const ports:ResolverPorts<Combatant[]>={
  context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,...(multiAreaPlan&&profile?.multiArea?{recipientGroups:{...Object.fromEntries(profile.multiArea.keys.map(k=>[k,[] as string[]])),...multiAreaPlan.recipientGroups}}:{}),source:d.source,actionId:d.id,traits:castingSpell?{action:spellActionTraits(castingSpell).map(id=>({id}))}:{},options:[],facts:{}}),
  validate,
  pay:(_state,action)=>{
   if(!selection||action.costs.length!==1||action.costs[0].amount!==selection.actionCost+(gustingRequested?1:shapeActions)+(devotion?1:0))throw Error('Invalid effect cast payment');
   return [...(relayId!==undefined?[{id:request.id+':spell-relay',entityId:relayId,type:SPELL_RELAY_DEBIT,source:actualSource,data:{}} as StateChange]:[]),...(gustingRequested?[{id:request.id+':gusting-debit',entityId:request.actorId,type:GUSTING_PAYMENT,source:gustingSource,data:{}}]:[]),...(shape?[{id:request.id+':spellshape-debit',entityId:request.actorId,type:SPELLSHAPE_DEBIT,source:spellshapeSource(shape,request.choices?.spellshape),data:{spellshape:request.choices!.spellshape!} as Record<string,Json>} as StateChange]:[]),...(devotion?[{id:request.id+':devotion-debit',entityId:request.actorId,type:DEVOTION_FEAT_DEBIT,source:actualSource,data:{kind:devotion.kind}} as StateChange]:[]),{id:request.id+':debit',entityId:request.actorId,type:'spell.debit',source:actualSource,data:{optionKey:selection.optionKey,rank:selection.rank,cost:selection.actionCost,...(selection.programChoice!==undefined?{programChoice:selection.programChoice}:{})}}];
  },
  finalize:(initial,state,request,action,status)=>{
   const changes=planMidTurnStunSettlement(initial,state,g.turnOwnerId,request,action.definition.source);
   // A spell aimed at a foe is a hostile action; it ends the caster's own spell ward.
   const caster=initial.find(a=>a.id===request.actorId);
   if(status==='completed'&&request.targetIds.length&&!profile?.area&&!profile?.emanation)changes.push(...planHostileTargetHistory(state,request.id,request.actorId,request.targetIds,actualSource));
   if(primitive&&status==='completed'&&caster&&request.targetIds.some(id=>{const t=initial.find(a=>a.id===id);return !!t&&t.side!==caster.side;}))
    changes.push(...planHostileConditionExpiry(state,request.id,request.actorId,request.targetIds.filter(id=>state.some(a=>a.id===id)),actualSource),...planHostileConditionExpiry(state,request.id,request.actorId,request.targetIds.filter(id=>state.some(a=>a.id===id)),actualSource,true));
   if(status==='completed'&&profile&&!profile.area&&!profile.emanation&&!profile.areaTerrain)
    changes.push(...spellDefenseChanges(state,request,actualSource));
   if(status==='completed'&&primitive&&spell&&witchHex(spell)&&openWitchPatronTrigger([...state],request.actorId,g.round).some((actor,i)=>actor!==state[i]))
    changes.push({id:request.id+':hex-patron',type:'spell.hex-patron',entityId:request.actorId,source:actualSource,data:{round:g.round}});
   // A spellheart's own benefit follows the completed spell.
   if(status==='completed'&&primitive&&spell&&caster&&afterSpellheartCast(caster,spell).length)
    changes.push({id:request.id+':spellheart',type:'spell.spellheart',entityId:request.actorId,source:actualSource,data:{}});
   return changes;
  },
  mutate:(state,change)=>{
    if(change.type===OBSERVED_TARGET_CHANGE){
      const [expected]=planHostileTargetHistory(state,request.id,request.actorId,request.targetIds,actualSource);
      if(profile?.area||profile?.emanation||!expected||JSON.stringify(expected)!==JSON.stringify(change))throw Error('Invalid spell targeting history');
      return applyHostileTargetHistory(state,change);
    }
    if(change.type===PREPARED_COUNTERACT_CHANGE){if(!countercast)throw Error('Missing cast counteract authority');return applyPreparedCounteractChange(state,change,request,countercast,g);}
    if(change.type===CONSUME_SPELL_DEFENSE)return consumeSpellDefense(state,change,request,actualSource);
    if(change.type==='combat.midturn-stun')return applyMidTurnStunSettlement(state,change);
    if(change.type==='spell.composition-replace'){
     if(!primitive&&!definition||!spell||!isBardComposition(spell)||change.id!==request.id+':composition-replace'||change.entityId!==request.actorId||change.source.id!==actualSource.id)throw Error('Unbound composition replacement receipt');
     return clearBardComposition([...state],change.entityId,shape==='harmonize');
    }
    if(change.type==='spell.spellheart'){
     if(!primitive||!spell||change.id!==request.id+':spellheart'||change.entityId!==request.actorId||change.source.id!==actualSource.id)throw Error('Unbound spellheart receipt');
     return state.map(a=>a.id===change.entityId?grantSpellheart(a,spell):a);
    }
    if(change.type==='spell.hex-patron'){
     if(!primitive||!spell||!witchHex(spell)||change.id!==request.id+':hex-patron'||change.entityId!==request.actorId||change.data.round!==g.round||change.source.id!==actualSource.id)throw Error('Unbound hex patron receipt');
     return openWitchPatronTrigger([...state],change.entityId,g.round);
    }
   if(!selection||!spell||(!definition&&!marker&&!primitive))throw Error('Effect definition unavailable');
   if(change.type==='spell.delivery'){
     const {caster,target}=getActors(state);
     const active=caster&&deliveryFamiliar(state,caster,profile);
     if(!caster||!target||target.mergedFamiliar||!active||active.id!==courier?.id||change.entityId!==active.id||change.data.targetId!==target.id||
       change.id!==request.id+':delivery'||change.source.id!==actualSource.id)throw Error('Invalid delivery receipt');
     return settleDelivery(state,caster,active,target,g.encounter,g.tileMap,change.data.path);
   }
   if(change.type==='spell.blood-magic'){
    if(!bloodMagic||!plan?.ok||change.id!==request.id+':blood-magic'||change.entityId!==request.actorId)throw Error('Unbound Blood Magic receipt');
    const kind=change.data.kind==='save'||change.data.kind==='attack'?change.data.kind:'no-check';
    return settleBloodMagicModifier(state,request.actorId,request.targetIds[0]??request.actorId,plan,bloodMagic,{kind,degree:change.data.degree as import('../../../types/pf2e').DegreeOfSuccess|undefined,completed:true},{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,applicationId:request.id+':blood-magic'},{encounter:g.encounter,tileMap:g.tileMap,move:request.choices?.bloodMove});
   }
   if(change.type===SPELL_RELAY_DEBIT){
    if(relayId===undefined||change.entityId!==relayId||change.id!==request.id+':spell-relay')throw Error('Unbound Spell Relay payment');
    return payForRelay(state,relayId);
   }
   if(change.type===DEVOTION_FEAT_DEBIT){
    const debit=devotion&&change.entityId===request.actorId?planCombatActionDebit(state,request.actorId,1):undefined;
    if(!debit)throw Error('Invalid devotion feat debit');
    return applyCombatActionDebit(state,debit);
   }
   if(change.type===SPELLSHAPE_DEBIT){
    if(!shape||change.entityId!==request.actorId||change.data.spellshape!==request.choices?.spellshape)throw Error('Unbound spellshape payment');
    return payForSpellshape(state,request.actorId,request.choices?.spellshape,spell,castRank(spell!,state.find(a=>a.id===request.actorId)?.level??1),g);
   }
   if(change.type===GUSTING_PAYMENT){
    if(!gustingRequested||!gusting||change.id!==request.id+':gusting-debit'||change.entityId!==request.actorId||change.source.id!==gustingSource.id||Object.keys(change.data).length)throw Error('Unbound Gusting Spell payment');
    const debit=gustingCastDebit(state,selection,spell,ground);
    if(!debit)throw Error('Gusting Spell payment unavailable');
    return applyCombatActionDebit(state,debit.shape);
   }
   if(change.type==='spell.debit'){
    const result=planSpellCastDebit(state,selection,spell,g);
    if(!result.ok)throw Error(result.reason);
    // Casting gives a hidden creature away. An attack still catches its target off-guard first.
    const shown=primitive&&!spell?.isSpellAttack?result.state.map(a=>a.id===selection.actorId?revealed(a):a):result.state;
    return shown.map(a=>a.id===selection.actorId?recordSelfCast(a.aquaticBreathing==='air'?{...a,aquaticCastThisTurn:true}:a,spell,request.targetIds,selection.actionCost):a);
   }
   if(change.type===SPELLSHAPE_RIDER)return applySpellshapeRider(state,change,request,g);
   if(change.type===VAMPIRIC_SPELL_TEMP_HP){
    if(change.entityId!==request.actorId||!Number.isSafeInteger(change.data.amount)||Number(change.data.amount)<1)throw Error('Invalid Vampiric Spell temporary Hit Points');
    return state.map(c=>c.id===request.actorId?grantCombatTemporaryHp(c,Number(change.data.amount),'Vampiric Spell',true):c);
   }
   // Reactive Strike changes from the casting window settle through the shared combat mutation.
   if(change.type===MENTAL_BALM_CHANGE){
    if(change.entityId!==request.actorId||change.id!==request.id+':mental-balm')throw Error('Unbound Mental Balm');
    return applyMentalBalm(state,change);
   }
   if(change.type===VITALITY_RIDER){
    if(!primitive||change.entityId!==request.actorId||!change.id.startsWith(request.id+':'))throw Error('Unbound vitality rider');
    return applyVitalityRider(state,change,g.nowSeconds);
   }
   if(primitive&&!change.type.startsWith('primitive.'))return combatMutate(state,change,g.regeneration,g);
   if(primitive)return primitive.mutate(state,change);
   if(marker&&change.type===SELF_CONDITION_CHANGE)return applySelfConditionSpellGrant(state,change,effectInvocation(),marker);
   if(!marker&&change.type==='spell.compiled-effect')return applyCompiledRecipientChange(state,change,effectInvocation(several?change.entityId:undefined),bind());
   if(castStart)return combatMutate(state,change,g.regeneration,g);
   throw Error('Unknown effect state change');
  },
  onStart:(state,action,_event,random)=>castStart?castStart.open(state,action,random):disruptionStart(state,random),
  resumeStart:(state,action,continuation,response,random)=>{if(!castStart)throw Error('No casting reaction window');return castStart.resume(state,action,continuation,response,random);},
  resolve:()=>{throw Error('Registered recipient effect runner required');}
 };
 const effectPorts=effects.ports(ports.mutate);
 // Blood magic settles after the spell's own outcome, from the recorded
 // save or attack degree against the spell's (first) target.
 const settleLifecycle:ResolverPorts<Combatant[]>['settleLifecycle']=(state,input,history,context)=>{
  const riders=context.status==='completed'&&primitive&&spell?planVitalityRiders(context.snapshot.state,request.actorId,spell.publishedSpellSourceId,castRank(spell,context.snapshot.state.find(a=>a.id===request.actorId)?.level??1),history.events,request.choices?.communalHealingId,request.id,actualSource):[];
  const shapeRiders=shape&&context.status==='completed'&&(primitive||shape==='lingering'||shape==='harmonize'||shape==='fortissimo')&&spell?planSpellshapeRiders(context.snapshot.state,request,spell,castRank(spell,context.snapshot.state.find(a=>a.id===request.actorId)?.level??1),history.events,g,history.changes,context.random):[];
  const soothing=balm&&context.status==='completed'&&spell&&counterstat?[mentalBalmChange(request.id,request.actorId,balm,castRank(spell,owner!.level),counterstat.attackBonus,history.events)]:[];
  const grasp=shape==='grasping-spirits'&&spell&&context.status==='completed'?planGraspingSpirits(state,request,spell,counterstat,context.random):undefined;
  const blessed=shape==='blessed'&&spell&&owner&&context.status==='completed'?planBlessedSpell(context.snapshot.state,request,castRank(spell,owner.level),counterstat,context.random):undefined;
  const split=shape==='split-shot'&&spell&&context.status==='completed'?planSplitShot(state,request,spell,castRank(spell,context.snapshot.state.find(a=>a.id===request.actorId)?.level??1),plan?.ok?plan.castKind:undefined,history.events,g,context.random):undefined;
  const inner={changes:[...riders,...shapeRiders,...soothing,...(grasp?.changes??[]),...(blessed?.changes??[]),...(split?.changes??[])],events:[...(grasp?.events??[]),...(blessed?.events??[]),...(split?.events??[])],trace:[]};
  if(!bloodMagic||context.status!=='completed')return inner;
  const targetId=request.targetIds[0];
  const check=[...history.events].reverse().find(e=>e.targetIds.includes(targetId)&&(e.type==='check.degree'||e.type==='check.after'&&e.data.kind==='attack'));
  const kind=!check?'no-check':check.type==='check.degree'?'save':'attack';
  const change:StateChange={id:request.id+':blood-magic',entityId:request.actorId,type:'spell.blood-magic',source:actualSource,data:{kind,...(check&&typeof check.data.degree==='string'?{degree:check.data.degree}:{})}};
  return {...inner,changes:[...inner.changes,change]};
 };
 return new ActionResolver(registry,{...ports,...effectPorts,settleLifecycle},COMBAT_RULESET_VERSION);
}
/** The damage types the caster chooses between for the status bonus of this cast; empty when nothing is to be chosen. */
export function spellBonusTypeOptions(state:readonly Combatant[],request:ActionRequest,g:StrikeGeometry,expectedSpell?:SpellEntry):{amount:number;types:readonly string[]}{
 const selection=selectionFor(request),caster=state.find(c=>c.id===request.actorId),plan=selection&&planSpellCastDebit(state,selection,expectedSpell,g);
 const profile=plan?.ok&&caster?.side==='pc'?primitiveSpellRow(plan.spell,caster,selection!.actionCost,selection!.programChoice):undefined,types=mixedDamageTypes(profile?.steps);
 const amount=profile&&plan?.ok&&types.length>1?spellStatusBonus(state,caster!,plan.spell,plan,profile.rank,profile.row.traits,g.tileMap):0;
 return amount>0?{amount,types}:{amount:0,types:[]};
}
/** The cast with the first of those types, to ask whether it is legal before its caster has chosen. */
export function anyBonusType(state:readonly Combatant[],request:ActionRequest,g:StrikeGeometry,expectedSpell?:SpellEntry):ActionRequest{
 const {types}=spellBonusTypeOptions(state,request,g,expectedSpell);
 return types.length?withBonusType(request,types[0]):request;
}
export function previewCompiledEffectSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,g:StrikeGeometry,expectedSpell?:SpellEntry){
 return makeResolver(snapshot,request,g,expectedSpell).availability(snapshot,request);
}
export function executeCompiledEffectSpell(snapshot:RuleSnapshot<Combatant[]>,request:ActionRequest,revision:number,g:StrikeGeometry,random:RandomSource,expectedSpell?:SpellEntry){
 return makeResolver(snapshot,request,g,expectedSpell).execute(snapshot,request,revision,random);
}
/** Resume a pending compiled cast (the native spell attack's Hero Point
 * window). The resolver is rebuilt from the published pre-action state and
 * the pending request, so the same exact source, rank and plan are bound. */
export function resumeCompiledEffectSpell(snapshot:RuleSnapshot<Combatant[]>,decision:ReactionDecision,revision:number,g:StrikeGeometry,random:RandomSource){
 const request=snapshot.pending?.request;
 if(!request||request.id!==decision.transactionId||!isCompiledEffectSpellAction(request.actionId))return {status:'rejected' as const,snapshot,issues:[{code:'unknown-pending-transaction',ruleId:decision.transactionId,message:'No pending compiled cast'}],trace:[]};
 return makeResolver(snapshot,request,g).resume(snapshot,decision,revision,random);
}
export const isCompiledEffectSpellAction=(id:string)=>costs.some(c=>actionId(c)===id);
