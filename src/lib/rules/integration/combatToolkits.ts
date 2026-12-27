import {runningSpellRank} from '../imports/liveEffectRules';
import {WORKSHOP} from './sustainedGifts';
import {equipmentUnitPrice,lookupEquipment} from '../../equipmentCompendium';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import type {CharacterSheet,Combatant,InventoryItemEntry,SkillKey} from '../../../types/pf2e';
import {toolkitItemIdentity,type ToolkitKind} from '../../equipmentToolkits';
import {availableHands,everstandGrip} from '../../playerEquipmentRules';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {resolveCombatSkillCheck} from '../combat/statistics';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';
import {wornSkillModifiers} from '../imports/wornItemModifiers';

/** Immutable source facts attached to the existing carried-item authority. */
export interface CombatToolkitFacts {
 kind:Exclude<ToolkitKind,'craft'>|'alchemy'|'crystals';
 sourceId:string;
 bonus:number;
 worn:boolean;
 nativeBaseVerified:boolean;
}
const skills:Record<CombatToolkitFacts['kind'],SkillKey>={healing:'medicine',repair:'crafting',thievery:'thievery',alchemy:'crafting',crystals:'occultism'};
const attributes={healing:'wis',repair:'int',thievery:'dex'} as const;
export function projectCombatToolkit(pc:CharacterSheet,item:InventoryItemEntry):CombatToolkitFacts|undefined{
 if(item.quantity!==1||item.containerId||item.carryState==='dropped')return;
 const source=item.equipmentSourceId&&lookupEquipment(item.equipmentSourceId);
 if(source&&source.type==='equipment'&&source.n==="Alchemist's Toolkit"&&item.name===source.n)return {kind:'alchemy',sourceId:source.id,bonus:0,worn:item.carryState==='worn',nativeBaseVerified:false};
 for(const kind of ['healing','repair','thievery'] as const){
  const identity=toolkitItemIdentity(item,kind);if(!identity)continue;
  const stat=pc.skills?.[skills[kind]],attribute=pc.attributes?.[attributes[kind]];
  const nativeBaseVerified=(pc.source==='builder'||pc.source==='iconic')&&!!stat&&stat.modifier===attribute+(stat.profRank?pc.level+stat.profRank:0);
  return {kind,...identity,worn:item.carryState==='worn',nativeBaseVerified};
 }
}
/** Crystal Healing (skill 1): two or more gems worth 5 gp stand in for a healer's
 * toolkit when Occultism treats a poison or disease. Richer sets help more. */
export const CRYSTAL_HEALING='feats:6O8MoMheHs5hNHX1';
const crystalTiers=[{gp:15000,rank:8,bonus:3},{gp:700,rank:6,bonus:2},{gp:50,rank:4,bonus:1},{gp:5,rank:2,bonus:0}] as const;
export function projectCrystals(pc:CharacterSheet,inventory:readonly InventoryItemEntry[]):CombatToolkitFacts|undefined{
 if(!ownsLowLevelSource(pc,CRYSTAL_HEALING,1,'Skill'))return;
 const gems=inventory.flatMap(i=>{
  const source=i.carryState!=='dropped'&&i.equipmentSourceId?lookupEquipment(i.equipmentSourceId):undefined;
  return source?.type==='treasure'&&source.category==='gem'?[{count:i.quantity,gp:i.quantity*(equipmentUnitPrice(source)??0)}]:[];
 });
 const stat=pc.skills?.occultism,worth=gems.reduce((n,g)=>n+g.gp,0),tier=gems.reduce((n,g)=>n+g.count,0)>=2?crystalTiers.find(t=>worth>=t.gp&&(stat?.profRank??0)>=t.rank):undefined;
 return tier&&stat?{kind:'crystals',sourceId:CRYSTAL_HEALING,bonus:tier.bonus,worn:true,
  nativeBaseVerified:(pc.source==='builder'||pc.source==='iconic')&&stat.modifier===(pc.attributes?.int??0)+pc.level+stat.profRank}:undefined;
}
export function readyCrystals(actor:Combatant){
 return actor.side==='pc'&&availableHands(actor)>0?actor.carriedItems?.find(i=>i.toolkit?.kind==='crystals'):undefined;
}
/** Worn tools can be drawn and replaced within their activity. A held kit
 * uses the hand already allocated to it; no implicit draw or borrowing. */
