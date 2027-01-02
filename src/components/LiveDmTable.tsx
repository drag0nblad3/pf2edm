import {battleParty,checkParty,liveEffects} from '../lib/liveDm/effects';
import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {Brain,Dices,RotateCcw,Send,Square,Swords} from 'lucide-react';
import type {CharacterSheet} from '../types/pf2e';
import {foeSummary,type StoryNpc} from '../lib/liveDm/tavernStory';
import {EXPLORATION_ACTIVITIES} from './sessionExplorationActivities';
import {canParticipate} from '../lib/campaigns/challengeChecks';
import {fatigueAhead,recoveryDetails,recoveryOptions,recoveryClock,liveSeconds,type RecoveryChoice} from '../lib/liveDm/recovery';
import {FATIGUE_WARNING_MINUTES,treatWoundsCooldown,formatDuration} from '../lib/restTracking';
import { takeLiveBreak, bestRoller, degreeLabel, canRollLiveCheck, liveCheckStat, npcPresent, partyLevel, rollCheck, skillLabel, aiders, quietLine } from '../lib/liveDm/referee';
import {AID_DC,challengeAidModifier} from '../lib/campaigns/challengeAid';
import type {TavernState} from '../lib/liveDm/referee';
import {canChooseActivity,chooseActivity,type LiveGame} from '../lib/liveDm/liveGame';
import {isSlashCommand,runSlashCommand} from '../lib/liveDm/slashCommands';
import {recordUsage,parseDmReply,proseLines,proseOf} from '../lib/liveDm/dmPrompt';
import {claudeArtifactConnection,failureMessage,type DmConnection,type DmFailure} from '../lib/liveDm/connection';
import {androidDmClient} from '../lib/liveDm/androidConnection';
import {LiveDmAndroidConnection} from './LiveDmAndroidConnection';
import {stakesLine} from '../lib/liveDm/stakes';
import {exploringParty} from '../lib/rules/exploration/standingEffects';
import {classifyEncounterSeverity} from '../lib/campaigns/apFramework/compiler';
import {SeededRandom} from '../lib/rules/core/transactionSupport';
import {dieRollerFromRandom} from '../lib/rules/resolution/checks';
import {formatMod} from '../lib/pf2eRules';
import {campaignStorage,flushCampaignStorage} from '../lib/campaigns/indexedSaveStorage';
import {SESSION_PROGRESS_PREFIX} from '../lib/campaigns/storageKeys';
import {TacticalCombatBoard} from './TacticalCombatBoard';
import {SceneErrorBoundary} from './SceneErrorBoundary';
import {LiveDmActivity} from './LiveDmActivity';
import {PlayBar,PlayMenuRow} from './PlayBar';

/** `owed`: the DM still has to answer the player, or tell what a result led to. */
type Owed='player'|'result'|null;
interface Saved<S> {state:S;owed:Owed}
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const die=()=>dieRollerFromRandom(new SeededRandom(seed()));
function load<S extends {version:1;log:unknown[]}>(key:string):Saved<S>|null {
  try{const v=JSON.parse(campaignStorage.getItem(key)??'null') as Saved<S>|null;return v?.state?.version===1&&Array.isArray(v.state.log)?v:null;}catch{return null;}
}
const GOLD='rounded-lg bg-[#D4A24C] text-[#11141B] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-default';
const QUIET='rounded-lg border border-white/15 bg-[#11141B] text-[#F3F4F6] cursor-pointer disabled:opacity-40';

function Face({src,name}:{src?:string;name:string}) {
  return src?<img src={src} alt="" className="w-10 h-10 rounded-full object-cover object-top ring-1 ring-[#D4A24C]/60 shrink-0"/>
    :<span aria-hidden className="w-10 h-10 rounded-full bg-[#3B4A66] text-[#F3F4F6] grid place-items-center font-bold shrink-0">{name.replace(/^(the|an?) /i,'').charAt(0).toUpperCase()}</span>;
}
function DmProse({text,npcs}:{text:string;npcs:readonly StoryNpc[]}) {
  return <div className="space-y-2.5">{proseLines(text).map((line,i)=>{
    if(!line.speaker)return <p key={i} className="text-[15px] leading-relaxed text-[#D1D5DB]">{line.text}</p>;
    const npc=npcs.find(n=>n.name.toLowerCase()===line.speaker!.toLowerCase()||n.name.split(' ')[0].toLowerCase()===line.speaker!.toLowerCase());
    return <div key={i} className="flex items-start gap-2.5">
      <Face src={npc?.portraitUrl} name={line.speaker}/>
      <div className="min-w-0 flex-1 rounded-lg bg-[#11141B] border border-white/10 px-3 py-2">
        <div className="text-xs font-semibold text-[#E5B85C]">{npc?.name??line.speaker}{npc&&<span className="font-normal text-[#9CA3AF]"> · {npc.role}</span>}</div>
        <p className="text-[15px] leading-relaxed text-[#F3F4F6]">{line.text}</p>
      </div>
    </div>;
  })}</div>;
}

