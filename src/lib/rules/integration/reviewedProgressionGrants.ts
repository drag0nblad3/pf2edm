import type { RuleIssue, RuleSource } from '../core/contracts';
import type { ReviewedGrantDocument, ReviewedGrantEdge, ReviewedGrantTarget } from '../core/reviewedGrantInventory';
import { validGrantPathOccurrence } from '../core/reviewedGrantInventory';
import { equalJson,isJson,isRecord } from '../core/predicates';
import { characterSourceRevision, classSourceFacts } from '../../characterSourceFacts';

/** Worker B's offline progression review. Its fingerprint is a source
 * identity, not an approval. Keep the exact non-rule path separate. */
export interface ProgressionReviewRow {
 readonly referenceId:string;
 readonly sourcePath:readonly ['system','items',string];
 readonly rawFingerprint:string;
 readonly raw:{readonly uuid:string;readonly level:number;readonly name?:string;readonly img?:string};
 readonly level:number;
 readonly target:ReviewedGrantTarget;
 readonly status:'progression-shape-review';
 readonly issues:readonly unknown[];
}
export interface ProgressionReviewPacket {
 readonly id:string;readonly revision:string;readonly fingerprint:string;
 readonly kind:'class'|'ancestry'|'heritage';
 readonly status:'progression-shape-review';
 readonly progression:readonly ProgressionReviewRow[];
 readonly issues:readonly unknown[];
 readonly inventoryComplete:false;
}
export interface ReviewedProgressionApproval {
 readonly documentId:string;readonly revision:string;readonly fingerprint:string;
 readonly reviewId:string;
 /** Exact reviewed rows including raw fingerprint, target and level. All
  * rows must be reviewed, not just the ones currently below actor level. */
 readonly rows:readonly {readonly referenceId:string;readonly rawFingerprint:string;readonly target:ReviewedGrantTarget;readonly level:number;readonly raw:ProgressionReviewRow['raw']}[];
}
const text=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const level=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=20;
const targetKey=(t:ReviewedGrantTarget)=>JSON.stringify([t.documentId,t.fingerprint,t.referenceId,t.identity]);
const validTarget=(t:unknown):t is ReviewedGrantTarget=>isRecord(t)&&Object.keys(t).length===4&&
 typeof t.documentId==='string'&&/^(class-features|ancestry-features|feats):[A-Za-z0-9]+$/.test(t.documentId)&&hash(t.fingerprint)&&
 text(t.referenceId)&&typeof t.identity==='string'&&['exact-id','reviewed-name','upstream-compiled-name'].includes(t.identity);
type Result={readonly edges:readonly ReviewedGrantEdge[];readonly issues:readonly RuleIssue[]};
/** Join B's source review to a separately supplied complete per-row
 * approval. Only the top-level class/ancestry/heritage schedule is handled;
 * no nested progression, grants from prose, implicit prerequisites or
 * compiler-generated review IDs. The caller must still approve the entire
 * root's other rule occurrences, suppression and native overlap. */
export function bindReviewedProgressionEdges(source:RuleSource,packet:ProgressionReviewPacket,approval:ReviewedProgressionApproval):Result{
 const fail=(code:string,message:string):Result=>({edges:[],issues:[{code,ruleId:source.id,message}]});
 const prefix=packet?.kind==='class'?'classes:':packet?.kind==='ancestry'?'ancestries:':packet?.kind==='heritage'?'heritages:':undefined;
 if(!prefix||!source.id.startsWith(prefix)||source.kind!==(packet.kind==='class'?'class':'ancestry')||
   packet.id!==source.id||packet.revision!==characterSourceRevision||packet.status!=='progression-shape-review'||packet.inventoryComplete!==false||
   !hash(packet.fingerprint)||!Array.isArray(packet.issues)||packet.issues.length||
   !Array.isArray(packet.progression)||packet.progression.length>4096||
   !approval||approval.documentId!==source.id||approval.revision!==packet.revision||approval.fingerprint!==packet.fingerprint||!text(approval.reviewId)||
   !Array.isArray(approval.rows)||approval.rows.length!==packet.progression.length)
  return fail('unreviewed-progression','Exact independently approved progression inventory required');
 // Existing compact class facts independently confirm the full top-level
 // schedule keys, raw references and levels without a second raw database.
 const native=packet.kind==='class'?classSourceFacts(source.name,source.id):undefined;
 if(packet.kind==='class'&&(!native||native.name!==source.name||native.grants.length!==packet.progression.length))
  return fail('incomplete-native-progression','Local pinned class schedule differs from compiler inventory');
 const seen=new Set<string>(),edges:ReviewedGrantEdge[]=[];
 for(const row of packet.progression){
  if(!row||row.status!=='progression-shape-review'||!Array.isArray(row.issues)||row.issues.length||
    !validGrantPathOccurrence(row.referenceId,source.id)||!Array.isArray(row.sourcePath)||row.sourcePath.length!==3||
    row.sourcePath[0]!=='system'||row.sourcePath[1]!=='items'||row.referenceId!==source.id+'/progression:'+row.sourcePath[2]||
    seen.has(row.referenceId)||!hash(row.rawFingerprint)||!level(row.level)||!isRecord(row.raw)||
    Object.keys(row.raw).some(k=>!['uuid','level','name','img'].includes(k))||!text(row.raw.uuid)||row.raw.level!==row.level||
    !validTarget(row.target)||row.target.referenceId!==row.referenceId)
   return fail('invalid-progression-row','Unsupported or malformed exact progression entry');
  const reviews=approval.rows.filter(a=>a?.referenceId===row.referenceId);
  if(reviews.length!==1||!validTarget(reviews[0].target)||reviews[0].rawFingerprint!==row.rawFingerprint||
    reviews[0].level!==row.level||targetKey(reviews[0].target)!==targetKey(row.target)||
    !isJson(reviews[0].raw)||!isJson(row.raw)||!equalJson(reviews[0].raw,row.raw))
   return fail('stale-progression-review','Independent progression row approval differs from source');
  if(native&&native.grants.filter(g=>g.key===row.sourcePath[2]&&g.level===row.level&&g.uuid===row.raw.uuid).length!==1)
   return fail('stale-native-progression','Local pinned class key, level or source reference mismatch');
  seen.add(row.referenceId);
  edges.push({occurrenceId:row.referenceId,sourcePath:['system','items',row.sourcePath[2]],rawFingerprint:row.rawFingerprint,
   minLevel:row.level,lifecycle:'derived-cascade-no-duplicates',target:{...row.target}});
 }
 return {edges:edges.sort((a,b)=>a.occurrenceId.localeCompare(b.occurrenceId)),issues:[]};
}
/** Merge the independently approved schedule into an already reviewed
 * document. The full document must have its own inventory approval;
 * binding progression alone cannot manufacture that authority. */
export function attachReviewedProgression(document:ReviewedGrantDocument,packet:ProgressionReviewPacket,approval:ReviewedProgressionApproval):
 {readonly document?:ReviewedGrantDocument;readonly issues:readonly RuleIssue[]}{
 if(document.inventoryComplete!==true||!text(document.reviewId)||document.revision!==packet.revision||document.fingerprint!==packet.fingerprint||
  document.edges.some(e=>e.sourcePath!==undefined))
  return {issues:[{code:'unreviewed-progression-root',ruleId:document.source.id,message:'Reviewed matching root without duplicate progression required'}]};
 const result=bindReviewedProgressionEdges(document.source,packet,approval);
 return result.issues.length?{issues:result.issues}:{document:{...document,edges:[...document.edges,...result.edges]},issues:[]};
}
