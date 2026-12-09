import {pendingHazardIssue} from './explorationAttempts';
import type {SimpleHazardState} from '../rules/exploration/hazardState';
import {challengeExitIssue} from './challengeSettlement';
import {explorationLock} from '../campaignExploration';
import {hubLeadAvailable,hubSegmentsSpent} from './hubProgress';
import type {SqueezeProgress} from '../rules/exploration/squeeze';
import type {ExplorationMapMarker} from '../../types/pf2e';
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

/** Only exits exposed by the scene controller are legal direct requests.
 * Alternate destinations are chosen by resolveSceneRoute, never requested
 * directly just because their node exists. */
export function authoredSceneTargets(node:SessionNode):string[]{
 const targets:string[]=[];
 if(node.type==='hub')targets.push(node.climaxNodeId,...node.leads.map(l=>l.targetNodeId));
 else if(node.type==='infiltration')targets.push(node.cleanNextNodeId,node.blownNextNodeId);
 else if(node.type!=='debrief'){
  if(node.nextNodeId)targets.push(node.nextNodeId);
  if((node.type==='conversation'||node.type==='exploration')&&node.returnNodeId)targets.push(node.returnNodeId);
 }
 if(node.type==='exploration'||node.type==='hub')for(const m of node.mapConfig?.markers??[])if((m.kind==='exit'||m.kind==='climax')&&m.targetNodeId)targets.push(m.targetNodeId);
 return [...new Set(targets.filter(Boolean))];
}
export function mapExitVisible(marker:ExplorationMapMarker,flags:readonly string[],discovered:readonly string[],results:Record<string,string>){
 return !(marker.hiddenByDefault||marker.hiddenUntilAnyFlag?.length)||discovered.includes(marker.id)||!!marker.hiddenUntilAnyFlag?.some(f=>flags.includes(f))||!!(marker.hotspotId&&results[marker.hotspotId]);
}
export interface SceneExitState{
 flags:readonly string[];visitedLeadIds:readonly string[];discoveredMarkerIds:readonly string[];
 hotspotResults:Record<string,string>;squeezeProgress?:Record<string,SqueezeProgress>;simpleHazardStates?:Record<string,SimpleHazardState>;xpLedger?:readonly {id:string;category?:string}[];
}
export function sceneExitIssue(session:SessionModule,fromId:string,targetId:string,state:SceneExitState,authorizedLeadId?:string):string|undefined{
 const node=session.nodes[fromId];
 if(!node||!session.nodes[targetId]||fromId===targetId||!authoredSceneTargets(node).includes(targetId))return 'This is not an authored exit.';
 const pending=pendingHazardIssue(state.simpleHazardStates);if(pending)return pending;
 if(node.type==='combat'&&!combatVictoryRecorded(session.id,node.id,state.flags,state.xpLedger??[]))return 'Win this encounter before continuing the expedition.';
 const challengeIssue=challengeExitIssue(node,targetId,state.flags);
 if(challengeIssue)return challengeIssue;
 if(node.type==='hub'){
  if(targetId===node.climaxNodeId&&hubSegmentsSpent(node,state.visitedLeadIds)<(node.minTimeSegmentsRequired??0))return 'Complete the required leads first.';
  const leads=node.leads.filter(l=>l.targetNodeId===targetId);
  if(targetId!==node.climaxNodeId&&leads.length&&!leads.some(l=>(l.id===authorizedLeadId||state.visitedLeadIds.includes(l.id))&&hubLeadAvailable(node,l,state.visitedLeadIds,state.flags)))return 'This lead is unavailable.';
 }
 if(node.type==='exploration'){
  if(node.hotspots.some(h=>state.squeezeProgress?.[h.id]?.stuck))return 'Free the stuck Pathfinder before leaving this scene.';
  const lock=explorationLock(node,state.hotspotResults,state.squeezeProgress);
  if(lock)return lock;
 }
 if(node.type==='hub'||node.type==='exploration'){
  const ordinary=node.type==='hub'?targetId===node.climaxNodeId||node.leads.some(l=>l.targetNodeId===targetId):targetId===node.nextNodeId||targetId===node.returnNodeId;
  if(!ordinary&&!node.mapConfig?.markers.some(m=>m.targetNodeId===targetId&&(m.kind==='exit'||m.kind==='climax')&&mapExitVisible(m,state.flags,state.discoveredMarkerIds,state.hotspotResults)))return 'Discover this exit first.';
 }
 return undefined;
}
