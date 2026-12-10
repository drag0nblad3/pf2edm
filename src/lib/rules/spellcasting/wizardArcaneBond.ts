import type { CharacterSheet, DailyResources, SpellcasterProfile } from '../../../types/pf2e';
import {ensureCharacterInventory,normItemName} from '../../inventorySynthesis';
import {classHasGrantedSource} from '../imports/classGrantInventory';
import type {InventoryItemEntry} from '../../../types/pf2e';
type BondActor = { wizardThesis?:CharacterSheet['wizardThesis']; playerSpecials?:string[]; id?:string; sourceCharacterId?:string; className?:string; subclass?:string; playerSubclass?:string; level:number; daily?:DailyResources; spellcasters?:SpellcasterProfile[]; equipment?:CharacterSheet['equipment']; inventory?:CharacterSheet['inventory']; weapons?:CharacterSheet['weapons']; consumables?:CharacterSheet['consumables'] };
const familiarThesis=(actor:BondActor)=>actor.wizardThesis==='Improved Familiar Attunement'||actor.playerSpecials?.includes('Improved Familiar Attunement')===true;
const schoolOf=(actor:BondActor)=>actor.subclass??actor.playerSubclass??'';
const primary=(actor:BondActor,sc:SpellcasterProfile)=>classHasGrantedSource(actor.className,actor.level,'actions:v82XtjAVN4ffgVVR')&&
  sc.name==='Wizard (Arcane)'&&sc.tradition==='arcane'&&sc.castingType==='prepared'&&
  !sc.fontSlots&&actor.spellcasters?.filter(s=>s.name===sc.name).length===1;
/** Use actual carried inventory, including possession of enclosing containers. */
function carried(items:readonly InventoryItemEntry[],item:InventoryItemEntry):boolean{
 const seen=new Set<string>();let current:InventoryItemEntry|undefined=item;
 while(current){
  if(seen.has(current.id)||current.carryState==='dropped'||current.quantity<1)return false;
  seen.add(current.id);
  if(!current.containerId)return true;
  const parentId:string=current.containerId;
  current=items.find(i=>i.id===parentId);
 }
 return false;
}
function candidates(pc:CharacterSheet){
 const items=ensureCharacterInventory(pc);return items.filter(i=>carried(items,i));
}
export function arcaneBondChoices(pc:CharacterSheet):string[]{
 return [...new Set(candidates(pc).map(i=>i.name))];
}
function findItem(pc:CharacterSheet,name:string,id?:string){
 return candidates(pc).find(i=>normItemName(i.name)===normItemName(name)&&(!id||i.id===id));
}
export function selectArcaneBond(pc:CharacterSheet,daily:DailyResources,itemName:string):DailyResources {
 if(pc.className!=='Wizard'||familiarThesis(pc)||!pc.subclass||!pc.spellcasters.some(sc=>primary(pc,sc))||
    !itemName.trim()||daily.arcaneBond?.usedRanks.length)return daily;
 const item=findItem(pc,itemName);if(!item)return daily;
 return {...daily,arcaneBond:{ownerId:pc.id,school:pc.subclass,itemName:item.name,itemId:item.id,usedRanks:[]}};
}
/** Familiar attunement substitutes the actual granted familiar for the item.
 * Changing the choice cannot reset today's expenditure. */
export function ensureFamiliarArcaneBond(pc:CharacterSheet,daily:DailyResources):DailyResources {
  if(pc.className!=='Wizard'||pc.wizardThesis!=='Improved Familiar Attunement'||!pc.subclass||
    !pc.spellcasters.some(sc=>primary(pc,sc)))return daily;
  const familiar=pc.companions?.find(c=>c.kind==='familiar');
  if(!familiar)return daily;
  return {...daily,arcaneBond:{ownerId:pc.id,school:pc.subclass,itemName:familiar.name,familiarId:familiar.id,
    usedRanks:daily.arcaneBond?.usedRanks??[]}};
}
/** The free action and recast are coupled in the cast transaction. Inventory
 * possession is explicitly confirmed outside the runtime; no new slot is created. */
export function arcaneBondAvailable(actor:BondActor,sc:SpellcasterProfile,rank:number):boolean {
  const bond=actor.daily?.arcaneBond;
  if(!bond||!primary(actor,sc)||!schoolOf(actor)||bond.ownerId!==(actor.sourceCharacterId??actor.id)||
    bond.school!==schoolOf(actor)||Boolean(bond.familiarId)!==familiarThesis(actor)||typeof bond.itemName!=='string'||!bond.itemName.trim()||
    !Array.isArray(bond.usedRanks)||bond.usedRanks.some(r=>!Number.isSafeInteger(r)||r<1||r>10)||
    new Set(bond.usedRanks).size!==bond.usedRanks.length||
    !Number.isSafeInteger(rank)||rank<1||rank>Math.min(9,Math.ceil(actor.level/2))||
    !sc.preparedSlots?.[rank]||sc.slotsMax[rank]!==sc.preparedSlots[rank].length||
    sc.slotsUsed[rank]!==sc.preparedSlots[rank].filter(s=>s.expended).length)return false;
  if(!bond.familiarId&&actor.equipment&&actor.weapons&&actor.consumables&&!findItem(actor as CharacterSheet,bond.itemName,bond.itemId))return false;
  return schoolOf(actor)==='School of Unified Magical Theory'?!bond.usedRanks.includes(rank):bond.usedRanks.length===0;
}
export function spendArcaneBond(actor:BondActor,sc:SpellcasterProfile,rank:number):DailyResources|undefined {
  if(!arcaneBondAvailable(actor,sc,rank))return;
  const bond=actor.daily!.arcaneBond!;
  return {...actor.daily,arcaneBond:{...bond,usedRanks:[...bond.usedRanks,rank]}};
}
