// Standalone hypothetical competition model, not native combat or live result authority.
import {createCompetition,recordResult,groupStandings,rankCircuit,planChampionshipQualification,completeChampionshipQualification,localGroupSchedule,finalGroupPairings} from './competition.mjs';

function ensure(ok,msg){if(!ok)throw Error(msg);}

function deterministicUnit(seed,scope){
  let h=2166136261;
  const key=JSON.stringify([seed,scope]);
  for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}
  h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
  return (h>>>0)/4294967296;
}

function seededOrder(ids,seed,scope){return [...ids].sort((a,b)=>deterministicUnit(seed,[scope,a])-deterministicUnit(seed,[scope,b])||(a<b?-1:a>b?1:0));}

export function roundRobin(ids,scope){
  ensure(ids.length===4&&new Set(ids).size===4,"Four distinct group teams required");
  const [a,b,c,d]=ids;
  return [[[a,d],[b,c]],[[a,c],[d,b]],[[a,b],[c,d]]].flatMap((pairs,i)=>pairs.map(([a,b],j)=>({id:`${scope}/round-${i+1}/match-${j+1}`,round:i+1,a,b})));
}

export function simulateMatch(seed,scope,a,b,strength,drawRate=.12){
  ensure(a!==b&&Number.isFinite(strength[a])&&Number.isFinite(strength[b]),"Unknown simulated team");
  ensure(drawRate>=0&&drawRate<1,"Invalid draw rate");
  const probability=1/(1+Math.exp((strength[b]-strength[a])/15));
  const draw=deterministicUnit(seed,[scope,"draw"])<drawRate;
  const aWins=deterministicUnit(seed,[scope,"winner"])<probability;
  const magnitude=1+Math.floor(deterministicUnit(seed,[scope,"margin"])*3);
  return {matchId:scope,outcome:draw?"draw":aWins?"a-win":"b-win",differential:draw?0:aWins?magnitude:-magnitude};
}

function knockoutMatch(seed,scope,a,b,strength,seedOrder){
  const result=simulateMatch(seed,scope,a,b,strength);
  const replay=result.outcome==="draw"?simulateMatch(seed,`${scope}/replay`,a,b,strength):null;
  const final=replay??result;
  const winner=final.outcome==="draw"?(seedOrder.indexOf(a)<seedOrder.indexOf(b)?a:b):final.outcome==="a-win"?a:b;
  return {id:scope,a,b,result,replay,winner,loser:winner===a?b:a,decidedBy:final.outcome==="draw"?"seed-tiebreak":replay?"replay":"match"};
}

export function simulateKnockout(seed,scope,entrants,strength,seedOrder){
  ensure([2,4,8,16].includes(entrants.length)&&new Set(entrants).size===entrants.length,"Invalid knockout entrants");
  ensure(entrants.every(id=>seedOrder.includes(id)),"Missing bracket seeds");
  let alive=[...entrants],rounds=[];
  while(alive.length>1){
    const matches=[];for(let i=0;i<alive.length;i+=2)matches.push(knockoutMatch(seed,`${scope}/round-${rounds.length+1}/match-${i/2+1}`,alive[i],alive[i+1],strength,seedOrder));
    rounds.push({entrantCount:alive.length,matches});alive=matches.map(m=>m.winner);
  }
  return {champion:alive[0],rounds};
}

function chooseEntrants(config,region,priorRanking,seed){
  const eligible=config.teams.filter(t=>t.introducedAt<=region.climaxLevel).map(t=>t.id);
  if(region.entryLevel===1)return ["player","iron-wall","scrapyard-saints","red-tide"];
  const count=region.entryLevel===3?8:16;
  const required=["player",...region.featuredTeamIds,...config.teams.filter(t=>t.homeRegionId===region.id).map(t=>t.id)];
  const chosen=[...new Set(required)];
  ensure(chosen.every(id=>eligible.includes(id))&&chosen.length<=count,"Invalid required regional entrants");
  const prior=priorRanking.filter(r=>r.points>0&&eligible.includes(r.teamId)).map(r=>r.teamId);
  const remainder=seededOrder(eligible,seed,[region.id,"invites"]);
  for(const id of [...prior,...remainder]){if(chosen.length===count)break;if(!chosen.includes(id))chosen.push(id);}
  ensure(chosen.length===count,"Insufficient regional entrants");
  return chosen;
}

