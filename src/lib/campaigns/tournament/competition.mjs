// Pure, draft tournament bookkeeping. No combat, rewards, storage or campaign selector authority.
function requireCondition(ok, message) { if (!ok) throw new Error(message); }

function validateId(id) { requireCondition(typeof id === "string" && id.trim() === id && id.length > 0, "Invalid competition ID"); }

function uniqueIds(ids) { ids.forEach(validateId); requireCondition(new Set(ids).size === ids.length, "Duplicate competition ID"); }

export function createCompetition(teamIds, matches, tieOrder = teamIds) {
  uniqueIds(teamIds); uniqueIds(tieOrder);
  requireCondition(teamIds.length >= 2 && tieOrder.length === teamIds.length && tieOrder.every(id => teamIds.includes(id)), "Invalid tie order");
  uniqueIds(matches.map(m => m.id));
  const pairings = new Set();
  for (const m of matches) {
    requireCondition(Number.isSafeInteger(m.round) && m.round >= 1 && m.a !== m.b && teamIds.includes(m.a) && teamIds.includes(m.b), "Invalid scheduled pairing");
    for (const id of [m.a, m.b]) {
      const key = JSON.stringify([m.round, id]);
      requireCondition(!pairings.has(key), "Team scheduled twice in one round"); pairings.add(key);
    }
  }
  return {schemaVersion: 1, teamIds: [...teamIds], matches: matches.map(({id, round, a, b}) => ({id, round, a, b})), tieOrder: [...tieOrder], results: []};
}

export function recordResult(state, input) {
  requireCondition(state.schemaVersion === 1, "Unsupported competition state");
  const match = state.matches.find(m => m.id === input.matchId);
  requireCondition(match, "Unknown scheduled match");
  const {matchId, outcome, differential = 0} = input;
  requireCondition(["a-win", "b-win", "draw", "a-withdrawal", "b-withdrawal", "double-withdrawal"].includes(outcome), "Invalid result");
  requireCondition(Number.isSafeInteger(differential) && differential >= -3 && differential <= 3, "Invalid capped differential");
  requireCondition(outcome === "a-win" ? differential >= 0 : outcome === "b-win" ? differential <= 0 : differential === 0, "Differential contradicts outcome");
  const result = {matchId, outcome, differential};
  const prior = state.results.find(r => r.matchId === matchId);
  if (prior) {
    requireCondition(prior.outcome === outcome && prior.differential === differential, "Conflicting settled result");
    return state;
  }
  return {...state, results: [...state.results, result]};
}

export function groupStandings(state) {
  const rows = new Map(state.teamIds.map(teamId => [teamId, {teamId, played: 0, wins: 0, draws: 0, losses: 0, withdrawals: 0, points: 0, differential: 0}]));
  for (const result of state.results) {
    const match = state.matches.find(m => m.id === result.matchId);
    requireCondition(match, "Result references absent match");
    const a = rows.get(match.a), b = rows.get(match.b);
    a.played++; b.played++;
    a.differential += result.differential; b.differential -= result.differential;
    if (result.outcome === "draw") { a.draws++; b.draws++; a.points++; b.points++; }
    else if (result.outcome === "double-withdrawal") { a.losses++; b.losses++; a.withdrawals++; b.withdrawals++; }
    else {
      const aWins = result.outcome === "a-win" || result.outcome === "b-withdrawal";
      const winner = aWins ? a : b, loser = aWins ? b : a;
      winner.wins++; winner.points += 3; loser.losses++;
      if (result.outcome.endsWith("withdrawal")) loser.withdrawals++;
    }
  }
  return [...rows.values()].sort((a,b) => b.points-a.points || b.differential-a.differential || state.tieOrder.indexOf(a.teamId)-state.tieOrder.indexOf(b.teamId));
}

export function finalGroupPairings(state) {
  requireCondition(state.results.length === state.matches.length, "Group schedule not complete");
  requireCondition(state.teamIds.length === 4, "Local finals require four teams");
  const rows = groupStandings(state);
  requireCondition(rows.every(r => r.played === rows[0].played && r.played > 0), "Unbalanced group schedule");
  return {championship: [rows[0].teamId,rows[1].teamId], placement: [rows[2].teamId,rows[3].teamId]};
}

