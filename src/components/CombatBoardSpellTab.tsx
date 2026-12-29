import {deliverySpellEligible} from '../lib/rules/integration/weaponDeliveredSave';
import {ownsSpellshape} from '../lib/rules/spellcasting/wizardSpellshape';
import {energyShiftLabel} from '../lib/rules/spellcasting/spellEnergy';
import {SupportDot} from './SupportMark';
import {changeOrdinaryHeldItem} from '../lib/combatCarriedItems';
import {ImpulseCards} from './ImpulseCards';
import {GustingSpellControls} from './GustingSpellControls';
import {DirectGustingSpellControls} from './DirectGustingSpellControls';
import {NecromancerThrallActions} from './NecromancerThrallActions';
import {useState} from 'react';
import {isForceFling,forceFlingChoices} from '../lib/rules/integration/magusForceFling';
import {casterWeaponChoices} from '../lib/rules/integration/weaponStrikeProgram';
import {isThunderousStrike,thunderousStrikeChoices} from '../lib/rules/integration/magusThunderousStrike';
import {isSpinningStaff,spinningStaffChoices} from '../lib/rules/integration/magusSpinningStaff';
import {isInnerUpheaval,innerUpheavalChoices} from '../lib/rules/integration/monkInnerUpheaval';
import {isDimensionalAssault,dimensionalAssaultDestinations} from '../lib/rules/integration/magusDimensionalAssault';
import {isShieldingStrike,shieldingStrikeChoices} from '../lib/rules/integration/magusShieldingStrike';
import {battleFormChoices} from '../lib/rules/integration/battleFormState';
import {effectChoices} from '../lib/rules/effects/compiledEffects';
import {primitiveCastChoices,namesPrimitiveFoe,requiresPrimitiveCastChoice,requiresPrimitiveSecondaryRecipient,requiresPrimitiveCasterWeaponChoice,requiresPrimitiveDirectionChoice} from '../lib/compendium/primitiveSpellDisplay';
import { extendsBoost } from '../lib/rules/integration/spellshapes';
import { supportsFortissimo, supportsLingeringComposition } from '../lib/rules/integration/bardComposition';
import {eligibleSpellstrike} from '../lib/playerRules';
import {attackResponseSpellOf,reactionSpellOf} from '../lib/compendium/reactionSpells';
import { heightenSpell, slotSummary } from '../lib/spellcasting';
import {availableCastCosts} from '../lib/rules/integration/spellCastVariants';
import { CombatActionFilter, PinButton } from './CombatActionFilter';
import {
  buildSpellInspect,
} from './InspectOverlay';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardSpellTab({context}: {context:TacticalBoardViewContext}) {
  const { longPressProps, actionTab, reachSpellActive, spellstrikeTarget, setSpellstrikeTarget, pendingSpellCast, castRankChoice, setCastRankChoice, castChoiceRef, spellQuery, setSpellQuery, activeCombatant, combatants, canPay, dispatchEquipment, initiateSpellCast, executeSpellCast, castOptions, pinnedSet, togglePin, spellRanksPresent, visibleCasts, impulses, visibleImpulses } = context;
  const [programChoices,setProgramChoices]=useState<Record<string,string>>({});
  if(!activeCombatant)return null;
  return (<>
                        {/* TAB: Spells & Focus (Compact 1-row cards; hold any spell for full description!) */}
                        {actionTab === 'spells' && (
                          <div className="space-y-1.5">
                            <NecromancerThrallActions context={context}/>
                            <GustingSpellControls key={activeCombatant.id} context={context}/>
                            <DirectGustingSpellControls key={'direct:'+activeCombatant.id} context={context}/>
                            {spellstrikeTarget?.actorId===activeCombatant.id&&<div className="flex justify-between items-center bg-[#243024] rounded p-2 text-xs text-[#86EFAC]">{spellstrikeTarget.mode==='swipe'?'Choose a spell for Spell Swipe (3◆)':spellstrikeTarget.mode==='expanded'?'Choose an area spell for Expansive Spellstrike (2◆)':'Choose a spell attack for Spellstrike (2◆)'}<button type="button" className="px-2 py-1 bg-white/10 rounded" onClick={()=>setSpellstrikeTarget(null)}>Cancel</button></div>}
                            {castOptions.length + (spellstrikeTarget ? 0 : impulses.length) > 5 && (
                              <CombatActionFilter
                                query={spellQuery}
                                onChange={setSpellQuery}
                                actionKeys={['1', '2', '3', 'r', 'v']}
                                ranks={spellRanksPresent}
                                shown={visibleCasts.length + (spellstrikeTarget ? 0 : visibleImpulses.length)}
                                total={castOptions.length + (spellstrikeTarget ? 0 : impulses.length)}
                                placeholder={impulses.length ? 'Search spells & impulses' : 'Search spells'}
                              />
                            )}
                            {!spellstrikeTarget&&<ImpulseCards context={context}/>}
                            {(activeCombatant.spellcasters ?? []).some((sc) => sc.castingType !== 'innate' && Object.keys(sc.slotsMax ?? {}).length > 0) && (
                              <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-[#9CA3AF]">
                                {(activeCombatant.spellcasters ?? []).map((sc, i) =>
                                  sc.castingType === 'innate' ? null : (
                                    <span key={i} className="inline-flex items-center gap-1">
                                      <span className="text-[#B4BAC6]">{sc.castingType === 'prepared' ? 'Prepared' : 'Spontaneous'}:</span>
                                      {slotSummary(sc).map((r) => (
                                        <span key={r.rank} className={`tabular-nums ${r.free === 0 ? 'text-[#6B7280] line-through' : ''}`}>
                                          R{r.rank} {r.free}/{r.max}
                                        </span>
                                      ))}
                                    </span>
                                  )
                                )}
                                {(activeCombatant.focusPointsMax ?? 0) > 0 && (
                                  <span className="tabular-nums">Focus {activeCombatant.focusPointsCurrent ?? 0}/{activeCombatant.focusPointsMax}</span>
                                )}
                                {activeCombatant.daily?.staff && (
                                  <span className="tabular-nums">
                                    {activeCombatant.daily.staff.name}: {activeCombatant.daily.staff.charges}/{activeCombatant.daily.staff.maxCharges} charges
                                  </span>
                                )}
                              </div>
                            )}
                            {castOptions.length === 0 ? impulses.length > 0 ? null : (
                              <p className="text-xs text-[#9CA3AF]">No spells prepared or known for this character.</p>
                            ) : visibleCasts.length === 0 ? visibleImpulses.length > 0 ? null : (
                              <p className="text-xs text-[#9CA3AF]">No spells match these filters.</p>
                            ) : (
                              visibleCasts.filter(opt=>opt.spell.publishedSpellSourceId!=='spells:1JaRoJvlf8EPvnnD'&&(!spellstrikeTarget||(spellstrikeTarget.mode?deliverySpellEligible(opt,activeCombatant,spellstrikeTarget.mode):eligibleSpellstrike(opt)))).map((opt) => {
                                const chosenRank = castRankChoice[opt.key] ?? opt.defaultRank ?? undefined;
                                const sp=chosenRank!==undefined&&chosenRank!==opt.spell.rank?heightenSpell(opt.spell,chosenRank):opt.spell;
                                const secondary=requiresPrimitiveSecondaryRecipient(sp);
                                const shielding=isShieldingStrike(sp),dimensional=isDimensionalAssault(sp),spinning=isSpinningStaff(sp),upheaval=isInnerUpheaval(sp),thunderous=isThunderousStrike(sp),fling=isForceFling(sp),hurled=requiresPrimitiveCasterWeaponChoice(sp),pushChoice=requiresPrimitiveDirectionChoice(sp),forms=!!battleFormChoices(sp),benefits=!!effectChoices(sp.compiledEffect);
                                const g=dimensional||spinning||thunderous||fling?context.boardStrikeGeometry().strike:undefined;
                                const choiceOptions=upheaval?innerUpheavalChoices(activeCombatant,context.selectedTarget??undefined,context.boardStrikeGeometry().strike?.turnOwnerId):hurled?casterWeaponChoices(activeCombatant,sp):fling?(g&&context.selectedTarget?forceFlingChoices(activeCombatant,context.selectedTarget,g):[]):thunderous?(g&&context.selectedTarget?thunderousStrikeChoices(activeCombatant,context.selectedTarget,combatants,g):[]):spinning?(g&&context.selectedTarget?spinningStaffChoices(activeCombatant,context.selectedTarget,combatants,g):[]):dimensional?(g&&context.selectedTarget?dimensionalAssaultDestinations(activeCombatant,context.selectedTarget,sp,combatants,g):[]):shielding?shieldingStrikeChoices(activeCombatant,combatants):namesPrimitiveFoe(sp)?combatants.filter(c=>c.side==='enemy'&&!c.defeated).map(c=>({key:c.id,sourceLabel:c.name})):secondary?combatants.filter(c=>c.side===activeCombatant.side&&!c.defeated&&!c.masterCombatantId).map(c=>({key:c.id,sourceLabel:c.name})):primitiveCastChoices(sp,activeCombatant.level),choiceKey=JSON.stringify([activeCombatant.id,opt.key,sp.rank]);
                                const programChoice=programChoices[choiceKey];
                                const choiceReady=!!spellstrikeTarget?.mode||(!upheaval&&!hurled&&!fling&&!thunderous&&!spinning&&!dimensional&&!shielding&&!requiresPrimitiveCastChoice(sp)&&!secondary)||!!choiceOptions?.some(c=>c.key===programChoice);
                                const isVar=sp.actions==='variable';
                                const castCosts=availableCastCosts(sp,activeCombatant.level);
                                const spLp = longPressProps(() => buildSpellInspect(sp));
                                const chosen = opt.ranks.find((r) => r.rank === chosenRank);
                                const baseRank = opt.ranks[0]?.rank ?? opt.spell.rank;
                                const isHeightenedChoice = chosenRank !== undefined && chosenRank > baseRank;
                                const canCast = opt.ranks.length ? (chosen?.free ?? 0) > 0 : opt.usable;
                                const cantripRank = Math.max(1, Math.ceil(activeCombatant.level / 2));
                                const badge =
                                  opt.bondedRecall ? `R${opt.defaultRank} · ${activeCombatant.daily?.arcaneBond?.familiarId?'Drain Familiar':'Drain Bonded Item'}` :
                                  opt.extraSlotSource ? `R${opt.defaultRank} · Bonus slot · ${opt.remaining} left` :
                                  opt.psiAmp ? `${opt.ampFeat ?? 'Amp'} · R${cantripRank} · ${opt.remaining} FP` : opt.kind === 'cantrip'
                                    ? `C · R${cantripRank}`
                                    : opt.kind === 'focus'
                                    ? `Focus · R${sp.rank}`
                                    : opt.kind === 'innate'
                                    ? (opt.remaining===Infinity?'Innate · manual uses':`Innate · ${opt.remaining} left`)
                                    : opt.kind === 'scroll'
                                    ? `Scroll · ${opt.remaining} left${opt.usable?'':' · Draw first'}`
                                    : opt.kind === 'wand'
                                    ? `Wand · ${opt.remaining?opt.usable?'1 today':'Draw first':'Used today'}`
                                    : opt.kind === 'item'
                                    ? `Item · Activate ${opt.spell.itemActivation?.activationName ?? ''}`
                                    : opt.kind === 'repeat'
                                    ? opt.spell.sustainedRepeat?.ownTraits ? 'Repeat the attack' : 'Sustain to repeat'
                                    : opt.kind === 'staff'
                                    ? `Staff${opt.staffCost ? ` · ${opt.staffCost} ch` : ''}`
                                    : opt.kind === 'prepared'
                                    ? `R${opt.defaultRank} · ${opt.remaining}/${opt.prepared} ${opt.preparedPool === 'divine-font' ? 'font' : opt.preparedPool === 'curriculum' ? 'curriculum' : 'prep'}`
                                    : `R${chosenRank}${isHeightenedChoice ? ' ↑' : ''} · ${chosen?.free ?? 0} slot${(chosen?.free ?? 0) === 1 ? '' : 's'}`;
                                // A scroll or wand still in the pack is drawn from here.
                                const stowedSource=opt.usable||opt.remaining<1?undefined:activeCombatant.carriedItems?.find(i=>!activeCombatant.heldItemHands?.[i.id]&&(opt.scrollItemId?i.consumableId===opt.scrollItemId:opt.wandItemId===i.id));
                                const isPending = pendingSpellCast?.spell.name === sp.name;
                                return (
                                  <div
                                    key={opt.key}
                                    {...spLp}
                                    className={`px-2 py-1.5 rounded-lg bg-[#11141B] border border-white/10 text-xs flex flex-wrap items-center justify-between gap-1.5 ${
                                      opt.usable ? '' : 'opacity-50'
                                    }`}
                                  >
                                    <PinButton pinned={pinnedSet.has(`spell:${sp.name}`)} onToggle={() => togglePin(`spell:${sp.name}`)} />
                                    <div className="min-w-[140px] flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-semibold text-[#F3F4F6] truncate"><SupportDot kind="spell" name={sp.name}/> {sp.name}{energyShiftLabel(sp)}</span>
                                        {sp.manualOnly && <span className="text-[10px] text-[#E5B85C]">Manual</span>}
                                        {opt.isSignature && <span className="text-[10px] text-[#E5B85C]" title="Signature spell">✦</span>}
                                        <span className="text-[10px] font-mono text-[#E5B85C] shrink-0">{badge}</span>
                                      </div>
                                      <div className="text-[10px] text-[#9CA3AF] truncate">{sp.description}</div>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto shrink-0 max-w-full">
                                    {opt.ranks.length > 1 && (
                                      <label
                                        onClick={(e) => e.stopPropagation()}
                                        title="Cast from a higher slot to heighten"
                                        className="inline-flex items-center gap-1 text-[10px] text-[#9CA3AF] shrink-0"
                                      >
                                        <span className={isHeightenedChoice ? 'text-[#E5B85C] font-medium' : ''}>{isHeightenedChoice ? 'Heighten' : 'Rank'}</span>
                                        <select
                                          aria-label={`Cast rank for ${sp.name}`}
                                          value={chosenRank}
                                          onChange={(e) => setCastRankChoice((prev) => ({ ...prev, [opt.key]: Number(e.target.value) }))}
                                          className="px-1.5 py-1 min-h-[36px] rounded bg-[#1A1F2B] border border-[#E5B85C]/40 text-[11px] text-[#F3F4F6] tabular-nums"
                                        >
                                          {opt.ranks.map((r) => (
                                            <option key={r.rank} value={r.rank} disabled={r.free === 0}>
                                              R{r.rank}{r.rank > baseRank ? ' ↑' : ''} ({r.free})
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                    )}
                                    {!spellstrikeTarget&&supportsLingeringComposition(sp)&&castOptions.some(o=>o.kind==='focus'&&o.spell.name.toLowerCase()==='lingering composition'&&o.usable)&&(
                                      <button type="button" disabled={!canCast||!canPay(activeCombatant,1)||activeCombatant.compositionUsedThisTurn||reachSpellActive} className="px-2 py-1 min-h-[34px] text-[10px] rounded border border-[#E5B85C] text-[#E5B85C] disabled:opacity-35" onClick={()=>{castChoiceRef.current={actorId:activeCombatant.id,optionKey:opt.key,rank:opt.spell.rank};executeSpellCast(opt.spell,1,null,null,{lingering:true});}}>Lingering + Cast</button>
                                    )}
                                    {!spellstrikeTarget&&supportsLingeringComposition(sp)&&ownsSpellshape(activeCombatant,'Harmonize')&&(
                                      <button type="button" disabled={!canCast||!canPay(activeCombatant,2)||activeCombatant.compositionUsedThisTurn||reachSpellActive} className="px-2 py-1 min-h-[34px] text-[10px] rounded border border-[#E5B85C] text-[#E5B85C] disabled:opacity-35" onClick={()=>{castChoiceRef.current={actorId:activeCombatant.id,optionKey:opt.key,rank:opt.spell.rank};executeSpellCast(opt.spell,1,null,null,{harmonize:true});}}>Harmonize + Cast</button>
                                    )}
                                    {!spellstrikeTarget&&supportsFortissimo(sp)&&castOptions.some(o=>o.kind==='focus'&&o.spell.name.toLowerCase()==='fortissimo composition'&&o.usable)&&(
                                      <button type="button" disabled={!canCast||!canPay(activeCombatant,1)||activeCombatant.compositionUsedThisTurn||reachSpellActive} className="px-2 py-1 min-h-[34px] text-[10px] rounded border border-[#E5B85C] text-[#E5B85C] disabled:opacity-35" onClick={()=>{castChoiceRef.current={actorId:activeCombatant.id,optionKey:opt.key,rank:opt.spell.rank};executeSpellCast(opt.spell,1,null,null,{fortissimo:true});}}>Fortissimo + Cast</button>
                                    )}
                                    {extendsBoost(sp)&&castOptions.some(o=>o.kind==='focus'&&o.spell.name==='Extend Boost'&&o.usable)&&(
                                      <button type="button" disabled={!canCast||!canPay(activeCombatant,1)||reachSpellActive} className="px-2 py-1 min-h-[34px] text-[10px] rounded border border-[#E5B85C] text-[#E5B85C] disabled:opacity-35" onClick={()=>{castChoiceRef.current={actorId:activeCombatant.id,optionKey:opt.key,rank:opt.spell.rank};executeSpellCast(opt.spell,1,null,null,{extendBoost:true});}}>Extend Boost + Cast</button>
                                    )}
                                    {!spellstrikeTarget?.mode&&choiceOptions&&<select aria-label={namesPrimitiveFoe(sp)?"Enemy warded against":secondary?"Healing recipient":"Spell effect choice"} value={programChoice??''} onChange={e=>setProgramChoices(prev=>({...prev,[choiceKey]:e.target.value}))} className="min-w-[120px] max-w-full sm:max-w-[180px] min-h-[36px] rounded bg-[#1A1F2B] border border-white/15 text-[11px] text-[#F3F4F6]">
                                      <option value="">{fling?"Choose melee weapon":thunderous?"Choose cone direction":spinning?"Choose second foe":dimensional?"Choose arrival square":shielding?"Choose shield":secondary?"Choose healing recipient":pushChoice?"Choose push direction":forms?"Choose form":benefits?"Choose benefit":"Choose type"}</option>{choiceOptions.map(c=><option key={c.key} value={c.key}>{fling||thunderous||spinning||dimensional||shielding||secondary||pushChoice||forms||benefits?c.sourceLabel:c.key[0].toUpperCase()+c.key.slice(1)}</option>)}
                                    </select>}
                                    {isVar&&!stowedSource ? (
                                      <div className="flex items-center gap-1 shrink-0">
                                        {!castCosts.length&&<span className="text-[10px] text-[#E5B85C]">Variant unavailable</span>}
                                        {castCosts.map((a) => (
                                          <button
                                            key={a}
                                            type="button"
                                            disabled={!canPay(activeCombatant,a) || !canCast||!choiceReady}
                                            onClick={() => initiateSpellCast(opt, a, chosenRank,spellstrikeTarget?.mode?undefined:programChoice||undefined)}
                                            className={`px-2 py-1.5 min-h-[34px] rounded text-[11px] font-semibold disabled:opacity-35 cursor-pointer ${
                                              isPending && pendingSpellCast?.actionCost === a
                                                ? 'bg-[#F5C563] text-[#11141B]'
                                                : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C]'
                                            }`}
                                          >
                                            {a}◆
                                          </button>
                                        ))}
                                      </div>
                                    ) : stowedSource ? (
                                      <button type="button" disabled={!canPay(activeCombatant,1)||!changeOrdinaryHeldItem(activeCombatant,stowedSource.id,true)} className="px-2.5 py-1.5 min-h-[34px] rounded text-[11px] font-semibold whitespace-nowrap shrink-0 border border-[#E5B85C] text-[#E5B85C] disabled:opacity-35 cursor-pointer" onClick={()=>dispatchEquipment(activeCombatant,'basic:draw',{kind:'item',itemId:stowedSource.id})}>Draw 1◆</button>
                                    ) : (reactionSpellOf(sp.publishedSpellSourceId)||attackResponseSpellOf(sp.publishedSpellSourceId)) ? (
                                      <span className="px-2 py-1.5 text-[10px] text-[#E5B85C] whitespace-nowrap shrink-0" title="The game asks you when its trigger happens">Reaction ↺</span>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={!canPay(activeCombatant,spellstrikeTarget?(spellstrikeTarget.mode==='swipe'?3:2):typeof sp.actions === 'number'?sp.actions:sp.actions==='reaction'||sp.actions==='free'?0:2) || !canCast||!choiceReady}
                                        onClick={() => initiateSpellCast(opt, undefined, chosenRank,spellstrikeTarget?.mode?undefined:programChoice||undefined)}
                                        className={`px-2.5 py-1.5 min-h-[34px] rounded text-[11px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-35 cursor-pointer ${
                                          isPending
                                            ? 'bg-[#F5C563] text-[#11141B]'
                                            : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C]'
                                        }`}
                                      >
                                        {spellstrikeTarget?(spellstrikeTarget.mode==='swipe'?'Channel 3◆':'Channel 2◆'):sp.manualOnly ? (typeof sp.actions === 'number' ? `Manual ${sp.actions}◆` : 'Rules') : isPending ? 'Target…' : `Cast ${sp.actions}◆`}
                                      </button>
                                    )}
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}

  </>);
}
