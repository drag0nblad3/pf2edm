import {useState} from 'react';
import {Hammer} from 'lucide-react';
import type {CampaignState,CampaignVaultItem} from '../types/pf2e';
import {formatGpAmount} from '../lib/campaignEngine';
import type {RuneTransferResult} from '../lib/runeTransfer';
import {carriesPropertyRune,etchingOptions,type AnyRuneTransferRequest} from '../lib/vaultCarriers';

/** Etch a found property or reinforcing rune straight from its vault card. */
export function VaultRuneEtching({campaign,item,onTransferRune,onNotice}:{campaign:CampaignState;item:CampaignVaultItem;onTransferRune:(req:AnyRuneTransferRequest)=>RuneTransferResult;onNotice:(text:string)=>void}){
 const [chosen,setChosen]=useState('');
 if(!carriesPropertyRune(item))return null;
 const options=etchingOptions(campaign,item),option=options.find(o=>o.key===chosen)??options[0];
 if(!option)return <span className="text-[11px] text-[#9CA3AF]">No hero has gear with a free slot for this rune.</span>;
 return <>
  <select aria-label={'Where to etch '+item.name} value={option.key} onChange={e=>setChosen(e.target.value)} className="max-w-full min-w-0 px-2 py-1 min-h-[28px] rounded bg-[#1A1F2B] border border-white/10 text-[11px] text-[#D1D5DB]">
   {options.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}
  </select>
  <button type="button" onClick={()=>{const result=onTransferRune(option.transfer);onNotice(result.ok?result.summary??'Rune etched.':result.error??'The rune could not be etched.');}}
   className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C] text-[11px] font-semibold cursor-pointer">
   <Hammer className="w-3 h-3"/><span>Etch{option.costGp?' ('+formatGpAmount(option.costGp)+')':''}</span>
  </button>
 </>;
}