const shieldedRecovery={source:'feats:xhqteilfGucKMGkU',name:'Shielded Recovery',className:'commander',level:4};
export function shieldedRecoveryActive(actor:Combatant):boolean{
 return actor.shieldHeld===true&&!!actor.shield&&ownsReviewedClassFeat(actor,shieldedRecovery,true);
}
/** The shield hand is available only to Medicine activities. Do not change
 * actual hand occupancy, treat a two-handed shield grip as one hand, or
 * imply an ordinary shield release or a free hand for any other action. */
export function medicineToolkitHandAvailable(actor:Combatant):boolean{
 return availableHands(actor)>0||(
  !!actor.heldWeaponHands&&shieldedRecoveryActive(actor)&&!everstandGrip(actor)&&
  availableHands({...actor,shieldHeld:false})>0);
}
export function readyHealingToolkitItem(actor:Combatant){
 if(actor.side==='pc'&&!actor.heldWeaponHands)return;
 if(actor.side!=='pc'&&actor.side!=='enemy')return;
 return actor.carriedItems?.filter(i=>i.toolkit?.kind==='healing'&&
  (i.toolkit.worn?medicineToolkitHandAvailable(actor):actor.heldItemHands?.[i.id]===i.hands&&(!i.initialContainerId||actor.unpackedItemIds?.includes(i.id))))
  .sort((a,b)=>b.toolkit!.bonus-a.toolkit!.bonus)[0];
}
export function battleMedicineToolkit(actor:Combatant):CombatToolkitFacts|undefined{return readyHealingToolkitItem(actor)?.toolkit;}
/** Repair needs both hands, including any hand already holding the kit. */
export function combatRepairToolkit(actor:Combatant):CombatToolkitFacts|undefined{
 if(actor.side!=='pc'||!actor.heldWeaponHands)return;
 const free=availableHands(actor),kits=actor.carriedItems?.filter(i=>i.toolkit?.kind==='repair'&&
 (i.toolkit.worn?free===2:actor.heldItemHands?.[i.id]===i.hands&&free+i.hands===2&&(!i.initialContainerId||actor.unpackedItemIds?.includes(i.id))))
 .map(i=>i.toolkit!).sort((a,b)=>b.bonus-a.bonus)??[];
 // Traveling Workshop puts simple tools in its caster's empty hands.
 return kits[0]??(free===2&&runningSpellRank(actor,WORKSHOP)!==undefined?{kind:'repair',sourceId:WORKSHOP,bonus:0,worn:true,nativeBaseVerified:false}:undefined);
}
export function combatToolkitCheck(actor:Combatant,skill:SkillKey,kit:CombatToolkitFacts,extra:readonly NumericModifier[]=[],action?:string,effectClock?:CompiledEffectClockContext):number{
 const resolve=(candidates:readonly NumericModifier[])=>resolveCombatSkillCheck(actor,skill,candidates,action?'rolled-skill':undefined,action,undefined,effectClock);
 if(skills[kit.kind]!==skill||!kit.bonus)return resolve(extra).total;
 const modifier:NumericModifier={source:kit.sourceId,type:'item',value:kit.bonus};
 if(wornSkillModifiers(actor,skill))return resolve([...extra,modifier]).total;
 // No opaque imported-statistic addition. The verified native base may
 // accept the toolkit, but it must still compete with active item effects.
 const ordinary=resolve(extra);
 return kit.nativeBaseVerified?ordinary.base+stackModifiers([...ordinary.trace.map(t=>t.modifier),modifier]).total:ordinary.total;
}

export function readyAlchemistToolkit(actor:Combatant):boolean{
 return actor.side==='pc'&&availableHands(actor)>0&&(runningSpellRank(actor,WORKSHOP)!==undefined||!!actor.carriedItems?.some(i=>i.toolkit?.kind==='alchemy'&&(i.toolkit.worn||actor.heldItemHands?.[i.id]===i.hands&&!i.initialContainerId)));
}