/** The live DM screen. `game` supplies the story; the tavern and every campaign share this one. */
function RecoveryMenu({state,disabled,onTake}:{state:TavernState;disabled:boolean;onTake:(choice?:RecoveryChoice)=>void}){
  const options=useMemo(()=>recoveryOptions(state),[state]);
  const [selected,select]=useState('');
  const [extra,setExtra]=useState<string[]>([]);
  const [assured,setAssured]=useState(false);
  const picked=options.find(o=>JSON.stringify(o.choice)===selected);
  const info=picked&&recoveryDetails(state,picked.choice,options);
  const clock=recoveryClock(state);
  return <div className="space-y-2 pt-2">
    {state.party.map(p=>{
      const wait=treatWoundsCooldown(clock,p.id);
      return wait>0?<p className="text-xs text-[#9CA3AF]" key={p.id}>{p.name} can receive Treat Wounds in {formatDuration(wait)}.</p>:null;
    })}
    <select aria-label="Recovery activity" className="min-h-[44px] w-full rounded bg-[#1A1F2B] px-2 text-sm" disabled={disabled}
      value={selected} onChange={e=>{select(e.target.value);setExtra([]);setAssured(false);}}>
      <option value="">Rest together · 10 min</option>
      {options.map(({choice,label})=><option key={JSON.stringify(choice)} value={JSON.stringify(choice)}>{label}</option>)}
    </select>
    {info&&info.others.length>0&&<fieldset disabled={disabled}>
      <legend className="text-sm">Ward Medic · {1+extra.length} of {info.capacity} patients</legend>
      {info.others.map(p=><label key={p.id} className="flex min-h-[44px] items-center gap-2 text-sm">
        <input type="checkbox" checked={extra.includes(p.id)} disabled={!extra.includes(p.id)&&extra.length+1>=info.capacity}
          onChange={e=>setExtra(e.target.checked?[...extra,p.id]:extra.filter(id=>id!==p.id))}/>
        {p.name} · {p.currentHp}/{p.maxHp} HP
      </label>)}
    </fieldset>}
    {info?.fixed!==undefined&&<label className="flex min-h-[44px] items-center gap-2 text-sm">
      <input type="checkbox" checked={assured} disabled={disabled} onChange={e=>setAssured(e.target.checked)}/>
      Use Assurance · fixed result {info.fixed}
    </label>}
    <p className="text-xs text-[#9CA3AF]">{picked&&picked.choice.kind!=='treat'&&picked.choice.kind!=='repair'?'Choose this only where the story allows it: in sunlight, or in deep enough water. Other heroes recover at the same time.':picked?'A critical failure can cause damage. Other heroes recover during a full ten-minute interval.':'Eligible heroes Refocus and replenish vials. Treatment and repair require an eligible hero, a valid target and suitable tools.'}</p>
    <button type="button" className={`${QUIET} min-h-[44px] px-3 text-sm`} disabled={disabled||!!selected&&!picked}
      onClick={()=>onTake(picked?{...picked.choice,additional:extra,assured}:undefined)}>{picked?(assured?'Apply Assurance':'Roll and apply'):'Take a break'}</button>
  </div>;
}

