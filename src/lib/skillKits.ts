import type {CharacterSheet,SkillKey} from '../types/pf2e';
import {lookupEquipment} from './equipmentCompendium';
import {toolkitItemIdentity,type ToolkitKind} from './equipmentToolkits';
import {computeInventorySummary,setInventoryContainer} from './inventoryState';
import {ensureCharacterInventory,normItemName} from './inventorySynthesis';

export type SkillKitKey=ToolkitKind|'disguise';
export interface SkillKit {
 key:SkillKitKey;
 skill:SkillKey;
 sourceId:string;
 name:string;
 use:string;
 /** The game asks for this kit, so it is picked unless the player declines it. The others are only offered. */
 needed:boolean;
}
/** The ordinary kit each skill's own actions call for. Better versions of a kit count as having it. */
export const SKILL_KITS:readonly SkillKit[]=[
 {key:'healing',skill:'medicine',sourceId:'equipment:s1vB3HdXjMigYAnY',name:"Healer's Toolkit",use:'Treat Wounds, First Aid and Battle Medicine',needed:true},
 {key:'repair',skill:'crafting',sourceId:'equipment:vLGDUFrg4yGzpTQX',name:'Repair Toolkit',use:'Repair shields and gear, affix talismans',needed:true},
 {key:'craft',skill:'crafting',sourceId:'equipment:y34yjumCFakrbtdw',name:"Artisan's Toolkit",use:'Craft items. The game lets you Craft without one',needed:false},
 {key:'thievery',skill:'thievery',sourceId:'equipment:zvLyCVD8g2PdHJAc',name:"Thieves' Toolkit",use:'Pick Locks and Disable Devices',needed:true},
 {key:'disguise',skill:'deception',sourceId:'equipment:Jvp0x2Sc82WVpExT',name:'Disguise Kit',use:'Impersonate. The game does not ask for one yet',needed:false},
];
export type SkillKitChoices=Partial<Record<SkillKitKey,boolean>>;
type Trained=Pick<CharacterSheet,'skills'>;

const trained=(pc:Trained,skill:SkillKey)=>(pc.skills?.[skill]?.profRank??0)>0;
export function ownsSkillKit(pc:CharacterSheet,kit:SkillKit):boolean{
 return ensureCharacterInventory(pc).some(item=>item.quantity>0&&(kit.key==='disguise'?item.equipmentSourceId===kit.sourceId:!!toolkitItemIdentity(item,kit.key)));
}
/** Kits for the skills a character is trained in; with `before`, only for skills it was not trained in then. */
export function offeredSkillKits(pc:Trained,before?:Trained):SkillKit[]{
 return SKILL_KITS.filter(kit=>trained(pc,kit.skill)&&!(before&&trained(before,kit.skill)));
}
/** A kit bought from a personal budget costs money, so nothing is picked for the player there. */
export function skillKitPicked(kit:SkillKit,choices:SkillKitChoices|undefined,paid=false):boolean{
 return choices?.[kit.key]??(kit.needed&&!paid);
}
export const pickedSkillKits=(kits:readonly SkillKit[],choices:SkillKitChoices|undefined,paid=false)=>kits.filter(kit=>skillKitPicked(kit,choices,paid));
export function skillKitFacts(kit:SkillKit){
 const record=lookupEquipment(kit.sourceId);
 return {priceGp:record?.priceGp,bulk:record?.bulk};
}

/** Give each kit the character does not own yet. Kits are worn, ready to use; one that would leave its owner
 * Encumbered goes into the backpack instead, the heaviest and least urgent first. */
export function withSkillKits(pc:CharacterSheet,kits:readonly SkillKit[]):CharacterSheet{
 if(!Array.isArray(pc.equipment)||!Array.isArray(pc.weapons)||!Array.isArray(pc.consumables))return pc;
 const added=kits.filter(kit=>!ownsSkillKit(pc,kit));
 if(!added.length)return pc;
 let next:CharacterSheet={...pc,equipment:[...pc.equipment,...added.map(kit=>kit.name)]};
 if(pc.inventory)next={...next,inventory:ensureCharacterInventory(next)};
 for(const key of ['craft','repair','healing'] as const){
  const kit=added.find(k=>k.key===key);
  if(!kit||!computeInventorySummary(next).bulk.isEncumbered)continue;
  const items=ensureCharacterInventory(next).map(item=>normItemName(item.name)===normItemName(kit.name)?{...item,carryState:'stowed' as const}:item);
  const item=items.find(i=>normItemName(i.name)===normItemName(kit.name)),pack=items.find(i=>i.category==='container'&&i.carryState==='worn'&&!i.containerId);
  const packed=item&&pack?setInventoryContainer({...next,inventory:items},item.id,pack.id):undefined;
  if(packed?.ok)next=packed.sheet;
 }
 return next;
}
