import type {Combatant,SaveKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {staffPossessions} from '../spellcasting/staffEquipment';
import type {CastKind} from '../spellcasting/castOptions';
import {wieldedItem,wornMatches,type WieldedItem} from './wornCatalog';
import {wornCandidates,type WornCheckContext,type WornSkillSelector} from './wornItemModifiers';
import {saveFacts,type WornDefenseContext} from './wornSaveModifiers';

/** What a staff gives while its owner wields it. It ends the moment the staff
 * leaves their hands, so nothing here is stored with the encounter. */
type Wielder=Partial<Pick<Combatant,'side'|'masterCombatantId'|'carriedItems'|'weapons'|'heldWeaponHands'|'heldItemHands'|'unpackedItemIds'>>;
export function wieldedItems(actor:Wielder):WieldedItem[]{
 if(actor.side!=='pc'||actor.masterCombatantId)return [];
 return [...new Set(staffPossessions(actor).filter(s=>s.held).map(s=>s.sourceId))].flatMap(id=>wieldedItem(id)??[]);
}
export const wieldedResistances=(actor:Wielder)=>wieldedItems(actor).flatMap(i=>i.resistances.filter(r=>!r.predicate).map(({type,value})=>({type,value})));
export const wieldedSkillModifiers=(actor:Wielder,selector:WornSkillSelector,context:WornCheckContext):NumericModifier[]=>wornCandidates(wieldedItems(actor),selector,context);
export function wieldedSaveModifiers(actor:Wielder,save:SaveKey,traits?:readonly string[],context?:WornDefenseContext,originTraits?:readonly string[]):NumericModifier[]{
 const facts=saveFacts(traits,context,originTraits);
 return wieldedItems(actor).flatMap(item=>{
  const applies=item.saveModifiers.filter(m=>(m.selector===save||context?.defenseDC===true&&m.selector===save+'-dc')&&wornMatches(m.predicate,facts,{}));
  // One published bonus to a save and its DC is one modifier.
  return applies.filter((m,i)=>applies.findIndex(x=>x.index===m.index)===i).map(m=>({source:item.id+'/rule:'+m.index,type:m.type,value:m.value}));
 });
}
/** Only the wielder's own spell slots and the staff's own charges count. */
export function wieldedHealSpellBonus(actor:Wielder&Partial<Pick<Combatant,'daily'>>,kind:CastKind|undefined):number{
 if(kind!=='prepared'&&kind!=='spontaneous'&&kind!=='staff')return 0;
 return Math.max(0,...wieldedItems(actor).filter(i=>kind!=='staff'||actor.daily?.staff?.name===i.name).map(i=>i.healSpellBonus));
}
export function wieldedRecoveryDC(actor:Wielder|undefined,damageType:string):number|undefined{
 const dcs=actor?wieldedItems(actor).flatMap(i=>i.recovery?.damageType===damageType?[i.recovery.dc]:[]):[];
 return dcs.length?Math.min(...dcs):undefined;
}
