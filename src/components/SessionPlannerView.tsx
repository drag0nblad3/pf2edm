import {useMemo,useState} from 'react';
import type {SessionRunnerViewContext} from './SessionRunner';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';
import {plannerGear,plannerReady,producePlannedGear,ownsPrescientConsumable} from '../lib/campaigns/prescientPlanner';
import {formatGpAmount} from '../lib/campaigns/earnIncome';

/** Prescient Planner: shown away from shops, to a hero who still has it this expedition. */
export function SessionPlannerView({context:c}:{context:SessionRunnerViewContext}){
 const [choice,setChoice]=useState(''),[notice,setNotice]=useState('');
 const now=campaignElapsedSeconds(c.campaign,{sessionId:c.session.id,clock:c.restClock});
 const planner=c.canAccessOutfitter||!c.onUpdateCharacter?undefined:c.party.find(pc=>plannerReady({...pc,currentHp:c.partyHp[pc.id]??pc.currentHp},c.partyDaily[pc.id]??pc.daily,c.session.id,now));
 const gear=useMemo(()=>planner?plannerGear(planner):[],[planner]);
 if(!planner)return notice?<p className="rounded-lg border border-white/10 bg-[#11141B] px-3 py-2 text-xs text-[#62C38E]">{notice}</p>:null;
 const produce=()=>{
  const made=producePlannedGear(planner,c.partyDaily[planner.id]??planner.daily,c.goldPurseGp,choice,c.session.id,now);
  if(!made.ok){setNotice(made.reason);return;}
  c.onUpdateCharacter!(made.sheet);
  c.setPartyDaily(prev=>({...prev,[planner.id]:made.daily}));
  c.setGoldPurseGp(made.purseGp);
  c.advanceClockWithFatigue(1,planner.name+' takes '+made.name+' out of the backpack.');
  setChoice('');setNotice(planner.name+' had '+made.name+' packed all along.');
 };
 return <section className="rounded-lg border border-white/10 bg-[#11141B] p-3 space-y-2 text-xs">
  <h3 className="text-sm font-semibold text-[#E5B85C]">{planner.name}: Prescient Planner</h3>
  <p className="text-[#B4BAC6]">Once before the next shop, take 1 minute to produce {ownsPrescientConsumable(planner)?'ordinary gear or a common consumable':'ordinary gear'} you planned for. The purse pays its Price.</p>
  <div className="flex flex-wrap gap-2">
   <select value={choice} onChange={e=>{setChoice(e.target.value);setNotice('');}} className="flex-1 min-w-0 bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-[#F3F4F6]"><option value="">Choose an item</option>{gear.map(o=><option key={o.id} value={o.id}>{o.name} · {formatGpAmount(o.priceGp)}</option>)}</select>
   <button type="button" disabled={!choice} onClick={produce} className="rounded bg-[#D4A24C] px-3 py-2 font-semibold text-[#11141B] disabled:opacity-40">Produce it (1 minute)</button>
  </div>
  {notice&&<p className="text-[#E5B85C]">{notice}</p>}
 </section>;
}