function simulateRegional(seed,region,entrants,strength){
  const scope=region.id,seedOrder=seededOrder(entrants,seed,[scope,"seeds"]);
  const groups=[],groupCount=entrants.length/4;
  if(entrants.length===4){
    const schedule=localGroupSchedule("player",["iron-wall","scrapyard-saints","red-tide"]).map(m=>({...m,id:`${scope}/${m.id}`}));
    let state=createCompetition(entrants,schedule,seedOrder);
    for(const m of schedule)state=recordResult(state,simulateMatch(seed,m.id,m.a,m.b,strength));
    groups.push({state,standings:groupStandings(state)});
    const pairings=finalGroupPairings(state);
    const bracket=simulateKnockout(seed,`${scope}/championship`,pairings.championship,strength,groups[0].standings.map(r=>r.teamId));
    const placement=knockoutMatch(seed,`${scope}/placement`,...pairings.placement,strength,groups[0].standings.map(r=>r.teamId));
    const results=entrants.map(teamId=>({teamId,regionId:scope,placement:teamId===bracket.champion?"champion":teamId===bracket.rounds[0].matches[0].loser?"runnerUp":"participant"}));
    return {regionId:scope,entrants,groups,bracket,placement,results};
  }
  // Deal the stored seeds across groups; each group plays a full round robin.
  for(let g=0;g<groupCount;g++){
    const ids=seedOrder.filter((_,i)=>i%groupCount===g),schedule=roundRobin(ids,`${scope}/group-${g+1}`);
    let state=createCompetition(ids,schedule,ids);
    for(const m of schedule)state=recordResult(state,simulateMatch(seed,m.id,m.a,m.b,strength));
    groups.push({state,standings:groupStandings(state)});
  }
  // Group winners play runners-up from another group; order keeps first-stage opponents distinct.
  const pairOrder=groupCount===4?[0,2,1,3]:[0,1];
  const bracketEntrants=pairOrder.flatMap(i=>[groups[i].standings[0].teamId,groups[i^1].standings[1].teamId]);
  const bracketSeeds=groups.flatMap(g=>g.standings.slice(0,1).map(r=>r.teamId)).concat(groups.flatMap(g=>g.standings.slice(1,2).map(r=>r.teamId)));
  const bracket=simulateKnockout(seed,`${scope}/knockout`,bracketEntrants,strength,bracketSeeds);
  const placements=new Map(entrants.map(id=>[id,"participant"]));
  for(const round of bracket.rounds)for(const match of round.matches)placements.set(match.loser,round.entrantCount===2?"runnerUp":round.entrantCount===4?"semifinalist":"quarterfinalist");
  placements.set(bracket.champion,"champion");
  return {regionId:scope,entrants,groups,bracket,placement:null,results:entrants.map(teamId=>({teamId,regionId:scope,placement:placements.get(teamId)}))};
}

