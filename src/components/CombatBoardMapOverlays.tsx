import {paidAuraReview} from '../lib/rules/integration/compiledSpellAuras';
import {opposingPolicyForReview,opposingAuraTarget} from '../lib/rules/integration/reviewedOpposingAura';
import {projectBattlefieldTiles} from '../lib/rules/integration/battlefieldObjects';
import type {BoardEffectArea} from '../lib/rules/integration/boardEffectPreview';
import {CombatBoardObjectives} from './CombatBoardObjectives';
import {BoardActionConfirm} from './BoardActionConfirm';
import {reachedText} from '../lib/rules/integration/boardActionPlanning';
import {CombatBoardMovementOverlay} from './CombatBoardMovementOverlay';
import { RotateCcw, X } from 'lucide-react';
import { SkillKey } from '../types/pf2e';
import { tileKey } from '../lib/combatEngine';
import { getEnemyWoundStatus } from '../lib/enemyIntel';
import {bloodMagicChoices,bloodMagicEligible} from '../lib/rules/integration/sorcererBloodMagic';
import { OVERTURE_COMBAT_SKILLS } from '../lib/rules/integration/bardComposition';
import { spellTargetCount, resolveSpellTargetSelection } from '../lib/rules/integration/spellTargetSelection';
import { forceBarrageProjectiles, planProjectileAllocation } from '../lib/rules/integration/spellAllocation';
import { runicWeaponEligible } from '../lib/playerRules';
import { planCastExecution } from '../lib/rules/integration/spellCastResources';
import {CombatFeedPanel} from './CombatFeedPanel';
import type {CombatFeedback} from './useCombatFeedback';
import { SpellTargetPromptIcon } from './CombatVfxLayer';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardMapOverlays({context,effectAreas,feedback}: {context:TacticalBoardViewContext;effectAreas:readonly BoardEffectArea[];feedback:CombatFeedback}) {
  const { spellshapeActive, encounter, inspect, storedCombatants, tileMap, pilotSequence, combatants, round, repositionDraft, setRepositionDraft, repositionAim, repositionChoices, repositionPreview, selectRepositionAim, forcedDraft, moveMode, setMoveMode, chargeDraft, setChargeDraft, runicTargetId, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, objectiveProgress, completedObjectiveIds, onPointerDown, inspectedTile, setInspectedTile, overtureSkill, setOvertureSkill, pendingSpellCast, setPendingSpellCast, bloodMagicSelection, setBloodMagicSelection, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setPendingHeroReroll, battleOutcome, activeCombatant, selectedTarget, boardStrikeGeometry, dispatchBoardTransaction, spellTargetingInfo, spellDraft, castResourcesReady, spellAimTargetId, selectSpellTargetId, abilityDraft, boardAim, selectSpellAim, spellAimReady, confirmSpellAim, movementPreview, drawnPath, canDrawMovement, confirmMovementAim, abilityAimDraft, setAbilityAimDraft, abilityAimReady, confirmAbilityAim, abilityAimPreview, handleAttemptObjective, executeSpellCast, handleTacticalSkill, handleResolveReaction, inspectTileDetail } = context;
  const {mapFocus,mapPresentation}=context;
  return (<>
            {/* BOTTOM-RIM FLOATING OVERLAY STACK: Reactions, Spell Targets, Move Mode, Tile Info, & Non-Blocking Result Toast */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              data-map-control
              className="absolute bottom-1 inset-x-1 z-45 flex flex-col items-center gap-1 pointer-events-none"
            >
              {/* Pending Reaction Prompt */}
              {mapPresentation.showReaction && pendingReaction && (
                <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1F1215]/95 backdrop-blur-md border border-[#E26A66]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl">
                  <div className="text-xs text-[#F3F4F6] min-w-0 flex-1">
                    <strong className="text-[#E5B85C]">Reaction ↺:</strong> {pendingReaction.triggerActionLabel}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {pendingReaction.choices?.length?pendingReaction.choices.map(choice=><button key={choice.reactorId+choice.type} type="button" onClick={()=>handleResolveReaction(true,choice)} className="px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold">{choice.label}</button>):<button type="button" onClick={()=>handleResolveReaction(true)} className="px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer">{pendingReaction.type==='counter_performance'?'Counter Performance':pendingReaction.type==='phase_familiar'?'Phase Familiar':pendingReaction.type==='nimble_dodge'?'Nimble Dodge':pendingReaction.type==='magic_shield_block'?'Block with Shield spell':pendingReaction.type==='shield_block'?'Shield Block':'Champion reaction'}</button>}
                    <button
                      type="button"
                      onClick={() => handleResolveReaction(false)}
                      className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/10 text-xs text-[#F3F4F6] cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              {mapPresentation.showReposition&&repositionDraft&&activeCombatant?.id===repositionDraft.actorId&&selectedTarget?.id===repositionDraft.targetId&&!pendingReaction&&!pendingHeroReroll&&!pendingSpellCast&&(()=>{
                const choices=repositionChoices;
                return <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1D1810]/95 border border-[#D4A24C]/70 px-3 py-2 text-xs text-[#F3F4F6]">
                  <div className="flex justify-between items-center"><strong>Reposition {selectedTarget.name}{repositionDraft.assuranceSkill?' (Assurance)':''}: choose destination</strong><button type="button" onClick={()=>setRepositionDraft(null)} className="px-2 py-1">Cancel</button></div>
                  <p className="text-[11px] text-white/65">Tap a marked square. Dashed destinations require a critical success.</p><details className="text-[11px]"><summary>Destination list ({choices.length})</summary><div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">{choices.map(p=><button key={tileKey(p.x,p.y)} type="button" onClick={()=>selectRepositionAim(tileKey(p.x,p.y))} aria-pressed={repositionAim===tileKey(p.x,p.y)} className={'px-2 py-1 rounded border border-[#D4A24C]/70 '+(repositionAim===tileKey(p.x,p.y)?'bg-[#D4A24C]/30':'')}>({p.x+1}, {p.y+1}) · {p.distanceFt} ft</button>)}{!choices.length&&<span>No legal destinations within reach.</span>}</div></details>
                  {forcedDraft&&<BoardActionConfirm draft={forcedDraft} onConfirm={()=>{if(repositionPreview&&forcedDraft.ready)handleTacticalSkill('reposition',tileKey(repositionPreview.x,repositionPreview.y),false,false,repositionDraft.assuranceSkill);}} verb="Confirm Reposition"/>}
                </div>;})()}
              {/* Pending Hero Point Reroll */}
              {mapPresentation.showFortune && pendingHeroReroll && (
                <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1D1810]/95 backdrop-blur-md border border-[#D4A24C]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl">
                  <div className="text-xs text-[#F3F4F6] flex-1 basis-52">
                    <strong className="text-[#E5B85C]">{pendingHeroReroll.guidance?'Reaction:':'Fortune choice:'}</strong> {pendingHeroReroll.pcName}{pendingHeroReroll.guidance==='secret'
                      ?` failed a secret check (${pendingHeroReroll.label}).`
                      :` rolled ${pendingHeroReroll.previousTotal} (d20=${pendingHeroReroll.previousNat}) on ${pendingHeroReroll.label} and failed (DC ${pendingHeroReroll.dc}).`}{' '}
                    {pendingHeroReroll.guidance?'Guidance would turn this result. Use it or keep the result.':'Choose one reroll or keep the result.'}
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {pendingHeroReroll.luckOptions?.map(choice=><button key={choice.name} type="button" onClick={()=>{setPendingHeroReroll(null);choice.onUse();}} className="px-3 py-1.5 rounded-md bg-[#62C38E]/20 border border-[#62C38E]/50 text-xs">{choice.name}</button>)}
                    {pendingHeroReroll.heroAvailable!==false&&<button
                      type="button"
                      onClick={() => {
                        const fn = pendingHeroReroll.onReroll;
                        setPendingHeroReroll(null);
                        fn();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Hero Point</span>
                    </button>}
                    <button
                      type="button"
                      onClick={() => {
                        const keep = pendingHeroReroll.onKeep;
                        setPendingHeroReroll(null);
                        keep?.();
                      }}
                      className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/10 text-xs text-[#F3F4F6] cursor-pointer"
                    >
                      Keep
                    </button>
                  </div>
                </div>
              )}

              {/* Interactive Spell Target Picker (Docked right at bottom rim of map — zero scrolling!) */}
              {mapFocus==='spell' && pendingSpellCast && activeCombatant && (
                <div className="pointer-events-auto w-full max-w-[520px] rounded-lg bg-[#1A160E]/95 backdrop-blur-md border border-[#F5C563]/75 px-2 py-1 space-y-0.5 shadow-xl max-h-[45%] overflow-y-auto">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 min-w-0">
                      <SpellTargetPromptIcon className="w-3.5 h-3.5 text-[#F5C563] shrink-0" />
                      <span className="truncate">
                        <strong className="text-[#F5C563]">{pendingSpellCast.spell.name}</strong> ({pendingSpellCast.actionCost}◆
                        {spellTargetingInfo.shapeLabel ? ` · ${spellTargetingInfo.shapeLabel}` : ` · ${spellTargetingInfo.effectiveRangeFt}ft`}) —{' '}
                        {pendingSpellCast.spell.targetType === 'aoeCone' || pendingSpellCast.spell.targetType === 'aoeLine'
                          ? 'Drag or tap to aim'
                          : spellTargetingInfo.mode === 'tile'
                          ? 'Drag or tap to aim'
                          : spellTargetingInfo.mode==='fixed'?'Review effect':'Choose target'}
                        {spellTargetingInfo.previewCells.size > 0 && pendingSpellCast.spell.targetType !== 'self' && (
                          <span className="ml-1.5 font-mono text-[11px] tabular-nums">
                            ({spellTargetingInfo.previewEnemyCount} foe{spellTargetingInfo.previewEnemyCount === 1 ? '' : 's'}
                            {spellTargetingInfo.previewAllyCount > 0 && (
                              <span className="text-[#FCA5A5]"> · {spellTargetingInfo.previewAllyCount} allied in area</span>
                            )}
                            )
                          </span>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingSpellCast(null);
                        setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);castChoiceRef.current=null;
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-[#F3F4F6] shrink-0 cursor-pointer"
                    >
                      <X className="w-3 h-3" /> Cancel
                    </button>
                  </div>
                  {spellTargetingInfo.courier&&!spellshapeActive&&!bloodMagicSelection&&(
                    <button type="button" aria-pressed={!!pendingSpellCast.deliveryId}
                      onClick={()=>setPendingSpellCast({...pendingSpellCast,deliveryId:pendingSpellCast.deliveryId?undefined:spellTargetingInfo.courier?.id})}
                      className="rounded border border-[#D4A24C]/60 px-2 py-2 text-xs text-[#F5C563] aria-pressed:bg-[#D4A24C] aria-pressed:text-black">
                      {pendingSpellCast.deliveryId?'✓ ':''}Spell Delivery · {spellTargetingInfo.courier.name} · Stride and touch (2◆)
                    </button>
                  )}
                  {(()=>{const selection=castChoiceRef.current;if(!selection)return null;const plan=planCastExecution(activeCombatant,{...selection,actionCost:pendingSpellCast.actionCost});if(!plan.ok)return null;const cast={spell:plan.spell,castKind:plan.option.kind,casterIndex:plan.option.casterIndex};if(!bloodMagicEligible(activeCombatant,cast))return null;const choices=bloodMagicChoices(activeCombatant,cast);return <label className="block text-xs text-[#F5C563]">Blood Magic <select className="bg-[#11141B] text-[#F3F4F6]" value={bloodMagicSelection} onChange={e=>setBloodMagicSelection(e.target.value)}><option value="">Resolve manually</option>{choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>;})()}
                  {pendingSpellCast.spell.name.toLowerCase()==='uplifting overture'&&<label className="flex items-center gap-2 text-xs text-[#FDE68A]">Choose skill before tapping an ally <select value={overtureSkill??''} onChange={e=>setOvertureSkill((e.target.value||undefined) as SkillKey|undefined)} className="bg-[#11141B] border border-white/15 rounded p-1"><option value="">Choose</option>{OVERTURE_COMBAT_SKILLS.map(sk=><option key={sk} value={sk}>{sk}</option>)}</select></label>}
                  {runicTargetId&&(()=>{const target=combatants.find(c=>c.id===runicTargetId);return target?<div className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Choose {target.name}'s weapon: {target.weapons.filter(runicWeaponEligible).map(w=><button key={w.id} type="button" disabled={!castResourcesReady} className="px-2 py-1 rounded border border-[#62C38E] disabled:opacity-35" onClick={()=>executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,target,{x:target.x,y:target.y},{weaponId:w.id})}>Cast on {w.name}</button>)}</div>:null;})()}
                  {(()=>{const projectileRule=forceBarrageProjectiles(pendingSpellCast.spell,activeCombatant.level,pendingSpellCast.actionCost);if(!projectileRule)return null;
                    const first=combatants.find(c=>c.id===multiSpellTargetIds[0]);
                    const confirmed=planProjectileAllocation(projectileRule,activeCombatant,multiSpellTargetIds,combatants,spellTargetingInfo.effectiveRangeFt,encounter,tileMap);
                    return <div className="flex flex-wrap gap-1 items-center text-xs text-[#FDE68A]">
                      <span>Allocate {projectileRule.count} shards ({multiSpellTargetIds.length} assigned) · Tap to add.</span>
                      {Array.from(new Set(multiSpellTargetIds)).map(id=><button key={id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]" onClick={()=>setMultiSpellTargetIds(prev=>{const next=[...prev];const i=next.lastIndexOf(id);if(i>=0)next.splice(i,1);return next;})}>{combatants.find(c=>c.id===id)?.name??id} ×{multiSpellTargetIds.filter(x=>x===id).length} (−1)</button>)}
                      <button type="button" disabled={!castResourcesReady||!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds});}}>Cast allocated shards</button>
                    </div>;})()}
                  {(()=>{const countRule=spellTargetCount(pendingSpellCast.spell);if(!countRule)return null;
                    const first=combatants.find(c=>c.id===multiSpellTargetIds[0]);
                    const confirmed=resolveSpellTargetSelection(activeCombatant,pendingSpellCast.spell,multiSpellTargetIds,combatants,spellTargetingInfo.effectiveRangeFt,encounter,tileMap);
                    return <div className="flex flex-wrap gap-1 text-xs text-[#FDE68A] items-center">
                      <span>Choose {countRule.min===countRule.max?countRule.max:countRule.min+'–'+countRule.max} targets ({multiSpellTargetIds.length} selected).</span>
                      {multiSpellTargetIds.map(id=><button key={id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]" onClick={()=>setMultiSpellTargetIds(prev=>prev.filter(x=>x!==id))}>{combatants.find(c=>c.id===id)?.name??id} ×</button>)}
                      {pendingSpellCast.spell.name.toLowerCase()==='enlarge'&&pendingSpellCast.spell.rank>=6?(['Large','Huge'] as const).map(sizeMode=><button key={sizeMode} type="button" disabled={!castResourcesReady||!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds,sizeMode});}}>Grow to {sizeMode}</button>):<button type="button" disabled={!castResourcesReady||!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds});}}>Cast on selected</button>}
                    </div>;})()}
                  {spellDraft&&(runicTargetId||forceBarrageProjectiles(pendingSpellCast.spell,activeCombatant.level,pendingSpellCast.actionCost)||(!pendingSpellCast.spell.manualOnly&&spellTargetCount(pendingSpellCast.spell)))&&<span className="text-[11px] text-[#D1D5DB]">{spellDraft.resource??'No additional resource'}{spellDraft.issue&&' · '+spellDraft.issue}</span>}
                  {spellDraft&&!runicTargetId&&!forceBarrageProjectiles(pendingSpellCast.spell,activeCombatant.level,pendingSpellCast.actionCost)&&(pendingSpellCast.spell.manualOnly||!spellTargetCount(pendingSpellCast.spell))&&<BoardActionConfirm draft={spellDraft} onConfirm={confirmSpellAim} verb={context.multiAreaProgress&&context.multiAreaProgress.confirmed+1<context.multiAreaProgress.total?'Confirm area':'Confirm cast'}/>}
                  {(()=>{const review=paidAuraReview(pendingSpellCast.spell),policy=review&&opposingPolicyForReview(review);
                    if(!review||!policy||!castChoiceRef.current||spellshapeActive||context.reachSpellActive||context.widenSpellActive||bloodMagicSelection)return null;
                    const value={snapshot:context.combatantSnapshot,authority:context.reviewedAuras};
                    const tiles=projectBattlefieldTiles(encounter,value.snapshot.receipts,value.snapshot.state,tileMap);
                    const targets=value.authority.applications.flatMap(e=>{
                      const target=opposingAuraTarget(value,activeCombatant,e.application.groupId,review.definition.radiusFt,tiles,policy),origin=target&&combatants.find(a=>a.id===target.originId);
                      return target&&origin&&context.canSeeTarget(activeCombatant,origin)?[{target,origin}]:[];
                    });
                    return targets.length?<div className="flex flex-wrap gap-1 text-xs text-[#F5C563]">{targets.map(({target,origin})=><button type="button" key={target.groupId} disabled={!castResourcesReady} className="rounded border border-[#E5B85C] px-2 py-1 disabled:opacity-40" onClick={()=>executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,null,null,{counteractGroupId:target.groupId})}>Counteract Bane · {origin.name}</button>)}</div>:null;
                  })()}
                  {context.areaExclusionLimit>0&&<div className="flex flex-wrap gap-1 items-center text-xs text-[#F5C563]"><span>Selective Energy · Exclude up to {context.areaExclusionLimit} ({context.areaExcludedIds.length} selected). Tap a creature to toggle.</span>{context.areaExclusionCandidates.map(c=><button type="button" key={c.id} aria-pressed={context.areaExcludedIds.includes(c.id)} disabled={!context.castResourcesReady||!context.areaExcludedIds.includes(c.id)&&context.areaExcludedIds.length>=context.areaExclusionLimit} className="rounded border border-[#E5B85C] px-2 py-1 aria-pressed:bg-[#E5B85C] aria-pressed:text-black disabled:opacity-40" onClick={()=>context.toggleAreaExclusion(c.id)}>{c.name}{context.areaExcludedIds.includes(c.id)?' (excluded)':''}</button>)}</div>}
                  {context.multiAreaProgress&&<div className="flex items-center gap-2 text-xs text-[#F5C563]"><span>Area {context.multiAreaProgress.confirmed+1} of {context.multiAreaProgress.total} · {context.multiAreaProgress.group} · Tap or drag to aim.</span>{context.multiAreaProgress.confirmed>0&&<button type="button" className="px-2 py-1 rounded border border-[#E5B85C]" onClick={context.undoMultiArea}>Undo area</button>}{context.multiAreaProgress.canFinish&&<button type="button" disabled={!castResourcesReady} className="px-2 py-1 rounded border border-[#E5B85C]" onClick={context.finishMultiArea}>Cast confirmed areas</button>}</div>}
                  {pendingSpellCast.spell.areaSquare?null:spellTargetingInfo.validTargets.length > 0 ? (
                    <details className="text-[10px] text-[#D1D5DB]"><summary>Targets ({spellTargetingInfo.validTargets.length})</summary><div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                      {spellTargetingInfo.validTargets.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            spellTargetingInfo.mode==='tile'?selectSpellAim(t.x,t.y):selectSpellTargetId(t.id)
                          }
                          className={`px-2.5 py-1 min-h-[40px] rounded text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                            (multiSpellTargetIds.includes(t.id)||spellAimTargetId===t.id||(spellTargetingInfo.mode==='tile'&&boardAim?.x===t.x&&boardAim?.y===t.y))
                              ? 'bg-[#F5C563] text-[#11141B] border-[#F5C563]'
                              : spellTargetingInfo.mode === 'ally'
                              ? 'bg-[#62C38E]/20 hover:bg-[#62C38E] hover:text-[#11141B] border-[#62C38E]/60 text-[#86EFAC]'
                              : 'bg-[#D4A24C]/25 hover:bg-[#F5C563] hover:text-[#11141B] border-[#F5C563]/65 text-[#FDE68A]'
                          }`}
                        >
                          {t.name} (
                          {t.side === 'enemy' ? getEnemyWoundStatus(t).label : `${t.currentHp}/${t.maxHp}`})
                        </button>
                      ))}
                    </div></details>
                  ) : (
                    spellTargetingInfo.mode !== 'tile' && spellTargetingInfo.mode !== 'fixed' && (
                      <div className="text-[11px] text-[#FCA5A5]">
                        No valid targets within {spellTargetingInfo.effectiveRangeFt} ft &amp; line of sight.
                      </div>
                    )
                  )}
                </div>
              )}

              {mapFocus==='ability'&&abilityAimDraft&&<div className="pointer-events-auto rounded-lg border border-[#F5C563]/75 bg-[#1A160E]/95 p-2 text-xs flex flex-wrap gap-2 items-center">
                <strong>{abilityDraft?.label}{context.areaAim?.around?' · surrounds you':context.areaAim?.pickable?' · Choose target':' · Tap or drag to aim'}</strong>
                {context.areaAim&&<span className="w-full text-[#D1D5DB]">{context.areaAim.summary}</span>}
                {abilityDraft&&!abilityDraft.issue&&!(context.areaAim?.sustain&&!context.areaAim.sustain.choice.asks)&&<span>{reachedText(combatants,activeCombatant,abilityDraft.targetIds??[])}</span>}
                {!!context.areaAim?.pickable?.length&&<details className="w-full text-[10px] text-[#D1D5DB]"><summary>Targets ({context.areaAim.pickable.length})</summary><div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">{context.areaAim.pickable.map(id=>{const t=combatants.find(c=>c.id===id);return t&&<button key={id} type="button" aria-pressed={context.areaAim?.targetIds.includes(id)} onClick={()=>context.selectAbilityAim(t.x,t.y,id)} className="px-2.5 py-1 min-h-[40px] rounded text-[11px] font-semibold border border-[#F5C563]/65 text-[#FDE68A] whitespace-nowrap shrink-0 aria-pressed:bg-[#F5C563] aria-pressed:text-[#11141B]">{t.name} ({t.side==='enemy'?getEnemyWoundStatus(t).label:t.currentHp+'/'+t.maxHp})</button>;})}</div></details>}
                {context.areaAim?.canFixFirst&&<button type="button" onClick={()=>setAbilityAimDraft({...abilityAimDraft,first:abilityAimDraft.aim??undefined,aim:null})} className="px-2 py-2 rounded bg-white/10">{abilityAimDraft.ability?.kind==='tandem-move'?'Fix this square':'Fix this cone'}</button>}
                {!!abilityAimDraft.path?.length&&<button type="button" onClick={()=>setAbilityAimDraft({...abilityAimDraft,path:[],aim:null})} className="px-2 py-2 rounded bg-white/10">Redraw path</button>}
                {abilityDraft&&<BoardActionConfirm draft={abilityDraft} onConfirm={confirmAbilityAim} verb="Confirm ability"/>}
                <button type="button" onClick={()=>setAbilityAimDraft(null)} className="px-2 py-2 rounded bg-white/10">Cancel</button>
              </div>}
              {mapPresentation.showMovement&&<CombatBoardMovementOverlay context={context}/>}

              {/* Compact Inspected Tile Chip */}
              {mapPresentation.showSecondary && inspectedTile && (() => {
                const detail = inspectTileDetail(inspectedTile.x, inspectedTile.y);
                const areas=effectAreas.filter(a=>a.cells.includes(tileKey(inspectedTile.x,inspectedTile.y)));
                return (
                  <div className="pointer-events-auto w-full max-w-[440px] rounded-lg bg-[#11141B]/92 backdrop-blur-md border border-[#D4A24C]/50 px-2 py-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] shadow-lg">
                    <button
                      type="button"
                      onClick={() => inspect(detail)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="font-semibold text-[#E5B85C]">{detail.title}</span>{' '}
                      <span className="text-[#9CA3AF] font-mono">({inspectedTile.x},{inspectedTile.y})</span>{' '}
                      <span className="text-[#D1D5DB]">— {detail.sections[0]?.body.split('\n')[0]}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedTile(null)}
                      className="p-1 rounded bg-white/5 hover:bg-white/10 text-[#9CA3AF] shrink-0 cursor-pointer"
                      title="Close"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    {!!areas.length&&<details className="basis-full text-[#C4B5FD]"><summary>Effects here ({areas.length})</summary><div className="max-h-20 overflow-auto space-y-1">{areas.map(a=><div key={a.id}>{a.label} · {a.radiusFt} ft{a.sourceName?' · '+a.sourceName:''}{a.duration?' · '+a.duration:''}</div>)}</div></details>}
                  </div>
                );
              })()}

              <CombatBoardObjectives context={context}/>

              {(!mapPresentation.aiming||feedback.latestRefused)&&<CombatFeedPanel context={context} feedback={feedback}/>}
            </div>
  </>);
}
