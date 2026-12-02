import type { Combatant, ConditionInstance, ConditionName, ConsumableItem, SaveKey } from '../types/pf2e';
import { lookupEquipment } from './equipmentCompendium';
import type { WeaponAttack } from '../types/pf2e';
import { weaponPotency, weaponStriking } from './equipmentRunes';
import { isUnarmed } from './equipmentHands';
export type TimedItemName='Mistform Elixir'|'Elixir of Life'|'Antidote'|'Antiplague'|'Stone Body Mutagen'|'Energy Mutagen'|'Oil of Potency (Weapon)';
interface TimedDrink { name:TimedItemName; rounds:number; heal?:string; note:string; tier?:number; element?:EnergyType }
export type EnergyType=NonNullable<ConsumableItem['energyAttunement']>;
export const ENERGY_TYPES:readonly EnergyType[]=['acid','cold','electricity','fire'];
const drinks:Record<string,TimedDrink>={
 'minor elixir of life':{name:'Elixir of Life',rounds:100,heal:'1d6',note:'+1 item bonus to saves against diseases and poisons'},
 'lesser elixir of life':{name:'Elixir of Life',rounds:100,heal:'3d6+6',note:'+1 item bonus to saves against diseases and poisons'},
 'lesser antidote':{name:'Antidote',rounds:3600,note:'+2 item bonus to Fortitude saves against poisons'},
 'lesser antiplague':{name:'Antiplague',rounds:14400,note:'+2 item bonus to Fortitude saves against diseases'},
 'lesser mistform elixir':{name:'Mistform Elixir',rounds:3,note:'Concealed against targeting, not sufficient for Hide or Sneak'},
 'lesser stone body mutagen':{name:'Stone Body Mutagen',rounds:100,note:'Resistance 5 to piercing/slashing; -10 ft Speed (min 5), -2 Reflex'},
 'lesser energy mutagen':{name:'Energy Mutagen',rounds:10,tier:1,note:'Resistance 5 to attuned energy; weakness 5 to other energies; +1 attuned melee weapon damage'},
 'moderate energy mutagen':{name:'Energy Mutagen',rounds:100,tier:2,note:'Resistance 10 to attuned energy; weakness 5 to other energies; +1d4 attuned melee weapon damage'},
};
export function timedDrink(item:Pick<ConsumableItem,'category'|'name'|'compendiumId'|'energyAttunement'>):TimedDrink|undefined{
 if(item.category!=='elixir')return;
 const record=item.compendiumId?lookupEquipment(item.compendiumId):undefined;
 if(item.compendiumId&&(!record||!record.t.includes('elixir')))return;
 const n=(record?.n??item.name).toLowerCase().trim().replace(/^(.+) \((minor|lesser|moderate)\)$/,'$2 $1');
 const d=drinks[n];
 if(d?.name==='Energy Mutagen')return item.energyAttunement&&ENERGY_TYPES.includes(item.energyAttunement)?{...d,element:item.energyAttunement}:undefined;
 return d;
}
const names=new Set<ConditionName>([...Object.values(drinks).map(d=>d.name),'Oil of Potency (Weapon)']);
export function isTimedItem(c:ConditionInstance){return names.has(c.name);}
export function hasTimedItem(c:Pick<Combatant,'conditions'>,name:TimedItemName){return c.conditions.some(k=>k.name===name&&(k.durationRounds??0)>0);}
export function applyTimedDrink(conditions:ConditionInstance[],drink:TimedDrink):ConditionInstance[]{
 // All supported effects are nonstacking. Repeated drinks refresh the duration.
 return [...conditions.filter(c=>c.name!==drink.name),{name:drink.name,durationRounds:drink.rounds,expiresAt:'start',value:drink.tier,damageType:drink.element}];
}
export function advanceTimedItems(conditions:ConditionInstance[],rounds:number):ConditionInstance[]{
 if(!Number.isFinite(rounds)||rounds<=0)return conditions;
 return conditions.flatMap(c=>{
  if(!isTimedItem(c))return [c];
  const left=(c.durationRounds??0)-Math.floor(rounds);
  return left>0?[{...c,durationRounds:left}]:[];
 });
}
export function conditionalItemSaveBonus(c:Pick<Combatant,'conditions'>,save:SaveKey,traits:readonly string[]=[],existingItemBonus=0){
 let bonus=0;
 const poison=traits.includes('poison'),disease=traits.includes('disease');
 if((poison||disease)&&hasTimedItem(c,'Elixir of Life'))bonus=1;
 if(save==='fortitude'&&((poison&&hasTimedItem(c,'Antidote'))||(disease&&hasTimedItem(c,'Antiplague'))))bonus=2;
 return Math.max(0,bonus-Math.max(0,existingItemBonus));
}
export function stoneBodyResistance(c:Pick<Combatant,'conditions'>,type:string){
 return hasTimedItem(c,'Stone Body Mutagen')&&['piercing','slashing'].includes(type.toLowerCase())?5:0;
}
export function stoneBodySpeed(c:Pick<Combatant,'conditions'>,speed:number){
 return hasTimedItem(c,'Stone Body Mutagen')?Math.max(5,speed-10):speed;
}
export function stoneBodySavePenalty(c:Pick<Combatant,'conditions'>,save:SaveKey){
 return save==='reflex'&&hasTimedItem(c,'Stone Body Mutagen')?2:0;
}

