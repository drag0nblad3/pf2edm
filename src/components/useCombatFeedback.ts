import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {attachCues,feedbackEvent,mergeAreaEvents,messageCoversCue,projectUnitCues,saveCue,type CombatFeedbackEvent,type UnitCue} from '../lib/rules/combat/combatFeedback';
import {occupiesSquare} from '../lib/combatEngine';
import type {FloatingText} from '../types/pf2e';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

/** Results and their log line can land a render apart; wait this long before pairing them. */
const PAIRING_MS=130;
/** An event older than this did not cause a new change. */
const CAUSE_WINDOW_MS=2600;
const KEPT_EVENTS=80;
export const floatTone=(cue:UnitCue):FloatingText['tone']=>cue.kind==='save'?(cue.helpful?'miss':'condition'):cue.kind==='damage'?'hit':cue.kind==='heal'||cue.kind==='temp'||cue.kind==='revived'?'heal':cue.kind==='down'||cue.kind==='defeated'?'crit':cue.kind==='loss'?'info':'condition';

/** Board-local narration of committed results. Never read by rules or saves. */
export function useCombatFeedback(context:TacticalBoardViewContext){
  const {logs,storedCombatants:units,floatingTexts,round,activeCombatant,spawnFloat,resultBanner,focusActionAndReturn,vfxEvents}=context;
  const [events,setEvents]=useState<CombatFeedbackEvent[]>([]);
  const eventsRef=useRef(events);
  /** Refs move with every change: on a slow frame a timer can run before the next render. */
  const commit=useCallback((next:CombatFeedbackEvent[])=>{eventsRef.current=next.slice(-KEPT_EVENTS);setEvents(eventsRef.current);},[]);
  const [latest,setLatest]=useState<{id:string;at:number}|null>(null);
  const seenLogs=useRef<Set<string>|null>(null);
  if(!seenLogs.current)seenLogs.current=new Set(logs.map(l=>l.id));
  const previousUnits=useRef(units);
  const born=useRef(new Map<string,number>());
  const pending=useRef<UnitCue[]>([]);
  const timer=useRef<number|undefined>(undefined);
  const counter=useRef(0);
  const messages=useRef(new Map<string,{text:FloatingText;at:number;used:boolean}>());
  const live=useRef({units,round,spawnFloat,focusActionAndReturn});
  live.current={units,round,spawnFloat,focusActionAndReturn};

  /** The board as each event left it. State is immutable, so these are references, not copies. */
  const boards=useRef(new Map<string,typeof units>());
  const boardBefore=useRef(units);

  const queueRef=useRef<(cues:readonly UnitCue[])=>void>(()=>{});

  // Text spawned by the actions themselves, remembered so a cue is not repeated.
  useEffect(()=>{
    const now=Date.now();
    for(const text of floatingTexts)if(!messages.current.has(text.id))messages.current.set(text.id,{text,at:now,used:false});
    for(const [id,m] of messages.current)if(now-m.at>CAUSE_WINDOW_MS)messages.current.delete(id);
  },[floatingTexts]);

  useEffect(()=>{
    const seen=seenLogs.current!;
    const saves=logs.filter(l=>!seen.has(l.id)).flatMap(l=>Object.entries(l.saves??{}).flatMap(([id,degree])=>{const u=live.current.units.find(c=>c.id===id);return u?[saveCue(u,degree)]:[];}));
    const added=mergeAreaEvents(logs.filter(l=>!seen.has(l.id)).reverse().flatMap(l=>{
      seen.add(l.id);
      const event=feedbackEvent(l,live.current.units);
      return event?[event]:[];
    }));
    if(saves.length)queueRef.current(saves);
    if(!added.length)return;
    const now=Date.now();
    for(const e of added){born.current.set(e.id,now);boards.current.set(e.id,live.current.units);}
    commit([...eventsRef.current,...added]);
    const newest=added[added.length-1];
    setLatest({id:newest.id,at:now});
    // Bring both ends of the action into view.
    const seenUnits=[newest.actorId,...newest.targetIds].flatMap(id=>{const u=live.current.units.find(c=>c.id===id);return u?[{x:u.x,y:u.y}]:[];});
    if(!newest.move&&seenUnits.length>1)live.current.focusActionAndReturn(seenUnits,1700);
  },[logs,commit]);

  // Most results also write a log line. A few (such as an illegal target) only
  // announce themselves, so those announcements become board events.
  useEffect(()=>{
    if(!resultBanner)return;
    const announced=Date.now(),{id,actorName,actionName,headline,detail,degree}=resultBanner;
    const wait=window.setTimeout(()=>{
      if(eventsRef.current.some(e=>e.actorName===actorName&&(born.current.get(e.id)??0)>=announced-400))return;
      const actor=live.current.units.find(u=>u.name===actorName);
      const event=feedbackEvent({id,round:live.current.round,actorName,side:actor?.side??'system',action:actionName,detail:headline+': '+detail,degree},live.current.units);
      if(!event)return;
      const now=Date.now();born.current.set(id,now);
      if(!eventsRef.current.some(e=>e.id===id))commit([...eventsRef.current,event]);
      setLatest({id,at:now});
    },PAIRING_MS);
    return ()=>window.clearTimeout(wait);
  },[resultBanner,commit]);

  const settle=useCallback(()=>{
    timer.current=undefined;
    const cues=pending.current;pending.current=[];
    if(!cues.length)return;
    const now=Date.now(),{units:current,round:currentRound,spawnFloat:show}=live.current;
    for(const cue of cues){
      const unit=current.find(u=>u.id===cue.unitId);
      if(!unit)continue;
      const said=[...messages.current.values()].find(m=>!m.used&&messageCoversCue(m.text.text,cue)&&occupiesSquare(unit,Math.round(m.text.x),Math.round(m.text.y)));
      if(said)said.used=true;
      else show(unit.x,unit.y,cue.label,floatTone(cue));
    }
    const fresh=new Set([...born.current].filter(([,at])=>now-at<CAUSE_WINDOW_MS).map(([id])=>id));
    for(const id of born.current.keys())if(!fresh.has(id))born.current.delete(id);
    const id=()=>'cue-'+(++counter.current);
    const before=eventsRef.current,next=attachCues(before,cues,fresh,currentRound,id);
    const changed=next.findLast((e,i)=>e!==before[i]);
    next.forEach((e,i)=>{if(e!==before[i])boards.current.set(e.id,current);});
    commit(next);
    for(const id of boards.current.keys())if(!eventsRef.current.some(e=>e.id===id))boards.current.delete(id);
    // A result joining the event on show must not replay its arrow and callout.
    if(changed)setLatest(prev=>prev?.id===changed.id||before.some(e=>e.id===changed.id)?prev:{id:changed.id,at:now});
  },[commit]);

  const queue=useCallback((cues:readonly UnitCue[])=>{
    pending.current.push(...cues);
    if(timer.current===undefined)timer.current=window.setTimeout(settle,PAIRING_MS);
  },[settle]);
  queueRef.current=queue;
  const seenSaves=useRef(new Set<string>());

  useEffect(()=>{
    const before=previousUnits.current;
    previousUnits.current=units;
    if(before===units)return;
    const cues=projectUnitCues(before,units);
    if(!cues.length)return;
    queue(cues);
  },[units,queue]);

  // Saves are announced with the action that forced them.
  useEffect(()=>{
    const cues:UnitCue[]=[];
    for(const fx of vfxEvents){
      if(fx.kind!=='save_badge'||!fx.saveDegree||seenSaves.current.has(fx.id))continue;
      seenSaves.current.add(fx.id);
      const unit=live.current.units.find(u=>occupiesSquare(u,Math.round(fx.toX),Math.round(fx.toY)));
      if(unit)cues.push(saveCue(unit,fx.saveDegree));
    }
    if(cues.length)queue(cues);
  },[vfxEvents,queue]);
  useEffect(()=>()=>{if(timer.current!==undefined)window.clearTimeout(timer.current);},[]);

  // The last player turn to finish marks where "since your last turn" begins.
  const playerTurn=activeCombatant?.side==='pc';
  const [sinceIndexId,setSinceIndexId]=useState<string|null>(null);
  const [turnStartId,setTurnStartId]=useState<string|null>(null);
  const wasPlayerTurn=useRef(playerTurn);
  useEffect(()=>{
    const newest=eventsRef.current.at(-1)?.id??'';
    if(wasPlayerTurn.current&&!playerTurn){setSinceIndexId(newest);setTurnStartId(null);boardBefore.current=live.current.units;}
    if(!wasPlayerTurn.current&&playerTurn)setTurnStartId(newest);
    wasPlayerTurn.current=playerTurn;
  },[playerTurn]);
  const sinceLastTurn=useMemo(()=>{
    if(sinceIndexId===null)return [];
    const start=events.findIndex(e=>e.id===sinceIndexId);
    const end=turnStartId===null?-1:events.findIndex(e=>e.id===turnStartId);
    return events.slice(start+1,end<0?undefined:end+1).filter(e=>!e.refused&&(e.side!=='pc'||e.action===''));
  },[events,sinceIndexId,turnStartId]);
  /** Something has happened in the current run of player turns, so the summary has served its purpose. */
  const playerHasActed=turnStartId!==null&&events.at(-1)?.id!==turnStartId;
  /** Shown even while aiming: the player needs to know why nothing happened. */
  const latestRefused=!!latest&&!!events.find(e=>e.id===latest.id)?.refused&&Date.now()-latest.at<5200;
  /** Enemy actions since the players last acted, ready to play again. */
  const recording=useCallback(()=>[{units:boardBefore.current},...sinceLastTurn.flatMap(event=>{const state=boards.current.get(event.id);return state?[{event,units:state}]:[];})],[sinceLastTurn]);
  return {recording,latestRefused,events,latest,sinceLastTurn,playerTurn,playerHasActed};
}
export type CombatFeedback=ReturnType<typeof useCombatFeedback>;
