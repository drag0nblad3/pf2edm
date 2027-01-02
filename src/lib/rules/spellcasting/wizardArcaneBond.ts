import type { CharacterSheet, DailyResources, SpellcasterProfile } from '../../../types/pf2e';
import {ensureCharacterInventory,normItemName} from '../../inventorySynthesis';
import {classHasGrantedSource} from '../imports/classGrantInventory';
import {mainPreparedBookCaster} from './preparationAccess';
import type {InventoryItemEntry} from '../../../types/pf2e';
export type ArcaneBondItem={itemId:string;consumableId?:string};
type BondActor = { sourceScopedEffects?:import('../../../types/pf2e').Combatant['sourceScopedEffects']; source?:CharacterSheet['source']; wizardThesis?:CharacterSheet['wizardThesis']; playerSpecials?:string[]; id?:string; sourceCharacterId?:string; className?:string; subclass?:string; playerSubclass?:string; level:number; daily?:DailyResources; spellcasters?:SpellcasterProfile[]; equipment?:CharacterSheet['equipment']; inventory?:CharacterSheet['inventory']; weapons?:CharacterSheet['weapons']; consumables?:CharacterSheet['consumables']; arcaneBondItem?:ArcaneBondItem|null };
const familiarThesis=(actor:BondActor)=>actor.wizardThesis==='Improved Familiar Attunement'||actor.playerSpecials?.includes('Improved Familiar Attunement')===true;
const schoolOf=(actor:BondActor)=>actor.subclass??actor.playerSubclass??'';
const primary=(actor:BondActor,sc:SpellcasterProfile)=>classHasGrantedSource(actor.className,actor.level,'actions:v82XtjAVN4ffgVVR')&&
  mainPreparedBookCaster(actor)===sc;
export function hasArcaneBond(actor:BondActor):boolean{
 const sc=mainPreparedBookCaster(actor);return !!sc&&primary(actor,sc)&&!!schoolOf(actor);
}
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
/** Project encounter-start possession without changing the daily use ledger. */
export function projectArcaneBondItem(pc:CharacterSheet):ArcaneBondItem|null|undefined{
 const bond=pc.daily?.arcaneBond;
 if(!bond||bond.familiarId)return undefined;
 if(bond.ownerId!==pc.id||bond.school!==pc.subclass)return null;
 const item=findItem(pc,bond.itemName,bond.itemId);
 return item?{itemId:item.id,...(item.linkedConsumableId?{consumableId:item.linkedConsumableId}:{})}:null;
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
/** The existing cast transaction couples the free action and recast; no slot is created. */
/** Bond Conservation (wizard 8): one more drain before the end of the next turn, of at most this rank. */
export const BOND_CONSERVATION='feats:vhHKUooXX3PYqGaU';
export const conservedBond=(actor:BondActor,rank:number):boolean=>!!actor.sourceScopedEffects?.some(e=>e.ownerId===actor.id&&e.sourceId===BOND_CONSERVATION&&rank<=Number(e.option));
export function arcaneBondAvailable(actor:BondActor,sc:SpellcasterProfile,rank:number):boolean {
  const bond=actor.daily?.arcaneBond;
  if(!bond||!primary(actor,sc)||!schoolOf(actor)||bond.ownerId!==(actor.sourceCharacterId??actor.id)||
    bond.school!==schoolOf(actor)||Boolean(bond.familiarId)!==familiarThesis(actor)||typeof bond.itemName!=='string'||!bond.itemName.trim()||
    !Array.isArray(bond.usedRanks)||bond.usedRanks.some(r=>!Number.isSafeInteger(r)||r<1||r>10)||
    new Set(bond.usedRanks).size!==bond.usedRanks.length||
    !Number.isSafeInteger(rank)||rank<1||rank>Math.min(9,Math.ceil(actor.level/2))||
    !sc.preparedSlots?.[rank]||sc.slotsMax[rank]!==sc.preparedSlots[rank].length||
    sc.slotsUsed[rank]!==sc.preparedSlots[rank].filter(s=>s.expended).length)return false;
  if(!bond.familiarId){
    const item=actor.sourceCharacterId?actor.arcaneBondItem:actor.equipment&&actor.weapons&&actor.consumables?projectArcaneBondItem(actor as CharacterSheet):actor.arcaneBondItem;
    if(!item||bond.itemId&&item.itemId!==bond.itemId)return false;
    if(item.consumableId&&!actor.consumables?.some(c=>c.id===item.consumableId&&c.quantity>c.usedThisSession))return false;
  }
  return conservedBond(actor,rank)||(schoolOf(actor)==='School of Unified Magical Theory'?!bond.usedRanks.includes(rank):bond.usedRanks.length===0);
}
export function spendArcaneBond(actor:BondActor,sc:SpellcasterProfile,rank:number):DailyResources|undefined {
  if(!arcaneBondAvailable(actor,sc,rank))return;
  const bond=actor.daily!.arcaneBond!;
  // The conserved drain runs out soon, so it is the one spent.
  if(conservedBond(actor,rank))return {...actor.daily};
  return {...actor.daily,arcaneBond:{...bond,usedRanks:[...bond.usedRanks,rank]}};
}
