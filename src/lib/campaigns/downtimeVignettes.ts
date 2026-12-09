import type {DowntimeScene} from '../../types/pf2e';
import type {DowntimeProgress} from '../../components/DowntimeSceneView';

const key=(sceneId:string,pcId:string)=>JSON.stringify([sceneId,pcId]);
/** Legacy saves had a single unscoped entry per PC. Admit it only when
 * its vignette and response actually belong to this scene. */
export function sceneDowntimeProgress(scene:DowntimeScene,partyIds:readonly string[],saved:DowntimeProgress):DowntimeProgress{
 const result:DowntimeProgress={};
 for(const id of partyIds){
  const entry=saved[key(scene.id,id)]??saved[id];
  const vignette=scene.vignettes.find(v=>v.id===entry?.vignetteId);
  if(vignette&&entry&&(!entry.responseId||vignette.responses.some(r=>r.id===entry.responseId)))result[id]=entry;
 }
 return result;
}
export function saveSceneDowntimeProgress(scene:DowntimeScene,partyIds:readonly string[],saved:DowntimeProgress,next:DowntimeProgress):DowntimeProgress{
 const result={...saved};
 for(const id of partyIds){
  const old=result[id];
  if(old&&scene.vignettes.some(v=>v.id===old.vignetteId))delete result[id];
  delete result[key(scene.id,id)];
 }
 for(const [id,entry] of Object.entries(sceneDowntimeProgress(scene,partyIds,next)))result[key(scene.id,id)]=entry;
 return result;
}
