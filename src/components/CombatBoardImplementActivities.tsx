import React from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {wandDamageTypes} from '../lib/rules/integration/implementAdept';
import {lastRoundUse} from '../lib/rules/integration/abilityResources';
import {implementHeld,wandBoostAvailable} from '../lib/rules/integration/thaumaturge';
import {implementForActivity} from '../lib/rules/integration/implementActivitySwap';
import {flingMagicRequest,DRINK_CHALICE,drinkChaliceRequest,chaliceCanDrain} from '../lib/rules/integration/thaumaturgeActions';
import {MIRRORS_REFLECTION,mirrorSettleSpace,mirrorSpace} from '../lib/rules/effects/mirrorSelf';
import {l4ClassFeatRequest} from '../lib/rules/integration/l4ClassFeatActions';
import {cannotAct,creatureDistanceFt} from '../lib/combatEngine';
import {combatActionRestrictions} from '../lib/rules/integration/combatConditionProjection';
export function CombatBoardImplementActivities({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant,selectedTarget,setCombatants,round,canPay,resolverPending,pilotSequence,dispatchBoardTransaction,boardStrikeGeometry,startAreaAim}=context;
 if(!activeCombatant)return null;
 const wand=implementForActivity(activeCombatant,'wand');
 return <>
{activeCombatant.thaumaturgeImplement==='lantern'&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-40" disabled={!implementHeld(activeCombatant)||cannotAct(activeCombatant)||!!resolverPending||combatActionRestrictions(activeCombatant,{id:'class:lantern-toggle',traits:['concentrate']}).length>0||['Confused','Fleeing','Controlled','Raging'].some(n=>activeCombatant.conditions.some(c=>c.name===n))} onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,lanternLit:!c.lanternLit}:c))}>{activeCombatant.lanternLit?'Extinguish':'Light'} lantern (free)</button>}
{activeCombatant.thaumaturgeImplement==='mirror'&&<div className="flex flex-wrap gap-1 text-xs"><span>Mirror{mirrorSpace(activeCombatant)?' · in two spaces':mirrorSettleSpace(activeCombatant)?' · which one was you?':''}</span>
 <button type="button" className="border rounded px-2 py-1 disabled:opacity-40" disabled={!canPay(activeCombatant,1)||!implementHeld(activeCombatant)} onClick={()=>startAreaAim({kind:'class-feat-burst',actionId:MIRRORS_REFLECTION})}>Mirror's Reflection (1◆)</button>
 {(mirrorSpace(activeCombatant)||mirrorSettleSpace(activeCombatant))&&<button type="button" className="border rounded px-2 py-1 disabled:opacity-40" disabled={!!resolverPending} onClick={()=>dispatchBoardTransaction(l4ClassFeatRequest('board:mirror-swap:'+(++pilotSequence.current),activeCombatant.id,MIRRORS_REFLECTION+':swap'),boardStrikeGeometry())}>{mirrorSpace(activeCombatant)?'Act from the other image':'I was the reflection'} (free)</button>}</div>}
{implementForActivity(activeCombatant,'chalice')&&<div className="flex flex-wrap gap-1 text-xs"><span>Chalice · {chaliceCanDrain(activeCombatant,round)?'full':'refilling'} · {selectedTarget?.side==='pc'?selectedTarget.name:'self'}</span>{(['sip','drain'] as const).map(mode=><button key={mode} type="button" className="border rounded px-2 py-1 disabled:opacity-40" disabled={!canPay(activeCombatant,1)||!implementHeld(activeCombatant)||lastRoundUse(activeCombatant,DRINK_CHALICE)===round||mode==='drain'&&!chaliceCanDrain(activeCombatant,round)||selectedTarget?.side==='pc'&&creatureDistanceFt(activeCombatant,selectedTarget)>5} onClick={()=>dispatchBoardTransaction(drinkChaliceRequest('board:chalice:'+(++pilotSequence.current),activeCombatant.id,selectedTarget?.side==='pc'?selectedTarget.id:activeCombatant.id,mode),boardStrikeGeometry())}>{mode==='sip'?'Sip':'Drain'} (1◆)</button>)}</div>}
{implementForActivity(activeCombatant,'wand')&&<div className="flex flex-wrap gap-1 text-xs"><span>Wand · {implementForActivity(activeCombatant,'wand')?.thaumaturgeWandType??'attunement required'}</span>{wand&&wandDamageTypes(wand).flatMap(element=>[false,true].map(boost=><button key={element+String(boost)} type="button" className="border rounded px-2 py-1 disabled:opacity-40" disabled={!selectedTarget||selectedTarget.side!=='enemy'||!canPay(activeCombatant,2)||!implementHeld(activeCombatant)||!implementForActivity(activeCombatant,'wand')?.thaumaturgeWandType||boost&&!wandBoostAvailable(implementForActivity(activeCombatant,'wand')!,round)} onClick={()=>selectedTarget&&dispatchBoardTransaction(flingMagicRequest('board:wand:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,boost,element),boardStrikeGeometry())}>{boost?'Boosted':'Fling Magic'}{wandDamageTypes(wand).length>1?' · '+element:''} (2◆)</button>))}</div>}
 </>;
}
