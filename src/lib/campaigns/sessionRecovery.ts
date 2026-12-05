import { medicHealingBonus } from '../rules/integration/dedicationCombatEffects';
import {planWizardSubstitution,type WizardSubstitutionSelection} from '../rules/spellcasting/wizardSubstitution';
import type { Dispatch, SetStateAction } from 'react';
import type { CharacterSheet, ConditionInstance, DailyResources, SessionNode, SpellcasterProfile } from '../../types/pf2e';
import type { DailyPrepPatch } from '../../components/DailyPreparationsPanel';
import {recoverRageFatigue} from '../playerRules';
import { advanceMinutes, canTakeDailyRestNow, canTakeShortRestNow, isFatiguedFromAwakeTime, logTreatWounds, nightlyRestHp, hillockTreatWoundsBonus, resolveNodeRestRules, takeDailyRest, takeShortRest, treatWoundsCooldown, type RestClock } from '../restTracking';
import { chooseMedicineTier, degreeLabel, evaluateDegreeOfSuccess, getLevelDC, rollD20, rollFormula } from '../pf2eRules';
import { familiarFocusAvailable, isAlchemist, refreshDailyResources, regainVials } from '../dailyResources';
import { refreshSlots } from '../spellcasting';
import { playSfx } from '../sfx';

type Setter<T> = Dispatch<SetStateAction<T>>;
type ByPc<T> = Record<string, T>;

interface SessionRecoveryContext {
  party: CharacterSheet[];
  currentNode: SessionNode;
  restClock: RestClock;
  shortRestsAtNode: ByPc<number>;
  partyHp: ByPc<number>;
  partyFocus: ByPc<number>;
  partyDaily: ByPc<DailyResources>;
  partyConditions: ByPc<ConditionInstance[]>;
  partyShieldHp: ByPc<number>;
  partyCasters: ByPc<SpellcasterProfile[]>;
  setRestClock: Setter<RestClock>;
  setPartyHp: Setter<ByPc<number>>;
  setPartyFocus: Setter<ByPc<number>>;
  setPartyDaily: Setter<ByPc<DailyResources>>;
  setPartyConditions: Setter<ByPc<ConditionInstance[]>>;
  setPartyShieldHp: Setter<ByPc<number>>;
  setPartyCasters: Setter<ByPc<SpellcasterProfile[]>>;
  setShortRestsAtNode: Setter<ByPc<number>>;
  setBattleMedicineImmunity: Setter<ByPc<string[]>>;
  setRecoveryLog: Setter<string[]>;
  setConfirmDailyRest: Setter<boolean>;
  setDailyPrep: Setter<{ summary: string[] } | null>;
  onUpdateCharacter?: (pc: CharacterSheet) => void;
}

