import {purposeRepairPending} from './pacing';
import type {LiveGame} from './liveGame';
import {applyCampaignRequests,beginNextSession,canEndSession,endSession,sessionOf,sessionRecapTurns,settleDowntimeOffer,resumeDowntime,keepRecord,buildCampaignFight,campaignTurns,declineActivity,settleActivity,foldPick,foldRecap,mapLibrary,pickTurns,recapTurns,settleCampaignFight,settleCampaignRoll,startCampaign,worldOf,type CampaignRun,type LiveCampaign} from './campaign';
import {historyLines} from './chronicle';
import {FUTURE_SESSION_BATTLEMAPS} from '../../data/battlemapAssets';

export function campaignGame(c:LiveCampaign,saveId:string):LiveGame<CampaignRun> {
  const everyone={...worldOf(c,{scene:c.startScene})},allNpcs=Object.keys(c.scenes).flatMap(scene=>worldOf(c,{scene}).npcs);
  // A scene renamed or removed while someone was playing drops them back at the start of the campaign.
  const safe=(s:CampaignRun):CampaignRun=>c.scenes[s.scene]?s:{...s,scene:c.startScene,pendingCheck:null,pendingFight:null,activity:null};
  /** Every change to the story passes through the game's own record keeping. */
  const kept=(before:CampaignRun,step:(s:CampaignRun)=>CampaignRun)=>{const s=safe(before);return keepRecord(c,s,step(s));};
  return {
    key:saveId+':live-dm',canRestart:false,allNpcs:[...new Map([...everyone.npcs,...allNpcs].map(n=>[n.id,n])).values()],victory:'The fight is over.',
    title:s=>c.scenes[safe(s).scene].title,subtitle:s=>`${c.title} · Session ${sessionOf(s).number} · ${s.milestones.length} of ${c.milestones.length} milestones`,
    image:s=>mapLibrary().get(c.scenes[safe(s).scene].map??'')?.backgroundMapUrl??FUTURE_SESSION_BATTLEMAPS.tavernCommonroomMap,
    fresh:(party,run)=>startCampaign(c,party,run),world:s=>worldOf(c,safe(s)),
    facts:s=>[...c.milestones.filter(m=>s.milestones.includes(m.id)).map(m=>'Milestone: '+m.title),...Object.values(c.scenes).flatMap(x=>x.clues).filter(k=>s.clues.includes(k.id)).map(k=>k.known)],
    turns:(s,after)=>campaignTurns(c,safe(s),after),apply:(s,r,after)=>kept(s,x=>applyCampaignRequests(c,x,r,after)),
    settleRoll:s=>kept(s,x=>settleCampaignRoll(c,x)),settleFight:(s,p)=>kept(s,x=>settleCampaignFight(c,x,p)),
    buildFight:(s,f,level)=>buildCampaignFight(c,s.scene,f.id,f.foes,level,f.reason),
    wantsFollowUp:s=>!!(s.lookup||s.interpretationReply||purposeRepairPending(s)),recap:s=>recapTurns(c,safe(s)),foldRecap:(s,reply)=>foldRecap(c,safe(s),reply),
    pick:s=>pickTurns(c,safe(s)),foldPick,memory:s=>({deep:s.memory==='deep',lookups:s.lookups}),setMemory:(s,deep)=>({...s,memory:deep?'deep':'fast',picked:[]}),
    editNote:(s,id,keep)=>({...s,notebook:keep?s.notebook.map(n=>n.id===id?{...n,pinned:!n.pinned}:n):s.notebook.filter(n=>n.id!==id)}),
    safeBreak:s=>!!c.scenes[s.scene]?.safe&&canEndSession(s),
    session:sessionOf,canEndSession,sessionRecap:s=>sessionRecapTurns(c,safe(s)),endSession:(s,reply)=>endSession(c,safe(s),reply),beginNextSession,
    downtime:s=>s.downtime,settleDowntimeOffer:(s,accept)=>kept(s,x=>settleDowntimeOffer(c,x,accept)),resumeDowntime:(s,projects)=>kept(s,x=>resumeDowntime(x,projects)),
    activity:s=>s.activity,settleActivity:(s,r)=>kept(s,x=>settleActivity(c,x,r)),declineActivity,
    history:s=>historyLines(s.chronicle),
    journal:s=>[...s.notebook].reverse().map(n=>({id:n.id,pinned:!!n.pinned,title:n.title,text:n.text,detail:`${n.kind}${n.open?', open':''} · ${n.tags.join(', ')}`})),
  };
}
