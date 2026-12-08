// Draft scoring projections. The native combat board must independently authorize round snapshots, eligibility and deposits. No action or combat authority here.
function requireCondition(ok,msg){if(!ok)throw Error(msg);}

export function createTerritoryScore({teamIds,zoneIds,scoreTarget=7,roundLimit=8,suddenDeathRounds=2}){
  requireCondition(Array.isArray(teamIds)&&teamIds.length===2&&new Set(teamIds).size===2&&teamIds.every(x=>typeof x==="string"&&x.length),"Two unique team IDs required");
  requireCondition(Array.isArray(zoneIds)&&zoneIds.length>0&&new Set(zoneIds).size===zoneIds.length&&zoneIds.every(x=>typeof x==="string"&&x.length),"Unique objective zones required");
  requireCondition([scoreTarget,roundLimit,suddenDeathRounds].every(Number.isSafeInteger)&&scoreTarget>0&&roundLimit>0&&suddenDeathRounds>=0,"Invalid scoring rules");
  return {schemaVersion:1,teamIds:[...teamIds],zoneIds:[...zoneIds],scoreTarget,roundLimit,suddenDeathRounds,rounds:[],scores:[0,0],outcome:null};
}

export function scoreTerritoryRound(state,{round,zones}){
  requireCondition(state.schemaVersion===1&&Number.isSafeInteger(round)&&round>0,"Invalid round");
  requireCondition(Array.isArray(zones)&&zones.length===state.zoneIds.length&&new Set(zones.map(z=>z.zoneId)).size===zones.length&&zones.every(z=>state.zoneIds.includes(z.zoneId)&&Array.isArray(z.eligibleTeamIds)&&z.eligibleTeamIds.every(id=>state.teamIds.includes(id))),"Invalid objective snapshot");
  const normalized=state.zoneIds.map(zoneId=>({zoneId,eligibleTeamIds:state.teamIds.filter(id=>zones.find(z=>z.zoneId===zoneId).eligibleTeamIds.includes(id))}));
  const receipt={round,zones:normalized};
  const existing=state.rounds.find(r=>r.round===round);
  if(existing){requireCondition(JSON.stringify(existing)===JSON.stringify(receipt),"Conflicting round receipt");return state;}
  requireCondition(state.outcome===null,"Match already ended");
  requireCondition(round===state.rounds.length+1,"Nonsequential round receipt");
  const scores=[...state.scores];
  for(const zone of normalized)if(zone.eligibleTeamIds.length===1)scores[state.teamIds.indexOf(zone.eligibleTeamIds[0])]++;
  const [a,b]=scores;const reached=Math.max(a,b)>=state.scoreTarget||round>=state.roundLimit;
  let outcome=null;
  if(reached&&a!==b)outcome={type:"win",teamId:state.teamIds[a>b?0:1],reason:"objective-score"};
  else if(round>=state.roundLimit+state.suddenDeathRounds)outcome={type:"draw",reason:"round-limit"};
  return {...state,rounds:[...state.rounds,receipt],scores,outcome};
}

export function createRelicScore({teamIds,relicIds,roundLimit=8}){
  requireCondition(teamIds.length===2&&new Set(teamIds).size===2&&teamIds.every(x=>typeof x==="string"&&x.length),"Two unique team IDs required");
  requireCondition(relicIds.length>0&&new Set(relicIds).size===relicIds.length&&relicIds.every(x=>typeof x==="string"&&x.length),"Unique relic IDs required");
  requireCondition(Number.isSafeInteger(roundLimit)&&roundLimit>0,"Invalid round limit");
  return {schemaVersion:1,teamIds:[...teamIds],relicIds:[...relicIds],roundLimit,deposits:[],closedRound:0,outcome:null};
}

export function recordSecuredRelic(state,{receiptId,relicId,teamId,round}){
  requireCondition(state.schemaVersion===1&&typeof receiptId==="string"&&receiptId.length>0&&state.relicIds.includes(relicId)&&state.teamIds.includes(teamId)&&Number.isSafeInteger(round)&&round>=1,"Invalid relic receipt");
  const receipt={receiptId,relicId,teamId,round};const prior=state.deposits.find(d=>d.receiptId===receiptId);
  if(prior){requireCondition(JSON.stringify(prior)===JSON.stringify(receipt),"Conflicting relic receipt");return state;}
  requireCondition(state.outcome===null&&round===state.closedRound+1&&round<=state.roundLimit,"Match not open for deposit");
  requireCondition(!state.deposits.some(d=>d.relicId===relicId),"Relic already secured");
  const deposits=[...state.deposits,receipt];const count=deposits.filter(d=>d.teamId===teamId).length;
  const outcome=count>state.relicIds.length/2?{type:"win",teamId,reason:"relic-majority"}:null;
  return {...state,deposits,outcome};
}

export function closeRelicRound(state,round){
  requireCondition(state.schemaVersion===1&&Number.isSafeInteger(round)&&round>=1,"Invalid round");
  if(round<=state.closedRound)return state;
  requireCondition(state.outcome===null&&round===state.closedRound+1&&round<=state.roundLimit,"Invalid round boundary");
  let outcome=null;
  if(round===state.roundLimit){const [a,b]=state.teamIds.map(id=>state.deposits.filter(d=>d.teamId===id).length);outcome=a===b?{type:"draw",reason:"round-limit"}:{type:"win",teamId:state.teamIds[a>b?0:1],reason:"objective-score"};}
  return {...state,closedRound:round,outcome};
}
