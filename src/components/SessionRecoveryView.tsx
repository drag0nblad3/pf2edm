import {treatedWithoutToolkit} from '../lib/ancestryCombatPassives';
import {roughDuration} from '../lib/campaigns/shownTime';
import {ownsImprovisedRepair} from '../lib/rules/integration/combatRepair';
import {SessionRecoveryClock} from './SessionRecoveryClock';
import {SessionRecoveredLoot} from './SessionRecoveredLoot';
import {useState,type ReactNode} from 'react';
import { Sheet } from './Sheet';
import {nightlyArmorOption} from '../lib/inventoryArmor';
import {restorativeFamiliarDice,familiarMedicDice,sacredGroundHealing} from '../lib/dailyResources';
import {projectCompanionVitality,companionVitalityEntry,constructVitalityValid} from '../lib/campaigns/companionVitality';
import {CommanderDrillPanel} from './CommanderDrillPanel';
import {animistApparitions,validApparitions} from '../lib/animistApparitions';
import {partyRecoveryToolkit,recoveryCandidates,repairPractitionerEligible,recoveryMedicineModifier} from '../lib/campaigns/recoveryToolkits';
import {FamiliarFocusControl} from './FamiliarFocusControl';
import {toolkitCheckModifier} from '../lib/equipmentToolkits';
import {canParticipate} from '../lib/campaigns/challengeChecks';
import {REST_SURROUNDINGS,restSurroundingsFor,sunlightHealing,sunlightPatients,type RestSurroundings} from '../lib/campaigns/restHealing';
import {sessionInventory} from '../lib/campaigns/sessionInventory';
import { ArrowRight, Clock, Moon, Package } from 'lucide-react';
import { FATIGUE_WARNING_MINUTES, isFatiguedFromAwakeTime, hillockHealingBonus, treatWoundsCooldown, wardMedicCapacity, treatWoundsImmunityMinutes,unusualTreatmentAvailable } from '../lib/restTracking';
import {repairMinutes,repairAssurance} from '../lib/rules/exploration/repairFeats';
import { assuranceResult,canUseVasodilation,unusualTreatmentChoices } from '../lib/rules/exploration/medicineFeats';
import { slotSummary } from '../lib/spellcasting';
import { canEatFruit, ripeFruitOwner } from '../lib/campaigns/familiarRecoveryActions';
import { fruitDice } from '../lib/ancestryDailyFruit';
import { ArchetypeItemCounters } from './ArchetypeItemCounters';
import {SlotReplacementPanel,StandbySpellPanel} from './SlotReplacementPanel';
import {slotReplacementRule} from '../lib/rules/spellcasting/preparedSlotReplacement';
import { formatMod } from '../lib/pf2eRules';
import { buildCharacterInspect } from './InspectOverlay';
import type { SessionRunnerViewContext } from './SessionRunner';

/** Before a fight, recovery stands in for the board; anywhere else it opens over the scene. */
function RecoveryFrame({ onClose, children }: { onClose?: () => void; children: ReactNode }) {
  if (onClose) return <Sheet wide title="Rest, Recovery & Loot" onClose={onClose}>{children}</Sheet>;
  return (
    <section className="rounded-xl bg-[#1A1F2B] border border-[#62C38E]/40 p-4 space-y-3">
      <h3 className="font-display text-sm font-bold text-[#62C38E]">Rest, Recovery &amp; Loot</h3>
      {children}
    </section>
  );
}

