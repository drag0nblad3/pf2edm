// Static dependency analysis. Never traverses the graph to activate items.
import {pinnedTarget} from './foundry-reference-review.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=x=>[...new Set(x)].sort(cmp);
const push=(map,key,value)=>{const xs=map.get(key)??[];xs.push(value);map.set(key,xs);};
// Iterative Kosaraju; avoids recursion depth limits on arbitrary archives.
function components(nodes,adj,reverse){
 const visited=new Set(),finish=[];
 for(const start of nodes){
  if(visited.has(start))continue;
  visited.add(start);
  const stack=[[start,0]];
  while(stack.length){
   const top=stack.at(-1),neighbors=adj.get(top[0])??[];
   if(top[1]===neighbors.length){finish.push(top[0]);stack.pop();continue;}
   const next=neighbors[top[1]++];
   if(!visited.has(next)){visited.add(next);stack.push([next,0]);}
  }
 }
 const used=new Set(),out=[];
 for(let i=finish.length-1;i>=0;i--){
  const start=finish[i];if(used.has(start))continue;
  const queue=[start];used.add(start);
  for(let j=0;j<queue.length;j++)for(const next of reverse.get(queue[j])??[])if(!used.has(next)){used.add(next);queue.push(next);}
  if(queue.length>1||(adj.get(start)??[]).includes(start))out.push(queue.sort(cmp));
 }
 return out.sort((a,b)=>cmp(a[0],b[0]));
}
// An observed producer is not necessarily active. Suffixes are recorded only
// for a completely lowered finite family, never a partial/dynamic provider.
function optionOutputs(row){
 if(row.key!=='RollOption'||!row.syntax?.option)return [];
 const base=row.syntax.option,subs=row.reviewOperation?.status==='lowered-review'?row.reviewOperation.operation.suboptions??[]:[];
 return [base,...subs.map(s=>base+':'+s.value)];
}
export function analyzeDependencies(documents,occurrences,dependencies){
 const docs=new Map(documents.map(d=>[d.id,d])),adj=new Map(),reverse=new Map(),potential=[];
 const byRule=new Map();for(const e of dependencies){const at=e.id.indexOf('/ref:');if(at>=0)push(byRule,e.id.slice(0,at),e);}
 const occurrenceById=new Map(occurrences.map(r=>[r.id,r]));
 const edges=dependencies.filter(e=>['grant','progression','choice','aura','spell-effect-link','ephemeral-effect','resource-item'].includes(e.kind));
 for(const e of edges){
  if(!pinnedTarget(e)||!docs.has(e.targetId)){potential.push(e.id);continue;}
  push(adj,e.sourceId,e.targetId);push(reverse,e.targetId,e.sourceId);
 }
 const cycles=components(sorted([...adj.keys(),...reverse.keys()]),adj,reverse);
 const relationshipEdges=dependencies.filter(e=>e.id.startsWith(e.sourceId+'/relationship:'));
 const pinnedRelationships=relationshipEdges.filter(e=>pinnedTarget(e)&&docs.has(e.targetId));
 // These are dependency links for review impact only, not acquisition edges.
 // Suppression and deity eligibility must not appear as grant cycles.
 for(const e of pinnedRelationships)push(reverse,e.targetId,e.sourceId);
 const local=new Map(),choiceConsumers=[],optionConsumers=[],duplicateChoiceFlags=[];
 for(const row of occurrences){
  if(row.stages.translation==='disabled')continue;
  const x=local.get(row.sourceId)??{choices:new Map(),options:new Map(),rows:[]};x.rows.push(row);
  if(row.key==='ChoiceSet'&&typeof row.raw?.flag==='string'&&/^[A-Za-z0-9_-]+$/.test(row.raw.flag))push(x.choices,row.raw.flag,row.id);
  for(const option of optionOutputs(row))push(x.options,option,row.id);
  local.set(row.sourceId,x);
 }
 const optionCycles=[];
 for(const [sourceId,x] of local){
  for(const [flag,ids] of x.choices)if(ids.length>1)duplicateChoiceFlags.push({sourceId,flag,producerIds:sorted(ids)});
  const oa=new Map(),or=new Map();
  for(const row of x.rows){
   // Only explicit same-item flag injection. Do not infer cross-item choice
   // scope or default flag names. A matched flag is not a selected value.
   const raw=row.raw;
   if(row.key==='GrantItem'&&typeof raw?.uuid==='string'){
    const match=/^\{item\|flags\.(?:pf2e|system)\.rulesSelections\.([A-Za-z0-9_-]+)\}$/.exec(raw.uuid);
    if(match){
     const producerIds=sorted(x.choices.get(match[1])??[]);
     const provider=producerIds.length===1?occurrenceById.get(producerIds[0]):null;
     const alternatives=provider&&Array.isArray(provider.raw.choices)?provider.raw.choices.map((choice,index)=>{
      const value=choice&&typeof choice==='object'?choice.value:choice;
      const edge=(byRule.get(provider.id)??[]).find(e=>e.path?.[0]==='choices'&&e.path[1]===index);
      return {index,value, ...(edge?{edgeId:edge.id,targetId:edge.targetId,identity:edge.identity?.disposition??edge.status}:{})};
     }):null;
     const explicitUuidAlternatives=!!alternatives?.length&&alternatives.every(a=>typeof a.value==='string'&&a.value.startsWith('Compendium.')&&a.targetId);
     choiceConsumers.push({sourceId,consumerId:row.id,flag:match[1],producerIds,status:producerIds.length===1?'local-provider-review':producerIds.length?'ambiguous-provider':'missing-provider',
      ...(alternatives?{alternatives,explicitUuidAlternatives}:{}),selectionRequired:true});
    }
   }
   for(const option of sorted([...(row.syntax?.predicate?.requiredOptions??[]),...(row.reviewOperation?.operation?.requiredOptions??[])])){
    const producerIds=sorted(x.options.get(option)??[]);
    optionConsumers.push({sourceId,consumerId:row.id,option,producerIds,status:producerIds.length?'local-producers-review':'external-context-required'});
    // Multiple producers are allowed by A's runtime contract; no selection.
    if(producerIds.length)for(const output of optionOutputs(row)){
     push(oa,output,option);push(or,option,output);
    }
   }
  }
  for(const options of components(sorted([...oa.keys(),...or.keys()]),oa,or))optionCycles.push({sourceId,options});
 }
 const rootCache=new Map();
 const rootOf=id=>{
  const seen=new Set();let cursor=id;
  while(!rootCache.has(cursor)){
   if(seen.has(cursor))throw Error('Cyclic dependency ownership '+cursor);
   seen.add(cursor);const d=docs.get(cursor);
   if(!d)throw Error('Missing dependency owner '+cursor);
   if(!d.parentId){rootCache.set(cursor,d);break;}cursor=d.parentId;
  }
  const root=rootCache.get(cursor);for(const x of seen)rootCache.set(x,root);return root;
 };
 // Propagate local blockers upstream across exact references and embedded
 // ownership. Only pinned identities enter this graph. Relationship propagation
 // denotes possible review impact, not an assertion of automatic acquisition.
 const owners=new Map(reverse);
 for(const d of documents)if(d.parentId)owners.set(d.id,[...(owners.get(d.id)??[]),d.parentId]);
 const seeds=new Map();
 for(const r of occurrences)for(const need of r.reviewOperation?.capabilityNeeds??[])push(seeds,need,r.sourceId);
 for(const edge of relationshipEdges)for(const need of edge.capabilityNeeds??[])push(seeds,need,edge.sourceId);
 const impact=[];
 for(const [need,ids] of seeds){
  const seen=new Set(ids),queue=[...seen];
  for(let i=0;i<queue.length;i++)for(const owner of owners.get(queue[i])??[])if(!seen.has(owner)){seen.add(owner);queue.push(owner);}
  const roots=new Map();
  for(const id of seen){const r=rootOf(id);if(r)roots.set(r.id,r);}
  impact.push({need,directDocuments:new Set(ids).size,affectedDocuments:seen.size,affectedRoots:roots.size,lowRoots:[...roots.values()].filter(d=>d.low).length});
 }
 return {exactDependencyEdges:edges.filter(e=>e.status==='exact-source'&&docs.has(e.targetId)).length,reviewedNameDependencyEdges:edges.filter(e=>e.identity?.disposition==='reviewed-name'&&docs.has(e.targetId)).length,upstreamCompiledNameDependencyEdges:edges.filter(e=>e.identity?.disposition==='upstream-compiled-name'&&docs.has(e.targetId)).length,pinnedDependencyEdges:edges.length-potential.length,reviewOrBlockedEdges:sorted(potential),
  nonRuleRelationships:{total:relationshipEdges.length,pinned:pinnedRelationships.length,reviewOrBlocked:relationshipEdges.length-pinnedRelationships.length},
  potentialDependencyCycles:cycles,localChoiceConsumers:choiceConsumers.sort((a,b)=>cmp(a.consumerId,b.consumerId)),
  duplicateChoiceFlags:duplicateChoiceFlags.sort((a,b)=>cmp(a.sourceId+':'+a.flag,b.sourceId+':'+b.flag)),
  localOptionConsumers:optionConsumers.sort((a,b)=>cmp(a.consumerId+':'+a.option,b.consumerId+':'+b.option)),
  localOptionCycles:optionCycles.sort((a,b)=>cmp(a.sourceId+':'+a.options[0],b.sourceId+':'+b.options[0])),
  capabilityImpact:impact.sort((a,b)=>b.lowRoots-a.lowRoots||b.affectedRoots-a.affectedRoots||cmp(a.need,b.need))};
}
