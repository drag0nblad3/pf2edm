import { preserveArmorRuneStatistics, preserveOwnedWeapon, baseWeaponName, explicitRuneTier } from './rules/imports/equipmentProvenance';
import { carryFeatSourceHints } from './rules/integration/persistedFeatSources';
import type { CharacterSheet, SpellEntry, SpellcasterProfile } from '../types/pf2e';
const norm = (s: string) => s.trim().toLowerCase();
const preserveDeficit = (current: number, oldMax: number, newMax: number) => current <= 0 ? 0 : Math.max(0, Math.min(newMax, newMax - Math.max(0, oldMax-current)));

function preserveSpell(old: SpellEntry[], spell: SpellEntry): SpellEntry {
  const match = old.find(s => norm(s.name) === norm(spell.name) && s.rank === spell.rank && s.tradition === spell.tradition);
  // External adjudication applies to the same spell and rank only.
  return match?.ruleStatus === 'resolved' && spell.ruleStatus === 'custom' ? { ...match, id: spell.id } : spell;
}
function preserveCaster(old: SpellcasterProfile | undefined, next: SpellcasterProfile): SpellcasterProfile {
  if (!old) return next;
  const slotsUsed: SpellcasterProfile['slotsUsed'] = {};
  const preparedSlots: NonNullable<SpellcasterProfile['preparedSlots']> = {};
  const names = new Set(next.spells.map(s => norm(s.name)));
  for (const [rank, max] of Object.entries(next.slotsMax)) {
    const n = Number(rank);
    const spent = Math.min(max, Math.max(old.slotsUsed[n] ?? 0, old.preparedSlots?.[n]?.filter(s => s.expended).length ?? 0));
    slotsUsed[n] = spent;
    if (next.castingType === 'prepared') {
      const incoming = next.preparedSlots?.[n] ?? [];
      const prior = old.preparedSlots?.[n] ?? [];
      const slots = Array.from({length:max}, (_, i) => {
        const prev = prior[i], fresh = incoming[i];
        const valid = prev?.spellName && (names.has(norm(prev.spellName)) || prev.font);
        return { ...fresh, spellName: valid ? prev.spellName : prev ? null : fresh?.spellName ?? null, expended: Boolean(prev?.expended), font: fresh?.font ?? prev?.font };
      });
      let missing = spent - slots.filter(s => s.expended).length;
      for (const slot of slots) if (missing > 0 && !slot.expended) { slot.expended = true; missing--; }
      preparedSlots[n] = slots;
    }
  }
  return {
    ...next, slotsUsed, spells: next.spells.map(s => preserveSpell(old.spells, s)),
    preparedSlots: next.castingType === 'prepared' ? preparedSlots : undefined,
    preparedCantrips: old.preparedCantrips?.filter(s => names.has(norm(s))),
    signatureSpells: old.signatureSpells?.filter(s => names.has(norm(s))),
    fontSpell: old.fontSpell ?? next.fontSpell,
  };
}

/** Pathbuilder supplies planned mechanics; the campaign remains authoritative for live resources and inventory. */
export function preserveCampaignCharacterState(old: CharacterSheet, next: CharacterSheet): CharacterSheet {
  const usedCasters = new Set<number>();
  const spellcasters = next.spellcasters.map(c => {
    const i = old.spellcasters.findIndex((s,i) => !usedCasters.has(i) && norm(s.name) === norm(c.name) && s.tradition === c.tradition && s.castingType === c.castingType);
    if (i >= 0) usedCasters.add(i);
    return preserveCaster(i < 0 ? undefined : old.spellcasters[i], c);
  });
  const feats = next.feats.map(f => {
    const prior = old.feats.find(x => norm(x.name) === norm(f.name) && x.level === f.level);
    return prior?.ruleStatus === 'resolved' && f.ruleStatus === 'custom' ? { ...f, actions: prior.actions, summary: prior.summary, ruleStatus: prior.ruleStatus, combatActionKey: prior.combatActionKey, customRule: prior.customRule } : f;
  });
  for (const f of old.feats.filter(f => f.dailyChoice)) if (!feats.some(n => norm(n.name) === norm(f.name))) feats.push(f);
  return {
    ...next,
    xp: old.xp, pendingLevelUp: old.pendingLevelUp,
    currentHp: preserveDeficit(old.currentHp, old.maxHp, next.maxHp),
    tempHp: old.tempHp,
    heroPoints: old.heroPoints,
    focusPointsCurrent: Math.max(0, Math.min(next.focusPointsMax, next.focusPointsMax - Math.max(0, old.focusPointsMax - old.focusPointsCurrent))),
    persistentConditions: old.persistentConditions,
    battleMedicineImmuneFrom: old.battleMedicineImmuneFrom,
    daily: old.daily,
    sanctification: old.sanctification,
    downtimeCompletedSession: old.downtimeCompletedSession,
    startingWealthStipendGp: undefined,
    equipmentResetNote: old.equipmentResetNote,
    externalRuleRequests: old.externalRuleRequests,
    ...preserveArmorRuneStatistics(old,next),
    passiveSaveBase:explicitRuneTier(old.armorResilient)!==undefined&&explicitRuneTier(next.armorResilient)!==undefined?next.passiveSaveBase:undefined,
    equipment: old.equipment,
    eidolonInvestedHandwraps:typeof next.className==='string'&&next.className.trim().toLowerCase()==='summoner'&&!!old.eidolonInvestedHandwraps&&old.equipment.filter(n=>n===old.eidolonInvestedHandwraps).length===1?old.eidolonInvestedHandwraps:undefined,
    eidolonInvestedWeaponId:typeof next.className==='string'&&next.className.trim().toLowerCase()==='summoner'&&!!old.eidolonInvestedWeaponId&&old.weapons.filter(w=>w.id===old.eidolonInvestedWeaponId).length===1?old.eidolonInvestedWeaponId:undefined,
    wornItemRules:old.wornItemRules,
    consumables: old.consumables,
    // Keep owned weapon identities and shield, update stats only for matching planned weapons.
    weapons: old.weapons.map(w => {
      const exact=next.weapons.find(n=>n.id===w.id&&baseWeaponName(n)===baseWeaponName(w));
      const matches=next.weapons.filter(n=>baseWeaponName(n)===baseWeaponName(w)&&n.isRanged===w.isRanged);
      const match=exact??(matches.length===1?matches[0]:undefined);
      return match?preserveOwnedWeapon(w,match):w;
    }),
    shield: old.shield,
    spellcasters, focusSpells: next.focusSpells.map(s => preserveSpell(old.focusSpells,s)),
    // Source links are inert hints until independently revalidated at runtime.
    feats: carryFeatSourceHints(old.id === next.id ? old.feats : [], feats),
    companions: next.companions?.length ? next.companions.map(c => {
      const prior = old.companions?.find(o => o.id === c.id || (o.kind === c.kind && norm(o.name) === norm(c.name)));
      return prior ? { ...c, id: prior.id, portraitUrl: prior.portraitUrl ?? c.portraitUrl, tokenArtRequest: prior.tokenArtRequest, dailyAbilities: prior.dailyAbilities } : c;
    }) : old.companions,
  };
}
