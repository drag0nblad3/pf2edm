import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {gustingDestinations,gustingEligible} from '../lib/rules/integration/directGustingSpell';
import {gustingSaveSpellRequest,previewDirectSaveSpell} from '../lib/rules/integration/atomicSpellSave';
import {planCastExecution} from '../lib/rules/integration/spellCastResources';
import {availableCastCosts} from '../lib/rules/integration/spellCastVariants';

export function DirectGustingSpellControls({context}:{context:TacticalBoardViewContext}){
 const [selected,setSelected]=useState(''),[order,setOrder]=useState<'before'|'after'>('before'),[destination,setDestination]=useState('');
 const {activeCombatant:a,selectedTarget:t,castOptions,combatantSnapshot,boardStrikeGeometry,canPay,spellshapeActive,spellstrikeTarget,pendingSpellCast,bloodMagicSelection,castChoiceRef,executeSpellCast}=context;
 if(!a||!ownedArchetypeGrant(a,'gustingSpell'))return null;
 const g=boardStrikeGeometry().strike;
 const choices=castOptions.flatMap(opt=>{
  if(!opt.usable||opt.psiAmp||opt.bondedRecall||opt.extraSlotSource||['item','staff','scroll','wand'].includes(opt.kind))return [];
  return (opt.ranks.length?opt.ranks.filter(r=>r.free>0).map(r=>r.rank):[opt.defaultRank??opt.spell.rank]).flatMap(rank=>
   availableCastCosts(opt.spell,a.level).filter((cost):cost is 1|2=>cost===1||cost===2).flatMap(cost=>{
    const selection={actorId:a.id,optionKey:opt.key,rank,actionCost:cost},plan=planCastExecution(a,selection);
    return plan.ok&&['singleEnemy','multiEnemy'].includes(plan.spell.targetType)&&!!plan.spell.saveType&&gustingEligible(a,plan.spell)?[{id:JSON.stringify([opt.key,rank,cost]),selection,spell:plan.spell}]:[];
   }));
 });
 const choice=choices.find(c=>c.id===selected);
 const destinations=choice&&t&&g&&!spellshapeActive&&!spellstrikeTarget&&!pendingSpellCast&&!bloodMagicSelection?gustingDestinations(combatantSnapshot.state,a.id,g).filter(key=>{
  const [x,y]=key.split(',').map(Number);
  const request=gustingSaveSpellRequest('preview:gusting',choice.selection,t.id,{order,x,y});
  return !!request&&previewDirectSaveSpell(combatantSnapshot,request,g).allowed;
 }):[];
 const allowed=!!choice&&!!t&&destinations.includes(destination)&&canPay(a,choice.selection.actionCost+1);
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Gusting Spell · direct save · 1 action + cast</div>
  <p className="text-[10px] text-[#9CA3AF]">Select an enemy, eligible air or electricity save spell, and a Fly destination within 10 feet. Combined native casting only.</p>
  <select className="w-full bg-black/30 text-xs" aria-label="Gusting direct-save spell" value={selected} onChange={e=>{setSelected(e.target.value);setDestination('');}}><option value="">Choose spell</option>{choices.map(c=><option key={c.id} value={c.id}>{c.spell.name} · rank {c.selection.rank} · {c.selection.actionCost+1} actions</option>)}</select>
  <select className="w-full bg-black/30 text-xs" aria-label="Gusting order" value={order} onChange={e=>{setOrder(e.target.value==='after'?'after':'before');setDestination('');}}><option value="before">Fly before cast</option><option value="after">Fly after cast</option></select>
  <select className="w-full bg-black/30 text-xs" aria-label="Gusting direct-save destination" value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choose destination</option>{destinations.map(k=><option key={k} value={k}>Square {k}</option>)}</select>
  <button type="button" disabled={!allowed} className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40" onClick={()=>{if(!allowed||!choice||!t)return;const [x,y]=destination.split(',').map(Number);castChoiceRef.current=choice.selection;executeSpellCast(choice.spell,choice.selection.actionCost,t,null,{gusting:{order,x,y}});setDestination('');}}>{order==='before'?'Gusting Spell → Fly → Cast':'Gusting Spell → Cast → Fly'}</button>
 </div>;
}
