import {cohesionTreatment,treatedWithoutToolkit} from '../ancestryCombatPassives';
import {spendAncestryDailyUse} from '../ancestryReactions';
import {planStandbyReselection} from '../rules/spellcasting/magusSpellcasting';
import {mortalHealingDegree} from '../rules/integration/divineHealing';
import {canPatchEquipment,settleEquipmentHp} from '../rules/resolution/equipmentDurability';
import {ownsImprovisedRepair} from '../rules/integration/combatRepair';
import {createFamiliarRecoveryActions} from './familiarRecoveryActions';
import {effectiveExplorationSkillRank} from '../rules/integration/temporaryMutagenSkills';
import {repairConstructVitality} from './constructMaintenance';
import {constructVitalityValid,companionVitalityEntry} from './companionVitality';
import {planInnovationRetuning} from '../rules/integration/inventorInnovation';
import {partyRecoveryToolkit,repairPractitionerEligible,recoveryMedicineModifier,recoveryRepairModifier} from './recoveryToolkits';
import {recoverOwnedCompanion} from '../pf2eCompanions';
import {companionVitality,resizeCompanionVitality,projectCompanionVitality,type CompanionHpByOwner} from './companionVitality';
import {canParticipate,projectSessionParty,challengeModifier,challengePerceptionDC} from './challengeChecks';
import {nightlyArmorOption} from '../inventoryArmor';
import {resolveEquipmentReference} from '../equipmentCompendium';
import {restClearsWounded,projectSessionVitality,sessionVitality,settleSessionHealing,settleNightlyVitality,settleTreatmentVitality,sessionDeathMaximum} from '../rules/integration/sessionVitality';
import { medicHealingBonus } from '../rules/integration/dedicationCombatEffects';
import {planSlotReplacement,type SlotReplacementSelection} from '../rules/spellcasting/preparedSlotReplacement';
import type { Dispatch, SetStateAction } from 'react';
import type { CharacterSheet, ConditionInstance, DailyResources, SessionNode, SpellcasterProfile } from '../../types/pf2e';
import {validCommanderDailyPrep,validCommanderDrill} from '../commanderDrill';
import {animistApparitions,selectPrimaryApparition} from '../animistApparitions';
import {recoverRageFatigue} from '../playerRules';
import { advanceMinutes, canTakeDailyRestNow, canTakeShortRestNow, isFatiguedFromAwakeTime, logTreatWounds, nightlyRestHp, nightlyConditionReduction, hillockTreatWoundsBonus, resolveNodeRestRules, takeDailyRest, takeShortRest, canTreatWoundsTargets, treatWoundsImmunityMinutes, unusualTreatmentAvailable,recordUnusualTreatment,type RestClock } from '../restTracking';
import { chooseMedicineTier, degreeLabel, getLevelDC, rollD20, rollFormula } from '../pf2eRules';
import { refocusCursebound } from '../oracleClass';
import { restorativeFamiliarDice, hasFamiliarAbility, familiarFocusAvailable, isAlchemist, refocusGain, refreshDailyResources, regainVials, sacredGroundHealing } from '../dailyResources';
import { refreshSlots } from '../spellcasting';
import { playSfx } from '../sfx';
import { assuranceResult, canUseRiskySurgery, medicineHealingBonus, treatWoundsDegree, treatWoundsHealDice, canUseVasodilation,unusualTreatmentChoices,settleUnusualTreatment,performerTreatmentDegree,type UnusualTreatmentCondition,type TreatWoundsMode } from '../rules/exploration/medicineFeats';

import {ordinaryCombatItems} from '../combatCarriedItems';
import {canAttemptSkillAction} from '../rules/exploration/skillActionAccess';
import {repairMinutes,repairCheck,repairHpDelta} from '../rules/exploration/repairFeats';

import type {PartyCompiledEffects} from '../rules/integration/portableCompiledEffects';
import {restHealing,sunlightHealing,sunlightPatients,sunlightImmune,noteSunlight,type RestSurroundings} from './restHealing';
import {createDailyRecoveryActions} from './dailyRecoveryActions';

type Setter<T> = Dispatch<SetStateAction<T>>;
type ByPc<T> = Record<string, T>;

