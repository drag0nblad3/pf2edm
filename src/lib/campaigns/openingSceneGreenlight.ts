import type {CharacterSheet,SessionModule,ExplorationHotspot,DialogueOption} from '../../types/pf2e';
import {commitHotspotResult,requiresExplorationCheck,resolveExplorationCheck,resolveExplorationAttempt,resolveDialogueCheck,resolveDialogueNarration,resolvePuzzleBypass} from '../campaignExploration';
import {resolveSceneRoute} from './sceneRoutes';

type Status='scoped-pass'|'blocked'|'not-probed';
interface SceneProbe {
 session:number;level:number;nodeId:string;kind:string;occurrence:string;name:string;
 status:Status;issues:string[];eligibleIconicIds?:string[];
}
/** Exercise the actual authored checks, with the default party's projected
 * sheets. Also identify which other iconics can legally attempt each check.
 * This is not a traversal simulation: no story flags, loot or clock are
 * granted by a synthetic outcome. Specialized scenes keep explicit gaps. */
export function probeOpeningScenes(session:SessionModule,level:number,party:CharacterSheet[],roster:CharacterSheet[]):SceneProbe[]{
 const rows:SceneProbe[]=[];
 const add=(nodeId:string,kind:string,occurrence:string,name:string,status:Status,issues:string[]=[],eligibleIconicIds?:string[])=>{
  rows.push({session:session.sessionNumber,level,nodeId,kind,occurrence,name,status,issues,...(eligibleIconicIds?{eligibleIconicIds}:{})});
 };
 const attempt=(nodeId:string,kind:string,id:string,name:string,fn:()=>{issues:string[];eligibleIconicIds?:string[]})=>{
  try{const r=fn();add(nodeId,kind,id,name,r.issues.length?'blocked':'scoped-pass',r.issues,r.eligibleIconicIds);}
  catch(error){add(nodeId,kind,id,name,'blocked',['probe:exception:'+String(error).slice(0,220)]);}
 };
 for(const [nodeId,node] of Object.entries(session.nodes)){
  if(node.type==='exploration'){
   for(const h of node.hotspots){
    if(h.utilitySpell||h.squeeze){add(nodeId,'exploration-check',h.id,h.label,'not-probed',[h.utilitySpell?'specialized:utility-spell':'specialized:squeeze']);continue;}
    if(!requiresExplorationCheck(h))continue;
    attempt(nodeId,'exploration-check',h.id,h.label,()=>{
     const eligibleIconicIds=roster.filter(pc=>!!resolveExplorationCheck(h,[pc],pc.id)).map(pc=>pc.id);
     const check=resolveExplorationCheck(h,party,'auto');
     if(!check)return {issues:['bind:no-eligible-default-party-check'],eligibleIconicIds};
     const issues:string[]=[];
     for(const natural of [1,20]){
      const result=resolveExplorationAttempt(h,check,()=>natural);
      if(!result?.check||typeof result.narrative!=='string'||!result.narrative||result.check.natural!==natural){issues.push('probe:check-not-resolved:'+natural);continue;}
      const committed=commitHotspotResult(node,{},h,result.narrative);
      if(committed[h.id]!==result.narrative||commitHotspotResult(node,committed,h,result.narrative)!==committed)issues.push('probe:hotspot-not-committed-once');
     }
     return {issues,eligibleIconicIds};
    });
   }
   const p=node.optionalPuzzle;
   if(p?.bypassSkill)attempt(nodeId,'puzzle-bypass',p.id,p.title,()=>{
    const eligibleIconicIds=roster.filter(pc=>!!resolvePuzzleBypass(p,[pc],()=>20)).map(pc=>pc.id);
    const issues=[1,20].filter(n=>!resolvePuzzleBypass(p,party,()=>n)?.check).map(n=>'probe:puzzle-bypass-unavailable:'+n);
    return {issues,eligibleIconicIds};
   });
   for(const h of node.hazardPlacements??[])add(nodeId,'published-hazard',h.id,h.name,'not-probed',['specialized:hazard-lifecycle']);
  }
  if(node.type==='conversation')for(const [turnId,turn] of Object.entries(node.turns))for(const o of turn.options){
   if(!o.skill&&!o.isSecret&&o.dc===undefined)continue;
   attempt(nodeId,'dialogue-check',turnId+':'+o.id,o.label,()=>{
    const eligibleIconicIds=roster.filter(pc=>!!resolveDialogueCheck(o,[pc],pc.id)).map(pc=>pc.id);
    const check=resolveDialogueCheck(o,party,'auto');
    if(!check)return {issues:['bind:no-eligible-default-party-check'],eligibleIconicIds};
    const issues:string[]=[];
    for(const natural of [1,20]){
     const result=resolveDialogueNarration(o,check.actor,party,'auto',()=>natural);
     if(!result||!result.text||result.secret!==!!o.isSecret||o.isSecret&&!result.gmDetail)issues.push('probe:dialogue-outcome:'+natural);
    }
    return {issues,eligibleIconicIds};
   });
  }
  if(node.type==='influence'||node.type==='chase'||node.type==='infiltration'||node.type==='downtime')
   add(nodeId,'specialized-scene',nodeId,node.title,'not-probed',['specialized:'+node.type]);
 }
 for(const [i,r] of (session.alternateRoutes??[]).entries())attempt(r.fromNodeId,'alternate-route',String(i),r.label,()=>{
  const issues:string[]=[];
  if(!session.nodes[r.fromNodeId]||!session.nodes[r.defaultTargetId]||!session.nodes[r.targetNodeId])issues.push('bind:route-node-missing');
  else{
   const absent=resolveSceneRoute(session,r.fromNodeId,r.defaultTargetId,[]);
   const present=resolveSceneRoute(session,r.fromNodeId,r.defaultTargetId,[r.requiresFlag]);
   if(absent.targetId!==r.defaultTargetId||present.targetId!==r.targetNodeId)issues.push('probe:alternate-route-selection');
  }
  return {issues};
 });
 return rows;
}
