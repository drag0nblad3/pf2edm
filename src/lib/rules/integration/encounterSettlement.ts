import {settleTemporaryTalismans} from './talismanAffix';
import {settleEsotericaScrolls} from '../spellcasting/scrollCasting';
import {returnEveryone} from './timeShield';
import {ownCasting} from '../spellcasting/itemActivators';
import {beforeBattleForm} from './battleFormState';
import {decidedVictory} from '../combat/encounterOutcome';
import {withoutUnattendedItemLinks} from './unattendedItems';
import {collectPortableCompiledEffects,type PartyCompiledEffects} from './portableCompiledEffects';
import {encounterRoundSeconds} from './encounterTime';
import {apparitionAuthority,apparitionStateIssue} from './animistAttunementAuthority';
import {persistentAfflictionIssue} from './afflictionConditions';
import {settledEncounterVitality} from './sessionVitality';
import {collectCompanionVitality,type CompanionHpByOwner} from '../../campaigns/companionVitality';
import { bindEncounterConsumableUses } from '../../campaigns/sessionConsumables';
import {returnLentDoses} from '../../familiarGear';
import { combatCarrySettlement,carriedItemCheckpointIssue,expectedCarriedItems,type CombatCarrySettlement } from '../../combatCarriedItems';
import type { CharacterSheet, Combatant, CombatEncounterData, CombatObjective, ConsumableItem, ConditionInstance, DailyResources, SpellcasterProfile } from '../../../types/pf2e';
import {settleMonsterHunterDaily} from './monsterHunter';
import {settleAdvancedAlchemy} from '../../alchemistClass';
import type { RestrictedSpellAuthority } from './restrictedSpellAuthority';
import { mergeRestrictedSpellSettlement } from './restrictedSpellSession';

/** How an enemy left the fight. `down` is 0 Hit Points from a lethal blow: beaten, but nobody has settled whether it lives. */
export type FoeFate='dead'|'destroyed'|'unconscious'|'down'|'standing';
export interface FoeOutcome {id:string;name:string;fate:FoeFate;hpPercent:number;/** An animal: it flees rather than surrenders. */beast?:true}
const traitsOf=(c:Combatant)=>(c.traits??[]).map(t=>t.toLowerCase());
/** Undead and constructs are destroyed at 0 Hit Points. Only the Dead condition says that anybody else has died. */
export function foeFate(c:Combatant):FoeFate{
 if(c.conditions.some(k=>k.name==='Dead'))return 'dead';
 if(!c.defeated&&c.currentHp>0)return 'standing';
 if(traitsOf(c).some(t=>t==='undead'||t==='construct'))return 'destroyed';
 return c.conditions.some(k=>k.name==='Unconscious')?'unconscious':'down';
}
export const foeOutcomes=(state:readonly Combatant[]):FoeOutcome[]=>state.filter(c=>c.side==='enemy'&&!c.isSummoned&&!c.masterCombatantId)
 .map(c=>({id:c.sourceEnemyId??c.id,name:c.name,fate:foeFate(c),hpPercent:Math.round(Math.max(0,c.currentHp)/Math.max(1,c.maxHp)*100),...(traitsOf(c).includes('animal')?{beast:true as const}:{})}));

export interface CombatCompletionPayload {
  victory: boolean;
  /** What became of each enemy. */
  foes?: FoeOutcome[];
  rounds: number;
  survivingHp: Record<string, number>;
  companionHpByPc?: CompanionHpByOwner;
  consumablesUsedByPc: Record<string, string[]>;
  /** Exact-ID receipts where encounter stock and use log agree. */
  consumableExpendituresByPc?:Record<string,string[]>;
  adjudicationNotes: string[];
  summary: string;
  /** Spell slots and prepared spells after the fight, so spent slots stay spent until daily preparations. */
  spellcastersByPc?: Record<string, SpellcasterProfile[]>;
  /** Focus Points left after the fight. */
  focusByPc?: Record<string, number>;
  /** Staff charges, vials and other daily resources left after the fight. */
  dailyByPc?: Record<string, DailyResources>;
  /** Hero Points left after the fight (they carry across scenes). */
  heroPointsByPc?: Record<string, number>;
  /** Lasting conditions (Wounded, Doomed, Drained, Fatigued) that outlive the encounter. */
  conditionsByPc?: Record<string, ConditionInstance[]>;
  compiledEffectsByPc?:PartyCompiledEffects;
  /** For each PC, the PCs they are now immune to Battle Medicine from (until daily rest). */
  battleMedicineImmunity?: Record<string, string[]>;
  /** Patient sheet id → medic sheet id → local encounter expiry round. */
  battleMedicineTimedExpiryRounds?: Record<string, Record<string, number>>;
  /** Shield HP after the fight (damaged shields stay damaged until Repaired). */
  shieldPatchesByPc?:Record<string,boolean>;
  shieldHpByPc?: Record<string, number>;
  carryByPc?:Record<string,CombatCarrySettlement>;
  animistPrimaryByPc?:Record<string,string>;
  /** Session flags earned by completing secondary combat objectives. */
  completedObjectiveFlags?: string[];
  /** Bonus loot items unlocked by completing secondary combat objectives. */
  bonusObjectiveLoot?: Array<{ name: string; gpValue: number; description: string }>;
}

