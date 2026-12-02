import type { Combatant, ConditionInstance, ConditionName, ConsumableItem, SaveKey } from '../types/pf2e';
import { lookupEquipment } from './equipmentCompendium';
export type TimedItemName='Mistform Elixir'|'Elixir of Life'|'Antidote'|'Antiplague'|'Stone Body Mutagen';
interface TimedDrink { name:TimedItemName; rounds:number; heal?:string; note:string }
const drinks:Record<string,TimedDrink>={
 'minor elixir of life':{name:'Elixir of Life',rounds:100,heal:'1d6',note:'+1 item bonus to saves against diseases and poisons'},
 'lesser elixir of life':{name:'Elixir of Life',rounds:100,heal:'3d6+6',note:'+1 item bonus to saves against diseases and poisons'},
 'lesser antidote':{name:'Antidote',rounds:3600,note:'+2 item bonus to Fortitude saves against poisons'},
 'lesser antiplague':{name:'Antiplague',rounds:14400,note:'+2 item bonus to Fortitude saves against diseases'},
 'lesser mistform elixir':{name:'Mistform Elixir',rounds:3,note:'Concealed against targeting, not sufficient for Hide or Sneak'},
 'lesser stone body mutagen':{name:'Stone Body Mutagen',rounds:100,note:'Resistance 5 to piercing/slashing; -10 ft Speed (min 5), -2 Reflex'},
};
export function timedDrink(item:Pick<ConsumableItem,'category'|'name'|'compendiumId'>):TimedDrink|undefined{
 if(item.category!=='elixir')return;
 const record=item.compendiumId?lookupEquipment(item.compendiumId):undefined;
 if(item.compendiumId&&(!record||!record.t.includes('elixir')))return;
 const n=(record?.n??item.name).toLowerCase().trim().replace(/^(.+) \((minor|lesser)\)$/,'$2 $1');
 return drinks[n];
}
const names=new Set<ConditionName>(Object.values(drinks).map(d=>d.name));
export function isTimedItem(c:ConditionInstance){return names.has(c.name);}
export function hasTimedItem(c:Pick<Combatant,'conditions'>,name:TimedItemName){return c.conditions.some(k=>k.name===name&&(k.durationRounds??0)>0);}
export function applyTimedDrink(conditions:ConditionInstance[],drink:TimedDrink):ConditionInstance[]{
 // All supported effects are nonstacking. Repeated drinks refresh the duration.
 return [...conditions.filter(c=>c.name!==drink.name),{name:drink.name,durationRounds:drink.rounds,expiresAt:'start'}];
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
