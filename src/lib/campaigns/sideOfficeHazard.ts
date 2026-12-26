import {equipmentUsable} from '../rules/resolution/equipmentDurability';
import {hazardEffectClock,projectHazardDefenses} from './hazardEffectProjection';
import type {CharacterSheet,Combatant,ExplorationScene} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import type {HazardActorProjector} from './hazardInteraction';
import type {HazardArea} from '../rules/exploration/hazardSaveEffects';
import {campaignHazardArea,prepareHazardDisable} from './hazardSearch';
import {getEffectiveAC} from '../combatEngine';
import {characterAncestryResistances} from '../ancestryHeritageRules';
import {ancestrySourceFacts} from '../characterSourceFacts';
import {versatileActorTraits,versatileHeritage,versatileHeritageAllowed} from '../../data/characterBuilder/versatileHeritages';
import {availableEncounterWeapons,availableEncounterShield} from '../combatCarriedItems';
import {ensureCharacterInventory,initialHeldEquipmentFromSheet} from '../inventorySynthesis';
import {ownedToolkit} from '../equipmentToolkits';
import {hazardCounteractOptions} from './hazardCounteract';
import {projectWornSaveState,expectedWornSaveAcquisitions,projectWornSkillState} from '../rules/imports/wornItemModifiers';
import {resolveVersatileChoices} from '../versatileHeritageChoices';
import {nativeDiehardAcquisition} from '../rules/integration/dyingState';
import {projectHeritageDiehard} from '../rules/integration/ancestryAuthority';
import {verifiedWornArmorClassBasis,wornArmorCategories} from '../inventoryArmor';
import {nativeArmorCheckProfile} from '../armorCheckRules';
import {canParticipate} from './challengeChecks';
import {conditionRestrictions} from '../rules/effects/conditions';
import {projectCombatConditions} from '../rules/integration/combatConditionProjection';
import {timedConsumableWaterBreathing} from '../rules/integration/timedConsumableEffects';

/** The optional side office is a separate authored exploration location,
 * reached by a single selected agent. The socket can be reached from the
 * safe side; entering the threshold applies pressure to the trapped tile.
 * No arbitrary overworld-map coordinate or implicit party-wide movement. */
export const sideOfficeSceneId='node-s2-townhouse-entry';
const placementId='hazard-s2-vaelen-spear';
export const supplyTunnelSceneId='node-s8-corin-cliff-run';
const runePlacementId='hazard-s8-citadel-fireball-rune';
export const latchSceneId='node-s3-heist-staging';
const latchPlacementId='hazard-s3-wharf-latch';
export function supportedSoloHazardScene(id:string){return id===sideOfficeSceneId||id===supplyTunnelSceneId||id===latchSceneId;}
export const soloHazardPlacement=(id:string)=>id===sideOfficeSceneId?placementId:id===supplyTunnelSceneId?runePlacementId:id===latchSceneId?latchPlacementId:undefined;
const basicConditions=new Set(['Wounded','Doomed','Drained','Fatigued','Frightened','Clumsy','Enfeebled','Sickened','Stupefied','Off-Guard','Encumbered']);
/** Only the pit owns the breathing clock for this explicitly reviewed dose.
 * Other timed effects still require their own hazard lifecycle admission. */
export function isPitWaterBreathingGrant(condition:Combatant['conditions'][number]):boolean{
 return condition.expiresAtSeconds!==undefined&&timedConsumableWaterBreathing([condition]);
}
/** Bounded ordinary projection. The player must explicitly decline optional
 * defensive responses for this single approach. Unsupported shared pools,
 * life-cycle effects are not approximated. Native acquisition IDs preserve Diehard. */
export function ordinaryHazardActor(progress:SavedSessionProgress,pc:CharacterSheet,nowSeconds?:number,scope:'defense'|'routine'='defense'){
 if(!progress.restClock)return;
 const conditions=progress.partyConditions?.[pc.id]??[],hp=progress.partyHp[pc.id];
 if(!Number.isSafeInteger(hp)||hp<=0||hp>pc.maxHp||pc.tempHp>0||progress.partyTemporaryHp?.[pc.id]||
    pc.companions?.some(c=>c.kind==='eidolon')||
    pc.explorationActivity==='Repeat a Spell'||
    conditions.some(c=>!(progress.currentNodeId==='node-s6-reef-cave-entry'&&isPitWaterBreathingGrant(c))&&(!basicConditions.has(c.name)||c.durationRounds!==undefined||c.expiresAtSeconds!==undefined)))return;
 if(!canParticipate({...pc,currentHp:hp,persistentConditions:conditions})||
    conditionRestrictions(projectCombatConditions({conditions}),{id:'stride',traits:['move']}).length)return;
 const projection=projectHazardActor(progress,pc,hp,conditions);
 const compiledEffects=projectHazardDefenses(pc,nowSeconds,scope);
 return compiledEffects?{...projection,actor:{...projection.actor,compiledEffects}}:projection;
}
/** The character as a sprung trap finds them, whatever state they are in. */
export function trapVictim(progress:SavedSessionProgress,pc:CharacterSheet,nowSeconds:number|undefined){
 const hp=Math.min(pc.maxHp,progress.partyHp[pc.id]??pc.currentHp),conditions=progress.partyConditions?.[pc.id]??[];
 if(!Number.isSafeInteger(hp)||hp<=0||conditions.some(c=>c.name==='Dead'))return;
 const {actor}=projectHazardActor(progress,pc,hp,conditions),compiledEffects=projectHazardDefenses(pc,nowSeconds);
 return compiledEffects?{...actor,compiledEffects}:actor;
}
/** Ongoing suffocation needs the real statistic even after the scout becomes
 * unconscious or reaches zero HP. This is a save projection only; it never
 * grants entry, movement, an action budget, or a new hazard response. */
