import type {RestClock} from '../lib/restTracking';
import {useMemo,useState} from 'react';
import {Dices,TriangleAlert} from 'lucide-react';
import type {CharacterSheet} from '../types/pf2e';
import {attemptHazard,hazardStat,springHazard,type Activity,type ActivityResult,type HazardScene} from '../lib/liveDm/activities';
import {canParticipate} from '../lib/campaigns/challengeChecks';
import {skillLabel} from '../lib/liveDm/referee';
import {formatMod} from '../lib/pf2eRules';
import type {DieRoller} from '../lib/rules/resolution/checks';
import {InfluenceSubsystem} from './InfluenceSubsystem';
import {ChaseSubsystem} from './ChaseSubsystem';
import {InfiltrationSubsystem} from './InfiltrationSubsystem';

/** Plays one of the game's challenge scenes inside a live one and reports how it went. */
export function LiveDmActivity({activity,party,storageKey,die,clock,onDone}:{clock:RestClock;activity:Activity;party:CharacterSheet[];storageKey:string;die:()=>DieRoller;onDone:(r:ActivityResult)=>void}) {
  const {scene}=activity;
  if(scene.type==='influence')return <InfluenceSubsystem scene={scene} party={party} storageKey={storageKey+':influence'} resolveNpcPortrait={id=>scene.npcs.find(n=>n.id===id)?.portraitUrl??null}
    onComplete={r=>onDone({won:r.flagsEarned.length>0,flags:r.flagsEarned,summary:r.summary,heroPoints:r.heroPointsByPc})}/>;
  if(scene.type==='chase')return <ChaseSubsystem scene={scene} party={party} storageKey={storageKey+':chase'} onComplete={r=>onDone({won:r.won,flags:[r.flagEarned],summary:r.summary,heroPoints:r.heroPointsByPc})}/>;
  if(scene.type==='infiltration')return <InfiltrationSubsystem scene={scene} party={party} storageKey={storageKey+':infil'}
    onComplete={r=>onDone({won:r.clean,flags:r.flagsEarned,summary:r.clean?scene.cleanSummary:scene.blownCoverSummary,heroPoints:r.heroPointsByPc,loot:r.lootEarned})}/>;
  return <Hazard clock={clock} scene={scene} party={party} die={die} onDone={onDone}/>;
}
function Hazard({scene,party,die,clock,onDone}:{clock:RestClock;scene:HazardScene;party:CharacterSheet[];die:()=>DieRoller;onDone:(r:ActivityResult)=>void}) {
  const [optionId,setOptionId]=useState(scene.options[0].id),[picked,setPicked]=useState<string|null>(null),[lines,setLines]=useState<string[]>([]),[result,setResult]=useState<ActivityResult|null>(null);
  const option=scene.options.find(o=>o.id===optionId)!,best=useMemo(()=>{const odds=(p:CharacterSheet)=>{const s=hazardStat(p,option);return s.modifier-s.dc;};return party.filter(canParticipate).sort((a,b)=>odds(b)-odds(a))[0] as CharacterSheet|undefined;},[party,option]);
  const hero=party.find(p=>p.id===picked&&canParticipate(p))??best;
  const choice=(on:boolean)=>`min-h-[44px] rounded-lg border px-3 py-1.5 text-sm text-left flex items-center justify-between gap-2 cursor-pointer disabled:opacity-40 ${on?'border-[#D4A24C] bg-[#D4A24C]/15':'border-white/15 bg-[#11141B]'}`;
  return <section className="max-w-3xl mx-auto rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-3">
    <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#F3F4F6]"><TriangleAlert className="w-5 h-5 text-[#E5B85C]"/>{scene.title}</h2>
    <p className="text-[15px] leading-relaxed text-[#D1D5DB]">{scene.narration}</p>
    {lines.map((l,i)=><p key={i} className="rounded-lg bg-white/5 px-3 py-2 text-sm">{l}</p>)}
    {result?<><p className={`rounded-lg px-3 py-2 text-sm ${result.won?'bg-[#62C38E]/12 text-[#8FD9AE]':'bg-[#E26A66]/12 text-[#F09A97]'}`}>{result.summary}</p>
      <button type="button" onClick={()=>onDone(result)} className="w-full min-h-[48px] rounded-lg bg-[#D4A24C] text-[#11141B] font-semibold cursor-pointer">Return to the scene</button></>
    :<><div className="grid gap-1.5">{scene.options.map(o=><button key={o.id} type="button" aria-pressed={o.id===optionId} onClick={()=>setOptionId(o.id)} className={choice(o.id===optionId)}><span>{o.label}</span><span className="shrink-0 text-[#9CA3AF]">{skillLabel(o.skill)} DC {o.dc}</span></button>)}</div>
      <div className="grid grid-cols-2 gap-1.5">{party.map(p=>{const stat=hazardStat(p,option);return <button key={p.id} type="button" disabled={!canParticipate(p)} aria-pressed={p.id===hero?.id} onClick={()=>setPicked(p.id)} className={choice(p.id===hero?.id)}><span className="min-w-0"><span className="block truncate">{p.name}</span>{stat.lore&&<span className="block text-xs text-[#E5B85C]">{stat.label}, DC {stat.dc}</span>}</span><b>{formatMod(stat.modifier)}</b></button>;})}</div>
      <button type="button" disabled={!hero} onClick={()=>{const r=hero&&attemptHazard(scene,party,option.id,hero.id,die(),clock);if(!r)return;if(r.result)setResult(r.result);else setLines(x=>[...x,r.line+' It is still dangerous.']);}} className="w-full min-h-[48px] rounded-lg bg-[#D4A24C] text-[#11141B] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"><Dices className="w-5 h-5"/>{hero?hero.name+' tries it':'Nobody can act'}</button>
      <button type="button" onClick={()=>setResult(springHazard(scene,party,hero?.id??party[0].id,die(),clock))} className="w-full min-h-[44px] rounded-lg border border-[#E26A66]/50 text-sm text-[#F09A97] cursor-pointer">Brave it: {scene.trap.save[0].toUpperCase()+scene.trap.save.slice(1)} save, DC {scene.trap.dc}</button></>}
  </section>;
}