export function rankCircuit(teamIds, regionResults, tieOrder = teamIds, bestCount = 6) {
  uniqueIds(teamIds); uniqueIds(tieOrder);
  requireCondition(tieOrder.length === teamIds.length && tieOrder.every(id => teamIds.includes(id)), "Invalid circuit tie order");
  requireCondition(Number.isSafeInteger(bestCount) && bestCount > 0, "Invalid best result count");
  const points = {champion:12,runnerUp:9,semifinalist:6,quarterfinalist:4,participant:2,failedQualifier:0};
  const seen = new Set(), championRegions = new Set();
  const rows = new Map(teamIds.map(teamId => [teamId,{teamId,scores:[],titles:0}]));
  for (const {teamId, regionId, placement} of regionResults) {
    validateId(regionId); requireCondition(rows.has(teamId) && Object.hasOwn(points,placement), "Invalid regional result");
    const key = JSON.stringify([teamId,regionId]);
    requireCondition(!seen.has(key), "Duplicate regional placement"); seen.add(key);
    if (placement === "champion") {
      requireCondition(!championRegions.has(regionId), "Multiple regional champions"); championRegions.add(regionId);
      rows.get(teamId).titles++;
    }
    rows.get(teamId).scores.push(points[placement]);
  }
  return [...rows.values()].map(({teamId,scores,titles}) => ({teamId,titles,points:scores.sort((a,b)=>b-a).slice(0,bestCount).reduce((sum,n)=>sum+n,0)}))
    .sort((a,b)=>b.points-a.points || b.titles-a.titles || tieOrder.indexOf(a.teamId)-tieOrder.indexOf(b.teamId));
}

export function planChampionshipQualification(ranked, regionResults, slots = {ranked:10,regionalChampions:4,wildcard:2}) {
  uniqueIds(ranked.map(r=>r.teamId));
  for (const key of ["ranked","regionalChampions","wildcard"]) requireCondition(Number.isSafeInteger(slots[key]) && slots[key]>=0, "Invalid qualification slot count");
  const total=slots.ranked+slots.regionalChampions+slots.wildcard;
  requireCondition(ranked.length>=total&&total>0,"Insufficient teams");
  const ids=new Set(ranked.map(r=>r.teamId)), evidence=new Map(ranked.map(r=>[r.teamId,{topFour:0,quarters:0,appearances:0,titles:0}]));
  const seen=new Set();
  for(const result of regionResults){
    requireCondition(ids.has(result.teamId),"Unknown qualifying team");
    validateId(result.regionId);
    const key=JSON.stringify([result.teamId,result.regionId]);
    requireCondition(!seen.has(key),"Duplicate qualifying placement");seen.add(key);
    requireCondition(["champion","runnerUp","semifinalist","quarterfinalist","participant","failedQualifier"].includes(result.placement),"Invalid qualifying placement");
    const e=evidence.get(result.teamId);
    if(result.placement!=="failedQualifier")e.appearances++;
    if(["champion","runnerUp","semifinalist"].includes(result.placement))e.topFour++;
    if(result.placement==="quarterfinalist")e.quarters++;
    if(result.placement==="champion")e.titles++;
  }
  for(const r of ranked)requireCondition(r.titles===evidence.get(r.teamId).titles,"Ranking title mismatch");
  const directEligible=row=>{const e=evidence.get(row.teamId);return e.topFour>=1||e.quarters>=2;};
  const selected=[],used=new Set();
  const add=(row,route)=>{used.add(row.teamId);selected.push({teamId:row.teamId,route});};
  for(const row of ranked.filter(directEligible).slice(0,slots.ranked))add(row,"ranked");
  for(let i=0;i<slots.regionalChampions;i++){
    const remaining=ranked.filter(r=>!used.has(r.teamId)&&directEligible(r));
    const row=remaining.find(r=>r.titles>0)??remaining[0];
    if(!row)break;
    add(row,row.titles>0?"regional-champion":"ranked-passdown");
  }
  const wildcardSlots=total-selected.length;
  const wildcardPool=ranked.filter(r=>!used.has(r.teamId)&&evidence.get(r.teamId).appearances>0).map(r=>r.teamId);
  requireCondition(wildcardPool.length>=wildcardSlots,"Insufficient eligible wildcard entrants");
  return {schemaVersion:1,direct:selected,wildcardSlots,wildcardPool,total};
}

export function completeChampionshipQualification(plan,wildcardWinners) {
  requireCondition(plan.schemaVersion===1,"Invalid qualification plan");
  uniqueIds(wildcardWinners);uniqueIds(plan.direct.map(r=>r.teamId));uniqueIds(plan.wildcardPool);
  requireCondition(wildcardWinners.length===plan.wildcardSlots&&plan.direct.length+wildcardWinners.length===plan.total,"Incorrect wildcard count");
  const used=new Set(plan.direct.map(r=>r.teamId));
  for(const id of wildcardWinners)requireCondition(!used.has(id)&&plan.wildcardPool.includes(id),"Invalid wildcard winner");
  return [...plan.direct,...wildcardWinners.map(teamId=>({teamId,route:"wildcard"}))];
}

export function localGroupSchedule(playerId, opponentIds) {
  uniqueIds([playerId,...opponentIds]); requireCondition(opponentIds.length===3, "Four teams required");
  const [a,b,c] = opponentIds;
  return [
    {id:"group-r1-player",round:1,a:playerId,b:a},
    {id:"group-r1-offscreen",round:1,a:b,b:c},
    {id:"group-r2-player",round:2,a:playerId,b:b},
    {id:"group-r2-offscreen",round:2,a:a,b:c},
  ];
}
