import { readFrontierSeed } from './validate-frontier-seed.mjs';
import {pathToFileURL} from 'node:url';
export function auditFrontierProgression(quests){
 const costs={"-4":10,"-3":15,"-2":20,"-1":30,"0":40,"1":60,"2":80,"3":120,"4":160};
 function reward(q,l){return(q.encounters??[]).reduce((sum,e)=>{if(e.kind==="combat")return sum+(e.enemies??[]).reduce((a,n)=>a+(costs[n.level-l]??0)*n.count,0);if(e.kind==="hazard"){const c=costs[e.hazard.level-l]??0;return sum+(e.hazard.complex?c:c/5)}return sum+e.xp},0)}
 const compare=(a,b)=>a<b?-1:a>b?1:0;
 function route(skipOptional,preferShort){
  let level=1,xp=0,history=[],used=new Set();
  while(level<20){
   const eligible=quests.filter(q=>q.level<=level&&!used.has(q.id)&&(q.prerequisiteIds??[]).every(id=>used.has(id))&&(!skipOptional||!q.optional));
   if(!eligible.length)break;
   eligible.sort((a,b)=>b.level-a.level||(preferShort?reward(a,level)-reward(b,level):reward(b,level)-reward(a,level))||compare(a.id,b.id));
   const q=eligible[0],award=reward(q,level);used.add(q.id);history.push({id:q.id,partyLevel:level,xp:award});xp+=award;while(xp>=1000&&level<20){xp-=1000;level++}
  }
  return {level,xp,questCount:history.length,optionalCount:history.filter(h=>quests.find(q=>q.id===h.id).optional).length,history};
 }
 return {status:"provisional",assumptions:["All challenges selected are resolved successfully at starting party level; one reward per obstacle.","All draft accomplishments actually qualify; hazards resolved manually.","No travel time, faction choices, discovery, party-size changes, gear wealth or failed encounter simulation.","Out-of-band lower-level foes contribute zero in this conservative estimate; no scaling of foes."],band:Array.from({length:20},(_,i)=>{const level=i+1,qs=quests.filter(q=>q.level===level),total=qs.reduce((a,q)=>a+reward(q,level),0);return {level,questCount:qs.length,xp:total,afterSkippingLargest:total-Math.max(...qs.map(q=>reward(q,level)))};}),routes:[{id:"primary-highest-reward",...route(true,false)},{id:"shorter-optional-first",...route(false,true)}]};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [,,,o]=readFrontierSeed();console.log(JSON.stringify(auditFrontierProgression([...o.opening,...o.sideOpportunities]),null,2))}
