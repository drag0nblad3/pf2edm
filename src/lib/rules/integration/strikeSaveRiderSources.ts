import riderData from '../../../data/compendium/reviewed-enemy-strike-save-riders.json';
import {lookupCreature} from '../../bestiary';
import {validateExplicitSaveOutcomes} from './spellSaveOutcomes';
import type {DegreeOfSuccess,SaveKey,SpellSaveOutcome} from '../../../types/pf2e';

/** Reviewed published passives of the form "a creature hit by this Strike
 * must attempt a save or gain these conditions". Rows bind the exact source text to a
 * four-degree outcome table or a cumulative penalty on failed saves. */
export interface StrikeSaveRiderRow {
 root:string;item:string;name:string;level:number;text:string;traits:readonly string[];slug:string;
 weaponIds:readonly string[];save:SaveKey;dc:number;outcomes?:Readonly<Record<DegreeOfSuccess,SpellSaveOutcome>>;
 failurePenalty?:{condition:'Loathsome Bite';maximum:number};
}
const rows=riderData.records as unknown as readonly StrikeSaveRiderRow[];
// Lazy: bestiary imports rule modules that import this one.
let cache:Map<string,StrikeSaveRiderRow>|undefined;
const active=()=>cache??=new Map(rows.filter(row=>{
 const source=lookupCreature(row.root);
 if(!source||source.level!==row.level||(row.failurePenalty
    ?row.outcomes!==undefined||row.failurePenalty.condition!=='Loathsome Bite'||row.failurePenalty.maximum!==3
    :validateExplicitSaveOutcomes(row.outcomes))||!['fortitude','reflex','will'].includes(row.save)||!Number.isSafeInteger(row.dc))return false;
 const abilities=source.abilities.filter(a=>a.name===row.name);
 const strikes=source.strikes.filter(s=>s.attackEffects.includes(row.slug));
 return abilities.length===1&&abilities[0].action==='passive'&&abilities[0].actions===null&&abilities[0].text===row.text&&abilities[0].slug===row.slug&&
  JSON.stringify(abilities[0].traits)===JSON.stringify(row.traits)&&row.text.includes('@Check['+row.save+'|dc:'+row.dc)&&
  strikes.length===row.weaponIds.length&&strikes.every(s=>row.weaponIds.includes(s.id)&&!s.isRanged&&s.attackEffects.length===1);
}).map(row=>[row.root,row] as const));
export const isPublishedStrikeSaveRiderRoot=(id:string)=>active().has(id);
export const publishedStrikeSaveRiderRow=(id:string)=>active().get(id);
