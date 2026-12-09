import {EXPLORATION_TIME} from '../lib/campaigns/explorationTime';
import {sceneDowntimeProgress,saveSceneDowntimeProgress} from '../lib/campaigns/downtimeVignettes';
import {SceneErrorBoundary} from './SceneErrorBoundary';
import {DowntimeSceneView} from './DowntimeSceneView';
import type {SessionRunnerViewContext} from './SessionRunner';

export function SessionDowntimeView({context}:{context:SessionRunnerViewContext}){
 const {session,party,sessionFlags,setSessionNotes,downtimeProgress,setDowntimeProgress,currentNode,resolveNpcPortrait,navigateToNode,addFlagsAndSeeds,allKnownChoices,recordStoryChoice,advanceExplorationTime}=context;
 if(currentNode.type!=='downtime')return null;
 const flag='downtime-complete:'+currentNode.id;
 const proceed=()=>navigateToNode(currentNode.nextNodeId);
 if(sessionFlags.includes(flag))return <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-2"><h2 className="font-semibold">{currentNode.title}</h2><p className="text-xs text-[#9CA3AF]">This evening is already recorded.</p><button type="button" onClick={proceed} className="px-4 py-2 rounded bg-[#D4A24C] text-[#11141B]">Continue</button></section>;
 const ids=party.map(p=>p.id);
 return <SceneErrorBoundary sceneKey={currentNode.id} onRecoverToHub={proceed}>
 <DowntimeSceneView key={currentNode.id} scene={currentNode} sessionNumber={session.sessionNumber} party={party}
 sessionFlags={sessionFlags} storyChoices={allKnownChoices}
 progress={sceneDowntimeProgress(currentNode,ids,downtimeProgress)}
 onProgressChange={next=>setDowntimeProgress(prev=>saveSceneDowntimeProgress(currentNode,ids,prev,next))}
 onRecordChoice={(spec,actor,source)=>recordStoryChoice(spec,actor,currentNode.title,source,'downtime')}
 onSetFlag={f=>addFlagsAndSeeds([f],[])}
 onAddNote={note=>setSessionNotes(prev=>[...prev.filter(n=>n.id!==note.id),note])}
 resolveNpcPortrait={resolveNpcPortrait}
 onContinue={()=>{addFlagsAndSeeds([flag],[]);advanceExplorationTime(EXPLORATION_TIME.downtime,'Party downtime (parallel vignettes)');proceed();}}
 continueLabel={currentNode.nextLabel??'Continue to '+(session.nodes[currentNode.nextNodeId]?.title??'Next Scene')}/>
 </SceneErrorBoundary>;
}
