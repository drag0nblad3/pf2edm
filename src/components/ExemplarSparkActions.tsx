import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {SHIFT_IMMANENCE,NO_SCAR,MOMENT_UNENDING,CAPTIVATING_CHARM,type ExemplarSparkAction,ownedBodyIkons,empoweredBodyIkon,exemplarSparkIssue,exemplarSparkRequest} from '../lib/rules/integration/exemplarSpark';

export function ExemplarSparkActions({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,selectedTarget,canPay,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence}=context;
 if(!a)return null;
 const ikons=ownedBodyIkons(a);
 if(!ikons.length)return null;
 const current=empoweredBodyIkon(a),geometry=boardStrikeGeometry(),strike=geometry.strike;
 const choices=[...ikons.map(f=>({id:f.publishedFeatSourceId!,name:f.name})),{id:'soul',name:'Soul'}];
 const available=(action:ExemplarSparkAction,id:string)=>!!strike&&canPay(a,action===CAPTIVATING_CHARM?2:1)&&(action!==CAPTIVATING_CHARM||!!selectedTarget)&&!exemplarSparkIssue(a,action,id,{encounterId:strike.encounter.id,round:strike.round},strike.turnOwnerId);
 const run=(action:ExemplarSparkAction,id:string)=>dispatchBoardTransaction(exemplarSparkRequest('board:exemplar-spark:'+(++pilotSequence.current),a.id,action,id,action===CAPTIVATING_CHARM?selectedTarget?.id:undefined),boardStrikeGeometry());
 return <div className="rounded-lg border border-[#D4A24C]/40 p-2 space-y-2 text-xs">
  <p className="font-semibold">Divine spark: {choices.find(i=>i.id===(current??'soul'))?.name??'Soul'}</p>
  <div className="flex flex-wrap gap-1">{choices.map(i=><button key={i.id} type="button" className="rounded border px-2 py-2 disabled:opacity-40" disabled={!available(SHIFT_IMMANENCE,i.id)} onClick={()=>run(SHIFT_IMMANENCE,i.id)}>Shift → {i.name} (1◆)</button>)}</div>
  {current==='class-features:9mYcuun58wYNL1Ci'&&<div className="flex flex-wrap gap-1">{ikons.filter(f=>f.publishedFeatSourceId!==current).map(f=><button key={f.id} type="button" className="rounded border px-2 py-2 disabled:opacity-40" disabled={!available(NO_SCAR,f.publishedFeatSourceId!)} onClick={()=>run(NO_SCAR,f.publishedFeatSourceId!)}>Heal + shift → {f.name} (1◆)</button>)}</div>}
  {current==='class-features:hfn5w8ZuI22vfimn'&&<div className="flex flex-wrap gap-1">{ikons.filter(f=>f.publishedFeatSourceId!==current).map(f=><button key={f.id} type="button" className="rounded border px-2 py-2 disabled:opacity-40" disabled={!available(MOMENT_UNENDING,f.publishedFeatSourceId!)} onClick={()=>run(MOMENT_UNENDING,f.publishedFeatSourceId!)}>Prepare precision Strike + shift → {f.name} (1◆)</button>)}</div>}
  {current==='class-features:Em5gwwyVHql9cSW2'&&<div className="flex flex-wrap gap-1">{ikons.filter(f=>f.publishedFeatSourceId!==current).map(f=><button key={f.id} type="button" className="rounded border px-2 py-2 disabled:opacity-40" disabled={!available(CAPTIVATING_CHARM,f.publishedFeatSourceId!)} onClick={()=>run(CAPTIVATING_CHARM,f.publishedFeatSourceId!)}>Captivate selected target + shift → {f.name} (2◆)</button>)}</div>}
  <p className="text-[#9CA3AF]">Scar, Gaze and Eye-Catching Spot have native combat effects. Skin Hard as Horn resistance uses the daily attunement. Crash Against Me remains manual.</p>
 </div>;
}
