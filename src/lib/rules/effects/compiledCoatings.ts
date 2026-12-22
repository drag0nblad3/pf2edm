import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import type {Combatant,ConditionInstance,ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import type {RuleSource} from '../core/contracts';
import {itemEntries} from '../imports/compiledEntries';
import {effectiveRunicWeapon} from '../../playerRules';
import {lookupWeaponPropertyRune,weaponHasPropertyRune,weaponPropertyRuneEntry} from '../integration/propertyRuneCatalog';

export const ITEM_COATING='item.coating';
/** What one application grants the coated weapon or worn armor for its duration. */
export interface CompiledCoating {source:RuleSource;seconds:number;armor?:true;
 /** Fundamental runes: +N potency with N extra dice, or +N potency with +N resilient. */
 tier?:1|2|3;propertyRune?:string;trait?:'nonlethal'}
const ranks={1:1,2:6,3:9} as const;
const coatings=new Map<string,CompiledCoating>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(!action?.effects.some(e=>e.type===ITEM_COATING))return [];
 const {target,seconds,tier,propertyRune,trait}=effect.data,costs=action.costs.find(c=>c.resource==='actions')?.amount;
 const readable=action.effects.length===1&&costs===1&&(action.traits.action??[]).some(t=>t.id==='manipulate')&&Number.isSafeInteger(seconds)&&Number(seconds)>=6&&Number(seconds)%6===0&&
  (target==='weapon'||target==='weapon-or-armor'&&tier!==undefined)&&[tier,propertyRune,trait].filter(v=>v!==undefined).length===1&&
  (tier===undefined||tier===1||tier===2||tier===3)&&(propertyRune===undefined||!!lookupWeaponPropertyRune(String(propertyRune)))&&(trait===undefined||trait==='nonlethal');
 if(!readable)throw Error('Unsupported compiled coating: '+entry.sourceId);
 return [[entry.sourceId,{source:action.source,seconds:Number(seconds),...(target==='weapon-or-armor'?{armor:true as const}:{}),
  ...(tier?{tier:tier as 1|2|3}:{}),...(propertyRune?{propertyRune:String(propertyRune)}:{}),...(trait?{trait:'nonlethal' as const}:{})}] as const];
}));
export const compiledCoating=(sourceId:string|undefined):CompiledCoating|undefined=>sourceId===undefined?undefined:coatings.get(sourceId);

/** Physical stock of a published oil whose use compiled in full. */
export function coatingStock(record:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!record||lookupEquipment(record.id)!==record||!compiledCoating(record.id)||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:record.n,equipmentSourceId:record.id,category:'other',quantity,usedThisSession:0,itemLevel:record.l,traits:record.t};
}
/** An owned oil with no authored effect that could replace the published one. */
export function isCoatingDose(item:ConsumableItem|undefined):boolean{
 return !!item&&item.category==='other'&&!!compiledCoating(item.equipmentSourceId)&&!item.infused&&!item.quickAlchemyExpiry&&!item.healFormula&&!item.damageFormula&&
  !item.appliesConditionToSelf&&!item.appliesConditionToTarget&&!item.partyBuffCondition&&!item.riderManual;
}

/** A live coating names its published source; what it grants is always read
 * from that source, never from the marker. Without a weapon it is on armor. */
function active(actor:Pick<Combatant,'conditions'>,on:(c:ConditionInstance)=>boolean):CompiledCoating[]{
 return actor.conditions.flatMap(c=>{const coating=c.name==='Item Coating'&&on(c)?compiledCoating(c.sourceId):undefined;return coating?[coating]:[];});
}
export function coatWeapon(w:WeaponAttack,coating:CompiledCoating):WeaponAttack{
 if(coating.tier)return effectiveRunicWeapon(w,ranks[coating.tier]);
 if(coating.trait)return w.traits.some(t=>t.trim().toLowerCase()===coating.trait)?w:{...w,traits:[...w.traits,coating.trait]};
 const spec=lookupWeaponPropertyRune(coating.propertyRune!)!;
 // The benefits of a rune the weapon already bears do not apply twice.
 return weaponHasPropertyRune(w,spec.key)?w:{...w,propertyRunes:[...w.propertyRunes,weaponPropertyRuneEntry(spec)]};
}
export function projectWeaponCoatings(actor:Combatant):Combatant{
 if(!actor.conditions.some(c=>c.name==='Item Coating'&&c.weaponId))return actor;
 return {...actor,weapons:actor.weapons.map(w=>active(actor,c=>c.weaponId===w.id).reduce(coatWeapon,w))};
}
/** Potency and resilient tier a coating currently gives the worn armor. */
export const coatedArmorTier=(actor:Partial<Pick<Combatant,'conditions'>>):number=>
 Math.max(0,...active({conditions:actor.conditions??[]},c=>!c.weaponId).map(c=>c.armor?c.tier??0:0));
/** A coating measured by the clock outlasts the encounter it was applied in. */
export const isPersistentCoating=(c:ConditionInstance):boolean=>c.name==='Item Coating'&&!!compiledCoating(c.sourceId)&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&
 c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