export function simulateSeason(config,seed,playerStrength=50){
  ensure(Number.isSafeInteger(seed)&&Number.isFinite(playerStrength),"Invalid simulation input");
  const ids=config.teams.map(t=>t.id);
  ensure(new Set(ids).size===ids.length&&ids.includes("player"),"Invalid season teams");
  ensure(config.regions.length===9&&config.regions.every((r,i)=>r.entryLevel===i*2+1),"Expected nine ranking events");
  const strength=Object.fromEntries(config.teams.map(t=>[t.id,t.id==="player"?playerStrength:t.strength]));
  const tieOrder=seededOrder(ids,seed,"season-tie-order"),regions=[],results=[];
  for(const region of config.regions){
    const ranking=rankCircuit(ids,results,tieOrder);
    const entrants=chooseEntrants(config,region,ranking,seed);
    const event=simulateRegional(seed,region,entrants,strength);
    regions.push(event);results.push(...event.results);
  }
  const appeared=new Set(results.map(r=>r.teamId));
  const ranking=rankCircuit(ids.filter(id=>appeared.has(id)),results,tieOrder.filter(id=>appeared.has(id)));
  const qualificationPlan=planChampionshipQualification(ranking,results);
  const wildcardEntrants=qualificationPlan.wildcardPool;
  // Rank-distributed lanes; each remaining participant has an opportunity.
  // Power-of-two seeded brackets grant byes to higher-ranked teams only.
  const wildcardMatches=[],wildcardWinners=[];
  for(let lane=0;lane<qualificationPlan.wildcardSlots;lane++){
    const laneIds=wildcardEntrants.filter((_,i)=>i%qualificationPlan.wildcardSlots===lane);
    let size=1;while(size<laneIds.length)size*=2;
    let positions=[1];
    while(positions.length<size){const n=positions.length*2;positions=positions.flatMap(p=>[p,n+1-p]);}
    let alive=positions.map(p=>laneIds[p-1]??null),round=0;
    while(alive.length>1){
      const next=[];round++;
      for(let i=0;i<alive.length;i+=2){
        const [a,b]=[alive[i],alive[i+1]];
        if(!a||!b){next.push(a??b);continue;}
        const match=knockoutMatch(seed,`world/wildcard-${lane+1}/round-${round}/match-${i/2+1}`,a,b,strength,wildcardEntrants);
        wildcardMatches.push(match);next.push(match.winner);
      }
      alive=next;
    }
    wildcardWinners.push(alive[0]);
  }
  const qualifiers=completeChampionshipQualification(qualificationPlan,wildcardWinners);
  const worldSeeds=ranking.filter(r=>qualifiers.some(q=>q.teamId===r.teamId)).map(r=>r.teamId);
  const ordered=Array.from({length:8},(_,i)=>[worldSeeds[i],worldSeeds[15-i]]).flat();
  const world=simulateKnockout(seed,"world/championship",ordered,strength,worldSeeds);
  const playerQualification=qualifiers.find(q=>q.teamId==="player")?.route??null;
  const playerPlacement=world.champion==="player"?"champion":!playerQualification?"not-qualified":world.rounds.find(r=>r.matches.some(m=>m.loser==="player"))?.entrantCount??null;
  return {schemaVersion:1,seed,playerStrength,regions,ranking,qualificationPlan,qualifiers,wildcardEntrants,wildcardMatches,world,playerQualification,playerPlacement};
}

export function makeSimulationConfig(rivals,regionConcepts,laterDrafts){
  const baseTeams=rivals.map(t=>({id:t.id,introducedAt:t.introducedAt,strength:t.id==="sovereigns"?78:t.id==="iron-wall"?64:t.id==="arcane-assembly"?64:t.id==="scrapyard-saints"?52:58}));
  const localTeams=[{id:"foundry-four",name:"The Foundry Four",homeRegionId:"rust-belt-rumble",introducedAt:1},{id:"copper-rats",name:"The Copper Rats",homeRegionId:"rust-belt-rumble",introducedAt:1},{id:"coal-yard-crew",name:"The Coal Yard Crew",homeRegionId:"rust-belt-rumble",introducedAt:1},...laterDrafts.flatMap(r=>r.regionalTeams)].map(t=>({...t,strength:42}));
  return {schemaVersion:1,teams:[{id:"player",introducedAt:1,strength:50},...baseTeams,...localTeams],regions:regionConcepts.slice(0,9).map(r=>({id:r.id,entryLevel:r.entryLevel,climaxLevel:r.climaxLevel,featuredTeamIds:r.featuredTeamIds}))};
}