export function isEnergyMutagen(item:Pick<ConsumableItem,'category'|'name'|'compendiumId'>){
 return !!timedDrink({...item,energyAttunement:'acid'})&&timedDrink({...item,energyAttunement:'acid'})?.name==='Energy Mutagen';
}
export function identifyEnergyMutagen(item:ConsumableItem,element:EnergyType):ConsumableItem|undefined{
 if(!isEnergyMutagen(item)||item.energyAttunement||item.quantity!==1||item.usedThisSession>0||!ENERGY_TYPES.includes(element))return;
 return {...item,energyAttunement:element};
}
export function hasActiveMutagen(c:Pick<Combatant,'conditions'>){
 return c.conditions.some(k=>k.name.endsWith(' Mutagen')&&(k.durationRounds??0)>0);
}
function energyEffect(c:Pick<Combatant,'conditions'>){
 return c.conditions.find(k=>k.name==='Energy Mutagen'&&(k.durationRounds??0)>0&&ENERGY_TYPES.includes(k.damageType as EnergyType)&&(k.value===1||k.value===2));
}
export function energyResistance(c:Pick<Combatant,'conditions'>,type:string){
 const e=energyEffect(c);return e&&e.damageType===type?5*e.value!:0;
}
export function energyWeakness(c:Pick<Combatant,'conditions'>,type:string){
 const e=energyEffect(c);return e&&e.damageType!==type&&ENERGY_TYPES.includes(type as EnergyType)?5:0;
}
export function energyMeleeDamage(c:Pick<Combatant,'conditions'>,w:WeaponAttack){
 const e=energyEffect(c);
 return e&&!w.isRanged&&!isUnarmed(w)?{type:e.damageType!,formula:e.value===2?'1d4':'1'}:undefined;
}
export function isPotencyOil(item:Pick<ConsumableItem,'name'|'compendiumId'>){
 const r=item.compendiumId?lookupEquipment(item.compendiumId):undefined;
 return (!item.compendiumId||!!r)&&(r?.n??item.name).trim().toLowerCase()==='oil of potency';
}
export function canOilWeapon(w:WeaponAttack){
 return !isUnarmed(w)&&!!w.ownedItem&&w.potencyRune!==undefined&&w.strikingRune!==undefined&&w.damageDice===1+weaponStriking(w);
}
export function applyWeaponOil(conditions:ConditionInstance[],w:WeaponAttack):ConditionInstance[]|undefined{
 if(!canOilWeapon(w)||conditions.some(c=>c.name==='Oil of Potency (Weapon)'&&c.sourceId===w.id))return;
 if(weaponPotency(w)>=1&&weaponStriking(w)>=1)return;
 return [...conditions,{name:'Oil of Potency (Weapon)',sourceId:w.id,durationRounds:10,expiresAt:'start'}];
}
export function temporaryWeaponProfile(c:Pick<Combatant,'conditions'>,w:WeaponAttack):WeaponAttack{
 if(!canOilWeapon(w)||!c.conditions.some(k=>k.name==='Oil of Potency (Weapon)'&&k.sourceId===w.id&&(k.durationRounds??0)>0))return w;
 // Effective statistics only; never mutate equipment or create an owned rune.
 const potency=weaponPotency(w),striking=weaponStriking(w);
 return {...w,attackBonus:w.attackBonus+Math.max(0,1-potency),damageDice:Math.max(2,w.damageDice),potencyRune:Math.max(1,potency),strikingRune:Math.max(1,striking)};
}
