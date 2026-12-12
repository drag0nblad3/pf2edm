import {useState} from 'react';
import type {WeaponAttack,RecallQuestionKey} from '../types/pf2e';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {THOUGHTFUL_RELOAD,hasThoughtfulReload,thoughtfulRecallOptions} from '../lib/rules/integration/gunslingerThoughtfulReload';
import {RECALL_QUESTIONS} from '../lib/rules/combat/recallKnowledge';
import {planEquipmentAction} from '../lib/rules/integration/equipmentActions';

export function ThoughtfulReloadActions({context,weapon}:{context:TacticalBoardViewContext;weapon:WeaponAttack}){
 const {activeCombatant:a,selectedTarget:target,storedCombatants,canPay,boardStrikeGeometry,dispatchEquipment}=context;
 const [skillId,setSkill]=useState('');
 const [question,setQuestion]=useState<RecallQuestionKey>('lowest_save');
 if(!a||!hasThoughtfulReload(a)||weapon.loaded!==false||weapon.reload!==1||!['firearm','crossbow'].includes(weapon.group))return null;
 const geometry=boardStrikeGeometry();
 const options=thoughtfulRecallOptions(storedCombatants,a,target??undefined,geometry.strike);
 const selected=options.find(o=>o.id===skillId)??options[0];
 const selection=target&&selected?{kind:'weapon' as const,weaponId:weapon.id,recall:{targetId:target.id,skillId:selected.id,question}}:undefined;
 return <div className="rounded border border-[#D4A24C]/50 p-2 text-xs">
  <p className="font-semibold">Thoughtful Reload · 1◆</p>
  {options.length>0?<><select aria-label="Recall Knowledge skill" className="block w-full bg-[#11141B] rounded p-1" value={selected?.id??''} onChange={e=>setSkill(e.target.value)}>{options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select>
  <select aria-label="Recall Knowledge question" className="block w-full bg-[#11141B] rounded p-1" value={question} onChange={e=>setQuestion(e.target.value as RecallQuestionKey)}>{RECALL_QUESTIONS.map(q=><option key={q.key} value={q.key}>{q.label}</option>)}</select></>:<p>Select a visible enemy.</p>}
  <button type="button" className="mt-1 rounded border px-2 py-2 disabled:opacity-40" disabled={!selection||!canPay(a,1)||planEquipmentAction(storedCombatants,a.id,THOUGHTFUL_RELOAD,selection,geometry).route!=='resolver'} onClick={()=>selection&&dispatchEquipment(a,THOUGHTFUL_RELOAD,selection)}>Recall + Reload</button>
 </div>;
}
