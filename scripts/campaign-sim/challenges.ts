import type {CharacterSheet,InfluenceScene,ChaseScene,InfiltrationScene} from '../../src/types/pf2e';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {dieRollerFromRandom} from '../../src/lib/rules/resolution/checks';
import {canParticipate,challengeModifier,resolveChallengeCheck} from '../../src/lib/campaigns/challengeChecks';
import {influenceDcFor,influenceAwards,challengePointDelta,settleChaseCheck,type ChaseProgress} from '../../src/lib/campaigns/socialChallengeProgress';
import {infiltrationApproachCheck,rollChaseApproach,rollInfiltrationApproach} from '../../src/lib/campaigns/infiltrationSkillChecks';
import {settleInfiltrationCheck,type InfiltrationProgress} from '../../src/lib/campaigns/infiltrationProgress';
import {challengeMinutes,infiltrationMinutes} from '../../src/lib/campaigns/challengeRewards';

type Challenge=InfluenceScene|ChaseScene|InfiltrationScene;
export type ChallengeRun={nodeId:string;status:'completed'|'blocked'|'limit';outcome:string;flags:string[];noticedSeeds:string[];minutes:number;checks:number;reason?:string;progress?:unknown};
export function simulateChallenge(scene:Challenge,party:CharacterSheet[],seed:number,maxActions=200):ChallengeRun{
 const rng=new SeededRandom(seed),roll=dieRollerFromRandom(rng),eligible=party.filter(canParticipate),ids=eligible.map(pc=>pc.id);
 let checks=0;
 const report=(status:ChallengeRun['status'],outcome:string,flags:string[]=[],minutes=0,progress?:unknown,noticedSeeds:string[]=[],reason?:string):ChallengeRun=>({nodeId:scene.id,status,outcome,flags,noticedSeeds,minutes,checks,progress,...(reason?{reason}:{})});
 if(!ids.length)return report('blocked','no eligible actors',[],0,undefined,[],'Party cannot participate');
 try{
  if(scene.type==='influence'){
   const points:Record<string,number>=Object.fromEntries(scene.npcs.map(n=>[n.id,0]));
   for(let round=1;round<=scene.totalRounds;round++){
    for(const actor of eligible){
     if(checks>=maxActions)return report('limit','round budget',[],0,points);
     const options=scene.npcs.flatMap(npc=>npc.influenceSkills.filter(o=>actor.skills?.[o.skill]).map(o=>({npc,option:o,dc:influenceDcFor(npc,o.skill,o.dc).dc})))
      .filter(o=>o.npc.thresholds.some(t=>t.points>points[o.npc.id]))
      .sort((a,b)=>(challengeModifier(actor,b.option.skill)-b.dc)-(challengeModifier(actor,a.option.skill)-a.dc));
     if(!options.length)continue;
     const {npc,option,dc}=options[0],check=resolveChallengeCheck(actor,option.skill,dc,roll);
     if(!check)return report('blocked','influence check unavailable',[],0,points);
     points[npc.id]=Math.max(0,points[npc.id]+challengePointDelta(check.degree));checks++;
    }
   }
   const earned=influenceAwards(scene,points);
   return report('completed','parley concluded',earned.flagsEarned,challengeMinutes(scene),points,earned.noticedSeeds);
  }
  if(scene.type==='chase'){
   let state:ChaseProgress={round:1,obstacleIndex:0,chasePoints:0,actedIds:[],outcome:'active'};
   for(let step=0;step<maxActions&&state.outcome==='active';step++){
    const obstacle=scene.obstacles[state.obstacleIndex];if(!obstacle)return report('blocked','missing obstacle',[],0,state);
    const unacted=ids.filter(id=>!state.actedIds.includes(id));
    const options=obstacle.approaches.flatMap(approach=>{const check=infiltrationApproachCheck(approach,party,unacted);return check?[{approach,actor:check.actor}]:[];});
    const choice=options.sort((a,b)=>(challengeModifier(b.actor,b.approach.skill)-b.approach.dc)-(challengeModifier(a.actor,a.approach.skill)-a.approach.dc))[0];
    if(!choice)return report('blocked','no legal chase approach',[],0,state);
    const check=rollChaseApproach(choice.approach,party,unacted,choice.actor.id,roll);
    if(!check)return report('blocked','chase check unavailable',[],0,state);
    checks++;
    const next=settleChaseCheck(scene,state,choice.actor.id,ids,challengePointDelta(check.degree));
    if(!next)return report('blocked','chase settlement unavailable',[],0,state);
    state=next;
   }
   if(state.outcome==='active')return report('limit','chase action budget',[],0,state);
   return report('completed',state.outcome,[state.outcome==='won'?scene.winFlag:scene.loseFlag].filter(Boolean),challengeMinutes(scene),state);
  }
  const vector=[...scene.entryVectors].sort((a,b)=>a.startingAwareness-b.startingAwareness)[0];
  if(!vector)return report('blocked','missing entry vector');
  let state:InfiltrationProgress={beat:1,awareness:vector.startingAwareness,infiltrationPoints:0,obstacleProgress:{},clearedObstacleIds:[],actedIds:[],flagsEarned:vector.setsFlag?[vector.setsFlag]:[],lootEarned:[],outcome:'active'};
  for(let step=0;step<maxActions&&state.outcome==='active';step++){
   const unacted=ids.filter(id=>!state.actedIds.includes(id));
   const obstacles=scene.obstacles.filter(o=>!state.clearedObstacleIds.includes(o.id));
   const options=(obstacles.length?obstacles:scene.obstacles).flatMap(obstacle=>obstacle.approaches.flatMap(approach=>{const check=infiltrationApproachCheck(approach,party,unacted);return check?[{obstacle,approach,actor:check.actor}]:[];}));
   const choice=options.sort((a,b)=>(challengeModifier(b.actor,b.approach.skill)-b.approach.dc)-(challengeModifier(a.actor,a.approach.skill)-a.approach.dc))[0];
   if(!choice)return report('blocked','no legal infiltration approach',state.flagsEarned,0,state);
   const check=rollInfiltrationApproach(choice.approach,party,unacted,choice.actor.id,roll);
   if(!check)return report('blocked','infiltration check unavailable',state.flagsEarned,0,state);
   checks++;
   const next=settleInfiltrationCheck(scene,state,choice.actor.id,ids,choice.obstacle.id,check.degree,choice.approach.awarenessDeltaOnCrit);
   if(!next)return report('blocked','infiltration settlement unavailable',state.flagsEarned,0,state);
   state=next;
  }
  return report(state.outcome==='active'?'limit':'completed',state.outcome,state.flagsEarned,infiltrationMinutes(scene,state.beat),state);
 }catch(e){return report('blocked','exception',[],0,undefined,[],e instanceof Error?e.message:String(e));}
}
