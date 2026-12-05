import type { CharacterSheet, DailyResources, SpellcasterProfile } from '../../../types/pf2e';
type BondActor = { id?:string; sourceCharacterId?:string; className?:string; subclass?:string; playerSubclass?:string; level:number; daily?:DailyResources; spellcasters?:SpellcasterProfile[] };
const schoolOf=(actor:BondActor)=>actor.subclass??actor.playerSubclass??'';
const primary=(actor:BondActor,sc:SpellcasterProfile)=>actor.className==='Wizard'&&
  sc.name==='Wizard (Arcane)'&&sc.tradition==='arcane'&&sc.castingType==='prepared'&&
  !sc.fontSlots&&actor.spellcasters?.filter(s=>s.name===sc.name).length===1;
export function selectArcaneBond(pc:CharacterSheet,daily:DailyResources,itemName:string):DailyResources {
  if(pc.className!=='Wizard'||!pc.subclass||!pc.spellcasters.some(sc=>primary(pc,sc))||
    !pc.equipment.includes(itemName)||!itemName.trim()||daily.arcaneBond?.usedRanks.length)return daily;
  return {...daily,arcaneBond:{ownerId:pc.id,school:pc.subclass,itemName,usedRanks:[]}};
}
/** The free action and recast are coupled in the cast transaction. Inventory
 * possession is explicitly confirmed outside the runtime; no new slot is created. */
export function arcaneBondAvailable(actor:BondActor,sc:SpellcasterProfile,rank:number):boolean {
  const bond=actor.daily?.arcaneBond;
  if(!bond||!primary(actor,sc)||!schoolOf(actor)||bond.ownerId!==(actor.sourceCharacterId??actor.id)||
    bond.school!==schoolOf(actor)||typeof bond.itemName!=='string'||!bond.itemName.trim()||
    !Array.isArray(bond.usedRanks)||bond.usedRanks.some(r=>!Number.isSafeInteger(r)||r<1||r>10)||
    new Set(bond.usedRanks).size!==bond.usedRanks.length||
    !Number.isSafeInteger(rank)||rank<1||rank>Math.min(10,Math.ceil(actor.level/2))||
    !sc.preparedSlots?.[rank]||sc.slotsMax[rank]!==sc.preparedSlots[rank].length||
    sc.slotsUsed[rank]!==sc.preparedSlots[rank].filter(s=>s.expended).length)return false;
  return schoolOf(actor)==='School of Unified Magical Theory'?!bond.usedRanks.includes(rank):bond.usedRanks.length===0;
}
export function spendArcaneBond(actor:BondActor,sc:SpellcasterProfile,rank:number):DailyResources|undefined {
  if(!arcaneBondAvailable(actor,sc,rank))return;
  const bond=actor.daily!.arcaneBond!;
  return {...actor.daily,arcaneBond:{...bond,usedRanks:[...bond.usedRanks,rank]}};
}
