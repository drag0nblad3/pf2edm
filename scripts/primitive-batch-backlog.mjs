// Whole-source work queue, not another interpreter. Count exact records AND
// review groups; keep evidence lanes distinct. No source is auto-approved.
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import fs from 'node:fs';
import readline from 'node:readline';
import path from 'node:path';
const degrees=['criticalFailure','failure','success','criticalSuccess'];
// Mechanical availability is not leaf binding or source approval. Keep this
// audit map synchronized with the native owner/entry points below; never
// classify a reusable mechanic as a missing algorithm just because the
// translation contract or whole-action gateway is not connected yet.
const nativeLeaves=new Set(['vitality.healing','condition.apply','check.save','damage.apply','context.predicate']);
const reusableOperations=new Map([
 ['damage.persistent','saveOutcomeSettlement / persistentDamage'],
 ['damage.scale-owning','bindReviewedPrimitiveSaveProfile / composeSaveBatch'],
 ['effect.immunity-window','grantTemporaryImmunityFromTemplate'],
 ['effect.remove-owning','settleReviewedCompiledExpiry'],
 ['restriction.apply','native action eligibility / condition recovery'],
]);
const mechanicalTypes=new Set(['spell','feat','action','ability','melee','affliction','effect','condition']);
const isLow=row=>Number.isSafeInteger(row.priorityLevel)?row.priorityLevel<=6:Number.isSafeInteger(row.level)&&row.level<=(row.type==='spell'?3:6);
export function makeContentBacklog(){
 const batches=new Map(),groups=new Map(),roleEvidence=new Map(),counts={records:0,lowRecords:0,lowGroups:0,lowGroupsWithCandidates:0,lowGroupsWithCompleteProse:0,lowGroupsWithBoundedSyntax:0,lowGroupsWithNativeLeafShape:0,completeOutcomeBlocks:0,structurallyLinkedOutcomeBlocks:0};
 function add(row){
  if(!mechanicalTypes.has(row.type)&&row.canonicalDefinition!==true)return;
  counts.records++;
  if(!isLow(row))return;
  counts.lowRecords++;
  const group=row.reviewKey||row.id;
  if(!groups.has(group))groups.set(group,{id:group,types:new Set(),members:[],reasons:new Set(),candidate:false,completeProse:true,syntax:true,nativeShape:true});
  const g=groups.get(group);g.types.add(row.type);g.members.push(...(row.canonicalAliases??[{id:row.id,name:row.name,type:row.type,level:row.level,priorityLevel:row.priorityLevel,sourceFingerprint:row.sourceFingerprint}]));
  // Source declarations are evidence lanes, not inferred prose roles or
  // executable entry points. A record may contribute to more than one lane.
  const lanes=new Set();
  const actionType=row.operations?.find(o=>o.evidence==='system.actionType/actions/time')?.input?.actionType;
  if(row.type==='spell')lanes.add('spell-cast-declaration');
  if(row.type==='melee')lanes.add('strike-declaration');
  if(['condition','effect','affliction'].includes(row.type))lanes.add('state-definition');
  if(['passive','reaction','action','free'].includes(actionType))lanes.add('declared-'+actionType);
  if(!lanes.size)lanes.add('role-unclassified');
  if(row.structuredRuleReview?.length)lanes.add('structured-rule-evidence');
  if(row.profiles?.some(p=>p.status==='structured-candidate'))lanes.add('materialized-profile-evidence');
  const reasons=new Set();
  const addReason=(lane,key)=>{
   // The old raw diagnostic has overlapping evidence reasons. In the
   // canonical working queue retain one unresolved-prose task, not a
   // second review task for the same span.
   if(row.canonicalDefinition===true&&lane==='review'&&key==='unresolved-source-span')return;
   reasons.add(lane+':'+key);
  };
  const inspect=(steps,linked=false)=>{
   const plan=compilePrimitiveSteps(steps);
   for(const i of plan.issues)addReason('compile',i.primitive+'/'+i.code);
   if(plan.issues.length)g.syntax=false;
   const operations=[...plan.operations,...plan.schedules.flatMap(s=>s.operations)];
   for(const o of operations){
    if(!nativeLeaves.has(o.type)){addReason(reusableOperations.has(o.type)?'reuse-adapter':'unclassified-operation',o.type);g.nativeShape=false;}
    if(o.data?.producerId){
     const producer=operations.find(p=>p.id===o.data.producerId);
     if(o.type==='damage.apply'&&o.data.scale==='basic-save-degree'&&producer?.type==='check.save'&&producer.data.basic===true&&producer.scope===o.scope)addReason('review','finite-degree-authority');
     else if(o.type==='vitality.healing'&&['damage','hp-lost'].includes(o.data.valueOutput)&&producer?.type==='damage.apply'&&!producer.data.scale&&(producer.scope===o.scope||producer.scope==='target'&&o.scope==='action'))addReason('review','prior-native-amount-authority');
     else{addReason('binding','prior-value-edge');g.nativeShape=false;}
    }
    if(o.data?.actor==='each-recipient'||o.data?.recipient==='each-recipient'){
     if(['check.save','condition.apply','vitality.healing','damage.apply','context.predicate'].includes(o.type)){
      addReason('review','independent-target-fanout-authority');
      if(o.type==='damage.apply')addReason('review','shared-or-independent-roll-policy');
     }
     else{addReason('reuse-adapter','shared-or-individual-packet-batch');g.nativeShape=false;}
    }
   }
   for(const s of plan.schedules){lanes.add('scheduled-composition-evidence');addReason('reuse-adapter','scheduled-composition');g.nativeShape=false;}
   for(const d of plan.declarations){
    addReason('declaration',d.type);
    if(d.type!=='activation-cost'||d.data.kind!=='actions'||d.data.action!==null)g.nativeShape=false;
   }
   if(linked)addReason('review','cross-clause-check-owner');
   return plan;
  };
  const cr=row.compositionReview??{};
  let candidateCount=0,unresolved=0,mechanical=false;
  for(const l of cr.layers??[]){
   for(let index=0;index<l.segments.length;index++){
    const s=l.segments[index],clauses=[...(s.clauses??[]),...Object.values(s.branches??{}).flat()];
    candidateCount+=clauses.length;unresolved+=(s.unresolved??[]).length;
    // Count potential grouping wins, without treating adjacency as authority.
    const next=l.segments[index+1];
    const producer=s.clauses?.length===1?s.clauses[0].steps:undefined;
    const link=l.sourceLayer==='base'&&s.kind==='ordinary'&&s.section===null&&s.heightened===null&&s.list===null&&!s.unresolved?.length&&
      next?.kind==='outcomes'&&next.separatorBefore!==true&&next.section===null&&next.heightened===null&&next.list===null&&!next.unresolved?.length&&
      producer?.length===1&&producer[0].primitive==='check.roll'&&producer[0].input?.kind==='save'&&producer[0].input?.basic!==true&&
      degrees.every(d=>next.branches?.[d]?.length);
    if(link){
     const branches=Object.fromEntries(degrees.map(d=>[d,next.branches[d].flatMap(c=>c.steps)]));
     const plan=inspect([...producer,{primitive:'composition.branch',input:{on:'recipient-save-degree',branches}}],true);
     counts.completeOutcomeBlocks++;
     if(plan.status==='compiled-unbound')counts.structurallyLinkedOutcomeBlocks++;
     candidateCount+=degrees.reduce((n,d)=>n+next.branches[d].length,0);
     mechanical||=plan.operations.length>0;
     index++;continue;
    }
    if(s.kind==='outcomes')addReason('binding','outcome-check-owner');
    for(const c of clauses){
     if(c.parserComparison==='different-operations-review')addReason('review','parser-disagreement');
     const plan=inspect(c.steps);mechanical||=plan.operations.length>0||plan.schedules.length>0;
    }
   }
  }
  if(candidateCount){g.candidate=true;lanes.add('prose-candidate-evidence');}
  if(unresolved)lanes.add('unresolved-prose-evidence');
  if(!candidateCount)lanes.add('no-prose-candidate-evidence');
  for(const lane of lanes){
   if(!roleEvidence.has(lane))roleEvidence.set(lane,{lane,records:0,groups:new Set(),noProseGroups:new Set()});
   const entry=roleEvidence.get(lane);entry.records++;entry.groups.add(group);
   if(!candidateCount)entry.noProseGroups.add(group);
  }
  if(!candidateCount||unresolved){
   g.completeProse=false;
   // In canonical mode, source declarations, structured rules and native
   // Strike/state definitions do not require an invented prose action.
   const otherEvidence=row.canonicalDefinition===true&&(row.structuredRuleReview?.length||row.operations?.length||row.strikeSource||row.profiles?.length||row.rankSource||row.sourceDependencies?.length);
   if(unresolved||!otherEvidence)addReason('source',unresolved?'unresolved-prose':'no-candidate-prose');
  }
  if(!mechanical)g.nativeShape=false;
  for(const gap of cr.gaps??[])addReason('review',gap);
  for(const b of row.blockers??[])if(b!=='source-and-runtime-review-required'&&b!=='complete-prose-review')addReason('source',b);
  for(const p of row.profiles??[])for(const b of p.blockers??[])addReason('profile',b);
  for(const rule of row.structuredRuleReview??[])if(rule.status==='unsupported'||rule.status==='blocked')addReason('structured',rule.key+'/'+rule.status);
  for(const reason of reasons){
   g.reasons.add(reason);
   if(!batches.has(reason))batches.set(reason,{key:reason,records:0,groups:new Set(),types:{},examples:[]});
   const b=batches.get(reason);b.records++;b.groups.add(group);b.types[row.type]=(b.types[row.type]??0)+1;
   if(b.examples.length<5)b.examples.push({id:row.id,name:row.name,level:row.level,type:row.type});
  }
 }
 return {add,finish(){
  counts.lowGroups=groups.size;
  const queue=[...groups.values()].map(g=>{
   if(g.candidate)counts.lowGroupsWithCandidates++;
   if(g.candidate&&g.completeProse)counts.lowGroupsWithCompleteProse++;
   if(g.candidate&&g.completeProse&&g.syntax)counts.lowGroupsWithBoundedSyntax++;
   if(g.candidate&&g.completeProse&&g.syntax&&g.nativeShape)counts.lowGroupsWithNativeLeafShape++;
   return {...g,types:[...g.types].sort(),reasons:[...g.reasons].sort()};
  }).sort((a,b)=>Number(b.candidate&&b.completeProse&&b.syntax&&b.nativeShape)-Number(a.candidate&&a.completeProse&&a.syntax&&a.nativeShape)||a.reasons.length-b.reasons.length||a.id.localeCompare(b.id));
  const batchList=[...batches.values()].map(b=>({...b,groupCount:b.groups.size,groups:[...b.groups].sort()})).sort((a,b)=>b.groupCount-a.groupCount||b.records-a.records||a.key.localeCompare(b.key));
  return {schemaVersion:1,scope:'Low-level whole-source review backlog, not executable certification. Structural link candidates and leaf shapes do not authorize a source.',...counts,roleEvidence:[...roleEvidence.values()].map(e=>({lane:e.lane,records:e.records,groupCount:e.groups.size,groupsWithAtLeastOneRecordWithoutProse:e.noProseGroups.size})).sort((a,b)=>b.groupCount-a.groupCount||a.lane.localeCompare(b.lane)),batches:batchList,groups:queue};
 }};
}
/** Existing batch analysis, but one canonical definition instead of every
 * source alias. Raw evidence counts remain available via the old input.
 * Do not report nonmechanical definitions as missing action translations. */
