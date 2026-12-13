import {MountOrders} from './MountOrders';
import {rideable} from '../lib/rules/combat/mountedPair';
import {mountRequest,quickMount} from '../lib/rules/integration/mountAction';
import {familiarItemChoices} from '../lib/rules/integration/familiarItems';
import {aidAbilities} from '../lib/rules/integration/familiarAidDefinitions';
import {toggleFamiliarSpace,maskFamiliarOwned} from '../lib/rules/integration/familiarSpace';
import {maskTransformRequest} from '../lib/rules/integration/maskFamiliarAction';
import {maskInspectionProfile} from '../lib/rules/integration/maskFamiliarStudy';
import {DRAGON_EIDOLON} from '../lib/rules/integration/eidolonBreathChoice';
import {canEidolonDragonBreath} from '../lib/rules/integration/eidolonDragonBreath';
import {spiritCompanionBlessed,spiritCompanionRequest} from '../lib/rules/integration/spiritCompanion';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {TURRET_ACTION,turretEligible,turretActive} from '../lib/rules/integration/constructCompanion';
import {packSeekRequest} from '../lib/rules/integration/packAnimalSeek';
import {constructTremorsenseRange} from '../lib/rules/integration/impreciseGroundSense';
import {explodeRequest} from '../lib/rules/integration/inventorExplode';
import {constructFirstAidRequest} from '../lib/rules/integration/constructFirstAid';
import {constructSparking} from '../lib/rules/integration/constructVitality';
import {medicRequest,RECALL_FAMILIAR,LUMINOUS,EXTRA_VIAL,utilityRequest,familiarFocusRequest,restorativeRequest,isOwnedConstructInnovation,minionCommandRequest,autonomousConstructRequest,independentFamiliarRequest,independentActionActive} from '../lib/rules/integration/minionCommand';
import {previewBasicAction} from '../lib/rules/integration/basicCombatActions';
import { hasCondition } from '../lib/combatEngine';
import { planSustainSummon, summonSustainReady } from '../lib/rules/integration/combatSustain';
import { buildCombatantInspect } from './InspectOverlay';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardCompanionStrip({context}: {context:TacticalBoardViewContext}) {
  const { longPressProps, handleDragonbloodBreath, round, combatants, setMoveMode, centerCameraOn, setControlledUnitId, turnOwner, linkedCompanions, activeCombatant, setActionTab, setShowAdjudicate, getEffectiveActions, ownerActionsRemaining, handleCommandOrSustainMinion, handleActTogether, boardStrikeGeometry, combatantSnapshot, dispatchBoardTransaction, pilotSequence } = context;
  const {pendingSpellCast,encounter,tileMap,setCombatants,setSelectedTargetId,pendingReaction,pendingHeroReroll,resolverPending,nativeRegeneration,battleOutcome,pilotBusyRef}=context;
  if(!activeCombatant)return null;
  return (<>
              {turnOwner && (linkedCompanions.length > 0||combatants.some(c=>c.side==='pc'&&constructSparking(c)>0)) && !hasCondition(turnOwner, 'Dying') && (
                <div className="px-2 py-1 border-b border-white/10 bg-[#11141B] shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setControlledUnitId(null);
                      setMoveMode('none');
                      centerCameraOn(turnOwner.x, turnOwner.y);
                    }}
                    className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCombatant.id === turnOwner.id
                        ? 'bg-[#D4A24C] text-[#11141B]'
                        : 'bg-[#1A1F2B] text-[#B4BAC6] border border-white/10'
                    }`}
                  >
                    {turnOwner.name.split(' ')[0]} ({ownerActionsRemaining}◆)
                  </button>
                  {linkedCompanions.filter(c=>c.companionKind==='animal_companion'&&(turnOwner.mountedOnId===c.id||rideable(turnOwner,c))).map(m=>{
                    const down=turnOwner.mountedOnId===m.id;
                    const request=(id:string)=>mountRequest(id,turnOwner.id,m.id,down);
                    const preview=previewBasicAction(combatantSnapshot,request('preview:mount:'+m.id),boardStrikeGeometry());
                    const disabled=!!pendingSpellCast||battleOutcome!=='active'||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||preview.route!=='resolver'||!preview.result.allowed;
                    return <button key={'mount-'+m.id} type="button" disabled={disabled}
                      title={down?'Dismount into an open adjacent square':'Move next to a larger mount to ride it'}
                      className="px-2 py-1 rounded border border-[#62C38E]/50 text-xs whitespace-nowrap disabled:opacity-40"
                      onClick={()=>{
                        if(disabled||pilotBusyRef.current)return;
                        if(dispatchBoardTransaction(request('board:mount:'+(++pilotSequence.current)),boardStrikeGeometry())){
                          setControlledUnitId(null);setSelectedTargetId(null);setMoveMode('none');
                        }
                      }}>{down?'Dismount':quickMount(turnOwner,m)?'Quick Mount':'Mount'} {m.name} (1◆)</button>;
                  })}
                  {linkedCompanions.filter(c=>c.companionKind==='familiar').map(comp=>{
                    if(maskFamiliarOwned(turnOwner)){
                      const geometry=boardStrikeGeometry();
                      const preview=geometry.strike&&previewBasicAction(combatantSnapshot,maskTransformRequest('preview:mask-transform',turnOwner.id),geometry);
                      const disabled=!!pendingSpellCast||nativeRegeneration||battleOutcome!=='active'||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!preview||preview.route!=='resolver'||!preview.result.allowed;
                      const inspection=maskInspectionProfile(combatants,turnOwner.id);
                      return <span key={'mask-'+comp.id} className="flex items-center gap-1 shrink-0"><button type="button" aria-pressed={!!comp.mergedFamiliar} disabled={disabled}
                        title="Mask form uses the same protected shared space as a merged familiar. Transformation costs two actions."
                        onClick={()=>{if(pilotBusyRef.current||disabled)return;
                          if(dispatchBoardTransaction(maskTransformRequest('board:mask-transform:'+(++pilotSequence.current),turnOwner.id),boardStrikeGeometry())){
                            setControlledUnitId(null);setSelectedTargetId(null);setMoveMode('none');
                          }
                        }} className="px-2 py-1 rounded border border-[#62C38E]/50 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-50 aria-pressed:bg-[#245544]">
                        {comp.mergedFamiliar?'Detach mask (2◆)':'Wear mask (2◆)'}
                      </button>{inspection&&<span className="text-[10px] text-[#B4BAC6] whitespace-nowrap" title={inspection.passingGlance?'Passes a casual glance without Impersonate; active observer studies against the familiar’s Deception DC.':'Recognizably supernatural unless it successfully Impersonates a mask.'}>{inspection.passingGlance?'Mask Freeze · study DC '+inspection.dc:'Mask · study DC '+inspection.dc}</span>}</span>;
                    }
                    const toggle=(state:typeof combatants)=>toggleFamiliarSpace(state,turnOwner.id,comp.id,encounter,tileMap);
                    const unavailable=!!pendingSpellCast||nativeRegeneration||battleOutcome!=='active'||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||toggle(combatants)===combatants;
                    return <button key={'merge-'+comp.id} type="button" aria-pressed={!!comp.mergedFamiliar}
                      disabled={unavailable}
                      title="While merged, the familiar follows its owner, cannot be targeted or damaged, and can only support its owner. Separate to act on the board."
                      onClick={()=>{
                        if(pilotBusyRef.current||unavailable)return;
                        setCombatants(toggle);setControlledUnitId(null);setSelectedTargetId(null);setMoveMode('none');
                      }}
                      className="px-2 py-1 rounded border border-[#62C38E]/50 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-50 aria-pressed:bg-[#245544]">
                      {comp.mergedFamiliar?comp.name+' · Merged · Separate':nativeRegeneration?'Merge unavailable during regeneration':toggle(combatants)===combatants?'Merge '+comp.name+' (must be free and adjacent)': 'Merge '+comp.name+' with owner'}
                    </button>;
                  })}
                  {linkedCompanions.filter(c=>!c.mergedFamiliar).map((comp) => {
                    const isSel = activeCombatant.id === comp.id;
                    const compActs = getEffectiveActions(comp);
                    const needsSustain = !!turnOwner&&summonSustainReady(comp,turnOwner.id);
                    const compLp = longPressProps(() => buildCombatantInspect(comp, false));
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        {...compLp}
                        onClick={() => {
                          setControlledUnitId(comp.id);
                          setMoveMode('none');
                          centerCameraOn(comp.x, comp.y);
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          isSel
                            ? 'bg-[#D4A24C] text-[#11141B]'
                            : needsSustain
                            ? 'bg-[#E26A66]/20 text-[#F3F4F6] border border-[#E26A66]/50'
                            : 'bg-[#1A1F2B] text-[#F3F4F6] border border-white/10'
                        }`}
                      >
                        {comp.name.split(' ')[0]} {comp.companionKind === 'eidolon' ? 'EID' : needsSustain ? '!Sus' : `${compActs}◆`}
                      </button>
                    );
                  })}
                  {activeCombatant.eidolonFeatureSourceId===DRAGON_EIDOLON&&<button type="button" disabled={!canEidolonDragonBreath(combatants,activeCombatant,turnOwner.id,round,encounter.id)} onClick={handleDragonbloodBreath} className="px-2 py-1 rounded border border-orange-400/40 text-orange-300 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">Dragon Breath (2◆)</button>}
                  {linkedCompanions.some((c) => c.companionKind === 'eidolon') && !turnOwner.actTogetherUsedThisTurn && (
                    <button
                      type="button"
                      onClick={handleActTogether}
                      className="px-2 py-1 rounded bg-[#D4A24C]/20 text-[#E5B85C] text-[10px] font-semibold border border-[#D4A24C]/40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Act Together +1◆
                    </button>
                  )}
                  {linkedCompanions
                    .filter((c) => c.companionKind !== 'eidolon' && (!c.commandedThisTurn||c.purchasedMount&&c.actionsRemaining===0) && !c.matureFreeActionUsed)
                    .map((comp) => (
                      <button
                        key={`cmd-${comp.id}`}
                        type="button"
                        disabled={comp.isSummoned?(!turnOwner||!planSustainSummon(combatants,turnOwner.id,turnOwner.id,comp.id)):ownerActionsRemaining < 1}
                        onClick={() => handleCommandOrSustainMinion(comp)}
                        className="px-2 py-1 rounded bg-[#62C38E]/20 text-[#62C38E] text-[10px] font-semibold border border-[#62C38E]/40 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                      >
                        {comp.commandOutcome&&comp.commandOutcome+' · '}{comp.isSummoned ? 'Sustain' : 'Command'} {comp.name.split(' ')[0]}
                      </button>
                    ))}
                  <MountOrders context={context}/>
                  {ownedArchetypeGrant(turnOwner,'spiritCompanion')&&linkedCompanions.filter(comp=>comp.companionKind==='animal_companion'&&!comp.defeated).map(comp=>{
                    const geometry=boardStrikeGeometry();
                    const active=spiritCompanionBlessed(combatants,comp);
                    const preview=geometry.strike&&previewBasicAction(combatantSnapshot,spiritCompanionRequest('preview:spirit-companion:'+comp.id,turnOwner.id,comp.id),geometry);
                    return <button key={'spirit-'+comp.id} type="button" disabled={active||!preview||preview.route!=='resolver'||!preview.result.allowed}
                      onClick={()=>dispatchBoardTransaction(spiritCompanionRequest('board:spirit-companion:'+(++pilotSequence.current),turnOwner.id,comp.id),boardStrikeGeometry())}
                      className="px-2 py-1 rounded border border-[#E5B85C]/40 text-[#E5B85C] text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">{active?'Spirit blessing active':'Sustain Spirit Companion (1◆)'}</button>;
                  })}
                  {linkedCompanions.filter(comp=>(comp.constructAdvanced||comp.independentFamiliar&&(!comp.mergedFamiliar||comp.medicRank||comp.labAssistant||comp.familiarAid?.length))&&!comp.commandedThisTurn&&!comp.matureFreeActionUsed).map(comp=>{
                    const geometry=boardStrikeGeometry();
                    const request=comp.independentFamiliar?independentFamiliarRequest:autonomousConstructRequest;
                    const preview=geometry.strike&&previewBasicAction(combatantSnapshot,request('preview:autonomous:'+comp.id,turnOwner.id,comp.id),geometry);
                    return <button key={'autonomous-'+comp.id} type="button" disabled={!preview||preview.route!=='resolver'||!preview.result.allowed}
                      onClick={()=>{
                        if(!dispatchBoardTransaction(request('board:autonomous:'+(++pilotSequence.current),turnOwner.id,comp.id),boardStrikeGeometry()))return;
                        setControlledUnitId(comp.id);setMoveMode('none');setShowAdjudicate(false);setActionTab('strikes');centerCameraOn(comp.x,comp.y);
                      }} className="px-2 py-1 rounded border border-[#62C38E]/40 text-[#62C38E] text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">{comp.independentFamiliar?'Independent':'Autonomous'} {comp.name.split(' ')[0]} {comp.independentFamiliar?'(1 action)':'(Stride/Strike)'}</button>;
                  })}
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
                  {linkedCompanions.filter(comp=>comp.commandedThisTurn&&turretEligible(comp)).map(comp=>{
                    const request={id:'preview:turret:'+comp.id,actorId:comp.id,actionId:TURRET_ACTION,targetIds:[]};
                    const geometry=boardStrikeGeometry();
                    const preview=geometry.strike&&previewBasicAction(combatantSnapshot,request,geometry);
                    return <button key={'turret-'+comp.id} type="button" disabled={!preview||preview.route!=='resolver'||!preview.result.allowed}
                      onClick={()=>{if(dispatchBoardTransaction({...request,id:'board:turret:'+(++pilotSequence.current)},boardStrikeGeometry()))setMoveMode('none');}}
                      className="px-2 py-1 rounded border border-white/20 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">{turretActive(comp)?'Retract turret':'Deploy turret'} (1◆)</button>;
                  })}
                  {linkedCompanions.filter(comp=>!comp.mergedFamiliar&&(comp.commandedThisTurn||independentActionActive(comp))&&(comp.companionKind==='familiar'||constructTremorsenseRange(comp,combatants)!==undefined)).map(comp=>{
                    const geometry=boardStrikeGeometry();
                    const preview=geometry.strike&&previewBasicAction(combatantSnapshot,packSeekRequest('preview:construct-seek:'+comp.id,comp.id),geometry);
                    return <button key={'seek-'+comp.id} type="button" disabled={!preview||preview.route!=='resolver'||!preview.result.allowed}
                      onClick={()=>dispatchBoardTransaction(packSeekRequest('board:construct-seek:'+(++pilotSequence.current),comp.id),boardStrikeGeometry())}
                      className="px-2 py-1 rounded border border-white/20 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">Seek {comp.name.split(' ')[0]} (1◆)</button>;
                  })}
                  {linkedCompanions.filter(comp=>comp.commandedThisTurn&&isOwnedConstructInnovation(combatants,turnOwner,comp)).map(comp=>{
                    const geometry=boardStrikeGeometry();
                    const request=geometry.strike&&explodeRequest('preview:construct-explode:'+comp.id,combatantSnapshot.state,comp,geometry.strike);
                    const preview=request&&previewBasicAction(combatantSnapshot,request,geometry);
                    return <button key={'explode-'+comp.id} type="button" disabled={!preview||preview.route!=='resolver'||!preview.result.allowed}
                      onClick={()=>{
                        const g=boardStrikeGeometry();if(!g.strike)return;
                        const live=explodeRequest('board:construct-explode:'+(++pilotSequence.current),combatantSnapshot.state,comp,g.strike);
                        if(window.confirm('Explode: all '+live.targetIds.length+' nearby creatures (including allies) attempt basic Reflex saves. Continue?'))dispatchBoardTransaction(live,g);
                      }} className="px-2 py-1 rounded border border-orange-400/40 text-orange-300 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">Explode {comp.name.split(' ')[0]} (2◆)</button>;
                  })}
                  {combatants.filter(comp=>comp.side==='pc'&&constructSparking(comp)>0).map(comp=>{
                    const geometry=boardStrikeGeometry();
                    const preview=geometry.strike&&previewBasicAction(combatantSnapshot,constructFirstAidRequest('preview:construct-aid:'+comp.id,turnOwner.id,comp.id),geometry);
                    return <button key={'aid-'+comp.id} type="button" disabled={!preview||preview.route!=='resolver'||!preview.result.allowed}
                      onClick={()=>dispatchBoardTransaction(constructFirstAidRequest('board:construct-aid:'+(++pilotSequence.current),turnOwner.id,comp.id),boardStrikeGeometry())}
                      className="px-2 py-1 rounded border border-white/20 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">Stabilize {comp.name} (2◆)</button>;
                  })}
                  {linkedCompanions.filter(comp=>!comp.commandedThisTurn&&!comp.matureFreeActionUsed&&isOwnedConstructInnovation(combatants,turnOwner,comp)).map(comp=>{
                    const geometry=boardStrikeGeometry();
                    const preview=geometry.strike&&previewBasicAction(combatantSnapshot,minionCommandRequest('preview:extended-command:'+comp.id,turnOwner.id,comp.id,true),geometry);
                    return <button key={'extended-'+comp.id} type="button" disabled={!preview||preview.route!=='resolver'||!preview.result.allowed} onClick={()=>handleCommandOrSustainMinion(comp,true)} className="px-2 py-1 rounded bg-[#62C38E]/20 text-[#62C38E] text-[10px] font-semibold border border-[#62C38E]/40 whitespace-nowrap shrink-0 disabled:opacity-40">Command {comp.name.split(' ')[0]} (2◆ → 3◆)</button>;
                  })}
                </div>
              )}
  </>);
}
