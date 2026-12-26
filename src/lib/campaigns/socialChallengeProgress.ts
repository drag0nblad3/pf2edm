import type {DegreeOfSuccess,InfluenceScene,ChaseScene} from '../../types/pf2e';

/** Skill words used to match an NPC's influence weaknesses and resistances to a check. */
const SKILL_WORDS: Record<string, string[]> = {
  acrobatics: ['acrobatics'], arcana: ['arcana', 'arcane'], athletics: ['athletics'], crafting: ['crafting'],
  deception: ['deception', 'bluff', 'lie', 'lying'], diplomacy: ['diplomacy', 'polite', 'courtesy'],
  intimidation: ['intimidation', 'threat', 'intimidate'], medicine: ['medicine'], nature: ['nature', 'primal'],
  occultism: ['occultism', 'occult'], performance: ['performance'], religion: ['religion', 'divine'],
  society: ['society', 'history', 'etiquette'], stealth: ['stealth'], survival: ['survival'], thievery: ['thievery'],
};

/**
 * Influence (GM Core): a check that plays to an NPC's weakness gets an easier DC, one that hits a
 * resistance a harder DC. The app uses -2 / +2 when the weakness or resistance names the skill.
 */
export function influenceDcFor(npc: { weaknesses: string[]; resistances: string[] }, skill: string, baseDc: number): { dc: number; note?: string } {
  const words = SKILL_WORDS[skill] ?? [skill];
  const hits = (list: string[]) => list.find((w) => words.some((x) => w.toLowerCase().includes(x)));
  const weak = hits(npc.weaknesses);
  const resist = hits(npc.resistances);
  if (weak && !resist) return { dc: baseDc - 2, note: `weakness: ${weak}` };
  if (resist && !weak) return { dc: baseDc + 2, note: `resistance: ${resist}` };
  return { dc: baseDc };
}

/** Shared point delta and round/threshold settlement for the live boards and
 * explicitly requested campaign simulator. Fortune decisions remain with callers. */
export const challengePointDelta=(degree:DegreeOfSuccess)=>degree==='criticalSuccess'?2:degree==='success'?1:degree==='criticalFailure'?-1:0;
export function influenceAwards(scene:InfluenceScene,pointsByNpc:Readonly<Record<string,number>>){
 const flagsEarned:string[]=[],noticedSeeds:string[]=[],parts:string[]=[];
 for(const npc of scene.npcs){
  const pts=pointsByNpc[npc.id]??0,unlocked=npc.thresholds.filter(t=>pts>=t.points);
  for(const u of unlocked){flagsEarned.push(u.setsFlag);if(u.noticesSeedId)noticedSeeds.push(u.noticesSeedId);}
  parts.push(npc.name+': '+pts+' pts'+(unlocked.length?' ('+unlocked.map(u=>u.rewardTitle).join(', ')+')':''));
 }
 return {flagsEarned,noticedSeeds,parts};
}
export interface ChaseProgress {round:number;obstacleIndex:number;chasePoints:number;actedIds:string[];outcome:'active'|'won'|'lost'}
/** Where a quarry that keeps its own pace stands this round. It moves first. */
export const quarryObstacle=(scene:ChaseScene,round:number)=>scene.quarryPace?scene.quarryLeadStart+round:undefined;
export function settleChaseCheck(scene:ChaseScene,state:ChaseProgress,actorId:string,eligibleIds:readonly string[],earnedPoints:number):ChaseProgress|undefined{
 if(state.outcome!=='active'||!eligibleIds.includes(actorId)||state.actedIds.includes(actorId)||!scene.obstacles[state.obstacleIndex])return;
 const newPts=Math.max(0,state.chasePoints+earnedPoints),req=scene.obstacles[state.obstacleIndex]?.chasePointsRequired??4;
 const obstacleIndex=state.obstacleIndex+(newPts>=req?1:0),chasePoints=newPts>=req?0:newPts;
 if(obstacleIndex>=scene.obstacles.length)return {...state,obstacleIndex,chasePoints:0,outcome:'won'};
 const quarry=quarryObstacle(scene,state.round);
 if(quarry!==undefined&&obstacleIndex>=quarry)return {...state,obstacleIndex,chasePoints,outcome:'won'};
 const actedIds=[...state.actedIds,actorId],roundComplete=eligibleIds.every(id=>actedIds.includes(id));
 if(roundComplete&&(quarry===undefined?state.round>=scene.maxRounds:quarry+1>=scene.obstacles.length))return {...state,obstacleIndex,chasePoints,outcome:'lost'};
 return {...state,obstacleIndex,chasePoints,round:state.round+(roundComplete?1:0),actedIds:roundComplete?[]:actedIds};
}
