import {useContext} from 'react';
import {DmInterpretedChoiceContext} from './DmInterpretedChoiceContext';
import {useState} from 'react';
import {supportMark} from '../lib/optionSupport';
import type {CharacterSheet} from '../types/pf2e';
import {applyDniReplacement,characterDniSelections,dniReplacementOptions} from '../lib/dniRechoice';

/** Required rechoice of Do Not Implement feats and spells. Expeditions will not
 * launch until every listed pick is set aside or replaced (sessionLaunchIssue). */
export function RosterDniRechoicePanel({selected,onUpdateCharacter}:{selected:CharacterSheet;onUpdateCharacter:(c:CharacterSheet)=>void}){
 const [picks,setPicks]=useState<Record<string,string>>({});
 const interpreted=useContext(DmInterpretedChoiceContext);
 const selections=characterDniSelections(selected,interpreted);
 if(!selections.length)return null;
 return <section className="rounded-lg border border-red-400/50 bg-red-500/10 p-3 space-y-2" aria-label="Rechoose unavailable options">
  <h3 className="text-sm font-semibold text-red-200">Rechoose before adventuring</h3>
  <p className="text-xs text-[#D1D5DB]">These options are not implemented in this game. Set aside or optionally replace each one; the original is kept in the character's history.</p>
  {selections.map(sel=>{
   const options=dniReplacementOptions(selected,sel);
   const label=sel.kind==='feat'?`Feat (level ${sel.level}${selected.feats[sel.featIndex]?.slot?`, ${selected.feats[sel.featIndex].slot}`:''})`:sel.kind==='spell'?(sel.isCantrip?'Cantrip':`Rank ${sel.rank} spell`)+` (${sel.tradition})`:'Focus spell';
   const choice=picks[sel.key]??options[0];
   const apply=(replacement?:string)=>{const next=applyDniReplacement(selected,sel,replacement,new Date().toISOString());if(next){onUpdateCharacter(next);setPicks({});}};
   return <div key={sel.key} className="flex flex-wrap items-center gap-2 text-xs">
    <span className="min-w-40"><span className="font-semibold">{sel.name}</span> · {label}</span>
    {options.length?<>
     <select aria-label={`Replacement for ${sel.name}`} value={choice} onChange={e=>setPicks(p=>({...p,[sel.key]:e.target.value}))} className="px-2 py-1 rounded bg-[#11141B] border border-white/15">
      {options.map(n=><option key={n} value={n}>{supportMark(sel.kind==='feat'?'feat':'spell',n)}{n}</option>)}
     </select>
     <button type="button" className="px-2 py-1 rounded bg-[#D4A24C] text-[#11141B]" onClick={()=>apply(choice)}>Replace</button>
    </>:null}
    <button type="button" className="px-2 py-1 rounded border border-white/20" onClick={()=>apply()}>Set aside without replacement</button>
   </div>;
  })}
 </section>;
}
