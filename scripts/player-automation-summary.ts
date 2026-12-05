import {createHash} from 'node:crypto';
import {assessMechanicalDependencies} from '../src/lib/rules/diagnostics/coverageFromInventory';
import type {SourceKind} from '../src/lib/rules/diagnostics/coverage';
export const statuses=['engine','legacy','partial','manual','unimplemented','unverified'] as const;
export type Status=typeof statuses[number];
export type Evidence={kind:string;name:string;source:string;status:Status;path:string;marker:string;note:string;test?:string;testMarker?:string;mechanicalRequirements?:{rules:string[];reviewed:boolean}};
export type ArchiveSourceIdentity={id:string;revision:string;digest:string};
export type ArchivedRoot={id:string;pack:string;type:string;parentId:string|null;name?:string;publication?:{title?:string;remaster?:boolean};system?:{level?:{value?:number};traits?:{value?:string[]};[key:string]:unknown};[key:string]:unknown};
export type Row={id:string;kind:string;name:string;source:string;sourceDigest?:string;archiveSource?:ArchiveSourceIdentity;level?:number;category:string;groups:string[];signals:string[];status:Status;review?:Evidence;verification:string};
/** Metadata and generic fallback are not evidence that every alternate execution route fails. */
export function classify(signals:string[],review?:Evidence,suggested?:Status):Status{
  if(review){
    if(!statuses.includes(review.status))throw Error('Invalid evidence status');
    if((review.status==='engine'||review.status==='legacy')&&!review.test)throw Error('Whole-entry review requires test reference');
    return review.status;
  }
  if(suggested==='partial'&&(signals.includes('structured-dedication')||signals.includes('registered-stance')||signals.includes('scoped-spell-evidence')))return 'partial';
  return 'unverified';
}
function grouped(rows:Row[],keys:(r:Row)=>string[]){
  const map=new Map<string,{group:string;total:number;counts:Record<Status,number>}>();
  for(const row of rows)for(const group of new Set(keys(row))){
    if(!map.has(group))map.set(group,{group,total:0,counts:Object.fromEntries(statuses.map(s=>[s,0])) as Record<Status,number>});
    const x=map.get(group)!;x.total++;x.counts[row.status]++;
  }
  return [...map.values()].sort((a,b)=>a.group.localeCompare(b.group,'en'));
}
export function summarize(rows:Row[]){
  const playable=rows.filter(r=>r.kind!=='archive'),archive=rows.filter(r=>r.kind==='archive');
  const signals:Record<string,number>={};
  for(const row of playable)for(const signal of new Set(row.signals))signals[signal]=(signals[signal]??0)+1;
  return {byCategory:grouped(playable,r=>['All playable',r.kind+'/'+r.category]),byGroup:grouped(playable,r=>r.groups.map(g=>r.category+'/'+g)),archive:grouped(archive,r=>['All archive roots',r.category]),signals};
}

/** Independent mechanical planning view. A reviewed runtime marker is not
 * a complete mechanical review: declarations carry their own completeness. */
export function summarizeMechanicalDependencies(rows:readonly Row[]){
 const inventory=rows.map(row=>{
  const kind:SourceKind=row.kind==='feat'?'feat':row.kind==='spell'?'spell':row.kind==='familiar'?'familiar-ability':row.category==='class-features'?'class-feature':'ancestry';
  return {key:row.id,kind,level:row.level};
 });
 const evidence=new Map(rows.flatMap(row=>{
  const declaration=row.review?.mechanicalRequirements;
  if(!declaration)return [];
  if(!Array.isArray(declaration.rules)||!declaration.rules.every(id=>typeof id==='string'&&id.trim())||typeof declaration.reviewed!=='boolean')throw Error('Invalid mechanical requirements: '+row.id);
  return [[row.id,{requiredRules:declaration.rules,reviewed:declaration.reviewed}] as const];
 }));
 return assessMechanicalDependencies(inventory,evidence);
}


const fingerprint=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
/** Compact snapshots can remain identical when archived structured mechanics
 * change. Use an exact source ID, not a name candidate, and include the
 * complete verified raw root (including prose and nested rule fields).
 * Revision is recorded independently so an unchanged root is not a direct
 * source edit just because another root was updated in a new archive. */
export function exactPlayerSourceFingerprint(
 display:{sourceId?:string;n?:string;src?:string;rm?:number;l?:number;r?:number},pack:'feats'|'spells',
 roots:ReadonlyMap<string,ArchivedRoot>,revision:string
):Pick<Row,'sourceDigest'|'archiveSource'>{
 const compact=fingerprint(display);
 if(!display.sourceId)return {sourceDigest:compact};
 const raw=roots.get(display.sourceId);
 if(!raw||raw.id!==display.sourceId||raw.pack!==pack||
  raw.type!==(pack==='feats'?'feat':'spell')||raw.parentId!==null||
  !raw.id.startsWith(pack+':'))throw Error('Invalid exact player source '+display.sourceId);
 // Independently check identity metadata against the original source rather
 // than trusting the link index to be correct merely because its ID exists.
 const sourceLevel=pack==='spells'&&raw.system?.traits?.value?.includes('cantrip')?0:
  raw.system?.level?.value??(pack==='feats'?0:1);
 const displayLevel=pack==='feats'?display.l:display.r;
 if(typeof display.n!=='string'||display.n!==raw.name||typeof display.src!=='string'||display.src!==raw.publication?.title||
  display.rm!==Number(raw.publication?.remaster??false)||displayLevel!==sourceLevel)throw Error('Invalid exact player source metadata '+display.sourceId);
 const digest=fingerprint(raw);
 return {sourceDigest:fingerprint([compact,raw.id,digest]),archiveSource:{id:raw.id,revision,digest}};
}


/** Prove the catalog lookup consumed the same projection recorded by the
 * inventory. This is not proof that downstream action materialization or
 * source ownership honors the archive identity. */
export function playerLookupEvidence(row:Row,display:{n:string;src:string;sourceId?:string}):string[]{
 if(display.n!==row.name||display.src!==row.source||!row.sourceDigest)throw Error('Catalog lookup mismatch '+row.id);
 const digest=fingerprint(display);
 if(row.archiveSource){
  if(display.sourceId!==row.archiveSource.id||
   fingerprint([digest,row.archiveSource.id,row.archiveSource.digest])!==row.sourceDigest)throw Error('Exact catalog identity mismatch '+row.id);
  return ['catalog-exact-archive-identity','catalog-projection-fingerprint'];
 }
 if(display.sourceId||digest!==row.sourceDigest)throw Error('Unlinked catalog fingerprint mismatch '+row.id);
 return ['catalog-name-book-identity','catalog-projection-fingerprint','archive-identity-unverified'];
}
