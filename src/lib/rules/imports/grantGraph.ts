// A narrow projection of reviewed grant source documents. Pure, deterministic
// and recomputed from owned roots; no mutation of the imported character sheet.
import type { RuleIssue, RuleSource } from '../core/contracts';
export interface GrantSource {
 id:string; name:string; source:RuleSource; kind:'class'|'feat'|'action'|'ancestry';
 grants:readonly {id:string;targetId:string;minLevel:number}[];
}
export interface GrantRoot {sourceId:string;level:number}
export interface ExpandedGrant {sourceId:string;source:RuleSource;rootIds:readonly string[];paths:readonly (readonly string[])[]}
export function expandGrantGraph(ownerId:string,roots:readonly GrantRoot[],catalog:readonly GrantSource[]){
 const nodes=new Map<string,GrantSource>(),issues:RuleIssue[]=[];
 for(const node of catalog){if(nodes.has(node.id))throw Error('Duplicate grant source '+node.id);nodes.set(node.id,node);}
 const acquired=new Map<string,{source:RuleSource;rootIds:Set<string>;paths:string[][]}>();
 let budget=4096;
 const visit=(id:string,root:GrantRoot,path:string[])=>{
   if(--budget<0)throw Error('Grant expansion budget exceeded');
   if(path.includes(id)){issues.push({code:'grant-cycle',ruleId:id,message:'Cyclic grant path: '+[...path,id].join(' → ')});return;}
   const node=nodes.get(id);
   if(!node){issues.push({code:'grant-target-missing',ruleId:id,message:'Grant source not in reviewed catalog'});return;}
   const next=[...path,id];
   const entry=acquired.get(id)??{source:node.source,rootIds:new Set<string>(),paths:[]};
   entry.rootIds.add(root.sourceId);
   if(!entry.paths.some(p=>JSON.stringify(p)===JSON.stringify(next)))entry.paths.push(next);
   acquired.set(id,entry);
   for(const edge of node.grants){
     if(!Number.isSafeInteger(edge.minLevel)||edge.minLevel<0){issues.push({code:'grant-level-invalid',ruleId:edge.id,message:'Invalid level gate'});continue;}
     if(root.level>=edge.minLevel)visit(edge.targetId,root,next);
   }
 };
 for(const root of roots){
   if(!Number.isSafeInteger(root.level)||root.level<1){issues.push({code:'grant-root-level',ruleId:root.sourceId,message:'Missing authoritative owner level'});continue;}
   visit(root.sourceId,root,[]);
 }
 return {ownerId,grants:[...acquired].map(([sourceId,e]):ExpandedGrant=>({sourceId,source:e.source,rootIds:[...e.rootIds].sort(),paths:e.paths})),issues};
}
