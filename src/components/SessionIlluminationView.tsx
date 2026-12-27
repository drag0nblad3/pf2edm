import {useState} from 'react';
import type {SessionRunnerViewContext} from './SessionRunner';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';
import {sessionInventory} from '../lib/campaigns/sessionInventory';
import {exactConsumableUse} from '../lib/campaigns/sessionConsumables';
import {sessionTorchPlan,sessionConsumableLightPlans,sessionLightPlan,applyIlluminationGrant} from '../lib/campaigns/sessionIllumination';
import {activeIllumination,illuminationGrant,illuminationLabel} from '../lib/rules/integration/illumination';

export function SessionIlluminationView({context:c}:{context:SessionRunnerViewContext}){
 const [open,setOpen]=useState(false);
 if(!['exploration','hub','conversation','combat'].includes(c.currentNode.type)||c.currentNode.type==='combat'&&!c.showRecoveryBar)return null;
 const now=campaignElapsedSeconds(c.campaign,{sessionId:c.session.id,clock:c.restClock});
 const party=c.liveParty.map(pc=>({...pc,spellcasters:c.partyCasters[pc.id]??pc.spellcasters,daily:c.partyDaily[pc.id]??pc.daily,focusPointsCurrent:c.partyFocus[pc.id]??pc.focusPointsCurrent}));
 const stock=(pc:typeof party[number])=>sessionInventory(pc,c.purchasedConsumablesByPc[pc.id]??[],c.lootFound,c.consumablesUsedByPc[pc.id]??[]).map(r=>r.item);
 const torch=(pc:typeof party[number])=>sessionTorchPlan(pc,party,stock(pc),now);
 const lightsFor=(pc:typeof party[number])=>sessionConsumableLightPlans(pc,party,stock(pc),now);
 const add=(pcId:string,grant:NonNullable<ReturnType<typeof sessionLightPlan>>['grant'],minutes:number,label:string)=>{
  c.setPartyConditions(prev=>({...prev,[pcId]:applyIlluminationGrant(prev[pcId]??[],grant)}));
  c.advanceClockWithFatigue(minutes,label);
 };
 return <section className="rounded-lg border border-white/10 bg-[#11141B] px-3 pb-1 space-y-2">
  <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)} className="w-full min-h-[40px] flex items-center justify-between text-sm font-semibold text-[#E5B85C] cursor-pointer">Light sources<span aria-hidden>{open?'−':'+'}</span></button>
  {open&&<div className="space-y-2 pb-2 text-xs">
   <p className="text-[#B4BAC6]">Prepare a carried light source or attach a Light cantrip before entering battle.</p>
   {party.map(pc=>{
    const plan=torch(pc),lights=activeIllumination(pc.persistentConditions??[],now);
    return <div key={pc.id} className="flex flex-wrap items-center gap-2">
     <span className="font-medium">{pc.name}</span>
     {lights.map(l=><span key={l.applicationId} className="text-[#E5B85C]">{illuminationLabel(illuminationGrant(l))} {l.expiresAtSeconds!==undefined&&now!==undefined?Math.ceil((l.expiresAtSeconds-now)/60)+'m':'until daily prep'} <button type="button" onClick={()=>c.setPartyConditions(prev=>({...prev,[pc.id]:(prev[pc.id]??[]).filter(k=>k.applicationId!==l.applicationId)}))}>End</button></span>)}
     {plan&&<button type="button" className="rounded border border-white/20 px-2 py-1" onClick={()=>{const p=torch(pc);if(!p)return;c.setConsumablesUsedByPc(prev=>({...prev,[pc.id]:[...(prev[pc.id]??[]),exactConsumableUse(p.item)]}));add(pc.id,p.grant,p.minutes,pc.name+' lights a torch.');}}>Light torch ({plan.item.quantity-plan.item.usedThisSession} left)</button>}
     {lightsFor(pc).map(plan=><button key={plan.item.id} type="button" className="rounded border border-white/20 px-2 py-1" onClick={()=>{const p=lightsFor(pc).find(x=>x.item.id===plan.item.id);if(!p)return;c.setConsumablesUsedByPc(prev=>({...prev,[pc.id]:[...(prev[pc.id]??[]),exactConsumableUse(p.item)]}));add(pc.id,p.grant,p.minutes,pc.name+' activates '+p.item.name+'.');}}>Activate {plan.item.name} ({plan.item.quantity-plan.item.usedThisSession} left)</button>)}
     {party.flatMap(caster=>{const p=sessionLightPlan(caster,pc,party,now);return p?[<button key={caster.id} type="button" className="rounded border border-white/20 px-2 py-1" onClick={()=>add(pc.id,p.grant,p.minutes,caster.name+' casts Light on '+pc.name+'.')}>{caster.name}: Light</button>]:[];})}
    </div>;
   })}
  </div>}
 </section>;
}
