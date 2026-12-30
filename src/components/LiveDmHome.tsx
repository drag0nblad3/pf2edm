import {useMemo,useState} from 'react';
import type {CharacterSheet} from '../types/pf2e';
import {TAVERN_GAME} from '../lib/liveDm/liveGame';
import {campaignGame} from '../lib/liveDm/campaignGame';
import {checkCampaign,loadLiveCampaigns} from '../lib/liveDm/campaign';
import {LiveDmTable} from './LiveDmTable';
import {PlayBar} from './PlayBar';

/** Choose the tavern trial or a full live campaign. Each keeps its own save. */
export function LiveDmHome({party,onExit}:{party:CharacterSheet[];onExit:()=>void}) {
  const [open,setOpen]=useState<string|null>(null);
  const campaigns=useMemo(()=>loadLiveCampaigns().map(c=>({c,errors:checkCampaign(c).errors})),[]);
  const chosen=campaigns.find(x=>x.c.id===open&&!x.errors.length);
  const game=useMemo(()=>chosen?campaignGame(chosen.c):null,[chosen]);
  const back=()=>setOpen(null);
  if(open==='tavern')return <LiveDmTable game={TAVERN_GAME} party={party} onExit={back} exitLabel="Stories"/>;
  if(game&&chosen)return <LiveDmTable key={chosen.c.id} game={game} party={party} onExit={back} exitLabel="Stories"/>;
  const row='w-full min-h-[64px] rounded-xl border border-white/10 bg-[#1A1F2B] px-4 py-3 text-left cursor-pointer disabled:cursor-default';
  return <><PlayBar onBack={onExit} backLabel="Home" title="Live DM" subtitle="Choose a story"/>
    <div className="max-w-3xl mx-auto px-3 py-4 space-y-3">
      {campaigns.map(({c,errors})=><button key={c.id} type="button" disabled={!!errors.length} onClick={()=>setOpen(c.id)} className={row}>
        <span className="block text-base font-semibold text-[#F3F4F6]">{c.title}</span>
        <span className="block text-sm text-[#9CA3AF]">Campaign, levels {c.levelRange.min} to {c.levelRange.max}, {Object.keys(c.scenes).length} scenes</span>
        {errors.length>0&&<span className="block text-sm text-[#F09A97]">Not playable yet: {errors[0]}{errors.length>1?` (and ${errors.length-1} more)`:''}</span>}
      </button>)}
      <button type="button" onClick={()=>setOpen('tavern')} className={row}><span className="block text-base font-semibold text-[#F3F4F6]">The Tilted Keg</span><span className="block text-sm text-[#9CA3AF]">A single evening in one tavern</span></button>
    </div>
  </>;
}
