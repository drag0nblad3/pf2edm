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