export function canonicalBacklogRow(group){
 const d=group.definition;
 if(!d.mechanical||!group.low)return null;
 const r=group.representative;
 return {id:r.id,reviewKey:group.key,name:d.name,type:d.type,priorityLevel:0,
  sourceFingerprint:r.sourceFingerprint,canonicalDefinition:true,canonicalAliases:group.aliases,
  operations:d.fields,structuredRuleReview:d.structured,strikeSource:d.strike,rankSource:d.rank,sourceDependencies:d.dependencies,
  // One materialized profile family is evidence, not one queue entry per rank.
  profiles:[...(d.profileChecks.materialized?[{status:'structured-candidate'}]:[]),...d.profileChecks.blocked],
  blockers:d.blockers,compositionReview:{layers:[...d.layers,...(d.basicPacket?[{sourceLayer:'structured-profile',segments:[{kind:'ordinary',section:null,heightened:null,list:null,clauses:[{steps:d.basicPacket.steps}],unresolved:[],branches:{}}]}]:[])],gaps:d.gaps}};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const [, , input, output]=process.argv;
 if(!input||!output)throw Error('Usage: node scripts/primitive-batch-backlog.mjs content.jsonl batch-backlog.json');
 const backlog=makeContentBacklog();
 const canonical=path.basename(input)==='mechanical-definitions.jsonl';
 for await(const line of readline.createInterface({input:fs.createReadStream(input),crlfDelay:Infinity}))if(line.trim()){
  const raw=JSON.parse(line),row=canonical?canonicalBacklogRow(raw):raw;
  if(row)backlog.add(row);
 }
 const result=backlog.finish();
 if(canonical){
  result.scope='Canonical low-level mechanical review backlog; one definition per exact reuse group. Alias bindings and raw evidence are not independent translation tasks.';
  result.countingUnit='canonical-definition';
 }else result.countingUnit='raw-record-diagnostic';
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 const {groups,batches,...summary}=result;
 console.log((canonical?'CANONICAL_MECHANICAL_BACKLOG ':'WHOLE_CONTENT_BACKLOG ')+JSON.stringify({...summary,topBatches:batches.slice(0,20).map(({groups,...b})=>b),nearTerm:groups.filter(g=>g.candidate&&g.completeProse&&g.syntax&&g.nativeShape).slice(0,15).map(g=>({id:g.id,members:g.members.slice(0,2),reasons:g.reasons}))}));
}