export function ongoingPitSaveActor(progress:SavedSessionProgress,pc:CharacterSheet){
 const pit=progress.pitEncounter,conditions=progress.partyConditions?.[pc.id]??[],hp=progress.partyHp[pc.id];
 if(!progress.restClock||progress.currentNodeId!=='node-s6-reef-cave-entry'||!pit||pit.resolved||pit.scoutId!==pc.id||
    !pit.state.occupants.includes(pc.id)||!Number.isSafeInteger(hp)||hp<0||hp>pc.maxHp||conditions.some(c=>c.name==='Dead')||
    pc.tempHp>0||progress.partyTemporaryHp?.[pc.id]||pc.companions?.some(c=>c.kind==='eidolon'))return;
 return {...projectHazardActor(progress,pc,hp,conditions).actor,compiledEffects:projectHazardDefenses(pc,hazardEffectClock(pc,progress.restClock)),actionsRemaining:0,reactionAvailable:false};
}
function projectHazardActor(progress:SavedSessionProgress,pc:CharacterSheet,hp:number,conditions:Combatant['conditions']){
 const weapons=availableEncounterWeapons(pc),held=initialHeldEquipmentFromSheet(pc,weapons);
 const armor=wornArmorCategories(pc);
 const shield=availableEncounterShield(pc)&&pc.shield?{...pc.shield,currentHp:progress.partyShieldHp?.[pc.id]??pc.shield.currentHp,temporaryPatch:(progress.partyShieldPatches?.[pc.id]??pc.shield.temporaryPatch)?true as const:undefined}:undefined;
 const actor:Combatant={
  id:'comb-pc-'+pc.id,sourceCharacterId:pc.id,name:pc.name,side:'pc',level:pc.level,vision:pc.vision,x:0,y:0,zFt:0,
  maxHp:pc.maxHp,currentHp:hp,tempHp:0,ac:pc.ac,speedFt:pc.speedFt,perception:pc.perception,initiative:0,
  saves:{...pc.saves},wornSaveState:projectWornSaveState(pc),wornSaveAcquisition:expectedWornSaveAcquisitions([pc]).get('comb-pc-'+pc.id),wornSkillState:projectWornSkillState(pc),
  versatileChoices:resolveVersatileChoices(pc.heritage,pc.feats,pc.versatileChoices).choices,
  skills:Object.fromEntries(Object.entries(pc.skills).map(([k,v])=>[k,v.modifier])),
  skillRanks:Object.fromEntries(Object.entries(pc.skills).map(([k,v])=>[k,v.profRank])),
  weapons,...held,shield,conditions:structuredClone(conditions),defeated:false,
  hasReactiveStrike:pc.hasReactiveStrike,hasShieldBlock:pc.hasShieldBlock,hasNimbleDodge:pc.hasNimbleDodge,hasChampionsReaction:pc.hasChampionsReaction,
  hasBattleMedicine:pc.hasBattleMedicine,hasGangUp:pc.hasGangUp,hasCatFall:pc.hasCatFall,hasBravery:pc.hasBravery,
  battleMedicineUsedOn:[],sneakAttackDice:pc.sneakAttackDice,actionsRemaining:3,reactionAvailable:false,attacksThisTurn:0,
  heroPoints:progress.partyHeroPoints?.[pc.id]??0,tokenColor:pc.portraitColor,subtitle:pc.className,
  className:pc.className,playerAncestry:pc.ancestry,playerHeritage:pc.heritage,playerAttributes:pc.attributes,
  playerSpecials:pc.specials,playerSubclass:pc.subclass,feats:pc.feats,heavyArmor:armor.includes('heavy'),wearingArmor:armor.some(a=>a!=='unarmored'),armorClassBasis:verifiedWornArmorClassBasis(pc),armorCheck:nativeArmorCheckProfile(pc),
  traits:versatileActorTraits(pc.ancestry,pc.heritage,pc.ancestryTraits??ancestrySourceFacts(pc.ancestry)?.traits??[]),
  voidHealing:versatileHeritage(pc.heritage)?.voidHealing===true&&versatileHeritageAllowed(pc.ancestry,pc.heritage),
  heritageDiehard:projectHeritageDiehard(pc),diehardAcquisition:nativeDiehardAcquisition(pc),
  resistances:characterAncestryResistances(pc),daily:progress.partyDaily?.[pc.id]??pc.daily,conMod:pc.attributes.con,
 };
 return {actor,held,shield,conditions};
}
export const sideOfficeProjection=(choose?:(damage:number,hardness:number)=>boolean,chooseReaction?:HazardArea['chooseReaction']):HazardActorProjector=>(progress,hazard,pc)=>{
 if(hazard.placementId!==soloHazardPlacement(progress.currentNodeId))return;
 const nowSeconds=hazardEffectClock(pc,progress.restClock);
 const projection=ordinaryHazardActor(progress,pc,nowSeconds);
 if(!projection)return;
 const {actor,held,shield,conditions}=projection;
 // No cover at the authored pressure tile/socket; use the native trap AC
 // calculation including condition and owned trap-specific modifiers.
 const raised=pc.explorationActivity==='Defend'&&held.shieldHeld&&!!shield&&equipmentUsable(shield);
 const defenseActor:Combatant=raised?{...actor,conditions:[...conditions,{name:'Shield Raised'}]}:actor;
 const defense=getEffectiveAC(defenseActor,null,[defenseActor],new Map(),{ranged:true,trapAttack:true,effectClock:{nowSeconds}});
 const effectiveAc=defense.ac;
 if(!Number.isSafeInteger(effectiveAc)||effectiveAc<=0)return;
 const basicSave=!('strike' in hazard);
 // A living scout enters alone, with the remaining party and independent
 // companions waiting outside the authored 40-foot safe boundary. The
 // sensor is 20 feet in radius and the burst is centered on the scout.
 // The isolated approach leaves independent companions outside the area.
 // ordinaryHazardActor already excludes eidolon shared vitality.
 if(basicSave&&hazard.triggerKind!=='touch-latch'&&(actor.traits?.some(t=>['undead','construct'].includes(t.toLowerCase()))||actor.voidHealing))return;
 const blockReady=!basicSave&&raised&&!!choose&&progress.partyShieldHp?.[pc.id]===shield?.currentHp;
 return {nowSeconds,actor:blockReady?{...actor,reactionAvailable:true}:actor,authority:{targetId:actor.id,turnOwnerId:actor.id,nowSeconds,effectiveAc,circumstanceBonus:defense.circumstanceBonus,ordinarySettlementAuthorized:true,
  ...(blockReady?{shieldBlock:{raised:true,choose}}:{})},...(basicSave?{basicArea:{recipients:[{actorId:actor.id,coverBonus:0 as const}],triggeringActorId:actor.id,nowSeconds,allRecipientsAndResponsesAuthorized:true as const,...(chooseReaction?{chooseReaction}:{})}}:{})};
};
export const ordinarySideOfficeProjection=sideOfficeProjection();
export function sideOfficeChoices(scene:ExplorationScene,progress:SavedSessionProgress,party:readonly CharacterSheet[]){
 const area=campaignHazardArea(scene);
 if(!area||area.placementId!==soloHazardPlacement(scene.id)||Object.values(progress.squeezeProgress??{}).some(s=>s.stuck))return [];
 const phase=progress.simpleHazardStates?.[area.placementId]?.phase??'hidden';
 if(!['hidden','discovered'].includes(phase))return [];
 return party.flatMap(pc=>{
  const native=ordinarySideOfficeProjection(progress,area.hazard,pc);
  if(!native)return [];
  const live={...pc,currentHp:progress.partyHp[pc.id],persistentConditions:progress.partyConditions?.[pc.id]??[]};
  const held=initialHeldEquipmentFromSheet(pc,availableEncounterWeapons(pc));
  const owned=ownedToolkit([pc],'thievery');
  const toolkit=!!owned&&ensureCharacterInventory(pc).some(item=>item.id===owned.itemId&&item.quantity>=1&&!item.containerId&&
    (item.carryState==='worn'&&held.freeHands>=1||item.carryState==='held'&&(held.heldItemHands?.[item.id]??0)>=2));
  const disable=toolkit&&!!prepareHazardDisable(scene,{states:progress.simpleHazardStates??{},flags:progress.sessionFlags},live,progress.partyConditions??{},{accessAndToolkitReady:true,triggerSettlementReady:true});
  return [{id:pc.id,name:pc.name,disable,counteracts:hazardCounteractOptions(scene,progress,pc)}];
 });
}