export interface SessionRecoveryContext {
  party: CharacterSheet[];
  currentNode: SessionNode;
  restClock: RestClock;
  shortRestsAtNode: ByPc<number>;
  partyHp: ByPc<number>;
  partyCompanionHp?:CompanionHpByOwner;
  campaignNowSeconds?:number;
  setPartyCompanionHp?:Setter<CompanionHpByOwner>;
  partyFocus: ByPc<number>;
  partyDaily: ByPc<DailyResources>;
  partyConditions: ByPc<ConditionInstance[]>;
  partyShieldHp: ByPc<number>;
  partyShieldPatches?:ByPc<boolean>;
  setPartyShieldPatches?:Setter<ByPc<boolean>>;
  partyCasters: ByPc<SpellcasterProfile[]>;
  setRestClock: Setter<RestClock>;
  setPartyHp: Setter<ByPc<number>>;
  setPartyFocus: Setter<ByPc<number>>;
  setPartyDaily: Setter<ByPc<DailyResources>>;
  setPartyConditions: Setter<ByPc<ConditionInstance[]>>;
  setPartyCompiledEffects?:Setter<PartyCompiledEffects>;
  setPartyShieldHp: Setter<ByPc<number>>;
  setPartyCasters: Setter<ByPc<SpellcasterProfile[]>>;
  setShortRestsAtNode: Setter<ByPc<number>>;
  setBattleMedicineImmunity: Setter<ByPc<string[]>>;
  setRecoveryLog: Setter<string[]>;
  setConfirmDailyRest: Setter<boolean>;
  setDailyPrep: Setter<{ summary: string[] } | null>;
  /** Surroundings the players declared for this rest. */
  restSurroundings?:readonly RestSurroundings[];
  onUpdateCharacter?: (pc: CharacterSheet) => void;
}

