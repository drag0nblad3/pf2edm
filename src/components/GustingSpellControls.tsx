import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {planCastExecution} from '../lib/rules/integration/spellCastResources';
import {availableCastCosts} from '../lib/rules/integration/spellCastVariants';
import {primitiveSpellRow,primitiveEmanationTargets} from '../lib/rules/integration/primitiveSpellBinding';
import {gustingSpellRequest,planGustingFlight} from '../lib/rules/integration/gustingSpell';
import {anyBonusType,compiledEffectSpellRequest,compiledAreaSpellRequest,previewCompiledEffectSpell} from '../lib/rules/integration/atomicSpellEffect';

export function GustingSpellControls({context}:{context:TacticalBoardViewContext}){
 const [key,setKey]=useState(''),[landing,setLanding]=useState(''),[secondId,setSecondId]=useState('');
 const {activeCombatant:a,selectedTarget,storedCombatants,castOptions,castRankChoice,castChoiceRef,boardStrikeGeometry,combatantSnapshot,executeSpellCast,canPay,pendingSpellCast,spellshapeActive,spellstrikeTarget,bloodMagicSelection,inspectedTile}=context;
 if(!a||!ownedArchetypeGrant(a,'gustingSpell'))return null;
 const ground=boardStrikeGeometry(),g=ground.strike;
 const options=castOptions.filter(o=>o.usable&&!o.psiAmp).flatMap(o=>{
  const rank=castRankChoice[o.key]??o.defaultRank??o.spell.rank;
  return availableCastCosts(o.spell,a.level).filter(cost=>cost<3).flatMap(cost=>{
   const selection={actorId:a.id,optionKey:o.key,rank,actionCost:cost};
   const p=planCastExecution(a,selection);
   const row=p.ok?primitiveSpellRow(p.spell,a,cost):undefined;
   return p.ok&&row&&(row.area||row.emanation||row.maxTargets<=2)&&row.row.traits.some(t=>t==='air'||t==='electricity')&&['cantrip','focus','prepared','spontaneous','innate'].includes(o.kind)?
    [{key:JSON.stringify([o.key,rank,cost]),selection,spell:p.spell,row}]:[];
  });
 });
 const chosen=options.find(o=>o.key===key),target=chosen?.spell.targetType==='self'?a:selectedTarget;
 const area=chosen?.row.area,emanation=!!chosen?.row.emanation||area?.type==='emanation';
 const multi=!!chosen&&!area&&!emanation&&chosen.row.maxTargets===2;
 const secondOptions=storedCombatants.filter(c=>target&&c.id!==target.id&&c.side===target.side&&!c.defeated&&!c.mergedFamiliar);
 const second=multi?secondOptions.find(c=>c.id===secondId):undefined;
 const aim=area&&!emanation?(selectedTarget?{x:selectedTarget.x,y:selectedTarget.y}:inspectedTile??undefined):undefined;
 const ids=chosen&&g&&emanation&&!area?primitiveEmanationTargets(combatantSnapshot.state,a,chosen.row,g):target?[target.id,...(second?[second.id]:[])]:[];
 const landings=g&&chosen?Array.from({length:25},(_,i)=>({x:a.x+i%5-2,y:a.y+Math.floor(i/5)-2})).filter(p=>!!planGustingFlight(storedCombatants,a.id,p,ground)):[];
 const point=landings.find(p=>landing===p.x+','+p.y);
 const base=chosen&&g?(area?compiledAreaSpellRequest('preview:gusting-spell',chosen.selection,aim,combatantSnapshot.state,chosen.spell,g):ids?.length?compiledEffectSpellRequest('preview:gusting-spell',chosen.selection,ids):undefined):undefined;
 const preview=base&&point&&g&&chosen?previewCompiledEffectSpell(combatantSnapshot,gustingSpellRequest(anyBonusType(combatantSnapshot.state,base,g,chosen.spell),point),g,chosen.spell):undefined;
 const allowed=!!preview?.allowed&&!!chosen&&!!point&&canPay(a,chosen.selection.actionCost+1)&&!spellshapeActive&&!spellstrikeTarget&&!pendingSpellCast&&!bloodMagicSelection;
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Gusting Spell · 1 action + spell</div>
  <div className="text-[10px] text-[#9CA3AF]">Choose an air or electricity spell, its targets or area, and a landing up to 10 feet away after casting.</div>
  <select aria-label="Gusting spell" className="w-full bg-black/30 text-xs" value={key} onChange={e=>{setKey(e.target.value);setLanding('');setSecondId('');}}><option value="">Choose spell</option>{options.map(o=><option key={o.key} value={o.key}>{o.spell.name} · {o.selection.actionCost+1} actions</option>)}</select>
  {area&&!emanation&&<div className="text-[10px] text-[#9CA3AF]">Aim: {aim?'Square '+aim.x+','+aim.y:'select a target or inspect a tile'}.</div>}
  {emanation&&<div className="text-[10px] text-[#9CA3AF]">Area centered on caster. All eligible recipients resolve before flight.</div>}
  {multi&&<select aria-label="Optional second spell target" className="w-full bg-black/30 text-xs" value={secondId} onChange={e=>setSecondId(e.target.value)}><option value="">No second target</option>{secondOptions.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>}
  {base&&<div className="text-[10px] text-[#9CA3AF]">Recipients: {base.targetIds.map(id=>storedCombatants.find(c=>c.id===id)?.name??id).join(', ')||'None'}</div>}
  <select aria-label="Gusting Spell landing" className="w-full bg-black/30 text-xs" value={landing} onChange={e=>setLanding(e.target.value)}><option value="">Choose landing</option>{landings.map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>Square {p.x},{p.y}</option>)}</select>
  <button type="button" className="w-full min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40" disabled={!allowed} onClick={()=>{if(!allowed||!chosen||!point||!base)return;castChoiceRef.current=chosen.selection;executeSpellCast(chosen.spell,chosen.selection.actionCost,target??null,aim??null,{gustingAfter:point,targetIds:base.targetIds});}}>Cast, then Fly</button>
 </div>;
}
