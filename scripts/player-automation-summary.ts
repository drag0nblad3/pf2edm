import {assessMechanicalDependencies} from '../src/lib/rules/diagnostics/coverageFromInventory';
import type {SourceKind} from '../src/lib/rules/diagnostics/coverage';
export const statuses=['engine','legacy','partial','manual','unimplemented','unverified'] as const;
export type Status=typeof statuses[number];
export type Evidence={kind:string;name:string;source:string;status:Status;path:string;marker:string;note:string;test?:string;testMarker?:string;mechanicalRequirements?:{rules:string[];reviewed:boolean}};
export type Row={id:string;kind:string;name:string;source:string;sourceDigest?:string;level?:number;category:string;groups:string[];signals:string[];status:Status;review?:Evidence;verification:string};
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
