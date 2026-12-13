// Reporting only. Do not change census status or gameplay admission.
import {isExcludedBinding} from './implementation-runtime-catalogs.mjs';
const stages=['catalogued','code-linked','integrated'];
const norm=id=>typeof id==='string'?id.replace('#','/item:'):'';
const ordered=(a,b)=>String(a).localeCompare(String(b),'en',{numeric:true});
const stageOf=routes=>stages.filter(s=>routes.some(r=>r.stage===s)).at(-1)??'undiscovered';
const isDni=e=>e.suitability?.status==='DNI'||e.blockers?.includes('integrability:DNI');
const nameKey=name=>String(name??'').trim().toLowerCase().replace(/[’‘`]/g,"'").replace(/\s+/g,' ');
/** Index the actual generated report, including equipment and monster sources
 * outside its playable row denominator. Routes are scoped, never clause counts.
 * Candidates are explicitly kept apart from direct source matches. */
export function campaignImplementationCrosswalk(entries,playerReport,contentDni){
 if(!Array.isArray(playerReport.implementation?.bindings))return undefined;
 const excluded=new Set((contentDni?.entries??[]).filter(r=>r.status==='DNI').map(r=>norm(r.id)).filter(Boolean));
 const bySource=new Map();
 for(const b of playerReport.implementation.bindings){
  if(!b.sourceId||!b.route||!stages.includes(b.stage))throw Error('Invalid campaign implementation binding');
  const id=norm(b.sourceId);if(isExcludedBinding(id,excluded))continue;
  const routes=bySource.get(id)??new Map(),old=routes.get(b.route);
  if(!old||stages.indexOf(old.stage)<stages.indexOf(b.stage))routes.set(b.route,{route:b.route,stage:b.stage});
  bySource.set(id,routes);
 }
 const rowsBySource=new Map();
 for(const r of playerReport.rows??[])if(r.archiveSource?.id)rowsBySource.set(norm(r.archiveSource.id),r);
 const records=[];
 for(const e of entries){
  const id=norm(e.sourceId);
  const excludedOccurrence=isDni(e)||(id&&isExcludedBinding(id,excluded));
  if(excludedOccurrence){records.push({id:e.id,stage:'dni',identity:'excluded',routes:[]});continue;}
  const row=rowsBySource.get(id);
  // An explicit ID with contradictory player display identity is not credit.
  const conflict=!!row&&['spell','feat','feature'].includes(e.kind)&&nameKey(row.name)!==nameKey(e.name);
  // Parent-only creature catalogs describe a scoped equipment/weapon mode.
  // Never credit them as mechanics of the entire creature.
  const exactRoutes=id&&!conflict&&e.kind!=='enemy'?[...(bySource.get(id)?.values()??[])]:[];
  exactRoutes.sort((a,b)=>ordered(a.route,b.route));
  // Candidate-only routes: authored embedded action lookup, or a unique
  // archive source-review candidate with no acquired ID. Never substitute
  // another source for a conflicting explicit player identity.
  const actionId=e.kind==='ability'&&e.foundryAction?.id;
  const embedded=typeof actionId==='string'?actionId.replace(/\/(?!item:)([^/]+)$/,'/item:$1'):'';
  const reviewCandidate=!id&&e.sourceReview?.status==='unique-candidate'&&e.sourceReview.candidates?.length===1?norm(e.sourceReview.candidates[0].id):'';
  const candidateId=!conflict?(embedded&&embedded!==id?embedded:reviewCandidate):'';
  const candidateRoutes=candidateId&&!isExcludedBinding(candidateId,excluded)?[...(bySource.get(candidateId)?.values()??[])].sort((a,b)=>ordered(a.route,b.route)):[];
  records.push({id:e.id,stage:stageOf(exactRoutes),identity:conflict?'conflicting':id?'exact':'missing',sourceId:id||null,routes:exactRoutes,
   ...(candidateRoutes.length?{candidate:{sourceId:candidateId,stage:stageOf(candidateRoutes),routes:candidateRoutes}}:{})});
 }
 const byEntry=new Map(records.map(r=>[r.id,r]));
 const tally=rows=>{
  const out={total:rows.length,automated:0,partial:0,manual:0,dni:0,nonAutomated:0,integrated:0,codeLinked:0,catalogued:0,undiscovered:0,missingIdentity:0,conflictingIdentity:0,candidateOnly:0,automatedWithoutBinding:0};
  for(const e of rows){
   const r=byEntry.get(e.id);
   if(r.stage==='dni'){out.dni++;continue;}
   out[e.status]++;
   if(e.status==='automated'){if(r.stage==='undiscovered')out.automatedWithoutBinding++;continue;}
   out.nonAutomated++;
   if(r.stage==='integrated')out.integrated++;
   else if(r.stage==='code-linked')out.codeLinked++;
   else if(r.stage==='catalogued')out.catalogued++;
   else {out.undiscovered++;if(r.candidate)out.candidateOnly++;}
   if(r.identity==='missing')out.missingIdentity++;
   if(r.identity==='conflicting')out.conflictingIdentity++;
  }
  return out;
 };
 const grouped=key=>Object.fromEntries([...new Set(entries.map(key))].sort(ordered).map(k=>[k,tally(entries.filter(e=>key(e)===k))]));
 const roots=new Map();
 for(const e of entries){
  const r=byEntry.get(e.id);
  if(r.stage==='dni'||e.status==='automated')continue;
  // Unresolved identity groups are separate; a same-name label is not a
  // confirmed source or a unique unlock.
  const sourceId=r.identity==='exact'?r.sourceId:null;
  const k=JSON.stringify([e.kind,sourceId??null,sourceId?null:e.name]);
  const g=roots.get(k)??{kind:e.kind,sourceId,name:e.name,occurrences:0,manual:0,partial:0,integrated:0,codeLinked:0,catalogued:0,undiscovered:0,candidateOnly:0,firstSession:e.session,sessions:new Set(),blockers:new Set(),routes:new Set()};
  g.occurrences++;g[e.status]++;g[r.stage==='code-linked'?'codeLinked':r.stage]++;
  if(r.stage==='undiscovered'&&r.candidate)g.candidateOnly++;
  g.firstSession=Math.min(g.firstSession,e.session);g.sessions.add(e.session);
  for(const b of e.blockers??[])g.blockers.add(b);
  for(const b of r.routes)g.routes.add(b.route);
  roots.set(k,g);
 }
 const worklist=[...roots.values()].map(g=>({...g,sessions:[...g.sessions].sort((a,b)=>a-b),blockers:[...g.blockers].sort(),routes:[...g.routes].sort()})).sort((a,b)=>a.firstSession-b.firstSession||b.occurrences-a.occurrences||ordered(a.kind,b.kind)||ordered(a.name,b.name)||ordered(a.sourceId??'',b.sourceId??''));
 return {note:'Implementation stages are exact-source discovery among eligible non-automated occurrences, not new automation. Candidate-only and missing/conflicting identity are diagnostic subsets, not additive. Automated occurrences without discovery bindings remain automated; undiscovered does not mean missing implementation. Whole-enemy status never inherits child or parent-mode catalog credit.',total:tally(entries),byKind:grouped(e=>e.kind),bySession:grouped(e=>String(e.session)),worklist,entries:records};
}
