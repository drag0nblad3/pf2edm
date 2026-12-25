import type {CharacterSheet} from '../../../types/pf2e';
import {DOMAIN_INITIAL_SPELLS} from '../progression/domainSpells';
import inventory from '../../../data/compendium/owned-rule-inventory.json';

/** Splinter Faith (cleric 1): four domains of the character's own choosing replace the deity's. At most one is on neither of the deity's lists. */
export const SPLINTER_FAITH='feats:dGFQvkDRmyvvf4IQ';
type Deity=typeof inventory.deities[number];
const deityById=(id:string):Deity|undefined=>inventory.deities.find(d=>d.id===id);
const splinterRecord=(pc:Pick<CharacterSheet,'feats'>)=>pc.feats.find(f=>f.publishedFeatSourceId===SPLINTER_FAITH&&!!f.slot);
export const ownsSplinterFaith=(pc:Pick<CharacterSheet,'feats'|'className'>)=>pc.className==='Cleric'&&!!splinterRecord(pc);
const listed=(d:Deity)=>[...new Set([...d.domains,...d.alternateDomains])];
export const splinterChoice=(option:string|undefined)=>(option??'').split(', ').filter(Boolean);
/** Domains still open for one of the four, given the others. */
export function splinterOptions(deityId:string,others:readonly string[]):string[]{
 const d=deityById(deityId);if(!d)return [];
 const own=listed(d),outside=others.some(o=>!own.includes(o));
 return [...own,...(outside?[]:Object.keys(DOMAIN_INITIAL_SPELLS).filter(x=>!own.includes(x)).sort())].filter(x=>!others.includes(x)&&DOMAIN_INITIAL_SPELLS[x]);
}
function chosenFour(pc:Pick<CharacterSheet,'feats'|'className'>,d:Deity):string[]|undefined{
 const four=ownsSplinterFaith(pc)?splinterChoice(splinterRecord(pc)!.extra):[];
 return four.length===4&&four.every((x,i)=>splinterOptions(d.id,four.filter((_,j)=>j!==i)).includes(x))?four:undefined;
}
/** The deity's domains and alternate domains as this character holds them. */
export function heldDomains(pc:Pick<CharacterSheet,'feats'|'className'>,d:Deity):{domains:readonly string[];alternateDomains:readonly string[]}{
 const four=chosenFour(pc,d);
 return four?{domains:four,alternateDomains:listed(d).filter(x=>!four.includes(x))}:d;
}
export const heldDomainsOf=(pc:Pick<CharacterSheet,'feats'|'className'>,deityId:string)=>{const d=deityById(deityId);return d&&heldDomains(pc,d);};
/** A spell of the one domain on neither list is cast one rank lower. */
export const splinteredDomain=(pc:Pick<CharacterSheet,'feats'|'className'>,deityId:string,domain:string)=>{const d=deityById(deityId);return !!d&&!listed(d).includes(domain)&&!!chosenFour(pc,d)?.includes(domain);};
/** The choice made while building; an incomplete or impossible one is not recorded. */
export function withSplinterFaith(pc:CharacterSheet,deityId:string,option:string|undefined):CharacterSheet{
 const record=splinterRecord(pc),d=deityById(deityId);if(!record||!d||!option)return pc;
 const next={...pc,feats:pc.feats.map(f=>f.id===record.id?{...f,extra:option}:f)};
 return chosenFour(next,d)?next:pc;
}
