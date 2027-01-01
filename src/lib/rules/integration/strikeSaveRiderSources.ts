import riderData from '../../../data/compendium/reviewed-enemy-strike-save-riders.json';
import {lookupCreature} from '../../bestiary';
import {validateExplicitSaveOutcomes} from './spellSaveOutcomes';
import {parseStrikeSaveRider} from './strikeSaveRiderGrammar';
import raw from '../../../data/compendium/creatures.json';
import dni from '../../../data/compendium/content-dni.json';
import type {ConditionInstance,DegreeOfSuccess,SaveKey,SpellSaveOutcome} from '../../../types/pf2e';

/** Published passives of the form "a creature hit by this Strike
 * must attempt a save or gain these conditions". The grammar reads the pinned text;
 * a reviewed row covers wording it cannot, such as a cumulative penalty. */
export interface StrikeSaveRiderRow {
 root:string;item:string;name:string;level:number;text:string;traits:readonly string[];slug:string;
 weaponIds:readonly string[];save:SaveKey;dc:number;outcomes?:Readonly<Record<DegreeOfSuccess,SpellSaveOutcome>>;
 /** Omitted: any hit. */
 on?:'damage'|'critical';living?:true;
 failurePenalty?:{condition:'Loathsome Bite'|'Clumsy'|'Enfeebled'|'Stupefied'|'Drained';maximum:number};
 growth?:{condition:'Clumsy'|'Enfeebled'|'Stupefied'|'Drained';strike:string;maximum:number};
 /** Reviewed conditions a plain outcome table cannot say. `holds`: the attacker's grip, until the end of its next turn, with the DC to Escape. */
 grants?:Partial<Readonly<Record<DegreeOfSuccess,readonly RiderGrant[]>>>;
 /** A critical success protects from this creature's rider for so long. */
 immunitySeconds?:number;
 immunityOn?:'any'|'success';
 increaseExisting?:{condition:'Sickened'|'Stupefied';maximum:number};
 criticalHitValue?:{condition:'Stupefied'|'Clumsy'|'Enfeebled';value:number};
 /** The attacker chooses one of these with each Strike. */
 modes?:readonly RiderMode[];
 /** A failure rolls on the proteans' warpwave table. */
 warpwave?:true;
}
export type RiderGrant=Pick<ConditionInstance,'name'>&Partial<ConditionInstance>&{readonly holds?:true};
export interface RiderMode {readonly dc:number;readonly damage:{readonly formula:string;readonly type:string};readonly grants:Partial<Readonly<Record<DegreeOfSuccess,readonly RiderGrant[]>>>}
type Compact={id:string;level:number;abilities:readonly {name:string;slug?:string;action:string;actions:number|null;traits:readonly string[];text:string}[];
 strikes:readonly {id:string;isRanged:boolean;attackEffects:readonly string[]}[]};
const reviewed=riderData.records as unknown as readonly StrikeSaveRiderRow[];
const readRows=():StrikeSaveRiderRow[]=>(raw as unknown as readonly Compact[]).flatMap(c=>{
 if(reviewed.some(r=>r.root===c.id))return [];
 const found=c.abilities.flatMap(a=>{
  if(!a.slug||a.action!=='passive'||a.actions!==null||!a.text.includes('@Check['))return [];
  const strikes=c.strikes.filter(s=>s.attackEffects.includes(a.slug!));
  if(!strikes.length||dni.entries.some(e=>e.status==='DNI'&&(e.id===c.id||('root' in e&&e.root===c.id&&'ability' in e&&e.ability===a.name))))return [];
  const parsed=parseStrikeSaveRider(a.text);
  return parsed?[{root:c.id,item:c.id+'/rider:'+a.slug,name:a.name,level:c.level,text:a.text,traits:a.traits,slug:a.slug,weaponIds:strikes.map(s=>s.id),...parsed}]:[];
 });
 // One rider owner per creature; two would need an order between their saves.
 return found.length===1?found:[];
});
// Lazy: bestiary imports rule modules that import this one.
let parsedRows:StrikeSaveRiderRow[]|undefined;
const sourceRows=()=>parsedRows??=readRows();
/** Compact source proof only; safe during maneuver catalog initialization. */
export const sourceStrikeSaveRider=(root:string,weapon:string,effect:string)=>sourceRows().some(r=>r.root===root&&r.slug===effect&&r.weaponIds.includes(weapon));
let cache:Map<string,StrikeSaveRiderRow>|undefined;
const active=()=>cache??=new Map([...reviewed,...sourceRows()].filter(row=>{
 const source=lookupCreature(row.root);
 if(!source||source.level!==row.level||(row.failurePenalty
    ?row.outcomes!==undefined||!Number.isInteger(row.failurePenalty.maximum)||row.failurePenalty.maximum<2||row.failurePenalty.maximum>4
    :!row.grants&&!row.modes&&!row.warpwave&&validateExplicitSaveOutcomes(row.outcomes))||!['fortitude','reflex','will'].includes(row.save)||!Number.isSafeInteger(row.dc))return false;
 const abilities=source.abilities.filter(a=>a.name===row.name);
 const strikes=source.strikes.filter(s=>s.attackEffects.includes(row.slug));
 return abilities.length===1&&abilities[0].action==='passive'&&abilities[0].actions===null&&abilities[0].text===row.text&&abilities[0].slug===row.slug&&
  JSON.stringify(abilities[0].traits)===JSON.stringify(row.traits)&&row.text.includes('@Check['+row.save+'|dc:'+row.dc)&&
  strikes.length===row.weaponIds.length&&strikes.every(s=>row.weaponIds.includes(s.id)&&(!s.isRanged||!!row.growth||sourceStrikeSaveRider(row.root,s.id,row.slug))&&s.attackEffects.filter(x=>x===row.slug).length===1)&&
  (!row.growth||row.growth.strike==='melee'&&strikes.every(s=>!s.isRanged)||strikes.filter(s=>s.name.toLowerCase()===row.growth!.strike).length===1);
}).map(row=>[row.root,row] as const));
export const isPublishedStrikeSaveRiderRoot=(id:string)=>active().has(id);
export const publishedStrikeSaveRiderRow=(id:string)=>active().get(id);