export function SessionRecoveryView({context}: {context:SessionRunnerViewContext}) {
  const { restSurroundings, toggleRestSurroundings, handleSunlightHealing, sunlightSpent, handleLeshyFruit, party, liveParty, consumablesUsedByPc, purchasedConsumablesByPc, longPressProps, lootFound, setLootFound, partyHp, partyCompanionHp, partyFocus, partyCasters, partyDaily, partyConditions, partyShieldHp,partyShieldPatches, restClock, dailyPrep, confirmDailyRest, setConfirmDailyRest, showRecoveryBar, setShowRecoveryBar, recoveryLog, currentNode, currentRestRules, shortRestCheck, dailyRestCheck, handleTreatWounds, handleRepairShield,handlePatchShield, handleRepairConstruct, handleShortRest, handleSacredGround, handleRestorativeFamiliar, handleFamiliarFocus, handleDailyRest, handleRestorative, restorative, restorativeIssue, handleSlotReplacement, handleStandbyReselection, handleAnimistRefocus,handleCommanderDrill } = context;
  const eligible=liveParty.filter(canParticipate);
  const [armoredSleepIds,setArmoredSleepIds]=useState<string[]>([]);
  const sleepOptions=eligible.flatMap(pc=>{const option=nightlyArmorOption(pc);return option?[{id:pc.id,pcName:pc.name,...option}]:[];});
  const healingKit=partyRecoveryToolkit(liveParty,'healing'),repairKit=partyRecoveryToolkit(liveParty,'repair');
  const hasHealingTools=!!healingKit;
  const bloodMedics=eligible.filter(a=>canUseVasodilation(a,partyHp[a.id]??a.currentHp)).sort((a,b)=>recoveryMedicineModifier(b,undefined,'blood')-recoveryMedicineModifier(a,undefined,'blood'));
  const medics=hasHealingTools?eligible:[],crafters=eligible.filter(a=>repairPractitionerEligible(a,repairKit));
  const hasRepairTools=crafters.length>0;
  const spentLoot=new Set(liveParty.flatMap(pc=>sessionInventory(pc,purchasedConsumablesByPc[pc.id]??[],lootFound,consumablesUsedByPc[pc.id]??[]).flatMap(row=>row.kind==='loot'&&'dropId' in row&&row.item.usedThisSession>0?[row.dropId]:[])));
  return (<>
        {restorative&&<div className="rounded-xl border border-[#D4A24C]/50 bg-[#D4A24C]/10 p-3 space-y-2">
          <div className="text-xs font-semibold text-[#E5B85C]">{restorative.name}: each hero wears it for {restorative.minutes} minutes</div>
          <div className="flex flex-wrap gap-1.5">
            {party.map(pc=>{const issue=restorativeIssue(pc),dead=partyConditions[pc.id]?.some(c=>c.name==='Dead');
              return <button key={pc.id} type="button" disabled={!!issue} title={issue} onClick={()=>handleRestorative(pc.id)}
                className="px-3 py-2 min-h-[38px] rounded-md bg-[#D4A24C] text-xs font-semibold text-[#11141B] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed">
                {pc.name}: {issue??(dead?'return to life':"full night's rest")}
              </button>;})}
          </div>
        </div>}
      {showRecoveryBar && (
        <RecoveryFrame onClose={currentNode.type === 'combat' ? undefined : () => setShowRecoveryBar(false)}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="text-xs text-[#9CA3AF]">
                10-minute rests run in parallel: while one medic Treats Wounds or Repairs a shield, allies Refocus (+1 Focus) and gather vials.
              </p>
              {(!hasHealingTools||!hasRepairTools)&&<p className="text-[11px] text-[#E5B85C]">{!hasHealingTools?"Treat Wounds requires a carried healer’s toolkit or Vasodilation. ":""}{!hasRepairTools?"Repair requires a carried repair toolkit or an eligible character with Improvise Tool.":""}</p>}
              <SessionRecoveryClock context={context}/>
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
              {eligible.filter(p=>sacredGroundHealing(p,p)||party.some(o=>sacredGroundHealing(p,o))).map(p=><button key={p.id} type="button" disabled={!shortRestCheck.allowed} onClick={()=>handleSacredGround(p.id)}
                title={'One minute of prayer, then everyone who stays for the 10 minutes regains '+p.level+' HP'}
                className="px-3 py-2 min-h-[38px] rounded-md bg-[#62C38E]/20 border border-[#62C38E]/40 text-xs font-semibold text-[#62C38E] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed">
                {p.name}: Sacred Ground (+{p.level} HP, 11 min)
              </button>)}
              {eligible.flatMap(pc=>sunlightPatients(pc,party).map(patient=>{
                const healing=sunlightHealing(pc)!,immune=sunlightSpent(patient);
                return <button key={pc.id+patient.id} type="button" disabled={!shortRestCheck.allowed||immune||(partyHp[patient.id]??patient.currentHp)>=patient.maxHp} onClick={()=>handleSunlightHealing(pc.id,patient.id)}
                  title={immune?patient.name+' has had Sunlight Healing in the last day':'Ten minutes of meditation in direct sunlight. Choose only if the party is in the sun.'}
                  className="px-3 py-2 min-h-[38px] rounded-md bg-[#62C38E]/20 border border-[#62C38E]/40 text-xs font-semibold text-[#62C38E] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed">
                  {pc.name}: Sunlight Healing{patient.id===pc.id?'':' on '+patient.name} ({healing.formula} HP)
                </button>;}))}
              {(Object.keys(REST_SURROUNDINGS) as RestSurroundings[]).filter(where=>eligible.some(pc=>restSurroundingsFor(pc).includes(where))).map(where=><label key={where} className="flex min-h-[38px] items-center gap-2 text-xs text-[#B4BAC6]">
                <input type="checkbox" checked={restSurroundings.includes(where)} onChange={()=>toggleRestSurroundings(where)}/>
                Resting {REST_SURROUNDINGS[where]} ({eligible.filter(pc=>restSurroundingsFor(pc).includes(where)).map(pc=>pc.name).join(', ')} heal{eligible.filter(pc=>restSurroundingsFor(pc).includes(where)).length===1?'s':''})
              </label>)}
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
              const master=eligible.find(p=>p.id===pc.id);
              const live=master&&projectCompanionVitality(master,partyCompanionHp[pc.id]);
              const fruitOwner=ripeFruitOwner(eligible,partyDaily);
              const restorativeDice=live?restorativeFamiliarDice(live,partyDaily[pc.id]):0;
              const medicDice=live?familiarMedicDice(live,partyDaily[pc.id]):0;
              if(partyConditions[pc.id]?.some(c=>c.name==='Dead'))return <div key={pc.id} className="text-xs text-red-400">{pc.name} — Dead</div>;
              const {bestMedic,assuranceMedic,natureMedic,natureAssuranceMedic,surgeryMedic,continualMedic,wardMedic,bestCrafter,quickCrafter,assuranceCrafter}=recoveryCandidates(treatedWithoutToolkit(pc)?eligible:medics,crafters,hp,healingKit,repairKit);
              const wardOthers = wardMedic ? party.filter(p=>!(partyConditions[p.id]??[]).some(c=>c.name==='Dead')&&p.id!==pc.id&&treatWoundsCooldown(restClock,p.id)===0&&
                ((partyHp[p.id]??p.maxHp)<p.maxHp||(partyConditions[p.id]??[]).some(c=>c.name==='Wounded')))
                .slice(0,wardMedicCapacity(wardMedic)-1) : [];
              const shieldHp = pc.shield ? partyShieldHp[pc.id] ?? pc.shield.currentHp : 0;
              const lasting = (partyConditions[pc.id] ?? []).filter((c) => (c.value ?? 1) > 0);
              const cooldown = treatWoundsCooldown(restClock, pc.id);
              const unusual=unusualTreatmentAvailable(restClock,pc.id)?medics.flatMap(medic=>unusualTreatmentChoices(medic,partyConditions[pc.id]??[],pc.id).map(choice=>({medic,choice}))):[];
              const bloodMedic=bloodMedics[0];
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
                      {!entry.destroyed&&!entry.breakage.sparking&&entry.hp<comp.maxHp&&bestCrafter&&<button type="button" disabled={!shortRestCheck.allowed} onClick={()=>handleRepairConstruct(bestCrafter,pc,comp.id)} className="w-full py-1.5 rounded bg-[#8A96A8]/20 disabled:opacity-45">Repair construct ({bestCrafter.name}, {repairMinutes(bestCrafter,!!repairKit)} min)</button>}
                      {entry.destroyed&&<div>Requires one day of downtime to reconstruct.</div>}
                    </div>;
                  })}
                  {medicDice>0&&<button type="button" onClick={()=>handleRestorativeFamiliar(pc.id,true)}
                    className="w-full py-2 rounded bg-[#62C38E]/15 text-[#62C38E] font-medium">
                    Familiar Medic · Heal ({medicDice}d8 HP, once daily)
                  </button>}
                  {master&&fruitOwner&&canEatFruit(master,hp)&&<button type="button" onClick={()=>handleLeshyFruit(pc.id)}
                    className="w-full py-2 rounded bg-[#62C38E]/15 text-[#62C38E] font-medium">
                    Eat {fruitOwner.id===pc.id?'your':fruitOwner.name+'’s'} fruit ({fruitDice(fruitOwner.level)}d8 HP, once daily)
                  </button>}
                  {restorativeDice>0&&<button type="button" onClick={()=>handleRestorativeFamiliar(pc.id)}
                    className="w-full py-2 rounded bg-[#62C38E]/15 text-[#62C38E] font-medium">
                    Call familiar into your space · Restorative Familiar ({restorativeDice}d8 HP, once daily)
                  </button>}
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
                  {slotReplacementRule(pc)&&
                    <SlotReplacementPanel pc={pc} spellcasters={partyCasters[pc.id]??pc.spellcasters}
                      allowed={shortRestCheck.allowed&&hp>0&&!dailyPrep}
                      onComplete={selection=>handleSlotReplacement(pc.id,selection)} />}
                  {pc.className==='Magus'&&<StandbySpellPanel pc={pc} spellcasters={partyCasters[pc.id]??pc.spellcasters}
                    allowed={shortRestCheck.allowed&&(shortRestCheck.remaining===null||shortRestCheck.remaining>=6)&&hp>0&&!dailyPrep&&!!context.onUpdateCharacter&&eligible.some(a=>a.id===pc.id)}
                    onComplete={(oldName,newName)=>handleStandbyReselection(pc.id,oldName,newName)}/>}
                  {lasting.length > 0 && (
                    <div className="text-[10px] text-[#E5B85C]">
                      {lasting.map((c) => `${c.name}${c.value ? ` ${c.value}` : ''}`).join(', ')}
                    </div>
                  )}
                  {pc.shield && (
                    <div className="text-[10px] text-[#9CA3AF]">
                      {pc.shield.name}: {shieldHp}/{pc.shield.maxHp} HP
                      {shieldHp <= (pc.shield.brokenThreshold ?? Math.floor(pc.shield.maxHp / 2)) ? (partyShieldPatches[pc.id]?' (patched, shoddy)':' (broken)') : ''}
                    </div>
                  )}
                  {pc.shield && shieldHp>0 && shieldHp<=(pc.shield.brokenThreshold??Math.floor(pc.shield.maxHp/2))&&!partyShieldPatches[pc.id]&&eligible.some(ownsImprovisedRepair)&&<button type="button" disabled={!shortRestCheck.allowed} onClick={()=>handlePatchShield(eligible.find(ownsImprovisedRepair)!,pc)} className="w-full py-1.5 rounded bg-[#8A96A8]/20 text-[#C7D2E0] disabled:opacity-45">Improvised Repair (patch shield)</button>}
                  {pc.shield && shieldHp>0 && shieldHp < pc.shield.maxHp && bestCrafter && (
                    <button
                      type="button"
                      disabled={!shortRestCheck.allowed}
                      onClick={() => handleRepairShield(bestCrafter, pc)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#8A96A8]/20 text-[#C7D2E0] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Repair shield ({bestCrafter.name} {formatMod(toolkitCheckModifier(bestCrafter,'crafting',repairKit))}, {repairMinutes(bestCrafter,!!repairKit)} min)
                    </button>
                  )}
                  {pc.shield && shieldHp>0 && shieldHp<pc.shield.maxHp && quickCrafter && quickCrafter.id!==bestCrafter?.id && (
                    <button type="button" disabled={!shortRestCheck.allowed} onClick={()=>handleRepairShield(quickCrafter,pc)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#8A96A8]/20 text-[#C7D2E0] font-medium disabled:opacity-45">
                      Quick Repair ({quickCrafter.name}, {repairMinutes(quickCrafter,!!repairKit)} min)
                    </button>
                  )}
                  {pc.shield && shieldHp>0 && shieldHp<pc.shield.maxHp && assuranceCrafter && (
                    <button type="button" disabled={!shortRestCheck.allowed} onClick={()=>handleRepairShield(assuranceCrafter,pc,true)}
                      className="w-full py-1.5 min-h-[34px] rounded bg-[#8A96A8]/20 text-[#C7D2E0] font-medium disabled:opacity-45">
                      Repair Assurance ({assuranceCrafter.name}, fixed {repairAssurance(assuranceCrafter)}, {repairMinutes(assuranceCrafter,!!repairKit)} min)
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
                        ? `Treated · again in ${roughDuration(Math.max(1, Math.ceil(cooldown)))}`
                        : !shortRestCheck.allowed
                        ? 'No recovery window left'
                        : `Treat (${bestMedic.name} ${formatMod(toolkitCheckModifier(bestMedic,'medicine',healingKit))}, 10 min${treatWoundsImmunityMinutes(bestMedic)===10?', Continual Recovery':''})`}
                    </button>
                  )}
                  {unusual.map(({medic,choice})=><button key={medic.id+':'+choice.name} type="button" disabled={cooldown>0||!shortRestCheck.allowed} onClick={()=>handleTreatWounds(medic,pc,[],'normal',false,choice.name)} className="w-full py-1.5 rounded bg-[#62C38E]/15 text-[#86EFAC] disabled:opacity-45">Unusual Treatment · {choice.name} −{choice.amount} ({medic.name}, DC {choice.dc}+)</button>)}
                  {(hp<pc.maxHp||lasting.some(c=>c.name==='Wounded'))&&bloodMedic&&<button type="button" disabled={cooldown>0||!shortRestCheck.allowed} onClick={()=>handleTreatWounds(bloodMedic,pc,[],'blood')} className="w-full py-1.5 rounded bg-[#A84B4B]/20 text-[#F1AAAA] disabled:opacity-45">Vasodilation ({bloodMedic.name}, {formatMod(recoveryMedicineModifier(bloodMedic,undefined,'blood'))}) · costs medic 1 HP</button>}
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
                    <span className="tabular-nums text-[#6B7280]">Day {e.day}, +{roughDuration(e.at)}:</span> {e.text}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <SessionRecoveredLoot context={context} spentLoot={spentLoot}/>

          {recoveryLog.length > 0 && (
            <div className="text-xs text-[#B4BAC6] space-y-0.5">
              {recoveryLog.slice(0, 4).map((l, i) => (
                <div key={i}>• {l}</div>
              ))}
            </div>
          )}
        </RecoveryFrame>
      )}
  </>);
}