/** Session-scoped recovery actions; state remains owned by the session controller. */
export function createSessionRecoveryActions({ party, currentNode, restClock, shortRestsAtNode, partyHp, partyFocus, partyDaily, partyConditions, partyShieldHp, partyCasters, setRestClock, setPartyHp, setPartyFocus, setPartyDaily, setPartyConditions, setPartyShieldHp, setPartyCasters, setShortRestsAtNode, setBattleMedicineImmunity, setRecoveryLog, setConfirmDailyRest, setDailyPrep, onUpdateCharacter }: SessionRecoveryContext) {
  const currentRestRules = resolveNodeRestRules(currentNode);
  const shortRestsHere = shortRestsAtNode[currentNode.id] ?? 0;
  const shortRestCheck = canTakeShortRestNow(shortRestsHere, currentRestRules);
  const dailyRestCheck = canTakeDailyRestNow(restClock, currentRestRules);

  /** Advance the session clock and apply PF2e 16-hour Fatigue if the party pushes past a full day without rest. */
  const advanceClockWithFatigue = (minutes: number, note?: string) => {
    if (minutes <= 0) return;
    const wasFatigued = isFatiguedFromAwakeTime(restClock);
    const updated = advanceMinutes(restClock, minutes, note);
    const nowFatigued = isFatiguedFromAwakeTime(updated);
    setRestClock(
      !wasFatigued && nowFatigued
        ? advanceMinutes(restClock, minutes, `${note ? `${note} ` : ''}16+ hours awake without rest — party becomes Fatigued!`)
        : updated
    );
    if (!wasFatigued && nowFatigued) {
      setPartyConditions((prev) => {
        const next: Record<string, ConditionInstance[]> = {};
        for (const p of party) {
          const cur = prev[p.id] ?? [];
          next[p.id] = cur.some((c) => c.name === 'Fatigued') ? cur : [...cur, { name: 'Fatigued' }];
        }
        return next;
      });
      setRecoveryLog((prev) => [
        '16 hours without an 8-hour rest: the squad becomes Fatigued until resting for the night.',
        ...prev.slice(0, 12),
      ]);
    }
  };

  /** Parallel PF2e 10-minute exploration recovery for party members not busy with Medicine/Crafting. */
  const runParallel10MinRecovery = (busyPcId?: string): string[] => {
    const notes: string[] = [];
    const gained: string[] = [];
    setPartyFocus((prev) => {
      const next = { ...prev };
      for (const p of party) {
        if (p.id === busyPcId) continue;
        const cur = prev[p.id] ?? p.focusPointsMax;
        if (p.focusPointsMax > 0 && cur < p.focusPointsMax) {
          const gain=p.className.toLowerCase()==='psychic'&&partyDaily[p.id]?.psychicNonClassFocusSpent!==true&&(partyDaily[p.id]?.psychicNonClassFocusSpent===false||p.focusSpells.length===0)?2:1;
          next[p.id] = Math.min(p.focusPointsMax,cur+gain);
          gained.push(p.name+' (+'+(next[p.id]-cur)+' Focus)');
        }
      }
      return next;
    });
    const psychics=party.filter(p=>p.id!==busyPcId&&p.className.toLowerCase()==='psychic'&&p.focusPointsMax>0);
    if(psychics.length)setPartyDaily(prev=>{const next={...prev};for(const p of psychics)next[p.id]={...prev[p.id],psychicNonClassFocusSpent:false};return next;});
    const vialers = party.filter((p) => {
      if (p.id === busyPcId || !isAlchemist(p)) return false;
      const v = partyDaily[p.id]?.vials;
      return v && v.current < v.max;
    });
    if (vialers.length) {
      setPartyDaily((prev) => {
        const next = { ...prev };
        for (const p of vialers) next[p.id] = regainVials(prev[p.id]) ?? prev[p.id];
        return next;
      });
    }
    const healed = party.filter(
      (p) =>
        p.id !== busyPcId &&
        (partyHp[p.id] ?? p.maxHp) >= p.maxHp &&
        (partyConditions[p.id] ?? []).some((c) => c.name === 'Wounded')
    );
    if (healed.length) {
      setPartyConditions((prev) => {
        const next = { ...prev };
        for (const p of healed) next[p.id] = (prev[p.id] ?? []).filter((c) => c.name !== 'Wounded');
        return next;
      });
    }
    if (gained.length) notes.push(`${gained.join(', ')} Refocus`);
    if (vialers.length) notes.push(`${vialers.map((p) => p.name).join(', ')} gather 2 vials`);
    if (healed.length) notes.push(`${healed.map((p) => p.name).join(', ')} clear Wounded`);
    return notes;
  };

  /**
   * 10-Minute Between-Combat Recovery Actions (Treat Wounds, Refocus, Repair Shield)
   */
  const handleTreatWounds = (medic: CharacterSheet, patient: CharacterSheet, snack = false) => {
    if (!shortRestCheck.allowed) return;
    if (treatWoundsCooldown(restClock, patient.id) > 0) return;
    const rank = medic.skills?.medicine?.profRank ?? 0;
    if (rank < 2) return; // Treat Wounds requires being trained in Medicine.
    const mod = medic.skills?.medicine?.modifier ?? 0;
    // DC tiers by proficiency: trained 15, expert 20 (+10 HP), master 30 (+30), legendary 40 (+50).
    const tier = chooseMedicineTier(mod, rank);
    const nat = rollD20();
    const deg = evaluateDegreeOfSuccess(nat, nat + mod, tier.dc);
    let heal = 0;
    const medicBonus = medicHealingBonus(medic, tier.dc);
    if (deg === 'criticalSuccess') heal = rollFormula('4d8').total + tier.bonus + medicBonus;
    else if (deg === 'success') heal = rollFormula('2d8').total + tier.bonus + medicBonus;
    else if (deg === 'criticalFailure') heal = -rollFormula('1d8').total;
    const snackBonus = hillockTreatWoundsBonus(patient,deg,snack);
    heal += snackBonus;

    setPartyHp((prev) => ({
      ...prev,
      [patient.id]: Math.max(0, Math.min(patient.maxHp, (prev[patient.id] ?? patient.maxHp) + heal)),
    }));
    // A successful Treat Wounds also removes the wounded condition.
    if (deg === 'success' || deg === 'criticalSuccess') {
      setPartyConditions((prev) => ({ ...prev, [patient.id]: (prev[patient.id] ?? []).filter((c) => c.name !== 'Wounded') }));
    }
    // Other party members Refocus / gather vials in parallel during the same 10-minute window!
    const parallelNotes = runParallel10MinRecovery(medic.id);
    playSfx(heal > 0 ? 'heal' : 'miss');
    const line = `${medic.name} Treat Wounds on ${patient.name} (Medicine ${nat + mod} vs DC ${tier.dc} → ${degreeLabel(deg)}): ${heal >= 0 ? `+${heal}` : heal} HP${snackBonus ? ` (snack +${snackBonus})` : ''}${
      deg === 'success' || deg === 'criticalSuccess' ? ', wounded removed' : ''
    }. ${patient.name} immune 1 h.${parallelNotes.length ? ` Meanwhile: ${parallelNotes.join('; ')}.` : ''}`;
    setShortRestsAtNode((prev) => ({ ...prev, [currentNode.id]: (prev[currentNode.id] ?? 0) + 1 }));
    // Treat Wounds takes 10 minutes; the patient is then immune to it for 1 hour.
    const wasFatigued = isFatiguedFromAwakeTime(restClock);
    const nextClock = logTreatWounds(takeShortRest(restClock, `${medic.name} spends 10 minutes treating ${patient.name}.`), patient.id, line);
    setRestClock(nextClock);
    setPartyConditions(prev=>Object.fromEntries(Object.entries(prev).map(([id,conditions])=>[id,id===medic.id?conditions:recoverRageFatigue(conditions,isFatiguedFromAwakeTime(nextClock))])));
    if (!wasFatigued && isFatiguedFromAwakeTime(nextClock)) {
      setPartyConditions((prev) =>
        Object.fromEntries(
          party.map((p) => {
            const cur = prev[p.id] ?? [];
            return [p.id, cur.some((c) => c.name === 'Fatigued') ? cur : [...cur, { name: 'Fatigued' }]];
          })
        )
      );
    }
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  /** Repair (10 minutes, Crafting): restores HP to a damaged shield. */
  const handleRepairShield = (crafter: CharacterSheet, owner: CharacterSheet) => {
    if (!shortRestCheck.allowed) return;
    if (!owner.shield) return;
    const rank = crafter.skills?.crafting?.profRank ?? 0;
    if (rank < 2) return;
    const mod = crafter.skills?.crafting?.modifier ?? 0;
    // The Repair DC is the item's level DC; the app assumes a level 0 shield (DC 14).
    const dc = getLevelDC(0);
    const nat = rollD20();
    const deg = evaluateDegreeOfSuccess(nat, nat + mod, dc);
    const steps = rank / 2; // trained 1, expert 2, master 3, legendary 4
    const delta =
      deg === 'criticalSuccess' ? 10 + 10 * steps : deg === 'success' ? 5 + 5 * steps : deg === 'criticalFailure' ? -rollFormula('2d6').total : 0;
    const cur = partyShieldHp[owner.id] ?? owner.shield.currentHp;
    const next = Math.max(0, Math.min(owner.shield.maxHp, cur + delta));
    setPartyShieldHp((prev) => ({ ...prev, [owner.id]: next }));
    const parallelNotes = runParallel10MinRecovery(crafter.id);
    playSfx(delta > 0 ? 'heal' : 'miss');
    const line = `${crafter.name} Repairs ${owner.name}'s ${owner.shield.name} (Crafting ${nat + mod} vs DC ${dc} → ${degreeLabel(deg)}): ${
      delta >= 0 ? `+${delta}` : delta
    } HP (${next}/${owner.shield.maxHp}).${parallelNotes.length ? ` Meanwhile: ${parallelNotes.join('; ')}.` : ''}`;
    setShortRestsAtNode((prev) => ({ ...prev, [currentNode.id]: (prev[currentNode.id] ?? 0) + 1 }));
    setRestClock((c) => takeShortRest(c, line));
    setPartyConditions(prev=>Object.fromEntries(Object.entries(prev).map(([id,conditions])=>[id,id===crafter.id?conditions:recoverRageFatigue(conditions,isFatiguedFromAwakeTime(takeShortRest(restClock,line)))])));
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  /** 10-minute rest: each character with a focus pool Refocuses (+1 Focus Point). Shields need the Repair action. */
  const handleShortRest = () => {
    if (!shortRestCheck.allowed) return;
    const parallelNotes = runParallel10MinRecovery();
    playSfx('heal');
    const line = parallelNotes.length ? `10-minute rest: ${parallelNotes.join('; ')}.` : '10-minute rest (clock +10 min).';
    setShortRestsAtNode((prev) => ({ ...prev, [currentNode.id]: (prev[currentNode.id] ?? 0) + 1 }));
    const wasFatigued = isFatiguedFromAwakeTime(restClock);
    const nextClock = takeShortRest(restClock, line);
    setRestClock(nextClock);
    setPartyConditions(prev=>Object.fromEntries(Object.entries(prev).map(([id,conditions])=>[id,recoverRageFatigue(conditions,isFatiguedFromAwakeTime(nextClock))])));
    if (!wasFatigued && isFatiguedFromAwakeTime(nextClock)) {
      setPartyConditions((prev) =>
        Object.fromEntries(
          party.map((p) => {
            const cur = prev[p.id] ?? [];
            return [p.id, cur.some((c) => c.name === 'Fatigued') ? cur : [...cur, { name: 'Fatigued' }]];
          })
        )
      );
    }
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  /** Spell Substitution occupies the wizard's own ten-minute activity. */
  const handleWizardSubstitution=(pcId:string,selection:WizardSubstitutionSelection)=>{
    if(!shortRestCheck.allowed)return;
    const pc=party.find(p=>p.id===pcId);
    if(!pc||(partyHp[pcId]??pc.currentHp)<=0||(partyConditions[pcId]??[]).some(c=>['Unconscious','Dying','Paralyzed'].includes(c.name)))return;
    const plan=planWizardSubstitution({...pc,spellcasters:partyCasters[pc.id]??pc.spellcasters},selection,true);
    if(!plan)return;
    setPartyCasters(prev=>({...prev,[pc.id]:plan}));
    const notes=runParallel10MinRecovery(pc.id);
    const line=`${pc.name} substitutes ${selection.oldName} → ${selection.newName} (rank ${selection.rank}, 10 min).${notes.length?' Meanwhile: '+notes.join('; ')+'.':''}`;
    setShortRestsAtNode(prev=>({...prev,[currentNode.id]:(prev[currentNode.id]??0)+1}));
    advanceClockWithFatigue(10,line);
    setRecoveryLog(prev=>[line,...prev.slice(0,12)]);
  };

  /** Familiar Focus: once per day the familiar restores 1 Focus Point. */
  const handleFamiliarFocus = (pc: CharacterSheet) => {
    if (!familiarFocusAvailable(pc, partyDaily[pc.id], restClock.day)) return;
    setPartyFocus((prev) => ({ ...prev, [pc.id]: Math.min(pc.focusPointsMax, (prev[pc.id] ?? pc.focusPointsMax) + 1) }));
    setPartyDaily((prev) => ({ ...prev, [pc.id]: { ...prev[pc.id], familiarFocusDay: restClock.day } }));
    const line = `${pc.name}'s familiar uses Familiar Focus: +1 Focus Point.`;
    setRestClock((c) => ({ ...c, log: [{ at: c.totalMinutes, day: c.day, kind: 'note' as const, text: line }, ...c.log].slice(0, 40) }));
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  /** Rest for the night (8 hours) and make daily preparations. */
  const handleDailyRest = () => {
    if (!dailyRestCheck.allowed) return;
    const summary: string[] = [];
    setPartyHp((prev) => {
      const next = { ...prev };
      for (const p of party) {
        const cur = prev[p.id] ?? p.maxHp;
        const gain = Math.min(p.maxHp - cur, nightlyRestHp(p));
        next[p.id] = cur + Math.max(0, gain);
        if (gain > 0) summary.push(`${p.name} regains ${gain} HP (${next[p.id]}/${p.maxHp}).`);
      }
      return next;
    });
    // A full night's rest: fatigued ends, doomed and drained drop by 1, wounded ends at full HP.
    setPartyConditions((prev) => {
      const next: Record<string, ConditionInstance[]> = {};
      for (const p of party) {
        const restedHp = Math.min(p.maxHp, (partyHp[p.id] ?? p.maxHp) + nightlyRestHp(p));
        next[p.id] = (prev[p.id] ?? [])
          .filter((c) => c.name !== 'Fatigued')
          .filter((c) => !(c.name === 'Wounded' && restedHp >= p.maxHp))
          .map((c) => (c.name === 'Doomed' || c.name === 'Drained' ? { ...c, value: (c.value ?? 1) - 1 } : c))
          .filter((c) => !((c.name === 'Doomed' || c.name === 'Drained') && (c.value ?? 0) <= 0));
      }
      return next;
    });
    setBattleMedicineImmunity({});
    setPartyFocus(Object.fromEntries(party.map((p) => [p.id, p.focusPointsMax])));
    setPartyCasters((prev) =>
      Object.fromEntries(party.map((p) => [p.id, (prev[p.id] ?? p.spellcasters).map(refreshSlots)]))
    );
    setPartyDaily((prev) => Object.fromEntries(party.map((p) => [p.id, refreshDailyResources({ ...p, spellcasters: partyCasters[p.id] ?? p.spellcasters }, prev[p.id])])));
    if (party.some((p) => partyDaily[p.id]?.vials)) summary.push('Versatile vials refilled.');
    if (party.some((p) => partyDaily[p.id]?.staff)) summary.push('Prepared staves recharged.');
    if (party.some((p) => p.focusPointsMax > 0)) summary.push('Focus Points refilled.');
    if (party.some((p) => p.spellcasters.length > 0)) summary.push('All spell slots restored.');
    const nextDay = restClock.day + 1;
    setRestClock((c) => takeDailyRest(c, `The party rests 8 hours. Day ${nextDay} begins with daily preparations.`));
    setRecoveryLog((prev) => [`Night's rest: Day ${nextDay} begins.`, ...prev.slice(0, 12)]);
    setConfirmDailyRest(false);
    playSfx('heal');
    setDailyPrep({ summary: [`Day ${nextDay} begins.`, ...summary] });
  };

  const handleSaveDailyPrep = (patches: Record<string, DailyPrepPatch>) => {
    setPartyCasters((prev) => {
      const next = { ...prev };
      for (const [id, patch] of Object.entries(patches)) next[id] = patch.spellcasters;
      return next;
    });
    setPartyDaily((prev) => {
      const next = { ...prev };
      for (const [id, patch] of Object.entries(patches)) if (patch.daily) next[id] = patch.daily;
      return next;
    });
    for (const [id, patch] of Object.entries(patches)) {
      const pc = party.find((p) => p.id === id);
      if (!pc || !onUpdateCharacter) continue;
      // Save the preparations (not today's spent slots) so they carry into future days and sessions.
      onUpdateCharacter({
        ...pc,
        spellcasters: patch.spellcasters.map(refreshSlots),
        feats: patch.feats,
        companions: patch.companions ?? pc.companions,
        daily: patch.daily ?? pc.daily,
      });
    }
    setDailyPrep(null);
  };
  return { currentRestRules, shortRestsHere, shortRestCheck, dailyRestCheck, advanceClockWithFatigue, handleTreatWounds, handleRepairShield, handleShortRest, handleFamiliarFocus, handleDailyRest, handleSaveDailyPrep, handleWizardSubstitution };
}
