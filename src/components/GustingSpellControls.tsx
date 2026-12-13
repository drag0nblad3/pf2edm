import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {planCastExecution} from '../lib/rules/integration/spellCastResources';
import {availableCastCosts} from '../lib/rules/integration/spellCastVariants';
import {primitiveSpellRow} from '../lib/rules/integration/primitiveSpellBinding';
import {gustingSpellRequest,planGustingFlight} from '../lib/rules/integration/gustingSpell';
import {compiledEffectSpellRequest,previewCompiledEffectSpell} from '../lib/rules/integration/atomicSpellEffect';

export function GustingSpellControls({context}:{context:TacticalBoardViewContext}){
 const [key,setKey]=useState(''),[landing,setLanding]=useState('');
 const {activeCombatant:a,selectedTarget,storedCombatants,castOptions,castRankChoice,castChoiceRef,boardStrikeGeometry,combatantSnapshot,executeSpellCast,canPay,pendingSpellCast,spellshapeActive,spellstrikeTarget,bloodMagicSelection}=context;
 if(!a||!ownedArchetypeGrant(a,'gustingSpell'))return null;
 const ground=boardStrikeGeometry(),g=ground.strike;
 const options=castOptions.filter(o=>o.usable&&!o.psiAmp).flatMap(o=>{
  const rank=castRankChoice[o.key]??o.defaultRank??o.spell.rank;
  return availableCastCosts(o.spell,a.level).filter(cost=>cost<3).flatMap(cost=>{
   const selection={actorId:a.id,optionKey:o.key,rank,actionCost:cost};
   const p=planCastExecution(a,selection);
   const row=p.ok?primitiveSpellRow(p.spell,a,cost):undefined;
   return p.ok&&row&&!row.area&&!row.emanation&&row.maxTargets===1&&row.row.traits.some(t=>t==='air'||t==='electricity')&&['cantrip','focus','prepared','spontaneous','innate'].includes(o.kind)?
    [{key:JSON.stringify([o.key,rank,cost]),selection,spell:p.spell}]:[];
  });
 });
 const chosen=options.find(o=>o.key===key),target=chosen?.spell.targetType==='self'?a:selectedTarget;
 const landings=g&&chosen?Array.from({length:25},(_,i)=>({x:a.x+i%5-2,y:a.y+Math.floor(i/5)-2})).filter(p=>!!planGustingFlight(storedCombatants,a.id,p,ground)):[];
 const point=landings.find(p=>landing===p.x+','+p.y);
 const preview=chosen&&target&&point&&g?previewCompiledEffectSpell(combatantSnapshot,gustingSpellRequest(compiledEffectSpellRequest('preview:gusting-spell',chosen.selection,target.id),point),g,chosen.spell):undefined;
 const allowed=!!preview?.allowed&&!!chosen&&!!target&&!!point&&canPay(a,chosen.selection.actionCost+1)&&!spellshapeActive&&!spellstrikeTarget&&!pendingSpellCast&&!bloodMagicSelection;
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Gusting Spell · 1 action + spell</div>
  <div className="text-[10px] text-[#9CA3AF]">Select a target, an air or electricity spell and a landing up to 10 feet away after casting.</div>
  <select aria-label="Gusting spell" className="w-full bg-black/30 text-xs" value={key} onChange={e=>{setKey(e.target.value);setLanding('');}}><option value="">Choose spell</option>{options.map(o=><option key={o.key} value={o.key}>{o.spell.name} · {o.selection.actionCost+1} actions</option>)}</select>
  <select aria-label="Gusting Spell landing" className="w-full bg-black/30 text-xs" value={landing} onChange={e=>setLanding(e.target.value)}><option value="">Choose landing</option>{landings.map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>Square {p.x},{p.y}</option>)}</select>
  <button type="button" className="w-full min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40" disabled={!allowed} onClick={()=>{if(!allowed||!chosen||!target||!point)return;castChoiceRef.current=chosen.selection;executeSpellCast(chosen.spell,chosen.selection.actionCost,target,null,{gustingAfter:point});}}>Cast, then Fly</button>
 </div>;
}
