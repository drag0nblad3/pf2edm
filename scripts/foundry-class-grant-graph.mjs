// Offline class-feature dependency graph. Literal grants only; conditional
// acquisition seeds are alternatives, never an automatically acquired set.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const ordered=xs=>[...xs].sort(cmp);
const allowed=new Set(['key','uuid','flag','label','ignored','predicate','allowDuplicate','inMemoryOnly','reevaluateOnUpdate','nestFeat']);
export function literalClassGrantShape(rule){
 return rule?.key==='GrantItem'&&rule.ignored!==true&&typeof rule.uuid==='string'&&rule.uuid.startsWith('Compendium.')&&
  rule.uuid.trim()===rule.uuid&&!/[{}@]/.test(rule.uuid)&&Object.keys(rule).every(k=>allowed.has(k))&&
  (rule.ignored===undefined||rule.ignored===false)&&(rule.predicate===undefined||Array.isArray(rule.predicate)&&!rule.predicate.length)&&
  ['allowDuplicate','inMemoryOnly','reevaluateOnUpdate','nestFeat'].every(k=>rule[k]===undefined||rule[k]===false)&&
  (rule.flag===undefined||typeof rule.flag==='string'&&/^[A-Za-z0-9_-]+$/.test(rule.flag));
}
export function buildClassGrantGraph(features,{stamp,occurrence,pinEdge,dependencies,progression,choiceRoutes,flagRoutes,externalTarget,externalRecord}){
 const ids=new Set(features.map(r=>r.id)),dep=new Map(dependencies.map(e=>[e.id,e])),nodes=new Map();
 const externalTargets=new Map(),pending=new Map(features.map(r=>[r.id,r]));
 // Map iteration includes newly discovered feat roots; each is visited once.
 for(const r of pending.values()){
  const edges=[],issues=[],seen=new Set(),boundaryEdges=[];
  for(const [index,rule] of r.system.rules.entries()){
   if(!['GrantItem','ChoiceSet'].includes(rule?.key)||rule.ignored===true)continue;
   const row=occurrence(r.id,index);
   if(rule.key==='ChoiceSet'){issues.push({occurrence:row,code:'choice-provider-review-required'});continue;}
   const path=['uuid'],id=row.id+'/ref:'+JSON.stringify(path),e=dep.get(id);
   const base={occurrence:row,reference:rule.uuid??null,dependencyId:e?.id??null};
   if(!literalClassGrantShape(rule)){issues.push({...base,code:'conditional-dynamic-or-lifecycle-grant'});continue;}
   if(!e||e.kind!=='grant'||!e.targetId){issues.push({...base,code:'unresolved-literal-grant'});continue;}
   let target;
   if(!ids.has(e.targetId)){
    const external=externalTarget?.(id,r.id,e.targetId,path,rule.uuid);
    if(!external){issues.push({...base,targetId:e.targetId,code:'external-grant-boundary'});continue;}
    externalTargets.set(external.target.id,external.target);
    const next=external.target.type==='feat'?externalRecord?.(external.target.id):null;
    if(!next){
     boundaryEdges.push({...external,occurrence:row,reference:rule.uuid,status:'typed-external-grant-boundary'});
     issues.push({...base,targetId:e.targetId,targetType:external.target.type,code:'typed-external-grant-review-required'});continue;
    }
    if(!pending.has(next.id))pending.set(next.id,next);
    target=external;
   }else target=pinEdge(id,r.id,e.targetId,path,rule.uuid);
   if(!target){issues.push({...base,code:'unpinned-literal-grant'});continue;}
   if(seen.has(e.targetId))issues.push({...base,targetId:e.targetId,code:'potential-duplicate-child'});
   seen.add(e.targetId);
   edges.push({...target,occurrence:row,reference:rule.uuid,status:'literal-grant-shape-review'});
  }
  nodes.set(r.id,{source:stamp(r.id),sourceLevel:r.system.level?.value??null,edges,boundaryEdges,issues});
 }
 const seeds=[];
 for(const p of progression)seeds.push({kind:'scheduled',classId:p.source.id,level:p.minLevel,progressionId:p.id,targetId:p.target.id});
 for(const c of choiceRoutes.filter(x=>x.shape.status==='tag-grant-shape-review'))
  for(const t of c.candidates)seeds.push({kind:'tag-choice-alternative',classId:c.progression.source.id,level:c.progression.minLevel,progressionId:c.progression.id,choiceId:c.choice.id,selectionId:t.target.id,targetId:t.target.id});
 for(const f of flagRoutes)seeds.push({kind:'selected-flag-alternative',classId:f.consumerProgression.source.id,level:f.consumerProgression.minLevel,progressionId:f.consumerProgression.id,choiceId:f.choiceRouteId,selectionId:f.selection.id,providerId:f.provider.id,consumerId:f.consumer.id,targetId:f.target.target.id});
 // Compute closure once per unique target, never combine alternative seeds.
 const closures=[];
 for(const rootId of ordered(new Set(seeds.map(s=>s.targetId)))){
  const visited=new Set(),queue=[rootId],issues=[],edgeIds=new Set(),boundaryEdgeIds=new Set(),arcs=new Map();
  for(let i=0;i<queue.length;i++){
   const id=queue[i];if(visited.has(id))continue;visited.add(id);
   const node=nodes.get(id);
   if(!node){issues.push({sourceId:id,code:'missing-class-feature-node'});continue;}
   for(const issue of node.issues)issues.push({sourceId:id,...issue});
   for(const e of node.boundaryEdges)boundaryEdgeIds.add(e.id);
   const targets=new Set();
   for(const e of node.edges){edgeIds.add(e.id);targets.add(e.target.id);if(!visited.has(e.target.id))queue.push(e.target.id);}
   arcs.set(id,targets);
  }
  const incoming=new Map([...visited].map(id=>[id,0]));
  for(const targets of arcs.values())for(const id of targets)incoming.set(id,incoming.get(id)+1);
  for(const [id,count] of incoming)if(count>1)issues.push({sourceId:id,code:'potential-multiple-parent-grant'});
  const ready=[...incoming].filter(([,n])=>n===0).map(([id])=>id);
  for(let i=0;i<ready.length;i++)for(const t of arcs.get(ready[i])??[]){incoming.set(t,incoming.get(t)-1);if(incoming.get(t)===0)ready.push(t);}
  if(ready.length!==visited.size)issues.push({sourceId:rootId,code:'potential-grant-cycle',affectedIds:ordered([...incoming].filter(([,n])=>n>0).map(([id])=>id))});
  closures.push({rootId,documentIds:ordered(visited),edgeIds:ordered(edgeIds),boundaryEdgeIds:ordered(boundaryEdgeIds),issues,status:issues.length?'blocked':'literal-closure-review',inventoryComplete:false});
 }
 const retained=[...nodes.values()].filter(n=>n.edges.length||n.issues.length||seeds.some(s=>s.targetId===n.source.id)||closures.some(c=>c.documentIds.includes(n.source.id))).sort((a,b)=>cmp(a.source.id,b.source.id));
 seeds.sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b)));
 return {nodes:retained,seeds,closures,externalTargets:[...externalTargets.values()].sort((a,b)=>cmp(a.id,b.id)),inventoryComplete:false,requires:['authoritative-owner-and-selection','grant-level-and-lifecycle','native-overlap','complete-root-and-external-dependencies','independent-verification'],
  summary:{nodes:retained.length,seeds:seeds.length,closures:closures.length,literalEdges:retained.reduce((n,r)=>n+r.edges.length,0),blockedClosures:closures.filter(c=>c.issues.length).length,externalTargets:externalTargets.size,typedBoundaryEdges:retained.reduce((n,r)=>n+r.boundaryEdges.length,0),externalFeatNodes:retained.filter(n=>!ids.has(n.source.id)).length,runtimeBound:0,executable:0,verified:0}};
}