export function LiveDmTable<S extends TavernState>({game,party,onExit,exitLabel,onParty,onState,purse,notice,downtimeProjects}:{game:LiveGame<S>;party:CharacterSheet[];onExit:()=>void;exitLabel:string;
  /** Given when the heroes belong to a campaign save: every change to a sheet goes back there, and changes made there arrive here. */
  onParty?:(sheets:readonly CharacterSheet[])=>void;onState?:(state:S)=>void;purse?:string;notice?:ReactNode;downtimeProjects?:(number:number)=>readonly string[]}) {
  const SAVE=SESSION_PROGRESS_PREFIX+game.key;
  const fresh=():Saved<S>=>{const state=game.fresh(party,seed().toString(36));return {state,owed:state.interpretationReply?'result':null};};
  const [saved,setSaved]=useState<Saved<S>>(()=>load<S>(SAVE)??fresh());
  const {state,owed}=saved;
  const world=game.world(state);
  const [native]=useState(androidDmClient);
  const [connection,setConnection]=useState<DmConnection|null|undefined>(undefined);
  const [waitMinutes,setWaitMinutes]=useState(10);
  const [draft,setDraft]=useState('');
  const [speakerId,setSpeakerId]=useState('party');
  const [stream,setStream]=useState<string|null>(null);
  const [problem,setProblem]=useState('');
  const [rollerId,setRollerId]=useState<string|null>(null),[helperId,setHelperId]=useState<string|null>(null);
  /** Each check starts with nobody chosen. */
  const pickRoller=()=>{setRollerId(null);setHelperId(null);};
  const [fighting,setFighting]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [writing,setWriting]=useState(false);
  const [unsaved,setUnsaved]=useState(false);
  const [confirmRestart,setConfirmRestart]=useState(false);
  const [closingHere,setClosingHere]=useState(false);
  const [wrappingSession,setWrappingSession]=useState(false);
  const control=useRef<AbortController|null>(null);
  const latest=useRef(saved);

  useEffect(()=>{let live=true;if(native)setConnection(null);else void claudeArtifactConnection().then(c=>{if(live)setConnection(c);});return()=>{live=false;control.current?.abort();};},[native]);
  const commit=useCallback((next:Saved<S>)=>{
    const before=latest.current.state.party;
    latest.current=next;setSaved(next);
    if(onParty&&next.state.party!==before){const changed=next.state.party.filter(p=>!before.includes(p));if(changed.length)onParty(changed);}
    try{campaignStorage.setItem(SAVE,JSON.stringify(next));setUnsaved(false);return true;}catch{setUnsaved(true);return false;}
  },[SAVE,onParty]);
  const ask=useCallback(async(after:'player'|'result')=>{
    if(!connection||control.current)return;
    const ctl=control.current=new AbortController();
    setProblem('');setStream('');
    // Optional: a small call chooses the notes first. Without an answer the usual matching does the job.
    const picking=after==='player'&&game.pick?.(latest.current.state);
    if(picking)try{
      const {text,tokens}=await connection.ask(picking,{signal:ctl.signal,onText:()=>{},tier:'quick'});
      const now=latest.current;
      commit({...now,state:{...game.foldPick!(now.state,text),...recordUsage(now.state,'memory',picking,text,tokens)}});
    }catch{/* Matching by words still works. */}
    if(ctl.signal.aborted){if(control.current===ctl)control.current=null;setStream(null);setProblem('Stopped. Continue when you are ready.');return;}
    const turns=game.turns(latest.current.state,after);
    let again=false;
    try{
      const {text,tokens}=await connection.ask(turns,{signal:ctl.signal,onText:whole=>setStream(proseOf(whole))});
      if(ctl.signal.aborted)return;
      const reply=parseDmReply(text);
      const told:S={...latest.current.state,...recordUsage(latest.current.state,after,turns,text,tokens),
        log:reply.text?[...latest.current.state.log,{kind:'dm',text:reply.text,raw:text.trim()}]:latest.current.state.log};
      const next=game.apply(told,reply.requests,after);
      if(reply.problem)next.refusals=[...next.refusals,reply.problem];
      pickRoller();
      // A successful check buys goodwill for the reply that narrates it, not for the rest of the night.
      const looking=game.wantsFollowUp?.(next)??false;
      commit({state:after==='result'?{...next,goodwill:null}:next,owed:looking?'result':null});
      again=looking;
    }catch(e){
      if((e as DmFailure)?.code==='cancelled')setProblem('Stopped. Continue when you are ready.');
      else setProblem(failureMessage(e,connection.label));
    }finally{
      if(control.current===ctl)control.current=null;
      setStream(null);
    }
    if(again){void askRef.current('result');return;}
    // Writing up old play is housekeeping: if it fails, the story is unharmed and it is tried again later.
    const recap=!latest.current.owed&&game.recap?.(latest.current.state);
    if(!recap||ctl.signal.aborted)return;
    const quiet=control.current=new AbortController();
    setWriting(true);
    try{
      const {text,tokens}=await connection.ask(recap,{signal:quiet.signal,onText:()=>{},tier:game.recapTier?.(latest.current.state)});
      const now=latest.current;
      commit({...now,state:{...game.foldRecap!(now.state,text),...recordUsage(now.state,'recap',recap,text,tokens)}});
    }catch{/* Tried again after a later reply. */}
    finally{if(control.current===quiet)control.current=null;setWriting(false);}
  },[connection,commit,game]);
  const askRef=useRef(ask);askRef.current=ask;

  // The text never moves by itself. It opens at the latest line, and comes back from a fight where the reader left it.
  const place=useRef<number|null>(null);
  const openLog=useCallback((el:HTMLDivElement|null)=>{if(el)el.scrollTop=place.current??el.scrollHeight;},[]);

  // The campaign save is the truth about the heroes: gear bought or levels gained elsewhere show up here.
  useEffect(()=>{
    if(!onParty||fighting||playing||party.length!==4)return;
    const now=latest.current;
    if(now.state.party.length===4&&party.every((p,i)=>now.state.party[i]===p))return;
    const next={...now,state:{...now.state,party,portableEffects:liveEffects(now.state,party)}};latest.current=next;setSaved(next);
  },[party,onParty,fighting,playing]);
  useEffect(()=>{onState?.(state);},[state,onState]);
  const busy=stream!==null||writing;
  const heroes=useMemo(()=>checkParty(state),[state]),ready=heroes.length===4&&(!onParty||party.length===4);
  const speaker=heroes.find(p=>p.id===speakerId);
  const say=()=>{
    const text=draft.trim();
    if(!text||busy)return;
    if(isSlashCommand(text)){
      setDraft('');
      const res=runSlashCommand(text,{game,state,purse});
      if(res.handled)commit({state:res.state,owed});
      return;
    }
    if(owed||!connection)return;
    setDraft('');
    commit({state:{...state,log:[...state.log,{kind:'player',hero:speaker?.name??'The party',heroId:speaker?.id,text:text.slice(0,1200)}]},owed:'player'});
    void ask('player');
  };
  const settle=(next:S)=>{
    const line=quietLine(next);
    if(line){const done=game.settleRoll(next);commit({state:{...done,goodwill:null,log:[...done.log,{kind:'engine',tone:'plain',text:line}]},owed:null});pickRoller();return;}
    commit({state:game.settleRoll(next),owed:'result'});void ask('result');
  };
  const roll=(heroId:string,helperId?:string)=>{
    const next=rollCheck(state,heroId,die(),false,helperId) as S;
    if(next===state)return;
    const failed=next.lastRoll&&['failure','criticalFailure'].includes(next.lastRoll.degree),pc=next.party.find(p=>p.id===heroId)!;
    if(failed&&pc.heroPoints>0)commit({state:next,owed:null});else settle(next);
  };
  const restart=()=>{control.current?.abort();control.current=null;setConfirmRestart(false);setFighting(false);setPlaying(false);setProblem('');setStream(null);pickRoller();setSpeakerId('party');commit(fresh());};

  const fight=state.pendingFight,level=partyLevel(heroes);
  const encounter=useMemo(()=>fight?game.buildFight(latest.current.state,fight,level):null,[game,fight,level]);
  const fighters=useMemo(()=>fight?exploringParty(battleParty(state)):state.party,[fight,state]);
  const check=state.pendingCheck,rerollable=state.lastRoll;
  const roller=check&&(heroes.find(p=>p.id===(rollerId??check.heroId)&&canRollLiveCheck(p,check))??(check.social?heroes.find(p=>canRollLiveCheck(p,check)):bestRoller(heroes,check)));
  const helpers=check&&roller?aiders(heroes,roller.id,check):[],helper=helpers.find(p=>p.id===helperId);
  const people=world.npcs.filter(n=>npcPresent(state,n.id,world)),facts=game.facts(state);

  const session=game.session?.(state),downtime=game.downtime?.(state);
  const journey=game.journey?.(state);
  const mayPrepare=!journey&&ready&&!busy&&!owed&&!fighting&&!playing&&!check&&!fight&&!rerollable&&!state.finished&&!state.interpretationReply&&
    !game.activity?.(state)&&!session?.recap&&(!downtime||downtime.status==='closed');
  const mayEnd=!!game.canEndSession?.(state)&&!busy&&!owed&&!draft.trim();
  const savedHome=async()=>{
    if(!commit(latest.current))return;
    try{await flushCampaignStorage();onExit();}catch{setUnsaved(true);}
  };
  const finishSession=async()=>{
    if(!mayEnd||control.current||!game.endSession||!game.canEndSession?.(latest.current.state))return;
    const ctl=control.current=new AbortController();
    setWriting(true);setWrappingSession(true);setProblem('');
    let reply:string|undefined;
    try{
      const turns=game.sessionRecap?.(latest.current.state);
      if(connection&&turns){
        const result=await connection.ask(turns,{signal:ctl.signal,onText:()=>{}});
        reply=result.text;
        const current=latest.current;
        const next={...current,state:{...current.state,...recordUsage(current.state,'session',turns,reply,result.tokens)}};
        if(!ctl.signal.aborted)commit(next);
      }
    }catch{/* A disconnected DM need not prevent a real-world pause. */}
    finally{if(control.current===ctl)control.current=null;setWriting(false);setWrappingSession(false);}
    if(ctl.signal.aborted)return;
    const current=latest.current,next=game.endSession(current.state,reply);
    if(next!==current.state){setClosingHere(true);commit({...current,state:next});}
  };
  const menu=(close:()=>void)=><>
    <section className="space-y-1.5"><h3 className="text-xs font-semibold text-[#E5B85C]">Your party</h3>
      {heroes.map(p=><p key={p.id} className="flex justify-between text-sm"><span>{p.name}</span><span className="text-[#9CA3AF]">{p.currentHp}/{p.maxHp} HP · {p.heroPoints} Hero {p.heroPoints===1?'Point':'Points'}</span></p>)}
    </section>
    <details>
      <summary className="min-h-[44px] flex items-center cursor-pointer text-sm">Exploration and recovery</summary>
      <p className="text-xs text-[#9CA3AF]">Activities stay on each hero and carry into combat. Choose an expert using Avoid Notice before Follow the Expert. Gladiator initiative requires spectators.</p>
      {heroes.map(pc=><label key={pc.id} className="flex items-center justify-between gap-2 py-1 text-sm">
        {pc.name}
        <select className="min-h-[44px] max-w-[60%] rounded bg-[#1A1F2B] px-2 text-[#E5B85C]" value={pc.explorationActivity}
          disabled={!mayPrepare||!canParticipate(pc)} onChange={event=>{
            const choice=EXPLORATION_ACTIVITIES.find(a=>a===event.target.value);
            if(!choice||!mayPrepare||control.current||latest.current!==saved)return;
            const next=chooseActivity(state,pc.id,choice);
            if(next!==state)commit({...saved,state:next});
          }}>
          {EXPLORATION_ACTIVITIES.map(a=><option key={a} disabled={!canChooseActivity(pc,a,heroes)}>{a}</option>)}
        </select>
      </label>)}
      {!!state.restClock?.minutesSinceDailyPrep&&<p className="text-xs text-[#9CA3AF]">
        Recorded awake time · {formatDuration(state.restClock.minutesSinceDailyPrep)}
        {state.restClock.minutesSinceDailyPrep>=FATIGUE_WARNING_MINUTES?' · Consider resting':''}
      </p>}
      {!!state.breakMinutes&&<p className="text-xs text-[#9CA3AF]">Recorded breaks since last rest · {formatDuration(state.breakMinutes)}</p>}
      {game.wait&&game.safeBreak?.(state)&&<div className="space-y-1">
        <label className="flex items-center gap-2 text-sm">Wait
          <select className="min-h-[44px] rounded bg-[#1A1F2B] px-2" value={waitMinutes} onChange={e=>setWaitMinutes(Number(e.target.value))}>
            {[1,5,10,15,30,60,120,240].map(n=><option key={n} value={n}>{formatDuration(n)}</option>)}
          </select>
          <button type="button" className={`${QUIET} px-3 min-h-[44px]`} disabled={!mayPrepare||!!draft.trim()} onClick={()=>{
            if(latest.current!==saved||control.current||!mayPrepare||!game.wait)return;
            const next=game.wait(state,waitMinutes);
            if(next!==state){commit({...saved,state:next});close();}
          }}>Pass time</button>
        </label>
        <p className="text-xs text-[#9CA3AF]">{fatigueAhead(state,waitMinutes)?'Waiting this long will cause fatigue.':'Time passes without treatment or rest.'}</p>
      </div>}
      {game.restInSafety&&game.safeBreak?.(state)&&<div className="pt-1">
        <button type="button" className={`${QUIET} w-full px-3 min-h-[44px] text-sm`} disabled={!mayPrepare||!!draft.trim()} onClick={()=>{
          if(latest.current!==saved||control.current||!mayPrepare||!game.restInSafety)return;
          const next=game.restInSafety(state);
          if(next!==state){commit({...saved,state:next});close();}
        }}>Rest overnight (no AI turn)</button>
      </div>}
      {game.safeBreak?.(state)?<RecoveryMenu state={state} disabled={!mayPrepare||!!draft.trim()} onTake={choice=>{
          if(latest.current!==saved||control.current||!mayPrepare||!game.safeBreak?.(state))return;
          const next=takeLiveBreak(state,choice);
          if(next===state){setProblem('This recovery action is unavailable. No time passed.');close();return;}
          commit({...saved,state:next});close();
        }}/>
        :<p className="text-xs text-[#9CA3AF]">Outside safe areas, ask the DM for a quiet ten minutes.</p>}
    </details>
    {game.openExits&&game.travelDirect&&(()=>{const exits=game.openExits(state);return exits.length?<details>
      <summary className="min-h-[44px] flex items-center cursor-pointer text-sm">Travel ({exits.length} open {exits.length===1?'route':'routes'})</summary>
      <p className="text-xs text-[#9CA3AF]">Move directly along an open route without spending an AI reply.</p>
      <div className="space-y-1.5 pt-1">{exits.map(ex=><button key={ex.to} type="button" disabled={!mayPrepare||!!draft.trim()} className={`${QUIET} w-full px-3 min-h-[44px] flex items-center justify-between gap-2 text-sm text-left`} onClick={()=>{
        if(latest.current!==saved||control.current||!mayPrepare||!game.travelDirect)return;
        const next=game.travelDirect(state,ex.to);
        if(next!==state){commit({...saved,state:next});close();}
      }}><span>{ex.label}</span><span className="text-xs text-[#9CA3AF] shrink-0">{ex.minutes?formatDuration(ex.minutes):'nearby'}{ex.fatigue?' · fatigue':''}</span></button>)}</div>
    </details>:null;})()}
    {purse&&<p className="text-sm">Party purse: {purse}. Shop, hand out loot and train on Home.</p>}
    <section className="space-y-1.5"><h3 className="text-xs font-semibold text-[#E5B85C]">People</h3>
      {people.map(n=><p key={n.id} className="flex justify-between text-sm"><span>{n.name}</span><span className="text-[#9CA3AF]">{state.attitudes[n.id]}</span></p>)}
    </section>
    {!!game.factions?.(state).length&&<section className="space-y-1.5"><h3 className="text-xs font-semibold text-[#E5B85C]">Factions</h3>
      {game.factions(state).map(f=><p key={f.id} className="flex justify-between text-sm"><span>{f.name}</span><span className="text-[#9CA3AF]">{f.standing}</span></p>)}
    </section>}
    <section className="space-y-1.5"><h3 className="text-xs font-semibold text-[#E5B85C]">What you know</h3>
      {facts.length?facts.map(f=><p key={f} className="text-sm">{f}</p>):<p className="text-sm text-[#9CA3AF]">Nothing yet. Talk to people.</p>}
    </section>
    {!!game.decisions?.(state).length&&<details><summary className="min-h-[44px] flex items-center cursor-pointer text-sm">Your big decisions</summary>
      <p className="text-xs text-[#9CA3AF]">The story builds on these. Take one back if the DM got it wrong.</p>
      {game.decisions(state).map(d=><div key={d.id} className="py-1 flex items-center justify-between gap-2 text-sm"><span>{d.text}</span>
        <button type="button" disabled={busy||!!owed} onClick={()=>commit({...latest.current,state:game.undecide!(latest.current.state,d.id)})} className={`${QUIET} px-3 min-h-[44px] text-xs shrink-0`}>Take back</button></div>)}</details>}
    {!!game.history?.(state).length&&<details><summary className="min-h-[44px] flex items-center cursor-pointer text-sm">What has happened</summary>
      {game.history(state).slice(-40).reverse().map((t,i)=><p key={i} className="py-1 text-sm">{t}</p>)}
    </details>}
    {game.journal&&<section className="space-y-1.5"><h3 className="text-xs font-semibold text-[#E5B85C]">DM's notebook</h3>
      <p className="text-xs text-[#9CA3AF]">Everything the DM has written down. It rereads only the notes that fit the moment. May contain spoilers.</p>
      <details><summary className="min-h-[44px] flex items-center text-sm cursor-pointer">Show {game.journal(state).length} {game.journal(state).length===1?'note':'notes'}</summary>{game.journal(state).map(n=><div key={n.id} className="py-1.5 text-sm"><p><b>{n.title}.</b> {n.text} <span className="text-[#9CA3AF]">{n.detail}</span></p>
        {game.editNote&&<div className="flex gap-2 pt-1"><button type="button" disabled={busy} aria-pressed={n.pinned} onClick={()=>commit({...latest.current,state:game.editNote!(latest.current.state,n.id,true)})} className={`${QUIET} px-3 min-h-[40px] text-xs`}>{n.pinned?'Unpin':'Always remember'}</button><button type="button" disabled={busy} onClick={()=>commit({...latest.current,state:game.editNote!(latest.current.state,n.id,false)})} className={`${QUIET} px-3 min-h-[40px] text-xs`}>Forget</button></div>}</div>)}</details>
      {game.memory&&<PlayMenuRow icon={<Brain className="w-4 h-4"/>} label="AI-picked memory" detail={game.memory(state).deep?'On':'Off'} aria-pressed={game.memory(state).deep} disabled={busy} onClick={()=>commit({...latest.current,state:game.setMemory!(latest.current.state,!game.memory!(latest.current.state).deep)})}
        note="On: a small extra AI call chooses which notes the DM rereads. May remember better, but is slower and uses more of your limit. Off: matched by words, free."/>}
      {game.memory&&<p className="text-xs text-[#9CA3AF]">Times the DM had to look something up: {game.memory(state).lookups}</p>}
    </section>}
    <p className="text-xs text-[#9CA3AF]">AI replies so far: {state.calls}, about {Math.round(state.chars/4/1000)}k tokens read and written, not counting its thinking.</p>
    {state.reported&&<p className="text-xs text-[#9CA3AF]">{connection?.label??'The service'} counted {state.reported.input.toLocaleString()} tokens read in {state.reported.calls} {state.reported.calls===1?'reply':'replies'}; {Math.round(100*state.reported.cached/state.reported.input)}% were recognised as repeats. Last reply: {state.reported.last.cached.toLocaleString()} of {state.reported.last.input.toLocaleString()}.{state.reported.marks==='refused'?' It refused our markers for repeated text, so they are off.':state.reported.marks==='none'?' No markers for repeated text were sent.':''}</p>}
    {(state.usage||game.promptSections)&&<details className="text-xs text-[#9CA3AF]">
      <summary className="min-h-[44px] flex items-center cursor-pointer">Estimated tokens by call type</summary>
      <p>Since tracking began, using about four characters per token. Excludes reasoning.</p>
      {state.usage&&Object.entries(state.usage).map(([kind,row])=>row&&<p key={kind} className="py-1">
        {({player:'Player turns',result:'Result narration',memory:'Memory selection',recap:'Notes',session:'Session summaries'} as Record<string,string>)[kind]} ({row.calls}) · {Math.ceil(row.input/4)} in · {Math.ceil(row.output/4)} out
      </p>)}
      {game.promptSections&&(()=>{const s=game.promptSections(state,'player');return <p className="py-1">Next player prompt (~{Math.ceil(s.total/4)} tok): core {Math.ceil(s.core/4)}, scene {Math.ceil(s.scene/4)}, rules/requests {Math.ceil(s.requests/4)}, history {Math.ceil(s.history/4)}, tail {Math.ceil(s.tail/4)}.</p>;})()}
    </details>}
    {session&&!session.recap&&<PlayMenuRow icon={<Square className="w-4 h-4"/>} label="End Session" tone="text-[#9CA3AF]" disabled={!mayEnd} note="Wrap up this session when outstanding actions are settled. No in-world time passes." onClick={()=>{close();void finishSession();}}/>}
    {!game.canRestart?null:confirmRestart?<div className="flex gap-2"><button type="button" className={`${GOLD} min-h-[44px] flex-1 text-sm`} onClick={()=>{close();restart();}}>Erase and restart</button><button type="button" className={`${QUIET} min-h-[44px] flex-1 text-sm`} onClick={()=>setConfirmRestart(false)}>Keep playing</button></div>
      :<PlayMenuRow icon={<RotateCcw className="w-4 h-4"/>} label="Start the scene again" note="Uses the four heroes now deployed in your Roster." onClick={()=>setConfirmRestart(true)}/>}
  </>;
  const bar=<PlayBar onBack={()=>fighting||playing?(setFighting(false),setPlaying(false)):onExit()} backLabel={fighting||playing?'Scene':exitLabel} title={game.title(state)} subtitle={fighting&&fight?`${foeSummary(world,fight.foes)}`:game.subtitle(state)} menuTitle="Scene" menu={menu}/>;

  const activity=game.activity?.(state)??null;
  if(playing&&activity)return <>{bar}<div className="max-w-[1100px] mx-auto px-1.5 sm:px-4 py-2 pb-6"><SceneErrorBoundary sceneKey={activity.id}>
    <LiveDmActivity clock={recoveryClock(state)} key={activity.id} activity={activity} party={heroes} storageKey={SAVE+':'+state.run+':'+activity.id} die={die} onDone={result=>{
      if(game.activity!(latest.current.state)?.id!==activity.id)return;
      setPlaying(false);commit({state:game.settleActivity!(latest.current.state,result),owed:'result'});void ask('result');
    }}/></SceneErrorBoundary></div></>;
  if(fighting&&encounter)return <>{bar}<div className="max-w-[1440px] mx-auto px-1.5 sm:px-4 py-1 pb-1.5">
    <SceneErrorBoundary key={encounter.id} sceneKey={encounter.id}><TacticalCombatBoard key={encounter.id} encounter={encounter} party={fighters} worldFlags={[]} encounterStartSeconds={liveSeconds(state)} checkpointKey={SAVE+':'+encounter.id}
      victoryNarration={game.victory} onComplete={payload=>{
        if(latest.current.state.pendingFight?.id!==encounter.id)return;
        setFighting(false);commit({state:game.settleFight(latest.current.state,payload),owed:'result'});void ask('result');
      }}/></SceneErrorBoundary>
  </div></>;

  return <>{bar}
    <div className="max-w-3xl mx-auto px-1.5 sm:px-4 pt-1.5">
      <div className="play-height min-h-[340px] flex flex-col rounded-xl overflow-hidden bg-[#1A1F2B] border border-white/10">
        <div className="h-20 shrink-0 relative"><img src={game.image(state)} alt="" className="w-full h-full object-cover object-[50%_42%]"/><div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] to-transparent"/></div>
        <div ref={openLog} onScroll={e=>{place.current=e.currentTarget.scrollTop;}} aria-live="polite" style={{overflowAnchor:'none'}} className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-4">
          {state.log.map((e,i)=>e.kind==='dm'?<DmProse key={i} text={e.text} npcs={game.allNpcs}/>
            :e.kind==='player'?<div key={i} className="ml-8 rounded-lg bg-[#D4A24C]/12 border border-[#D4A24C]/30 px-3 py-2"><div className="text-xs font-semibold text-[#E5B85C]">{e.hero}</div><p className="text-[15px] leading-relaxed text-[#F3F4F6] whitespace-pre-line">{e.text}</p></div>
            :<p key={i} className={`rounded-lg px-3 py-2 text-sm whitespace-pre-line ${e.tone==='good'?'bg-[#62C38E]/12 text-[#8FD9AE]':e.tone==='bad'?'bg-[#E26A66]/12 text-[#F09A97]':'bg-white/5 text-[#D1D5DB]'}`}>{e.text}</p>)}
          {busy&&(stream?<DmProse text={stream} npcs={world.npcs}/>:<p role="status" className="text-sm italic text-[#9CA3AF]">{wrappingSession?'The DM is closing the session…':writing?'The DM is writing up notes…':'The DM is thinking…'}</p>)}
        </div>
        {/* Keep long settings, notices and action choices reachable inside the fixed-height scene. */}
        <div role="region" aria-label="Scene controls" tabIndex={0} className="shrink-0 min-h-0 max-h-[75%] overflow-y-auto overscroll-y-contain border-t border-white/10 p-2.5 space-y-2 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          {unsaved&&<p className="text-sm text-[#F09A97]">This scene cannot be saved on this device. It will be lost if the page closes.</p>}
          {problem&&!busy&&<p role="alert" className="text-sm text-[#F09A97]">{problem}</p>}
          {notice&&!busy&&!check&&!fight&&!activity&&notice}
          {native&&<LiveDmAndroidConnection client={native} connection={connection} onChange={setConnection} disabled={busy}/>}
          {!ready?<p className="text-sm text-[#F09A97]">This needs exactly four heroes. {onParty?'Choose four in the Roster.':'Deploy four in the Roster, then start the scene again from the menu.'}</p>
          :busy?<button type="button" onClick={()=>control.current?.abort()} className={`${QUIET} w-full min-h-[44px] inline-flex items-center justify-center gap-2 text-sm`}><Square className="w-4 h-4"/>Stop</button>
          :journey&&game.resolveJourney?<div className="space-y-2 text-sm">
            <p>{journey.label} · {journey.reason}</p>
            {[true,false].map(onward=><button type="button" key={String(onward)} className={`${onward?GOLD:QUIET} w-full min-h-[44px]`} onClick={()=>{
              if(latest.current!==saved||control.current||!game.resolveJourney)return;
              const next=game.resolveJourney(state,onward);
              commit({state:next,owed:game.wantsFollowUp?.(next)?'result':null});
            }}>{onward?'Continue · '+formatDuration(journey.total-journey.spent):journey.spent?'Turn back · '+formatDuration(journey.spent):'Stay here'}</button>)}
          </div>
          :state.finished?<div className="space-y-2"><p className="text-sm text-[#8FD9AE]">{state.finished}</p><p className="text-sm text-[#9CA3AF]">The end.</p>{game.canRestart&&<button type="button" onClick={restart} className={`${GOLD} w-full min-h-[44px] text-sm`}>Play it again</button>}</div>
          :session?.recap?<div className="space-y-3">
            {closingHere?<><p className="text-sm font-semibold text-[#E5B85C]">Session {session.number} · Closing</p>
              <p className="text-sm leading-relaxed text-[#F3F4F6]">{session.leadOut??session.recap}</p>
              <button type="button" className={`${GOLD} w-full min-h-[44px] text-sm`} onClick={()=>void savedHome()}>Return Home</button>
            </>:<><p className="text-sm font-semibold text-[#E5B85C]">Previously · Session {session.number}</p>
              <p className="text-sm text-[#D1D5DB]">{session.recap}</p>
              <p className="text-sm font-semibold text-[#E5B85C]">Session {session.number+1} · Opening</p>
              <p className="text-sm leading-relaxed text-[#F3F4F6]">{session.leadIn??'We pick up where we left off. What do the heroes want to do next?'}</p>
              <button type="button" className={`${GOLD} w-full min-h-[44px] text-sm`} onClick={()=>{if(game.beginNextSession)commit({...latest.current,state:game.beginNextSession(latest.current.state)});}}>Begin Next Session · {session.number+1}</button>
              {unsaved&&<button type="button" className={`${QUIET} w-full min-h-[44px] text-sm`} onClick={()=>void savedHome()}>Retry save and return Home</button>}
            </>}
          </div>
          :downtime?.status==='offered'?<div className="space-y-2">
            <p className="text-sm"><b>Downtime: {downtime.days} {downtime.days===1?'day':'days'}</b>. {downtime.reason}</p>
            <p className="text-xs text-[#9CA3AF]">Nightly recovery and preparations apply; threats may advance. {downtime.projects?'Each hero may also use these days on Home for available projects.':''}</p>
            <div className="flex gap-2"><button type="button" className={`${GOLD} flex-1 min-h-[44px] text-sm`} onClick={()=>{if(game.settleDowntimeOffer)commit({...latest.current,state:game.settleDowntimeOffer(latest.current.state,true),owed:downtime.projects?null:'result'});}}>Accept time skip</button><button type="button" className={`${QUIET} flex-1 min-h-[44px] text-sm`} onClick={()=>{if(game.settleDowntimeOffer)commit({...latest.current,state:game.settleDowntimeOffer(latest.current.state,false),owed:'result'});}}>Keep adventuring</button></div>
          </div>:downtime?.status==='open'?<div className="space-y-2">
            <p className="text-sm"><b>Downtime · {downtime.days} days</b>. Use Home, Downtime &amp; Vault to allocate projects. Nightly recovery has already been applied.</p>
            <button type="button" className={`${GOLD} w-full min-h-[44px] text-sm`} onClick={()=>void savedHome()}>Home · Downtime &amp; Vault</button>
            <button type="button" className={`${QUIET} w-full min-h-[44px] text-sm`} onClick={()=>{if(game.resumeDowntime)commit({...latest.current,state:game.resumeDowntime({...latest.current.state,party},downtimeProjects?.(downtime.number)??[]),owed:'result'});}}>Finish Downtime &amp; Resume</button>
          </div>
          :connection===undefined?<p role="status" className="text-sm text-[#9CA3AF]">Finding your DM…</p>
          :connection===null&&native?<p className="text-sm text-[#9CA3AF]">Connect ChatGPT and choose a DM model to continue.</p>
          :connection===null?<div className="text-sm text-[#D1D5DB] space-y-1.5"><p className="font-semibold text-[#F09A97]">The DM can't reach Claude from here.</p>
            <p>Sign in to Claude first. If you came by a public link, the DM may stay blocked even when you are signed in. Ask the owner to:</p>
            <ol className="list-decimal pl-5 space-y-0.5"><li>Open Share and change "Anyone with the link" to "Only people invited".</li><li>Invite you by email as a Viewer.</li></ol>
            <p>Then open the link in that email, accept, send a message here and tap Allow. If it still will not work, try Duplicate at the top of the page to make your own copy.</p></div>
          :owed?<button type="button" onClick={()=>void ask(owed)} className={`${GOLD} w-full min-h-[44px] text-sm`}>Continue the scene</button>
          :rerollable?<div className="space-y-2">
            <p className="text-sm text-[#F3F4F6]">{heroes.find(p=>p.id===rerollable.heroId)?.name} got a {degreeLabel(rerollable.degree)}. Spend a Hero Point to roll again? You keep the new roll.</p>
            <div className="flex gap-2"><button type="button" onClick={()=>settle(rollCheck(state,rerollable.heroId,die(),true) as S)} className={`${GOLD} flex-1 min-h-[44px] text-sm`}>Reroll</button><button type="button" onClick={()=>settle(state)} className={`${QUIET} flex-1 min-h-[44px] text-sm`}>Accept it</button></div>
          </div>
          :check&&roller?<div className="space-y-2">
            <p className="text-sm text-[#F3F4F6]"><b>{skillLabel(check.skill)}, {check.social?check.social.targets.map(t=>t.name+' DC '+t.dc).join('; '):'DC '+check.dc}.</b> {check.reason}{check.trained&&<span className="text-[#9CA3AF]"> Trained heroes only.</span>}</p>
            <div className="grid grid-cols-2 gap-1.5">{heroes.map(p=>{const stat=liveCheckStat(p,check);return <button key={p.id} type="button" disabled={!canRollLiveCheck(p,check)} aria-pressed={p.id===roller.id} onClick={()=>setRollerId(p.id)}
              className={`min-h-[44px] rounded-lg border px-2 text-sm flex items-center justify-between gap-1 cursor-pointer disabled:opacity-40 ${p.id===roller.id?'border-[#D4A24C] bg-[#D4A24C]/15':'border-white/15 bg-[#11141B]'}`}><span className="min-w-0 text-left"><span className="block truncate">{p.name}</span>{stat.lore&&<span className="block text-xs text-[#E5B85C]">{stat.label}, DC {stat.dc}</span>}</span><b>{formatMod(stat.modifier)}</b></button>;})}</div>
            {helpers.length>0&&<label className="flex items-center justify-between gap-2 text-sm text-[#D1D5DB]">Helped by
              <select value={helper?.id??''} onChange={e=>setHelperId(e.target.value||null)} className="min-h-[44px] max-w-[65%] rounded-lg bg-[#11141B] border border-white/15 px-2 text-[#F3F4F6]">
                <option value="">Nobody</option>{helpers.map(p=><option key={p.id} value={p.id}>{p.name} (Aid {formatMod(challengeAidModifier(p,roller,check.skill))}, DC {AID_DC})</option>)}
              </select></label>}
            <div className="flex gap-2"><button type="button" onClick={()=>roll(roller.id,helper?.id)} className={`${GOLD} flex-1 min-h-[48px] inline-flex items-center justify-center gap-2`}><Dices className="w-5 h-5"/>Roll for {roller.name}</button>
              <button type="button" onClick={()=>commit({state:{...state,pendingCheck:null},owed:null})} className={`${QUIET} px-3 min-h-[48px] text-sm`}>Do something else</button></div>
          </div>
          :activity?<div className="space-y-2">
            <p className="text-sm text-[#F3F4F6]"><b>{activity.title}.</b> {{influence:'An influence scene',chase:'A chase',infiltration:'An infiltration',hazard:'A hazard'}[activity.kind]} for the whole party.</p>
            <div className="flex gap-2"><button type="button" onClick={()=>setPlaying(true)} className={`${GOLD} flex-1 min-h-[48px]`}>Begin</button><button type="button" onClick={()=>commit({state:game.declineActivity!(state),owed:null})} className={`${QUIET} px-3 min-h-[48px] text-sm`}>Do something else</button></div>
          </div>
          :fight&&encounter?<div className="space-y-2">
            <p className="text-sm text-[#F3F4F6]"><b>{foeSummary(world,fight.foes)}.</b> {classifyEncounterSeverity(fight.xp)} fight for your party.{stakesLine(fight)&&' '+stakesLine(fight)}</p>
            <button type="button" onClick={()=>setFighting(true)} className={`${GOLD} w-full min-h-[48px] inline-flex items-center justify-center gap-2`}><Swords className="w-5 h-5"/>To the battle map</button>
          </div>
          :<div className="space-y-2">{/* Not a form: artifact pages may not submit one. */}
            <div role="group" aria-label="Who acts" className="flex gap-1.5 overflow-x-auto">{[{id:'party',name:'Party'},...heroes].map(p=><button key={p.id} type="button" aria-pressed={speakerId===p.id} onClick={()=>setSpeakerId(p.id)}
              className={`shrink-0 min-h-[40px] px-3 rounded-lg border text-sm cursor-pointer ${speakerId===p.id?'border-[#D4A24C] bg-[#D4A24C]/15 text-[#E5B85C]':'border-white/15 text-[#D1D5DB]'}`}>{p.name}</button>)}</div>
            <div className="flex items-end gap-2">
              <textarea id="live-dm-say" value={draft} onChange={e=>setDraft(e.target.value)} rows={2} maxLength={1200} aria-label="What do you say or do?" placeholder={speaker?`What does ${speaker.name} say or do? (or /help)`:'What do you say or do? (or /help)'}
                onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&matchMedia('(pointer:fine)').matches){e.preventDefault();say();}}}
                className="flex-1 min-w-0 resize-none rounded-lg bg-[#11141B] border border-white/15 px-3 py-2 text-base text-[#F3F4F6] placeholder:text-[#9CA3AF]"/>
              <button type="button" onClick={say} disabled={!draft.trim()} aria-label="Send" className={`${GOLD} w-12 h-12 grid place-items-center shrink-0`}><Send className="w-5 h-5"/></button>
            </div>
          </div>}
        </div>
      </div>
    </div>
  </>;
}
