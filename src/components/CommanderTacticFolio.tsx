import {commanderTacticChoices,defaultCommanderTacticIds} from '../lib/commanderTactics';
import {supportMark} from '../lib/optionSupport';
import type {CharacterBuilderViewContext} from './CharacterBuilder';

export function CommanderTacticFolio({context}: {context:CharacterBuilderViewContext}) {
  const {draft,setDraft}=context;
  return (<div className="space-y-2"><p className="text-xs font-semibold">Tactic folio</p>{(draft.commanderTacticIds??defaultCommanderTacticIds(draft.level)).map((id,i,ids)=><select aria-label={'Tactic '+(i+1)} key={i} value={id} className="w-full bg-[#11141B] border border-white/15 rounded p-2 text-sm" onChange={e=>setDraft(prev=>({...prev,commanderTacticIds:ids.map((v,j)=>j===i?e.target.value:v)}))}>{commanderTacticChoices(i<5?1:7).filter(t=>t.id===id||!ids.includes(t.id)).map(t=><option key={t.id} value={t.id}>{supportMark('tactic',t.name)}{t.name}</option>)}</select>)}</div>);
}
