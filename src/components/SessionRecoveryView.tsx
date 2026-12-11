import {useState} from 'react';
import {nightlyArmorOption} from '../lib/inventoryArmor';
import {companionVitalityEntry,constructVitalityValid} from '../lib/campaigns/companionVitality';
import {CommanderDrillPanel} from './CommanderDrillPanel';
import {animistApparitions,validApparitions} from '../lib/animistApparitions';
import {partyRecoveryToolkit,recoveryCandidates,repairPractitionerEligible} from '../lib/campaigns/recoveryToolkits';
import {FamiliarFocusControl} from './FamiliarFocusControl';
import {toolkitCheckModifier} from '../lib/equipmentToolkits';
import {canParticipate} from '../lib/campaigns/challengeChecks';
import {sessionInventory} from '../lib/campaigns/sessionInventory';
import { ArrowRight, Clock, Moon, Package } from 'lucide-react';
import { FATIGUE_WARNING_MINUTES, formatClock, formatDuration, isFatiguedFromAwakeTime, hillockHealingBonus, treatWoundsCooldown, wardMedicCapacity, treatWoundsImmunityMinutes } from '../lib/restTracking';
import {repairMinutes,repairAssurance} from '../lib/rules/exploration/repairFeats';
import { assuranceResult } from '../lib/rules/exploration/medicineFeats';
import { slotSummary } from '../lib/spellcasting';
import { ArchetypeItemCounters } from './ArchetypeItemCounters';
import {WizardSubstitutionPanel} from './WizardSubstitutionPanel';
import { formatMod } from '../lib/pf2eRules';
import { buildCharacterInspect } from './InspectOverlay';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionRecoveryView({context}: {context:SessionRunnerViewContext}) {
  const { party, liveParty, consumablesUsedByPc, purchasedConsumablesByPc, longPressProps, lootFound, setLootFound, partyHp, partyCompanionHp, partyFocus, partyCasters, partyDaily, partyConditions, partyShieldHp, restClock, dailyPrep, confirmDailyRest, setConfirmDailyRest, showRecoveryBar, setShowRecoveryBar, recoveryLog, currentNode, currentRestRules, shortRestCheck, dailyRestCheck, handleTreatWounds, handleRepairShield, handleRepairConstruct, handleShortRest, handleFamiliarFocus, handleDailyRest, handleWizardSubstitution, handleAnimistRefocus,handleCommanderDrill } = context;
  const eligible=liveParty.filter(canParticipate);
  const [armoredSleepIds,setArmoredSleepIds]=useState<string[]>([]);
  const sleepOptions=eligible.flatMap(pc=>{const option=nightlyArmorOption(pc);return option?[{id:pc.id,pcName:pc.name,...option}]:[];});
  const healingKit=partyRecoveryToolkit(liveParty,'healing'),repairKit=partyRecoveryToolkit(liveParty,'repair');
  const hasHealingTools=!!healingKit;
  const medics=hasHealingTools?eligible:[],crafters=eligible.filter(a=>repairPractitionerEligible(a,repairKit));
  const hasRepairTools=crafters.length>0;
  const spentLoot=new Set(liveParty.flatMap(pc=>sessionInventory(pc,purchasedConsumablesByPc[pc.id]??[],lootFound,consumablesUsedByPc[pc.id]??[]).flatMap(row=>row.kind==='loot'&&'dropId' in row&&row.item.usedThisSession>0?[row.dropId]:[])));
  return (<>
      {showRecoveryBar && (
        <section className="rounded-xl bg-[#1A1F2B] border border-[#62C38E]/40 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <h3 className="font-display text-sm font-bold text-[#62C38E]">Rest, Recovery &amp; Loot</h3>
              <p className="text-xs text-[#9CA3AF]">
                10-minute rests run in parallel: while one medic Treats Wounds or Repairs a shield, allies Refocus (+1 Focus) and gather vials.
              </p>
              {(!hasHealingTools||!hasRepairTools)&&<p className="text-[11px] text-[#E5B85C]">{!hasHealingTools?"Treat Wounds requires a carried healer’s toolkit. ":""}{!hasRepairTools?"Repair requires a carried repair toolkit or an eligible character with Improvise Tool.":""}</p>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#9DB4FF]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatClock(restClock)}
                  {restClock.shortRestsToday > 0 && ` · ${restClock.shortRestsToday} short rest${restClock.shortRestsToday === 1 ? '' : 's'} today`}
                </span>
                {currentRestRules.maxShortRests !== null && currentRestRules.availability !== 'none' && (
                  <span className="text-[#E5B85C] font-semibold">
                    Window here: {shortRestCheck.remaining ?? 0}/{currentRestRules.maxShortRests} short rests ({(shortRestCheck.remaining ?? 0) * 10} min left)
                  </span>
                )}
                {restClock.minutesSinceDailyPrep >= FATIGUE_WARNING_MINUTES && (
                  <span className="text-[#F87171] font-semibold">
                    {isFatiguedFromAwakeTime(restClock)
                      ? 'Fatigued (16h+ awake — needs 8-hour rest)'
                      : 'Approaching 16-hour Fatigue — plan an overnight rest'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#B4BAC6]">
                {currentRestRules.reason}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={!shortRestCheck.allowed}
                onClick={handleShortRest}
                title={shortRestCheck.reason ?? '10-minute rest: Refocus +1 Focus Point, gather vials, and clear Wounded if at full HP'}
                className="px-3 py-2 min-h-[38px] rounded-md bg-[#62C38E]/20 border border-[#62C38E]/40 text-xs font-semibold text-[#62C38E] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                10-minute rest (Refocus +1)
              </button>
              {confirmDailyRest && dailyRestCheck.allowed ? (
                <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-[#7C8CF0]/40 bg-[#7C8CF0]/10 px-2 py-1">
                  {sleepOptions.length>0&&<div className="basis-full space-y-1">
                    <div className="text-[11px] text-[#9CA3AF]">Sleep in worn armor (optional; otherwise remove it for the night)</div>
                    {sleepOptions.map(option=><label key={option.id} className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={armoredSleepIds.includes(option.id)} onChange={e=>setArmoredSleepIds(prev=>e.target.checked?[...prev,option.id]:prev.filter(id=>id!==option.id))}/>
                      {option.pcName} — {option.name}{option.causesFatigue?' (Fatigued)':' (no armor fatigue)'}
                    </label>)}
                  </div>}
                  <button
                    type="button"
                    onClick={()=>{handleDailyRest(armoredSleepIds);setArmoredSleepIds([]);}}
                    className="px-2.5 py-1.5 min-h-[32px] rounded bg-[#7C8CF0] text-[#11141B] text-[11px] font-semibold cursor-pointer"
                  >
                    Rest 8 hours
                  </button>
                  <button type="button" onClick={() => {setArmoredSleepIds([]);setConfirmDailyRest(false);}} className="px-2 py-1.5 text-[11px] text-[#9CA3AF] cursor-pointer">
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!dailyRestCheck.allowed}
                  onClick={() => {setArmoredSleepIds([]);setConfirmDailyRest(true);}}
                  className={`inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-md border text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    currentRestRules.recommendLongRest && dailyRestCheck.allowed
                      ? 'bg-[#7C8CF0] border-[#9DB4FF] text-[#11141B]'
                      : 'bg-[#7C8CF0]/15 border-[#7C8CF0]/40 text-[#9DB4FF]'
                  }`}
                  title={
                    dailyRestCheck.reason ??
                    '8 hours of rest: regain Con mod × level HP, refill Focus Points and spell slots, then daily preparations'
                  }
                >
                  <Moon className="w-3.5 h-3.5" /> Rest for the night (8 h)
                </button>
              )}
              {currentNode.type === 'combat' && (
                <button
                  type="button"
                  onClick={() => setShowRecoveryBar(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-bold cursor-pointer"
                >
                  <span>Begin {currentNode.encounter.title}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {party.map((pc) => {
              const hp = partyHp[pc.id] ?? pc.maxHp;
              if(partyConditions[pc.id]?.some(c=>c.name==='Dead'))return <div key={pc.id} className="text-xs text-red-400">{pc.name} — Dead</div>;
              const {bestMedic,assuranceMedic,natureMedic,natureAssuranceMedic,surgeryMedic,continualMedic,wardMedic,bestCrafter,quickCrafter,assuranceCrafter}=recoveryCandidates(medics,crafters,hp,healingKit,repairKit);
              const wardOthers = wardMedic ? party.filter(p=>!(partyConditions[p.id]??[]).some(c=>c.name==='Dead')&&p.id!==pc.id&&treatWoundsCooldown(restClock,p.id)===0&&
                ((partyHp[p.id]??p.maxHp)<p.maxHp||(partyConditions[p.id]??[]).some(c=>c.name==='Wounded')))
                .slice(0,wardMedicCapacity(wardMedic)-1) : [];
              const shieldHp = pc.shield ? partyShieldHp[pc.id] ?? pc.shield.currentHp : 0;
              const lasting = (partyConditions[pc.id] ?? []).filter((c) => (c.value ?? 1) > 0);
              const cooldown = treatWoundsCooldown(restClock, pc.id);
              const casters = (partyCasters[pc.id] ?? pc.spellcasters).filter((sc) => sc.castingType !== 'innate');
              return (
                <div
                  key={pc.id}
                  {...longPressProps(() => buildCharacterInspect({ ...pc, currentHp: hp }))}
                  className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[#F3F4F6] truncate">{pc.name}</span>
                    <span className="font-mono tabular-nums text-[#62C38E] shrink-0">
                      {hp}/{pc.maxHp}
                    </span>
                  </div>
                  {pc.focusPointsMax > 0 && (
                    <div className="text-[11px] text-[#9CA3AF]">
                      Focus: {partyFocus[pc.id] ?? pc.focusPointsMax}/{pc.focusPointsMax}
                    </div>
                  )}
                  {partyDaily[pc.id]?.staff && (
                    <div className="text-[10px] text-[#9CA3AF]">
                      {partyDaily[pc.id].staff!.name}: {partyDaily[pc.id].staff!.charges}/{partyDaily[pc.id].staff!.maxCharges} charges
                    </div>
                  )}
                  {partyDaily[pc.id]?.vials && (
                    <div className="text-[10px] text-[#9CA3AF]">
                      Vials: {partyDaily[pc.id].vials!.current}/{partyDaily[pc.id].vials!.max}
                    </div>
                  )}
                  <ArchetypeItemCounters daily={partyDaily[pc.id]} compact />
                  {(pc.companions??[]).map(comp=>{
                    const entry=partyCompanionHp[pc.id]?.[comp.id]??companionVitalityEntry(comp);
                    if(!constructVitalityValid(entry,comp.maxHp))return null;
                    return <div key={comp.id} className="rounded border border-white/10 p-2 text-xs space-y-1">
                      <div>{comp.name}: {entry.hp}/{comp.maxHp} HP {entry.destroyed?'· Destroyed':entry.breakage.sparking?'· Sparking '+entry.breakage.sparking:entry.hp===0?'· Broken':''}</div>
                      {!entry.destroyed&&!entry.breakage.sparking&&entry.hp<comp.maxHp&&bestCrafter&&<button type="button" disabled={!shortRestCheck.allowed} onClick={()=>handleRepairConstruct(bestCrafter,pc,comp.id)} className="w-full py-1.5 rounded bg-[#8A96A8]/20 disabled:opacity-45">Repair construct ({bestCrafter.name}, {repairMinutes(bestCrafter)} min)</button>}
                      {entry.destroyed&&<div>Requires one day of downtime to reconstruct.</div>}
                    </div>;
                  })}
                  <FamiliarFocusControl pc={pc} hp={partyCompanionHp[pc.id]} daily={partyDaily[pc.id]} day={restClock.day} focus={partyFocus[pc.id]??pc.focusPointsMax} onUse={()=>handleFamiliarFocus(pc)}/>
                  {casters.map((sc, i) => {
                    const slots = slotSummary(sc);
                    if (slots.length === 0) return null;
                    return (
                      <div key={i} className="text-[10px] text-[#9CA3AF] flex flex-wrap gap-x-1.5">
                        <span>{sc.castingType === 'prepared' ? 'Prepared' : 'Slots'}:</span>
                        {slots.map((r) => (
                          <span key={r.rank} className={`tabular-nums ${r.free === 0 ? 'text-[#6B7280] line-through' : ''}`}>
                            R{r.rank} {r.free}/{r.max}
                          </span>
                        ))}
                      </div>
                    );
                  })}
                  {pc.className==='Commander'&&pc.source==='builder'&&<CommanderDrillPanel pc={pc} party={liveParty} daily={partyDaily[pc.id]??pc.daily} allowed={shortRestCheck.allowed&&!dailyPrep&&eligible.some(a=>a.id===pc.id)} onDrill={(tactics,ids)=>handleCommanderDrill(pc.id,tactics,ids)}/>}
                  {pc.className==='Animist'&&pc.source==='builder'&&validApparitions(pc.level,pc.animistApparitions)&&<div className="space-y-1 text-[11px] text-[#9CA3AF]">
                    <p>Primary: {animistApparitions.find(a=>a.id===pc.animistApparitions![0])?.name}</p>
                    {pc.animistApparitions!.slice(1).map(id=><button key={id} type="button" disabled={!shortRestCheck.allowed||!!dailyPrep||!context.onUpdateCharacter||!eligible.some(a=>a.id===pc.id)||pc.focusPointsMax<1} onClick={()=>handleAnimistRefocus(pc.id,id)} className="w-full py-1.5 min-h-[34px] rounded bg-[#62C38E]/15 text-[#86EFAC] disabled:opacity-45">Refocus → {animistApparitions.find(a=>a.id===id)?.name} (10 min)</button>)}
                  </div>}
                  {pc.className==='Wizard'&&pc.wizardThesis==='Spell Substitution'&&
                    <WizardSubstitutionPanel pc={pc} spellcasters={partyCasters[pc.id]??pc.spellcasters}
                      allowed={shortRestCheck.allowed&&hp>0&&!dailyPrep}
                      onComplete={selection=>handleWizardSubstitution(pc.id,selection)} />}
                  {lasting.length > 0 && (
                    <div className="text-[10px] text-[#E5B85C]">
                      {lasting.map((c) => `${c.name}${c.value ? ` ${c.value}` : ''}`).join(', ')}
                    </div>
                  )}
                  {pc.shield && (
                    <div className="text-[10px] text-[#9CA3AF]">
                      {pc.shield.name}: {shieldHp}/{pc.shield.maxHp} HP
                      {shieldHp <= (pc.shield.brokenThreshold ?? Math.floor(pc.shield.maxHp / 2)) ? ' (broken)' : ''}
                    </div>
                  )}
                  {pc.shield && shieldHp>0 && shieldHp < pc.shield.maxHp && bestCrafter && (
                    <button
                      type="button"
                      disabled={!shortRestCheck.allowed}
                      onClick={() => handleRepairShield(bestCrafter, pc)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#8A96A8]/20 text-[#C7D2E0] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Repair shield ({bestCrafter.name} {formatMod(toolkitCheckModifier(bestCrafter,'crafting',repairKit))}, {repairMinutes(bestCrafter)} min)
                    </button>
                  )}
                  {pc.shield && shieldHp>0 && shieldHp<pc.shield.maxHp && quickCrafter && quickCrafter.id!==bestCrafter?.id && (
                    <button type="button" disabled={!shortRestCheck.allowed} onClick={()=>handleRepairShield(quickCrafter,pc)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#8A96A8]/20 text-[#C7D2E0] font-medium disabled:opacity-45">
                      Quick Repair ({quickCrafter.name}, {repairMinutes(quickCrafter)} min)
                    </button>
                  )}
                  {pc.shield && shieldHp>0 && shieldHp<pc.shield.maxHp && assuranceCrafter && (
                    <button type="button" disabled={!shortRestCheck.allowed} onClick={()=>handleRepairShield(assuranceCrafter,pc,true)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#8A96A8]/20 text-[#C7D2E0] font-medium disabled:opacity-45">
                      Repair Assurance ({assuranceCrafter.name}, fixed {repairAssurance(assuranceCrafter)}, {repairMinutes(assuranceCrafter)} min)
                    </button>
                  )}
                  {(hp < pc.maxHp || lasting.some((c) => c.name === 'Wounded')) && bestMedic && (
                    <button
                      type="button"
                      disabled={cooldown > 0 || !shortRestCheck.allowed}
                      onClick={() => handleTreatWounds(bestMedic, pc)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#D4A24C]/20 text-[#E5B85C] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {cooldown > 0
                        ? `Treated · again in ${formatDuration(cooldown)}`
                        : !shortRestCheck.allowed
                        ? 'No recovery window left'
                        : `Treat (${bestMedic.name} ${formatMod(toolkitCheckModifier(bestMedic,'medicine',healingKit))}, 10 min${treatWoundsImmunityMinutes(bestMedic)===10?', Continual Recovery':''})`}
                    </button>
                  )}
                  {(hp < pc.maxHp || lasting.some(c=>c.name==='Wounded')) && assuranceMedic && (
                    <button type="button" disabled={cooldown>0||!shortRestCheck.allowed}
                      onClick={()=>handleTreatWounds(assuranceMedic,pc,[],'assurance')}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#D4A24C]/20 text-[#E5B85C] font-medium disabled:opacity-45">
                      Assurance ({assuranceMedic.name}, fixed {assuranceResult(assuranceMedic,'medicine',assuranceMedic.level,assuranceMedic.skills?.medicine?.profRank??0)}) · 10 min
                    </button>
                  )}
                  {(hp < pc.maxHp || lasting.some(c=>c.name==='Wounded')) && natureMedic && (
                    <button type="button" disabled={cooldown>0||!shortRestCheck.allowed}
                      onClick={()=>handleTreatWounds(natureMedic,pc,[],'nature')}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#62C38E]/15 text-[#86EFAC] font-medium disabled:opacity-45">
                      Natural Medicine ({natureMedic.name}, {formatMod(toolkitCheckModifier(natureMedic,'nature',healingKit))}) · 10 min
                    </button>
                  )}
                  {(hp < pc.maxHp || lasting.some(c=>c.name==='Wounded')) && natureAssuranceMedic && (
                    <button type="button" disabled={cooldown>0||!shortRestCheck.allowed}
                      onClick={()=>handleTreatWounds(natureAssuranceMedic,pc,[],'nature-assurance')}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#62C38E]/15 text-[#86EFAC] font-medium disabled:opacity-45">
                      Natural Medicine Assurance ({natureAssuranceMedic.name}, fixed {assuranceResult(natureAssuranceMedic,'nature',natureAssuranceMedic.level,natureAssuranceMedic.skills?.nature?.profRank??0)})
                    </button>
                  )}
                  {(hp < pc.maxHp || lasting.some(c=>c.name==='Wounded')) && surgeryMedic && (
                    <button type="button" disabled={cooldown>0||!shortRestCheck.allowed}
                      onClick={()=>handleTreatWounds(surgeryMedic,pc,[],'risky-surgery')}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#A84B4B]/20 text-[#F1AAAA] font-medium disabled:opacity-45">
                      Risky Surgery ({surgeryMedic.name}) · takes 1d8 damage first
                    </button>
                  )}
                  {(hp < pc.maxHp || lasting.some(c=>c.name==='Wounded')) && continualMedic && continualMedic.id!==bestMedic?.id && (
                    <button type="button" disabled={cooldown>0||!shortRestCheck.allowed}
                      onClick={()=>handleTreatWounds(continualMedic,pc)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#D4A24C]/20 text-[#E5B85C] font-medium disabled:opacity-45">
                      Continual Recovery ({continualMedic.name} {formatMod(toolkitCheckModifier(continualMedic,'medicine',healingKit))}, 10 min)
                    </button>
                  )}
                  {(hp < pc.maxHp || lasting.some(c=>c.name==='Wounded')) && wardMedic && wardOthers.length>0 && (
                    <button type="button" disabled={cooldown>0||!shortRestCheck.allowed}
                      onClick={()=>handleTreatWounds(wardMedic,pc,wardOthers)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#D4A24C]/20 text-[#E5B85C] font-medium disabled:opacity-45">
                      Ward Medic ({wardMedic.name}): {pc.name}, {wardOthers.map(p=>p.name).join(', ')} · 10 min
                    </button>
                  )}
                  {(hp < pc.maxHp || lasting.some((c) => c.name === 'Wounded')) && bestMedic && hillockHealingBonus(pc)>0 && (
                    <button type="button" disabled={cooldown > 0 || !shortRestCheck.allowed}
                      onClick={() => handleTreatWounds(bestMedic, pc, [], 'normal', true)}
                      title="Choose only if the patient has a snack available."
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#D4A24C]/20 text-[#E5B85C] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed">
                      Treat with snack (+{hillockHealingBonus(pc)} HP on success)
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {restClock.log.length > 0 && (
            <details className="text-[11px] text-[#9CA3AF]">
              <summary className="cursor-pointer text-[#B4BAC6]">Rest log ({restClock.log.length})</summary>
              <ul className="mt-1 space-y-0.5">
                {restClock.log.map((e, i) => (
                  <li key={i}>
                    <span className="tabular-nums text-[#6B7280]">Day {e.day}, +{formatDuration(e.at)}:</span> {e.text}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {lootFound.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-xs font-semibold text-[#E5B85C] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" /> Recovered Expedition Loot
              </div>
              {lootFound.map((item) => (
                <div
                  key={item.id}
                  {...longPressProps(() => ({
                    title: item.name,
                    subtitle: 'Recovered Expedition Loot',
                    badge: `${item.gpValue} gp`,
                    accent: 'gold',
                    stats: [
                      { label: 'Value', value: `${item.gpValue} gp` },
                      {
                        label: 'Assigned To',
                        value: party.find((p) => p.id === item.assignedToPcId)?.name ?? 'Unassigned',
                      },
                    ],
                    sections: [{ heading: 'Description', body: item.description }],
                  }))}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#11141B] px-3 py-2 rounded"
                >
                  <span>
                    <strong className="text-[#F3F4F6]">{item.name}</strong> ({item.gpValue} gp) — <span className="text-[#9CA3AF]">{item.description}</span>
                  </span>
                  <select
                    value={item.assignedToPcId}
                    disabled={spentLoot.has(item.id)} title={spentLoot.has(item.id)?'Partly used supplies remain with their current owner until debrief':undefined}
                    onChange={(e) =>
                      setLootFound((prev) =>
                        prev.map(l=>l.id===item.id&&!spentLoot.has(l.id)?{...l,assignedToPcId:e.target.value}:l)
                      )
                    }
                    className="px-2 py-1 rounded bg-[#1A1F2B] border border-white/15 text-[#E5B85C]"
                  >
                    {party.map((p) => (
                      <option key={p.id} value={p.id}>Claimed by {p.name}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {recoveryLog.length > 0 && (
            <div className="text-xs text-[#B4BAC6] space-y-0.5">
              {recoveryLog.slice(0, 4).map((l, i) => (
                <div key={i}>• {l}</div>
              ))}
            </div>
          )}
        </section>
      )}
  </>);
}
