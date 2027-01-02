import {touchSpellReachBonus} from '../lib/ancestryCombatPassives';
import {innateSpellIssue} from '../lib/ancestryFeatMagic';
import {CAST_WAITS} from '../lib/rules/integration/beginCast';
import {recordSelfCast} from '../lib/rules/integration/vitalityRiders';
import {markMagic,markTransformed} from '../lib/rules/integration/conditionResponses';
import {spellTraditionModifiers} from '../lib/rules/spellcasting/spellWeakness';
import {attackMisfortune,spendAttackMisfortune,nextRollFortune} from '../lib/rules/combat/attackMisfortune';
import {applyJinxedAttack,jinxedAttackChange,jinxedAttackLine} from '../lib/rules/integration/jinxedAttack';
import {canReceiveItem,sendableItems,sendsItem} from '../lib/rules/integration/thoughtfulGift';
import {ownsCoreFinishFeat} from '../lib/rules/integration/classFeatsL4CoreFinish';
import {benefitsCaster,tetheredCreature} from '../lib/rules/integration/astralTether';
import {warpedCaster} from '../lib/rules/integration/warpSpace';
import type {NumericModifier} from '../lib/rules/resolution/modifiers';
import type {BoardChoiceSquare} from './useTacticalBoardPresentationState';
import {channelersStanceDamageBonus,channelersStanceHealingBonus} from '../lib/rules/integration/classFeatsL4NonCoreCasters';
import {settleCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {gustingSaveSpellRequest} from '../lib/rules/integration/atomicSpellSave';
import type {GustingChoice} from '../lib/rules/integration/directGustingSpell';
import {shootingStarIgnoresConcealment} from '../lib/rules/integration/magusShootingStar';
import {auraSaveModifiers} from '../lib/rules/integration/commanderBannerAura';
import {settleOrdinaryStabilization} from '../lib/rules/integration/dyingState';
import {resolveLegacySpellBuff} from './resolveLegacySpellBuff';
import {resolveLegacySpellDamageAndHealing} from './resolveLegacySpellDamageAndHealing';
import {resolveLegacySpellEnvironment} from './resolveLegacySpellEnvironment';
import { openWitchPatronTrigger } from '../lib/rules/integration/witchPatronEffects';
import { sustainedHexCondition, lifeBoostCondition, witchConditionValue } from '../lib/rules/integration/witchHexEffects';
import {witchHex} from '../lib/rules/integration/witchPatrons';
import { isSizeSpell, sizeSpellMode, planSizeSpell, applySizeSpellPlan } from '../lib/rules/combat/sizeEffects';
import { settleRadialForcedMovement } from '../lib/rules/combat/legacyBoardMovement';
import { buildAreaWaveCells, cellsForCombatant, cellsFromKeys, countSpellDice, effectiveVfxDiceCount, footprintCenter as vfxFootprintCenter, resolveMainDamageType } from '../lib/rules/combat/attackVfx';
import { consumeMonsterHunterReward } from '../lib/rules/integration/monsterHunter';
import {consumeWhispersOfWeakness} from '../lib/oracleClass';
import { SeededRandom } from '../lib/rules/core/transactionSupport';
import {areaSaveSpellRequest,canRouteDirectSaveSpell,directSaveSpellRequest,executeDirectSaveSpell,shapedSaveSpellRequest} from '../lib/rules/integration/atomicSpellSave';
import {withSpellshape,withBloodMagic} from '../lib/rules/integration/compiledSpellRequests';
import {communalHealingOptions,castigationKind} from '../lib/rules/integration/vitalityRiders';
import {gustingSpellRequest} from '../lib/rules/integration/gustingSpell';
import {requiresPrimitiveCastChoice,requiresPrimitiveSecondaryRecipient,requiresPrimitiveActionTargets,requiresPrimitiveWeaponChoice,picksRecipientWeapon} from '../lib/compendium/primitiveSpellDisplay';
import {devotionFeatsFor,layOnHandsConditions,securityAllies,crueltyConditions,type DevotionFeatChoice} from '../lib/rules/integration/devotionFeats';
import {primitiveSpellRow,primitiveEmanationTargets,primitiveLinkedRecipient} from '../lib/rules/integration/primitiveSpellBinding';
import {directedChannelAvailable,wideHarmAvailable,withDirectedChannel,WIDE_HARM,type ChannelShape} from '../lib/rules/integration/primitiveSpellRecipients';
import {compiledAllySpellRequest,compiledEmanationSpellRequest,compiledMultiAreaSpellRequest,compiledAreaSpellRequest,compiledAllocatedSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell,previewCompiledEffectSpell,spellBonusTypeOptions,withBonusType} from '../lib/rules/integration/atomicSpellEffect';
import {ownsSpellshape} from '../lib/rules/spellcasting/wizardSpellshape';
import {expandingApparition,shapeSpell,spellshapeKind,spellshapeCost,isNativeOnlySpellshape,GRASPING_SPIRITS_FT} from '../lib/rules/integration/spellshapes';
import {blessedConditions,inTuneAllies,snowdriftTargets} from '../lib/rules/integration/spellshapeRiders';
import type {ActionRequest} from '../lib/rules/core/contracts';
import type {StrikeGeometry} from '../lib/rules/integration/atomicStrike';
import {compiledAllyArea,compiledForEidolon} from '../lib/compendium/compiledSpells';
import {hasSelfConditionSpellSource} from '../lib/rules/integration/selfConditionSpell';
import { consumeFeintAttackEffects, consumeOverextendingFeint } from '../lib/rules/integration/feintAttackEffects';
import { Combatant, ConditionInstance, SpellEntry } from '../types/pf2e';
import { getAreaCoverBonus, getBurstCells, getConeCells, getEffectiveAC, getEmanationCells, getLineCells, getTargetVisibilityState, hasCondition, removeCondition, creatureDistanceFt, checkCreatureLine } from '../lib/combatEngine';
import { deduceSaveModFromHiddenSave, mergeBound, updateCombatantsWithEnemyIntel } from '../lib/enemyIntel';

import { degreeLabel, formatMod, rollD20, rollFormula } from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { recordPsychicCast, psycheDamageBonus } from '../lib/rules/integration/psychicPsyche';
import {sereneSpellDamageFormula} from '../lib/rules/integration/sereneMutagenRules';
import { vitalSpellMode, rollSpellDamagePackets, scaleSpellAttackPackets, addSpellStatusDamage, sorcerousPotency, isLiving } from '../lib/spellEffects';
import {mentalBalmOptions,type MentalBalmChoice} from '../lib/rules/integration/mentalBalm';
import {alreadyDisbelieves,illusionSquares,placesIllusion} from '../lib/rules/integration/nativePsychicLeaves';
import {grantedMoveChoices,grantsMove,type GrantedMove} from '../lib/rules/integration/nativePrimitiveGrantedMove';
import {bloodMagicChoices,bloodMagicEligible,bloodMoveOptions,type BloodMove} from '../lib/rules/integration/sorcererBloodMagic';
import { effectiveSpellRank, resolveSpellAttackRoll, resolveSpellSave, resolveSpellDC } from '../lib/rules/integration/spellChecks';
import {validateSpellSaveOutcomes,resolveSpellSaveOutcome,settleSpellOutcomeConditions} from '../lib/rules/integration/spellSaveOutcomes';
import {validateSpellImmunity,isImmuneToSpell,applySpellSaveImmunity} from '../lib/rules/integration/spellImmunity';
import {resolveSpellArea,spellAreaShape,spellAreaTargets,validateSpellReach,validateSpellPoint} from '../lib/rules/integration/spellTargeting';
import {spellActionTraits,rollSpellDisruption,spellEffectImmunity,spellCastingIssue} from '../lib/rules/integration/spellDisruption';
import { beginHymn } from '../lib/rules/integration/bardHymn';
import { directedAudienceConeFt, directedAudienceAims, OVERTURE_COMBAT_SKILLS, isBardComposition, clearBardComposition, applyBardCompositionCondition, supportsFortissimo, supportsLingeringComposition } from '../lib/rules/integration/bardComposition';
import {explicitConditionImmunity} from '../lib/rules/integration/creatureImmunity';
import {spellTargetCount,validateSpellTargetCount,resolveSpellTargetSelection} from '../lib/rules/integration/spellTargetSelection';
import { forceBarrageProjectiles, planProjectileAllocation } from '../lib/rules/integration/spellAllocation';
import { championDevotionStatistic } from '../lib/rules/progression/champion';
import { consumeGuidance, runicWeaponEligible } from '../lib/playerRules';
import { weaponReady } from '../lib/playerEquipmentRules';
import {paidAuraReview} from '../lib/rules/integration/compiledSpellAuras';
import {auraSummary,executeReviewedPaidAuraCast} from '../lib/rules/integration/reviewedAuraCast';
import { buildCastOptions } from '../lib/spellcasting';
import {applyWidenSpell,spellshapeRange,applyConcealSpell,spellCastingObservable,spellEffectPrivate} from '../lib/rules/spellcasting/wizardSpellshape';
import { planCastResources, planCastExecution } from '../lib/rules/integration/spellCastResources';
import { availableCastCosts } from '../lib/rules/integration/spellCastVariants';
import { vfxColorForDamageType } from './CombatVfxLayer';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

type Ports = Pick<TacticalBoardViewContext,"encounter"|"restored"|"combatantSnapshot"|"setCombatantSnapshot"|"tileMap"|"setCombatants"|"pilotSequence"|"pilotBusyRef"|"pilotOwnerRef"|"setPilotError"|"resolverPending"|"combatants"|"round"|"spellshapeActive"|"reachSpellActive"|"widenSpellActive"|"setReachSpellActive"|"setRunicTargetId"|"multiSpellTargetIds"|"setMultiSpellTargetIds"|"setLightSources"|"lightSources"|"darknessZones"|"setDarknessZones"|"focusActionAndReturn"|"overtureSkill"|"setPendingSpellCast"|"bloodMagicSelection"|"castChoiceRef"|"setSpellHoverTile"|"pendingReaction"|"pendingHeroReroll"|"setShowAdjudicate"|"setAdjNote"|"setControlledUnitId"|"battleOutcome"|"turnOwner"|"checkpointBlocked"|"activeCombatant"|"canPay"|"pushLog"|"boardStrikeGeometry"|"spawnFloat"|"spawnVfx"|"spawnSaveOverlay"|"spawnImmunityOverlay"|"showResultBanner"|"recordEnemyAcDeduction"|"forcedMoveAway"|"applyDamageToCombatant"|"healCombatant"|"spendActions"|"runChecksWithHeroPoints"|"triggerReactiveStrikes"|"rollBaneSaves"|"reviewedAuras"|"setReviewedAuras"|"setBoardChoice"> & {setConsumablesUsedByPc: React.Dispatch<React.SetStateAction<Record<string,string[]>>>;recastSpell:(spell:SpellEntry,cost:1|2|3,target?:Combatant|null,tile?:{x:number;y:number}|null,selection?:CastPicksSelection)=>void;/** Lets reactions to the start of this casting settle, then casts. */beginCast:(actorId:string,cast:Parameters<Ports['recastSpell']>)=>void};
/** Player picks gathered before the cast is dispatched (asked one at a time). */
export type CastPicks={blessedCondition?:string;mentalBalm?:MentalBalmChoice;thoughtform?:boolean;tether?:boolean;sendItem?:string;grantedMove?:GrantedMove|null;illusionAt?:{x:number;y:number};divert?:boolean;bonusType?:string;shapeCreature?:string;graspFeet?:number;bloodMove?:BloodMove|null;communalHealingId?:string|null;castigation?:boolean;directedAim?:{x:number;y:number}|null;channelAim?:ChannelShape|null;devotionFeat?:DevotionFeatChoice|null};
type CastPicksSelection=Parameters<typeof executeLegacyBoardSpell>[5];
export function executeLegacyBoardSpell(ports:Ports,
    spell: SpellEntry,
    cost: 1 | 2 | 3,
    chosenTarget?: Combatant | null,
    chosenTile?: { x: number; y: number } | null,
    selection?: {counteractGroupId?:string;areaExcludedIds?:readonly string[];areaAims?:readonly {x:number;y:number}[];deliveryId?:string;weaponId?:string;targetIds?:readonly string[];sizeMode?:'Large'|'Huge';lingering?:boolean;fortissimo?:boolean;harmonize?:boolean;extendBoost?:boolean;gustingAfter?:{x:number;y:number};gusting?:GustingChoice;picks?:CastPicks}
  ): void {
  const { encounter, restored, combatantSnapshot, setCombatantSnapshot, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, setPilotError, resolverPending, combatants, round, spellshapeActive:chosenShape, reachSpellActive, widenSpellActive, setReachSpellActive, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, setLightSources, lightSources, darknessZones, setDarknessZones, focusActionAndReturn, overtureSkill, setPendingSpellCast, bloodMagicSelection, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, setControlledUnitId, battleOutcome, turnOwner, checkpointBlocked, activeCombatant, canPay, pushLog:writeLog, boardStrikeGeometry, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, recordEnemyAcDeduction, forcedMoveAway, applyDamageToCombatant, healCombatant, spendActions, runChecksWithHeroPoints, triggerReactiveStrikes, rollBaneSaves, reviewedAuras, setReviewedAuras } = ports;
  const spellshapeActive=selection?.extendBoost?'extend-boost' as const:chosenShape;
    // A line that names no creature still has the target the player picked.
    const pushLog:typeof writeLog=entry=>writeLog(chosenTarget&&activeCombatant&&!entry.targetIds&&!combatants.some(c=>entry.detail.includes(c.name))?{actorId:activeCombatant.id,targetIds:[chosenTarget.id],...entry}:entry);
    let areaCovered:{cells:Iterable<string>;origin:{x:number;y:number}}|undefined;
    const flashArea=()=>{
      if(areaCovered){
        const color=vfxColorForDamageType(spell.damageType);
        spawnVfx({kind:'area_flash',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:areaCovered.origin.x,toY:areaCovered.origin.y,color:color.primary,secondaryColor:color.secondary,affectedCells:cellsFromKeys(areaCovered.cells).map(c=>({...c,delayMs:0}))},1300);
      }
    };
    // Ask the player for one missing pick, then cast again with it.
    const picks=selection?.picks??{},shapeKind=spellshapeKind(spellshapeActive);
    const ask=<T,>(title:string,options:readonly {label:string;value:T;square?:BoardChoiceSquare;targetId?:string}[],apply:(v:T)=>CastPicks)=>ports.setBoardChoice({title,options,onPick:i=>ports.recastSpell(spell,cost,chosenTarget,chosenTile,{...selection,picks:{...picks,...apply(options[i].value)}})});
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if(checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||battleOutcome!=='active')return;
    // A chosen spellshape is paid with the cast it shapes (one more action).
    if (!canPay(activeCombatant,cost+spellshapeCost(spellshapeActive),'cast-a-spell')) return;
    // A temporary-rune program's cast choice is the weapon picked on the board.
    const weaponPick=!!castChoiceRef.current&&requiresPrimitiveWeaponChoice(spell);
    const castChoice=weaponPick&&selection?.weaponId?{...castChoiceRef.current!,programChoice:selection.weaponId}:castChoiceRef.current;
    const castPlan=castChoice&&!(weaponPick&&!selection?.weaponId)?planCastExecution({...activeCombatant,castScene:combatants},{...castChoice,actionCost:cost}):null;
    if(castPlan&&!castPlan.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Casting option is no longer available: '+castPlan.reason});return;}
    if(castPlan?.ok&&castPlan.option.psiAmp&&spellshapeActive){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'An amp cannot be combined with spellshape.'});return;}
    if(castPlan?.ok){
      if(JSON.stringify(castPlan.spell)!==JSON.stringify(spell)){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Casting definition changed. Select the spell again.'});return;}
      spell=castPlan.spell;
      const limited=innateSpellIssue(activeCombatant.spellcasters?.[castPlan.option.casterIndex],spell.publishedSpellSourceId,activeCombatant.id,combatants.filter(c=>c.id===chosenTarget?.id||selection?.targetIds?.includes(c.id)),castChoice?.programChoice);
      if(limited){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:limited});return;}
    }
    // Warp Space measures from the square picked before targeting.
    const aimer=warpedCaster(activeCombatant,castChoice?.warpFrom,tileMap);
    if(!availableCastCosts(spell,activeCombatant.level).includes(cost))return;
    // Thoughtform Summoning: the player calls the creature itself or a psychic construct of it.
    if(spell.summonSubtype&&ownsCoreFinishFeat(activeCombatant,'thoughtformSummoning')&&picks.thoughtform===undefined){ask('Thoughtform Summoning',[{label:'Summon the creature',value:false},{label:'Create a psychic construct of it (resists physical damage, passes through enemies, weak to force and mental)',value:true}],thoughtform=>({thoughtform}));return;}
    if(selection?.counteractGroupId!==undefined&&(!paidAuraReview(spell)||spellshapeActive||reachSpellActive||widenSpellActive||bloodMagicSelection||selection.gusting||selection.gustingAfter||selection.areaAims||selection.areaExcludedIds||selection.deliveryId||selection.weaponId||selection.targetIds||selection.lingering))return;
    if(selection?.gusting){
      const geometry=boardStrikeGeometry().strike;
      if(!castChoice||!castPlan?.ok||!chosenTarget||!geometry||spellshapeActive||reachSpellActive||widenSpellActive||bloodMagicSelection||castPlan.option.psiAmp||castPlan.option.bondedRecall||!canPay(activeCombatant,cost+1))return;
      const request=gustingSaveSpellRequest('board:spell:gusting:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},chosenTarget.id,selection.gusting);
      if(!request||!canRouteDirectSaveSpell(combatantSnapshot,request,geometry,spell)){pushLog({actorName:activeCombatant.name,side:'pc',action:'Gusting Spell',detail:'No supported combined flight and casting route for this selection.'});return;}
      ++pilotSequence.current;
      const expected=combatantSnapshot.revision,result=executeDirectSaveSpell(combatantSnapshot,request,expected,geometry,new SeededRandom(Math.floor(Math.random()*0x100000000)));
      if(result.status!=='completed'&&result.status!=='disrupted'&&result.status!=='pending'){
       pushLog({actorName:activeCombatant.name,side:'pc',action:'Gusting Spell',detail:result.status==='rejected'?result.issues.map(i=>i.message).join('; '):'Cast was not committed.'});return;
      }
      pilotBusyRef.current=true;pilotOwnerRef.current=turnOwner?.id;setPilotError('');
      setCombatantSnapshot(previous=>previous.revision===expected?result.snapshot:previous);
      castChoiceRef.current=null;setPendingSpellCast(null);setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);setReachSpellActive(false);
      return;
    }
    const publishAtomic=(result:ReturnType<typeof executeDirectSaveSpell>,expected:number)=>{
      if(result.status!=='completed'&&result.status!=='disrupted'&&result.status!=='pending'){
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:result.status==='rejected'?result.issues.map(i=>i.message).join('; '):'Cast was not committed.'});return;
      }
      flashArea();
      pilotBusyRef.current=true;pilotOwnerRef.current=turnOwner?.id;setPilotError('');
      setCombatantSnapshot(previous=>previous.revision===expected?result.snapshot:previous);
      castChoiceRef.current=null;setPendingSpellCast(null);setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);setReachSpellActive(false);
    };
    // One roll of several damage types: the player says which one gets a status bonus such as Sorcerous Potency.
    const typedBonus=(request:ActionRequest,geometry:StrikeGeometry):ActionRequest|undefined=>{
      const {amount,types}=spellBonusTypeOptions(combatantSnapshot.state,request,geometry,spell);
      if(!types.length)return request;
      if(picks.bonusType!==undefined)return withBonusType(request,picks.bonusType);
      ask('Add your +'+amount+' damage bonus to',types.map(type=>({label:type[0].toUpperCase()+type.slice(1)+' damage',value:type})),bonusType=>({bonusType}));
    };
    const atomicRandom=()=>new SeededRandom(Math.floor(Math.random()*0x100000000));
    // Reviewed multi-area casts are exclusive native requests; never fall through.
    const multiAreaProfile=castChoice&&castPlan?.ok?primitiveSpellRow(spell,activeCombatant,cost,castChoice.programChoice):undefined;
    if(selection?.areaExcludedIds!==undefined){
      const geometry=boardStrikeGeometry().strike;
      if(!castChoice||!castPlan?.ok||!geometry||!multiAreaProfile?.emanation||spellshapeActive||reachSpellActive||widenSpellActive||bloodMagicSelection||selection.deliveryId||selection.areaAims||selection.targetIds||selection.weaponId||selection.gusting||selection.gustingAfter)return;
      const request=compiledEmanationSpellRequest('board:selective-area:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},combatantSnapshot.state,spell,geometry,selection.areaExcludedIds);
      if(!request){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid exclusions or no remaining targets.'});return;}
      const typed=typedBonus(request,geometry);if(!typed)return;
      ++pilotSequence.current;
      const expected=combatantSnapshot.revision;
      publishAtomic(executeCompiledEffectSpell(combatantSnapshot,typed,expected,geometry,atomicRandom(),spell),expected);return;
    }
    if(selection?.areaAims!==undefined||multiAreaProfile?.multiArea){
      const geometry=boardStrikeGeometry().strike;
      if(!castChoice||!castPlan?.ok||!geometry||!multiAreaProfile?.multiArea||!selection?.areaAims||spellshapeActive||reachSpellActive||widenSpellActive||bloodMagicSelection||selection.deliveryId||selection.weaponId||selection.targetIds||selection.gusting||selection.gustingAfter){
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Cast unavailable: choose the marked areas again. Nothing was spent.'});return;
      }
      const request=compiledMultiAreaSpellRequest('board:multi-area:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},selection.areaAims,combatantSnapshot.state,spell,geometry);
      if(!request){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid or incomplete area placements.'});return;}
      const typed=typedBonus(request,geometry);if(!typed)return;
      ++pilotSequence.current;
      const expected=combatantSnapshot.revision;
      publishAtomic(executeCompiledEffectSpell(combatantSnapshot,typed,expected,geometry,atomicRandom(),spell),expected);return;
    }
    // Exclusive native Gusting Spell composition. The shared request builders
    // own target count and area recipients before the authoritative preview.
    if(selection?.gustingAfter){
      const geometry=boardStrikeGeometry().strike;
      if(!castChoice||!castPlan?.ok||castPlan.option.psiAmp||!geometry||spellshapeActive||reachSpellActive||widenSpellActive||bloodMagicSelection||geometry.regeneration?.grants.length||selection.deliveryId||selection.weaponId||selection.lingering)return;
      const cast={...castChoice,actionCost:cost},profile=primitiveSpellRow(spell,activeCombatant,cost,castChoice.programChoice);
      if(!profile)return;
      const id='board:gusting-spell:'+(++pilotSequence.current);
      const state=combatantSnapshot.state;
      const targets=profile.emanation?primitiveEmanationTargets(state,activeCombatant,profile,geometry):selection.targetIds??(chosenTarget?[chosenTarget.id]:[]);
      const base=profile.area?compiledAreaSpellRequest(id,cast,profile.area.type==='emanation'?undefined:chosenTile??undefined,state,spell,geometry):targets?.length?compiledEffectSpellRequest(id,cast,targets):undefined;
      if(!base)return;
      const typed=typedBonus(base,geometry);if(!typed)return;
      const request=gustingSpellRequest(typed,selection.gustingAfter),expected=combatantSnapshot.revision;
      publishAtomic(executeCompiledEffectSpell(combatantSnapshot,request,expected,geometry,atomicRandom(),spell),expected);
      return;
    }
    if(widenSpellActive)spell=applyWidenSpell(spell);
    if(spellshapeActive==='conceal'||spellshapeActive==='melodious'){
      spell=applyConcealSpell(spell);
      if(spellCastingObservable(spell)){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:(spellshapeActive==='melodious'?'Melodious Spell':'Conceal Spell')+' requires a reviewed casting definition.'});return;}
    }
    if(witchHex(spell)&&activeCombatant.hexCastThisTurn){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Only one hex can be cast per turn.'});return;}
    const outcomeIssue=validateSpellSaveOutcomes(spell,activeCombatant.level)??validateSpellImmunity(spell);
    if(outcomeIssue){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:outcomeIssue+' — manual resolution required.'});return;}
    const castingIssue=spellCastingIssue(activeCombatant,spell,tileMap);
    if(castingIssue){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:castingIssue});return;}

    const sc =
      (castPlan?.ok && castPlan.option.casterIndex >= 0
        ? activeCombatant.spellcasters?.[castPlan.option.casterIndex]
        : undefined) ?? activeCombatant.spellcasters?.[0];
    const devotion=championDevotionStatistic(activeCombatant.className,spell.name,spell.isFocus===true,activeCombatant.level,activeCombatant.playerAttributes?.cha);
    const spellAbility=devotion?.ability??sc?.ability;
    const lowerSpellName = spell.name.toLowerCase();
    const offensive=!['heal','harm','lay on hands'].includes(lowerSpellName)&&(['singleEnemy','multiEnemy'].includes(spell.targetType)||!!spell.saveType&&['aoeCone','aoeBurst','aoeLine','emanation'].includes(spell.targetType));
    const spellDC = resolveSpellDC(activeCombatant,devotion?.spellDC ?? sc?.spellDC ?? 10 + activeCombatant.level + 6,spellAbility,[],offensive).total;
    const spellAtk = devotion?.attackBonus ?? sc?.attackBonus ?? activeCombatant.level + 6;
    const stabilization=spell.publishedSpellSourceId==='spells:SnjhtQYexDtNDdEg'&&!spell.manualOnly&&spell.isCantrip&&spell.actions===2&&spell.targetType==='singleAlly';
    if(stabilization&&(!castPlan?.ok||!chosenTarget||chosenTarget.side==='enemy'||chosenTarget.defeated||chosenTarget.currentHp!==0||!hasCondition(chosenTarget,'Dying')||!vitalSpellMode('heal',chosenTarget,true).includes('heal'))){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Choose a living, dying ally.'});return;
    }
    const composition=isBardComposition(spell);
    const hymn=lowerSpellName==='hymn of healing';
    if(hymn&&(!chosenTarget||chosenTarget.side==='enemy'||chosenTarget.defeated||chosenTarget.voidHealing||chosenTarget.traits?.includes('undead')))return;
    const overture=lowerSpellName==='uplifting overture';
    if(overture&&(!overtureSkill||!OVERTURE_COMBAT_SKILLS.includes(overtureSkill)||!chosenTarget||chosenTarget.id===activeCombatant.id||chosenTarget.side!=='pc'||chosenTarget.defeated))return;
    if(composition&&activeCombatant.compositionUsedThisTurn){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Only one composition can be cast per turn.'});return;}
    const fortissimo=selection?.fortissimo===true;
    if(fortissimo&&(selection?.lingering||!supportsFortissimo(spell)||reachSpellActive||widenSpellActive))return;
    const harmonize=selection?.harmonize===true;
    if(harmonize&&(fortissimo||selection?.lingering||spellshapeActive||reachSpellActive||widenSpellActive||
      !castPlan?.ok||castPlan.option.kind!=='cantrip'||!supportsLingeringComposition(spell)||
      !ownsSpellshape(activeCombatant,'Harmonize')||!canPay(activeCombatant,cost+1,'cast-a-spell')))return;
    const pairedShape=fortissimo||selection?.lingering;
    const shapeName=fortissimo?'Fortissimo Composition':'Lingering Composition';
    const lingerNative=pairedShape&&!!compiledAllyArea(spell);
    const lingeringOption=pairedShape?buildCastOptions(activeCombatant).find(o=>o.kind==='focus'&&o.spell.name.toLowerCase()===shapeName.toLowerCase()&&o.usable):undefined;
    const lingeringPlan=lingeringOption?planCastResources({...activeCombatant,castScene:combatants},{actorId:activeCombatant.id,optionKey:lingeringOption.key,rank:lingeringOption.spell.rank}):undefined;
    if(pairedShape&&(!castPlan?.ok||castPlan.option.kind!=='cantrip'||!supportsLingeringComposition(spell)||!lingeringPlan?.ok||spellshapeActive))return;
    const castKind=castPlan?.ok?castPlan.option.kind:undefined;
    const potency=sorcerousPotency(activeCombatant,castKind,spell.rank);
    const psychicDamage=psycheDamageBonus(activeCombatant,spell,castKind,castPlan?.ok?sc:undefined);
    if(spell.conditionApplied?.name==='Thermal Stasis'&&(!castPlan?.ok||!chosenTarget||chosenTarget.side!==activeCombatant.side))return;
    if(['heal companion','magic hide'].includes(lowerSpellName)&&(!spell.isFocus||!chosenTarget||chosenTarget.defeated||chosenTarget.side!==activeCombatant.side||chosenTarget.companionKind!=='animal_companion'||chosenTarget.masterCombatantId!==activeCombatant.id)){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Choose your own living animal companion.'});return;
    }
    const stanceCast=castPlan?.ok?{castKind:castPlan.option.kind,casterIndex:castPlan.option.casterIndex}:undefined;
    const damagePotency=Math.max(potency,stanceCast?channelersStanceDamageBonus(activeCombatant,spell,stanceCast,spell.rank):0,witchConditionValue(activeCombatant,'Stoke the Heart'),psychicDamage);
    if(lowerSpellName==='heal animal'&&(cost===3||!chosenTarget||!(chosenTarget.companionKind==='animal_companion'||chosenTarget.traits?.includes('animal'))))return;
    if(lowerSpellName.includes('eidolon')&&!combatants.some(c=>c.masterCombatantId===turnOwner?.id&&c.companionKind==='eidolon'&&!c.defeated&&creatureDistanceFt(activeCombatant,c)<=spell.rangeFt&&!checkCreatureLine(activeCombatant,c,tileMap).blocked))return;
    if(!spell.manualOnly&&lowerSpellName==='shield'&&hasCondition(activeCombatant,'Shield Spell Immunity')){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Shield cannot be cast for 10 minutes after blocking.'});return;}
    if(['sure strike','true strike'].includes(lowerSpellName)&&hasCondition(activeCombatant,'Sure Strike Immunity')){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Temporarily immune to Sure Strike.'});return;}
    if(!spell.manualOnly&&lowerSpellName==='guidance'&&(!chosenTarget||hasCondition(chosenTarget,'Guidance Immunity'))){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Choose a creature not temporarily immune to Guidance.'});return;}
    const effectiveRange=spellshapeRange(spell,cost,!composition&&reachSpellActive,touchSpellReachBonus(activeCombatant));
    // Directed Audience: the bard chooses the emanation or a cone direction.
    const directedConeFt=directedAudienceConeFt(activeCombatant,spell,effectiveRange);
    if(directedConeFt&&picks.directedAim===undefined){ask('Directed Audience',[{label:'Keep the '+effectiveRange+'-ft emanation',value:null as {x:number;y:number}|null},...directedAudienceAims(shapeKind==='in-tune'&&combatants.find(c=>c.id===picks.shapeCreature)||activeCombatant).map(a=>({label:directedConeFt+'-ft cone toward the '+a.label,value:a.aim}))],directedAim=>({directedAim}));return;}
    // In Tune: the player names the ally the composition spreads from.
    if(shapeKind==='in-tune'&&picks.shapeCreature===undefined){
      const allies=shapeSpell(spell,'in-tune',cost)?inTuneAllies(combatantSnapshot.state,activeCombatant):[];
      if(!allies.length){pushLog({actorName:activeCombatant.name,side:'pc',action:'In Tune',detail:shapeSpell(spell,'in-tune',cost)?'No willing ally is within 60 feet.':'In Tune shapes a composition with an emanation.'});return;}
      ask('In Tune: spread from',allies.map(a=>({label:a.name,value:a.id,targetId:a.id})),shapeCreature=>({shapeCreature}));return;
    }
    // Snowdrift Spell: the player picks which affected creature on the ground the snow piles around.
    const snowOn=(request:ActionRequest):ActionRequest|undefined=>{
      if(shapeKind==='grasping-spirits'){
        // The caster decides how far a failed save drags the creature.
        const target=combatantSnapshot.state.find(a=>a.id===request.targetIds[0]),far=target?Math.min(GRASPING_SPIRITS_FT,creatureDistanceFt(activeCombatant,target)-5):0;
        if(picks.graspFeet===undefined&&far>5){ask('Grasping Spirits Spell: on a failed save',Array.from({length:Math.floor(far/5)},(_,i)=>{const feet=(Math.floor(far/5)-i)*5;return {label:'Pull it '+feet+' feet toward you',value:feet};}),graspFeet=>({graspFeet}));return undefined;}
        return picks.graspFeet?withSpellshape(request,`grasping-spirits:${picks.graspFeet}`):request;
      }
      if(shapeKind==='blessed'){
        const found=blessedConditions(combatantSnapshot.state,activeCombatant.id,request.targetIds),condition=picks.blessedCondition??(found.length===1?found[0]:undefined);
        if(condition!==undefined)return withSpellshape(request,`blessed:${condition}`);
        if(found.length)ask('Blessed Spell: counteract',found.map(value=>({label:value,value})),blessedCondition=>({blessedCondition}));
        else pushLog({actorName:activeCombatant.name,side:'pc',action:'Blessed Spell',detail:'Target one ally with a condition your Mercy can counteract.'});
        return undefined;
      }
      if(shapeKind!=='snowdrift')return request;
      const targets=snowdriftTargets(combatantSnapshot.state,request.targetIds),id=picks.shapeCreature??(targets.length===1?targets[0].id:undefined);
      if(id!==undefined)return withSpellshape(request,`snowdrift:${id}`);
      if(targets.length)ask('Snowdrift Spell: pile snow around',targets.map(a=>({label:a.name,value:a.id,targetId:a.id})),shapeCreature=>({shapeCreature}));
      else pushLog({actorName:activeCombatant.name,side:'pc',action:'Snowdrift Spell',detail:'The spell affects no creature on the ground.'});
      return undefined;
    };
    const directedCone=directedConeFt&&picks.directedAim?{aim:picks.directedAim,lengthFt:directedConeFt}:undefined;

    // Directional aim is not a ranged target. For ordinary area spells,
    // validate the actual geometry before spending slots/focus/actions.
    const areaShape=spellAreaShape(spell);
    const ordinaryArea=!!areaShape&&!spell.manualOnly&&!spell.summonSubtype&&!spell.lightEffect&&
      !['heal','harm','lay on hands','bless','bane'].includes(lowerSpellName)&&
      !(spell.targetType==='emanation'&&!spell.saveType&&!spell.damageFormula&&!primitiveSpellRow(spell,activeCombatant,cost)?.areaTerrain);
    const preparedArea=ordinaryArea?resolveSpellArea(shapeKind==='safeguard'?{...spell,sparesCaster:true}:spell,aimer,chosenTile??chosenTarget??undefined,effectiveRange,encounter,tileMap):undefined;
    if(preparedArea)areaCovered={cells:preparedArea.cells,origin:preparedArea.origin??activeCombatant};
    if(ordinaryArea&&!preparedArea){
      showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:'Invalid Area',detail:'Choose a legal origin or direction within the board.',tone:'info'});
      return;
    }
    if(!ordinaryArea){
      if(chosenTarget&&(!combatants.some(c=>c.id===chosenTarget.id&&!c.defeated&&c.x===chosenTarget.x&&c.y===chosenTarget.y&&c.zFt===chosenTarget.zFt)))return;
      if(!chosenTarget&&!spell.manualOnly&&!spell.lightEffect&&!spell.summonSubtype&&['singleEnemy','multiEnemy'].includes(spell.targetType)&&!(['heal','harm'].includes(lowerSpellName)&&cost===3))return;
      const directional=areaShape==='cone'||areaShape==='line';
      const point=chosenTarget??(!directional?chosenTile:null);
      if(point&&!selection?.deliveryId&&!validateSpellReach(spell,aimer,point,effectiveRange,encounter,tileMap).ok){
        showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:'Invalid Target',detail:'Choose a target within range with clear line of effect.',tone:'info'});
        return;
      }
    }

    if(['heal','harm','lay on hands'].includes(lowerSpellName)&&!(['heal','harm'].includes(lowerSpellName)&&cost===3)){
      if(!chosenTarget||vitalSpellMode(lowerSpellName,chosenTarget,chosenTarget.side===activeCombatant.side)==='none')return;
    }
    if(['life boost','stoke the heart'].includes(lowerSpellName)&&(!chosenTarget||chosenTarget.side!==activeCombatant.side))return;
    const runic=picksRecipientWeapon(spell);
    if(runic&&spell.targetType==='self'){
      const weapons=activeCombatant.weapons.filter(w=>runicWeaponEligible(w)&&weaponReady(activeCombatant,w));
      if(!selection?.weaponId){
        if(weapons.length)ports.setBoardChoice({title:spell.name+': choose the weapon',options:weapons.map(w=>({label:w.name})),onPick:i=>ports.recastSpell(spell,cost,chosenTarget,chosenTile,{...selection,weaponId:weapons[i].id})});
        else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'You are not wielding a weapon it can affect.'});
        return;
      }
      if(!weapons.some(w=>w.id===selection.weaponId))return;
    }else if(runic){
      if(!chosenTarget||chosenTarget.side!=='pc')return;
      if(!selection?.weaponId){setRunicTargetId(chosenTarget.id);return;}
      if(!chosenTarget.weapons.some(w=>w.id===selection.weaponId&&runicWeaponEligible(w)))return;
    }
    const targetCountIssue=validateSpellTargetCount(spell);
    if(targetCountIssue){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:targetCountIssue});return;}
    const projectileRule=forceBarrageProjectiles(spell,activeCombatant.level,cost);
    let projectileAllocations:ReturnType<typeof planProjectileAllocation<Combatant>>|undefined;
    if(projectileRule){
      if(selection?.targetIds===undefined){
        if(!chosenTarget)return;
        const nextIds=[...multiSpellTargetIds,chosenTarget.id];
        const partial=planProjectileAllocation(projectileRule,activeCombatant,nextIds,combatants,effectiveRange,encounter,tileMap,true);
        if(partial.ok)setMultiSpellTargetIds(nextIds);
        else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid shard allocation: '+partial.reason});
        return;
      }
      projectileAllocations=planProjectileAllocation(projectileRule,activeCombatant,selection.targetIds,combatants,effectiveRange,encounter,tileMap);
      if(!projectileAllocations.ok||projectileAllocations.allocations[0]?.target.id!==chosenTarget?.id)return;
    }
    const countRule=spell.manualOnly||projectileRule?undefined:spellTargetCount(spell);
    let selectedTargets:Combatant[]|undefined;
    if(countRule){
      if(selection?.targetIds===undefined){
        if(!chosenTarget)return;
        const nextIds=multiSpellTargetIds.includes(chosenTarget.id)?multiSpellTargetIds.filter(id=>id!==chosenTarget.id):[...multiSpellTargetIds,chosenTarget.id];
        const partial=resolveSpellTargetSelection(aimer,spell,nextIds,combatants,effectiveRange,encounter,tileMap,true);
        if(partial.ok)setMultiSpellTargetIds(nextIds);
        else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid target selection: '+partial.reason});
        return;
      }
      const confirmed=resolveSpellTargetSelection(aimer,spell,selection.targetIds,combatants,effectiveRange,encounter,tileMap);
      if(!confirmed.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid target selection: '+confirmed.reason});return;}
      selectedTargets=confirmed.targets;
      if(selectedTargets[0]?.id!==chosenTarget?.id)return;
    }
    let sizePlan:ReturnType<typeof planSizeSpell>|undefined;
    if(isSizeSpell(spell)&&!spell.manualOnly){
      const mode=sizeSpellMode(spell,selection?.sizeMode);
      if(!mode||!chosenTarget)return;
      sizePlan=planSizeSpell(combatants,activeCombatant,(selectedTargets??[chosenTarget]).map(c=>c.id),mode,{encounter,tileMap},
        castPlan?.ok&&castPlan.option.casterIndex>=0&&sc?{spell,dc:spellDC}:undefined);
      if(!sizePlan.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:sizePlan.reason});return;}
    }
    // Mental Balm: whoever the player wants soothed, and what the cantrip should try to counteract.
    if(castPlan?.ok&&castPlan.option.balm&&picks.mentalBalm===undefined){
      const soothed=mentalBalmOptions(combatantSnapshot.state,activeCombatant.id,{tileMap});
      if(!soothed.length){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Nobody within 30 feet can gain Mental Balm.'});return;}
      ask('Mental Balm',soothed.map(value=>({label:(combatantSnapshot.state.find(c=>c.id===value.recipientId)?.name??'Ally')+(value.counteract?' and counteract '+value.counteract:''),value})),mentalBalm=>({mentalBalm}));return;
    }
    const withBalm=<R extends {choices?:object}>(r:R):R=>picks.mentalBalm?{...r,choices:{...r.choices,mentalBalm:{...picks.mentalBalm}}}:r;
    // Delivery is exclusive. Never fall back to a remote ordinary cast.
    if(selection?.deliveryId){
      const geometry=boardStrikeGeometry().strike;
      if(!castChoice||!castPlan?.ok||!chosenTarget||!geometry||spellshapeActive||bloodMagicSelection)return;
      const base=compiledEffectSpellRequest('board:spell-delivery:'+(++pilotSequence.current),{...castChoice,actionCost:cost},chosenTarget.id);
      const typed=typedBonus({...base,choices:{...base.choices,deliveryId:selection.deliveryId}},geometry);if(!typed)return;
      const request=typed;
      const expected=combatantSnapshot.revision;
      publishAtomic(executeCompiledEffectSpell(combatantSnapshot,request,expected,geometry,atomicRandom(),spell),expected);
      return;
    }
    // Exclusive reviewed effect route; never fall through after dispatch.
    if(!spell.manualOnly&&(spell.compiledEffect!==undefined||hasSelfConditionSpellSource(spell))){
      const geometry=boardStrikeGeometry().strike,recipient=spell.targetType==='self'||compiledAllyArea(spell)?activeCombatant:compiledForEidolon(spell)?primitiveLinkedRecipient(combatantSnapshot.state,activeCombatant.id,{linkedRecipient:'eidolon'}):chosenTarget;
      if(!castChoice||!castPlan?.ok||!recipient||!geometry||spellshapeActive&&!(shapeKind==='in-tune'&&picks.shapeCreature&&compiledAllyArea(spell))||selection?.weaponId||selection?.targetIds&&!selectedTargets){
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Reviewed effect cast requires a supported target and casting selection.'});return;
      }
      if(geometry.regeneration?.grants.length){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Compiled spell replay is not bound to regeneration.'});return;}
      // Security: the champion may spend 2 actions to give one ally in the aura a companion shield.
      if(cost===1&&picks.devotionFeat===undefined&&devotionFeatsFor(activeCombatant,spell.publishedSpellSourceId).includes('security')){
       const allies=securityAllies(combatantSnapshot.state,activeCombatant);
       if(allies.length){ask(spell.name,[{label:'Cast with 1 action',value:null as CastPicks['devotionFeat']},...allies.map(a=>({label:'Security (2 actions): companion shield for '+a.name,value:{kind:'security' as const,allyId:a.id},targetId:a.id}))],devotionFeat=>({devotionFeat}));return;}
      }
      const effectId='board:spell-effect:'+(++pilotSequence.current),effectCast={...castChoice,actionCost:cost};
      const plain=compiledAllyArea(spell)?compiledAllySpellRequest(effectId,effectCast,combatantSnapshot.state,spell,geometry,directedCone?.aim,shapeKind==='in-tune'?`in-tune:${picks.shapeCreature!}`:harmonize?'harmonize':lingerNative?(fortissimo?'fortissimo':'lingering'):undefined):compiledEffectSpellRequest(effectId,effectCast,selectedTargets?.map(t=>t.id)??recipient.id);
      if(!plain){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'No ally is in the area.'});return;}
      const request=withBalm(picks.devotionFeat?{...plain,choices:{...plain.choices,devotionFeat:picks.devotionFeat}}:plain);
      const expected=combatantSnapshot.revision;
      publishAtomic(executeCompiledEffectSpell(combatantSnapshot,request,expected,geometry,atomicRandom(),spell),expected);return;
    }
    // Paid auras publish the cast and the board's aura authority together. Fights with regeneration keep no such authority: Bless and Bane fall back to their condition markers there.
    const expander=expandingApparition(activeCombatant,spell,spellshapeActive),auraReview=paidAuraReview(spell,expander),auraGround=auraReview?boardStrikeGeometry():undefined;
    if(auraReview&&widenSpellActive&&!expander){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'This spellshape cannot expand the emanation of this spell now.'});return;}
    if(auraReview&&castChoice&&castPlan?.ok&&auraGround?.strike&&!auraGround.strike.regeneration?.grants.length&&(expander||!spellshapeActive)&&!bloodMagicSelection&&!selection?.weaponId&&!selection?.targetIds&&!selection?.areaAims&&!selection?.areaExcludedIds&&!selection?.deliveryId&&!selection?.gusting&&!selection?.gustingAfter&&!selection?.lingering){
      const result=executeReviewedPaidAuraCast({snapshot:combatantSnapshot,authority:reviewedAuras},combatantSnapshot.revision,'board:paid-aura:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},auraReview,auraGround,atomicRandom(),selection?.counteractGroupId);
      if(result.status==='rejected'&&result.reason===CAST_WAITS){ports.beginCast(activeCombatant.id,[spell,cost,chosenTarget,chosenTile,selection]);return;}
      if(result.status==='rejected'){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Cast refused: '+result.reason});return;}
      ++pilotSequence.current;castChoiceRef.current=null;setPendingSpellCast(null);setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);setReachSpellActive(false);setCombatantSnapshot(result.value.snapshot);setReviewedAuras(result.value.authority);
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:result.status==='disrupted'?'The spell was disrupted.':selection?.counteractGroupId?(result.value.authority.groups.some(g=>g.id===selection.counteractGroupId)?'Counteract failed.':'Opposing aura counteracted.'):auraSummary(auraReview,result.value)});return;
    }
    if(auraReview&&auraGround?.strike?.regeneration?.grants.length&&!['bless','bane'].includes(lowerSpellName)){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'This aura is not supported in a fight with regeneration.'});return;}
    if(selection?.counteractGroupId!==undefined){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Counteract selection is no longer available.'});return;}
    // Declarative primitive spells enter the existing compiled cast owner.
    const primitiveProfile=primitiveSpellRow(spell,activeCombatant,cost,castChoice?.programChoice);
    // An attached light emitter with no chosen bearer attaches to the caster.
    const primitiveTarget=primitiveProfile?.row.target==='self'?activeCombatant:chosenTarget??(primitiveProfile?.steps.some(step=>(step as {primitive?:unknown}).primitive==='effect.illumination')?activeCombatant:undefined);
    const linkedRecipient=primitiveProfile?.linkedRecipient?primitiveLinkedRecipient(combatantSnapshot.state,activeCombatant.id,primitiveProfile):undefined;
    if(castChoice&&castPlan?.ok&&(primitiveTarget||linkedRecipient||primitiveProfile?.emanation||primitiveProfile?.area&&preparedArea)&&(!selection?.targetIds||selectedTargets||projectileAllocations?.ok)&&(!selection?.weaponId||weaponPick)&&primitiveProfile){
      const geometry=boardStrikeGeometry().strike;
      // Directed Channel: the player chooses a 60-ft cone direction or keeps the emanation.
      const cone=!!primitiveProfile.emanation&&directedChannelAvailable(activeCombatant,primitiveProfile),wide=wideHarmAvailable(activeCombatant,primitiveProfile);
      if((cone||wide)&&picks.channelAim===undefined){ask(cone?'Directed Channel':'Overwhelming Harm',[{label:'Keep the 30-ft emanation',value:null as ChannelShape|null},...(wide?[{label:'60-ft emanation',value:WIDE_HARM as ChannelShape}]:[]),...(cone?directedAudienceAims(activeCombatant).map(a=>({label:'60-ft cone toward the '+a.label,value:a.aim as ChannelShape})):[])],channelAim=>({channelAim}));return;}
      const channelled=picks.channelAim?withDirectedChannel(primitiveProfile,activeCombatant,picks.channelAim):primitiveProfile;
      const emanationIds=primitiveProfile.emanation&&geometry&&channelled?primitiveEmanationTargets(combatantSnapshot.state,activeCombatant,channelled,geometry):undefined;
      const composed=primitiveProfile.area&&geometry&&preparedArea?compiledAreaSpellRequest('board:spell-composition:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},preparedArea.shape==='emanation'?undefined:preparedArea.aim,combatantSnapshot.state,spell,geometry,spellshapeActive??undefined):projectileAllocations?.ok&&selection?.targetIds?compiledAllocatedSpellRequest('board:spell-composition:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},selection.targetIds):compiledEffectSpellRequest('board:spell-composition:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},(linkedRecipient?[linkedRecipient.id]:emanationIds)??(selectedTargets?selectedTargets.map(t=>t.id):primitiveTarget?.id??[]));
      const unshaped=composed&&picks.channelAim&&primitiveProfile.emanation?{...composed,choices:{...composed.choices,directedChannel:typeof picks.channelAim==='string'?picks.channelAim:{x:picks.channelAim.x,y:picks.channelAim.y}}}:composed;
      const shapedRequest=unshaped&&spellshapeActive&&!(primitiveProfile.area&&preparedArea)?withSpellshape(unshaped,spellshapeActive):unshaped;
      const bloodPick=bloodMagicSelection&&bloodMagicChoices(activeCombatant,{spell,castKind:castPlan.option.kind,casterIndex:castPlan.option.casterIndex}).some(c=>c.id===bloodMagicSelection)?bloodMagicSelection:undefined;
      const moves=bloodPick&&geometry&&picks.bloodMove===undefined?bloodMoveOptions(combatantSnapshot.state,activeCombatant.id,bloodMagicChoices(activeCombatant,{spell,castKind:castPlan.option.kind,casterIndex:castPlan.option.casterIndex}).find(c=>c.id===bloodPick),geometry):[];
      if(moves.length){ask('Propelling Sorcery',moves,bloodMove=>({bloodMove}));return;}
      const blooded=shapedRequest&&bloodPick?withBloodMagic(shapedRequest,bloodPick,picks.bloodMove??undefined):shapedRequest;
      const communalCandidates=blooded&&!primitiveProfile.area&&!primitiveProfile.emanation&&picks.communalHealingId===undefined?communalHealingOptions(combatantSnapshot.state,activeCombatant.id,spell.publishedSpellSourceId,blooded.targetIds,primitiveProfile.rangeFt):[];
      if(communalCandidates.length){ask('Communal Healing',[...communalCandidates.map(c=>({label:'Also heal '+c.name+' ('+c.currentHp+'/'+c.maxHp+' HP)',value:c.id as string|null,targetId:c.id})),{label:'No second creature',value:null}],communalHealingId=>({communalHealingId}));return;}
      const communed=blooded&&picks.communalHealingId?{...blooded,choices:{...blooded.choices,communalHealingId:picks.communalHealingId}}:blooded;
      // Divine Castigation is the player's choice when a recipient carries the opposing sanctification trait.
      const castigation=communed&&primitiveProfile.vitality?castigationKind(activeCombatant):undefined;
      const opposed=castigation&&communed!.targetIds.some(id=>combatantSnapshot.state.find(c=>c.id===id)?.traits?.some(t=>t.toLowerCase()===(castigation==='holy'?'unholy':'holy')));
      if(opposed&&picks.castigation===undefined){ask('Divine Castigation',[{label:'Add your '+castigation+' trait (damages '+(castigation==='holy'?'unholy':'holy')+' creatures)',value:true},{label:'Cast without it',value:false}],c=>({castigation:c}));return;}
      const castigated=communed&&opposed&&picks.castigation?{...communed,choices:{...communed.choices,castigation:true}}:communed;
      // Cruelty/Mercy: the champion chooses a 2-action devotion cast on a living target.
      const devotionKinds=castigated&&cost===1&&primitiveTarget&&isLiving(primitiveTarget)?devotionFeatsFor(activeCombatant,spell.publishedSpellSourceId):[];
      if(devotionKinds.length&&picks.devotionFeat===undefined){
       const mercy=devotionKinds.includes('mercy')?layOnHandsConditions(activeCombatant).filter(c=>primitiveTarget!.conditions.some(x=>x.name===c)):[];
       const options=[{label:'Cast with 1 action',value:null as CastPicks['devotionFeat']},...(devotionKinds.includes('cruelty')?crueltyConditions(activeCombatant).map(condition=>({label:'Cruelty (2 actions): '+condition+' on a failed save',value:{kind:'cruelty' as const,condition}})):[]),...mercy.map(condition=>({label:'Mercy (2 actions): also counteract '+condition,value:{kind:'mercy' as const,condition}}))];
       if(options.length>1){ask(spell.name,options,devotionFeat=>({devotionFeat}));return;}
      }
      // The target may spend its reaction to move at once: the player picks where, or keeps the reaction.
      const squares=castigated&&geometry&&grantsMove(primitiveProfile.steps)&&primitiveTarget&&picks.grantedMove===undefined?grantedMoveChoices(combatantSnapshot.state,primitiveTarget.id,geometry):[];
      if(squares.length){ask(spell.name,[{label:primitiveTarget!.name+' keeps their reaction',value:null as GrantedMove|null},...squares.map(m=>{const group=m.mode==='step'?'Step':'Stride';return {label:group+' to square '+(m.x+1)+', '+(m.y+1),square:{x:m.x,y:m.y,group},value:m as GrantedMove|null};})],grantedMove=>({grantedMove}));return;}
      // Figment's amp: the player picks where the illusion stands and whether it also distracts the target.
      const illusory=!!castigated&&!!geometry&&placesIllusion(primitiveProfile.steps);
      if(illusory&&!picks.illusionAt){
       const spots=illusionSquares(combatantSnapshot.state,activeCombatant.id,primitiveProfile.rangeFt,geometry!);
       if(!spots.length){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'No unoccupied square in range for the illusion.'});return;}
       ask(spell.name+': where the illusion stands',spots.map(p=>({label:'Square '+(p.x+1)+', '+(p.y+1),square:{x:p.x,y:p.y,group:'Illusion'},value:p})),illusionAt=>({illusionAt}));return;
      }
      const castNow=spell.sustainedRepeat?.applicationId,fooled=!castNow||!primitiveTarget||!alreadyDisbelieves(combatantSnapshot.state,primitiveTarget.id,castNow);
      if(illusory&&fooled&&picks.divert===undefined){ask(spell.name,[{label:'Also Create a Diversion against '+primitiveTarget!.name,value:true},{label:'Only the illusion',value:false}],divert=>({divert}));return;}
      const pictured=illusory?{...castigated!,choices:{...castigated!.choices,illusion:{...picks.illusionAt!,divert:fooled&&picks.divert!==false}}}:castigated;
      // Astral Tether: the player keeps the amp's benefit or passes it along the thread.
      const tied=pictured&&castPlan.option.psiAmp&&benefitsCaster(primitiveProfile.steps)?tetheredCreature(combatantSnapshot.state,activeCombatant.id):undefined;
      if(tied&&picks.tether===undefined){ask('Astral Tether',[{label:activeCombatant.name+' gains the benefit',value:false},{label:tied.name+' gains it instead',value:true}],tether=>({tether}));return;}
      const passed=tied&&picks.tether?{...pictured!,choices:{...pictured!.choices,tether:true}}:pictured;
      // Thoughtful Gift: the player picks which held object goes.
      const sending=!!passed&&sendsItem(primitiveProfile.steps);
      if(sending&&!picks.sendItem){
       const maxBulk=primitiveProfile.rank>=5?1:.1,items=sendableItems(activeCombatant,maxBulk);
       if(!items.length||!primitiveTarget||!canReceiveItem(primitiveTarget)){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:items.length?'The target must be another awake, willing character.':'Hold an object of light or negligible Bulk to send first.'});return;}
       ask(spell.name,items.map(i=>({label:i.name,value:i.id})),sendItem=>({sendItem}));return;
      }
      const sent=sending?{...passed!,choices:{...passed!.choices,sendItem:picks.sendItem!}}:passed;
      const directed=sent&&picks.grantedMove?{...sent,choices:{...sent.choices,grantedMove:{...picks.grantedMove}}}:sent;
      const devoted=directed&&picks.devotionFeat?{...directed,choices:{...directed.choices,devotionFeat:picks.devotionFeat}}:directed;
      const snowed=devoted&&snowOn(devoted);
      if(devoted&&!snowed)return;
      const balmed=snowed&&withBalm(snowed),request=balmed&&geometry?typedBonus(balmed,geometry):balmed;
      if(snowed&&!request)return;
      const preview=request&&geometry?previewCompiledEffectSpell(combatantSnapshot,request,geometry,spell):undefined;
      if(request&&geometry&&preview?.allowed){
        ++pilotSequence.current;
        const expected=combatantSnapshot.revision;
        publishAtomic(executeCompiledEffectSpell(combatantSnapshot,request,expected,geometry,atomicRandom(),spell),expected);return;
      }
      // Something stands where the spell would put its own object.
      if(primitiveProfile.row.areaSquare&&preview?.issues[0]){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:preview.issues[0].message});return;}
    }
    // A grouped source cannot fall back to legacy single-packet attack behavior.
    if(requiresPrimitiveCastChoice(spell)||requiresPrimitiveSecondaryRecipient(spell)||requiresPrimitiveActionTargets(spell)||weaponPick||primitiveProfile?.nativeOnly||spell.warpSpace){
      const empty=!!preparedArea&&!combatants.some(c=>!c.defeated&&cellsForCombatant(c).some(k=>preparedArea.cells.has(k.x+','+k.y)));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:empty?'No creature is in the area. Nothing was spent; aim it at one.':'Cast unavailable: the app cannot resolve this target or timing yet. Nothing was spent.'});return;
    }
    // Preflight before costs; unsupported circumstances keep the existing route.
    if(castChoice&&castPlan?.ok&&!(spellshapeActive&&bloodMagicSelection)&&!selection?.weaponId&&(!selection?.targetIds||selectedTargets)){
      const geometry=boardStrikeGeometry().strike,id='board:spell:'+(pilotSequence.current+1),cast={...castChoice,actionCost:cost};
      const bloodChoice=bloodMagicSelection&&bloodMagicChoices(activeCombatant,{spell,castKind:castPlan.option.kind,casterIndex:castPlan.option.casterIndex}).some(c=>c.id===bloodMagicSelection)?bloodMagicSelection:undefined;
      const aim=preparedArea?.shape==='emanation'?undefined:preparedArea?.aim;
      const saveMoves=bloodChoice&&geometry&&picks.bloodMove===undefined?bloodMoveOptions(combatantSnapshot.state,activeCombatant.id,bloodMagicChoices(activeCombatant,{spell,castKind:castPlan.option.kind,casterIndex:castPlan.option.casterIndex}).find(c=>c.id===bloodChoice),geometry):[];
      if(saveMoves.length){ask('Propelling Sorcery',saveMoves,bloodMove=>({bloodMove}));return;}
      const bloodMove=picks.bloodMove??undefined;
      const unmoved=spellshapeActive?(preparedArea&&geometry?shapedSaveSpellRequest(id,cast,spellshapeActive,{aim,state:combatantSnapshot.state,spell,g:geometry}):chosenTarget?shapedSaveSpellRequest(id,cast,spellshapeActive,{targetIds:selectedTargets?selectedTargets.map(t=>t.id):chosenTarget.id}):undefined):
        preparedArea&&geometry&&!bloodChoice?areaSaveSpellRequest(id,cast,aim,combatantSnapshot.state,spell,geometry):chosenTarget?directSaveSpellRequest(id,cast,selectedTargets?selectedTargets.map(t=>t.id):chosenTarget.id,bloodChoice):undefined;
      const drifted=unmoved&&snowOn(unmoved);
      if(unmoved&&!drifted)return;
      const request=drifted&&bloodMove?{...drifted,choices:{...drifted.choices,bloodMove}}:drifted;
      if(request&&geometry&&canRouteDirectSaveSpell(combatantSnapshot,request,geometry,spell)){
        ++pilotSequence.current;
        const expected=combatantSnapshot.revision;
        publishAtomic(executeDirectSaveSpell(combatantSnapshot,request,expected,geometry,atomicRandom()),expected);return;
      }
    }
    if(castChoice?.warpFrom){pushLog({actorName:activeCombatant.name,side:'pc',action:'Spell Relay',detail:spell.name+" cannot reach that from your ally's space. Nothing was spent."});return;}
    if(castPlan?.ok&&bloodMagicSelection&&bloodMagicEligible(activeCombatant,{spell,castKind:castPlan.option.kind,casterIndex:castPlan.option.casterIndex})){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Automatic Blood Magic is not yet supported for this casting route. Select manual Blood Magic before casting.'});return;
    }
    const tunedFrom=shapeKind==='in-tune'?combatants.find(c=>c.id===picks.shapeCreature):undefined;
    if(isNativeOnlySpellshape(spellshapeActive)&&!(tunedFrom&&spell.conditionApplied&&!spell.saveType&&!spell.damageFormula)){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'This spellshape runs only on the native spell routes; this cast is not supported there yet.'});return;}
    if(boardStrikeGeometry().strike?.regeneration?.grants.length){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Legacy spell settlement is disabled in a native regeneration encounter.'});return;}
    const castOrigin={sourceId:activeCombatant.id,applicationId:'legacy:spell:'+(++pilotSequence.current)};
    // Clear targeting mode once validated
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    setRunicTargetId(null);setMultiSpellTargetIds([]);

    // Commit the current resource plan. Legacy direct spell entry points
    // retain their compatibility behavior until all callers use option IDs.
    if(castPlan?.ok){
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordPsychicCast({...c,...castPlan.resources}):c));
      const spentScroll=castPlan.option.kind==='scroll'?activeCombatant.consumables?.find(i=>i.id===castPlan.option.scrollItemId):undefined;
      if(spentScroll&&activeCombatant.sourceCharacterId)ports.setConsumablesUsedByPc(prev=>({...prev,[activeCombatant.sourceCharacterId!]:[...(prev[activeCombatant.sourceCharacterId!]??[]),spentScroll.name]}));
    }else if(spell.isFocus&&!spell.isCantrip){
      if((activeCombatant.focusPointsCurrent??0)<=0)return;
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,focusPointsCurrent:Math.max(0,(c.focusPointsCurrent??1)-1)}:c));
    }else if(!spell.isCantrip&&!spell.isInnate&&sc){
      const used=sc.slotsUsed[spell.rank]??0,max=sc.slotsMax[spell.rank]??0;
      if(used>=max)return;
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,spellcasters:c.spellcasters?.map((s,i)=>i===0?{...s,slotsUsed:{...s.slotsUsed,[spell.rank]:used+1}}:s)}:c));
    }
    castChoiceRef.current = null;
    let lingeringReady=false;
    if(lingeringPlan?.ok){
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,...lingeringPlan.resources}:c));
      const shapeCheck=rollSpellDisruption(activeCombatant,lingeringPlan.spell,()=>rollD20());
      lingeringReady=shapeCheck.success;
      if(!shapeCheck.success)pushLog({actorName:activeCombatant.name,side:'pc',action:shapeName,detail:'Spellshape disrupted; focus point spent, ordinary composition follows.'});
    }
    if(!castPlan&&witchHex(spell))setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,hexCastThisTurn:true}:c));

    spendActions(activeCombatant.id, cost+(harmonize?1:spellshapeCost(spellshapeActive)),0,'cast-a-spell',true);
    if(!composition&&castPlan?.ok&&spell.targetType==='self'&&(cost===1||cost===2||cost===3))setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordSelfCast({...c,mostRecentAction:{kind:'spell-cast',spellRank:spell.rank,casterIndex:castPlan.option.casterIndex,cantrip:!!spell.isCantrip,spellName:spell.name,grantedSelfBloodMagic:false}},spell,[c.id],cost):c));
    if(composition)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,compositionUsedThisTurn:!harmonize,mostRecentAction:{kind:'spell-cast',spellRank:spell.rank,casterIndex:castPlan?.ok?castPlan.option.casterIndex:0,cantrip:!!spell.isCantrip,spellName:spell.name,grantedSelfBloodMagic:false,composition:true}}:c));
    setCombatants(prev=>[...markMagic(prev,activeCombatant.id,spell.publishedSpellSourceId)]);
    setReachSpellActive(false);

    // Observable casting reveals the caster; subtle effects are handled below.
    const observable=spellCastingObservable(spell);
    const reveal=()=>setCombatants((prev) =>
      prev.map((c) =>
        c.id === activeCombatant.id ? { ...c, conditions: c.conditions.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected') } : c
      )
    );
    if(observable)reveal();
    // Only manipulate spells provoke Reactive Strike (legacy entries without traits retain prior behavior).
    const isManipulate=spellActionTraits(spell,true).includes('manipulate');
    if(isManipulate&&observable)triggerReactiveStrikes(activeCombatant,activeCombatant,'casting '+spell.name,'manipulate');
    const disruption=rollSpellDisruption(activeCombatant,spell,()=>rollD20(),true);
    if(!disruption.success){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:disruption.sources.join(', ')+': flat check '+(disruption.natural??'automatic failure')+' vs DC '+disruption.dc+' failed; spell lost.'});
      return;
    }

    if(!observable&&!spellEffectPrivate(spell))reveal();
    if(witchHex(spell)&&turnOwner?.id===activeCombatant.id)setCombatants(prev=>openWitchPatronTrigger(prev,activeCombatant.id,round));
    if(composition)setCombatants(prev=>clearBardComposition(prev,activeCombatant.id,harmonize));
    if(hymn&&chosenTarget){
      if(!spellEffectImmunity(chosenTarget,spell,activeCombatant).length){
        const rank=effectiveSpellRank(spell,activeCombatant.level);
        setCombatants(prev=>beginHymn(prev,activeCombatant.id,chosenTarget.id,rank));
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' gains fast healing '+2*rank+' and '+2*rank+' temporary HP; Sustain each turn, up to four rounds.'});
      }else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' is immune.'});
      return;
    }
    if(overture&&chosenTarget&&overtureSkill){
      if(!spellEffectImmunity(chosenTarget,spell,activeCombatant).length){
        const effect:ConditionInstance={name:'Uplifting Overture',durationRounds:1,aidSkill:overtureSkill,affectedIds:[chosenTarget.id]};
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:applyBardCompositionCondition(c.conditions,c.id,effect)}:c));
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Prepared Performance-based Aid for '+chosenTarget.name+' ('+overtureSkill+').'});
      }else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' is immune.'});
      return;
    }
    if(sizePlan?.ok){
      const plan=sizePlan;
      setCombatants(prev=>[...plan.changes.keys()].reduce((now,id)=>markTransformed(prev,now,id),applySizeSpellPlan(prev,plan)));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:plan.changes.size?Array.from(plan.changes.entries()).map(([id,c])=>(combatants.find(t=>t.id===id)?.name??id)+' becomes '+c.size).join('; ')+' for 5 minutes.':'No effect on the selected size(s).'});
      return;
    }
    if(spell.isFocus&&chosenTarget&&['life boost','stoke the heart'].includes(lowerSpellName)){
      const effect=lowerSpellName==='life boost'?lifeBoostCondition(effectiveSpellRank(spell,activeCombatant.level),activeCombatant.id):sustainedHexCondition('Stoke the Heart',2+Math.floor((effectiveSpellRank(spell,activeCombatant.level)-1)/2),activeCombatant.id);
      if(spellEffectImmunity(chosenTarget,spell,activeCombatant).length){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' is immune.'});return;}
      setCombatants(prev=>settleCombatConditionGrants(prev,chosenTarget.id,[effect]));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' gains '+effect.name+' '+effect.value+'.'});return;
    }
    if(stabilization&&chosenTarget){
      if(!spellEffectImmunity(chosenTarget,spell,activeCombatant).length){
        setCombatants(prev=>prev.map(c=>c.id===chosenTarget.id?settleOrdinaryStabilization(c)??c:c));
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' loses Dying, gains Wounded, and remains unconscious at 0 HP.'});
      }
      return;
    }
    if (spell.manualOnly) {
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: spell.name, detail: `Manual cast (${cost} actions spent; resources tracked). Apply published effects by adjudication: ${spell.description}` });
      setAdjNote(spell.name+': '+spell.description);
      setShowAdjudicate(true);
      return;
    }
    if(['runic weapon','magic weapon'].includes(lowerSpellName)&&chosenTarget&&selection?.weaponId){
      const weaponId=selection.weaponId;
      setCombatants(prev=>prev.map(c=>c.id===chosenTarget.id?{...c,conditions:[...c.conditions.filter(k=>!(k.name==='Runic Weapon'&&k.weaponId===weaponId)),{name:'Runic Weapon',weaponId,value:Math.max(1,spell.rank),durationRounds:10,expiresOnId:activeCombatant.id,expiresAt:'start'}]}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' — '+chosenTarget.weapons.find(w=>w.id===weaponId)?.name+' empowered for 1 minute.'});return;
    }
    if(lowerSpellName==='guidance'&&chosenTarget){
      setCombatants(prev=>settleCombatConditionGrants(prev,chosenTarget.id,[{name:'Guidance',durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'},{name:'Guidance Immunity',durationRounds:600}]));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' can arm Guidance for an eligible roll before it expires.'});return;
    }
    if(lowerSpellName==='bane'){
      const affected=rollBaneSaves(activeCombatant,10,spellDC,[]);
      setCombatants(prev=>settleCombatConditionGrants(prev,activeCombatant.id,[{name:'Bane Aura',sourceId:activeCombatant.id,durationRounds:10,auraRadiusFt:10,auraSustain:{expandFt:10,save:'will'},sustainSourceKind:'spell',spellDC,affectedIds:affected,expiresAt:'start',sustainedRound:round}]));
      return;
    }
    if(lowerSpellName==='bless'){
      setCombatants(prev=>settleCombatConditionGrants(prev,activeCombatant.id,[{name:'Bless Aura',sourceId:activeCombatant.id,durationRounds:10,auraRadiusFt:15,auraSustain:{expandFt:10},sustainSourceKind:'spell',expiresAt:'start',sustainedRound:round}]));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'15-ft moving aura. Sustain once on subsequent turns to expand 10 ft.'});return;
    }
    if(['sure strike','true strike'].includes(lowerSpellName))setCombatants(prev=>settleCombatConditionGrants(prev,activeCombatant.id,[{name:'Sure Strike Immunity',durationRounds:100}]));
    const spellColors = vfxColorForDamageType(spell.damageType);

    if(resolveLegacySpellEnvironment(ports,activeCombatant,spell,cost,chosenTarget,chosenTile,picks.thoughtform===true))return;

    if(resolveLegacySpellDamageAndHealing(ports,activeCombatant,spell,cost,chosenTarget,chosenTile,{lowerSpellName,potency:Math.max(potency,channelersStanceHealingBonus(activeCombatant,spell,spell.rank)),damagePotency,spellDC,castOrigin,projectileRule,projectileAllocations,divine:devotion?true:spell.tradition==='divine'||!spell.isFocus&&sc?.tradition==='divine',nowSeconds:boardStrikeGeometry().strike?.nowSeconds}))return;

    if(resolveLegacySpellBuff(ports,activeCombatant,spell,cost,chosenTarget,chosenTile,{lowerSpellName,effectiveRange,composition,lingeringReady,fortissimo,harmonize,directedCone,origin:tunedFrom}))return;

    // Offensive spells use the same validated area as preview.
    const primaryTarget = chosenTarget && chosenTarget.side==='enemy'&&!chosenTarget.defeated
      ?chosenTarget:undefined;
    const originTile=preparedArea?.aim??chosenTile??primaryTarget;
    if(!originTile)return;
    let targets:Combatant[]=primaryTarget?[primaryTarget]:[];
    if(preparedArea){
      flashArea();
      targets=spellAreaTargets(preparedArea,combatants,activeCombatant.id);
    }else if(spell.targetType==='multiEnemy'){
      const others=combatants.filter(c=>c.side==='enemy'&&!c.defeated&&c.id!==primaryTarget?.id&&
        validateSpellPoint(activeCombatant,c,effectiveRange,encounter,tileMap).ok);
      targets=selectedTargets??[...targets,...others].slice(0,spellTargetCount(spell)?.max??2);
    }

    focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, originTile], 950);

    // Spawn Elemental Spell VFX matching exact AoE shape & wave propagation!
    const spellHasDamage = Boolean(spell.damageFormula || spell.damageComponents?.length || spell.damageType);
    const spellMainDmgType = resolveMainDamageType(spell.damageType ?? 'force');
    const spellBaseDice = spellHasDamage ? countSpellDice(spell) : 1;
    if (spell.targetType === 'aoeCone') {
      const coneCells = preparedArea?.cells ?? getConeCells(activeCombatant.x, activeCombatant.y, originTile.x, originTile.y, spell.areaRadiusFt ?? effectiveRange, encounter, tileMap, activeCombatant.size, activeCombatant.spaceSquares);
      const coneWave = spellHasDamage ? buildAreaWaveCells('cone', coneCells, vfxFootprintCenter(activeCombatant)) : undefined;
      spawnVfx(
        {
          kind: spellHasDamage ? 'damage_icons' : 'spell_cone',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: originTile.x,
          toY: originTile.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          radiusFt: spell.areaRadiusFt ?? effectiveRange,
          ...(spellHasDamage ? { damageType: spellMainDmgType, affectedCells: coneWave, diceCount: spellBaseDice } : {}),
        },
        800
      );
    } else if (spell.targetType === 'aoeBurst' || spell.targetType === 'emanation') {
      const burstOrigin = spell.targetType === 'emanation' ? activeCombatant : originTile;
      const shape = spell.targetType === 'emanation' ? 'emanation' : 'burst';
      const areaCells =
        preparedArea?.cells ??
        (shape === 'emanation'
          ? getEmanationCells(activeCombatant.x, activeCombatant.y, spell.areaRadiusFt ?? effectiveRange, encounter, tileMap, false, activeCombatant.size, activeCombatant.spaceSquares)
          : getBurstCells(burstOrigin.x, burstOrigin.y, spell.areaRadiusFt ?? effectiveRange, encounter, tileMap));
      const waveOrigin = shape === 'emanation' ? vfxFootprintCenter(activeCombatant) : burstOrigin;
      const burstWave = spellHasDamage ? buildAreaWaveCells(shape, areaCells, waveOrigin) : undefined;
      spawnVfx(
        {
          kind: spellHasDamage ? 'damage_icons' : 'spell_burst',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: burstOrigin.x,
          toY: burstOrigin.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          radiusFt: spell.areaRadiusFt ?? effectiveRange,
          ...(spellHasDamage ? { damageType: spellMainDmgType, affectedCells: burstWave, diceCount: spellBaseDice } : {}),
        },
        800
      );
    } else if (spell.targetType === 'aoeLine') {
      const lineCells = preparedArea?.cells ?? getLineCells(activeCombatant.x, activeCombatant.y, originTile.x, originTile.y, spell.areaRadiusFt ?? effectiveRange, encounter, tileMap, activeCombatant.size, activeCombatant.spaceSquares);
      const lineWave = spellHasDamage ? buildAreaWaveCells('line', lineCells, vfxFootprintCenter(activeCombatant)) : undefined;
      spawnVfx(
        {
          kind: spellHasDamage ? 'damage_icons' : 'spell_line',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: originTile.x,
          toY: originTile.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          ...(spellHasDamage ? { damageType: spellMainDmgType, affectedCells: lineWave, diceCount: spellBaseDice } : {}),
        },
        800
      );
    } else if (!spell.isSpellAttack) {
      const vfxTargets = targets.length > 0 ? targets : primaryTarget ? [primaryTarget] : [];
      vfxTargets.forEach((t) => {
        spawnVfx(
          {
            kind: spellHasDamage ? 'damage_icons' : 'debuff_pulse',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: t.x,
            toY: t.y,
            color: spellHasDamage ? spellColors.primary : '#C084FC',
            secondaryColor: spellColors.secondary,
            ...(spellHasDamage ? { damageType: spellMainDmgType, affectedCells: cellsForCombatant(t), diceCount: spellBaseDice } : {}),
          },
          780
        );
      });
    }

    if (spell.isSpellAttack && primaryTarget) {
      // Spell attacks are attacks: multiple attack penalty, status penalties/bonuses, and concealment flat checks apply.
      const sure=hasCondition(activeCombatant,'Sure Strike')||!!nextRollFortune(activeCombatant);
      spendActions(activeCombatant.id,0,1);
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?consumeFeintAttackEffects(c,primaryTarget.id,false):c));
      const immunities=spellEffectImmunity(primaryTarget,spell,activeCombatant);
      if(immunities.length){spawnImmunityOverlay(primaryTarget);spawnFloat(primaryTarget.x,primaryTarget.y,'IMMUNE','miss');playSfx('miss');pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:primaryTarget.name+' immune ('+immunities.join(', ')+').'});return;}
      const spellVis = getTargetVisibilityState(activeCombatant, primaryTarget, encounter, tileMap, lightSources, darknessZones);
      if (spellVis.flatCheckDC > 0 && !sure&&!shootingStarIgnoresConcealment(combatants,primaryTarget.id,spellVis)) {
        const flat = rollD20();
        if (flat < spellVis.flatCheckDC) {
          playSfx('miss');
          spawnFloat(primaryTarget.x, primaryTarget.y, 'MISSED (FLAT)', 'miss');
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: spell.name,
            detail: `${spellVis.reason} — flat check ${flat} vs DC ${spellVis.flatCheckDC} failed.`,
            degree: 'failure',
          });
          return;
        }
      }
      const jinxed=!!attackMisfortune(activeCombatant),spentRoll=jinxed||!!nextRollFortune(activeCombatant);
      const firstNat = sure===jinxed?rollD20():(sure?Math.max:Math.min)(rollD20(),rollD20());
      const spellCaster = activeCombatant;
      const spellTarget = primaryTarget;
      const { ac } = getEffectiveAC(spellTarget, spellCaster, combatants, tileMap, { ranged: true, spell:true, extraModifiers:spellTraditionModifiers(spellTarget,spellCaster,spell,'ac') });
      setCombatants(prev=>prev.map(c=>c.id===spellTarget.id?consumeOverextendingFeint(c,spellCaster.id):c));
      let lift:NumericModifier|undefined;
      const attackOf = (n: number) => resolveSpellAttackRoll(spellCaster,spellTarget,spell,spellAtk,n,ac,{onOwnTurn:true,rangeMode:'ranged',attribute:spellAbility,ignoreCircumstancePenalties:sure,guidance:true,...(lift?{extra:[lift]}:{})});
      setCombatants(prev=>prev.map(c=>c.id===spellCaster.id?{...c,conditions:consumeWhispersOfWeakness(consumeMonsterHunterReward(consumeGuidance(removeCondition(c.conditions,'Sure Strike')),'Monster Hunter',spellTarget.id),spellTarget.id)}:c.id===spellTarget.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',spellCaster.id)}:c));
      // Hero Point reroll on a missed spell attack (not with Sure Strike, which is already a fortune effect).
      const finishSpellAttack = (nat: number) => {
      const activeCombatant = spellCaster;
      const primaryTarget = spellTarget;
      const {total:atkMod,rollTotal:total,degree:deg,rawDegree,mapPenalty:spellMap}=attackOf(nat);
      const acNote = recordEnemyAcDeduction(primaryTarget, nat, total, rawDegree, ac);
      if (deg === 'success' || deg === 'criticalSuccess') {
        const packets=scaleSpellAttackPackets(addSpellStatusDamage(rollSpellDamagePackets(spell,f=>rollFormula(f).total,activeCombatant),damagePotency,activeCombatant,spell.rank),deg);
        const dmg=packets.reduce((sum,p)=>sum+p.amount,0);
        const persistent=deg==='criticalSuccess'&&spell.persistentDamage?[{...spell.persistentDamage,formula:sereneSpellDamageFormula(activeCombatant.conditions,spell.persistentDamage.formula)}]:undefined;
        const mainSpellType = resolveMainDamageType(spell.damageType ?? 'force', packets);
        const mainSpellCols = vfxColorForDamageType(mainSpellType);
        spawnVfx(
          {
            kind: 'damage_icons',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: primaryTarget.x,
            toY: primaryTarget.y,
            color: mainSpellCols.primary,
            secondaryColor: mainSpellCols.secondary,
            damageType: mainSpellType,
            affectedCells: cellsForCombatant(primaryTarget),
            isCrit: deg === 'criticalSuccess',
            diceCount: effectiveVfxDiceCount(spellBaseDice, deg === 'criticalSuccess'),
          },
          deg === 'criticalSuccess' ? 860 : 760
        );
        if(dmg>0||persistent)applyDamageToCombatant(primaryTarget.id,dmg,spell.damageType??'force',deg==='criticalSuccess',spell.name,{spell:true,...(spell.publishedSpellSourceId?{spellSourceId:spell.publishedSpellSourceId}:{}),packets,persistent,magical:true,attackerId:activeCombatant.id,criticalAttack:deg==='criticalSuccess',damageSource:{magical:true,ghostTouch:false}});
        if(lowerSpellName==='hydraulic push'){
          forcedMoveAway(primaryTarget.id,activeCombatant.id,deg==='criticalSuccess'?10:5,spell.name);
        }
        playSfx(deg === 'criticalSuccess' ? 'crit' : 'hit');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: deg === 'criticalSuccess' ? `CRITICAL SPELL HIT on ${primaryTarget.name}!` : `Spell Hit ${primaryTarget.name}`,
          highlightValue: `-${dmg} ${(spell.damageType ?? 'MAG').slice(0, 4).toUpperCase()}`,
          detail: `Spell attack ${total} (d20=${nat} ${formatMod(atkMod)}${spellMap ? `, MAP ${spellMap}` : ''}) → ${degreeLabel(deg)}!${acNote}`,
          tone: deg === 'criticalSuccess' ? 'crit' : 'hit',
          degree: deg,
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Spell attack ${total} → ${degreeLabel(deg)} for ${dmg} ${spell.damageType ?? 'magic'} damage!${acNote}`,
          degree: deg,
        });
      } else {
        playSfx('miss');
        spawnVfx(
          {
            kind: 'arrow',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: primaryTarget.x,
            toY: primaryTarget.y,
            color: '#94A3B8',
          },
          620
        );
        spawnFloat(primaryTarget.x, primaryTarget.y, 'MISS', 'miss');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: `Spell Missed ${primaryTarget.name}`,
          highlightValue: `Roll ${total}`,
          detail: `Spell attack rolled ${total} (d20=${nat} ${formatMod(atkMod)}${spellMap ? `, MAP ${spellMap}` : ''}).${acNote}`,
          tone: 'miss',
          degree: deg,
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Spell attack ${total} missed.${acNote}`,
          degree: deg,
        });
      }
      };
      if(spentRoll){
        const harm=sure||!jinxed?undefined:jinxedAttackChange(spell.id+':jinxed:'+Date.now(),spellCaster,attackOf(firstNat).degree,sides=>Math.floor(Math.random()*sides)+1);
        setCombatants(prev=>{const spent=prev.map(c=>c.id===spellCaster.id?spendAttackMisfortune(c):c);return harm?applyJinxedAttack(spent,harm,spellCaster.id):spent;});
        if(harm)pushLog({actorName:spellCaster.name,side:'pc',action:harm.source.name,detail:jinxedAttackLine(spellCaster,harm)});
      }
      if (sure||jinxed) finishSpellAttack(firstNat);
      else runChecksWithHeroPoints([{ pc: spellCaster, label: `${spell.name} spell attack vs ${spellTarget.name}`, dc: ac, nat: firstNat, totalOf: (n) => attackOf(n).rollTotal, degreeOf: (n) => attackOf(n).degree, apply: finishSpellAttack,
        guided: { gain: (bonus) => { const plain = attackOf(10).rollTotal; lift = bonus; const gain = attackOf(10).rollTotal - plain; lift = undefined; return gain; }, add: (gain) => { lift = gain > 0 ? { source: 'spells:izcxFQFwf3woCnFs', type: 'untyped', value: gain } : undefined; } } }]);
      return;
    }

    // Saving Throw Spells
    if (targets.length === 0) {
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Spell Detonated — No Foes Caught',
        detail: `No hostile targets were inside the area centered at (${originTile.x}, ${originTile.y}).`,
        tone: 'info',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Cast at (${originTile.x}, ${originTile.y}) — no enemies caught in area.`,
      });
      return;
    }

    const summaryParts: string[] = [];
    let totalDamageDealt = 0;
    let hadCritFail = false;
    // Area damage is rolled once and applied to every creature (each saves separately).
    const spellPackets=addSpellStatusDamage(rollSpellDamagePackets(spell,f=>rollFormula(f).total,activeCombatant),damagePotency,activeCombatant,spell.rank);
    const isArea = spell.targetType === 'aoeBurst' || spell.targetType === 'aoeCone' || spell.targetType === 'aoeLine' || spell.targetType === 'emanation';
    let pushPreviewState=combatants;
    for (const foe of targets) {
      if(isImmuneToSpell(foe,spell,activeCombatant.id,encounter.id)){spawnImmunityOverlay(foe);spawnFloat(foe.x,foe.y,'IMMUNE','miss');summaryParts.push(foe.name+': temporarily immune');continue;}
      const saveKey = spell.saveType ?? 'reflex';
      // Cover between the area's origin and the creature adds to Reflex saves.
      const areaOrigin = preparedArea?.origin ?? activeCombatant;
      const coverBonus = saveKey === 'reflex' && isArea ? getAreaCoverBonus(foe, areaOrigin.x, areaOrigin.y, tileMap) : 0;
      const immunities=spellEffectImmunity(foe,spell,activeCombatant);
      if(immunities.length){spawnImmunityOverlay(foe);spawnFloat(foe.x,foe.y,'IMMUNE','miss');summaryParts.push(foe.name+': immune ('+immunities.join(', ')+')');continue;}
      // Area effects do not target a concealed/hidden creature individually.
      if(!isArea){
        const visibility=getTargetVisibilityState(activeCombatant,foe,encounter,tileMap,lightSources,darknessZones);
        if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){spawnFloat(foe.x,foe.y,'MISS','miss');summaryParts.push(foe.name+': missed (targeting flat check)');continue;}
      }
      const nat = rollD20();
      const {total:saveMod,rawDegree,degree:deg}=resolveSpellSave(activeCombatant,foe,spell,saveKey,nat,spellDC,[{source:'area:cover',type:'circumstance',value:coverBonus},...auraSaveModifiers(combatants,foe,saveKey,spell.traits,{encounter,tileMap,lightSources,darknessZones})],{effectClock:{encounterId:encounter.id,nowSeconds:boardStrikeGeometry().strike?.nowSeconds}});
      spawnSaveOverlay(foe,deg,saveKey);
      if (deg === 'criticalFailure') hadCritFail = true;
      if (foe.side === 'enemy') {
        const hiddenBound = deduceSaveModFromHiddenSave(spellDC, rawDegree, saveMod - foe.saves[saveKey]);
        if (hiddenBound.min !== undefined || hiddenBound.max !== undefined) {
          setCombatants((prev) =>
            updateCombatantsWithEnemyIntel(prev, foe.id, (intel) => ({
              ...intel,
              saves: {
                ...intel.saves,
                [saveKey]: mergeBound(intel.saves[saveKey], hiddenBound),
              },
            }))
          );
        }
      }

      const outcome=resolveSpellSaveOutcome(spell,deg,spellPackets,{casterId:activeCombatant.id,casterLevel:activeCombatant.level,targetId:foe.id,spellDC});
      outcome.persistent=outcome.persistent.map(p=>({...p,formula:sereneSpellDamageFormula(activeCombatant.conditions,p.formula)}));
      const preDamage=outcome.conditions.filter(c=>c.name==='Daze Weakness');
      if(preDamage.length)setCombatants(prev=>settleSpellOutcomeConditions(prev,foe.id,preDamage,castOrigin));
      const dmg=outcome.packets.reduce((sum,p)=>sum+p.amount,0);
      totalDamageDealt+=dmg;
      if(dmg>0||outcome.persistent.length)applyDamageToCombatant(foe.id,dmg,spell.damageType??'force',deg==='criticalFailure',spell.name,{spell:true,...(spell.publishedSpellSourceId?{spellSourceId:spell.publishedSpellSourceId}:{}),packets:outcome.packets,persistent:outcome.persistent,magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
      if(outcome.conditions.length||spell.saveImmunity){
        const blockedConditionImmunity=outcome.conditions.some(condition=>Boolean(explicitConditionImmunity(foe,condition)));
        const appliedConditions=outcome.conditions.filter(condition=>!explicitConditionImmunity(foe,condition));
        setCombatants(prev=>settleSpellOutcomeConditions(prev,foe.id,outcome.conditions.filter(k=>k.name!=='Daze Weakness'),castOrigin).map(c=>c.id===foe.id?applySpellSaveImmunity(c,spell,deg,activeCombatant.id,encounter.id):c));
        if(blockedConditionImmunity)spawnImmunityOverlay(foe);
        for(const condition of appliedConditions)spawnFloat(foe.x,foe.y,condition.name.toUpperCase()+(condition.value===undefined?'':' '+condition.value),'condition');
        if(blockedConditionImmunity&&appliedConditions.length===0&&!dmg&&!outcome.persistent.length)spawnFloat(foe.x,foe.y,'IMMUNE','miss');
      }else if(!dmg&&!outcome.persistent.length)spawnFloat(foe.x,foe.y,'RESISTED','miss');
      let pushNote='';
      if(outcome.forcedMovement){
        const movement=outcome.forcedMovement;
        const preview=settleRadialForcedMovement(pushPreviewState,activeCombatant.id,foe.id,movement,encounter,tileMap);
        pushPreviewState=preview.state;
        setCombatants(prev=>settleRadialForcedMovement(prev,activeCombatant.id,foe.id,movement,encounter,tileMap).state);
        pushNote=' · '+(movement.direction==='toward'?'Pull':'Push')+' '+movement.feet+' ft (subject to obstacles)';
        if(preview.status==='manual'){
          pushNote+=' — GM: '+preview.reason;
          setAdjNote(spell.name+' / '+foe.name+': '+(movement.direction==='toward'?'pull':'push')+' '+movement.feet+' ft; '+preview.reason);
          setShowAdjudicate(true);
        }
      }
      summaryParts.push(foe.name+': '+degreeLabel(deg)+(spellPackets.length||outcome.persistent.length?' ('+dmg+' dmg)':'')+
        (outcome.conditions.length?' · '+outcome.conditions.map(c=>c.name+(c.value===undefined?'':' '+c.value)).join(', '):'')+pushNote);
    }
    playSfx(hadCritFail ? 'crit' : 'hit');
    showResultBanner({
      actorName: activeCombatant.name,
      actionName: spell.name,
      headline:
        targets.length === 1
          ? `${spell.name} on ${targets[0].name}`
          : `${spell.name} Hit ${targets.length} Foes`,
      highlightValue:
        totalDamageDealt > 0
          ? `-${totalDamageDealt} ${(spell.damageType ?? 'DMG').slice(0, 4).toUpperCase()}`
          : `DC ${spellDC}`,
      detail: `DC ${spellDC} ${spell.saveType ?? 'save'} — ${summaryParts.join(' · ')}.`,
      tone: hadCritFail ? 'crit' : totalDamageDealt > 0 ? 'hit' : 'debuff',
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: spell.name,
      detail: `DC ${spellDC} ${spell.saveType ?? 'save'} — ${summaryParts.join(' · ')}.`,
    });
}
