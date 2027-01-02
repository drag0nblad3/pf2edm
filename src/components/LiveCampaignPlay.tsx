import {useCallback,useEffect,useMemo,useRef} from 'react';
import type {CampaignState,CharacterSheet} from '../types/pf2e';
import {campaignGame} from '../lib/liveDm/campaignGame';
import {checkCampaign,earnedLevel,type CampaignRun} from '../lib/liveDm/campaign';
import {liveCampaigns} from '../lib/liveDm/register';
import {flagLevels,payRewards,syncDowntimeWindow} from '../lib/liveDm/rewards';
import {campaignLevelReady} from '../lib/campaigns/milestoneAdvancement';
import {LiveDmTable} from './LiveDmTable';
import {PlayBar} from './PlayBar';

/** Joins a live campaign to its save: wounds, gear, gold and levels are the same ones Home and the Roster show. */
export function LiveCampaignPlay({campaign,party,onUpdate,onLevelUp,onExit}:{campaign:CampaignState;party:CharacterSheet[];onUpdate:(change:(c:CampaignState)=>CampaignState)=>void;onLevelUp:()=>void;onExit:()=>void}) {
  const story=liveCampaigns().get(campaign.campaignDefinitionId??'');
  const campaignRef=useRef(campaign);
  campaignRef.current=campaign;
  const errors=useMemo(()=>story?checkCampaign(story).errors:['This story is not in this version of the game.'],[story]);
  const game=useMemo(()=>story&&!errors.length?campaignGame(story,campaign.id,()=>campaignRef.current):null,[story,errors,campaign.id]);
  const saveParty=useCallback((sheets:readonly CharacterSheet[])=>onUpdate(c=>({...c,roster:c.roster.map(p=>sheets.find(s=>s.id===p.id&&s.level===p.level)??p)})),[onUpdate]);
  const settle=useCallback((run:CampaignRun)=>{
    if(!story)return;
    const level=earnedLevel(story,run),apply=(c:CampaignState)=>syncDowntimeWindow(flagLevels(payRewards(c,run.earned),level),run.downtime);
    if(apply(campaign)!==campaign)onUpdate(apply);
  },[story,campaign,onUpdate]);
  useEffect(()=>{window.scrollTo(0,0);},[]);
  if(!game)return <><PlayBar onBack={onExit} backLabel="Home" title={campaign.campaignTitle}/><div className="max-w-xl mx-auto px-4 py-8 space-y-2 text-sm text-[#F09A97]"><p>This campaign cannot be played yet.</p>{errors.slice(0,5).map(e=><p key={e}>{e}</p>)}</div></>;
  const ready=party.filter(p=>campaignLevelReady(campaign,p)).length;
  return <LiveDmTable key={campaign.id} game={game} party={party} onExit={onExit} exitLabel="Home" onParty={saveParty} onState={settle}
    downtimeProjects={number=>[...(campaign.downtimeLog??[])].reverse().filter(entry=>entry.afterSessionNumber===number).map(entry=>entry.summary)}
    purse={`${campaign.treasuryGp??0} gp · ${(campaign.vaultItems??[]).filter(v=>!v.sold&&!v.claimedByPcId).length} in the vault`}
    notice={ready>0?<button type="button" onClick={onLevelUp} className="w-full min-h-[44px] rounded-lg border border-[#D4A24C]/60 text-sm font-semibold text-[#E5B85C] cursor-pointer">{ready} {ready===1?'hero':'heroes'} can level up: Home, Downtime &amp; Vault</button>:null}/>;
}