interface EncounterSettlementContext {
  party: CharacterSheet[];
  combatants: Combatant[];
  initialRestrictedAuthority: RestrictedSpellAuthority;
  encounter: CombatEncounterData;
  completedObjectiveIds: string[];
  battleOutcome: 'active' | 'victory' | 'defeat';
  round: number;
  encounterStartSeconds?:number;
  consumablesUsedByPc: Record<string, string[]>;
  adjudicationNotes: string[];
}

/** Compare the same inventory instances at encounter entry and exit.
 * Counters include previous scenes; only the increase is new expenditure.
 * Infused or newly created items aren't members of the expedition pack.
 * Match the old name log as a consistency check; otherwise retain that log
 * for backward compatibility rather than invent an identity. */
export function encounterConsumableInstances(initial:readonly ConsumableItem[],final:readonly ConsumableItem[],logged:readonly string[]):string[]|undefined{
 const ids=new Set(initial.map(i=>i.id));
 if(ids.size!==initial.length||new Set(final.map(i=>i.id)).size!==final.length)return;
 const exact:string[]=[],names:string[]=[];
 for(const item of initial){
  const after=final.find(i=>i.id===item.id);
  if(!after||after.name!==item.name||after.quantity!==item.quantity||
     !Number.isSafeInteger(after.usedThisSession)||after.usedThisSession<item.usedThisSession||after.usedThisSession>item.quantity)return;
  for(let n=item.usedThisSession;n<after.usedThisSession;n++){exact.push(item.id);names.push(item.name);}
 }
 if(JSON.stringify(names.sort())!==JSON.stringify([...logged].sort()))return;
 return exact;
}

