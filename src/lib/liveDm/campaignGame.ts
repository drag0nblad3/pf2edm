import type {CampaignState} from '../../types/pf2e';
import {factionTier,undecide} from './choices';
import {withStakes} from './stakes';
import type {LiveGame} from './liveGame';
import {getLiveCampaignExtension} from './extensions';
import { openExits, travelDirect, restInSafety, waitInSafety, resolveJourney, applyCampaignRequests, beginNextSession, canEndSession, endSession, sessionOf, sessionRecapTurns, settleDowntimeOffer, resumeDowntime, buildCampaignFight, campaignTurns, campaignPromptSections, declineActivity, settleActivity, foldPick, foldRecap, mapLibrary, pickTurns, recapTier, recapTurns, settleCampaignFight, settleCampaignRoll, startCampaign, worldOf, type CampaignRun, type LiveCampaign, keepRecord, npcOf } from './campaign';
import {historyLines} from './chronicle';
import {closeNote,writeNote} from './notebook';
import {FUTURE_SESSION_BATTLEMAPS} from '../../data/battlemapAssets';

export function campaignGame(c:LiveCampaign,saveId:string,campaignSource?:CampaignState|(()=>CampaignState|undefined)):LiveGame<CampaignRun> {
  const allNpcs=c.npcs.map(npcOf);
  const readCampaign=()=>typeof campaignSource==='function'?campaignSource():campaignSource;
  const ext=()=>getLiveCampaignExtension(c.id);
  // A scene renamed or removed while someone was playing drops them back at the start of the campaign.
  const safe=(s:CampaignRun):CampaignRun=>c.scenes[s.scene]?s:{...s,scene:c.startScene,pendingCheck:null,pendingFight:null,activity:null};
  /** Every change to the story passes through the game's own record keeping. */
  const kept=(before:CampaignRun,step:(s:CampaignRun)=>CampaignRun)=>{const s=safe(before);return keepRecord(c,s,step(s));};
  return {
    key:saveId+':live-dm',canRestart:false,allNpcs,victory:'The fight is over.',
    title:s=>c.scenes[safe(s).scene].title,subtitle:s=>`${c.title} · Session ${sessionOf(s).number} · ${s.milestones.length} of ${c.milestones.length} milestones`,
    image:s=>mapLibrary().get(safe(s).pendingFight?.mapId??c.scenes[safe(s).scene].map??'')?.backgroundMapUrl??FUTURE_SESSION_BATTLEMAPS.tavernCommonroomMap,
    fresh:(party,run)=>startCampaign(c,party,run),world:s=>worldOf(c,safe(s)),
    facts:s=>[...c.milestones.filter(m=>s.milestones.includes(m.id)).map(m=>'Milestone: '+m.title),...Object.values(c.scenes).flatMap(x=>x.clues).filter(k=>s.clues.includes(k.id)).map(k=>k.known)],
    turns:(s,after)=>campaignTurns(c,safe(s),after,readCampaign()),apply:(s,r,after)=>kept(s,x=>applyCampaignRequests(c,x,r,after)),
    settleRoll:s=>kept(s,x=>settleCampaignRoll(c,x)),settleFight:(s,p)=>kept(s,x=>settleCampaignFight(c,x,p)),
    buildFight:(s,f,level)=>{
      const current=readCampaign(),ex=ext();
      if(f.authoredEncounterId&&ex?.buildAuthoredEncounter){
        const authored=ex.buildAuthoredEncounter(f.authoredEncounterId,current,safe(s),f.id);
        if(authored)return authored;
      }
      const built=withStakes(buildCampaignFight(c,s.scene,f.id,f.foes,level,f.reason,f.mapId),{...f,ambush:c.scenes[s.scene].isAmbush===true?true:undefined},level);
      return ex?.adjustEncounter?ex.adjustEncounter(current,safe(s),built):built;
    },
    wantsFollowUp:s=>!s.journey&&!!(s.lookup||s.interpretationReply||s.settled),recap:s=>recapTurns(c,safe(s)),recapTier:s=>recapTier(c,safe(s)),foldRecap:(s,reply)=>foldRecap(c,safe(s),reply),
    promptSections:(s,after)=>campaignPromptSections(c,safe(s),after,readCampaign()),
    pick:s=>pickTurns(c,safe(s)),foldPick,memory:s=>({deep:s.memory==='deep',lookups:s.lookups}),setMemory:(s,deep)=>({...s,memory:deep?'deep':'fast',picked:[],pickStamp:undefined}),
    editNote:(s,id,keep)=>({...s,notebook:keep?s.notebook.map(n=>n.id===id?{...n,pinned:!n.pinned}:n):s.notebook.filter(n=>n.id!==id)}),
    addReminder:(s,text)=>{
      const clean=text.trim(),title=clean.length>60?clean.slice(0,57)+'...':clean;
      const {book,issue}=writeNote(s.notebook,{kind:'thread',title,text:clean,weight:2,open:true},{scene:s.scene,turn:s.turn});
      if(issue)return {state:s,ok:false,message:issue};
      const saved=book.map(n=>n.title===title?{...n,pinned:true}:n);
      return {state:{...s,notebook:saved},ok:true,message:`Saved pinned reminder: ${clean}`};
    },
    closeReminder:(s,query)=>{
      const open=[...s.notebook].reverse().filter(n=>n.open||n.pinned);
      const q=query.trim(),idx=/^\d+$/.test(q)?Number(q)-1:-1;
      const byIndex=idx>=0&&idx<open.length?open[idx]:undefined;
      if(byIndex){
        return {state:{...s,notebook:s.notebook.map(n=>n.id===byIndex.id?{...n,open:false,pinned:false}:n)},ok:true,message:`Closed: ${byIndex.title}`};
      }
      const res=closeNote(s.notebook,q,'Completed');
      if(!res.issue){
        const closed=res.book.map((n,i)=>n!==s.notebook[i]?{...n,pinned:false}:n);
        return {state:{...s,notebook:closed},ok:true,message:`Closed reminder matching "${q}".`};
      }
      const hit=open.find(n=>`${n.title} ${n.text}`.toLowerCase().includes(q.toLowerCase()));
      if(!hit)return {state:s,ok:false,message:`No open reminder matches "${q}". Type /tasks to see open items.`};
      return {state:{...s,notebook:s.notebook.map(n=>n.id===hit.id?{...n,open:false,pinned:false}:n)},ok:true,message:`Closed: ${hit.title}`};
    },
    slashCommands:()=>ext()?.slashCommands?.(readCampaign())??[],
    wait:(s,minutes)=>kept(s,x=>waitInSafety(c,x,minutes)),
    openExits:s=>openExits(c,safe(s)),
    travelDirect:(s,to)=>kept(s,x=>travelDirect(c,x,to)),
    restInSafety:s=>kept(s,x=>restInSafety(c,x)),
    factions:s=>(c.factions??[]).map(f=>({id:f.id,name:f.name,standing:factionTier(s.factions?.[f.id]??f.start??0)})),
    journey:s=>s.journey,resolveJourney:(s,onward)=>kept(s,x=>resolveJourney(c,x,onward)),
    safeBreak:s=>!!c.scenes[s.scene]?.safe&&canEndSession(s),
    session:sessionOf,canEndSession,sessionRecap:s=>sessionRecapTurns(c,safe(s)),endSession:(s,reply)=>endSession(c,safe(s),reply),beginNextSession,
    downtime:s=>s.downtime,settleDowntimeOffer:(s,accept)=>kept(s,x=>settleDowntimeOffer(c,x,accept)),resumeDowntime:(s,projects)=>kept(s,x=>resumeDowntime(x,projects)),
    activity:s=>s.activity,settleActivity:(s,r)=>kept(s,x=>settleActivity(c,x,r)),declineActivity,
    decisions:s=>s.decisions??[],undecide:(s,id)=>undecide(safe(s),id),
    history:s=>historyLines(s.chronicle),
    journal:s=>[...s.notebook].reverse().map(n=>({id:n.id,pinned:!!n.pinned,title:n.title,text:n.text,detail:`${n.kind}${n.open?', open':''} · ${n.tags.join(', ')}`})),
  };
}
