// Generic isolated settlement projection. No campaign clock ownership or UI integration.
// Caller MUST provide trusted save identity, authored project definitions, capability projection,
// and committed native time intervals segmented at eligibility changes. This is not an auth boundary.
const WEEK=604800;
function validResourceMap(map,keys) {
 return !!map && typeof map==="object" && !Array.isArray(map) && Object.entries(map).every(([key,value])=>keys.includes(key)&&Number.isSafeInteger(value)&&value>=0);
}

export function createSettlementLedger(input){
 const keys=Object.keys(input.caps);
 if(!input.saveId||!input.campaignId||!keys.length||!validResourceMap(input.caps,keys)||!validResourceMap(input.stock,keys)||!Number.isSafeInteger(input.crews)||input.crews<1||!Number.isSafeInteger(input.atSeconds)||input.atSeconds<0||!Number.isSafeInteger(input.atSeconds+WEEK))throw Error("invalid initial settlement");
 const zero=Object.fromEntries(keys.map(k=>[k,0]));
 const stock={...zero,...input.stock};
 if(keys.some(k=>stock[k]>input.caps[k]))throw Error("stock exceeds capacity");
 return {version:1,saveId:input.saveId,campaignId:input.campaignId,settledThroughSeconds:input.atSeconds,nextWeekSeconds:input.atSeconds+WEEK,caps:{...input.caps},stock,crews:input.crews,productionRemainder:{...zero},upkeepRemainder:{...zero},projects:[],completedTierIds:[],lastShortfall:{...zero}};
}

export function queueSettlementProject(state,definition,request){
 const keys=Object.keys(state.caps);
 if(request.saveId!==state.saveId||request.campaignId!==state.campaignId||request.atSeconds!==state.settledThroughSeconds)return {ok:false,reason:"stale or foreign snapshot"};
 if(!request.projectId||!definition.tierId||!validResourceMap(definition.cost,keys)||!Number.isSafeInteger(definition.durationSeconds)||definition.durationSeconds<=0||!Number.isSafeInteger(request.atSeconds+definition.durationSeconds))return {ok:false,reason:"invalid project definition"};
 if(state.projects.some(p=>p.id===request.projectId))return {ok:false,reason:"duplicate project identity"};
 if(state.completedTierIds.includes(definition.tierId)||state.projects.some(p=>p.tierId===definition.tierId&&p.status==="active"))return {ok:false,reason:"tier already built or queued"};
 if(definition.previousTierId&&!state.completedTierIds.includes(definition.previousTierId))return {ok:false,reason:"missing prior tier"};
 if(definition.requiredCapability&&!request.capabilityIds.includes(definition.requiredCapability))return {ok:false,reason:"missing capability"};
 if(state.projects.filter(p=>p.status==="active").length>=state.crews)return {ok:false,reason:"all crews occupied"};
 if(keys.some(k=>state.stock[k]<(definition.cost[k]??0)))return {ok:false,reason:"insufficient resources"};
 const stock=Object.fromEntries(keys.map(k=>[k,state.stock[k]-(definition.cost[k]??0)]));
 const project={id:request.projectId,tierId:definition.tierId,startedAtSeconds:request.atSeconds,finishAtSeconds:request.atSeconds+definition.durationSeconds,cost:{...definition.cost},status:"active"};
 return {ok:true,state:{...state,stock,projects:[...state.projects,project]}};
}

export function cancelSettlementProject(state,request){
 if(request.saveId!==state.saveId||request.campaignId!==state.campaignId||request.atSeconds!==state.settledThroughSeconds)return {ok:false,reason:"stale or foreign snapshot"};
 const project=state.projects.find(p=>p.id===request.projectId&&p.status==="active");
 if(!project)return {ok:false,reason:"not an active project"};
 // Conservative initial policy: full refund only before elapsed work; otherwise none.
 const stock={...state.stock};
 if(request.atSeconds===project.startedAtSeconds)for(const key of Object.keys(state.caps))stock[key]=Math.min(state.caps[key],stock[key]+(project.cost[key]??0));
 return {ok:true,state:{...state,stock,projects:state.projects.map(p=>p.id===project.id?{...p,status:"cancelled"}:p)}};
}

