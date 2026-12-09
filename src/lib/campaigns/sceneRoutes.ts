import type {SessionModule,SessionNode} from '../../types/pf2e';
/** Derived consequences belong to the normal exit, not to retreat or entry.
 * Evaluate to a fixed point so authored rules may depend on one another. */
export function exitFlags(node:SessionNode|undefined,targetId:string,flags:readonly string[]):string[]{
 if(node?.type!=='exploration'||node.nextNodeId!==targetId)return [];
 const known=new Set(flags),added:string[]=[];
 let changed=true;
 while(changed){
  changed=false;
  for(const rule of node.derivedFlags??[]){
   if(rule.setsFlag&&!known.has(rule.setsFlag)&&rule.requiresAll.every(f=>known.has(f))){
    known.add(rule.setsFlag);added.push(rule.setsFlag);changed=true;
   }
  }
 }
 return added;
}
export function resolveSceneRoute(session:SessionModule,fromId:string,targetId:string,flags:readonly string[]){
 const earned=exitFlags(session.nodes[fromId],targetId,flags);
 const known=new Set([...flags,...earned]);
 const alternate=session.alternateRoutes?.find(r=>r.fromNodeId===fromId&&r.defaultTargetId===targetId&&known.has(r.requiresFlag)&&!!session.nodes[r.targetNodeId]);
 return {alternate,earned,targetId:alternate?.targetNodeId??targetId};
}

/** Victory flags carry story consequences and may be shared by several scenes.
 * They are not evidence of this encounter's individual settlement. */
export const combatCompletionFlag=(sessionId:string,nodeId:string)=>'combat-complete:'+JSON.stringify([sessionId,nodeId]);
export function combatVictoryRecorded(sessionId:string,nodeId:string,flags:readonly string[],ledger:readonly {id:string;category?:string}[]){
 return flags.includes(combatCompletionFlag(sessionId,nodeId))||ledger.some(e=>e.id==='xp-combat-'+nodeId&&e.category==='combat');
}
