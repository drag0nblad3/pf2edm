// Offline economy projection; no live treasury, sponsor or match settlement authority.
function need(ok,msg){if(!ok)throw Error(msg);}

function splitCopper(total,slots){need(Number.isSafeInteger(total)&&total>=0&&Number.isSafeInteger(slots)&&slots>0,"Invalid split");const base=Math.floor(total/slots),extra=total%slots;return Array.from({length:slots},(_,i)=>base+(i<extra?1:0));}

export function buildRewardPlan(config,level){
  need(config.defaultPartySize===4,"Only four-PC budget modeled");
  const row=config.partyTreasureByLevel.find(r=>r.level===level);
  need(row&&Number.isSafeInteger(row.totalGp*100)&&row.totalGp>0,"Invalid level budget");
  const shares=config.shares,keys=["appearanceFees","completionPrize","exhibitionContracts","performancePool"];
  need(keys.every(k=>Number.isSafeInteger(shares[k])&&shares[k]>=0)&&keys.reduce((n,k)=>n+shares[k],0)===100,"Invalid budget shares");
  const capCp=row.totalGp*100;
  const appearanceCp=Math.floor(capCp*shares.appearanceFees/100);
  const completionCp=Math.floor(capCp*shares.completionPrize/100);
  const exhibitionCp=Math.floor(capCp*shares.exhibitionContracts/100);
  const performanceCp=capCp-appearanceCp-completionCp-exhibitionCp;
  const slots=[
    ...splitCopper(appearanceCp,config.appearanceSlotsPerLevel).map((maxCp,i)=>({id:`appearance-${i+1}`,bucket:"appearance",maxCp})),
    {id:"completion",bucket:"completion",maxCp:completionCp},
    ...splitCopper(exhibitionCp,config.exhibitionSlotsPerLevel).map((maxCp,i)=>({id:`exhibition-${i+1}`,bucket:"exhibition",maxCp})),
    {id:"performance",bucket:"performance",maxCp:performanceCp}
  ];
  return {schemaVersion:1,level,capCp,slots,placementPerformancePercent:{...config.placementPerformancePercent}};
}

export function projectReward(plan,{appearanceCount=0,completed=false,exhibitionCount=0,performancePercent=0,sponsorCp=0}={}){
  need(Number.isSafeInteger(appearanceCount)&&appearanceCount>=0&&Number.isSafeInteger(exhibitionCount)&&exhibitionCount>=0,"Invalid completed slot counts");
  need(typeof completed==="boolean"&&Number.isInteger(performancePercent)&&performancePercent>=0&&performancePercent<=100,"Invalid reward outcomes");
  need(Number.isSafeInteger(sponsorCp)&&sponsorCp>=0,"Invalid sponsor value");
  const available=bucket=>plan.slots.filter(s=>s.bucket===bucket);
  const appearance=available("appearance"),exhibitions=available("exhibition");
  need(appearanceCount<=appearance.length&&exhibitionCount<=exhibitions.length,"Repeated/out-of-range reward slot");
  need(!completed||appearanceCount===appearance.length,"Completion requires all core appearances");
  need(completed||performancePercent===0,"Performance pool requires completed tier");
  const cashFloor=appearance.slice(0,appearanceCount).reduce((s,r)=>s+r.maxCp,0)+(completed?available("completion")[0].maxCp:0);
  const optionalValue=exhibitions.slice(0,exhibitionCount).reduce((s,r)=>s+r.maxCp,0)+Math.floor(available("performance")[0].maxCp*performancePercent/100);
  need(sponsorCp<=optionalValue,"Sponsor benefits exceed earned optional budget");
  return {cashCp:cashFloor+optionalValue-sponsorCp,sponsorCp,totalValueCp:cashFloor+optionalValue,unearnedCp:plan.capCp-cashFloor-optionalValue};
}

export function placementPercent(plan,placement){
  const percent=plan.placementPerformancePercent[placement];need(Object.hasOwn(plan.placementPerformancePercent,placement)&&Number.isInteger(percent)&&percent>=0&&percent<=100,"Unknown placement");return percent;
}

export function entryPerformancePercent(outcomes){
  need(Array.isArray(outcomes)&&outcomes.length>0&&outcomes.every(x=>["win","draw","loss","withdrawal"].includes(x)),"Invalid entry outcomes");
  return Math.floor(100*outcomes.reduce((n,x)=>n+(x==="win"?2:x==="draw"?1:0),0)/(2*outcomes.length));
}
