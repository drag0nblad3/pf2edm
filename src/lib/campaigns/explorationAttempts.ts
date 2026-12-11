import {useRef,useState} from 'react';
import type {ExplorationScene,SessionModule} from '../../types/pf2e';
import type {SqueezeProgress} from '../rules/exploration/squeeze';
import {commitHotspotResult} from '../campaignExploration';
import type {SavedSessionProgress} from './sessionProgress';
import {restoreSimpleHazardState,type SimpleHazardState} from '../rules/exploration/hazardState';
import {validRearmCooldown} from '../rules/effects/rearmLifecycle';
import {echoResetSeconds} from '../rules/exploration/echoHazard';
import {areaHazardById} from '../../data/campaigns/starstone/areaHazardPlacements';
import {bindPublishedAreaHazard} from '../rules/exploration/publishedAreaHazard';
import {STARSTONE_LATER_HAZARD_BINDINGS,STARSTONE_BASIC_SAVE_HAZARD_BINDINGS} from '../../data/campaigns/starstone/hazardPlacements';

const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** Reserve the actual result synchronously before granting loot, spending a
 * spell or advancing time. React's queued state is a display projection. */
export function reserveExplorationResult(ref:{current:Record<string,string>},scene:ExplorationScene,id:string,result:string):boolean{
 const hotspot=scene.hotspots.find(h=>h.id===id);
 if(!hotspot)return false;
 const next=commitHotspotResult(scene,ref.current,hotspot,result);
 if(next===ref.current)return false;
 ref.current=next;return true;
}
export function useExplorationAttempts(saved?:SavedSessionProgress|null){
 const [hotspotResults,setHotspotResults]=useState<Record<string,string>>(()=>saved?.hotspotResults??{});
 const [squeezeProgress,setSqueezeProgress]=useState<Record<string,SqueezeProgress>>(()=>saved?.squeezeProgress??{});
 const resultsNow=useRef(hotspotResults),squeezeNow=useRef(squeezeProgress);
 const claimHotspot=(scene:ExplorationScene,id:string,result:string)=>{
  if(!reserveExplorationResult(resultsNow,scene,id,result))return false;
  setHotspotResults(resultsNow.current);return true;
 };
 const publishSqueeze=(id:string,value:SqueezeProgress)=>{squeezeNow.current={...squeezeNow.current,[id]:value};setSqueezeProgress(squeezeNow.current);};
 const resetExplorationAttempts=()=>{resultsNow.current={};squeezeNow.current={};setHotspotResults({});setSqueezeProgress({});};
 return {hotspotResults,squeezeProgress,resultsNow,squeezeNow,claimHotspot,publishSqueeze,resetExplorationAttempts};
}
export function pendingHazardIssue(states:Readonly<Record<string,SimpleHazardState>>|undefined):string|undefined{
 return Object.values(states??{}).some(s=>s.phase==='trigger-pending')?'Resolve the pending hazard before continuing.':undefined;
}
/** No automatic rearming, accepting a foreign placement, or leaving behind
 * a reserved trigger. This validates the persisted envelope, not damage math. */
export function explorationCheckpointIssue(session:SessionModule,saved:Pick<SavedSessionProgress,'currentNodeId'|'hotspotResults'|'squeezeProgress'|'simpleHazardStates'|'simpleHazardReceipts'>,partyIds:readonly string[]):string|undefined{
 const scenes=Object.values(session.nodes).filter((n):n is ExplorationScene=>n.type==='exploration');
 const hotspots=scenes.flatMap(scene=>(scene.hotspots??[]).map(h=>({scene,h})));
 if(!object(saved.hotspotResults)||Object.entries(saved.hotspotResults).some(([id,result])=>typeof result!=='string'||!result||!hotspots.some(row=>row.h.id===id)))return 'Invalid exploration result';
 if(saved.squeezeProgress!==undefined){
  if(!object(saved.squeezeProgress))return 'Invalid squeeze checkpoint';
  for(const [id,p] of Object.entries(saved.squeezeProgress)){
   const row=hotspots.find(x=>x.h.id===id&&x.h.squeeze);
   if(!row||!object(p)||typeof p.actorId!=='string'||!partyIds.includes(p.actorId)||typeof p.stuck!=='boolean'||typeof p.message!=='string'||p.stuck&&(row.scene.id!==saved.currentNodeId||!!saved.hotspotResults[id]))return 'Invalid squeeze checkpoint';
  }
 }
 const placements=scenes.flatMap(scene=>(scene.hazardPlacements??[]).map(h=>({scene,h})));
 const states=saved.simpleHazardStates??{},receipts=saved.simpleHazardReceipts??{};
 if(!object(states)||!object(receipts))return 'Invalid hazard checkpoint';
 for(const [id,value] of Object.entries(states)){
  const matches=placements.filter(row=>row.h.id===id);
  if(!matches.length||new Set(matches.map(row=>row.h.sourceId)).size!==1)return 'Unknown or ambiguous hazard placement';
  const {h}=matches[0],state=restoreSimpleHazardState({placementId:id,sourceId:h.sourceId},value);
  if(!state)return 'Invalid hazard state';
  if(state.phase==='cooldown'&&(id!=='hazard-s22-memorial-symphony'||STARSTONE_LATER_HAZARD_BINDINGS[id]?.sourceId!==h.sourceId||!validRearmCooldown(state,echoResetSeconds)))return 'Invalid hazard reset checkpoint';
  if(state.phase==='trigger-pending'||state.phase==='spent'){
   const area=areaHazardById(id);
   const allowedTargets=area?partyIds.map(pid=>'comb-pc-'+pid):partyIds;
   if(!allowedTargets.includes(state.targetId)||area&&state.phase==='trigger-pending')return 'Invalid hazard target';
   if(state.phase==='trigger-pending'&&(!matches.some(row=>row.scene.id===saved.currentNodeId)||Object.hasOwn(receipts,id)))return 'Invalid pending hazard';
   if(state.phase==='spent'){
    const receipt=receipts[id];
    if(!receipt||receipt.status!=='completed'||receipt.request?.id!==state.transactionId||receipt.request.actorId!==id||!receipt.request.targetIds?.length||receipt.request.targetIds[0]!==state.targetId||new Set(receipt.request.targetIds).size!==receipt.request.targetIds.length||receipt.request.targetIds.some(target=>!allowedTargets.includes(target))||receipt.request.targetIds.length!==1&&!area&&!STARSTONE_BASIC_SAVE_HAZARD_BINDINGS[id]||receipt.request.choices?.sourceId!==h.sourceId)return 'Invalid hazard receipt';
    if(area){const binding=bindPublishedAreaHazard(area.geometry,{encounter:area.board,responsesAuthorized:true});
     if(!binding||!matches.some(m=>m.scene.id===area.sceneId)||receipt.request.actionId!==binding.triggerId||receipt.request.choices?.boardId!==area.board.id||receipt.request.choices?.triggerCell!==area.geometry.triggerCell||receipt.request.choices?.effectCell!==area.geometry.effectCell)return 'Invalid spatial hazard receipt';
    }
   }
  }else if(Object.hasOwn(receipts,id))return 'Unexpected hazard receipt';
 }
 if(Object.keys(receipts).some(id=>!Object.hasOwn(states,id)))return 'Orphaned hazard receipt';
 return undefined;
}