/** Session-scoped recovery actions; state remains owned by the session controller. */
export function createSessionRecoveryActions({ party, currentNode, restClock, shortRestsAtNode, partyHp, partyFocus, partyDaily, partyConditions, partyShieldHp,partyShieldPatches,setPartyShieldPatches, partyCasters, partyCompanionHp, campaignNowSeconds, restSurroundings, setRestClock, setPartyHp, setPartyCompanionHp, setPartyFocus, setPartyDaily, setPartyConditions,setPartyCompiledEffects, setPartyShieldHp, setPartyCasters, setShortRestsAtNode, setBattleMedicineImmunity, setRecoveryLog, setConfirmDailyRest, setDailyPrep, onUpdateCharacter }: SessionRecoveryContext) {
  const liveParty=projectSessionParty(party,partyHp,partyConditions);
  const eligible=liveParty.filter(canParticipate);
  const currentRestRules = resolveNodeRestRules(currentNode);
  const shortRestsHere = shortRestsAtNode[currentNode.id] ?? 0;
  const shortRestCheck = canTakeShortRestNow(shortRestsHere, currentRestRules);
  const dailyRestCheck = Object.values(partyConditions).some(cs=>cs.some(c=>c.name==='Dying'))?{allowed:false,reason:'Resolve Dying before resting.'}:canTakeDailyRestNow(restClock, currentRestRules);

  /** Apply only the actors' own crossed fatigue thresholds. */
  const applyAwakeFatigue=(before:RestClock,after:RestClock)=>{
    const affected=party.filter(p=>!isFatiguedFromAwakeTime(before,p.id)&&isFatiguedFromAwakeTime(after,p.id));
    if(!affected.length)return;
    setPartyConditions(prev=>{const next={...prev};for(const p of affected){const cur=prev[p.id]??[];if(!cur.some(c=>c.name==='Fatigued'))next[p.id]=[...cur,{name:'Fatigued'}];}return next;});
    setRecoveryLog(prev=>[affected.map(p=>p.name).join(', ')+' reached 16 hours awake and became Fatigued.',...prev.slice(0,12)]);
  };
  /** Advance the session clock and apply PF2e 16-hour Fatigue if the party pushes past a full day without rest. */
  let clockCursor=restClock;
  const advanceClockWithFatigue = (minutes: number, note?: string) => {
    if (minutes <= 0) return;
    const before=clockCursor;
    clockCursor=advanceMinutes(before,minutes,note);
    setRestClock(previous=>advanceMinutes(previous,minutes,note));
    applyAwakeFatigue(before,clockCursor);
  };

  const healSession=(pc:CharacterSheet,amount:number)=>{
    const before=sessionVitality(pc,partyHp[pc.id]??pc.currentHp,partyConditions[pc.id]??[]);
    if(!amount||before.dead||before.hp>=before.maxHp)return;
    const after=settleSessionHealing(before,amount,{side:'pc',carriedItems:ordinaryCombatItems(pc)});
    return {pc,after,gained:after.hp-before.hp};
  };
  const applyHealing=(healed:readonly {pc:CharacterSheet;after:ReturnType<typeof settleSessionHealing>;gained:number}[])=>{
    setPartyHp(prev=>({...prev,...Object.fromEntries(healed.map(h=>[h.pc.id,h.after.hp]))}));
    setPartyConditions(prev=>({...prev,...Object.fromEntries(healed.map(h=>[h.pc.id,projectSessionVitality(prev[h.pc.id]??[],h.after)]))}));
  };

  /** Parallel PF2e 10-minute exploration recovery for party members not busy with Medicine/Crafting. */
  const runParallel10MinRecovery = (busyPcId?: string): string[] => {
    const notes: string[] = [];
    const gained: string[] = [];
    const retuning=planInnovationRetuning(eligible,partyDaily,busyPcId);
    if(retuning.note){setPartyDaily(retuning.apply);notes.push(retuning.note);}
    setPartyFocus((prev) => {
      const next = { ...prev };
      for (const p of eligible) {
        if (p.id === busyPcId||retuning.ids.has(p.id)) continue;
        const cur = prev[p.id] ?? p.focusPointsMax;
        if (p.focusPointsMax > 0 && cur < p.focusPointsMax) {
          next[p.id] = cur+refocusGain(p,partyDaily[p.id],cur);
          gained.push(p.name+' (+'+(next[p.id]-cur)+' Focus)');
        }
      }
      return next;
    });
    // Refocus is available even at full Focus. Other ten-minute activities occupy this window.
    if(setPartyCompanionHp){
      for(const pc of eligible){
        if(pc.id===busyPcId||retuning.ids.has(pc.id)||!(pc.focusPointsMax>0)||!hasFamiliarAbility(pc,'Focused Rejuvenation'))continue;
        const fam=pc.companions?.find(c=>c.kind==='familiar');
        if(!fam)continue;
        const hp=partyCompanionHp?.[pc.id]?.[fam.id]??companionVitalityEntry(fam);
        if(typeof hp!=='number'||hp<=0||hp>=fam.maxHp)continue;
        setPartyCompanionHp(prev=>{
          const live=prev[pc.id]?.[fam.id]??hp;
          if(typeof live!=='number'||live<=0||live>=fam.maxHp)return prev;
          return {...prev,[pc.id]:{...prev[pc.id],[fam.id]:Math.min(fam.maxHp,live+pc.level)}};
        });
        notes.push(`${fam.name} recovers ${Math.min(fam.maxHp-hp,pc.level)} HP from Focused Rejuvenation`);
      }
    }
    const psychics=eligible.filter(p=>p.id!==busyPcId&&p.className.toLowerCase()==='psychic'&&p.focusPointsMax>0);
    if(psychics.length)setPartyDaily(prev=>{const next={...prev};for(const p of psychics)next[p.id]={...prev[p.id],psychicNonClassFocusSpent:false};return next;});
    const vialers = eligible.filter((p) => {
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
    // Refocus reduces the oracle's cursebound condition by 1 (the only way to reduce it).
    const cursed = eligible.filter((p) => p.id !== busyPcId && p.focusPointsMax > 0 && (partyConditions[p.id] ?? []).some((c) => c.name === 'Cursebound'));
    if (cursed.length) {
      setPartyConditions((prev) => {
        const next = { ...prev };
        for (const p of cursed) next[p.id] = refocusCursebound({ conditions: prev[p.id] ?? [] }).conditions;
        return next;
      });
      notes.push(`${cursed.map((p) => p.name).join(', ')} ease${cursed.length === 1 ? 's' : ''} their curse (cursebound −1)`);
    }
    const mending=eligible.flatMap(p=>{
      const rest=p.id===busyPcId?undefined:restHealing(p,restSurroundings);
      const healed=rest?.amount?healSession(p,rest.amount):undefined;
      return healed?[{...healed,...rest!}]:[];
    });
    if(mending.length){
      // Treat Wounds may have settled first, so add to what it left. A waking hero's conditions don't change.
      setPartyHp(prev=>({...prev,...Object.fromEntries(mending.flatMap(m=>{const now=prev[m.pc.id]??m.pc.currentHp;return now>0?[[m.pc.id,Math.min(m.after.maxHp,now+m.amount)]]:[];}))}));
      notes.push(mending.map(m=>`${m.pc.name} +${m.gained} HP (${m.sources.join(', ')})`).join(', '));
    }
    const healed = party.filter(
      (p) =>
        p.id !== busyPcId &&
        restClearsWounded(p,partyHp[p.id]??p.maxHp,partyConditions[p.id]??[],10)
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
  const handleTreatWounds = (medic: CharacterSheet, patient: CharacterSheet, additionalPatients: CharacterSheet[] = [], mode:TreatWoundsMode='normal', snack=false, unusualCondition?:UnusualTreatmentCondition) => {
    if (!shortRestCheck.allowed) return;
    // Resolve the current party records rather than trusting stale UI objects.
    const practitioner=eligible.find(p=>p.id===medic.id);
    const patients=[patient,...additionalPatients].map(p=>party.find(member=>member.id===p.id));
    const toolkit=partyRecoveryToolkit(liveParty,'healing');
    if(!practitioner||patients.some(p=>!p)||mode!=='blood'&&!toolkit&&!patients.every(p=>treatedWithoutToolkit(p!))||mode==='blood'&&!canUseVasodilation(practitioner,partyHp[practitioner.id]??practitioner.currentHp))return;
    const targets=patients.filter((p):p is CharacterSheet=>!!p);
    if(targets.some(p=>(partyConditions[p.id]??[]).some(c=>c.name==='Dead')))return;
    const skill=mode==='nature'||mode==='nature-assurance'?'nature':'medicine';
    const assured=mode==='assurance'||mode==='nature-assurance';
    if(!canTreatWoundsTargets(restClock,practitioner,targets.map(p=>p.id),skill))return;
    const rank = effectiveExplorationSkillRank(practitioner,skill)??0;
    const patientModifiers=new Map(targets.map(patient=>[patient.id,recoveryMedicineModifier(practitioner,toolkit,mode,rank,'freshMedicineIngredients' in currentNode&&currentNode.freshMedicineIngredients===true,'wildernessMedicine' in currentNode&&currentNode.wildernessMedicine===true,liveParty.find(p=>p.id===patient.id))] as const));
    // Ward Medic shares a d20 and DC, not a target-specific status penalty.
    const mod=Math.min(...patientModifiers.values());
    const fixed=assuranceResult(practitioner,skill,practitioner.level,rank);
    if(assured&&fixed===undefined)return;
    if(mode==='risky-surgery'&&(targets.length!==1||!canUseRiskySurgery(practitioner,rank,partyHp[targets[0].id]??targets[0].maxHp)))return;
    const unusual=unusualCondition&&skill==='medicine'&&unusualTreatmentAvailable(restClock,targets[0].id)?unusualTreatmentChoices(practitioner,partyConditions[targets[0].id]??[],targets[0].id).find(c=>c.name===unusualCondition):undefined;
    if(unusualCondition&&!unusual)return;
    let tier=assured
      ? ([{dc:15,bonus:0,rank:2},{dc:20,bonus:10,rank:4},{dc:30,bonus:30,rank:6},{dc:40,bonus:50,rank:8}].filter(t=>rank>=t.rank&&fixed!>=t.dc).pop()??{dc:15,bonus:0})
      : chooseMedicineTier(mod+(mode==='risky-surgery'?2:0),rank);
    if(unusual&&tier.dc<unusual.dc){
      if(assured&&fixed!<unusual.dc)return;
      tier={dc:unusual.dc,bonus:unusual.dc===30?30:10};
    }
    // Surgery damage precedes treatment; Assurance consumes no d20.
    const surgeryDamage=mode==='risky-surgery'?rollFormula('1d8').total:0;
    const natural=assured?undefined:rollD20();
    const results=targets.map(patient=>{
      const raw=treatWoundsDegree(mode,patientModifiers.get(patient.id)!,tier.dc,natural,fixed);
      const livePatient=liveParty.find(p=>p.id===patient.id);
      const rolled=mortalHealingDegree(practitioner,partyDaily[patient.id]??patient.daily,skill==='medicine'&&livePatient?performerTreatmentDegree(practitioner,raw.degree,rank,effectiveExplorationSkillRank(practitioner,'performance')??0,()=>({modifier:challengeModifier(practitioner,'performance'),dc:challengePerceptionDC(livePatient,practitioner.id)}),()=>rollD20()):raw.degree,campaignNowSeconds);
      const cohesion=cohesionTreatment(patient,partyDaily[patient.id]??patient.daily,rolled),deg=cohesion.degree;
      const patientCheck={...raw,degree:deg};
      let heal=0;
      if(deg==='criticalSuccess'||deg==='success'){
        const tw=treatWoundsHealDice(practitioner,deg,skill);
        heal=rollFormula(tw.formula).total+tier.bonus+tw.statusBonus;
      }else if(deg==='criticalFailure')heal=-rollFormula('1d8').total;
      // Resolve both circumstance bonuses together; Godless Healing is independent.
      heal+=medicineHealingBonus(patient,deg,medicHealingBonus(practitioner,tier.dc));
      const snackBonus=hillockTreatWoundsBonus(patient,deg,snack);
      heal+=snackBonus;
      return {patient,heal,snackBonus,check:patientCheck,cohesion:cohesion.spent};
    });
    const check=results[0].check,deg=check.degree;
    const success=results.some(r=>r.check.degree==='success'||r.check.degree==='criticalSuccess');
    const split=results.some(r=>r.check.total!==check.total||r.check.degree!==deg);
    const settled=new Map(results.map(({patient,heal,check})=>[patient.id,settleTreatmentVitality(patient,partyHp[patient.id]??patient.maxHp,partyConditions[patient.id]??[],heal,surgeryDamage+(mode==='blood'&&patient.id===practitioner.id?1:0),check.degree==='success'||check.degree==='criticalSuccess',sessionDeathMaximum(patient),{sheet:patient,daily:partyDaily[patient.id]??patient.daily})]));
    // Blood is paid by the practitioner, not the patient. No separate recovery action or second check.
    if(mode==='blood'&&!settled.has(practitioner.id))settled.set(practitioner.id,settleTreatmentVitality(practitioner,partyHp[practitioner.id]??practitioner.currentHp,partyConditions[practitioner.id]??[],0,1,false,sessionDeathMaximum(practitioner),{sheet:practitioner,daily:partyDaily[practitioner.id]??practitioner.daily}));
    const treated=settled.get(targets[0].id)!;
    const reduced=unusual&&settleUnusualTreatment(practitioner,treated.conditions,unusual.name,tier.dc,deg,true,targets[0].id);
    if(reduced)settled.set(targets[0].id,{...treated,conditions:reduced});
    setPartyDaily(prev=>({...prev,...Object.fromEntries([...settled].flatMap(([id,result])=>result.daily?[[id,result.daily]]:[]))}));
    if(results.some(r=>r.cohesion))setPartyDaily(prev=>({...prev,...Object.fromEntries(results.flatMap(({patient:p,cohesion})=>cohesion?[[p.id,spendAncestryDailyUse(prev[p.id]??p.daily,cohesion)]]:[]))}));
    setPartyHp(prev=>({...prev,...Object.fromEntries([...settled].map(([id,result])=>[id,result.hp]))}));
    setPartyConditions(prev=>({...prev,...Object.fromEntries([...settled].map(([id,result])=>[id,result.conditions]))}));
    const parallelNotes=runParallel10MinRecovery(practitioner.id);
    playSfx(success?'heal':'miss');
    const immunity=treatWoundsImmunityMinutes(practitioner);
    const names=targets.map(p=>p.name).join(', ');
    const line=practitioner.name+' Treat Wounds'+(targets.length>1?' (Ward Medic)':'')+
      (assured?' (Assurance)':mode==='risky-surgery'?' (Risky Surgery)':'')+' on '+names+
      (split?' (shared roll '+natural+' vs DC '+tier.dc+'): ':' ('+(skill==='nature'?'Nature':'Medicine')+' '+check.total+' vs DC '+tier.dc+' → '+degreeLabel(deg)+'): ')+
      (surgeryDamage?'Surgery deals '+surgeryDamage+' slashing damage first; ':'')+(mode==='blood'?'Vasodilation: '+practitioner.name+' spends 1 HP; ':'')+results.map(r=>r.cohesion?r.cohesion+' makes the treatment of '+r.patient.name+' one degree better; ':'').join('')+(reduced?'Unusual Treatment reduces '+unusual!.name+' on '+targets[0].name+'; ':'')+
      results.map(({patient,heal,snackBonus,check})=>patient.name+(split?' ('+check.total+' → '+degreeLabel(check.degree)+')':'')+' '+(heal>=0?'+':'')+heal+' HP'+(snackBonus?' (snack +'+snackBonus+')':'')).join('; ')+
      (success?(split?', wounded removed on successful targets':', wounded removed'):'')+'. Immunity '+immunity+' min from activity start.'+
      (parallelNotes.length?' Meanwhile: '+parallelNotes.join('; ')+'.':'');
    setShortRestsAtNode(prev=>({...prev,[currentNode.id]:(prev[currentNode.id]??0)+1}));
    let nextClock=takeShortRest(restClock,practitioner.name+' spends 10 minutes treating '+names+'.');
    for(const {patient} of results)nextClock=logTreatWounds(nextClock,patient.id,line,restClock.totalMinutes,immunity);
    if(reduced)nextClock=recordUnusualTreatment(nextClock,targets[0].id);
    setRestClock(nextClock);
    setPartyConditions(prev=>Object.fromEntries(Object.entries(prev).map(([id,conditions])=>[id,id===practitioner.id?conditions:recoverRageFatigue(conditions,isFatiguedFromAwakeTime(nextClock,id))])));
    applyAwakeFatigue(restClock,nextClock);
    setRecoveryLog(prev=>[line,...prev.slice(0,12)]);
  };

  /** Repair uses the published shield level where its source is known. */
  const handleRepairShield = (crafter: CharacterSheet, owner: CharacterSheet, fixed=false) => {
    if (!shortRestCheck.allowed) return;
    const practitioner=eligible.find(p=>p.id===crafter.id),patient=party.find(p=>p.id===owner.id);
    const toolkit=partyRecoveryToolkit(liveParty,'repair');
    if(!practitioner||!patient?.shield||!repairPractitionerEligible(practitioner,toolkit))return;
    const shield=patient.shield;
    const cur=partyShieldHp[patient.id]??shield.currentHp;
    if(cur<=0||cur>=shield.maxHp||!canAttemptSkillAction(practitioner,effectiveExplorationSkillRank(practitioner,'crafting'),0))return;
    const source=resolveEquipmentReference(shield.equipmentSourceId,[shield.name],'shield');
    if(shield.equipmentSourceId&&!source)return;
    const dc=getLevelDC(source?.l??0);
    const check=repairCheck(practitioner,dc,fixed,fixed?undefined:rollD20(),recoveryRepairModifier(practitioner,toolkit));
    if(!check)return;
    const delta=repairHpDelta(check.rank,check.degree,shield.hardness,check.degree==='criticalFailure'?rollFormula('2d6').total:0,practitioner);
    const next=Math.max(0,Math.min(shield.maxHp,cur+delta));
    const minutes=repairMinutes(practitioner,!!toolkit);
    setPartyShieldHp(prev=>({...prev,[patient.id]:next}));
    const patched=settleEquipmentHp({...shield,currentHp:cur,temporaryPatch:(partyShieldPatches?.[patient.id]??shield.temporaryPatch)?true:undefined},next);
    setPartyShieldPatches?.(prev=>({...prev,[patient.id]:!!patched.temporaryPatch}));
    // Faster Repair activities do not grant allies a full ten-minute activity.
    const parallelNotes=minutes>=10?runParallel10MinRecovery(practitioner.id):[];
    playSfx(delta>0?'heal':'miss');
    const line=practitioner.name+' Repairs '+patient.name+"'s "+shield.name+
      ' (Crafting '+(fixed?'Assurance ':'')+check.total+' vs DC '+dc+' → '+degreeLabel(check.degree)+', '+minutes+' min): '+
      (delta>=0?'+':'')+delta+' HP ('+next+'/'+shield.maxHp+').'+(parallelNotes.length?' Meanwhile: '+parallelNotes.join('; ')+'.':'');
    setShortRestsAtNode(prev=>({...prev,[currentNode.id]:(prev[currentNode.id]??0)+1}));

    const nextClock=takeShortRest(restClock,line,minutes);
    setRestClock(nextClock);
    setPartyConditions(prev=>Object.fromEntries(Object.entries(prev).map(([id,conditions])=>[id,id===practitioner.id?conditions:recoverRageFatigue(conditions,isFatiguedFromAwakeTime(nextClock,id))])));
    applyAwakeFatigue(restClock,nextClock);
    setRecoveryLog(prev=>[line,...prev.slice(0,12)]);
  };

  const handlePatchShield=(crafter:CharacterSheet,owner:CharacterSheet)=>{
    if(!shortRestCheck.allowed||!setPartyShieldPatches)return;
    const actor=eligible.find(p=>p.id===crafter.id),patient=party.find(p=>p.id===owner.id);
    if(!actor||!ownsImprovisedRepair(actor)||!patient?.shield)return;
    const shield={...patient.shield,currentHp:partyShieldHp[patient.id]??patient.shield.currentHp,temporaryPatch:(partyShieldPatches?.[patient.id]??patient.shield.temporaryPatch)?true as const:undefined};
    if(!canPatchEquipment(shield))return;
    setPartyShieldPatches(prev=>({...prev,[patient.id]:true}));
    const line=actor.name+' patches '+patient.name+"'s "+shield.name+' (shoddy; no HP restored).';
    const nextClock=takeShortRest(restClock,line,.1);
    setRestClock(nextClock);applyAwakeFatigue(restClock,nextClock);
    setRecoveryLog(prev=>[line,...prev.slice(0,12)]);
  };

  const handleRepairConstruct=(crafter:CharacterSheet,owner:CharacterSheet,companionId:string,fixed=false)=>{
    if(!shortRestCheck.allowed||!setPartyCompanionHp)return;
    const practitioner=eligible.find(p=>p.id===crafter.id),patient=party.find(p=>p.id===owner.id);
    const comp=patient?.companions?.find(c=>c.id===companionId);
    const kit=partyRecoveryToolkit(liveParty,'repair');
    if(!practitioner||!patient||!comp||!repairPractitionerEligible(practitioner,kit))return;
    const entry=partyCompanionHp?.[patient.id]?.[comp.id]??companionVitalityEntry(comp);
    if(!constructVitalityValid(entry,comp.maxHp)||entry.destroyed||entry.breakage.sparking||entry.hp>=comp.maxHp)return;
    const dc=getLevelDC(patient.level),minutes=repairMinutes(practitioner,!!kit);
    const check=repairCheck(practitioner,dc,fixed,fixed?undefined:rollD20(),recoveryRepairModifier(practitioner,kit));
    if(!check)return;
    const criticalDamage=check.degree==='criticalFailure'?rollFormula('2d6').total:0;
    const result=repairConstructVitality(patient,comp,entry,check.rank,check.degree,criticalDamage,minutes,campaignNowSeconds);
    if(!result)return;
    setPartyCompanionHp(prev=>({...prev,[patient.id]:{...prev[patient.id],[comp.id]:result}}));
    const parallel=minutes>=10?runParallel10MinRecovery(practitioner.id):[];
    const line=practitioner.name+' Repairs '+comp.name+' (Crafting '+check.total+' vs DC '+dc+' → '+degreeLabel(check.degree)+', '+minutes+' min): '+result.hp+'/'+comp.maxHp+' HP.'+(parallel.length?' Meanwhile: '+parallel.join('; ')+'.':'');
    setShortRestsAtNode(prev=>({...prev,[currentNode.id]:(prev[currentNode.id]??0)+1}));
    const nextClock=takeShortRest(restClock,line,minutes);
    setRestClock(nextClock);applyAwakeFatigue(restClock,nextClock);
    setPartyConditions(prev=>Object.fromEntries(Object.entries(prev).map(([id,conditions])=>[id,id===practitioner.id?conditions:recoverRageFatigue(conditions,isFatiguedFromAwakeTime(nextClock,id))])));
    setRecoveryLog(prev=>[line,...prev.slice(0,12)]);playSfx(result.hp>entry.hp?'heal':'miss');
  };

  /** 10-minute rest: each character with a focus pool Refocuses (+1 Focus Point). Shields need the Repair action. */
  const performShortRest = (extraNote?:string,busyPcId?:string,leadMinutes=0) => {
    if (!shortRestCheck.allowed) return;
    const parallelNotes = runParallel10MinRecovery(busyPcId);
    playSfx('heal');
    if(extraNote)parallelNotes.push(extraNote);
    const line = parallelNotes.length ? `10-minute rest: ${parallelNotes.join('; ')}.` : '10-minute rest (clock +10 min).';
    setShortRestsAtNode((prev) => ({ ...prev, [currentNode.id]: (prev[currentNode.id] ?? 0) + 1 }));

    const nextClock = takeShortRest(leadMinutes?advanceMinutes(restClock,leadMinutes):restClock, line);
    setRestClock(nextClock);
    setPartyConditions(prev=>Object.fromEntries(Object.entries(prev).map(([id,conditions])=>[id,recoverRageFatigue(conditions,isFatiguedFromAwakeTime(nextClock,id))])));
    applyAwakeFatigue(restClock,nextClock);
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  const handleShortRest=()=>performShortRest();

  /** Sacred Ground: the party stays in the prayed-over area for its full 10 minutes. */
  const handleSacredGround=(pcId:string)=>{
    const cleric=eligible.find(p=>p.id===pcId);
    if(!shortRestCheck.allowed||!cleric)return;
    const healed=party.flatMap(pc=>healSession(pc,sacredGroundHealing(cleric,pc))??[]);
    applyHealing(healed);
    performShortRest(cleric.name+' prays for Sacred Ground (1 min)'+(healed.length?': '+healed.map(h=>h.pc.name+' +'+h.gained+' HP').join(', '):''),undefined,1);
  };

  const sunlightSpent=(patient:CharacterSheet)=>sunlightImmune(partyDaily[patient.id]??patient.daily,campaignNowSeconds);
  /** Sunlight Healing takes the conrasu's whole ten minutes; whoever it mends is then immune for a day. */
  const handleSunlightHealing=(pcId:string,patientId=pcId)=>{
    const pc=eligible.find(p=>p.id===pcId),healing=pc&&sunlightHealing(pc);
    const patient=pc&&sunlightPatients(pc,party).find(p=>p.id===patientId);
    if(!shortRestCheck.allowed||!healing||!patient||sunlightSpent(patient))return;
    const healed=healSession(patient,rollFormula(healing.formula).total);
    if(!healed)return;
    applyHealing([healed]);
    if(!healing.lasting)setPartyDaily(prev=>({...prev,[patient.id]:noteSunlight(prev[patient.id]??patient.daily,campaignNowSeconds)}));
    performShortRest(`${pc.name} uses Sunlight Healing: ${patient.name} +${healed.gained} HP`,pc.id);
  };

  /** Refocus permits selecting a different already attuned primary even at
   * full Focus. Keep live HP, spell expenditure and unrelated roster fields
   * with their existing owners; pay exactly one ordinary recovery window. */
  const handleAnimistRefocus=(pcId:string,primaryId:string)=>{
    if(!shortRestCheck.allowed||!onUpdateCharacter)return;
    const live=eligible.find(p=>p.id===pcId),pc=party.find(p=>p.id===pcId);
    if(!live||!pc||live.focusPointsMax<1||pc.animistApparitions?.[0]===primaryId)return;
    const selection=selectPrimaryApparition(pc,primaryId);
    if(!selection)return;
    const apparition=animistApparitions.find(a=>a.id===primaryId);
    if(!apparition)return;
    performShortRest(`${pc.name} attunes their primary vessel to ${apparition.name}`);
    onUpdateCharacter({...pc,...selection});
  };

  const handleCommanderDrill=(id:string,tactics:string[],squadmates:string[])=>{
    const pc=eligible.find(p=>p.id===id);
    if(!shortRestCheck.allowed||!pc||!validCommanderDrill(pc,liveParty,tactics,squadmates))return;
    setPartyDaily(prev=>({...prev,[id]:{...prev[id],preparedTactics:[...tactics],commanderSquadmateIds:[...squadmates]}}));
    performShortRest(pc.name+' drills new tactics and squadmates',id);
  };

  /** Swapping a prepared spell occupies the caster's own ten-minute activity. */
  const handleSlotReplacement=(pcId:string,selection:SlotReplacementSelection)=>{
    if(!shortRestCheck.allowed)return;
    const pc=eligible.find(p=>p.id===pcId);
    if(!pc)return;
    const plan=planSlotReplacement({...pc,spellcasters:partyCasters[pc.id]??pc.spellcasters},selection,true);
    if(!plan)return;
    setPartyCasters(prev=>({...prev,[pc.id]:plan}));
    const notes=runParallel10MinRecovery(pc.id);
    const line=`${pc.name} replaces ${selection.oldName} → ${selection.newName} (rank ${selection.rank}, 10 min).${notes.length?' Meanwhile: '+notes.join('; ')+'.':''}`;
    setShortRestsAtNode(prev=>({...prev,[currentNode.id]:(prev[currentNode.id]??0)+1}));
    advanceClockWithFatigue(10,line);
    setRecoveryLog(prev=>[line,...prev.slice(0,12)]);
  };

  /** One hour of uninterrupted study consumes six available exploration
   * windows; changing the persisted feat parameter never edits live slots. */
  const handleStandbyReselection=(pcId:string,oldName:string,newName:string)=>{
    if(!onUpdateCharacter||!shortRestCheck.allowed||(shortRestCheck.remaining!==null&&shortRestCheck.remaining<6)||!eligible.some(p=>p.id===pcId))return;
    const pc=party.find(p=>p.id===pcId);if(!pc)return;
    const feats=planStandbyReselection({...pc,spellcasters:partyCasters[pc.id]??pc.spellcasters},oldName,newName,true);
    if(!feats)return;
    onUpdateCharacter({...pc,feats});
    const line=`${pc.name} studies their spellbook and designates ${newName} as Standby Spell (60 min).`;
    setShortRestsAtNode(prev=>({...prev,[currentNode.id]:(prev[currentNode.id]??0)+6}));
    advanceClockWithFatigue(60,line);
    setRecoveryLog(prev=>[line,...prev.slice(0,12)]);
  };

  const {handleRestorativeFamiliar,handleFamiliarFocus,handleLeshyFruit}=createFamiliarRecoveryActions({eligible,partyCompanionHp,partyDaily,partyFocus,restClock,setPartyHp,setPartyDaily,setPartyFocus,setRecoveryLog,setRestClock});

  const {handleDailyRest,handleSaveDailyPrep,handleRestorative,restorative,restorativeIssue}=createDailyRecoveryActions({party,partyHp,partyConditions,partyCasters,partyDaily,restClock,setPartyHp,setPartyConditions,setPartyCompiledEffects,setPartyCompanionHp,setBattleMedicineImmunity,setPartyFocus,setPartyCasters,setPartyDaily,setRestClock,setRecoveryLog,setConfirmDailyRest,setDailyPrep,onUpdateCharacter,eligible,dailyRestCheck,currentNode,shortRestsAtNode,setShortRestsAtNode,campaignNowSeconds,advanceClock:advanceClockWithFatigue});
  return { currentRestRules, shortRestsHere, shortRestCheck, dailyRestCheck, clockNow:()=>clockCursor.totalMinutes, advanceClockWithFatigue, handleTreatWounds, handleRepairShield,handlePatchShield, handleRepairConstruct, handleShortRest, handleSacredGround, handleSunlightHealing, sunlightSpent, handleRestorativeFamiliar, handleLeshyFruit, handleFamiliarFocus, handleDailyRest, handleSaveDailyPrep, handleRestorative, restorative, restorativeIssue, handleSlotReplacement, handleStandbyReselection, handleAnimistRefocus, handleCommanderDrill };
}
