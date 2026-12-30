import dmInterpretedCatalog from '../../data/compendium/dm-interpreted.json';
import catalog from '../../data/compendium/content-dni.json';
import featsData from '../../data/compendium/feats.json';
import featLinks from '../../data/compendium/feats-source-links.json';
import spellsData from '../../data/compendium/spells.json';
import spellLinks from '../../data/compendium/spells-source-links.json';
import equipmentData from '../../data/compendium/equipment.json';
import {memoizeText,rulesNameKey as norm} from '../textKeys';

/** Do Not Implement suitability gate (AGENTS.md "Content suitability gate").
 * Player-facing pickers never offer DNI feats, spells, familiar abilities,
 * equipment, or unallowlisted rare content. Matching is by exact pinned source
 * ID, then by normalized published name, because legacy sheets may carry only a
 * display name. */
type Kind='feat'|'spell'|'familiar'|'equipment';
const kindOf=memoizeText((id):Kind|undefined=>{
 const pack=id.split(':')[0];
 return pack==='feats'||pack==='actions'?'feat':pack==='spells'?'spell':pack==='familiar-abilities'?'familiar':pack==='equipment'?'equipment':undefined;
});
const ids=new Set<string>();
const names:Record<Kind,Set<string>>={feat:new Set(),spell:new Set(),familiar:new Set(),equipment:new Set()};
const reasons=new Map<string,string>();
/** A reviewed embedded exclusion belongs to its pinned creature root, never
 * to every creature with a similar ability label. */
const embedded=new Set((catalog.entries as {root?:string;ability?:string;status:string}[]).filter(e=>e.status==='DNI'&&e.root&&e.ability).map(e=>JSON.stringify([e.root,norm(e.ability!)])));
export const isDniEmbeddedAbility=(root:string,name:string)=>embedded.has(JSON.stringify([root,norm(name)]));
/** A clause-level exclusion never disables the entire embedded ability. */
export const isDniAbilityClause=(root:string,ability:string,clause:string)=>catalog.clauseExclusions.some(e=>e.status==='DNI'&&e.root===root&&norm(e.ability)===norm(ability)&&e.clause===clause);
for(const e of (catalog as {entries:{id:string;name:string;reason:string;status:string}[]}).entries){
 const kind=kindOf(e.id);
 if(!kind||e.status!=='DNI')continue;
 ids.add(e.id);names[kind].add(norm(e.name));reasons.set(kind+':'+norm(e.name),e.reason);reasons.set(e.id,e.reason);
}
const rareAllowedEntries=(catalog as {rareAllowed?:{id:string;name:string;note:string}[]}).rareAllowed??[];
const rareAllowedIds=new Set(rareAllowedEntries.map(e=>e.id));
const rareAllowedNames:Record<Kind,Set<string>>={feat:new Set(),spell:new Set(),familiar:new Set(),equipment:new Set()};
for(const e of rareAllowedEntries){
 const kind=kindOf(e.id);
 if(kind)rareAllowedNames[kind].add(norm(e.name));
}
const rareIds=new Set<string>();
const rareNames:Record<Kind,Set<string>>={feat:new Set(),spell:new Set(),familiar:new Set(),equipment:new Set()};
function indexRare(
 kind:Kind,
 records:Record<string,{n:string;ra?:string;sourceId?:string}>,
 links:Readonly<Record<string,string>>,
 corrections?:Readonly<Record<string,{sourceId:string}>>,
){
 for(const [key,raw] of Object.entries(records)){
  if(raw.ra!=='rare')continue;
  const id=raw.sourceId??(corrections&&Object.hasOwn(corrections,key)?corrections[key]?.sourceId:undefined)??(Object.hasOwn(links,key)?links[key]:undefined);
  if(id&&!rareAllowedIds.has(id))rareIds.add(id);
  if(!id||!rareAllowedIds.has(id)){
   const n=norm(raw.n);
   if(!rareAllowedNames[kind].has(n))rareNames[kind].add(n);
  }
 }
}
indexRare('feat',featsData as unknown as Record<string,{n:string;ra?:string;sourceId?:string}>,featLinks.matches);
indexRare('spell',spellsData as unknown as Record<string,{n:string;ra?:string;sourceId?:string}>,spellLinks.matches,spellLinks.corrections as unknown as Record<string,{sourceId:string}>);
for(const raw of equipmentData as unknown as {id:string;n:string;ra?:string}[]){
 if(raw.ra!=='rare')continue;
 if(!rareAllowedIds.has(raw.id)){
  rareIds.add(raw.id);
  const n=norm(raw.n);
  if(!rareAllowedNames.equipment.has(n))rareNames.equipment.add(n);
 }
}