export function settleSettlementTime(state,event,flow){
 const keys=Object.keys(state.caps);
 if(event.saveId!==state.saveId||event.campaignId!==state.campaignId||event.fromSeconds!==state.settledThroughSeconds||!Number.isSafeInteger(event.throughSeconds)||event.throughSeconds<event.fromSeconds)return {ok:false,reason:"stale, reversed or foreign clock event"};
 if(!validResourceMap(flow.productionPerWeek,keys)||!validResourceMap(flow.upkeepPerWeek,keys))return {ok:false,reason:"invalid flow"};
 if(event.throughSeconds===event.fromSeconds)return {ok:true,state,receipts:[]};
 if(event.throughSeconds-event.fromSeconds>52*WEEK)return {ok:false,reason:"split long time advance"};
 // Project completion can change eligible flow. Host must segment at that boundary.
 const nextFinish=Math.min(Infinity,...state.projects.filter(p=>p.status==="active").map(p=>p.finishAtSeconds));
 if(nextFinish<event.throughSeconds)return {ok:false,reason:"split at project completion"};
 const receipts=[];let cursor=event.fromSeconds,nextWeek=state.nextWeekSeconds;
 let stock={...state.stock},productionRemainder={...state.productionRemainder},upkeepRemainder={...state.upkeepRemainder},lastShortfall={...state.lastShortfall};
 while(cursor<event.throughSeconds){
  const stop=Math.min(event.throughSeconds,nextWeek),delta=stop-cursor;
  for(const k of keys){
   const p=productionRemainder[k]+(flow.productionPerWeek[k]??0)*delta;
   const u=upkeepRemainder[k]+(flow.upkeepPerWeek[k]??0)*delta;
   if(!Number.isSafeInteger(p)||!Number.isSafeInteger(u))return {ok:false,reason:"flow arithmetic overflow"};
   productionRemainder[k]=p;upkeepRemainder[k]=u;
  }
  cursor=stop;
  if(cursor===nextWeek){
   const produced={},paid={},shortfall={},overflow={};
   for(const k of keys){
    const p=Math.floor(productionRemainder[k]/WEEK),u=Math.floor(upkeepRemainder[k]/WEEK);
    productionRemainder[k]%=WEEK;upkeepRemainder[k]%=WEEK;
    if(!Number.isSafeInteger(stock[k]+p))return {ok:false,reason:"stock arithmetic overflow"};
    const available=stock[k]+p;
    paid[k]=Math.min(available,u);shortfall[k]=u-paid[k];produced[k]=p;
    const remaining=available-paid[k];stock[k]=Math.min(state.caps[k],remaining);overflow[k]=remaining-stock[k];
   }
   lastShortfall=shortfall;receipts.push({type:"weekly",atSeconds:cursor,produced,paid,shortfall,overflow});
   nextWeek+=WEEK;if(!Number.isSafeInteger(nextWeek))return {ok:false,reason:"week clock overflow"};
  }
 }
 const finished=state.projects.filter(p=>p.status==="active"&&p.finishAtSeconds===cursor).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const completedTierIds=[...state.completedTierIds,...finished.map(p=>p.tierId)];
 for(const p of finished)receipts.push({type:"project-complete",atSeconds:cursor,projectId:p.id,tierId:p.tierId});
 const done=new Set(finished.map(p=>p.id));
 return {ok:true,state:{...state,settledThroughSeconds:cursor,nextWeekSeconds:nextWeek,stock,productionRemainder,upkeepRemainder,lastShortfall,completedTierIds,projects:state.projects.map(p=>done.has(p.id)?{...p,status:"completed"}:p)},receipts};
}
