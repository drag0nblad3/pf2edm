import { copperToWallet, readRecordedWallet, walletCopper } from './characterWallet';
import type { CampaignState, CharacterSheet, SpellcasterProfile, WeaponAttack } from '../types/pf2e';
import type { CharacterBuilderDraft } from './characterBuilderDraft';
import { WEAPON_CATALOG } from '../data/characterBuilder/equipment';
import { buildNativeIconicPreset, type NativePresetResult } from '../data/characterBuilder/iconics/roster/nativePreset';
import { builderWeaponRank } from './builderGearProficiency';
import { preserveCampaignCharacterState, preserveHitPointDeficit } from './characterSync';
import { mergePreservedBuildRecords } from './characterBuildRecord';
import { ensureCharacterInventory } from './inventorySynthesis';
import { weaponAttributeAdvancement } from './inventoryWeapon';
import { baseWeaponName } from './rules/imports/equipmentProvenance';
import { recordGeneralCreation } from './rules/integration/campaignGeneralAcquisitions';
import { createCombinedCampaignCharacter, validateCombinedCampaignAcquisitions } from './rules/integration/combinedCampaignAcquisitions';
import { removeRestrictedSpellRosterMember } from './rules/integration/restrictedSpellJournal';
import { buildReviewedPilotCharacter } from './rules/integration/reviewedPilotCharacter';
import { resolveRestrictedSpellSelection, restrictedSpellFailureMessage, restrictedSpellSelectionOptions, restrictedSpellSelectionScope,
  type RestrictedSpellSelectionToken } from './rules/integration/restrictedSpellSelection';
import type { RestrictedSpellSelection } from './rules/integration/reviewedRestrictedSpellAcquisition';
import { offeredSkillKits, pickedSkillKits, withSkillKits } from './skillKits';
import { applyClassSpellRules } from './spellcasting';

/** A level 1 character reopened in the builder with the choices it was made from. */
export interface CharacterEdit {
  id: string;
  name: string;
  draft: CharacterBuilderDraft;
  /** The recorded deity and font, or arcane school. */
  restricted?: RestrictedSpellSelectionToken;
  /** Gear bought, sold or rearranged since creation is kept instead of the builder's starting gear. */
  gearChanged: boolean;
}
type Scope = Pick<CampaignState, 'id' | 'roster' | 'reviewedGeneralAcquisitions' | 'restrictedSpellJournal' | 'treasuryGp'>;
type Failure = { ok: false; reason: string };

function restrictedToken(pc: CharacterSheet, draft: CharacterBuilderDraft, preset?: NativePresetResult): RestrictedSpellSelectionToken | undefined {
  const premade = preset?.restrictedApproval;
  const font = pc.spellcasters.find((s) => s.fontAcquisition)?.fontAcquisition ?? (premade?.kind === 'font' ? premade : undefined);
  const school = pc.spellcasters.find((s) => s.curriculum)?.curriculum;
  const option = restrictedSpellSelectionOptions(draft).find(({ selection: s }) => s.kind === 'font'
    ? font?.deityId === s.deityId && font.choice === s.choice
    : school?.schoolId === s.schoolId);
  return option && { scope: restrictedSpellSelectionScope(draft), key: option.key };
}

/** The gear a sheet carries, without ids that differ between two builds of the same choices. */
const gearOf = (pc: CharacterSheet) => JSON.stringify([
  [...pc.equipment].sort(),
  pc.weapons.map((w) => [w.name, w.potency ?? 0, w.striking ?? 0, w.propertyRunes ?? []]),
  pc.shield && [pc.shield.name, pc.shield.maxHp],
  pc.consumables.map((c) => [c.name, c.quantity]),
  ensureCharacterInventory(pc).map((i) => [i.name, i.quantity, i.carryState, i.invested, i.armorRunes?.potency ?? 0, i.armorRunes?.resilient ?? 0]),
  pc.armorPotency ?? 0, pc.armorResilient ?? 0, pc.wornItemRules ?? [],
]);

function buildInto(state: Scope, draft: CharacterBuilderDraft, pick: RestrictedSpellSelection | undefined, identity: { id: string; createdAt: string }):
  Failure | { ok: true; state: Scope } {
  if (pick) {
    const made = createCombinedCampaignCharacter(state, draft, pick, (request) => request, identity);
    return made.ok ? made : { ok: false, reason: restrictedSpellFailureMessage(draft, pick, made.reason) };
  }
  const built = buildReviewedPilotCharacter(draft, identity);
  if (!built.ok) return { ok: false, reason: 'Reviewed general feat acquisition failed: ' + built.reason };
  const sheet = applyClassSpellRules(built.sheet), next = { ...state, roster: [...state.roster, sheet] };
  return { ok: true, state: { ...next, reviewedGeneralAcquisitions: recordGeneralCreation(next, sheet, built.approvals) } };
}

