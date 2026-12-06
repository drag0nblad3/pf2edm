// Dependency review graph, not a runtime grant or execution graph.
// Exact references and identity-reviewed pinned upstream names participate;
// unresolved name matches are separate. Source-origin is provenance.
import {pinnedTarget} from './foundry-reference-review.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=x=>[...x].sort(cmp);
const set=(map,id)=>{if(!map.has(id))map.set(id,new Set());return map.get(id);};
export function dependencyClosure(edges,records){
 const nodes=new Set(records.keys()),adj=new Map(),rev=new Map(),direct=new Map();
 const stats={exactEdges:0,pinnedNameEdges:0,nameReviewEdges:0,blockedEdges:0,externalEdges:0,provenanceEdges:0,disabledEdges:0};
 for(const e of edges){
  if(e.disabled){stats.disabledEdges++;continue;}
  if(e.kind==='source-origin'){stats.provenanceEdges++;continue;}
  const d=direct.get(e.sourceId)??{exact:new Set(),nameReview:new Set(),outside:new Set(),blocked:new Set()};
  direct.set(e.sourceId,d);
  if(e.status==='name-review'&&!pinnedTarget(e)){stats.nameReviewEdges++;d.nameReview.add(e.targetId??e.reference);if(e.targetId&&!nodes.has(e.targetId))d.outside.add(e.targetId);continue;}
  if(!pinnedTarget(e)||!e.targetId){stats.blockedEdges++;d.blocked.add(e.reference);continue;}
  if(!nodes.has(e.targetId)){stats.externalEdges++;d.outside.add(e.targetId);continue;}
  if(!nodes.has(e.sourceId))continue;
  if(e.status==='exact-source')stats.exactEdges++;else stats.pinnedNameEdges++;
  d.exact.add(e.targetId);
  set(adj,e.sourceId).add(e.targetId);set(rev,e.targetId).add(e.sourceId);
 }
 // Iterative Kosaraju avoids recursion depth limits on long chains.
 const seen=new Set(),order=[];
 for(const start of sorted(nodes)){
  if(seen.has(start))continue;
  seen.add(start);const stack=[[start,(adj.get(start)??new Set()).values()]];
  while(stack.length){
   const [id,it]=stack.at(-1),n=it.next();
   if(n.done){order.push(id);stack.pop();}
   else if(!seen.has(n.value)){seen.add(n.value);stack.push([n.value,(adj.get(n.value)??new Set()).values()]);}
  }
 }
 const componentOf=new Map(),components=[];
 for(let i=order.length-1;i>=0;i--){
  const root=order[i];if(componentOf.has(root))continue;
  const index=components.length,members=[],stack=[root];componentOf.set(root,index);
  while(stack.length){
   const id=stack.pop();members.push(id);
   for(const p of rev.get(id)??[])if(!componentOf.has(p)){componentOf.set(p,index);stack.push(p);}
  }
  const ids=sorted(members);
  components.push({ids,cyclic:ids.length>1||!!adj.get(ids[0])?.has(ids[0]),next:new Set(),needs:new Set(),unresolved:new Set()});
 }
 for(const c of components)for(const id of c.ids){
  for(const p of records.get(id)??[])c.needs.add(p);
  const d=direct.get(id);
  if(d){if(d.nameReview.size)c.unresolved.add('name-review');if(d.outside.size)c.unresolved.add('outside-selected');if(d.blocked.size)c.unresolved.add('blocked');}
  for(const t of adj.get(id)??[]){const j=componentOf.get(t);if(j!==componentOf.get(id))c.next.add(j);}
 }
 // SCCs are in source-before-target topological order. Propagate bounded
 // sets of primitive IDs and blocker categories, never exponential paths.
 for(let i=components.length-1;i>=0;i--){
  const c=components[i];
  for(const j of c.next){
   if(j<=i)throw Error('Dependency condensation ordering violation');
   for(const p of components[j].needs)c.needs.add(p);
   for(const b of components[j].unresolved)c.unresolved.add(b);
  }
  if(c.cyclic)c.unresolved.add('cycle-review');
 }
 const rows=[];let withTransitiveNeeds=0,withUnresolved=0;
 for(const id of sorted(nodes)){
  const c=components[componentOf.get(id)],d=direct.get(id);
  if(!d&&!c.cyclic)continue;
  const own=new Set(records.get(id)),additional=sorted([...c.needs].filter(x=>!own.has(x)));
  if(additional.length)withTransitiveNeeds++;
  if(c.unresolved.size)withUnresolved++;
  rows.push({id,status:'dependency-review-only',directPinned:sorted(d?.exact??[]),directNameReview:sorted(d?.nameReview??[]),directOutsideSelected:sorted(d?.outside??[]),directBlocked:sorted(d?.blocked??[]),additionalRequirements:additional,closureBlockers:sorted(c.unresolved),cycleId:c.cyclic?c.ids[0]:null});
 }
 const cycles=components.filter(c=>c.cyclic).map(c=>({id:c.ids[0],members:c.ids,requirements:sorted(c.needs),blockers:sorted(c.unresolved)})).sort((a,b)=>cmp(a.id,b.id));
 return {rows,cycles,summary:{...stats,recordsWithDependencies:rows.length,recordsWithTransitiveNeeds:withTransitiveNeeds,recordsWithClosureBlockers:withUnresolved,cycleComponents:cycles.length,cycleMembers:cycles.reduce((n,c)=>n+c.members.length,0)}};
}
