import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {executeReviewedAuraLifecycle} from '../lib/rules/integration/reviewedAuraTransactions';
import {auraGrowsNow,reviewedAuraRadius} from '../lib/rules/integration/reviewedAuraMembership';

/** Sustain buttons for the active PC's native paid auras. The aura
 * lifecycle transaction pays the action, applies the reviewed growth once per
 * round on later turns, and re-settles membership. */
export function NativeAuraSustainBar({context}:{context:TacticalBoardViewContext}){
 const {round,activeCombatant,reviewedAuras,setReviewedAuras,combatantSnapshot,setCombatantSnapshot,boardStrikeGeometry,pilotSequence,pilotBusyRef,pushLog,checkpointBlocked,pendingReaction,pendingHeroReroll,resolverPending,battleOutcome}=context;
 const owned=activeCombatant?reviewedAuras.applications.filter(e=>e.application.originId===activeCombatant.id&&(e.application.definition.growth||reviewedAuras.groups.some(g=>g.id===e.application.groupId&&g.duration.kind==='sustained'))):[];
 if(!activeCombatant||!owned.length)return null;
 const blocked=checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||battleOutcome!=='active';
 const sustain=(groupId:string,name:string)=>{
  if(blocked||pilotBusyRef.current)return;
  const g=boardStrikeGeometry();
  if(!g.strike){pushLog({actorName:activeCombatant.name,side:'pc',action:'Sustain '+name,detail:'Sustain needs the encounter clock.'});return;}
  const result=executeReviewedAuraLifecycle({snapshot:combatantSnapshot,authority:reviewedAuras},combatantSnapshot.revision,'board:aura-sustain:'+(pilotSequence.current+1),activeCombatant.id,groupId,'sustain',g,{next:Math.random});
  if(result.status==='rejected'){pushLog({actorName:activeCombatant.name,side:'pc',action:'Sustain '+name,detail:result.reason});return;}
  ++pilotSequence.current;setCombatantSnapshot(result.value.snapshot);setReviewedAuras(result.value.authority);
  const app=result.value.authority.applications.find(e=>e.application.groupId===groupId)?.application;
  pushLog({actorName:activeCombatant.name,side:'pc',action:'Sustain '+name,detail:'Aura radius '+(app?reviewedAuraRadius(app):'?')+' ft.'});
 };
 return <div className="px-3 pb-2 flex flex-wrap gap-2">{owned.map(({application:a})=>{
  const name=a.definition.occurrence.source.name.replace(/^(?:Spell Effect|Aura): /,'');
  return <button key={a.groupId} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={blocked||activeCombatant.actionsRemaining<1||!auraGrowsNow(a,round)&&!reviewedAuras.groups.some(g=>g.id===a.groupId&&g.duration.kind==='sustained'&&g.duration.remaining===1)} onClick={()=>sustain(a.groupId,name)}>Sustain {name}{auraGrowsNow(a,round)?' (+'+a.definition.growth!.expandFt+' ft)':''}</button>;
 })}</div>;
}
