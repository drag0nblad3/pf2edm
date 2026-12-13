import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import type {SkillKey} from '../types/pf2e';
import {ALL_SKILLS} from '../lib/pf2eRules';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {entreatSpiritSkills} from '../lib/rules/integration/rivethunSpiritBond';
import {entreatRequest} from '../lib/rules/integration/entreatSpirit';
import {previewBasicAction} from '../lib/rules/integration/basicCombatActions';
export function EntreatSpiritControl({context}:{context:TacticalBoardViewContext}){
 const [skill,setSkill]=useState<SkillKey>('religion');
 const {activeCombatant:a,boardStrikeGeometry,combatantSnapshot,dispatchBoardTransaction,pilotSequence,pendingHeroReroll,pendingReaction,resolverPending,checkpointBlocked,battleOutcome}=context;
 if(!a||!ownedArchetypeGrant(a,'emissary'))return null;
 const geometry=boardStrikeGeometry(),request=entreatRequest('preview:entreat:'+a.id,a.id,skill);
 const preview=geometry.strike&&previewBasicAction(combatantSnapshot,request,geometry);
 const allowed=!!preview&&preview.route==='resolver'&&preview.result.allowed;
 const disabled=!allowed||!!pendingHeroReroll||!!pendingReaction||!!resolverPending||checkpointBlocked||battleOutcome!=='active';
 return <div className="px-3 py-2 flex flex-wrap items-center gap-2 text-xs">
  <label htmlFor="entreat-skill">Entreat Spirit</label>
  <select id="entreat-skill" className="bg-[#1A1F2B] border border-white/20 rounded px-2 py-1" value={skill} onChange={e=>setSkill(e.target.value as SkillKey)}>
   {ALL_SKILLS.filter(s=>entreatSpiritSkills().includes(s.key)).map(s=><option key={s.key} value={s.key}>{s.label}</option>)}
  </select>
  <button type="button" disabled={disabled} className="rounded border border-[#E5B85C]/60 px-2 py-1 text-[#E5B85C] disabled:opacity-40" onClick={()=>dispatchBoardTransaction(entreatRequest('board:entreat:'+(++pilotSequence.current),a.id,skill),boardStrikeGeometry())}>Cast (1◆, 1 FP)</button>
  {!allowed&&<span className="text-white/60">Requires a verified bonded creature on the board and an available Focus Point.</span>}
 </div>;
}
