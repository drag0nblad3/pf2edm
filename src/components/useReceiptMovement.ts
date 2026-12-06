import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {Combatant} from '../types/pf2e';
import type {RuleSnapshot} from '../lib/rules/core/transactions';
import {movementMotions,unseenMovementChanges,type RouteMotion} from '../lib/rules/integration/movementPresentation';

/** Local, non-authoritative animation state. Restoring a saved encounter does
 * not replay its history. Resume only animates newly traversed squares. */
export function useReceiptMovement(snapshot:RuleSnapshot<Combatant[]>){
 const cursor=useRef({count:snapshot.receipts.length,revision:snapshot.revision,pendingId:snapshot.pending?.request.id,seen:new Set(snapshot.pending?.changes.map(c=>c.id)??[])});
 const [motions,setMotions]=useState<Record<string,RouteMotion>>({});
 const timers=useRef(new Map<string,ReturnType<typeof setTimeout>>());
 useEffect(()=>()=>{for(const t of timers.current.values())clearTimeout(t);timers.current.clear();},[]);
 useLayoutEffect(()=>{
   const c=cursor.current;
   if(snapshot.revision<c.revision||snapshot.receipts.length<c.count){
     cursor.current={count:snapshot.receipts.length,revision:snapshot.revision,pendingId:snapshot.pending?.request.id,seen:new Set(snapshot.pending?.changes.map(c=>c.id)??[])};
     for(const t of timers.current.values())clearTimeout(t);timers.current.clear();setMotions({});return;
   }
   const next:Record<string,RouteMotion>={};
   for(const receipt of snapshot.receipts.slice(c.count)){
     const seen=c.pendingId===receipt.request.id?c.seen:new Set<string>();
     Object.assign(next,movementMotions(unseenMovementChanges(receipt.changes,seen),receipt.events));
   }
   c.count=snapshot.receipts.length;c.revision=snapshot.revision;
   if(snapshot.pending){
     if(c.pendingId!==snapshot.pending.request.id){c.pendingId=snapshot.pending.request.id;c.seen=new Set();}
     Object.assign(next,movementMotions(unseenMovementChanges(snapshot.pending.changes,c.seen),snapshot.pending.events));
   }else {c.pendingId=undefined;c.seen=new Set();}
   const state=snapshot.pending?.workingState??snapshot.state;
   for(const [id,motion] of Object.entries(next)){
     const actor=state.find(a=>a.id===id),last=motion.points.at(-1);
     if(!actor||actor.x!==last?.x||actor.y!==last.y){delete next[id];continue;}
     if(actor.mountedRiderId&&state.some(a=>a.id===actor.mountedRiderId&&a.mountedOnId===id&&a.x===actor.x&&a.y===actor.y))next[actor.mountedRiderId]=motion;
   }
   if(Object.keys(next).length){
     setMotions(old=>({...old,...next}));
     for(const [id,m] of Object.entries(next)){
       const prior=timers.current.get(id);if(prior)clearTimeout(prior);
       timers.current.set(id,setTimeout(()=>{timers.current.delete(id);setMotions(old=>{if(old[id]?.id!==m.id)return old;const copy={...old};delete copy[id];return copy;});},m.durationMs+70));
     }
   }
 },[snapshot]);
 return motions;
}
