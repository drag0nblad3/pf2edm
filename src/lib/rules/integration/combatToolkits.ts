import {lookupEquipment} from '../../equipmentCompendium';
import type {CharacterSheet,Combatant,InventoryItemEntry,SkillKey} from '../../../types/pf2e';
import {toolkitItemIdentity,type ToolkitKind} from '../../equipmentToolkits';
import {availableHands} from '../../playerEquipmentRules';
import {resolveCombatSkillCheck} from '../combat/statistics';
import type {NumericModifier} from '../resolution/modifiers';
import {wornSkillModifiers} from '../imports/wornItemModifiers';

/** Immutable source facts attached to the existing carried-item authority. */
export interface CombatToolkitFacts {
 kind:Exclude<ToolkitKind,'craft'>|'alchemy';
 sourceId:string;
 bonus:number;
 worn:boolean;
 nativeBaseVerified:boolean;
}
const skills:Record<CombatToolkitFacts['kind'],SkillKey>={healing:'medicine',repair:'crafting',thievery:'thievery',alchemy:'crafting'};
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
/** Worn tools can be drawn and replaced within their activity. A held kit
 * uses the hand already allocated to it; no implicit draw or borrowing. */
export function readyHealingToolkitItem(actor:Combatant){
 if(actor.side!=='pc'||!actor.heldWeaponHands)return;
 return actor.carriedItems?.filter(i=>i.toolkit?.kind==='healing'&&
  (i.toolkit.worn?availableHands(actor)>0:actor.heldItemHands?.[i.id]===i.hands&&(!i.initialContainerId||actor.unpackedItemIds?.includes(i.id))))
  .sort((a,b)=>b.toolkit!.bonus-a.toolkit!.bonus)[0];
}
export function battleMedicineToolkit(actor:Combatant):CombatToolkitFacts|undefined{return readyHealingToolkitItem(actor)?.toolkit;}
/** Repair needs both hands, including any hand already holding the kit. */
export function combatRepairToolkit(actor:Combatant):CombatToolkitFacts|undefined{
 if(actor.side!=='pc'||!actor.heldWeaponHands)return;
 const free=availableHands(actor);
 return actor.carriedItems?.filter(i=>i.toolkit?.kind==='repair'&&
 (i.toolkit.worn?free===2:actor.heldItemHands?.[i.id]===i.hands&&free+i.hands===2&&(!i.initialContainerId||actor.unpackedItemIds?.includes(i.id))))
 .map(i=>i.toolkit!).sort((a,b)=>b.bonus-a.bonus)[0];
}
export function combatToolkitCheck(actor:Combatant,skill:SkillKey,kit:CombatToolkitFacts,extra:readonly NumericModifier[]=[]):number{
 if(skills[kit.kind]!==skill||!kit.bonus)return resolveCombatSkillCheck(actor,skill,extra).total;
 const modifier:NumericModifier={source:kit.sourceId,type:'item',value:kit.bonus};
 if(wornSkillModifiers(actor,skill))return resolveCombatSkillCheck(actor,skill,[...extra,modifier]).total;
 // No opaque imported-statistic addition. A decomposed native base has no
 // included item modifier; the ordinary check owns all other candidates.
 return resolveCombatSkillCheck(actor,skill,extra).total+(kit.nativeBaseVerified?kit.bonus:0);
}

export function readyAlchemistToolkit(actor:Combatant):boolean{
 return actor.side==='pc'&&availableHands(actor)>0&&!!actor.carriedItems?.some(i=>i.toolkit?.kind==='alchemy'&&(i.toolkit.worn||actor.heldItemHands?.[i.id]===i.hands&&!i.initialContainerId));
}
