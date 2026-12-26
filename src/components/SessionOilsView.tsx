import {useState} from 'react';
import type {SessionRunnerViewContext} from './SessionRunner';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';
import {sessionInventory} from '../lib/campaigns/sessionInventory';
import {exactConsumableUse} from '../lib/campaigns/sessionConsumables';
import {applySessionOil,sessionOilPlans} from '../lib/campaigns/sessionOils';

/** Oils for locks, carried items and shields, used between battles. */
export function SessionOilsView({context:c}:{context:SessionRunnerViewContext}){
 const [open,setOpen]=useState(false);
 const node=c.currentNode;
 if(!['exploration','hub','conversation','combat'].includes(node.type)||node.type==='combat'&&!c.showRecoveryBar)return null;
 const locks=node.type==='exploration'?node.hotspots.filter(h=>!c.hotspotResults[h.id]):[];
 const plans=c.liveParty.map(user=>({user,plans:sessionOilPlans(user,sessionInventory(user,c.purchasedConsumablesByPc[user.id]??[],c.lootFound,c.consumablesUsedByPc[user.id]??[]).map(r=>r.item),
  {party:c.liveParty,nowSeconds:campaignElapsedSeconds(c.campaign,{sessionId:c.session.id,clock:c.restClock}),locks,shieldHp:c.partyShieldHp})})).filter(p=>p.plans.length);
 if(!plans.length)return null;
 return <section className="rounded-lg border border-white/10 bg-[#11141B] px-3 pb-1 space-y-2">
  <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)} className="w-full min-h-[40px] flex items-center justify-between text-sm font-semibold text-[#E5B85C] cursor-pointer">Oils<span aria-hidden>{open?'−':'+'}</span></button>
  {open&&<div className="space-y-2 pb-2 text-xs">{plans.map(({user,plans})=><div key={user.id} className="flex flex-wrap items-center gap-2">
   <span className="font-medium">{user.name}</span>
   {plans.map(plan=><button key={plan.key} type="button" className="rounded border border-white/20 px-2 py-1 min-h-[34px]" onClick={()=>{
    c.setConsumablesUsedByPc(prev=>({...prev,[user.id]:[...(prev[user.id]??[]),exactConsumableUse(plan.item)]}));
    c.setPartyConditions(prev=>applySessionOil(prev,plan));
    if(plan.shield){const {ownerId,hp}=plan.shield;c.setPartyShieldHp(prev=>({...prev,[ownerId]:hp}));}
    c.advanceClockWithFatigue(plan.minutes,user.name+': '+plan.item.name);
   }}>{plan.item.name}: {plan.label}</button>)}
  </div>)}</div>}
 </section>;
}