/** The sheet as it was on creation, to tell what play has added since. */
function asCreated(pc: CharacterSheet, edit: Pick<CharacterEdit, 'draft' | 'restricted'>): CharacterSheet | undefined {
  const pick = resolveRestrictedSpellSelection(edit.draft, edit.restricted);
  const made = buildInto({ id: 'as-created', roster: [] }, edit.draft, pick, { id: pc.id, createdAt: pc.lastUpdatedAt });
  return made.ok ? made.state.roster[0] : undefined;
}

/** Undefined when the character is past level 1 or its creation choices were never recorded (Pathbuilder imports). */
export function characterEdit(pc: CharacterSheet): CharacterEdit | undefined {
  if (pc.level !== 1 || pc.pendingLevelUp) return;
  // Older premade heroes have no recorded choices, but their published build does.
  const preset = !pc.creationRecord?.builderDraft && pc.source === 'iconic' ? buildNativeIconicPreset(pc) : undefined;
  const recorded = pc.creationRecord?.builderDraft ?? preset?.draft;
  if (!recorded || recorded.level !== 1) return;
  const draft: CharacterBuilderDraft = {
    ...structuredClone(recorded), name: pc.name, faction: pc.faction,
    physicalDescription: pc.physicalDescription, backgroundSummary: pc.backgroundSummary, personalHooks: pc.personalHooks,
    grantedFormulas: pc.grantedFormulas,
  };
  const restricted = restrictedToken(pc, draft, preset);
  const created = asCreated(pc, { draft, restricted });
  return { id: pc.id, name: pc.name, draft, restricted, gearChanged: !created || gearOf(created) !== gearOf(pc) };
}

/** Kept weapons the new build does not include still follow its attributes and training. */
function retrained(weapon: WeaponAttack, prior: CharacterSheet, next: CharacterSheet): WeaponAttack {
  const change = weaponAttributeAdvancement(prior, weapon, next.attributes);
  const item = WEAPON_CATALOG.find((w) => w.name.toLowerCase() === baseWeaponName(weapon).toLowerCase());
  const trained = (pc: CharacterSheet) => {
    const rank = item ? builderWeaponRank(item, { ...pc, subclassName: pc.subclass }) : 0;
    return rank > 0 ? pc.level + rank : 0;
  };
  return { ...weapon, attackAttribute: change.attackAttribute, damageBonus: weapon.damageBonus + change.damage,
    attackBonus: weapon.attackBonus + change.attack + trained(next) - trained(prior) };
}

const sameCaster = (a: SpellcasterProfile, b: SpellcasterProfile) =>
  a.name === b.name && a.tradition === b.tradition && a.castingType === b.castingType;

