import type {Combatant,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {ensurePreparedSlots,isPreparedCaster,slotRanks} from '../spellcasting/preparation';
import {probeCasterSpells,type SpellProbe} from './spellGreenlight';
import {primitiveCastChoices} from '../../compendium/primitiveSpellDisplay';

/** Prepare one known spell in place of an ordinary preparation, as daily
 * preparations would. Returns undefined when no ordinary slot can hold it. */
export function prepareKnownSpell(raw:SpellcasterProfile,spell:SpellEntry):SpellcasterProfile|undefined{
 if(spell.isFocus||!isPreparedCaster(raw))return undefined;
 const sc=ensurePreparedSlots(raw);
 if(spell.isCantrip||spell.rank===0){
  const prepared=sc.preparedCantrips??[];
  if(!prepared.length)return undefined;
  return {...sc,preparedCantrips:[spell.name,...prepared.slice(1)]};
 }
 for(const rank of slotRanks(sc).filter(r=>r>=spell.rank)){
  const slots=sc.preparedSlots?.[rank]??[];
  const i=slots.findIndex(slot=>!slot.font&&!slot.curriculum);
  if(i<0)continue;
  const next=slots.map((slot,j)=>j===i?{...slot,spellName:spell.name,expended:false}:slot);
  return {...sc,preparedSlots:{...sc.preparedSlots,[rank]:next}};
 }
 return undefined;
}

/** Spell greenlight over the whole spellbook: probe what is prepared, then
 * prepare each remaining known spell of a prepared caster (one at a time, in
 * an ordinary slot) and execute it through the same native routes. A spell
 * the caster could only cast after choosing it at daily preparations is
 * automated when that preparation runs natively. */
const MISSING_CHOICE='bind:Invalid or missing cast choice';
/** A spell with cast-time variants (Ignition melee/ranged) is automated only
 * when every variant runs natively; each is probed with its own choice. */
function withCastChoices(caster:Combatant,probes:SpellProbe[]):SpellProbe[]{
 return probes.map(p=>{
  if(!p.issues.includes(MISSING_CHOICE))return p;
  const spell=caster.spellcasters?.[p.casterIndex??-1]?.spells.find(s=>s.name===p.name);
  const choices=spell&&primitiveCastChoices(spell);
  if(!choices?.length)return p;
  const runs=choices.map(c=>probeCasterSpells(caster,c.key).find(x=>x.key===p.key));
  if(runs.some(r=>!r))return p;
  const issues=[...new Set(runs.flatMap((r,i)=>r!.issues.map(issue=>choices[i].key+':'+issue)))];
  const routes=new Set(runs.map(r=>r!.route));
  return {...p,issues,...(routes.size===1&&runs[0]!.route?{route:runs[0]!.route}:{}),testedModes:runs.flatMap(r=>r!.testedModes??[])};
 });
}
export function probeCasterSpellbook(caster:Combatant):SpellProbe[]{
 const results=withCastChoices(caster,probeCasterSpells(caster));
 const seen=new Set(results.map(p=>p.casterIndex+':'+p.name));
 (caster.spellcasters??[]).forEach((sc,i)=>{
  if(!isPreparedCaster(sc))return;
  for(const spell of sc.spells){
   if(seen.has(i+':'+spell.name))continue;
   const prepared=prepareKnownSpell(sc,spell);
   if(!prepared)continue;
   const spellcasters=caster.spellcasters!.map((s,j)=>j===i?prepared:s);
   const variant={...caster,spellcasters};
   const probes=withCastChoices(variant,probeCasterSpells(variant).filter(p=>p.casterIndex===i&&p.name===spell.name));
   seen.add(i+':'+spell.name);
   results.push(...probes);
  }
 });
 return results;
}
