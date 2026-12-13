import {familiarItemChoices} from '../lib/rules/integration/familiarItems';
import {aidAbilities} from '../lib/rules/integration/familiarAidDefinitions';
import {medicRequest,RECALL_FAMILIAR,LUMINOUS,EXTRA_VIAL,utilityRequest,familiarFocusRequest,restorativeRequest,independentActionActive} from '../lib/rules/integration/minionCommand';
import {previewBasicAction} from '../lib/rules/integration/basicCombatActions';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function FamiliarUtilityControls({context}:{context:TacticalBoardViewContext}) {
  const {linkedCompanions,turnOwner,combatants,combatantSnapshot,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence}=context;
  if(!turnOwner)return null;
  return (<>
    {linkedCompanions.flatMap(comp=>familiarItemChoices(turnOwner,comp,combatants).map(({label,...choice})=>{
      const key=choice.actionId+comp.id+choice.targetIds[0]+choice.choices.itemKey;
      const preview=previewBasicAction(combatantSnapshot,{...choice,id:'preview:'+key},boardStrikeGeometry());
      return <button key={key} type="button" disabled={preview.route!=='resolver'||!preview.result.allowed}
        onClick={()=>dispatchBoardTransaction({...choice,id:'board:'+key+(++pilotSequence.current)},boardStrikeGeometry())}
        className="px-2 py-1 rounded border border-[#62C38E]/40 text-[#62C38E] text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">
        {label}
      </button>;
    }))}
    {linkedCompanions.flatMap(comp=>aidAbilities.map(({id,name})=>{
      if(!comp.familiarAid?.includes(id)||comp.spentFamiliarAid?.includes(id))return null;
      if(comp.preparedFamiliarAid===id)return <span key={comp.id+id} className="text-xs text-[#62C38E] whitespace-nowrap">{name} · Aid ready</span>;
      if(comp.preparedFamiliarAid||!comp.commandedThisTurn&&!independentActionActive(comp))return null;
      const request=(key:string)=>utilityRequest(key,id,turnOwner.id,comp.id);
      const preview=previewBasicAction(combatantSnapshot,request('preview:'+id+comp.id),boardStrikeGeometry());
      return <button key={comp.id+id} type="button" disabled={preview.route!=='resolver'||!preview.result.allowed}
        onClick={()=>dispatchBoardTransaction(request('board:'+id+(++pilotSequence.current)),boardStrikeGeometry())}
        className="px-2 py-1 rounded border border-[#62C38E]/40 text-[#62C38E] text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">
        Prepare Aid · {name} (1◆)
      </button>;
    }))}
    {linkedCompanions.flatMap(comp=>[RECALL_FAMILIAR,LUMINOUS,EXTRA_VIAL].map(action=>{
      const vial=action===EXTRA_VIAL,recall=action===RECALL_FAMILIAR;
      if(recall?!comp.recallFamiliar||comp.mergedFamiliar||turnOwner.daily?.recallFamiliarUsed:vial?!comp.extraVial||turnOwner.daily?.extraVialUsed:comp.mergedFamiliar||!comp.familiarLight)return null;
      const request=(id:string)=>utilityRequest(id,action,turnOwner.id,comp.id);
      const preview=previewBasicAction(combatantSnapshot,request('preview:'+action+comp.id),boardStrikeGeometry());
      return <button key={action+comp.id} type="button" disabled={preview.route!=='resolver'||!preview.result.allowed}
        onClick={()=>dispatchBoardTransaction(request('board:'+action+(++pilotSequence.current)),boardStrikeGeometry())}
        className="px-2 py-1 rounded border border-white/20 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">
        {recall?'Recall Familiar':vial?'Extra Vial':comp.familiarLight==='lit'?'Suppress light':'Resume light'} ({recall?3:1}◆)
      </button>;
    }))}
    {linkedCompanions.filter(comp=>comp.familiarFocus&&comp.commandedThisTurn&&!turnOwner.daily?.familiarFocusSpent&&turnOwner.daily?.familiarFocusDay===undefined).map(comp=>{
      const geometry=boardStrikeGeometry();
      const preview=previewBasicAction(combatantSnapshot,familiarFocusRequest('preview:focus:'+comp.id,comp.id,turnOwner.id),geometry);
      return <button key={'focus-'+comp.id} type="button" disabled={preview.route!=='resolver'||!preview.result.allowed}
        onClick={()=>dispatchBoardTransaction(familiarFocusRequest('board:focus:'+(++pilotSequence.current),comp.id,turnOwner.id),boardStrikeGeometry())}
        className="px-2 py-1 rounded border border-white/20 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">
        Familiar Focus · +1 Focus (2◆)
      </button>;
    })}
    {linkedCompanions.filter(c=>c.medicRank&&(c.commandedThisTurn||independentActionActive(c))&&!turnOwner.daily?.familiarMedicUsed).map(c=>{
      const request=(id:string)=>medicRequest(id,c.id,turnOwner.id);
      const preview=previewBasicAction(combatantSnapshot,request('preview:medic:'+c.id),boardStrikeGeometry());
      return <button key={'medic-'+c.id} type="button" disabled={preview.route!=='resolver'||!preview.result.allowed}
        onClick={()=>dispatchBoardTransaction(request('board:medic:'+(++pilotSequence.current)),boardStrikeGeometry())}
        className="px-2 py-1 rounded border border-[#62C38E]/40 text-[#62C38E] text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">
        Medic · Heal {c.medicRank}d8 (1◆)
      </button>;
    })}
    {linkedCompanions.filter(comp=>comp.restorativeFamiliarDice&&comp.commandedThisTurn&&!turnOwner.daily?.restorativeFamiliarUsed).map(comp=>{
      const geometry=boardStrikeGeometry();
      const preview=previewBasicAction(combatantSnapshot,restorativeRequest('preview:restore:'+comp.id,comp.id,turnOwner.id),geometry);
      return <button key={'restore-'+comp.id} type="button" disabled={preview.route!=='resolver'||!preview.result.allowed}
        onClick={()=>dispatchBoardTransaction(restorativeRequest('board:restore:'+(++pilotSequence.current),comp.id,turnOwner.id),boardStrikeGeometry())}
        className="px-2 py-1 rounded border border-[#62C38E]/40 text-[#62C38E] text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">
        Restorative Familiar · {comp.restorativeFamiliarDice}d8 (2◆, share space)
      </button>;
    })}
  </>);
}
