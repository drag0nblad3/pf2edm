import {dragonArcanaChoices} from '../lib/rules/spellcasting/dragonArcana';
import {archetypeRankOneGrants} from '../lib/rules/spellcasting/archetypeRankOneGrants';
import {useState} from 'react';
import type {CharacterSheet,SpellcasterProfile} from '../types/pf2e';
import {acquireArchetypeSpell,archetypeSpellChoices} from '../lib/rules/spellcasting/archetypeSlots';
import {SpellBrowser} from './RulesBrowser';

export function ArchetypeSpellAcquisitionPanel({pc,caster,onChange}:{pc:CharacterSheet;caster:SpellcasterProfile;onChange:(fn:(sc:SpellcasterProfile)=>SpellcasterProfile)=>void}){
 const [rank,setRank]=useState<number|null>(null);
 const skills=Object.fromEntries(Object.entries(pc.skills).map(([key,v])=>[key,v.profRank]));
 const choices=archetypeSpellChoices(caster,pc.feats,pc.level,skills);
 if(!choices.length||caster.tradition==='innate')return null;
 return <section className="rounded border border-white/15 p-2 space-y-2 text-xs">
  <strong className="text-[#E5B85C]">{caster.name} · unfilled acquired spells</strong>
  <p className="text-[#9CA3AF]">Choose common spells from acquired spellcasting benefits. Existing spells and spent slots are preserved.</p>
  <div className="flex flex-wrap gap-2">{choices.map(c=><button key={c.rank} type="button" className="rounded border border-white/15 p-2" onClick={()=>setRank(rank===c.rank?null:c.rank)}>{c.rank===0?'Cantrips':'Rank '+c.rank}: choose {c.remaining}</button>)}</div>
  {rank===1&&choices.some(c=>c.rank===1)&&archetypeRankOneGrants(pc,caster).filter(g=>!caster.spells.some(s=>s.publishedSpellSourceId===g.publishedSpellSourceId)).map(g=>
    <button key={g.id} type="button" className="rounded border border-[#D4A24C]/40 p-2" onClick={()=>{onChange(sc=>acquireArchetypeSpell(sc,pc.feats,pc.level,skills,1,g.name));setRank(null);}}>Conscious mind · {g.name}</button>)}
  {rank!==null&&choices.some(c=>c.rank===rank)&&dragonArcanaChoices(pc,caster,rank,true).filter(g=>!caster.spells.some(s=>s.publishedSpellSourceId===g.sourceId)).map(g=><button key={g.sourceId} type="button" className="rounded border border-[#D4A24C]/40 p-2" onClick={()=>{onChange(sc=>acquireArchetypeSpell(sc,pc.feats,pc.level,skills,rank,g.n));setRank(null);}}>Dragon Arcana · {g.n}</button>)}
  {rank!==null&&choices.some(c=>c.rank===rank)&&<SpellBrowser key={rank} title={rank===0?'Choose a cantrip':`Choose rank ${rank} spell`} preset={{traditions:[caster.tradition],ranks:[rank],rarities:['common'],kinds:[rank===0?'cantrip':'spell'],hideOwned:true}} lockTraditions maxRank={rank} ownedNames={caster.spells.map(s=>s.name)} pickLabel="Acquire" onPick={s=>{onChange(sc=>acquireArchetypeSpell(sc,pc.feats,pc.level,skills,rank,s.n));setRank(null);}} onClose={()=>setRank(null)}/>}
 </section>;
}
