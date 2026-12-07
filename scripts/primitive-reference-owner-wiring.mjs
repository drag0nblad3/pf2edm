// Use the existing reviewed grant graph for exact published edges and
// diagnostic literal closures. Never create acquisition approval, choose
// a level/predicate for a real character, or execute reference prose.
import {readFileSync} from 'node:fs';
import {literalClassGrantShape} from './foundry-class-grant-graph.mjs';
import {expandGrantGraph} from '../src/lib/rules/imports/grantGraph.ts';
const runtime=JSON.parse(readFileSync(new URL('../src/data/compendium/runtime-class-grants.json',import.meta.url),'utf8'));
const known=new Map(runtime.nodes.map(n=>[n.id,n]));
const graphKind=r=>r.parentId?null:r.type==='class'?'class':r.type==='feat'?'feat':['ancestry','heritage'].includes(r.type)?'ancestry':r.type==='action'&&r.id.startsWith('actions:')?'action':null;
const sourceKind=k=>k==='action'?'basic':k;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const issue=(code,detail)=>({stage:'owner-gap',code,detail});
const rawRules=row=>new Map((row.operations??[]).flatMap(o=>{
 const m=/^system\.rules\.(\d+)$/.exec(o.evidence??'');
 return m?[[Number(m[1]),o.input?.fields??o.input]]:[];
}));
export function referenceOwner(row,edge,result,target,rules=rawRules(row)){
 if(result.stage!=='canonical-identity-bound')return {stage:'identity-not-bound'};
 const path=edge.path??[],ruleIndex=path[0]==='system'&&path[1]==='rules'&&Number.isSafeInteger(path[2])?path[2]:null;
 const raw=ruleIndex===null?undefined:rules.get(ruleIndex);
 if(edge.kind==='inline-uuid')return {stage:'semantic-review',code:'inline-reference-intent',detail:'Prose link may be descriptive or an effect; not automatically granted'};
 if(path[0]==='system'&&path[1]==='items'&&path.length===4&&path[3]==='uuid'){
  const occurrenceId=row.id+'/item:'+path[2],node=known.get(row.id);
  const matches=node?.grants.filter(g=>g.id===occurrenceId&&g.reference===edge.reference&&g.targetId===result.targetId)??[];
  if(matches.length===1){
   const grant=matches[0],expanded=expandGrantGraph('diagnostic-owner',[{sourceId:row.id,level:Math.max(1,grant.minLevel)}],runtime.nodes);
   if(!expanded.issues.length&&expanded.grants.some(g=>g.sourceId===grant.targetId&&g.paths.some(p=>same(p,[row.id,grant.targetId]))))
    return {stage:'existing-native-grant',occurrenceId,grant,owner:'expandGrantGraph'};
   return issue('reviewed-progression-closure',expanded.issues.map(i=>i.code));
  }
  return issue('progression-policy','Existing progression contract needs exact scheduled grant/owner evidence');
 }
 if(raw?.key==='GrantItem'&&path.length===4&&path[3]==='uuid'&&raw.uuid===edge.reference){
  const occurrenceId=row.id+'/rule:'+ruleIndex;
  if(!literalClassGrantShape(raw))return issue('grant-lifecycle-or-predicate','Use existing grant handoff for conditional, choice, duplicate and lifecycle policies');
  if(!graphKind(row)||!graphKind(target))return issue('grant-owner-kind','Physical, embedded, spell and effect grants require their distinct owner contracts');
  const matches=known.get(row.id)?.grants.filter(g=>g.id===occurrenceId&&g.reference===edge.reference&&g.targetId===result.targetId)??[];
  if(matches.length===1){
   const grant=matches[0],expanded=expandGrantGraph('diagnostic-owner',[{sourceId:row.id,level:Math.max(1,grant.minLevel)}],runtime.nodes);
   if(!expanded.issues.length&&expanded.grants.some(g=>g.sourceId===grant.targetId&&g.paths.some(p=>same(p,[row.id,grant.targetId]))))
    return {stage:'existing-native-grant',occurrenceId,grant,owner:'expandGrantGraph'};
   return issue('reviewed-grant-closure',expanded.issues.map(i=>i.code));
  }
  return {stage:'literal-grant-candidate',occurrenceId,targetId:result.targetId,owner:'expandGrantGraph',requires:['actual-acquisition-level','derived-lifecycle-policy','independent-source-review']};
 }
 if(raw?.key==='ChoiceSet')return issue('choice-selection','Existing reviewed choice inventory needs authoritative alternatives and actual choice');
 if(raw?.key==='EphemeralEffect')return issue('ephemeral-effect-scope','Bind exact effect to roll subject, selector, predicate and expiry');
 if(path[0]==='system'&&path[1]==='selfEffect')return issue('self-effect-application','Use existing native compiled effect application, exact owner and lifecycle');
 if(raw?.key==='GrantItem')return issue('grant-reference-field','Reference is not the exact direct grant UUID field');
 if(raw?.key)return issue('structured-rule-reference:'+raw.key,'Requires matching native rule element owner');
 return issue('other-reference-semantics','Exact identity only; no application intent established');
}
export function collectGrantNode(row,classified){
 const kind=graphKind(row);
 if(!kind)return null;
 const rules=rawRules(row),active=[...rules].filter(([,r])=>r&&r.ignored!==true&&['GrantItem','ChoiceSet'].includes(r.key));
 const edges=classified.filter(x=>x.owner.stage==='literal-grant-candidate'||x.owner.stage==='existing-native-grant'&&x.owner.occurrenceId.includes('/rule:'));
 const counts=new Map(),targets=new Set(),blockers=[];
 for(const e of edges){
  const o=e.owner;counts.set(o.occurrenceId,(counts.get(o.occurrenceId)??0)+1);
  if(targets.has(e.result.targetId))blockers.push('duplicate-target');
  targets.add(e.result.targetId);
 }
 for(const [i,r] of active){
  if(r.key==='ChoiceSet')blockers.push('choice-provider');
  else if(counts.get(row.id+'/rule:'+i)!==1)blockers.push('unbound-grant-occurrence');
 }
 // A literal grant-only projection is not complete acquisition: other
 // structured and prose mechanics remain separate. Non-rule progression
 // is never silently included as a grant-only closure.
 if(classified.some(x=>x.edge.path?.[0]==='system'&&x.edge.path?.[1]==='items'))blockers.push('progression-owner-required');
 return {id:row.id,name:row.name,kind,source:{id:row.id,name:row.name,kind:sourceKind(kind)},fingerprint:row.sourceFingerprint,
  grants:edges.map(e=>({id:e.owner.occurrenceId,targetId:e.result.targetId,minLevel:e.owner.grant?.minLevel??0,reference:e.edge.reference})),blockers:[...new Set(blockers)]};
}
export function probeGrantClosure(rootId,nodes){
 const visited=new Map(),queue=[rootId],issues=new Set();
 for(let i=0;i<queue.length;i++){
  const id=queue[i];if(visited.has(id))continue;
  if(visited.size>=4096){issues.add('closure-budget');break;}
  const n=nodes.get(id);
  if(!n){issues.add('target-node-missing');continue;}
  visited.set(id,n);
  for(const b of n.blockers)issues.add(b);
  for(const e of n.grants)if(!visited.has(e.targetId))queue.push(e.targetId);
 }
 if(issues.size)return {stage:'closure-blocked',issues:[...issues].sort()};
 try{
  // Level 20 is an explicit all-literal-edge stress fixture only. It is
  // never exported as an acquisition policy. Draft edges are minLevel 0
  // only inside this diagnostic and still need actual lifecycle review.
  const r=expandGrantGraph('diagnostic-owner',[{sourceId:rootId,level:20}],[...visited.values()]);
  if(r.issues.length)return {stage:'closure-blocked',issues:[...new Set(r.issues.map(i=>i.code))].sort()};
  if(r.grants.length!==visited.size)return {stage:'closure-blocked',issues:['incomplete-native-projection']};
  return {stage:'native-closure-fixture',nodes:r.grants.map(g=>({sourceId:g.sourceId,rootIds:g.rootIds,paths:g.paths})),inventoryComplete:false,productionActivated:false,requires:['actual-level-and-lifecycle','complete-source-review','authoritative-acquisition','native-overlap']};
 }catch(e){return {stage:'closure-blocked',issues:['native-graph-budget-or-error'],detail:String(e).slice(0,180)};}
}
export function makeOwnerSweep(){
 const nodes=new Map(),counts={},reasons={},groups=new Map();let bound=0;
 return {add(row,member,classified){
  for(const x of classified){if(x.result.stage!=='canonical-identity-bound')continue;bound++;
   const o=x.owner;counts[o.stage]=(counts[o.stage]??0)+1;
   const k=o.stage+':'+(o.code??'native');reasons[k]=(reasons[k]??0)+1;
   if(!groups.has(k))groups.set(k,new Set());groups.get(k).add(member.key);
  }
  const node=collectGrantNode(row,classified);if(node)nodes.set(row.id,node);
 },finish(){
  const closures=[],closureStages={},closureIssues={};
  for(const n of nodes.values())if(n.grants.length||n.blockers.includes('unbound-grant-occurrence')){
   const result=probeGrantClosure(n.id,nodes);closureStages[result.stage]=(closureStages[result.stage]??0)+1;
   for(const code of result.issues??[])closureIssues[code]=(closureIssues[code]??0)+1;
   closures.push({rootId:n.id,fingerprint:n.fingerprint,edges:n.grants.map(({minLevel,...e})=>e),...result});
  }
  return {schemaVersion:1,bound,stages:counts,reasons,affectedDefinitions:Object.fromEntries([...groups].map(([k,v])=>[k,v.size])),closureStages,closureIssues,closures,productionActivated:0,scope:'Exact existing grant projection or literal grant-only native fixture; no new acquisition authority'};
 }};
}
