// A deliberately limited ownership projection, not Foundry item creation.
// Only reviewed feat/action grant edges with explicit lifecycle authorization.
// Does not persist inventory or execute child rules. Every instance has an
// independent identity even if several grant the same target definition.
const valid=s=>typeof s==='string'&&s.length>0&&s.trim()===s;
export function projectGrants({ownerId,roots,definitions,reviewedEdges,maxInstances=512,maxDepth=16}){
 if(!valid(ownerId)||!Array.isArray(roots)||!(definitions instanceof Map)||!(reviewedEdges instanceof Map)||
    !Number.isSafeInteger(maxInstances)||maxInstances<1||maxInstances>4096||
    !Number.isSafeInteger(maxDepth)||maxDepth<0||maxDepth>32)throw Error('Invalid grant projection');
 const instances=[],seen=new Set(),edges=[];
 function add(instance,ancestry,depth){
   if(depth>maxDepth||instances.length>=maxInstances)throw Error('Grant projection budget');
   if(!valid(instance.id)||!valid(instance.definitionId)||seen.has(instance.id))throw Error('Duplicate or invalid ownership instance');
   if(ancestry.includes(instance.definitionId))throw Error('Grant cycle');
   const def=definitions.get(instance.definitionId);
   if(!def||!['feat','action'].includes(def.type)||!Array.isArray(def.grants))throw Error('Unreviewed grant definition');
   seen.add(instance.id);instances.push(instance);
   const ruleIds=new Set();
   for(const rule of def.grants){
     if(!valid(rule.id)||ruleIds.has(rule.id)||!valid(rule.targetId))throw Error('Invalid grant edge');
     ruleIds.add(rule.id);
     const authorization=reviewedEdges.get(JSON.stringify([instance.definitionId,rule.id]));
     if(!authorization||authorization.targetId!==rule.targetId||authorization.policy!=='independent-instance-cascade'||
        authorization.sourceDefinitionId!==instance.definitionId)throw Error('Unreviewed grant policy');
     const id=JSON.stringify([ownerId,instance.id,rule.id]);
     const child={id,definitionId:rule.targetId,ownerId,parentId:instance.id,grantRuleId:rule.id};
     edges.push({from:instance.id,to:id,ruleId:rule.id});
     add(child,[...ancestry,instance.definitionId],depth+1);
   }
 }
 for(const root of roots){
   if(!root||root.ownerId!==ownerId||root.acquired!==true||root.parentId!=null)throw Error('Unverified root ownership');
   add({id:root.id,definitionId:root.definitionId,ownerId,parentId:null},[],0);
 }
 return {instances,edges};
}
// Caller supplies two projections of the same owner. No mutation or automatic
// revocation of independently acquired instances.
export function diffGrants(before,after){
 const index=list=>{
   const map=new Map();
   for(const item of list){
     if(!valid(item.id)||!valid(item.ownerId)||map.has(item.id))throw Error('Invalid projection identity');
     map.set(item.id,item);
   }
   return map;
 };
 const a=index(before.instances),b=index(after.instances);
 const owners=new Set([...a.values(),...b.values()].map(x=>x.ownerId));
 if(owners.size>1)throw Error('Cross-owner grant diff');
 for(const [id,x] of a)if(b.has(id)&&JSON.stringify(x)!==JSON.stringify(b.get(id)))throw Error('Grant identity changed');
 return {add:[...b.values()].filter(x=>!a.has(x.id)&&x.parentId!==null),
  remove:[...a.values()].reverse().filter(x=>!b.has(x.id)&&x.parentId!==null)};
}