/** Put what happened in play back onto the rebuilt character. */
function carryPlay(prior: CharacterSheet, next: CharacterSheet, edit: CharacterEdit, draft: CharacterBuilderDraft, keepArt: boolean): CharacterSheet | undefined {
  const created = asCreated(prior, edit);
  let kept: CharacterSheet = next;
  if (edit.gearChanged) {
    // The reimport path keeps owned gear and refits armor to the new statistics.
    const old: CharacterSheet = { ...prior, spellcasters: [], feats: [], daily: undefined };
    const merged = preserveCampaignCharacterState(old, next);
    if (merged === old) return;
    const planned = new Set(next.weapons.map(baseWeaponName));
    kept = { ...merged, weapons: merged.weapons.map((w) => planned.has(baseWeaponName(w)) ? w : retrained(w, prior, next)) };
    // Kept gear still gains the kits of skills these changes train.
    kept = withSkillKits(kept, pickedSkillKits(offeredSkillKits(next, prior), draft.skillKits, draft.startingGearFunding === 'personal-15-gp'));
  }
  const sameClass = prior.className === next.className;
  return {
    ...kept,
    spellcasters: next.spellcasters.map((caster) => {
      const before = sameClass ? prior.spellcasters.find((s) => sameCaster(s, caster)) : undefined;
      const start = before && created?.spellcasters.find((s) => sameCaster(s, before));
      if (!before || !start) return caster;
      const known = new Set([...start.spells, ...caster.spells].map((s) => s.name));
      const learned = before.spells.filter((s) => !known.has(s.name));
      return learned.length ? { ...caster, spells: [...caster.spells, ...learned] } : caster;
    }),
    feats: next.feats, companions: next.companions?.map((c) => {
      const before = prior.companions?.find((o) => o.kind === c.kind && o.name === c.name);
      return before ? { ...c, id: before.id, portraitUrl: before.portraitUrl ?? c.portraitUrl, tokenArtRequest: before.tokenArtRequest } : c;
    }),
    sanctification: next.sanctification,
    ...mergePreservedBuildRecords(prior, next),
    xp: prior.xp, heroPoints: prior.heroPoints, sessionsPlayed: prior.sessionsPlayed,
    currentHp: preserveHitPointDeficit(prior.currentHp, prior.maxHp, kept.maxHp), tempHp: prior.tempHp,
    persistentConditions: prior.persistentConditions,
    knownFormulas: prior.knownFormulas,
    downtimeCompletedSession: prior.downtimeCompletedSession, downtimeUsage: prior.downtimeUsage,
    failedSpellLearning: prior.failedSpellLearning, failedSpellLearningAtSeconds: prior.failedSpellLearningAtSeconds,
    ...(sameClass ? { portraitColor: prior.portraitColor } : {}),
    // A premade hero's level plan only fits the class it was written for.
    ...(sameClass && prior.subclass === next.subclass ? { iconicPresetId: prior.iconicPresetId ?? (prior.source === 'iconic' ? prior.id : undefined) } : {}),
    ...(keepArt ? { portraitUrl: prior.portraitUrl, pcSprite: prior.pcSprite, tokenArtRequest: prior.tokenArtRequest } : {}),
  };
}

/** Rebuild a level 1 character from edited choices. It keeps its id, place in the roster and everything gained in play. */
export function applyCharacterEdit<T extends Scope>(state: T, id: string, draft: CharacterBuilderDraft, pick: RestrictedSpellSelection | undefined, keepArt: boolean):
  Failure | { ok: true; state: T } {
  const prior = state.roster.find((c) => c.id === id), edit = prior && characterEdit(prior);
  if (!prior || !edit || draft.level !== 1) return { ok: false, reason: 'Only level 1 characters made in the builder can be edited.' };
  const removed = removeRestrictedSpellRosterMember(state, id);
  if (!removed.ok) return removed;
  const base = { ...removed.state, reviewedGeneralAcquisitions: state.reviewedGeneralAcquisitions?.filter((r) => r.characterId !== id) };
  const made = buildInto(base, draft, pick, { id, createdAt: prior.lastUpdatedAt });
  if (!made.ok) return made;
  const built = made.state.roster.find((c) => c.id === id)!;
  let edited = carryPlay(prior, built, edit, draft, keepArt);
  // The coin left from the first set of gear is in the party's purse already,
  // so new gear only pays or refunds the difference.
  let treasuryGp = state.treasuryGp;
  const coin = (pc?: CharacterSheet) => walletCopper(readRecordedWallet(pc?.sheetDetails?.currency) ?? copperToWallet(0)) ?? 0;
  if (edited && !edit.gearChanged && treasuryGp !== undefined) {
    const spare = coin(edited) - coin(asCreated(prior, edit)) + coin(prior);
    if (coin(edited) || spare) edited = { ...edited, sheetDetails: { ...edited.sheetDetails, currency: copperToWallet(Math.max(0, spare)) } };
    treasuryGp = Math.max(0, Math.round(treasuryGp * 100 + Math.min(0, spare)) / 100);
  }
  if (!edited) return { ok: false, reason: 'These changes do not fit the gear this character owns. Take off its armor in the Inventory tab and try again.' };
  // Campaigns without a journal do not need an empty one.
  const journal = state.restrictedSpellJournal || made.state.restrictedSpellJournal?.approvals.length ? made.state.restrictedSpellJournal : undefined;
  const next: T = { ...state, ...made.state, restrictedSpellJournal: journal, ...(treasuryGp !== undefined ? { treasuryGp } : {}), roster: state.roster.map((c) => c.id === id ? edited : c) };
  const checked = validateCombinedCampaignAcquisitions(next);
  return checked.ok ? { ok: true, state: next } : { ok: false, reason: 'The rules check failed (' + checked.reason + ').' };
}
