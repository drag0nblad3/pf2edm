export type Freshness='changed'|'never'|'stale'|'fresh';
export type Fingerprint={source:string;direct:string};
export type Assessment={source:string;direct:string;shared:string;day:string;outcome:string;checks:string[];detail?:string};
export type State={version:1;inventory:Record<string,Fingerprint>;pending:string[];shared:string;items:Record<string,Assessment>};
export type Candidate={id:string;fingerprint:Fingerprint;priority:number};
export const emptyState=():State=>({version:1,inventory:{},pending:[],shared:'',items:{}});
export function freshness(item:Assessment|undefined,fingerprint:Fingerprint,shared:string,day:string,forced=false):Freshness{
 if(forced)return 'changed';
 if(!item)return 'never';
 if(item.source!==fingerprint.source||item.direct!==fingerprint.direct)return 'changed';
 if(item.shared!==shared||(Date.parse(day)-Date.parse(item.day))/86400000>=30)return 'stale';
 return 'fresh';
}
export function planBatch(candidates:Candidate[],state:State,shared:string,day:string,mode:'push'|'schedule',limit:number){
 if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid batch limit');
 const pending=new Set(state.pending);
 for(const c of candidates){
  const prior=state.inventory[c.id];
  if(prior?(prior.source!==c.fingerprint.source||prior.direct!==c.fingerprint.direct):Object.keys(state.inventory).length>0)pending.add(c.id);
 }
 const classified=candidates.map(c=>({...c,freshness:freshness(state.items[c.id],c.fingerprint,shared,day,pending.has(c.id))}));
 const cmp=(a:Candidate,b:Candidate)=>a.priority-b.priority||a.id.localeCompare(b.id,'en');
 const changed=classified.filter(c=>c.freshness==='changed').sort((a,b)=>
  (state.items[a.id]?.day??'').localeCompare(state.items[b.id]?.day??'')||cmp(a,b));
 const chosen=changed.slice(0,limit);
 if(mode==='schedule'||Object.keys(state.inventory).length===0){
  const never=classified.filter(c=>c.freshness==='never').sort(cmp);
  const stale=classified.filter(c=>c.freshness==='stale').sort((a,b)=>
   state.items[a.id].day.localeCompare(state.items[b.id].day)||cmp(a,b));
  // Separate lanes avoid starving previously tested items or the untouched inventory.
  while(chosen.length<limit&&(never.length||stale.length)){
   if(never.length&&chosen.length<limit)chosen.push(never.shift()!);
   if(stale.length&&chosen.length<limit)chosen.push(stale.shift()!);
  }
 }
 return {chosen,classified,pending:[...pending].filter(id=>candidates.some(c=>c.id===id)).sort()};
}
export const requiredDimensions=['acquisition','eligibility','cost','resolution','degrees','duration','ownership','negative','persistence','variants','interactions'] as const;
export type FullCase={id:string;sourceDigest:string;archiveSourceId:string;archiveDigest:string;coverage:'scoped'|'whole';test:string;dependencies:string[];review:string;dimensions:Record<string,string>};
export function validateFullCase(c:FullCase){
 if(!c.id||!/^[a-f0-9]{64}$/.test(c.sourceDigest)||!/^[a-f0-9]{64}$/.test(c.archiveDigest)||typeof c.archiveSourceId!=='string'||!c.archiveSourceId.includes(':')||!['scoped','whole'].includes(c.coverage)||!/^tests\/player-verification\/[a-z0-9_-]+\.test\.ts$/.test(c.test)||!c.review?.trim()||!Array.isArray(c.dependencies)||!c.dependencies.length||c.dependencies.some(p=>!/^src\/[\w./-]+$/.test(p)||p.split('/').includes('..')))throw Error('Invalid full case '+c.id);
 for(const d of requiredDimensions)if(typeof c.dimensions?.[d]!=='string'||!c.dimensions[d].trim())throw Error('Missing dimension '+d+' for '+c.id);
}


/** Direct invalidation is driven by declared concept identities, never by
 * guessing mechanics from a source name or trait. Unknown concepts are
 * retained so introducing a definition later changes the stamp. Shared
 * invalidation remains the conservative fallback for undeclared dependencies. */
export function declaredConceptStamp<T>(ids:readonly string[],lookup:(id:string)=>T|undefined){
 return [...new Set(ids)].sort().map(id=>[id,lookup(id)??null] as const);
}


/** A dedicated test can still be a bounded mechanical slice. Match both
 * the reviewed raw archive record and the playable projection; never promote
 * a scoped pass to a whole-entry pass merely because the suite is unique. */
export function dedicatedCaseDisposition(c:FullCase,sourceDigest:string,archiveSource?:{id:string;digest:string}){
 if(!archiveSource||c.sourceDigest!==sourceDigest||c.archiveSourceId!==archiveSource.id||c.archiveDigest!==archiveSource.digest)return 'source-review-required';
 return c.coverage==='whole'?'reviewed-case-pass':'dedicated-scoped-pass-needs-case';
}
