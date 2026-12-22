import {lookupEquipment} from '../../equipmentCompendium';
import {refreshScopedEffect,isValidScopedEffect} from '../effects/sourceScopedEffects';
import type {WeaponAttack} from '../../../types/pf2e';
import type {Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';

const rootId='pathfinder-monster-core:kkAllKGsVCZVGFpf';
const sourceId=rootId+'/item:CiirPvlIj0ZtuHce';
const text="Published rule (manual unless separately automated): As long as it isn't @UUID[Compendium.pf2e.conditionitems.Item.Frightened], a mitflit gains a +2 status bonus to damage rolls against a creature that has previously damaged or tormented it.";
const records=catalog.records.filter(r=>r.id===sourceId&&r.parentId===rootId&&r.name==='Vengeful Anger'&&r.actionType==='passive');
const exact=records.length===1&&JSON.stringify(records[0].rules)===JSON.stringify([{domain:'damage',key:'RollOption',option:'vengeful-anger',toggleable:true},{key:'FlatModifier',predicate:['vengeful-anger',{not:'self:condition:frightened'}],selector:'strike-damage',type:'status',value:2}]);
function ownsVengefulAnger(a:Combatant):boolean{
 const root=a.monsterSaveRoot;
 if(!exact||a.side!=='enemy'||root?.parentId!==rootId||root.revision!==catalog.revision||root.actorId!==a.id||!root.placementId||root.placementId!==a.sourceEnemyId)return false;
 const rows=a.abilities?.filter(v=>v.name==='Vengeful Anger'||v.ruleSlug==='vengeful-anger')??[];
 return rows.length===1&&rows[0].name==='Vengeful Anger'&&rows[0].ruleSlug==='vengeful-anger'&&rows[0].type==='passive'&&rows[0].actions==='free'&&rows[0].description===text&&JSON.stringify([...(rows[0].traits??[])].sort())===JSON.stringify(['emotion','mental']);
}

/** Encounter-local, explicitly attributed positive damage. Keep this separate
 * from the reset-on-turn-end ledger. A fresh encounter has no history. */
export function recordEncounterDamageSource(target:Combatant,sourceId:string,damage:number):Combatant{
 if(!(damage>0)||!sourceId||sourceId===target.id||!ownsVengefulAnger(target))return target;
 const previous=target.damageSourceIdsThisEncounter??[];
 return previous.includes(sourceId)?target:{...target,damageSourceIdsThisEncounter:[...previous,sourceId]};
}

/** Bounded combat trigger only. Narrative torment is not inferred from
 * targeting, a missed attack, or an unrelated condition. */
export function monsterDamageHistoryModifiers(actor:Combatant,target:Combatant):NumericModifier[]{
 if(!ownsVengefulAnger(actor)||actor.conditions.some(c=>c.name==='Frightened'&&(c.value??1)>0)||!actor.damageSourceIdsThisEncounter?.includes(target.id)||actor.id===target.id)return [];
 return [{source:sourceId+'/rule:1',type:'status',value:2}];
}


/** Source-reviewed damage-roll retaliation. Same actor-owned history and
 * turn-bound effect inventory as other damage-triggered rewards. */
const retaliationRows=[{sourceId:'equipment:q6ZvspNDkzJSP6dg',bonus:2,evidence:'creature that damaged you most recently'}] as const;
function retaliationRow(actor:Combatant,weapon:WeaponAttack){
 const row=retaliationRows.find(r=>r.sourceId===weapon.equipmentSourceId);
 const source=row&&lookupEquipment(row.sourceId);
 return actor.side==='pc'&&row&&source?.type==='weapon'&&source.n===weapon.name&&source.d.includes(row.evidence)&&
  actor.weapons.filter(w=>w.id===weapon.id&&w.equipmentSourceId===row.sourceId).length===1?row:undefined;
}
const retaliationSource=(weapon:WeaponAttack)=>weapon.equipmentSourceId+':weapon:'+weapon.id;
export function recordAttackRetaliation(actor:Combatant,attackerId:string,turnOwnerId:string|undefined){
 if(actor.id===attackerId)return actor;
 const owned=(actor.weapons??[]).filter(w=>retaliationRow(actor,w));
 if(!owned.length)return actor;
 let effects=actor.sourceScopedEffects??[];
 for(const w of owned){
  const sourceId=retaliationSource(w);
  effects=refreshScopedEffect(effects.filter(e=>e.sourceId!==sourceId),{ownerId:actor.id,sourceId,targetId:attackerId,option:'retaliation-damage'},
    {kind:'turns',actorId:actor.id,boundary:'end',remaining:turnOwnerId===actor.id?2:1});
 }
 return {...actor,sourceScopedEffects:effects};
}
function retaliationEffect(actor:Combatant,weapon:WeaponAttack,targetId:string){
 return retaliationRow(actor,weapon)&&actor.sourceScopedEffects?.find(e=>e.ownerId===actor.id&&e.sourceId===retaliationSource(weapon)&&e.targetId===targetId&&e.option==='retaliation-damage'&&isValidScopedEffect(e));
}
export function attackRetaliationModifiers(actor:Combatant,weapon:WeaponAttack,targetId:string):NumericModifier[]{
 const effect=retaliationEffect(actor,weapon,targetId),row=retaliationRow(actor,weapon);
 return effect&&row?[{source:effect.sourceId,type:'circumstance',value:row.bonus}]:[];
}
export function consumeAttackRetaliation(actor:Combatant,weaponId:string,targetId:string):Combatant{
 const weapon=actor.weapons.find(w=>w.id===weaponId),effect=weapon&&retaliationEffect(actor,weapon,targetId);
 return effect?{...actor,sourceScopedEffects:actor.sourceScopedEffects!.filter(e=>e.id!==effect.id)}:actor;
}
