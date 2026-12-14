import type {Combatant,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import type {ActionRequest,StateChange} from '../core/contracts';
import {isDniFeat} from '../../compendium/contentDni';
import {lookupEquipment} from '../../equipmentCompendium';
import {weaponReady} from '../../playerEquipmentRules';
import {planCastResources,type CastSelection} from './spellCastResources';
import {spellCastingIssue} from './spellDisruption';
import type {StrikeGeometry} from './atomicStrike';
import {validateStrike} from './strikeCheck';
export const SPINNING_STAFF='spells:KAapTzGKJMbMQCL1';
export const SPINNING_STAFF_ACTION='activity:spinning-staff';
export const SPINNING_STAFF_DEBIT='strike.spinning-staff-focus';
export const spinningStaffSource={id:SPINNING_STAFF,kind:'spell' as const,name:'Spinning Staff'};
export const isSpinningStaff=(s:SpellEntry)=>s.publishedSpellSourceId===SPINNING_STAFF&&s.isFocus===true&&!s.isCantrip;
export function spinningStaffWeapon(actor:Combatant,w:WeaponAttack){
 const source=w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId);
 return !w.isRanged&&!!source&&source.type==='weapon'&&source.n.toLowerCase()==='staff'&&!!actor.heldWeaponHands?.[w.id]&&weaponReady(actor,w)&&actor.weapons.filter(x=>x.id===w.id).length===1;
}
export function spinningStaffCast(actor:Combatant,selection:CastSelection){
 if(actor.side!=='pc'||actor.className!=='Magus'||actor.masterCombatantId||isDniFeat('Spinning Staff',SPINNING_STAFF)||selection.programChoice!==undefined)return;
 const plan=planCastResources(actor,selection);
 if(!plan.ok||plan.option.kind!=='focus'||!isSpinningStaff(plan.spell))return;
 return {...plan,spell:{...plan.spell,traits:['concentrate','focus','magus'],actions:1 as const}};
}
export function spinningStaffChoices(actor:Combatant,target:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 if(actor.side!=='pc'||actor.className!=='Magus'||!actor.focusSpells?.some(isSpinningStaff)||target.side!=='enemy'||target.defeated||target.mergedFamiliar||g.turnOwnerId!==actor.id)return [];
 return state.filter(t=>t.side==='enemy'&&t.id!==target.id&&!t.defeated&&!t.mergedFamiliar).flatMap(t=>{
  const w=actor.weapons.find(w=>spinningStaffWeapon(actor,w)&&validateStrike(actor,target,w,state,g.tileMap,1,false).allowed&&validateStrike(actor,t,w,state,g.tileMap,1,false).allowed);
  return w?[{key:t.id,sourceLabel:t.name,weaponId:w.id}]:[];
 });
}
export function spinningStaffRequest(id:string,selection:CastSelection,firstId:string,secondId:string,weaponId:string):ActionRequest{
 return {id,actorId:selection.actorId,actionId:SPINNING_STAFF_ACTION,targetIds:[firstId,secondId],choices:{weaponIds:[weaponId,weaponId],optionKey:selection.optionKey,rank:selection.rank}};
}
export function applySpinningStaffDebit(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===change.entityId);
 if(!a||change.source.id!==SPINNING_STAFF||change.source.kind!=='spell'||Object.keys(d).length!==3||typeof d.optionKey!=='string'||typeof d.rank!=='number'||typeof d.disrupted!=='boolean')throw Error('Invalid Spinning Staff focus receipt');
 const cast=spinningStaffCast(a,{actorId:a.id,optionKey:d.optionKey,rank:d.rank});
 if(!cast)throw Error('Spinning Staff focus unavailable');
 return state.map(c=>c.id===a.id?{...c,...cast.resources,spellstrikeSpent:d.disrupted?a.spellstrikeSpent:false}:c);
}
