import {quickstrikeWeapons} from '../lib/rules/effects/compiledCoatings';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {planCombatActionDebit} from '../lib/rules/integration/combatActionDebit';
import {liveQuickenedActions} from '../lib/rules/combat/conditionState';

export function CombatBoardActionPips({context}:{context:TacticalBoardViewContext}){
 const actor=context.activeCombatant;if(!actor)return null;
 const state=context.combatantSnapshot.pending?.workingState??context.combatants;
 const live=state.find(c=>c.id===actor.id)??actor;
 const owner=state.find(c=>c.id===(live.companionKind==='eidolon'?live.masterCombatantId:live.id))??live;
 const draft=context.mapFocus==='movement'?context.movementDraft:context.mapFocus==='spell'?context.spellDraft:context.mapFocus==='ability'?context.abilityDraft:context.mapFocus==='reposition'?context.forcedDraft:undefined;
 const payment=draft?planCombatActionDebit(state,live.id,draft.actionCost,0,context.mapFocus==='movement'?context.moveMode:'ordinary'):null;
 const count=Math.max(0,owner.actionsRemaining),base=live.masterCombatantId&&live.companionKind!=='eidolon'?2:3;
 const slots=Math.min(6,Math.max(count,base)),reserved=payment?.regularCost??0;
 const title=count+' regular actions available'+(reserved?' · '+reserved+' previewed':'')+(live.quickenedAction?' · Quickened: '+(liveQuickenedActions(live.conditions)?.join('/')??'any action')+(quickstrikeWeapons(live).length?' (Strike with quickstrike weapon)':''):'')+(live.tandemBonusAction?' · Tandem action available':'')+(live.reactionAvailable?' · Reaction available':' · Reaction spent');
 return <span title={title} aria-label={title} className="inline-flex items-center gap-[3px] shrink-0 text-[11px] leading-none">
   {Array.from({length:slots},(_,i)=><span key={i} className={i>=count?'text-white/25':i>=count-reserved?'text-[#F5C563]':'text-[#86EFAC]'}>{i>=count?'◇':'◆'}</span>)}
   {live.quickenedAction&&<span className={payment?.useQuickened?'text-[#F5C563]':'text-[#93C5FD]'}>+◆</span>}
   {live.tandemBonusAction&&<span className={payment?.useTandem?'text-[#F5C563]':'text-[#93C5FD]'}>T</span>}
   <span className={live.reactionAvailable?'text-[#93C5FD]':'text-white/25'}>↺</span>
 </span>;
}
