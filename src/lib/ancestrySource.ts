import source from '../data/compendium/ancestry-source.json';
import type { AttributeKey, VisionType } from '../types/pf2e';

export interface SourceRule {
 key: string;
 selector?: string;
 path?: string;
 mode?: string;
 value?: unknown;
 predicate?: unknown[];
 [key: string]: unknown;
}
export interface AncestrySourceEntry {
 id: string;
 name: string;
 type: 'ancestry' | 'heritage';
 system: {
  publication: {license:string;remaster:boolean;title:string};
  description: {value:string};
  traits: {rarity:string;value:string[]};
  rules: SourceRule[];
  ancestry?: {name:string;slug:string;uuid:string}|null;
  hp?: number;
  speed?: number;
  vision?: string;
  boosts?: Record<string,{value:AttributeKey[]}>;
  flaws?: Record<string,{value:AttributeKey[]}>;
  languages?: {value:string[];custom?:string};
  additionalLanguages?: {count:number;value:string[];custom?:string};
  size?: string;
  reach?: number;
  hands?: number;
  items?: Record<string,unknown>;
 };
}
const data=source as unknown as {format:1;revision:string;coverage:string;entries:Record<string,AncestrySourceEntry>};
export const ancestrySourceCoverage=data.coverage;
export const ancestrySourceEntries=Object.values(data.entries);
const norm=(name:string)=>name.trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s*\(half (?:elf|orc)\)$/,'');
export function sourceAncestry(name:string) {
 const n=norm(name);
 return ancestrySourceEntries.find(e=>e.type==='ancestry'&&norm(e.name)===n);
}
export function sourceHeritage(ancestry:string,heritage:string) {
 return ancestrySourceEntries.find(e=>e.type==='heritage'&&norm(e.name)===norm(heritage)&&(e.system.ancestry===null||norm(e.system.ancestry?.name??'')===norm(ancestry)));
}
export function sourceHeritages(ancestry:string) {
 return ancestrySourceEntries.filter(e=>e.type==='heritage'&&(e.system.ancestry===null||norm(e.system.ancestry?.name??'')===norm(ancestry)));
}
export function sourceVision(vision?:string):VisionType|undefined {
 return vision==='darkvision'?'darkvision':vision==='low-light-vision'?'low-light':vision==='normal'?'normal':undefined;
}
export function sourceStartingLanguages(ancestry:string):string[]|undefined {
 const languages=sourceAncestry(ancestry)?.system.languages?.value;
 if(!languages)return undefined;
 return [...languages.filter(l=>l==='common'),...languages.filter(l=>l!=='common')].map(l=>l.split('-').map(v=>v.charAt(0).toUpperCase()+v.slice(1)).join(' '));
}
export function sourceBoostProfile(e:AncestrySourceEntry) {
 const boosts=Object.values(e.system.boosts??{}).map(x=>x.value).filter(x=>x.length);
 const flaws=Object.values(e.system.flaws??{}).map(x=>x.value).filter(x=>x.length);
 if(boosts.some(x=>x.length!==1&&x.length!==6)||flaws.length>1||flaws.some(x=>x.length!==1))return undefined;
 return {fixedBoosts:boosts.filter(x=>x.length===1).map(x=>x[0]),freeBoosts:boosts.filter(x=>x.length===6).length,flaw:flaws[0]?.[0]};
}
export function sourceAncestryHpOverride(e:AncestrySourceEntry):number|undefined {
 const r=e.system.rules.find(r=>r.key==='ActiveEffectLike'&&r.mode==='override'&&r.path==='system.attributes.ancestryhp'&&!r.predicate?.length&&typeof r.value==='number');
 return typeof r?.value==='number'?r.value:undefined;
}
export function sourceRuleText(e:AncestrySourceEntry):string {
 return e.system.description.value.replace(/@UUID\[[^\]]*\]\{([^}]+)\}/g,'$1').replace(/@UUID\[[^\]]*\]/g,'[rules reference]').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
}
