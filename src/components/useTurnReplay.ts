import {useCallback,useEffect,useMemo,useState} from 'react';
import type {Combatant,FloatingText} from '../types/pf2e';
import type {CombatFeedbackEvent} from '../lib/rules/combat/combatFeedback';
import {floatTone,type CombatFeedback} from './useCombatFeedback';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

export interface ReplayFrame {event?:CombatFeedbackEvent;units:Combatant[]}
const FRAME_MS=1750,MOVE_MS=1050,OPENING_MS=700,WALK_MS=600;

/**
 * Plays recorded enemy actions again on the board. It only swaps what the map
 * draws; the fight itself is untouched, and any real change ends the replay.
 */
export function useTurnReplay(context:TacticalBoardViewContext,feedback:CombatFeedback){
  const [run,setRun]=useState<{frames:readonly ReplayFrame[];index:number;at:number;live:Combatant[]}|null>(null);
  const {storedCombatants,focusActionAndReturn}=context;
  const stop=useCallback(()=>setRun(null),[]);
  const start=useCallback(()=>{const frames=feedback.recording();if(frames.length>1)setRun({frames,index:0,at:Date.now(),live:storedCombatants});},[feedback,storedCombatants]);
  const go=useCallback((step:number)=>setRun(r=>r&&{...r,index:Math.max(0,Math.min(r.frames.length-1,r.index+step)),at:Date.now()}),[]);
  const frame=run?.frames[run.index],atEnd=!!run&&run.index>=run.frames.length-1;

  useEffect(()=>{if(run&&run.live!==storedCombatants)setRun(null);},[run,storedCombatants]);
  useEffect(()=>{
    if(!run)return;
    const event=run.frames[run.index].event;
    const points=[event?.actorId,...(event?.targetIds??[])].flatMap(id=>{const u=run.frames[run.index].units.find(c=>c.id===id);return u?[{x:u.x,y:u.y}]:[];});
    if(points.length)focusActionAndReturn(points,FRAME_MS);
    const timer=setTimeout(()=>run.index>=run.frames.length-1?setRun(null):setRun({...run,index:run.index+1,at:Date.now()}),!event?OPENING_MS:event.move?MOVE_MS:FRAME_MS);
    return ()=>clearTimeout(timer);
    // The camera helper is rebuilt every render; only a new frame matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[run]);

  const view=useMemo(()=>{
    if(!run||!frame)return undefined;
    const {event,units}=frame;
    const floatingTexts:FloatingText[]=(event?.effects??[]).flatMap((cue,i)=>{const u=units.find(c=>c.id===cue.unitId);return u?[{id:'replay-'+run.index+'-'+i,x:u.x,y:u.y,text:cue.label,tone:floatTone(cue)}]:[];});
    if(event?.outcome?.tone==='miss')for(const id of event.targetIds){const u=units.find(c=>c.id===id);if(u&&!event.effects.some(e=>e.unitId===id))floatingTexts.push({id:'replay-'+run.index+'-'+id,x:u.x,y:u.y,text:'Miss',tone:'miss'});}
    // Only creatures that moved glide; the rest must keep up with the camera.
    const earlier=run.frames[run.index-1]?.units;
    const movingUnits=Object.fromEntries(units.filter(u=>{const o=earlier?.find(c=>c.id===u.id);return !!o&&(o.x!==u.x||o.y!==u.y);}).map(u=>[u.id,WALK_MS]));
    return {floatingTexts,movingUnits,latest:event?{id:event.id,at:run.at}:null,events:event?[event]:[]};
  },[run,frame]);
  /** Fresh on every render, so the camera and zoom keep working during a replay. */
  const replayContext:TacticalBoardViewContext|undefined=view&&frame?{...context,combatants:frame.units,storedCombatants:frame.units,
    combatantSnapshot:{...context.combatantSnapshot,state:frame.units,pending:undefined},activeCombatant:frame.units.find(u=>u.id===frame.event?.actorId)??context.activeCombatant,
    selectedTargetId:null,floatingTexts:view.floatingTexts,movingUnits:view.movingUnits,vfxEvents:[],enemyBarks:[]}:undefined;
  return {start,stop,go,atEnd,playing:!!run,position:run?{index:run.index,count:run.frames.length-1}:undefined,event:frame?.event,context:replayContext,feedback:view?{...feedback,events:view.events,latest:view.latest}:undefined};
}
export type TurnReplay=ReturnType<typeof useTurnReplay>;
