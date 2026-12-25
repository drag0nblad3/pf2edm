import type {CompendiumSpell} from '../pf2eRulesCompendium';
import type {Program} from '../../data/compendium/primitive-spell-actions.json';
import programs from '../../data/compendium/primitive-spell-actions.json';
import {spellAtCost} from './actionCasts';

/** A psychic casts some common cantrips as psi cantrips, and can amp any of them.
 * Each such form is its own program, "Daze (Psi)" or "Daze (Amp)", kept beside
 * the ordinary cantrip's under the same source id with the form after a #. */
export type PsiForm='psi'|'amp'|'beacon';
const SUFFIX=/ \((Psi|Amp|Homing Beacon)\)$/;
/** The cantrip a form belongs to; any other name is unchanged. */
export const psiCantripName=(name:string):string=>name.replace(SUFFIX,'');
export const psiFormOf=(sourceId:string|undefined):PsiForm|undefined=>{const form=sourceId?.split('#')[1];return form==='psi'||form==='amp'||form==='beacon'?form:undefined;};
const rows=new Map<string,Program>(programs.records.filter(r=>psiFormOf(r.sourceId)).map(r=>[r.name.toLowerCase(),r]));
/** Whether a program belongs to a psychic's own cantrip and not to a spell list. */
export const isPsiProgram=(row:Pick<Program,'sourceId'|'cantrip'|'focus'|'traditions'|'traits'>):boolean=>row.cantrip&&!row.focus&&(!!psiFormOf(row.sourceId)||row.traditions.length===0&&row.traits.includes('psychic'));
const cache=new Map<string,CompendiumSpell|null>();
/** The published cantrip as one of its psi forms reads, damage at every rank included. */
export function psiFormHit(name:string,ordinary:(name:string)=>CompendiumSpell|undefined):CompendiumSpell|null{
 const key=name.trim().toLowerCase(),row=rows.get(key);
 if(!row)return null;
 const known=cache.get(key);if(known!==undefined)return known;
 const base=ordinary(psiCantripName(row.name));
 if(!base)return null;
 const at=(rank:number)=>{
  const profile=row.profiles[String(rank)],steps=Array.isArray(profile)?profile:Object.values(profile.alternatives)[0];
  return spellAtCost(base,{cost:row.cost,rangeFt:row.rangeFt,target:row.target,targetText:row.targetText,traits:row.traits,...(row.area?{area:row.area}:{}),profiles:{[String(rank)]:steps}},rank);
 };
 const first=at(1);
 const fixed=Object.fromEntries(Array.from({length:9},(_,i)=>{const rank=i+2;return [String(rank),Object.fromEntries((at(rank).dm??[]).map((d,j)=>[String(j),d.f]))];}));
 const hit:CompendiumSpell={...first,n:row.name,sourceId:row.sourceId,...(row.rangeText!==undefined?{rng:row.rangeText}:{}),d:`${base.d}\n${psiFormOf(row.sourceId)!=='psi'?'Amp (1 Focus Point)':'Psi cantrip'}: ${row.psiText??''}`,...(first.dm?.length?{hi:{fixed}}:{})};
 cache.set(key,hit);
 return hit;
}
