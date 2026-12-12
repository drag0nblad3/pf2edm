import {useState} from 'react';
import {ownedTranscendenceEpithet,RADIANT,BRAVE,CUNNING,PROUD} from '../lib/rules/imports/exemplarEpithet';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {SHIFT_IMMANENCE,NO_SCAR,MOMENT_UNENDING,CAPTIVATING_CHARM,CRASH_AGAINST_ME,type ExemplarSparkAction,ownedBodyIkons,empoweredBodyIkon,exemplarSparkIssue,exemplarSparkRequest,exemplarEpithetTargets,braveEpithetRoutes} from '../lib/rules/integration/exemplarSpark';

export function ExemplarSparkActions({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,selectedTarget,canPay,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,storedCombatants}=context;
 const [epithetSelection,setEpithetSelection]=useState<{actorId:string;targetId:string}|undefined>(undefined);
 const [destination,setDestination]=useState('');
 const [cunningMode,setCunningMode]=useState<'diversion'|'feint'>('diversion');
 if(!a)return null;
 const ikons=ownedBodyIkons(a);
 if(!ikons.length)return null;
 const current=empoweredBodyIkon(a),geometry=boardStrikeGeometry(),strike=geometry.strike;
 const epithet=ownedTranscendenceEpithet(a),mode=epithet===CUNNING&&cunningMode==='feint'?'feint':undefined;
 const epithetTargets=exemplarEpithetTargets(storedCombatants,a,strike,mode);
 const epithetTargetId=epithetSelection?.actorId===a.id&&epithetTargets.some(t=>t.id===epithetSelection.targetId)?epithetSelection.targetId:undefined;
 const routes=epithet===BRAVE&&epithetTargetId?braveEpithetRoutes(storedCombatants,a,epithetTargetId,strike):[];
 const selectedDestination=routes.some(p=>p.x+','+p.y===destination)?destination:undefined;
 const choices=[...ikons.map(f=>({id:f.publishedFeatSourceId!,name:f.name})),{id:'soul',name:'Soul'}];
 const available=(action:ExemplarSparkAction,id:string)=>!!strike&&canPay(a,action===CAPTIVATING_CHARM?2:1)&&(action===SHIFT_IMMANENCE||epithet!==BRAVE||!epithetTargetId||!!selectedDestination)&&(action!==CAPTIVATING_CHARM||!!selectedTarget)&&!exemplarSparkIssue(a,action,id,{encounterId:strike.encounter.id,round:strike.round},strike.turnOwnerId);
 const run=(action:ExemplarSparkAction,id:string)=>dispatchBoardTransaction(exemplarSparkRequest('board:exemplar-spark:'+(++pilotSequence.current),a.id,action,id,action===CAPTIVATING_CHARM?selectedTarget?.id:undefined,action!==SHIFT_IMMANENCE?epithetTargetId:undefined,action!==SHIFT_IMMANENCE&&epithet===BRAVE?selectedDestination:undefined,action!==SHIFT_IMMANENCE&&epithetTargetId?mode:undefined),boardStrikeGeometry());
 return <div className="rounded-lg border border-[#D4A24C]/40 p-2 space-y-2 text-xs">
  {epithet===CUNNING&&<label className="block">Cunning free action<select aria-label="Cunning free action" className="block w-full rounded border p-1 bg-[#11141B]" value={cunningMode} onChange={e=>{setCunningMode(e.target.value==='feint'?'feint':'diversion');setEpithetSelection(undefined);}}><option value="diversion">Create a Diversion (words)</option><option value="feint">Feint</option></select></label>}
  {epithet&&<label className="block">After transcendence — {epithet===RADIANT?'The Radiant (heal ally)':epithet===BRAVE?'The Brave (half-Speed Stride)':epithet===CUNNING?'The Cunning ('+(mode==='feint'?'Feint':'spoken diversion')+')':epithet===PROUD?'The Proud (boast to enemy)':'The Mournful (dazzle witness)'}
   <select aria-label="Root epithet recipient" className="block w-full rounded border p-1 bg-[#11141B]" value={epithetTargetId??''} onChange={e=>{setDestination('');setEpithetSelection(e.target.value?{actorId:a.id,targetId:e.target.value}:undefined);}}>
    <option value="">Skip optional epithet</option>{epithetTargets.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
   </select>
  </label>}
  {epithet===BRAVE&&epithetTargetId&&<label>Stride destination<select className="block w-full rounded border p-1 bg-[#11141B]" value={selectedDestination??''} onChange={e=>setDestination(e.target.value)}><option value="">Choose square</option>{routes.map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>{p.x+1}, {p.y+1} ({p.cost} ft)</option>)}</select></label>}
  <p className="font-semibold">Divine spark: {choices.find(i=>i.id===(current??'soul'))?.name??'Soul'}</p>
  <div className="flex flex-wrap gap-1">{choices.map(i=><button key={i.id} type="button" className="rounded border px-2 py-2 disabled:opacity-40" disabled={!available(SHIFT_IMMANENCE,i.id)} onClick={()=>run(SHIFT_IMMANENCE,i.id)}>Shift → {i.name} (1◆)</button>)}</div>
  {current==='class-features:9mYcuun58wYNL1Ci'&&<div className="flex flex-wrap gap-1">{ikons.filter(f=>f.publishedFeatSourceId!==current).map(f=><button key={f.id} type="button" className="rounded border px-2 py-2 disabled:opacity-40" disabled={!available(NO_SCAR,f.publishedFeatSourceId!)} onClick={()=>run(NO_SCAR,f.publishedFeatSourceId!)}>Heal + shift → {f.name} (1◆)</button>)}</div>}
  {current==='class-features:hfn5w8ZuI22vfimn'&&<div className="flex flex-wrap gap-1">{ikons.filter(f=>f.publishedFeatSourceId!==current).map(f=><button key={f.id} type="button" className="rounded border px-2 py-2 disabled:opacity-40" disabled={!available(MOMENT_UNENDING,f.publishedFeatSourceId!)} onClick={()=>run(MOMENT_UNENDING,f.publishedFeatSourceId!)}>Prepare precision Strike + shift → {f.name} (1◆)</button>)}</div>}
  {current==='class-features:Em5gwwyVHql9cSW2'&&<div className="flex flex-wrap gap-1">{ikons.filter(f=>f.publishedFeatSourceId!==current).map(f=><button key={f.id} type="button" className="rounded border px-2 py-2 disabled:opacity-40" disabled={!available(CAPTIVATING_CHARM,f.publishedFeatSourceId!)} onClick={()=>run(CAPTIVATING_CHARM,f.publishedFeatSourceId!)}>Captivate selected target + shift → {f.name} (2◆)</button>)}</div>}
  {current==='class-features:GyvVXuL0fDaNsa93'&&<div className="flex flex-wrap gap-1">{ikons.filter(f=>f.publishedFeatSourceId!==current).map(f=><button key={f.id} type="button" className="rounded border px-2 py-2 disabled:opacity-40" disabled={!available(CRASH_AGAINST_ME,f.publishedFeatSourceId!)} onClick={()=>run(CRASH_AGAINST_ME,f.publishedFeatSourceId!)}>Crash Against Me + shift → {f.name} (1◆)</button>)}</div>}
  <p className="text-[#9CA3AF]">Skin Hard as Horn uses the daily damage-type attunement. Crash Against Me reverberation supports native single Strikes.</p>
 </div>;
}