/** Validate restricted resources before producing any encounter completion payload. */
export function settleEncounter({ party, combatants:fought, initialRestrictedAuthority, encounter, completedObjectiveIds, battleOutcome, round, encounterStartSeconds, consumablesUsedByPc:usedByPc, adjudicationNotes }: EncounterSettlementContext):
  { ok: true; payload: CombatCompletionPayload } | { ok: false; reason: string } {
    // A battle form ends with the fight, so the creature's own gear and statistics settle.
    let combatants=returnEveryone(fought).map(beforeBattleForm),consumablesUsedByPc=usedByPc;
    // A kill-all victory must not discard a living dynamically created enemy.
    // Objective-driven escapes are a separate lifecycle (not persistent enemy
    // world state); the original objective semantics remain unchanged.
    if(battleOutcome==='victory'&&!decidedVictory(combatants,encounter,completedObjectiveIds)&&combatants.some(c=>c.side==='enemy'&&!c.defeated&&c.linkedCombatant))return {ok:false,reason:'Living linked enemy prevents elimination victory'};
    let compiledEffectsByPc:PartyCompiledEffects;
    try{compiledEffectsByPc=collectPortableCompiledEffects(party,combatants,encounter.id,encounterRoundSeconds(encounterStartSeconds,round+1));}catch(e){return {ok:false,reason:String(e)};}
    const companion=collectCompanionVitality(party,combatants,encounterRoundSeconds(encounterStartSeconds,round+1));if(!companion.ok)return companion;
    const carryByPc:Record<string,CombatCarrySettlement>={},animistPrimaryByPc:Record<string,string>={};
    let ordinaryCombatants:Combatant[];
    try{ordinaryCombatants=withoutUnattendedItemLinks(combatants,encounter);}catch(e){return {ok:false,reason:String(e)};}
    if(ordinaryCombatants.some(c=>c.carriedItems!==undefined)){const issue=carriedItemCheckpointIssue(ordinaryCombatants,expectedCarriedItems(party));if(issue)return {ok:false,reason:issue};}
    ({state:combatants,logs:consumablesUsedByPc}=returnLentDoses(combatants,usedByPc));
    const restrictedSettlement=mergeRestrictedSpellSettlement(party,combatants,initialRestrictedAuthority);
    if(!restrictedSettlement.ok)return restrictedSettlement;
    const settledParty=new Map(restrictedSettlement.party.map(p=>[p.id,p]));
    const survivingHp: Record<string, number> = {};
    const spellcastersByPc: Record<string, SpellcasterProfile[]> = {};
    const focusByPc: Record<string, number> = {};
    const dailyByPc: Record<string, DailyResources> = {};
    const heroPointsByPc: Record<string, number> = {};
    const conditionsByPc: Record<string, ConditionInstance[]> = {};
    const battleMedicineImmunity: Record<string, string[]> = {};
    const battleMedicineTimedExpiryRounds: Record<string, Record<string, number>> = {};
    const shieldPatchesByPc:Record<string,boolean>={};
    const shieldHpByPc: Record<string, number> = {};
    // Cursebound lasts until the oracle Refocuses (Oracular Curse, class-features:ibX2EhKkyUtbOHLj).
    for (const c of combatants) {
      if (c.side === 'pc' && c.sourceCharacterId && !c.masterCombatantId) {
        const pc=party.find(p=>p.id===c.sourceCharacterId);
        const apparitionIssue=apparitionStateIssue(c,pc&&apparitionAuthority(pc));if(apparitionIssue)return {ok:false,reason:apparitionIssue};
        if(c.animistApparitions&&c.animistApparitions[0]!==pc?.animistApparitions?.[0])animistPrimaryByPc[c.sourceCharacterId]=c.animistApparitions[0];
        const carry=combatCarrySettlement(ordinaryCombatants.find(a=>a.id===c.id)!);if(carry)carryByPc[c.sourceCharacterId]=carry;
        const afflictionIssue=persistentAfflictionIssue(c.conditions,c.id);if(afflictionIssue)return {ok:false,reason:afflictionIssue};
        const vitality=settledEncounterVitality(c);
        survivingHp[c.sourceCharacterId]=vitality.hp;
        if (c.spellcasters) {
          const expected=initialRestrictedAuthority.get(c.id);
          const settled=settledParty.get(c.sourceCharacterId);
          spellcastersByPc[c.sourceCharacterId]=ownCasting(c.spellcasters).map((sc,i)=>expected?.has(i)?settled!.spellcasters[i]:sc);
        }
        if (typeof c.focusPointsCurrent === 'number') focusByPc[c.sourceCharacterId] = c.focusPointsCurrent;
        const daily=settleTemporaryTalismans(settleEsotericaScrolls(settleAdvancedAlchemy(settleMonsterHunterDaily(c,combatants),c.consumables),c.consumables),c.consumables);
        if(daily)dailyByPc[c.sourceCharacterId]=daily;
        heroPointsByPc[c.sourceCharacterId] = Math.max(0, Math.min(3, c.heroPoints ?? 0));
        conditionsByPc[c.sourceCharacterId]=vitality.conditions;
        battleMedicineImmunity[c.sourceCharacterId] = [];
        battleMedicineTimedExpiryRounds[c.sourceCharacterId] = {};
        if (c.shield){shieldHpByPc[c.sourceCharacterId] = c.shield.currentHp;shieldPatchesByPc[c.sourceCharacterId]=!!c.shield.temporaryPatch;}
      }
    }
    // Battle Medicine immunity is tracked on the medic by combat id; map it back to sheet ids per patient.
    for (const medic of combatants) {
      if (medic.side !== 'pc' || !medic.sourceCharacterId) continue;
      for (const [patientId,expiry] of Object.entries(medic.battleMedicineUntilRound??{})) {
        const patient=combatants.find(c=>c.id===patientId&&!c.masterCombatantId);
        if(patient?.sourceCharacterId&&battleMedicineTimedExpiryRounds[patient.sourceCharacterId]&&
           Number.isSafeInteger(expiry)&&expiry>round&&!(medic.battleMedicineUsedOn??[]).includes(patientId))
          battleMedicineTimedExpiryRounds[patient.sourceCharacterId][medic.sourceCharacterId]=expiry;
      }
      for (const patientId of medic.battleMedicineUsedOn ?? []) {
        const patient = combatants.find((x) => x.id === patientId);
        if (!patient?.sourceCharacterId || !battleMedicineImmunity[patient.sourceCharacterId]) continue;
        if (!battleMedicineImmunity[patient.sourceCharacterId].includes(medic.sourceCharacterId)) {
          battleMedicineImmunity[patient.sourceCharacterId].push(medic.sourceCharacterId);
        }
      }
    }
    const completedObjs = (encounter.objectives ?? []).filter((o) => completedObjectiveIds.includes(o.id));
    return { ok: true, payload: {
      carryByPc,animistPrimaryByPc,
      companionHpByPc:companion.value,
      heroPointsByPc,
      conditionsByPc,compiledEffectsByPc,
      battleMedicineImmunity,
      battleMedicineTimedExpiryRounds,
      shieldHpByPc,shieldPatchesByPc,
      spellcastersByPc,
      focusByPc,
      dailyByPc,
      victory: battleOutcome === 'victory',
      foes: foeOutcomes(combatants),
      rounds: round,
      survivingHp,
      consumablesUsedByPc,
      consumableExpendituresByPc:bindEncounterConsumableUses(party,combatants,consumablesUsedByPc),
      adjudicationNotes,
      completedObjectiveFlags: completedObjs.map((o) => o.setsFlagOnComplete).filter((f): f is string => Boolean(f)),
      bonusObjectiveLoot: completedObjs.map((o) => o.bonusLoot).filter((l): l is NonNullable<CombatObjective['bonusLoot']> => Boolean(l)),
      summary: `${encounter.title} concluded in ${round} rounds (${battleOutcome === 'victory' ? 'Victory' : 'Retreat'}).`,
    } };
}
