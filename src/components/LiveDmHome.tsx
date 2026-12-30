import {useState} from 'react';
import type {CampaignState,CharacterSheet} from '../types/pf2e';
import {TAVERN_GAME} from '../lib/liveDm/liveGame';
import {isLiveCampaign,liveCampaigns} from '../lib/liveDm/register';
import {LiveCampaignPlay} from './LiveCampaignPlay';
import {LiveDmTable} from './LiveDmTable';
import {PlayBar} from './PlayBar';

/** The current live campaign, or a choice of what to play. `direct` skips the choice. */
export function LiveDmHome({campaign,party,direct,onUpdate,onLevelUp,onExit}:{campaign:CampaignState;party:CharacterSheet[];direct:boolean;onUpdate:(change:(c:CampaignState)=>CampaignState)=>void;onLevelUp:()=>void;onExit:()=>void}) {
  const live=isLiveCampaign(campaign.campaignDefinitionId),[open,setOpen]=useState<'tavern'|'campaign'|null>(direct&&live?'campaign':null);
  if(open==='tavern')return <LiveDmTable game={TAVERN_GAME} party={party} onExit={()=>setOpen(null)} exitLabel="Stories"/>;
  if(open==='campaign'&&live)return <LiveCampaignPlay campaign={campaign} party={party} onUpdate={onUpdate} onLevelUp={onLevelUp} onExit={onExit}/>;
  const row='w-full min-h-[64px] rounded-xl border border-white/10 bg-[#1A1F2B] px-4 py-3 text-left cursor-pointer';
  return <><PlayBar onBack={onExit} backLabel="Home" title="Live DM" subtitle="Choose a story"/>
    <div className="max-w-3xl mx-auto px-3 py-4 space-y-3">
      {live&&<button type="button" onClick={()=>setOpen('campaign')} className={row}><span className="block text-base font-semibold text-[#F3F4F6]">{campaign.campaignTitle}</span><span className="block text-sm text-[#9CA3AF]">Continue your campaign</span></button>}
      <button type="button" onClick={()=>setOpen('tavern')} className={row}><span className="block text-base font-semibold text-[#F3F4F6]">The Tilted Keg</span><span className="block text-sm text-[#9CA3AF]">A single evening in one tavern</span></button>
      {!live&&liveCampaigns().size>0&&<button type="button" onClick={onExit} className={row}><span className="block text-base font-semibold text-[#F3F4F6]">Full campaigns</span><span className="block text-sm text-[#9CA3AF]">Start or choose one on Home, like any other campaign: {[...liveCampaigns().values()].map(c=>c.title).join(', ')}</span></button>}
    </div>
  </>;
}
