import {createCampaignState} from '../src/data/campaigns/factory';
import {resolveExplorationCheck,resolveExplorationAttempt,requiresExplorationCheck} from '../src/lib/campaignExploration';
import {bestChallengeActor,resolveChallengeCheck} from '../src/lib/campaigns/challengeChecks';
import {infiltrationApproachCheck,rollInfiltrationApproach,rollChaseApproach} from '../src/lib/campaigns/infiltrationSkillChecks';
import {hazardSearchChoices,attemptHazardSearch} from '../src/lib/campaigns/hazardSearch';
import {simulateChallenge,type ChallengeRun} from './campaign-sim/challenges';
import {probeDialogue,probePuzzle,probeSpecialHotspot} from './campaign-sim/scenes';
import {simulateHazard,type HazardRun} from './campaign-sim/hazards';
import {adjustApEncounter} from '../src/lib/campaigns/apFramework/compiler';
import {getAdventurePathModule} from '../src/lib/campaigns/apFramework/registry';
import {simulateEncounter,type EncounterRun} from './campaign-sim/encounter';
import {activeParty,isolatedParty,simulateRoute} from './campaign-sim/journey';

const args=process.argv.slice(2);
function integer(name:string, fallback:number,min:number,max:number){
 const index=args.indexOf(name);if(index===-1)return fallback;
 const value=Number(args[index+1]);if(!Number.isSafeInteger(value)||value<min||value>max)throw Error('Invalid '+name);
 return value;
}
const initial=createCampaignState();
const sessions=[...initial.sessions].sort((a,b)=>a.sessionNumber-b.sessionNumber);
const through=integer('--through',sessions.at(-1)?.sessionNumber??0,0,1000);
const from=integer('--from',0,0,through),maxRounds=integer('--rounds',12,1,100),seed=integer('--seed',42,0,0xffffffff);
const seedCount=integer('--seeds',1,1,10),routeOnly=args.includes('--route-only'),nativeJourney=args.includes('--native-journey');
if(nativeJourney&&routeOnly)throw Error('Choose either --native-journey or --route-only');
const report:{scope:{from:number;through:number;routeOnly:boolean;nativeJourney:boolean;maxRounds:number;seeds:number[]};sessions:unknown[];summary:Record<string,number>}={
 scope:{from,through,routeOnly,nativeJourney,maxRounds,seeds:Array.from({length:seedCount},(_,i)=>(seed+i)>>>0)},
 sessions:[],summary:{authored:0,routeSettled:0,routeFixtures:0,nativeRouteVictories:0,nativeRouteCombatFailures:0,routeBlocked:0,routeNotReached:0,encounters:0,runs:0,victory:0,defeat:0,blocked:0,limit:0,notRun:0,skillChecks:0,skillBlocked:0,hazardSearches:0,hazardSearchBlocked:0,hazards:0,hazardResolved:0,hazardAvoided:0,hazardBlocked:0,hazardLimit:0,hazardDefeat:0,hazardNotRun:0,challenges:0,challengeCompleted:0,challengeBlocked:0,challengeLimit:0,challengeNotRun:0,puzzles:0,puzzleSolvable:0,puzzleBlocked:0,puzzleNotRun:0,dialogueChecks:0,dialogueBlocked:0}
};
let state=initial,isolated=initial,journeyBlock:string|undefined;
for(const session of sessions.filter(s=>s.sessionNumber<=through)){
 const selected=session.sessionNumber>=from;
 const original=state;
 const route=journeyBlock?undefined:simulateRoute(state,session,nativeJourney?{seed:(seed+session.sessionNumber*1000)>>>0,maxRounds}:undefined);
 if(route){state=route.state;if(route.status==='blocked')journeyBlock='Session '+session.sessionNumber+': '+route.reason;}
 if(!selected)continue;
 const s=report.summary;s.authored++;
 if(route){s.routeFixtures+=route.fixtures.length;s.nativeRouteVictories+=route.combatRuns?.filter(r=>r.run.status==='victory').length??0;s.nativeRouteCombatFailures+=route.combatRuns?.filter(r=>r.run.status!=='victory').length??0;}
 if(route?.status==='settled')s.routeSettled++;else if(route)s.routeBlocked++;else s.routeNotReached++;
 const routeReport=route?{status:route.status,reason:route.reason,scenes:route.scenes,actualChecks:route.actualChecks,fixtures:route.fixtures,combatRuns:route.combatRuns,challengeRuns:route.challengeRuns,runeTransfers:route.runeTransfers,endingLevels:activeParty(state).map(pc=>({id:pc.id,level:pc.level}))}:{status:'not-reached',reason:journeyBlock};
 // Use pre-expedition characters when the continuous journey reached this
 // chapter. Otherwise independently advance the same real saved plans.
 const partyAtEntry=activeParty(original);
 const usable=route&&partyAtEntry.every(p=>p.level===session.levelRange.min);
 const independent=usable?{party:partyAtEntry,state:original}:isolatedParty(isolated,session.levelRange.min);
 if(independent.party.length)isolated=independent.state;
 const party=independent.party;
 const combat:{nodeId:string;encounterId:string;title:string;runs:EncounterRun[];reason?:string}[]=[];
 const hazards:HazardRun[]=[],challenges:ChallengeRun[]=[],puzzles:ReturnType<typeof probePuzzle>[]=[],dialogue:{nodeId:string;options:ReturnType<typeof probeDialogue>}[]=[];
 const skillResults:{nodeId:string;kind:string;id:string;status:string;detail?:string}[]=[];
 const skill=(nodeId:string,kind:string,id:string,work:()=>string|undefined)=>{
  try{const detail=work();if(detail){s.skillChecks++;skillResults.push({nodeId,kind,id,status:'resolved',detail});}
   else{s.skillBlocked++;skillResults.push({nodeId,kind,id,status:'unavailable'});}}
  catch(e){s.skillBlocked++;skillResults.push({nodeId,kind,id,status:'blocked',detail:String(e)});}
 };
 for(const node of Object.values(session.nodes)){
  if(node.type==='combat'){
   s.encounters++;
   const row:{nodeId:string;encounterId:string;title:string;runs:EncounterRun[];reason?:string}={nodeId:node.id,encounterId:node.encounter.id,title:node.title,runs:[]};
   if(routeOnly||!party.length){s.notRun++;row.reason=routeOnly?'Route-only diagnostic':('reason' in independent?independent.reason:'No legal party')??'No legal party';}
   else for(const n of report.scope.seeds){
    const result=simulateEncounter(independent.state,structuredClone(party),adjustApEncounter(getAdventurePathModule(independent.state.campaignDefinitionId),independent.state,node.encounter,independent.state.worldFlags),[...independent.state.worldFlags],n,maxRounds);
    row.runs.push(result);s.runs++;s[result.status]++;
   }
   combat.push(row);
  }
  if(node.type==='exploration'&&node.hazardPlacements?.length){
   for(const placement of node.hazardPlacements){
    s.hazards++;
    if(routeOnly||!party.length){s.hazardNotRun++;continue;}
    const run=simulateHazard(session,node,placement.id,party,(seed+session.sessionNumber)>>>0);
    hazards.push(run);const key='hazard'+run.status[0].toUpperCase()+run.status.slice(1);s[key]++;
   }
  }
  if(node.type==='influence'||node.type==='chase'||node.type==='infiltration'){
   s.challenges++;
   if(routeOnly||!party.length)s.challengeNotRun++;
   else{const run=simulateChallenge(node,party,(seed+session.sessionNumber)>>>0);challenges.push(run);s['challenge'+run.status[0].toUpperCase()+run.status.slice(1)]++;}
  }
  if(node.type==='exploration'&&node.optionalPuzzle){
   s.puzzles++;
   if(routeOnly||!party.length)s.puzzleNotRun++;
   else{const run=probePuzzle(node.optionalPuzzle,party,(seed+session.sessionNumber)>>>0);puzzles.push(run);s[run.status==='solvable'?'puzzleSolvable':'puzzleBlocked']++;}
  }
  if(routeOnly||!party.length)continue;
  if(node.type==='conversation'){
   const options=probeDialogue(node,party,(seed+session.sessionNumber)>>>0);dialogue.push({nodeId:node.id,options});
   s.dialogueChecks+=options.filter(o=>o.status==='resolved').length;s.dialogueBlocked+=options.filter(o=>o.status==='blocked').length;
  }
  if(node.type==='exploration'){
   for(const h of node.hotspots){
    if(h.utilitySpell||h.squeeze||h.animalEmpathy){const p=probeSpecialHotspot(h,party);skillResults.push({nodeId:node.id,kind:'special-exploration',id:h.id,...p});if(p.status==='blocked')s.skillBlocked++;continue;}
    skill(node.id,'exploration',h.id,()=>{
     const check=resolveExplorationCheck(h,party,'auto');
     if(requiresExplorationCheck(h)&&!check)return;
     const result=resolveExplorationAttempt(h,check,()=>10);
     return result?.check?.degree??(result?'no-roll':'');
    });
   }
   if(node.hazardPlacements?.length){
    try{
     const searchers=party.map(pc=>({...pc,explorationActivity:'Search' as const}));
     const empty={states:{},flags:[]};
     const choice=hazardSearchChoices(node,empty,searchers,{}),actor=choice?.actors[0];
     const found=actor?attemptHazardSearch(node,empty,searchers,{},actor.id,()=>20):undefined;
     if(found){s.hazardSearches++;skillResults.push({nodeId:node.id,kind:'hazard-search',id:found.placementId,status:'resolved',detail:found.discovered?'discovered':'not discovered'});}
     else{s.hazardSearchBlocked++;skillResults.push({nodeId:node.id,kind:'hazard-search',id:node.hazardPlacements[0].id,status:'unavailable'});}
    }catch(e){s.hazardSearchBlocked++;skillResults.push({nodeId:node.id,kind:'hazard-search',id:node.hazardPlacements[0].id,status:'blocked',detail:String(e)});}
   }
  }else if(node.type==='influence'){
   for(const npc of node.npcs)for(const option of [...npc.discoverySkills,...npc.influenceSkills]){
    skill(node.id,'influence',npc.id+':'+option.skill,()=>{const actor=bestChallengeActor(party,option.skill);return actor?resolveChallengeCheck(actor,option.skill,option.dc,()=>10)?.degree:undefined;});
   }
  }else if(node.type==='chase'||node.type==='infiltration'){
   const ids=party.map(p=>p.id);
   if(node.type==='chase')for(const obstacle of node.obstacles)for(const approach of obstacle.approaches)skill(node.id,'chase',approach.id,()=>{
    const check=infiltrationApproachCheck(approach,party,ids);return check?rollChaseApproach(approach,party,ids,check.actor.id,()=>10)?.degree:undefined;
   });
   else for(const obstacle of node.obstacles)for(const approach of obstacle.approaches)skill(node.id,'infiltration',approach.id,()=>{
    const check=infiltrationApproachCheck(approach,party,ids);return check?rollInfiltrationApproach(approach,party,ids,check.actor.id,()=>10)?.degree:undefined;
   });
  }
 }
 report.sessions.push({number:session.sessionNumber,id:session.id,title:session.title,level:session.levelRange.min,partySource:usable?'continuous-route-entry':'isolated-saved-plan',party:party.map(pc=>({id:pc.id,level:pc.level,hp:pc.currentHp})),route:routeReport,combat,hazards,challenges,puzzles,dialogue,skillResults});
 console.error('Session '+session.sessionNumber+' level '+session.levelRange.min+': route '+routeReport.status+', '+combat.length+' encounters, '+combat.flatMap(c=>c.runs).filter(r=>r.status==='victory').length+' native victories'+(route?.fixtures.some(f=>f.kind.endsWith('-auto-win')||f.kind.endsWith('-auto-complete'))?', auto-won: '+route.fixtures.filter(f=>f.kind.endsWith('-auto-win')||f.kind.endsWith('-auto-complete')).map(f=>f.nodeId).join(' '):''));
}
console.log(JSON.stringify(args.includes('--summary')?{scope:report.scope,summary:report.summary,routeBlock:journeyBlock}:report,null,2));
if(args.includes('--strict')&&(report.summary.routeBlocked||report.summary.routeNotReached||report.summary.blocked||report.summary.limit||report.summary.defeat||report.summary.notRun||report.summary.skillBlocked||report.summary.hazardSearchBlocked||report.summary.hazardBlocked||report.summary.hazardDefeat||report.summary.hazardLimit||report.summary.hazardNotRun||report.summary.challengeBlocked||report.summary.challengeLimit||report.summary.challengeNotRun||report.summary.puzzleBlocked||report.summary.puzzleNotRun||report.summary.dialogueBlocked||(nativeJourney&&report.summary.routeFixtures)))process.exitCode=1;
