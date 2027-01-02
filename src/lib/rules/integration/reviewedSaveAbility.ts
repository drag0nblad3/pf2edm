import {COUNTER_ELEMENT,consumedPower,counterElement,counterElementChange,countersElement,releaseConsumedPower} from './classFeatsL4Kineticist';
import {RING_BELL,bellRingers,ringBellChange,ringBellResult} from './implementAdept';
import {DIVINE_REBUTTAL,divineRebuttalOptions,divineRebuttalSaveBonus} from './vitalityRiders';
import {settleImpulseAftermath} from './impulseAftermath';
import {spendWornSaveUse} from './wornUses';
import {isMagic} from './livingNexus';
import {markMagic} from './conditionResponses';
import {putOffEffectOf} from '../combat/suppressedEffects';
import {movementSaveContext} from './deadweightMutagenRules';
import {CHARMED_ISSUE,charmedBy} from '../combat/charmed';
import {canDrown} from './aquaticBreath';
import {waterInLungs} from './waterInLungs';
import {empowerAfterHolyCast} from './afterHolyCast';
import {thrownEmanation} from '../effects/compiledItemActivities';
import {spendItemUse} from '../resolution/itemUses';
import {heldConsumableLink,releaseHeldConsumable} from '../../combatCarriedItems';
import {bindWeaponDeliveredSave,requestedWeaponDelivery} from './weaponDeliveredSave';
import {createPaidWeaponEffect} from './paidWeaponEffect';
import {strikePilotIssues,resolvePilotStrike,STRIKE} from './atomicStrike';
import type {NumericModifier} from '../resolution/modifiers';
import {temporaryImmunityActivity} from '../effects/temporaryImmunity';
import {castingTraditionSkills,spellRecognitionDC,eligibleSpellRecognizer} from './spellRecognition';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {bindTemporaryTerrain,grantCombatTerrain,LINGERING_AREA,LINGERING_AREA_CHANGE,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';
import {getTileElevationFt,occupiedSquareKeys,footprintWidth} from '../combat/gridGeometry';
import {AERIAL_BOOMERANG,impulseColumnFt,withoutBoomerang} from './kineticistSaveImpulses';
import {settleBlastJunction,availableBlastJunction,offerMovementJunction,OVERFLOW_USE} from './kineticistJunctions';
import {reconcileExtractElement} from './kineticistExtractElement';
import {classFeatSpatialSaveModifiers} from '../combat/classFeatPassives';
import {planHostileSaveActionExpiry} from './hostileConditionExpiry';
import {checkCreatureLine} from '../combat/visibility';
import {isAirborne} from '../combat/groundContact';
import {reviewedHeldTarget} from './monsterGrab';
import {auraSaveModifiers} from './commanderBannerAura';
import {combatEffectClock} from './reviewedAuraBoundary';
import {visualOriginVisible} from './visualAreaRecipients';
import {DRAGON_BREATH} from './eidolonBreathChoice';
import {dragonBreathMaster} from './eidolonDragonBreath';
import {liveCompiledModifiers,validateLiveCompiledEffects} from './liveCompiledEffects';
import {stackModifiers} from '../resolution/modifiers';
import {elementalResonanceModifiers} from './lowLevelMonsterPassives';
import type {Combatant,DamagePacket,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,RandomSource,RuleEvent,StateChange,ReactionDecision} from '../core/contracts';
import {ActionResolver,type ResolverPorts} from '../core/actionResolver';
import {RuleRegistry} from '../core/ruleRegistry';
import type {RuleSnapshot} from '../core/transactions';
import {equalJson} from '../core/predicates';

import {nativeRegenerationIssue,regenerationPhaseKind} from './nativeRegenerationAuthority';
import {settleReviewedSaveAbilityOutcome as settle,resolveAbilitySave} from './reviewedSaveAbilitySettlement';
import {footprintsOverlap,isNear} from '../combat/gridGeometry';
import {publishedAfflictionByItem} from '../imports/publishedAfflictions';
import {persistentAfflictionIssue} from './afflictionConditions';
import {composeSaveBatch,replaySaveBatchRecipient,type SaveBatchRecipient,type SaveBatchCheck} from './saveOutcomeBatch';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {spellEffectImmunity,spellCastingIssue} from './spellDisruption';
import {counterspellOptions,settleCounterspell,counterspellJson,COUNTERSPELL_CHANGE,counterReaction,COUNTERSPELL_SOURCE,type CounterspellOutcome} from './counterspell';
import {resolveNativeSaveResponses,saveResponsePossible,saveResponseData,applyNativeSaveResponses,type SaveResponseReceipt,type SaveResponseContext} from './nativeSaveResponses';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {resolveSpellSave} from './spellChecks';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import {createDamageWindows,damagePhase,resumeDamagePhase,type DamageDecision} from './nativeDamageWindows';
import {COMBAT_RULESET_VERSION} from './encounterCheckpoint';
import {planAtomicSaveTargets} from './atomicSpellTargetPlan';
import {validateSpellPoint,resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {getAreaCoverBonus,getTargetVisibilityState,hasCondition} from '../../combatEngine';
import {saveAbilityReactionIssue,createSaveAbilityStart} from './reviewedSaveAbilityStart';
import {mutate as combatMutate} from './basicCombatState';
import {unseenStateFor} from '../combat/conditionState';
import {rollFormula} from '../../pf2eRules';
import type {StrikeGeometry} from './atomicStrike';
import {ownedEnemyPlacement,lookupCreature} from '../../bestiary';
import {publishedEnemySpellTradition} from '../../monsterSpells';
import {enemyAbilityIssue,spendEnemyAbility} from '../combat/enemyAbilityLimits';
import {abilityResourceIssue,rollAbilityRecharge,spendAbilityResource,spendRoundUse,roundUseIssue,type AbilityClock} from './abilityResources';
/** actorTurnIndex is trusted encounter orchestration, not a round number or player choice. */
export type SaveAbilityGeometry=StrikeGeometry&{actorTurnIndex?:number};
const clockFor=(g:SaveAbilityGeometry):AbilityClock=>({encounterId:g.encounter.id,round:g.round,actorTurnIndex:g.actorTurnIndex,nowSeconds:g.nowSeconds});

export {reviewedSaveAbilityIssue,type ReviewedSaveAbility,type OwnedSaveAbility,type PlayerAbilityBinder} from './reviewedSaveAbilityDefinition';
import {spendTimedAction} from './timedActionCooldown';
import {reviewedSaveAbilityIssue,isOwnedSaveAbility,isEnemySaveSpell,saveAbilityKey,saveAbilityMayMove,type SaveAbility,type PlayerAbilityBinder} from './reviewedSaveAbilityDefinition';
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;

/** The save window's view of the triggering effect: for an enemy spell, its
 * casting tradition, whether it targets (not an area) and who cast it. */
function saveResponseContext(d:SaveAbility,g:StrikeGeometry,state:readonly Combatant[],originId:string):SaveResponseContext{
 const base={save:d.save,traits:d.traits,magical:d.magical,spell:isEnemySaveSpell(d),harmful:d.damage.length>0,turnOwnerId:g.turnOwnerId,originId,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds}),inflicts:movementSaveContext(d.outcomes).inflictedConditions};
 if(!isEnemySaveSpell(d))return base;
 const spell=d.nativeAbility.spell,origin=state.find(a=>a.id===originId);
 const root=origin&&ownedEnemyPlacement(origin,g.encounter)?.compendiumId,creature=root?lookupCreature(root):undefined;
 const tradition=spell.tradition==='arcane'||spell.tradition==='divine'||spell.tradition==='occult'||spell.tradition==='primal'?spell.tradition:
  root&&creature?publishedEnemySpellTradition(root,d.nativeAbility.name,!!spell.isCantrip,creature.notes??[]):undefined;
 return {...base,...(tradition?{spellTradition:tradition}:{}),targeted:spell.targetType==='singleEnemy'||spell.targetType==='multiEnemy',encounterId:g.encounter.id};
}
export function reviewedSaveAbilityRequest(id:string,actorId:string,actionId:string,choice:{kind:'direct';targetId:string;damageMode?:string}|{kind:'area';aim?:{x:number;y:number};aim2?:{x:number;y:number};path?:{x:number;y:number}[]}):ActionRequest{
 return {id,actorId,actionId,targetIds:choice.kind==='direct'?[choice.targetId]:[],...(choice.kind==='area'&&choice.aim?{choices:{aimX:choice.aim.x,aimY:choice.aim.y,...(choice.aim2?{aim2X:choice.aim2.x,aim2Y:choice.aim2.y}:{}),...(choice.path?{path:choice.path.map(p=>({x:p.x,y:p.y}))}:{})}}:choice.kind==='direct'&&choice.damageMode?{choices:{damageMode:choice.damageMode}}:{})};
}
export function saveAbilityArea(t:Extract<SaveAbility['target'],{kind:'area'}>,actor:Combatant,aim:{x:number;y:number}|undefined,g:SaveAbilityGeometry){
 if(thrownEmanation(t)){
  // It lands in a square the actor can throw to and spreads from there.
  const floor=aim&&{x:aim.x,y:aim.y,zFt:getTileElevationFt(aim.x,aim.y,g.tileMap)};
  return floor&&validateSpellPoint(actor,floor,t.rangeFt,g.encounter,g.tileMap).ok?resolveSpellArea({targetType:'emanation',rangeFt:t.sizeFt,areaRadiusFt:t.sizeFt},floor,undefined,t.sizeFt,g.encounter,g.tileMap,true):undefined;
 }
 const shapes={burst:'aoeBurst',cone:'aoeCone',line:'aoeLine',emanation:'emanation'} as const;
 return resolveSpellArea({targetType:shapes[t.shape],rangeFt:t.rangeFt,areaRadiusFt:t.sizeFt,...(t.secondRow?{secondRow:t.secondRow}:{})},actor,aim,t.rangeFt,g.encounter,g.tileMap,t.includeOrigin);
}
/** The smoke or ice an activity leaves over its own area. */
function lingeringTerrainGrant(state:readonly Combatant[],d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry):TemporaryTerrainGrant|undefined{
 const actor=state.find(a=>a.id===r.actorId&&!a.defeated);
 if(!d.leaves||d.target.kind!=='area'||!actor)return;
 const x=r.choices?.aimX,y=r.choices?.aimY,area=saveAbilityArea(d.target,actor,typeof x==='number'&&typeof y==='number'?{x,y}:undefined,g);
 const cells=[...area?.cells??[]].filter(k=>g.tileMap.get(k)?.terrain!=='wall').map(k=>{const [cx,cy]=k.split(',').map(Number);return {x:cx,y:cy};});
 if(!cells.length)return;
 // "For 1d6 rounds, during which": the recharge rolled at the start is the duration.
 const used=actor.abilityResources?.entries.find(e=>e.key===saveAbilityKey(d)),rounds=d.leaves.rounds==='recharge'?(used?.readyRound??NaN)-g.round:d.leaves.rounds;
 const difficult=d.leaves.terrain==='difficult';
 return bindTemporaryTerrain({anchor:'cast-area',difficult,...(difficult?{}:{concealment:true as const}),duration:{value:rounds,unit:'round'}},{id:JSON.stringify([r.id,LINGERING_AREA]),sourceId:d.id},g.encounter,g.tileMap,cells,
  {originId:actor.id,recipientId:actor.id,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',turnCapOnly:true}});
}
/** The boomerang whirls in the last square of its line until the end of its owner's next turn. */
function boomerangGround(state:readonly Combatant[],d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry):TemporaryTerrainGrant|undefined{
 const actor=state.find(a=>a.id===r.actorId&&!a.defeated),{aimX:x,aimY:y}=r.choices??{};
 if(!actor||d.target.kind!=='area'||typeof x!=='number'||typeof y!=='number')return;
 const last=[...saveAbilityArea(d.target,actor,{x,y},g)?.cells??[]].at(-1);
 if(!last)return;
 const [cx,cy]=last.split(',').map(Number);
 return {id:JSON.stringify([r.id,'boomerang']),sourceId:d.id,originId:actor.id,encounterId:g.encounter.id,cells:[{x:cx,y:cy,elevationFt:getTileElevationFt(cx,cy,g.tileMap)}],difficult:false,
  damage:{formula:d.damage[0].formula,type:d.damage[0].type,trigger:'end-turn',save:{statistic:'reflex',basic:true}},saveDC:d.dc,sourceTraits:d.traits,duration:{kind:'turns',actorId:actor.id,boundary:'end',remaining:2}};
}
/** Others of its kind it can draw the line to. */
export const kinWithin=(state:readonly Combatant[],actor:Combatant,d:SaveAbility,g:SaveAbilityGeometry)=>d.target.kind!=='area'?[]:
 state.filter(t=>t.id!==actor.id&&t.side===actor.side&&!t.defeated&&t.currentHp>0&&ownedEnemyPlacement(t,g.encounter)?.compendiumId===d.source.origin&&isNear(actor,t,d.target.rangeFt));
export function planReviewedSaveAbilityTargets(state:readonly Combatant[],actor:Combatant,d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry):SaveBatchRecipient[]|undefined{
 // Imported save spells use the same target planner as player save spells.
 if(isEnemySaveSpell(d)){
   if(requestedWeaponDelivery(r)){
    const delivery=bindWeaponDeliveredSave(actor,d,r,g),target=state.find(t=>t.id===r.targetIds[0]);
    return delivery&&target&&!target.defeated&&!target.mergedFamiliar&&target.side!==actor.side?[{id:target.id,coverBonus:0}]:undefined;
   }
   const area=d.target.kind==='area',emanation=d.target.kind==='area'&&d.target.shape==='emanation';
   const x=r.choices?.aimX,y=r.choices?.aimY;
   if(area?(r.targetIds.length!==0||(emanation?Object.keys(r.choices??{}).length!==0:Object.keys(r.choices??{}).length!==2||typeof x!=='number'||typeof y!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y))):Object.keys(r.choices??{}).length!==0)return;
   const choice=area?{kind:'area' as const,...(emanation?{}:{aim:{x:x as number,y:y as number}})}:{kind:'direct' as const,targetIds:r.targetIds};
   const result=planAtomicSaveTargets(state,actor.id,d.nativeAbility.spell!,choice,g.encounter,g.tileMap);
   return result.ok?result.plan.targets:undefined;
 }
 if(d.target.kind==='multi-hostile')return;
 const drowns=(t:Combatant)=>isOwnedSaveAbility(d)||!d.drowns||canDrown(t)&&!waterInLungs(t);
 const living=(t:Combatant)=>!d.livingOnly||!t.traits?.some(k=>k==='undead'||k==='construct');
 if(d.held){
  if(Object.keys(r.choices??{}).length||r.targetIds.length!==(d.target.kind==='area'?0:1))return;
  const held=state.filter(t=>(d.target.kind==='area'||t.id===r.targetIds[0])&&!t.mergedFamiliar&&living(t)&&(grip=>grip&&(d.held==='hold'||grip.name==='Grabbed'))(reviewedHeldTarget(state,actor.id,t.id,g)?.existing));
  return held.length?held.map(t=>({id:t.id,coverBonus:0})):undefined;
 }
 if(d.target.kind==='single-hostile'){
   if(r.targetIds.length!==1||Object.keys(r.choices??{}).length&&!(isOwnedSaveAbility(d)&&Object.keys(r.choices??{}).length===1&&d.damage.length===1&&r.choices?.damageMode===d.damage[0].type))return;
   const target=state.find(a=>a.id===r.targetIds[0]);
   if(!target||target.defeated||target.mergedFamiliar||(isOwnedSaveAbility(d)?target.side===actor.side:target.side==='enemy')||!drowns(target)||!validateSpellPoint(actor,target,d.target.rangeFt,g.encounter,g.tileMap).ok)return;
   return [{id:target.id,coverBonus:0}];
 }
 if(r.targetIds.length)return;
 if(isOwnedSaveAbility(d)&&d.id==='kineticist:flying-flame'){
  const path=r.choices?.path;
  if(Object.keys(r.choices??{}).length!==3||!Array.isArray(path)||!path.length||path.length>6||footprintWidth(actor)!==1)return;
  let x=actor.x,y=actor.y,cost=0,diagonals=0;
  const cells=new Set<string>(),z=actor.zFt;
  for(const point of path){
   if(!point||typeof point!=='object'||Array.isArray(point)||Object.keys(point).length!==2||typeof point.x!=='number'||typeof point.y!=='number'||!Number.isSafeInteger(point.x)||!Number.isSafeInteger(point.y))return;
   const nx=point.x,ny=point.y,dx=Math.abs(nx-x),dy=Math.abs(ny-y);
   if(nx<0||ny<0||nx>=g.encounter.gridWidth||ny>=g.encounter.gridHeight||dx>1||dy>1||dx+dy===0||g.tileMap.get(nx+','+ny)?.terrain==='wall'||getTileElevationFt(nx,ny,g.tileMap)>z)return;
   if(dx&&dy&&(g.tileMap.get(nx+','+y)?.terrain==='wall'||g.tileMap.get(x+','+ny)?.terrain==='wall'))return;
   cost+=dx&&dy?(++diagonals%2===0?10:5):5;if(cost>30)return;
   cells.add(nx+','+ny);x=nx;y=ny;
  }
  if(r.choices?.aimX!==x||r.choices?.aimY!==y)return;
  return state.filter(t=>!t.defeated&&!t.mergedFamiliar&&t.zFt===z&&occupiedSquareKeys(t).some(k=>cells.has(k))).map(t=>({id:t.id,coverBonus:0}));
 }
 const reaches=(t:Combatant)=>(!d.excludeSourceRoot||ownedEnemyPlacement(t,g.encounter)?.compendiumId!==d.excludeSourceRoot)&&(!d.hostileOnly||t.side!==actor.side)&&(!d.excludeRecipientTrait||!t.traits?.includes(d.excludeRecipientTrait))&&
  !(isOwnedSaveAbility(d)&&d.sparesTraits?.some(k=>t.traits?.some(has=>has.trim().toLowerCase()===k)))&&living(t)&&drowns(t)&&(!d.groundedOnly||!isAirborne(t))&&(!d.requiresVisualOrigin||visualOriginVisible(t,actor,state,g));
 if(d.sharesSpace){
  if(Object.keys(r.choices??{}).length)return;
  return state.filter(t=>t.id!==actor.id&&!t.defeated&&!t.mergedFamiliar&&(t.zFt??0)===(actor.zFt??0)&&footprintsOverlap(actor,t)&&reaches(t)).map(t=>({id:t.id,coverBonus:0}));
 }
 const split=isOwnedSaveAbility(d)&&d.id==='kineticist:tidal-hands-split';
 const x=r.choices?.aimX,y=r.choices?.aimY,emanation=d.target.shape==='emanation'&&!thrownEmanation(d.target);
 if(emanation?Object.keys(r.choices??{}).length!==0:Object.keys(r.choices??{}).length!==(split?4:2)||typeof x!=='number'||typeof y!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return;
 const area=saveAbilityArea(d.target,actor,emanation?undefined:{x:x as number,y:y as number},g);
 if(!area||isOwnedSaveAbility(d)&&!area.cells.size)return;
 if(!isOwnedSaveAbility(d)&&d.toKin){
  // Stop at the other one: whatever stands behind it is not in the line.
  const end=kinWithin(state,actor,d,g).find(t=>occupiedSquareKeys(t).includes(x+','+y)),far=new Set(end?occupiedSquareKeys(end):[]),cells=[...area.cells],stop=cells.findIndex(k=>far.has(k));
  if(stop<0)return;
  area.cells.clear();for(const k of cells.slice(0,stop))area.cells.add(k);
 }
 let other:typeof area|undefined;
 if(split){const x2=r.choices?.aim2X,y2=r.choices?.aim2Y;if(typeof x2!=='number'||typeof y2!=='number'||!Number.isSafeInteger(x2)||!Number.isSafeInteger(y2))return;const second=resolveSpellArea({targetType:'aoeCone',rangeFt:15,areaRadiusFt:15},actor,{x:x2,y:y2},15,g.encounter,g.tileMap);if(!second?.cells.size||[...second.cells].some(k=>area.cells.has(k)))return;other=second;}
 const columnFt=isOwnedSaveAbility(d)?impulseColumnFt(d.id):undefined,column=columnFt!==undefined;
 const columnFloor=column?getTileElevationFt(area.origin.x,area.origin.y,g.tileMap):0;
 // What stays on the ground afterwards needs level ground.
 if(d.id==='kineticist:scorching-column'&&[...area.cells].some(k=>{const [x,y]=k.split(',').map(Number);return getTileElevationFt(x,y,g.tileMap)!==columnFloor;}))return;
 if(column)area.anyHeight=true;
 const origin=d.target.includeOrigin,caught=[...spellAreaTargets(area,state,actor.id,origin),...(other?spellAreaTargets(other,state,actor.id,origin):[])];
 return caught.filter((t,i)=>caught.indexOf(t)===i).filter(t=>(!column||t.zFt>=columnFloor&&t.zFt<columnFloor+columnFt)&&d.target.kind==='area'&&(d.target.includeOrigin||t.id!==actor.id)&&reaches(t)).map(t=>({id:t.id,coverBonus:d.save==='reflex'?getAreaCoverBonus(t,area.origin.x,area.origin.y,g.tileMap):0}));
}
const linked=(state:readonly Combatant[],a:Combatant)=>!!(a.masterCombatantId||a.companionKind||a.mountedOnId||a.mountedRiderId||state.some(x=>x.masterCombatantId===a.id));
/** Independent animal companions and familiars do not share their master's
 * vitality. Enemy saves can use the existing damage/condition owner for
 * these PCs; mounted actors, eidolons and unknown linked actors stay gated. */
/** Tremor changes only earth/stone ground. Ordinary unclassified open
 * ground is the board default; water, walls, other explicit materials and
 * authored non-open terrain without stone evidence are not converted. */
function impulseTerrainGrant(state:readonly Combatant[],d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry):TemporaryTerrainGrant|undefined{
 if(d.id===AERIAL_BOOMERANG)return boomerangGround(state,d,r,g);
 if(!isOwnedSaveAbility(d)||!['kineticist:tremor','kineticist:winters-clutch','kineticist:scorching-column'].includes(d.id))return;
 const snow=d.id==='kineticist:winters-clutch',column=d.id==='kineticist:scorching-column';
 const actor=state.find(a=>a.id===r.actorId&&!a.defeated);
 if(!actor||typeof r.choices?.aimX!=='number'||typeof r.choices?.aimY!=='number')return;
 const area=resolveSpellArea({targetType:'aoeBurst',rangeFt:snow||column?60:30,areaRadiusFt:column?5:10},actor,{x:r.choices.aimX,y:r.choices.aimY},snow||column?60:30,g.encounter,g.tileMap);
 if(!area)return;
 const cells=[...area.cells].flatMap(k=>{
  const tile=g.tileMap.get(k),material=tile?.floorMaterial;
  if(tile?.terrain==='wall'||tile?.terrain==='water'&&!column||!snow&&!column&&!(material==='earth'||material==='stone'||material===undefined&&(tile?.ancestryTerrainCause==='stone'||!tile||tile.terrain==='open')))return [];
  const [x,y]=k.split(',').map(Number);return [{x,y,elevationFt:getTileElevationFt(x,y,g.tileMap)}];
 }).sort((a,b)=>a.y-b.y||a.x-b.x);
 if(!cells.length)return;
 return {id:JSON.stringify([r.id,snow?'snow-terrain':column?'column-terrain':'tremor-terrain']),sourceId:d.id,originId:actor.id,encounterId:g.encounter.id,cells,difficult:!column,duration:{kind:'turns',actorId:actor.id,boundary:column?'end':'start',remaining:column?10:snow?600:1},...(column?{damage:{formula:String(1+2*Math.floor((actor.level-1)/3)),type:'fire',trigger:'enter-square' as const},sourceTraits:d.traits,sustain:{remainingEnds:2 as const,spent:true},heightFt:30}:{}),...(snow?{snow:true as const}:{})};
}
function independentEnemySaveRecipient(state:readonly Combatant[],target:Combatant,defensiveWindows:boolean){
 if(target.side!=='pc'||target.mountedOnId||target.mountedRiderId||target.mergedFamiliar)return false;
 const independent=(a:Combatant)=>a.companionKind==='animal_companion'||a.companionKind==='familiar';
 const owner=target.masterCombatantId?state.find(a=>a.id===target.masterCombatantId):target;
 if(!owner||owner.side!=='pc'||owner.masterCombatantId||owner.companionKind||owner.mountedOnId||owner.mountedRiderId)return false;
 const dependents=state.filter(a=>a.masterCombatantId===owner.id);
 if(!dependents.length||dependents.some(a=>!independent(a)||a.side!==owner.side||a.mountedOnId||a.mountedRiderId||state.some(b=>b.masterCombatantId===a.id)))return false;
 if(target.id===owner.id)return true;
 return defensiveWindows&&independent(target)&&dependents.some(a=>a.id===target.id);
}
/** A single published casting entry establishes the actual tradition; a
 * multi-entry creature needs separately bound tradition evidence. Never use
 * the first tradition in a spell's list as the caster's tradition. */
/** The shared save context plus Recognize Spell facts for this recipient. */
function responseContext(d:SaveAbility,state:readonly Combatant[],origin:Combatant,target:Combatant,g:SaveAbilityGeometry,useId:string):SaveResponseContext{
 const putOff=putOffEffectOf(d,useId),context:SaveResponseContext={...saveResponseContext(d,g,state,origin.id),...(putOff?{putOff}:{})};
 if(!isEnemySaveSpell(d))return context;
 if(!eligibleSpellRecognizer(target)||!visualOriginVisible(target,origin,state,g)||d.traits.includes('subtle'))return context;
 const placed=ownedEnemyPlacement(origin,g.encounter),root=placed?.compendiumId&&lookupCreature(placed.compendiumId);
 if(!root)return context;
 const entries=root.notes.filter(n=>n.startsWith('Manual spellcasting:'));
 if(entries.length!==1)return context;
 const match=/^Manual spellcasting: (Arcane|Divine|Occult|Primal) (?:(?:Innate|Prepared) )?Spells \(DC /.exec(entries[0]);
 const tradition=match?.[1].toLowerCase() as keyof typeof castingTraditionSkills|undefined;
 const spell=d.nativeAbility.spell,hit=lookupCompendiumSpell(spell.name);
 const rank=spell.isCantrip?Math.max(1,Math.ceil(root.level/2)):spell.rank;
 if(!tradition||!hit?.sourceId||hit.sourceId!==spell.publishedSpellSourceId||rank<1||rank>10)return context;
 context.recognition={spell,skill:castingTraditionSkills[tradition],rank,common:!hit.ra||hit.ra==='common',dc:spellRecognitionDC(rank,hit.ra),effectClock:combatEffectClock(state,g),clock:clockFor(g)};
 return context;
}
function capabilityIssue(state:readonly Combatant[],d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry,binder?:PlayerAbilityBinder):string|undefined{
 const issue=nativeRegenerationIssue(state,g.encounter.id,g.regeneration)??reviewedSaveAbilityIssue(d);
 if(issue)return issue;
 if(r.actionId!==d.id||new Set(state.map(a=>a.id)).size!==state.length)return 'Invalid action or actor identities';
 const actor=state.find(a=>a.id===r.actorId);
 if(!actor)return 'Missing ability owner';
 if(isEnemySaveSpell(d)&&!g.defensiveWindows&&!g.outcomeWindows&&counterspellOptions(state,actor.id,d.nativeAbility.spell!,g).length)return 'Counterspell window not migrated';
 if(isOwnedSaveAbility(d)){const bound=binder?.(actor,state);if(actor.side!=='pc'||!bound||!equalJson(json(d),json(bound)))return 'Player ability not owned or definition changed';}
 else if(actor.side!=='enemy'||actor.sourceEnemyId!==d.creatureId||actor.abilities?.filter(a=>equalJson(json(a),json(d.nativeAbility))).length!==1)return 'Ability not uniquely owned by acting creature';
 const linkedBreath=isOwnedSaveAbility(d)&&d.id===DRAGON_BREATH&&dragonBreathMaster(state,actor)?.id===g.turnOwnerId;
 if(!linkedBreath&&(g.turnOwnerId!==actor.id||linked(state,actor))||combatActionRestrictions(actor,{id:d.id,traits:d.traits}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return 'Unsupported actor state or turn';
 if(isEnemySaveSpell(d)&&spellCastingIssue(actor,d.nativeAbility.spell!,g.tileMap))return 'Enemy spell casting restricted';
 const delivery=requestedWeaponDelivery(r)?bindWeaponDeliveredSave(actor,d,r,g):undefined;
 if(requestedWeaponDelivery(r)&&(!delivery||strikePilotIssues(state,actor.id,r.targetIds[0],delivery.weaponId,g,'subordinate',0,false,STRIKE,true).length||isEnemySaveSpell(d)&&counterspellOptions(state,actor.id,d.nativeAbility.spell!,g).length))return 'Weapon delivery or its cast reaction unavailable';
 if(!planCombatActionDebit(state,actor.id,delivery?.actions??d.actions,0,delivery?'ordinary':isEnemySaveSpell(d)?'cast-a-spell':'ordinary'))return 'Insufficient action resources';
 if(isOwnedSaveAbility(d)&&d.traits.includes('overflow')&&roundUseIssue(actor,OVERFLOW_USE,clockFor(g)))return 'Overflow already used this round';
 const resourceIssue=d.frequency==='unlimited'&&!actor.abilityResources?undefined:abilityResourceIssue(actor.abilityResources,actor.id,saveAbilityKey(d),d.frequency,clockFor(g));
 if(resourceIssue)return resourceIssue;
 if(!isOwnedSaveAbility(d)&&d.authoredIndex!==undefined){
   if(!actor.abilities?.[d.authoredIndex]||!equalJson(json(actor.abilities[d.authoredIndex]),json(d.nativeAbility)))return 'Authored ability occurrence changed';
   const issue=enemyAbilityIssue(actor,d.nativeAbility,d.authoredIndex,g.encounter.id,g.round,r.targetIds[0]);
   if(issue)return issue;
 }
 // Attack-only auras do not modify an enemy save DC or damage. Manipulate
 // admission below still requires every actual Reactive Strike threat to
 // pass the native Strike capability gate (including dynamic projection).
 // Player abilities keep their existing conservative boundary.
 try{combatEffectClock(state,g);}catch(e){return e instanceof Error?e.message:String(e);}
 if(saveAbilityReactionIssue(state,actor,d,g))return 'Unresolved reaction window';
 const targets=planReviewedSaveAbilityTargets(state,actor,d,r,g);
 if(!targets||d.exposure&&!targets.length)return 'Illegal target plan';
 if(d.immunity&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||!Number.isSafeInteger(g.nowSeconds!+d.immunity.seconds)))return 'Missing save immunity clock';
 if(d.exposure&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0))return 'Missing affliction clock';
 for(const {id,coverBonus} of targets){
   const target=state.find(a=>a.id===id)!;
   if(charmedBy(actor,id))return CHARMED_ISSUE;
   if(d.immunity&&d.target.kind!=='area'&&temporaryImmunityActivity(target.sourceScopedEffects??[],{sourceId:saveAbilityKey(d),scope:d.immunity.scope},id,actor.id,{encounterId:g.encounter.id,nowSeconds:g.nowSeconds})!==false)return 'Target temporarily immune';
   if(saveResponsePossible(target,responseContext(d,state,actor,target,g,r.id))&&!g.outcomeWindows)return 'Save response window not migrated';
   const familiar=isOwnedSaveAbility(d)&&g.defensiveWindows&&target.companionKind==='familiar'&&!!target.masterCombatantId&&!target.mountedOnId&&!target.mountedRiderId&&!state.some(x=>x.masterCombatantId===target.id);
   if(linked(state,target)&&!familiar&&!(!isOwnedSaveAbility(d)&&independentEnemySaveRecipient(state,target,g.defensiveWindows===true))||![0,2,4].includes(coverBonus)||!Number.isFinite(target.saves?.[d.save])||hasCondition(target,'Confused')||d.damage.length>0&&unresolvedDamageReaction(state,target.id,d.magical,g.defensiveWindows===true))return 'Unsupported recipient or reaction window';
   if(isOwnedSaveAbility(d)&&saveAbilityMayMove(d)&&settleRadialForcedMovement(state,actor.id,target.id,{direction:'away',feet:5},g.encounter,g.tileMap).status==='manual')return d.source.name+' pushes a creature that cannot be moved here';
   if(d.exposure){
    const b=publishedAfflictionByItem(d.exposure.sourceItemId);
    if(!b||!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0||persistentAfflictionIssue(target.conditions,target.id)||!Number.isFinite(target.saves?.[b.save])||
      saveResponsePossible(target,{save:b.save,traits:b.traits,magical:false})||unresolvedDamageReaction(state,target.id,false,false)||target.side!=='pc')return 'Unsupported secondary affliction exposure context';
   }
   if(d.timedPenalty&&target.compiledEffects&&(validateLiveCompiledEffects(target.compiledEffects,target.id,new Set(state.map(a=>a.id)))||target.compiledEffects.groups.some(group=>group.sourceId===d.timedPenalty!.definition.source.id)))return 'Existing linked penalty requires recovery or expiry';
   if(d.traits.includes('incapacitation')&&(!Number.isSafeInteger(actor.level)||actor.level< -1||!Number.isSafeInteger(target.level)||target.level< -1))return 'Missing incapacitation level';
   if(d.target.kind!=='area'&&(getTargetVisibilityState(actor,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state==='hidden'||unseenStateFor(target,actor)==='undetected'))return 'Unobserved direct targeting not migrated';
 }
}

/** Native transaction adapter for trusted reviewed catalog entries. */
function createReviewedSaveAbilityResolver(d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry,snapshot:RuleSnapshot<Combatant[]>,binder?:PlayerAbilityBinder){
 const phaseKind=regenerationPhaseKind('save-ability-v1',g.regeneration);
 d=structuredClone(d);
 const issue=reviewedSaveAbilityIssue(d);
 if(issue)throw Error(issue);
 const registry=new RuleRegistry();
 const initialActor=snapshot.state.find(a=>a.id===r.actorId);
 const rootCost=(initialActor&&bindWeaponDeliveredSave(initialActor,d,r,g)?.actions)??d.actions;
 const action:ActionDefinition={id:d.id,source:d.source,automation:'automated',traits:{action:d.traits.map(id=>({id})),effect:d.traits.map(id=>({id}))},costs:[{id:d.id+':actions',resource:'actions',amount:rootCost}],target:{min:d.target.kind==='area'?0:d.target.kind==='multi-hostile'?d.target.min:1,max:d.target.kind==='area'?0:d.target.kind==='multi-hostile'?d.target.max:1,kind:d.target.kind},effects:[{id:d.id+':save',type:'ability.save',data:isOwnedSaveAbility(d)?{owner:d.owner}:{revision:d.revision,fingerprint:d.fingerprint}}]};
 registry.registerAction(action);
 const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data'],targetId?:string):RuleEvent=>({id:r.id+':'+suffix,type,transactionId:r.id,actorId:r.actorId,actionId:r.actionId,targetIds:targetId?[targetId]:r.targetIds,data});
 const issues=(state:readonly Combatant[])=>{const reason=capabilityIssue(state,d,r,g,binder);return reason?[{code:'save-ability-unavailable',ruleId:d.id,message:reason,source:d.source}]:[];};
 const run=(state:readonly Combatant[],random:RandomSource,decisions:readonly DamageDecision[]=[])=>{
    const actor=state.find(a=>a.id===r.actorId)!;
    const effectClock=combatEffectClock(state,g);
    const targets=planReviewedSaveAbilityTargets(state,actor,d,r,g);
    if(!targets)throw Error('Ability target plan unavailable');
    const events:RuleEvent[]=[],changes:StateChange[]=[];
    const fortuneEnabled=g.outcomeWindows===true;
    const windows=g.defensiveWindows||fortuneEnabled?createDamageWindows(r,decisions,0,g.nowSeconds):undefined;
    // Counterspell: a foe who has this spell prepared may counter the casting before any save.
    let live=state;
    if(isEnemySaveSpell(d)&&windows&&!requestedWeaponDelivery(r)){
      const spell=d.nativeAbility.spell!;
      for(const option of counterspellOptions(state,r.actorId,spell,g)){
        if(!windows.offerReaction(option.reactorId,counterReaction(state.find(a=>a.id===option.reactorId)),r.actorId,'damage.before',{window:'counterspell',spell:spell.name}))continue;
        const countered=settleCounterspell(state,option,spell,d.dc,dieRollerFromRandom(random));
        live=countered.state;
        changes.push({id:r.id+':counterspell',entityId:option.reactorId,type:COUNTERSPELL_CHANGE,source:COUNTERSPELL_SOURCE,data:{outcome:counterspellJson(countered.outcome)}});
        events.push(event('counterspell','check.degree',{kind:'counteract',natural:countered.outcome.natural,total:countered.outcome.total,dc:d.dc,degree:countered.outcome.degree,counteracted:countered.outcome.counteracted},option.reactorId));
        if(countered.outcome.counteracted){windows.finish();return {changes,events,trace:[]};}
        break;
      }
    }
    // What the party does before anyone saves: Ring Bell against a spell, then Divine Rebuttal.
    const beforeSaves:{side:Combatant['side'];except?:string;modifier:NumericModifier}[]=[];
    if(windows&&actor.side==='enemy'&&!requestedWeaponDelivery(r)){
      const savers=targets.map(t=>t.id);
      if(isEnemySaveSpell(d))for(const ringer of bellRingers(live,actor.id,savers)){
        if(!windows.offerReaction(ringer.id,RING_BELL,actor.id,'damage.before',{window:'ring-bell',spell:d.nativeAbility.spell!.name}))continue;
        const natural=dieRollerFromRandom(random)(20),change=ringBellChange(r.id+':ring-bell:'+ringer.id,ringer,actor.id,'Stupefied',natural,g.turnOwnerId),{degree,value}=ringBellResult(ringer,live.find(a=>a.id===actor.id)!,'Stupefied',natural);
        live=combatMutate(live as Combatant[],change,g.regeneration,g);changes.push(change);
        events.push({...event('ring-bell:'+ringer.id,'check.degree',{subjectId:actor.id,saveType:'fortitude',natural,dc:ringer.classDC!,degree},actor.id),actorId:actor.id,actionId:RING_BELL});
        // Stupefied lowers the DC of the spell that set the bell off.
        if(value)beforeSaves.push({side:ringer.side,modifier:{source:RING_BELL,type:'untyped',value}});
      }
      const headless={...g,defensiveWindows:false,outcomeWindows:false};
      if(d.magical||isEnemySaveSpell(d))for(const {reactorId,weaponId} of divineRebuttalOptions(live,actor.id,savers,(c,w)=>!strikePilotIssues(live,c.id,actor.id,w,headless,'reaction',0).length)){
        if(!windows.offerReaction(reactorId,DIVINE_REBUTTAL,actor.id,'damage.before',{window:'divine-rebuttal'}))continue;
        const struck=resolvePilotStrike(live,{id:r.id+':divine-rebuttal:'+reactorId,rootId:r.id,parentId:r.id,actorId:reactorId,actionId:STRIKE,mode:'reaction'},actor.id,weaponId,headless,random);
        live=struck.state;changes.push(...struck.changes);events.push(...struck.events);
        const value=divineRebuttalSaveBonus(struck.changes.find(c=>c.type==='strike.check'&&c.entityId===reactorId)?.data.degree as DegreeOfSuccess|undefined);
        if(value)beforeSaves.push({side:live.find(a=>a.id===reactorId)!.side,except:reactorId,modifier:{source:DIVINE_REBUTTAL,type:'circumstance',value}});
      }
    }
    // Counter Element: a kineticist of one element takes hold of it. A critical success spares everyone.
    const countered=new Set<string>();
    if(windows&&actor.side==='enemy'&&!requestedWeaponDelivery(r))for(const {id} of targets){
      const k=live.find(a=>a.id===id)!;
      if(!countersElement(k,d.traits)||!windows.offerReaction(id,COUNTER_ELEMENT,actor.id,'damage.before',{window:'counter-element',spell:d.source.name}))continue;
      const roll=dieRollerFromRandom(random),change=counterElementChange(r.id+':counter-element:'+id,id),flat=roll(20),natural=roll(20);
      const result=counterElement(k,isEnemySaveSpell(d)&&d.nativeAbility.spell?{kind:'spell',rank:d.nativeAbility.spell.rank,dc:d.dc}:{kind:'nonspell',level:actor.level,dc:d.dc},flat,natural);
      live=combatMutate(live as Combatant[],change,g.regeneration,g);changes.push(change);
      events.push({...event('counter-element:'+id,'check.degree',{kind:'counteract',natural,total:result.total,dc:d.dc,degree:result.degree,counteracted:result.counteracted},id),actorId:id,actionId:COUNTER_ELEMENT});
      if(!result.counteracted)continue;
      if(result.degree==='criticalSuccess'){windows.finish();return {changes,events,trace:[]};}
      countered.add(id);
    }
    const branch=d.randomOutcomes?dieRollerFromRandom(random)(d.randomOutcomes.length)-1:undefined;
    const effective=branch===undefined?d:{...d,outcomes:d.randomOutcomes![branch]};
    if(branch!==undefined)events.push(event('random-outcome','check.after',{kind:'random-outcome',branch:branch+1,sides:d.randomOutcomes!.length}));
    // One roll for everyone, and one for the creatures its text singles out.
    let kindPackets:DamagePacket[]|undefined;
    const ofKind=(id:string)=>!!d.kindDamage&&!!live.find(c=>c.id===id)?.traits?.some(t=>t.toLowerCase()===d.kindDamage!.trait),packetsFor=(id:string,shared:DamagePacket[])=>ofKind(id)&&kindPackets?structuredClone(kindPackets):shared;
    const batch=composeSaveBatch(live,actor.id,targets,{
      check:(_snapshot,origin,target,recipient,roll,around):SaveBatchCheck<{degree:DegreeOfSuccess}&SaveResponseReceipt,string>=>{
        if(countered.has(target.id))return {kind:'skipped',detail:'countered'};
        if(d.immunity&&temporaryImmunityActivity(target.sourceScopedEffects??[],{sourceId:saveAbilityKey(d),scope:d.immunity.scope},target.id,origin.id,{encounterId:g.encounter.id,nowSeconds:g.nowSeconds})!==false)return {kind:'skipped',detail:'immune'};
        if(!(isOwnedSaveAbility(d))&&spellEffectImmunity(target,isEnemySaveSpell(d)?d.nativeAbility.spell!:{id:d.id,traits:d.traits},origin).length)return {kind:'skipped',detail:'immune'};
        if(d.target.kind!=='area'&&!requestedWeaponDelivery(r)){
          const visibility=getTargetVisibilityState(origin,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
          if(visibility.flatCheckDC&&!resolveFlatCheck(visibility.flatCheckDC,roll).success)return {kind:'skipped',detail:'target-flat'};
        }
        // The reviewed target plan determines whether the effect selects a
        // limited number of creatures or affects an area; a swarm is immune
        // to the former's mental effects, not the latter's. Applies to
        // authored, owned and published nonspell abilities alike.
        if(explicitEffectTraitImmunities(target,d.traits,d.target.kind==='area'?'area':'limited',origin).length)return {kind:'skipped',detail:'immune'};
        // An auditory effect works only on a creature that can hear it.
        if(d.traits.includes('auditory')&&hasCondition(target,'Deafened'))return {kind:'skipped',detail:'cannot-hear'};
        return {kind:'resolved',check:resolveNativeSaveResponses(target,responseContext(d,state,origin,target,g,r.id),(subject,natural,chosen)=>{
          const extra=[...chosen,...beforeSaves.filter(b=>b.side===subject.side&&b.except!==subject.id).map(b=>b.modifier)];
          if(isEnemySaveSpell(d))return resolveSpellSave(origin,subject,d.nativeAbility.spell,d.save,natural,d.dc,[{source:'area:cover',type:'circumstance',value:recipient.coverBonus},...auraSaveModifiers(state,subject,d.save,d.traits,g),...classFeatSpatialSaveModifiers(state,subject,d.save,d.traits,false,(a,b)=>!checkCreatureLine(a,b,g.tileMap).blocked),...extra],{effectClock});
          return resolveAbilitySave(state,d,origin,subject,natural,recipient.coverBonus,extra,g,effectClock);
        },roll,windows,fortuneEnabled,around,g.tileMap)};
      },
      rollDamage:roll=>{
        if(d.kindDamage&&targets.some(t=>ofKind(t.id)))kindPackets=d.kindDamage.damage.map(p=>({type:p.type,amount:rollFormula(p.formula,roll).total}));
        const packets=d.damage.map(p=>({type:p.type,amount:rollFormula(p.formula,roll).total}));
        const bonus=stackModifiers([...(actor.side==='enemy'?liveCompiledModifiers(actor,'damage',d.traits,effectClock):[]),...elementalResonanceModifiers(actor,state,d.traits,g.tileMap),...(consumedPower(actor,d.traits)?[{source:'Consume Power',type:'status' as const,value:consumedPower(actor,d.traits)}]:[])]).total;
        if(packets.length&&bonus)packets[0].amount=Math.max(0,packets[0].amount+bonus);
        return packets;
      },
      settle:(working,target,check,base,roll)=>{
        const run=()=>settle(applyNativeSaveResponses(working,target.id,responseContext(d,working,actor,working.find(a=>a.id===target.id)!,g,r.id),saveResponseData(check),fortuneEnabled),effective,r,target.id,check.degree,packetsFor(target.id,base),g,roll,g.defensiveWindows?windows:undefined);
        return windows?windows.record(target.id,run):run();
      }
    },dieRollerFromRandom(random));
    windows?.finish();
    for(const [index,entry] of batch.entries.entries()){
      const id=entry.recipient.id,prefix='recipient:'+index+':';
      if(entry.kind==='skipped'){events.push(event(prefix+'skipped','check.after',{reason:entry.detail},id));continue;}
      const {check,settlement,basePackets,recoveryDice}=entry;
      changes.push({id:r.id+':'+prefix+'outcome',entityId:id,type:'ability.save-outcome',source:d.source,data:{degree:check.degree,basePackets:json(packetsFor(id,basePackets)),recoveryDice,...(branch===undefined?{}:{branch}),...saveResponseData(check),...windows?.receipt(id)}});
      events.push(event(prefix+'save','check.degree',{subjectId:id,degree:check.degree,saveType:d.save},id));
      if(settlement.outcome.packets.length||settlement.outcome.persistent.length)events.push(event(prefix+'damage','damage.after',{amount:settlement.damage,hpLost:settlement.hpDamage,damageType:d.damage[0]?.type??'untyped'},settlement.damageRecipientId));
      if(settlement.affliction){
       const a=settlement.affliction;
       events.push({...event(prefix+'affliction-save','check.degree',{natural:a.natural,dc:a.dc,degree:a.degree,saveType:a.save},id),actorId:id,actionId:a.sourceItemId});
       for(const [i,hit] of a.hits.entries())events.push({...event(prefix+'affliction-damage:'+i,'damage.after',{damageType:'poison',...hit},id),actionId:a.sourceItemId});
      }
      if('boneArmor' in settlement)for(const hit of settlement.boneArmor?.hits??[]){
        const reactionEvent=(phase:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({...event(prefix+'bone-armor:'+phase+':'+hit.targetId,phase,data,hit.targetId),actorId:id,actionId:'creature:bone-armor'});
        events.push(reactionEvent('check.degree',{degree:hit.degree,saveType:'reflex'}),reactionEvent('damage.after',{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'}));
      }
      for(const [i,c] of settlement.outcome.conditions.entries())events.push(event(prefix+'condition:'+i,'condition.apply',{condition:c.name,...(c.value===undefined?{}:{value:c.value})},id));
    }
    return {changes,events,trace:[]};
 };
 const start=createSaveAbilityStart(d,r,g,(state,change)=>ports.mutate(state,change),state=>{
  const actor=state.find(a=>a.id===r.actorId);
  const targets=actor&&planReviewedSaveAbilityTargets(state,actor,d,r,g);
  return targets?planHostileSaveActionExpiry(state,r.id,r.actorId,targets.map(t=>t.id),d.source):[];
 });
 const effectPhase=(state:readonly Combatant[],random:RandomSource)=>damagePhase(phaseKind,random,(rng,decisions)=>run(state,rng,decisions),[],[],false);
 const resumeEffect=(state:readonly Combatant[],value:Json,decision:ReactionDecision,random:RandomSource,history:Readonly<import('../core/contracts').ResolutionOutput>)=>resumeDamagePhase(phaseKind,random,value,decision,history,(rng,decisions)=>run(state,rng,decisions),false);
 const deliveryFor=(state:readonly Combatant[])=>{
  if(!requestedWeaponDelivery(r))return;
  const actor=state.find(a=>a.id===r.actorId),delivery=actor&&bindWeaponDeliveredSave(actor,d,r,g);
  if(!delivery||delivery.actions!==rootCost)throw Error('Weapon delivery source changed');
  return createPaidWeaponEffect(g,delivery,(s,c)=>ports.mutate(s,c),effectPhase,resumeEffect);
 };
 const ports:ResolverPorts<Combatant[]>={
  context:(_state,def,request)=>({actorId:request.actorId,targetIds:request.targetIds,source:def.source,actionId:def.id,traits:def.traits,options:[],facts:{}}),
  validate:state=>issues(state),effectSupport:state=>issues(state),
  pay:(_state,prepared)=>{
    if(prepared.costs.length!==1||prepared.costs[0].amount!==rootCost)throw Error('Unsupported action cost');
    return [{id:r.id+':debit',entityId:r.actorId,type:'ability.debit',source:d.source,data:{amount:rootCost}}];
  },
  mutate:(state,change)=>{
    if(change.type==='ability.debit'){
      const debit=planCombatActionDebit(state,r.actorId,rootCost,0,requestedWeaponDelivery(r)?'ordinary':isEnemySaveSpell(d)?'cast-a-spell':'ordinary');
      if(!debit)throw Error('Ability debit unavailable');
      const debited=applyCombatActionDebit(state,debit),paid=isEnemySaveSpell(d)||isMagic(d.traits)?[...markMagic(debited,r.actorId,isEnemySaveSpell(d)?d.nativeAbility.spell.publishedSpellSourceId:undefined)]:debited;
      // A creature's spell is its most recent action too, for what follows a cast.
      return isEnemySaveSpell(d)&&!requestedWeaponDelivery(r)?paid.map(c=>c.id===r.actorId?empowerAfterHolyCast({...c,mostRecentAction:{kind:'spell-cast' as const,spellRank:d.nativeAbility.spell.rank,casterIndex:-1,cantrip:!!d.nativeAbility.spell.isCantrip,grantedSelfBloodMagic:false}},d.nativeAbility.spell):c):paid;
    }
    if(change.type==='ability.overflow-use'){
      if(!isOwnedSaveAbility(d)||!d.traits.includes('overflow')||change.entityId!==r.actorId||change.source.id!==d.id||!equalJson(json(change.data),json({key:OVERFLOW_USE})))throw Error('Unbound overflow use');
      const actor=state.find(c=>c.id===r.actorId);if(!actor||roundUseIssue(actor,OVERFLOW_USE,clockFor(g)))throw Error('Overflow already used');
      return state.map(c=>c.id===actor.id?spendRoundUse(c,OVERFLOW_USE,clockFor(g)):c);
    }
    if(change.type==='ability.impulse-terrain'||change.type===LINGERING_AREA_CHANGE){
      const grant=change.type===LINGERING_AREA_CHANGE?lingeringTerrainGrant(state,d,r,g):impulseTerrainGrant(state,d,r,g);
      if(!grant||change.entityId!==r.actorId||change.source.id!==d.id||!equalJson(json(change.data),json({terrainGrant:grant})))throw Error('Unbound lingering terrain');
      // Using an impulse again ends the one that is still there.
      return grantCombatTerrain(d.id===AERIAL_BOOMERANG?withoutBoomerang(state,r.actorId):state,g.encounter,grant);
    }
    if(change.type==='ability.impulse-finish'){
      if(!isOwnedSaveAbility(d)||!d.traits.includes('impulse')||change.entityId!==r.actorId||change.source.id!==d.id||!equalJson(json(change.data),json({overflow:d.traits.includes('overflow'),junction:d.impulseJunction??null,metalType:d.metalJunctionType??null})))throw Error('Unbound impulse completion');
      const a=state.find(c=>c.id===r.actorId);if(!a)throw Error('Missing impulse owner');
      let next=releaseConsumedPower(a,d.traits);
      if(d.impulseJunction&&a.kineticAuraActive&&!a.defeated){
       const clock=clockFor(g);
       if(availableBlastJunction(a,d.impulseJunction,d.damage[0]?.type??'',2,clock,d.metalJunctionType)!==d.impulseJunction)throw Error('Impulse junction no longer available');
       next=settleBlastJunction(next,d.impulseJunction,clock,d.metalJunctionType);
      }
      if(d.traits.includes('air')&&d.actions>1)next=offerMovementJunction(next,'air',next.id,clockFor(g));
      if(d.traits.includes('overflow'))next=reconcileExtractElement({...next,kineticAuraActive:false});
      return state.map(c=>c.id===a.id?next:c);
    }
    if(change.type==='ability.consume-dose'){
      if(!isOwnedSaveAbility(d)||!d.consumeDose||change.entityId!==r.actorId||change.source.id!==d.source.id||!equalJson(json(change.data),json(d.consumeDose)))throw Error('Unbound dose consumption');
      const actor=state.find(a=>a.id===r.actorId),p=d.consumeDose;
      const matches=actor?.conditions.filter(c=>c.sourceId===p.sourceId&&c.applicationId===p.applicationId&&c.expiresAtSeconds===p.expiresAtSeconds)??[];
      if(!actor||matches.length!==1)throw Error('Missing exact consumed dose');
      return state.map(a=>a.id===actor.id?{...a,conditions:a.conditions.filter(c=>c!==matches[0])}:a);
    }
    if(change.type==='ability.consume-item'){
      const actor=state.find(a=>a.id===r.actorId),spent=isOwnedSaveAbility(d)?d.consumeItem:undefined,item=actor?.consumables?.find(i=>i.id===spent?.itemId&&i.equipmentSourceId===spent.sourceId);
      if(!spent||!actor||!item||change.entityId!==r.actorId||change.source.id!==d.source.id||!equalJson(json(change.data),json(spent))||!heldConsumableLink(actor,item))throw Error('Unbound item use');
      return state.map(a=>a.id===actor.id?spendItemUse(releaseHeldConsumable(actor,item),item.id):a);
    }
    if(change.type==='ability.spend-use'){
      const actor=state.find(a=>a.id===r.actorId),use=isOwnedSaveAbility(d)?d.spendUse:undefined,next=actor&&use&&spendWornSaveUse(actor,use.useId,use.itemId,g.nowSeconds);
      if(!next||change.entityId!==r.actorId||change.source.id!==d.source.id||!equalJson(json(change.data),json(use)))throw Error('Unbound item use');
      return state.map(a=>a.id===actor.id?next:a);
    }
    if(change.type==='ability.spend-feat'){
      const actor=state.find(a=>a.id===r.actorId),use=isOwnedSaveAbility(d)?d.spendFeat:undefined;
      if(!use||!actor||change.entityId!==r.actorId||change.source.id!==d.source.id||!equalJson(json(change.data),json(use)))throw Error('Unbound feat use');
      return state.map(a=>a.id===actor.id?spendTimedAction(actor,use.key,clockFor(g),use.seconds):a);
    }
    if(change.type==='ability.authored-use'){
      if(isOwnedSaveAbility(d)||d.authoredIndex===undefined)throw Error('Unbound authored ability use');
      const actor=state.find(a=>a.id===r.actorId)!;
      const delay=change.data.delay;
      const policy=d.nativeAbility.frequency??'unlimited';
      // The start phase records a recharge once. Replay validates and uses
      // that same result, never a fresh random draw.
      const replayDelay=rollAbilityRecharge(policy,()=>{if(typeof delay!=='number')throw Error('Missing authored recharge delay');return delay;});
      if(replayDelay!==delay)throw Error('Invalid authored recharge receipt');
      const spent=spendEnemyAbility(actor,d.nativeAbility,d.authoredIndex,g.encounter.id,g.round,r.targetIds[0],()=>{if(typeof delay!=='number')throw Error('Missing authored recharge delay');return delay;});
      return state.map(a=>a.id===actor.id?spent:a);
    }
    if(change.type==='ability.frequency'){
      const actor=state.find(a=>a.id===r.actorId)!;
      const ledger=spendAbilityResource(actor.abilityResources,actor.id,saveAbilityKey(d),d.frequency,clockFor(g),change.data.delay as number|undefined);
      return state.map(a=>a.id===actor.id?{...a,abilityResources:ledger}:a);
    }
    // Reactive Strike changes from the casting window use the shared combat mutation.
    if(change.type===COUNTERSPELL_CHANGE){
      const o=change.data.outcome as unknown as CounterspellOutcome;
      if(!isEnemySaveSpell(d)||change.id!==r.id+':counterspell'||!o||o.reactorId!==change.entityId||typeof o.natural!=='number')throw Error('Invalid counterspell receipt');
      const replay=settleCounterspell(state,{reactorId:o.reactorId,optionKey:o.optionKey,rank:o.rank},d.nativeAbility.spell!,d.dc,()=>o.natural);
      if(!equalJson(counterspellJson(replay.outcome),change.data.outcome!))throw Error('Counterspell evidence mismatch');
      return replay.state;
    }
    if(!change.type.startsWith('ability.'))return combatMutate(state,change,g.regeneration,g);
    if(change.type!=='ability.save-outcome')throw Error('Unknown ability state change');
    const branch=change.data.branch;
    if(d.randomOutcomes?typeof branch!=='number'||!Number.isInteger(branch)||branch<0||branch>=d.randomOutcomes.length:branch!==undefined)throw Error('Invalid random save outcome receipt');
    const effective=typeof branch==='number'?{...d,outcomes:d.randomOutcomes![branch]}:d;
    const settled=replaySaveBatchRecipient(state,r,change,responseContext(d,state,state.find(a=>a.id===r.actorId)!,state.find(a=>a.id===change.entityId)!,g,r.id),g.outcomeWindows===true,g.nowSeconds,(paid,roll,windows)=>
      settle(paid,effective,r,change.entityId,change.data.degree as DegreeOfSuccess,change.data.basePackets as unknown as DamagePacket[],g,roll,windows)).state;
    const after=settleImpulseAftermath(state,settled,d,r.actorId,change.entityId,change.data.degree as DegreeOfSuccess,g);
    // The water junction can move a creature that the impulse affected.
    return isOwnedSaveAbility(d)&&d.traits.includes('impulse')&&d.traits.includes('water')&&d.actions>1&&change.data.degree!=='criticalSuccess'?after.map(c=>c.id===r.actorId?offerMovementJunction(c,'water',change.entityId,clockFor(g)):c):after;
  },
  finalize:(_initial,state,_request,_action,status)=>{
    if(status!=='completed')return [];
    const initialActor=_initial.find(a=>a.id===r.actorId);
    const recipients=initialActor&&planReviewedSaveAbilityTargets(_initial,initialActor,d,r,g);
    const expiry=[...planHostileSaveActionExpiry(state,r.id,r.actorId,recipients?recipients.map(t=>t.id):r.targetIds,d.source,true)];
    const lingering=lingeringTerrainGrant(state,d,r,g);
    if(lingering)expiry.push({id:r.id+':'+LINGERING_AREA,entityId:r.actorId,type:LINGERING_AREA_CHANGE,source:d.source,data:{terrainGrant:json(lingering)}});
    if(!isOwnedSaveAbility(d))return expiry;
    if(d.consumeItem)return [...expiry,{id:r.id+':consume-item',entityId:r.actorId,type:'ability.consume-item',source:d.source,data:{...d.consumeItem}}];
    if(d.spendUse)return [...expiry,{id:r.id+':spend-use',entityId:r.actorId,type:'ability.spend-use',source:d.source,data:{...d.spendUse}}];
    if(d.spendFeat)return [...expiry,{id:r.id+':spend-feat',entityId:r.actorId,type:'ability.spend-feat',source:d.source,data:{...d.spendFeat}}];
    if(d.traits.includes('impulse')&&(d.impulseJunction||d.traits.includes('overflow')||d.id==='kineticist:winters-clutch'||d.traits.includes('air'))){
      const grant=impulseTerrainGrant(state,d,r,g),changes:StateChange[]=[...expiry];
      if(grant)changes.push({id:r.id+':impulse-terrain',entityId:r.actorId,type:'ability.impulse-terrain',source:d.source,data:{terrainGrant:json(grant)}});
      changes.push({id:r.id+':impulse-finish',entityId:r.actorId,type:'ability.impulse-finish',source:d.source,data:{overflow:d.traits.includes('overflow'),junction:d.impulseJunction??null,metalType:d.metalJunctionType??null}});
      return changes;
    }
    if(!d.consumeDose)return expiry;
    return [...expiry,{id:r.id+':consume-dose',entityId:r.actorId,type:'ability.consume-dose',source:d.source,data:{...d.consumeDose}}];
  },
  onStart:(state,prepared,_event,random)=>start.onStart(state,prepared,random),
  ...(start.resumeStart?{resumeStart:start.resumeStart}:{}),
  resolve:(state,_prepared,random)=>{if(requestedWeaponDelivery(r))throw Error('Weapon-delivered effect requires phased execution');return run(state,random);},
  resolvePhased:(state,prepared,random)=>{
   const delivery=deliveryFor(state);
   return delivery?delivery.begin(state,prepared,random):effectPhase(state,random);
  },
  resumeResolution:(state,prepared,value,decision,random,history)=>{
   const delivery=deliveryFor(state);
   const prior=history??{changes:[],events:[],trace:[]};
   return delivery?delivery.resume(state,prepared,value,decision,random,prior):resumeEffect(state,value,decision,random,prior);
  }

 };
 return new ActionResolver(registry,ports,COMBAT_RULESET_VERSION);
}
export function previewReviewedSaveAbility(snapshot:RuleSnapshot<Combatant[]>,d:SaveAbility,r:ActionRequest,g:SaveAbilityGeometry,binder?:PlayerAbilityBinder){
 const issue=reviewedSaveAbilityIssue(d);
 if(issue)return {allowed:false,issues:[{code:'invalid-ability',ruleId:d?.id??'unknown',message:issue}],trace:[]};
 return createReviewedSaveAbilityResolver(d,r,g,snapshot,binder).availability(snapshot,r);
}
export function executeReviewedSaveAbility(snapshot:RuleSnapshot<Combatant[]>,d:SaveAbility,r:ActionRequest,revision:number,g:SaveAbilityGeometry,random:RandomSource,binder?:PlayerAbilityBinder){
 const issue=reviewedSaveAbilityIssue(d);
 if(issue)return {status:'rejected' as const,snapshot,issues:[{code:'invalid-ability',ruleId:d?.id??'unknown',message:issue}],trace:[]};
 return createReviewedSaveAbilityResolver(d,r,g,snapshot,binder).execute(snapshot,r,revision,random);
}

export function resumeReviewedSaveAbility(snapshot:RuleSnapshot<Combatant[]>,d:SaveAbility,r:ActionRequest,decision:ReactionDecision,g:SaveAbilityGeometry,random:RandomSource,binder?:PlayerAbilityBinder){
 return createReviewedSaveAbilityResolver(d,r,g,snapshot,binder).resume(snapshot,decision,snapshot.revision,random);
}
