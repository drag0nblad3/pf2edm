import type {DegreeOfSuccess,InfiltrationScene} from '../../types/pf2e';

export interface InfiltrationProgress {
 beat:number; awareness:number; infiltrationPoints:number;
 obstacleProgress:Record<string,number>; clearedObstacleIds:string[];
 actedIds:string[]; flagsEarned:string[];
 lootEarned:Array<{name:string;gpValue:number;description:string;equipmentSourceId?:string}>;
 outcome:'active'|'clean'|'blown';
}
export function infiltrationCheckDelta(degree:DegreeOfSuccess,awarenessDeltaOnCrit=-1){
 return {ipGain:degree==='criticalSuccess'?2:degree==='success'?1:0,
  awareDelta:degree==='criticalSuccess'?awarenessDeltaOnCrit:degree==='failure'?1:degree==='criticalFailure'?2:0};
}
export function offerInfiltrationReroll(degree:DegreeOfSuccess,heroPoints:number,isReroll:boolean){
 return !isReroll&&heroPoints>0&&(degree==='failure'||degree==='criticalFailure');
}
/** Commit exactly one selected check outcome, after the fortune decision.
 * Does not roll, spend Hero Points, or touch state while a roll is pending. */
export function settleInfiltrationCheck(scene:InfiltrationScene,state:InfiltrationProgress,actorId:string,eligibleIds:readonly string[],obstacleId:string,degree:DegreeOfSuccess,awarenessDeltaOnCrit?:number):InfiltrationProgress|undefined{
 const obstacle=scene.obstacles.find(o=>o.id===obstacleId);
 if(!obstacle||state.outcome!=='active'||!eligibleIds.includes(actorId)||state.actedIds.includes(actorId))return;
 const {ipGain,awareDelta}=infiltrationCheckDelta(degree,awarenessDeltaOnCrit);
 const awareness=Math.max(0,state.awareness+awareDelta);
 const progress=(state.obstacleProgress[obstacleId]??0)+ipGain;
 const newlyCleared=!state.clearedObstacleIds.includes(obstacleId)&&progress>=obstacle.pointsRequired;
 const clearedObstacleIds=newlyCleared?[...state.clearedObstacleIds,obstacleId]:state.clearedObstacleIds;
 const infiltrationPoints=state.infiltrationPoints+ipGain;
 const flags=new Set(state.flagsEarned),loot=[...state.lootEarned];
 const addLoot=(item:InfiltrationProgress['lootEarned'][number]|undefined)=>{if(item&&!loot.some(l=>l.name===item.name))loot.push(item);};
 if(newlyCleared){if(obstacle.setsFlagOnClear)flags.add(obstacle.setsFlagOnClear);addLoot(obstacle.lootFound);}
 for(const threshold of scene.awarenessThresholds)if(awareness>=threshold.points&&threshold.setsFlag)flags.add(threshold.setsFlag);
 let outcome:InfiltrationProgress['outcome']='active';
 if(awareness>=scene.maxAwareness){outcome='blown';flags.add(scene.blownCoverFlag);}
 else if(infiltrationPoints>=scene.targetInfiltrationPoints){outcome='clean';flags.add(scene.cleanInfiltrationFlag);for(const flag of scene.cleanBonusFlags??[])flags.add(flag);addLoot(scene.cleanLoot);}
 const acted=[...state.actedIds,actorId];
 const nextBeat=outcome==='active'&&eligibleIds.every(id=>acted.includes(id));
 return {beat:state.beat+(nextBeat?1:0),awareness,infiltrationPoints,obstacleProgress:{...state.obstacleProgress,[obstacleId]:progress},clearedObstacleIds,actedIds:nextBeat?[]:acted,flagsEarned:[...flags],lootEarned:loot,outcome};
}