function isDni(kind:Kind,name:string|undefined,sourceIds:readonly (string|undefined)[]):boolean{
 let pinned=false;
 for(const id of sourceIds)if(typeof id==='string'&&kindOf(id)){
  if(ids.has(id)||rareIds.has(id))return true;
  pinned=true;
 }
 if(pinned)return false;
 return !!name&&(names[kind].has(norm(name))||rareNames[kind].has(norm(name)));
}
export const isDniFeat=(name:string|undefined,...sourceIds:(string|undefined)[])=>isDni('feat',name,sourceIds);
export const isDniSpell=(name:string|undefined,...sourceIds:(string|undefined)[])=>isDni('spell',name,sourceIds);
export const isDniFamiliarAbility=(name:string|undefined)=>isDni('familiar',name,[]);
export const isDniEquipment=(name:string|undefined,...sourceIds:(string|undefined)[])=>isDni('equipment',name,sourceIds);
/** Catalog reason code (e.g. narrative-communication, rare-default-dni), for player-facing notes. */
export function dniReason(kind:Kind,name:string,sourceId?:string):string|undefined{
 const explicit=(sourceId&&reasons.get(sourceId))||reasons.get(kind+':'+norm(name));
 if(explicit)return explicit;
 return isDni(kind,name,[sourceId])?'rare-default-dni':undefined;
}
function isDniCompendiumEntry(kind:'feat'|'spell'|'equipment',row:{n:string;sourceId?:string;ra?:string}):boolean{
 if((!!row.sourceId&&ids.has(row.sourceId))||names[kind].has(norm(row.n)))return true;
 if(row.ra==='rare')return !(row.sourceId?rareAllowedIds.has(row.sourceId):rareAllowedNames[kind].has(norm(row.n)));
 return (!!row.sourceId&&rareIds.has(row.sourceId))||rareNames[kind].has(norm(row.n));
}
/** Picker filter for compendium rows: either the pinned ID, the published name,
 * or unallowlisted rare rarity marks the row DNI. */
export const isDniCompendiumFeat=(f:{n:string;sourceId?:string;ra?:string})=>isDniCompendiumEntry('feat',f);
export const isDniCompendiumSpell=(s:{n:string;sourceId?:string;ra?:string})=>isDniCompendiumEntry('spell',s);
export const isDniCompendiumEquipment=(e:{n:string;id?:string;ra?:string})=>isDniCompendiumEntry('equipment',{n:e.n,sourceId:e.id,ra:e.ra});
/** Rare staves default to DNI until explicitly allowlisted. */
export const isDniCompendiumStaff=(s:{n:string;ra?:string})=>s.ra==='rare';

/** Keep the published ranks; excluded grants are absent, never substituted. */
export function withoutDniGrants<T extends Partial<Record<number,string>>>(gifts:T):T {
 return Object.fromEntries(Object.entries(gifts).filter(([,name])=>name&&!isDniSpell(name))) as T;
}

/** Separate narrative permission; the original DNI remains authoritative for the
 * compiler, combat and every ordinary campaign. Exact source and name required. */
export type InterpretationMechanic='notice'|'lie'|'impression'|'coerce'|'steal'|'plant';
export interface DmInterpretedEntry {id:string;name:string;guidance:string;status:'DM Interpreted';mechanic?:InterpretationMechanic}
const dmEntries=new Map<string,DmInterpretedEntry>();
for(const row of dmInterpretedCatalog as DmInterpretedEntry[]){
 if(row.status==='DM Interpreted'&&ids.has(row.id)&&/^(feats|spells):/.test(row.id))
  dmEntries.set(row.id,{id:row.id,name:row.name,guidance:row.guidance,...(row.mechanic?{mechanic:row.mechanic}:{}),status:'DM Interpreted'});
}
export function dmInterpretedEntry(sourceId:string|undefined,name?:string):DmInterpretedEntry|undefined{
 const e=sourceId?dmEntries.get(sourceId):undefined;
 return e&&(!name||norm(e.name)===norm(name))&&!rareIds.has(e.id)?e:undefined;
}
export const listDmInterpreted=()=>[...dmEntries.values()].filter(e=>!rareIds.has(e.id));
