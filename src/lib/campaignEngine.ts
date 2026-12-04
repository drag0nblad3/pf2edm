import { advanceSkills } from './skillAdvancement';
import { applyIconicFeatPlan, getIconicPlan, ICONIC_LEVEL_CAP, iconicRankSpells } from './iconicLevelPlans';
import { validateBackupCampaign } from './deviceBackup';
import {
  AttributeKey,
  CampaignActPlan,
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
  CompletedSessionRecord,
  ConsumableItem,
  DebriefScene,
  DowntimeActivityRecord,
  ProficiencyRank,
  SessionCompletionExtras,
  SessionModule,
  SessionValidationReport,
  SkillKey,
  SpellEntry,
} from '../types/pf2e';
import { STARSTONE_ECHOES_ROADMAP, WORLD_FLAG_CATALOG } from '../data/campaignFramework';
import { matchLootToConsumable } from '../data/outfitterCatalog';
import { isLegacyCodeArtUrl, resolveGeneratedTokenUrl } from '../data/tokenAssets';
import { resolveSpellEntry } from './pf2eCompendium';
import { rescaleCompanionToLevel } from './pf2eCompanions';
import { computeSneakAttack, getClassHpPerLevel, getClassProgressionProfile } from './pf2eClassProgression';
import { sliceCharacterFromBlueprint } from './pathbuilderParser';
import { evaluateDegreeOfSuccess, rollD20 } from './pf2eRules';
import { advanceKnownDivineFont, applyClassSpellRules } from './spellcasting';
import { advanceReviewedCurriculum } from './rules/integration/curriculumResources';
import { applyFamiliarAbilities } from './dailyResources';

export const DEFAULT_STARTING_TREASURY_GP = 24;

/**
 * Migrates older localStorage CampaignState saves cleanly without losing progress.
 */
export function migrateCampaignState(raw: CampaignState): CampaignState {
  const existingArc = raw.campaignArc && raw.campaignArc.length > 0
    ? raw.campaignArc
    : STARSTONE_ECHOES_ROADMAP;

  // Use the canonical STARSTONE_ECHOES_ROADMAP as the backbone so existing saved campaigns
  // automatically upgrade to the expanded 7-Act (Levels 2–20) arc with side stories,
  // while preserving any imported sessions linked by sessionNumber and any custom extra acts.
  const builtinActNums = new Set(STARSTONE_ECHOES_ROADMAP.map((a) => a.actNumber));
  const extraCustomActs = existingArc.filter((a) => !builtinActNums.has(a.actNumber));
  const syncedArc: CampaignActPlan[] = [...STARSTONE_ECHOES_ROADMAP, ...extraCustomActs].map((act) => ({
    ...act,
    chapters: act.chapters.map((ch) => {
      const matched = raw.sessions.find((s) => s.sessionNumber === ch.sessionNumber);
      return matched
        ? { ...ch, linkedSessionId: matched.id, title: matched.title, levelRange: matched.levelRange }
        : ch;
    }),
  }));

  const migratedRoster = raw.roster.map((pc) => {
    const resolvedPortrait =
      (pc.portraitUrl && !isLegacyCodeArtUrl(pc.portraitUrl) ? pc.portraitUrl : undefined) ??
      resolveGeneratedTokenUrl({ id: pc.id, name: pc.name, className: pc.className });

    const migratedCompanions = pc.companions?.map((comp) => ({
      ...comp,
      portraitUrl:
        (comp.portraitUrl && !isLegacyCodeArtUrl(comp.portraitUrl) ? comp.portraitUrl : undefined) ??
        resolveGeneratedTokenUrl({ id: comp.id, name: comp.name }),
    }));

    const migratedSpellcasters = pc.spellcasters?.map((sc) => ({
      ...sc,
      spells: sc.spells.map((sp) => {
        const n = sp.name.trim().toLowerCase();
        if ((n === 'breathe fire' || n === 'burning hands') && sp.targetType !== 'aoeCone') {
          return { ...sp, targetType: 'aoeCone' as const, rangeFt: 15, areaRadiusFt: 15 };
        }
        return sp;
      }),
    }));

    const basePc: CharacterSheet = {
      ...pc,
      portraitUrl: resolvedPortrait,
      companions: migratedCompanions,
      spellcasters: migratedSpellcasters ?? pc.spellcasters,
      pendingLevelUp: pc.level < ICONIC_LEVEL_CAP && (pc.pendingLevelUp ?? pc.xp >= 1000),
    };

    if (basePc.source === 'iconic' && basePc.level === 1) {
      const upgraded = applyPf2eLevelUp(applyClassSpellRules(basePc));
      return {
        ...upgraded,
        xp: basePc.xp,
        pendingLevelUp: basePc.xp >= 1000,
      };
    }

    return applyClassSpellRules(basePc);
  });

  const migratedKnownNpcs = (raw.knownNpcs ?? []).map((npc) => {
    const resolvedPortrait =
      (npc.portraitUrl && !isLegacyCodeArtUrl(npc.portraitUrl) ? npc.portraitUrl : undefined) ??
      resolveGeneratedTokenUrl({ id: npc.id, name: npc.name, role: npc.role });
    return resolvedPortrait && resolvedPortrait !== npc.portraitUrl
      ? { ...npc, portraitUrl: resolvedPortrait }
      : npc;
  });

  return {
    ...raw,
    roster: migratedRoster,
    knownNpcs: migratedKnownNpcs,
    treasuryGp: typeof raw.treasuryGp === 'number' ? raw.treasuryGp : DEFAULT_STARTING_TREASURY_GP,
    vaultItems: Array.isArray(raw.vaultItems) ? raw.vaultItems : [],
    downtimeLog: Array.isArray(raw.downtimeLog) ? raw.downtimeLog : [],
    choiceLog: Array.isArray(raw.choiceLog) ? raw.choiceLog : [],
    characterNotes: Array.isArray(raw.characterNotes) ? raw.characterNotes : [],
    campaignArc: syncedArc,
  };
}

/**
 * PF2e Remastered Level-Based DCs (Table 10-5, Levels 0-10)
 */
const PF2E_LEVEL_DCS: Record<number, number> = {
  0: 14,
  1: 15,
  2: 16,
  3: 18,
  4: 19,
  5: 20,
  6: 22,
  7: 23,
  8: 24,
  9: 26,
  10: 27,
};

/**
 * PF2e Remastered Earn Income Table (daily earnings in gp, Levels 0-8)
 * Columns: fail, trained, expert, master, legendary
 */
const EARN_INCOME_DAILY_GP: Record<
  number,
  { fail: number; T: number; E: number; M: number; L: number }
> = {
  0: { fail: 0.01, T: 0.05, E: 0.05, M: 0.05, L: 0.05 },
  1: { fail: 0.02, T: 0.2, E: 0.2, M: 0.2, L: 0.2 },
  2: { fail: 0.04, T: 0.3, E: 0.3, M: 0.3, L: 0.3 },
  3: { fail: 0.08, T: 0.5, E: 0.5, M: 0.5, L: 0.5 },
  4: { fail: 0.1, T: 0.7, E: 0.8, M: 0.8, L: 0.8 },
  5: { fail: 0.2, T: 0.9, E: 1.0, M: 1.0, L: 1.0 },
  6: { fail: 0.3, T: 1.5, E: 2.0, M: 2.0, L: 2.0 },
  7: { fail: 0.4, T: 2.0, E: 2.5, M: 2.5, L: 2.5 },
  8: { fail: 0.5, T: 2.5, E: 3.0, M: 3.0, L: 3.0 },
};

export interface EarnIncomeResult {
  naturalRoll: number;
  modifier: number;
  total: number;
  dc: number;
  degree: 'criticalSuccess' | 'success' | 'failure' | 'criticalFailure';
  dailyGp: number;
  totalGp: number;
  record: DowntimeActivityRecord;
}

export function formatGpAmount(gp: number): string {
  const rounded = Math.round(gp * 100) / 100;
  if (Number.isInteger(rounded)) return `${rounded} gp`;
  return `${rounded.toFixed(2).replace(/0$/, '')} gp`;
}

export function runEarnIncomeCheck(
  pc: CharacterSheet,
  skill: SkillKey,
  taskLevel: number,
  days: number,
  afterSessionNumber: number
): EarnIncomeResult {
  const clampedLevel = Math.max(0, Math.min(7, taskLevel));
  const clampedDays = Math.max(1, Math.min(14, Math.floor(days)));
  const skillData = pc.skills[skill];
  const prof: ProficiencyRank = skillData?.profRank ?? 0;
  const modifier = skillData?.modifier ?? 0;
  const dc = PF2E_LEVEL_DCS[clampedLevel] ?? 15;
  const naturalRoll = rollD20();
  const total = naturalRoll + modifier;
  const degree = evaluateDegreeOfSuccess(naturalRoll, total, dc);

  const rankKey: 'T' | 'E' | 'M' | 'L' =
    prof >= 8 ? 'L' : prof >= 6 ? 'M' : prof >= 4 ? 'E' : 'T';

  let dailyGp = 0;
  if (degree === 'criticalSuccess') {
    const critRow = EARN_INCOME_DAILY_GP[clampedLevel + 1] ?? EARN_INCOME_DAILY_GP[8];
    dailyGp = critRow[rankKey];
  } else if (degree === 'success') {
    const row = EARN_INCOME_DAILY_GP[clampedLevel] ?? EARN_INCOME_DAILY_GP[1];
    dailyGp = row[rankKey];
  } else if (degree === 'failure') {
    const row = EARN_INCOME_DAILY_GP[clampedLevel] ?? EARN_INCOME_DAILY_GP[1];
    dailyGp = row.fail;
  } else {
    dailyGp = 0;
  }

  const totalGp = Math.round(dailyGp * clampedDays * 100) / 100;
  const degreeText =
    degree === 'criticalSuccess'
      ? 'Critical Success'
      : degree === 'success'
      ? 'Success'
      : degree === 'failure'
      ? 'Failure'
      : 'Critical Failure';

  const skillLabel = skill.charAt(0).toUpperCase() + skill.slice(1);
  const record: DowntimeActivityRecord = {
    id: `dt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    afterSessionNumber,
    characterId: pc.id,
    characterName: pc.name,
    activityType: 'earn_income',
    summary: `${pc.name} spent ${clampedDays}d on Level ${clampedLevel} ${skillLabel} work (rolled ${total} vs DC ${dc}: ${degreeText}) and earned ${formatGpAmount(totalGp)}.`,
    goldDeltaGp: totalGp,
    daysSpent: clampedDays,
  };

  return {
    naturalRoll,
    modifier,
    total,
    dc,
    degree,
    dailyGp,
    totalGp,
    record,
  };
}

export interface LevelUpPreview {
  fromLevel: number;
  toLevel: number;
  hpGain: number;
  newMaxHp: number;
  newAc: number;
  newPerception: number;
  newClassDc: number;
  proficiencyNote: string;
  highlights: string[];
}


function normalizeAttrMod(raw: number | undefined): number {
  const val = raw ?? 0;
  return val > 7 ? Math.floor((val - 10) / 2) : val;
}

function getUnlockedSpellsForRank(tradition: SpellEntry['tradition'], rank: number, casterLevel: number): SpellEntry[] {
  const namesByTradition: Record<string, Record<number, string[]>> = {
    arcane: {
      2: ['Breathe Fire', 'Hydraulic Push'],
      3: ['Fireball', 'Lightning Bolt'],
      4: ['Fireball', 'Slow'],
      5: ['Cone of Cold', 'Lightning Bolt'],
    },
    divine: {
      2: ['Heal', 'Noise Blast'],
      3: ['Heal', 'Harm'],
      4: ['Heal', 'Bane'],
      5: ['Heal', 'Noise Blast'],
    },
    primal: {
      2: ['Chilling Spray', 'Heal'],
      3: ['Fireball', 'Lightning Bolt'],
      4: ['Heal', 'Slow'],
      5: ['Cone of Cold', 'Heal'],
    },
    occult: {
      2: ['Noise Blast', 'Soothe'],
      3: ['Slow', 'Haste'],
      4: ['Soothe', 'Fear'],
      5: ['Noise Blast', 'Slow'],
    },
  };
  const table = namesByTradition[tradition] ?? namesByTradition.arcane;
  const names = table[Math.min(5, Math.max(2, rank))] ?? ['Fireball'];
  return names.map((name) => resolveSpellEntry(name, rank, tradition, casterLevel));
}

function computeLevelUpDelta(pc: CharacterSheet): { updated: CharacterSheet; preview: LevelUpPreview } {
  const fromLevel = pc.level;
  const toLevel = pc.level + 1;
  if (fromLevel >= ICONIC_LEVEL_CAP) {
    const highlights = ['Maximum level reached'];
    return { updated: { ...pc, pendingLevelUp: false }, preview: { fromLevel, toLevel: fromLevel, hpGain: 0, newMaxHp: pc.maxHp, newAc: pc.ac, newPerception: pc.perception, newClassDc: pc.classDC, proficiencyNote: highlights[0], highlights } };
  }
  const iconicPlan = getIconicPlan(pc);

  // If this character has a higher-level Pathbuilder blueprint (e.g. a Level 20 build),
  // advance them straight from their planned Pathbuilder build for exact feats, boosts & spells!
  if (pc.pathbuilderBlueprint && toLevel <= pc.pathbuilderBlueprint.sourceLevel) {
    const sliced = sliceCharacterFromBlueprint(pc, toLevel);
    if(sliced.level!==toLevel){
      const reason='Blueprint reslice blocked: restricted spell resources require adjudication';
      return {updated:pc,preview:{fromLevel,toLevel:fromLevel,hpGain:0,newMaxHp:pc.maxHp,newAc:pc.ac,
        newPerception:pc.perception,newClassDc:pc.classDC,proficiencyNote:reason,highlights:[reason]}};
    }
    const nextXp = pc.xp >= 1000 ? pc.xp - 1000 : pc.xp;
    const updated: CharacterSheet = {
      ...sliced,
      xp: nextXp,
      pendingLevelUp: toLevel < ICONIC_LEVEL_CAP && nextXp >= 1000,
      currentHp: sliced.maxHp,
    };

    const highlights: string[] = [`Pathbuilder Lvl ${pc.pathbuilderBlueprint.sourceLevel} Blueprint`];
    const oldFeats = new Set(pc.feats.map((f) => f.name.toLowerCase()));
    const newFeats = updated.feats.filter((f) => !oldFeats.has(f.name.toLowerCase())).map((f) => f.name);
    if (newFeats.length > 0) {
      highlights.push(`Unlocked Feats: ${newFeats.slice(0, 3).join(', ')}${newFeats.length > 3 ? ` +${newFeats.length - 3}` : ''}`);
    }
    const boostedStats = (['str', 'dex', 'con', 'int', 'wis', 'cha'] as AttributeKey[]).filter(
      (k) => (updated.attributes[k] ?? 0) > (pc.attributes[k] ?? 0)
    );
    if (boostedStats.length > 0) {
      highlights.push(`Ability Boosts (+1 ${boostedStats.map((k) => k.toUpperCase()).join('/')})`);
    }
    const oldSpells = new Set(pc.spellcasters.flatMap((sc) => sc.spells.map((s) => `${s.rank}:${s.name}`)));
    const addedSpells = updated.spellcasters.flatMap((sc) =>
      sc.spells.filter((s) => !oldSpells.has(`${s.rank}:${s.name}`)).map((s) => s.name)
    );
    if (addedSpells.length > 0) {
      highlights.push(`New Spells: ${addedSpells.slice(0, 3).join(', ')}${addedSpells.length > 3 ? ` +${addedSpells.length - 3}` : ''}`);
    }
    if (updated.companions && updated.companions.length > 0) {
      highlights.push(`Companion(s) Scaled to Lvl ${toLevel}`);
    }

    const preview: LevelUpPreview = {
      fromLevel,
      toLevel,
      hpGain: Math.max(1, updated.maxHp - pc.maxHp),
      newMaxHp: updated.maxHp,
      newAc: updated.ac,
      newPerception: updated.perception,
      newClassDc: updated.classDC,
      proficiencyNote: highlights.join(' · '),
      highlights,
    };
    return { updated, preview };
  }

  const profile = getClassProgressionProfile(pc.className);
  const highlights: string[] = [];

  // 1. Ability Boosts at PF2e milestone levels (5, 10, 15, 20)
  const baseAttrs: Record<AttributeKey, number> = {
    str: normalizeAttrMod(pc.attributes?.str),
    dex: normalizeAttrMod(pc.attributes?.dex),
    con: normalizeAttrMod(pc.attributes?.con),
    int: normalizeAttrMod(pc.attributes?.int),
    wis: normalizeAttrMod(pc.attributes?.wis),
    cha: normalizeAttrMod(pc.attributes?.cha),
  };
  const attrDeltas: Record<AttributeKey, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };

  const iconicPartialBoosts = new Set(pc.iconicPartialBoosts ?? []);
  if (iconicPlan && toLevel % 5 === 0) {
    for (const key of iconicPlan.boosts) {
      if (baseAttrs[key] >= 4 && !iconicPartialBoosts.has(key)) {
        iconicPartialBoosts.add(key);
        highlights.push(`Partial ${key.toUpperCase()} boost`);
      } else {
        iconicPartialBoosts.delete(key);
        baseAttrs[key]++;
        attrDeltas[key] = 1;
        highlights.push(`Ability boost (+1 ${key.toUpperCase()})`);
      }
    }
  } else if (toLevel % 5 === 0) {
    const priorityOrder: AttributeKey[] = Array.from(
      new Set<AttributeKey>([
        pc.keyAbility,
        'con',
        pc.weapons.some((w) => w.isRanged || w.traits.some((t) => t.toLowerCase().includes('finesse'))) ? 'dex' : 'str',
        'wis',
        'dex',
        'cha',
        'int',
        'str',
      ])
    );
    const boostedLabels: string[] = [];
    let boostsGiven = 0;
    for (const key of priorityOrder) {
      if (boostsGiven >= 4) break;
      const cur = baseAttrs[key];
      // PF2e rule: +1 full boost if mod < 4; at +4 or higher, takes two boosts (granted on L10/L20)
      if (cur < 4 || toLevel % 10 === 0) {
        attrDeltas[key] = 1;
        baseAttrs[key] = cur + 1;
        boostedLabels.push(key.toUpperCase());
        boostsGiven += 1;
      }
    }
    if (boostedLabels.length > 0) {
      highlights.push(`Ability Boosts (+1 ${boostedLabels.join('/')})`);
    }
  }

  // 2. HP Gain (Class HP + CON mod + Toughness + retroactive CON boost HP)
  const hasToughness = pc.feats.some((f) => f.name.toLowerCase().includes('toughness'));
  const retroConHp = attrDeltas.con > 0 ? fromLevel * attrDeltas.con : 0;
  const hpGain = Math.max(1, getClassHpPerLevel(pc.className) + baseAttrs.con + (hasToughness ? 1 : 0) + retroConHp);
  const newMaxHp = pc.maxHp + hpGain;

  // 3. Class Proficiency Bumps & Automatic Fundamental Runes / ABP curve
  const weaponProfBump = profile.weaponBumpLevels.includes(toLevel) ? 2 : 0;
  const armorProfBump = profile.armorBumpLevels.includes(toLevel) ? 2 : 0;
  const spellProfBump = profile.spellBumpLevels.includes(toLevel) ? 2 : 0;
  const fortProfBump = profile.fortBumpLevels.includes(toLevel) ? 2 : 0;
  const refProfBump = profile.refBumpLevels.includes(toLevel) ? 2 : 0;
  const willProfBump = profile.willBumpLevels.includes(toLevel) ? 2 : 0;
  const percProfBump = profile.perceptionBumpLevels.includes(toLevel) ? 2 : 0;
  const weaponSpecDmgBump = profile.weaponSpecLevels.includes(toLevel) ? 2 : 0;

  // Fundamental Rune / Automatic Bonus Progression milestones
  const weaponPotencyBump = toLevel === 2 || toLevel === 10 || toLevel === 16 ? 1 : 0;
  const strikingTargetDice = toLevel >= 19 ? 4 : toLevel >= 12 ? 3 : toLevel >= 4 ? 2 : 1;
  const armorPotencyBump = toLevel === 5 || toLevel === 11 || toLevel === 18 ? 1 : 0;
  const resilientSaveBump = toLevel === 8 || toLevel === 14 || toLevel === 20 ? 1 : 0;

  if (weaponProfBump > 0) highlights.push(`Weapon Proficiency +${weaponProfBump}`);
  if (armorProfBump > 0) highlights.push(`Armor Proficiency +${armorProfBump}`);
  if (spellProfBump > 0 && pc.spellcasters.length > 0) highlights.push(`Spellcasting Proficiency +${spellProfBump}`);
  if (weaponSpecDmgBump > 0) highlights.push(`Weapon Specialization (+${weaponSpecDmgBump} dmg)`);
  if (weaponPotencyBump > 0) highlights.push(`+1 Weapon Potency Rune`);
  if (toLevel === 4 || toLevel === 12 || toLevel === 19) highlights.push(`Striking Rune (${strikingTargetDice} damage dice)`);
  if (armorPotencyBump > 0) highlights.push(`+1 Armor Potency Rune`);
  if (resilientSaveBump > 0) highlights.push(`+1 Resilient Saves Rune`);
  if (fortProfBump > 0 || refProfBump > 0 || willProfBump > 0) {
    const bumped = [
      fortProfBump ? 'Fort' : '',
      refProfBump ? 'Ref' : '',
      willProfBump ? 'Will' : '',
    ].filter(Boolean);
    highlights.push(`Save Mastery (+2 ${bumped.join('/')})`);
  }
  if (percProfBump > 0) highlights.push('Perception Mastery (+2)');

  // 4. AC, Perception, Class DC, Saves
  const acDexCapBoost = attrDeltas.dex > 0 && !pc.className.toLowerCase().includes('champion') ? attrDeltas.dex : 0;
  const newAc = pc.ac + 1 + armorProfBump + armorPotencyBump + acDexCapBoost;
  const newPerception = pc.perception + 1 + percProfBump + attrDeltas.wis;
  const classDcProfBump =
    (pc.spellcasters.length > 0 ? spellProfBump : weaponProfBump);
  const newClassDc = pc.classDC + 1 + classDcProfBump + attrDeltas[pc.keyAbility];

  const newSaves = {
    fortitude: pc.saves.fortitude + 1 + fortProfBump + resilientSaveBump + attrDeltas.con,
    reflex: pc.saves.reflex + 1 + refProfBump + resilientSaveBump + attrDeltas.dex,
    will: pc.saves.will + 1 + willProfBump + resilientSaveBump + attrDeltas.wis,
  };

  // 5. Skill Increases (L3, 5, 7, 9... or every level L2+ for Rogue/Investigator)
  const shouldGrantSkillIncrease =
    profile.skillIncreaseEveryLevel ? toLevel >= 2 : toLevel >= 3 && toLevel % 2 === 1;
  const { skills: updatedSkills, promotedSkill: promotedSkillKey, increase } = advanceSkills(
    pc.skills, pc.keyAbility, fromLevel, toLevel, attrDeltas, shouldGrantSkillIncrease, iconicPlan?.skills,
  );
  if (promotedSkillKey) {
    const rankName = ({ 0: 'Untrained', 2: 'Trained', 4: 'Expert', 6: 'Master', 8: 'Legendary' })[updatedSkills[promotedSkillKey].profRank];
    const label = promotedSkillKey.charAt(0).toUpperCase() + promotedSkillKey.slice(1);
    highlights.push(`${label} → ${rankName} (+${increase})`);
  }

  const updatedLores = pc.lores.map((l) => ({
    ...l,
    modifier: l.profRank > 0 ? l.modifier + 1 + attrDeltas.int : l.modifier + attrDeltas.int,
  }));

  // 6. Weapons (level + prof + potency + ability mod + striking dice + weapon spec)
  const updatedWeapons = pc.weapons.map((w) => {
    const usesDex = w.isRanged || w.traits.some((t) => t.toLowerCase().includes('finesse'));
    const atkAbilityDelta = usesDex ? attrDeltas.dex : attrDeltas.str;
    const dmgAbilityDelta = w.isRanged
      ? w.traits.some((t) => t.toLowerCase().includes('propulsive') || t.toLowerCase().includes('thrown'))
        ? attrDeltas.str
        : 0
      : attrDeltas.str;
    const nextDice = Math.max(w.damageDice, strikingTargetDice);
    return {
      ...w,
      attackBonus: w.attackBonus + 1 + weaponProfBump + weaponPotencyBump + atkAbilityDelta,
      damageDice: nextDice,
      damageBonus: w.damageBonus + dmgAbilityDelta + weaponSpecDmgBump,
    };
  });

  // 7. Rogue Sneak Attack Scaling (L5 -> 2d6, L11 -> 3d6, L17 -> 4d6)
  // Archetype Sneak Attacker: 1d4 -> 1d6 at 6th level, never more dice.
  let nextSneakAttackDice = pc.sneakAttackDice;
  let nextSneakAttackDie = pc.sneakAttackDie ?? 6;
  if (pc.sneakAttackDice > 0 || pc.className.toLowerCase().includes('rogue')) {
    const sneak = computeSneakAttack(
      pc.className,
      [...pc.feats.map((f) => f.name), ...pc.specials, ...(pc.sneakAttackDice > 0 && !pc.feats.some((f) => /sneak attacker/i.test(f.name)) ? ['Sneak Attack'] : [])],
      toLevel
    );
    if (sneak.dice > nextSneakAttackDice || sneak.die > nextSneakAttackDie) {
      nextSneakAttackDice = Math.max(nextSneakAttackDice, sneak.dice);
      nextSneakAttackDie = Math.max(nextSneakAttackDie, sneak.die);
      highlights.push(`Sneak Attack ${nextSneakAttackDice}d${nextSneakAttackDie}`);
    }
  }

  // 8. Spellcasters: Spell Attack/DC, Auto-Heightened Cantrips, New Spell Ranks & Slots!
  const highestUnlockedRank = Math.min(iconicPlan && profile.isBoundedCaster ? 9 : 10, Math.ceil(toLevel / 2));
  let unlockedSpellRankNote: string | null = null;
  const updatedSpellcasters = pc.spellcasters.map((sc) => {
    const castAttrDelta = attrDeltas[sc.ability] ?? 0;
    const nextSlotsMax: Record<number, number> = { ...sc.slotsMax };
    const nextSlotsUsed: Record<number, number> = { ...sc.slotsUsed };
    // Divine Font slots are re-added at the new highest rank by applyClassSpellRules below.
    if (sc.fontSlots) {
      const fontRank = Math.max(...Object.keys(nextSlotsMax).map(Number));
      nextSlotsMax[fontRank] = Math.max(0, (nextSlotsMax[fontRank] ?? 0) - sc.fontSlots);
    }
    // The Spell Battery slot moves with your highest rank; applyFamiliarAbilities re-adds it below.
    if (sc.batterySlotRank) {
      nextSlotsMax[sc.batterySlotRank] = Math.max(0, (nextSlotsMax[sc.batterySlotRank] ?? 0) - 1);
    }

    if (iconicPlan && profile.isFullCaster && highestUnlockedRank === 10) {
      nextSlotsMax[10] = 1;
      if (toLevel === 19) { nextSlotsUsed[10] = 0; unlockedSpellRankNote = 'Rank 10 Spell Unlocked'; }
    } else if (profile.isFullCaster) {
      const cap = 3 + profile.extraSlotsPerRank;
      if (toLevel % 2 === 1 && highestUnlockedRank >= 2) {
        // Odd level: unlock new spell rank with 2 (or 3) slots
        nextSlotsMax[highestUnlockedRank] = Math.max(nextSlotsMax[highestUnlockedRank] ?? 0, 2 + profile.extraSlotsPerRank);
        nextSlotsUsed[highestUnlockedRank] = 0;
        unlockedSpellRankNote = `Rank ${highestUnlockedRank} Spells Unlocked`;
      } else if (toLevel % 2 === 0) {
        // Even level: +1 slot at current highest rank up to cap
        const prevSlots = nextSlotsMax[highestUnlockedRank] ?? 2;
        if (prevSlots < cap) {
          nextSlotsMax[highestUnlockedRank] = prevSlots + 1;
        }
      }
    } else if (profile.isBoundedCaster && toLevel % 2 === 1 && highestUnlockedRank >= 2 && (!iconicPlan || toLevel < 19)) {
      // Bounded caster shifts to top two spell ranks
      const newMax: Record<number, number> = {
        [highestUnlockedRank - 1]: 2,
        [highestUnlockedRank]: 2,
      };
      Object.keys(nextSlotsMax).forEach((k) => delete nextSlotsMax[Number(k)]);
      Object.assign(nextSlotsMax, newMax);
      unlockedSpellRankNote = `Rank ${highestUnlockedRank} Bounded Slots`;
    }

    // Re-resolve cantrips so they auto-heighten to Math.ceil(toLevel / 2)
    const heightenedSpells: SpellEntry[] = sc.spells.map((sp) =>
      sp.isCantrip || sp.rank === 0
        ? resolveSpellEntry(sp.name, 0, sc.tradition, toLevel, false, sp.isInnate)
        : sp
    );

    // Add curated signature spells when unlocking a new spell rank on odd levels
    if (iconicPlan && (profile.isFullCaster || profile.isBoundedCaster) && sc.castingType !== 'innate') {
      const rank = highestUnlockedRank;
      const normalSlots = nextSlotsMax[rank] ?? 0;
      const knownAtRank = heightenedSpells.filter(sp => sp.rank === rank).length;
      const shouldAdd = toLevel >= 3 && (toLevel % 2 === 1 || sc.castingType === 'spontaneous');
      if (shouldAdd && normalSlots > knownAtRank) {
        const added = iconicRankSpells(pc, sc.tradition, rank, toLevel, normalSlots - knownAtRank, heightenedSpells);
        heightenedSpells.push(...added);
        if (added.length) highlights.push(`New spells: ${added.map(sp => sp.name).join(', ')}`);
      }
    } else if (!iconicPlan && toLevel % 2 === 1 && highestUnlockedRank >= 2) {
      const existingNames = new Set(heightenedSpells.map((s) => `${s.rank}:${s.name.toLowerCase()}`));
      const newlyUnlocked = getUnlockedSpellsForRank(sc.tradition, highestUnlockedRank, toLevel);
      for (const sp of newlyUnlocked) {
        const key = `${sp.rank}:${sp.name.toLowerCase()}`;
        if (!existingNames.has(key)) {
          heightenedSpells.push(sp);
          existingNames.add(key);
        }
      }
    }

    const ordinary = {
      ...sc,
      attackBonus: sc.attackBonus + 1 + spellProfBump + castAttrDelta,
      spellDC: sc.spellDC + 1 + spellProfBump + castAttrDelta,
      slotsMax: nextSlotsMax,
      slotsUsed: nextSlotsUsed,
      spells: heightenedSpells,
      fontSlots: undefined,
      batterySlotRank: undefined,
    };
    if(sc.curriculum){
      // Unsupported or malformed candidate pools retain their prior resource
      // state; the level-aware casting gate rejects stale capacity.
      return (pc.className.toLowerCase()==='wizard' ? advanceReviewedCurriculum(sc,ordinary,fromLevel,toLevel) : undefined)
        ?? {...ordinary,slotsMax:sc.slotsMax,slotsUsed:sc.slotsUsed,preparedSlots:sc.preparedSlots,batterySlotRank:sc.batterySlotRank};
    }
    return pc.className.toLowerCase() === 'cleric' ? advanceKnownDivineFont(sc, ordinary, fromLevel, toLevel) : ordinary;
  });

  if (unlockedSpellRankNote) {
    highlights.push(unlockedSpellRankNote);
  } else if (pc.spellcasters.length > 0 && toLevel % 2 === 0) {
    highlights.push(`+1 Rank ${highestUnlockedRank} Spell Slot`);
  }

  // Auto-heighten Focus Spells to Math.ceil(toLevel / 2)
  const updatedFocusSpells = pc.focusSpells.map((fs) =>
    resolveSpellEntry(fs.name, Math.ceil(toLevel / 2), 'focus', toLevel, true, false)
  );
  if (toLevel % 2 === 1 && (pc.spellcasters.length > 0 || pc.focusSpells.length > 0)) {
    highlights.push(`Cantrips & Focus Spells → Rank ${highestUnlockedRank}`);
  }

  // 9. Rescale Animal Companions, Eidolons & Familiars to new level!
  const updatedCompanions = pc.companions?.map((comp) =>
    rescaleCompanionToLevel(comp, toLevel, newMaxHp, newAc)
  );
  if (updatedCompanions && updatedCompanions.length > 0) {
    highlights.push(`Companion(s) Scaled to Lvl ${toLevel}`);
  }

  const nextXp = pc.xp >= 1000 ? pc.xp - 1000 : pc.xp;
  const leveled: CharacterSheet = {
    ...pc,
    level: toLevel,
    xp: nextXp,
    pendingLevelUp: toLevel < ICONIC_LEVEL_CAP && nextXp >= 1000,
    attributes: baseAttrs,
    ...(iconicPlan ? { iconicPartialBoosts: [...iconicPartialBoosts] } : {}),
    maxHp: newMaxHp,
    currentHp: newMaxHp,
    ac: newAc,
    perception: newPerception,
    classDC: newClassDc,
    saves: newSaves,
    skills: updatedSkills,
    lores: updatedLores,
    weapons: updatedWeapons,
    sneakAttackDice: nextSneakAttackDice,
    sneakAttackDie: nextSneakAttackDie,
    spellcasters: updatedSpellcasters,
    focusSpells: updatedFocusSpells,
    focusPointsCurrent: pc.focusPointsMax,
    companions: updatedCompanions,
  };
  const planned = applyIconicFeatPlan(leveled);
  highlights.push(...planned.highlights);
  const updated = applyFamiliarAbilities(applyClassSpellRules(planned.character));

  const preview: LevelUpPreview = {
    fromLevel,
    toLevel,
    hpGain: updated.maxHp - pc.maxHp,
    newMaxHp: updated.maxHp,
    newAc: updated.ac,
    newPerception: updated.perception,
    newClassDc: updated.classDC,
    proficiencyNote:
      highlights.length > 0
        ? highlights.join(' · ')
        : '+1 level bonus to AC, Perception, Saves, Trained+ Skills, Strikes & Spell DCs',
    highlights,
  };

  return { updated, preview };
}

/** Read-only future advancement forecast using exactly the same level-up path.
 * No state is committed, and current gear and custom choices are preserved. */
export function previewIconicLevelPlan(pc: CharacterSheet): LevelUpPreview[] {
  if (!getIconicPlan(pc)) return [];
  const result: LevelUpPreview[] = [];
  let current = pc;
  while (current.level < ICONIC_LEVEL_CAP) {
    const next = computeLevelUpDelta(current);
    result.push(next.preview);
    current = next.updated;
  }
  return result;
}

export function previewPf2eLevelUp(pc: CharacterSheet): LevelUpPreview {
  return computeLevelUpDelta(pc).preview;
}

/**
 * Applies a full PF2e Remastered level increment to a CharacterSheet — including class proficiency
 * schedules, L5/10/15/20 ability boosts, weapon specialization, fundamental runes/ABP, skill
 * increases, sneak attack dice, spell slot/cantrip heightening, and companion scaling.
 */
export function applyPf2eLevelUp(pc: CharacterSheet): CharacterSheet {
  return computeLevelUpDelta(pc).updated;
}

/**
 * Merges session completion results into persistent CampaignState:
 * - Updates XP & sets pendingLevelUp when crossing 1000 XP
 * - Credits leftover session purse + debrief gold award into persistent treasuryGp
 * - Stores recovered non-coin loot in persistent vaultItems
 * - Carries forward unused purchased consumables & deducts used ones
 * - Applies automatic NPC attitude & memory updates from earned world flags
 * - Advances currentAct / arcTitle when appropriate
 */
export function settleCompletedSession(
  prev: CampaignState,
  record: CompletedSessionRecord,
  newFlags: string[],
  noticedSeedIds: string[],
  reputationGain: { faction: DebriefScene['factionAffected']; amount: number },
  survivingHp: Record<string, number>,
  extras?: SessionCompletionExtras
): CampaignState {
  const mergedFlags = Array.from(new Set([...prev.worldFlags, ...newFlags]));

  // 1. Update NPCs based on earned world flags
  const updatedNpcs = prev.knownNpcs.map((n) => ({ ...n }));
  for (const flag of newFlags) {
    const meta = WORLD_FLAG_CATALOG[flag];
    if (!meta?.npcUpdates) continue;
    for (const upd of meta.npcUpdates) {
      const existing = updatedNpcs.find((n) => n.id === upd.npcId);
      if (existing) {
        if (upd.newAttitude) existing.attitude = upd.newAttitude;
        if (upd.note && !existing.summary.includes(upd.note)) {
          existing.summary = `${existing.summary} ${upd.note}`;
        }
      } else if (upd.addNpcIfMissing) {
        updatedNpcs.push({
          ...upd.addNpcIfMissing,
          recognizedCharacters: {},
        });
      }
    }
  }

  // 2. Update roster XP, pendingLevelUp, HP recovery at Lodge, and persistent consumables
  const updatedRoster = prev.roster.map((pc) => {
    const delta = record.perCharacterDeltas.find((d) => d.characterId === pc.id);
    if (!delta) return pc;

    const totalXp = pc.xp + delta.xpGained;
    const reachedLevelUp = pc.level < ICONIC_LEVEL_CAP && totalXp >= 1000;
    const finalXp = reachedLevelUp ? totalXp - 1000 : totalXp;

    // Carry forward unused purchased consumables and deduct expended ones
    const usedNames = [...(extras?.consumablesUsedByPc[pc.id] ?? delta.consumablesUsed ?? [])];
    const purchased = extras?.purchasedConsumablesByPc[pc.id] ?? [];
    const combinedConsumables: ConsumableItem[] = [...(pc.consumables ?? []), ...purchased]
      .map((item) => {
        let remainingQty = item.quantity;
        for (let i = usedNames.length - 1; i >= 0; i--) {
          if (usedNames[i] === item.name && remainingQty > 0) {
            remainingQty -= 1;
            usedNames.splice(i, 1);
          }
        }
        return {
          ...item,
          quantity: remainingQty,
          usedThisSession: 0,
        };
      })
      .filter((item) => item.quantity > 0);

    return {
      ...pc,
      xp: finalXp,
      pendingLevelUp: pc.level < ICONIC_LEVEL_CAP && (pc.pendingLevelUp || reachedLevelUp),
      currentHp: survivingHp[pc.id] ?? pc.maxHp,
      focusPointsCurrent: pc.focusPointsMax,
      consumables: combinedConsumables,
      sessionsPlayed: Array.from(new Set([...pc.sessionsPlayed, record.sessionNumber])),
    };
  });

  // 3. Persist Treasury Gold (remaining session purse + debrief gold award per PC)
  const debriefTotalGold =
    extras != null
      ? extras.debriefGoldAwardPerPc * Math.max(1, record.partyIds.length)
      : record.perCharacterDeltas.reduce((sum, d) => sum + d.goldGained, 0);
  const baseCarryoverGold =
    extras != null ? extras.remainingGoldGp : (prev.treasuryGp ?? DEFAULT_STARTING_TREASURY_GP);
  const nextTreasuryGp = Math.round((baseCarryoverGold + debriefTotalGold) * 100) / 100;

  // 4. Persist non-coin recovered loot into the Party Vault
  const existingVault = prev.vaultItems ?? [];
  const newVaultItems: CampaignVaultItem[] = [];
  if (extras?.lootFound) {
    for (const drop of extras.lootFound) {
      // Skip pure coin pouches already converted into goldPurseGp during combat
      const isPureCoin = /^\d+\s*gp\b/i.test(drop.name.trim()) || /\bcoin(s| pouch)?\b/i.test(drop.name);
      if (isPureCoin && !drop.equipmentSourceId) continue;
      if (existingVault.some((v) => v.id === drop.id)) continue;
      const matchedConsumable = drop.equipmentSourceId ? null : matchLootToConsumable(drop.name, drop.id);
      newVaultItems.push({
        id: drop.id,
        name: drop.name,
        gpValue: drop.gpValue,
        description: drop.description,
        originSession: record.sessionNumber,
        assignedToPcId: drop.assignedToPcId || undefined,
        isConsumable: Boolean(matchedConsumable),
        equipmentSourceId: drop.equipmentSourceId,
      });
    }
  }

  // 5. Update Act progress based on highest completed session
  const allCompleted = [...prev.completedSessions, record];
  const maxCompletedSessionNum = Math.max(...allCompleted.map((c) => c.sessionNumber), 0);
  const arc = prev.campaignArc ?? STARSTONE_ECHOES_ROADMAP;
  const nextActObj =
    arc.find((a) => a.chapters.some((ch) => ch.sessionNumber === maxCompletedSessionNum + 1)) ??
    arc[arc.length - 1];

  return {
    ...prev,
    currentAct: nextActObj?.actNumber ?? prev.currentAct,
    arcTitle: nextActObj?.title ?? prev.arcTitle,
    activeSessionId: null,
    worldFlags: mergedFlags,
    knownNpcs: updatedNpcs,
    treasuryGp: nextTreasuryGp,
    vaultItems: [...newVaultItems, ...existingVault],
    foreshadowingLedger: prev.foreshadowingLedger.map((seed) =>
      noticedSeedIds.includes(seed.id) ? { ...seed, status: 'noticed' } : seed
    ),
    factionReputation: {
      ...prev.factionReputation,
      [reputationGain.faction]:
        (prev.factionReputation[reputationGain.faction] ?? 0) + reputationGain.amount,
    },
    roster: updatedRoster,
    completedSessions: allCompleted,
    choiceLog: [...(prev.choiceLog ?? []), ...(extras?.storyChoices ?? record.storyChoices ?? [])],
    characterNotes: [
      ...(prev.characterNotes ?? []).filter(
        (n) => !(extras?.characterNotes ?? []).some((incoming) => incoming.id === n.id)
      ),
      ...(extras?.characterNotes ?? []),
    ],
  };
}

/**
 * Deep structural validator for imported SessionModule JSONs.
 * Verifies node graph reachability, dangling links, conversation turn links,
 * combat spawns, debrief presence, and PF2e 500 XP session pacing budget.
 */
export function validateSessionModule(session: SessionModule): SessionValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!session.id?.trim()) errors.push('Missing session "id".');
  if (!session.title?.trim()) errors.push('Missing session "title".');
  if (!session.levelRange || session.levelRange.min > session.levelRange.max) {
    errors.push('Invalid levelRange (min must be <= max).');
  }

  const nodeIds = Object.keys(session.nodes || {});
  if (nodeIds.length === 0) {
    errors.push('Session contains no scene nodes.');
    return {
      valid: false,
      errors,
      warnings,
      stats: {
        nodeCount: 0,
        reachableNodes: 0,
        combatCount: 0,
        challengeCount: 0,
        debriefFound: false,
        estimatedXp: 0,
      },
    };
  }

  if (!session.startNodeId || !session.nodes[session.startNodeId]) {
    errors.push(`startNodeId "${session.startNodeId}" does not exist in nodes.`);
  }

  for (const route of session.alternateRoutes ?? []) if (!session.nodes[route.fromNodeId]) errors.push(`Unknown alternate route source ${route.fromNodeId}.`);
  if (session.advancementXp !== undefined && (!Number.isInteger(session.advancementXp) || session.advancementXp < 0 || session.advancementXp > 1000)) errors.push('Invalid chapter advancement XP.');
  if (session.downtimeDays !== undefined && (!Number.isInteger(session.downtimeDays) || session.downtimeDays < 0 || session.downtimeDays > 14)) errors.push('Invalid chapter downtime days.');
  // BFS graph traversal from startNodeId
  const visited = new Set<string>();
  const queue: string[] = session.nodes[session.startNodeId] ? [session.startNodeId] : [];
  let combatCount = 0;
  let challengeCount = 0;
  let debriefFound = false;
  let combatXpSum = 0;
  let debriefXp = 0;

  const enqueueIfValid = (targetId: string | undefined, fromLabel: string) => {
    if (!targetId) return;
    if (!session.nodes[targetId]) {
      errors.push(`Broken node reference "${targetId}" in ${fromLabel}.`);
      return;
    }
    if (!visited.has(targetId)) {
      queue.push(targetId);
    }
  };

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);

    const node = session.nodes[id];
    if (!node) continue;
    for (const route of session.alternateRoutes ?? []) if (route.fromNodeId === id) {
      if (!route.requiresFlag?.trim()) errors.push(`Alternate route from ${id} has no flag.`);
      enqueueIfValid(route.defaultTargetId, `Alternate route from ${id} fallback`);
      enqueueIfValid(route.targetNodeId, `Alternate route from ${id} destination`);
    }

    if (node.type === 'hub') {
      enqueueIfValid(node.climaxNodeId, `Hub "${id}" climaxNodeId`);
      for (const lead of node.leads ?? []) {
        enqueueIfValid(lead.targetNodeId, `Hub "${id}" lead "${lead.id}"`);
      }
      for (const mk of node.mapConfig?.markers ?? []) {
        enqueueIfValid(mk.targetNodeId, `Hub "${id}" marker "${mk.id}"`);
      }
    } else if (node.type === 'conversation') {
      enqueueIfValid(node.returnNodeId, `Conversation "${id}" returnNodeId`);
      enqueueIfValid(node.nextNodeId, `Conversation "${id}" nextNodeId`);
      if (!node.turns?.[node.startTurnId]) {
        errors.push(`Conversation "${id}" startTurnId "${node.startTurnId}" not found in turns.`);
      }
      for (const [turnId, turn] of Object.entries(node.turns ?? {})) {
        for (const opt of turn.options ?? []) {
          if (opt.nextTurnId && !node.turns[opt.nextTurnId]) {
            errors.push(`Conversation "${id}" turn "${turnId}" points to missing nextTurnId "${opt.nextTurnId}".`);
          }
        }
      }
    } else if (node.type === 'exploration') {
      challengeCount += 1;
      enqueueIfValid(node.nextNodeId, `Exploration "${id}" nextNodeId`);
      for (const mk of node.mapConfig?.markers ?? []) {
        enqueueIfValid(mk.targetNodeId, `Exploration "${id}" marker "${mk.id}"`);
      }
    } else if (node.type === 'influence') {
      challengeCount += 1;
      enqueueIfValid(node.nextNodeId, `Influence "${id}" nextNodeId`);
    } else if (node.type === 'chase') {
      challengeCount += 1;
      enqueueIfValid(node.nextNodeId, `Chase "${id}" nextNodeId`);
    } else if (node.type === 'infiltration') {
      challengeCount += 1;
      enqueueIfValid(node.cleanNextNodeId, `Infiltration "${id}" cleanNextNodeId`);
      enqueueIfValid(node.blownNextNodeId, `Infiltration "${id}" blownNextNodeId`);
    } else if (node.type === 'combat') {
      combatCount += 1;
      combatXpSum += node.encounter?.xpReward ?? 80;
      enqueueIfValid(node.nextNodeId, `Combat "${id}" nextNodeId`);
      if (!node.encounter?.enemies || node.encounter.enemies.length === 0) {
        errors.push(`Combat "${id}" has no enemies configured.`);
      }
      for (const enemy of node.encounter?.enemies ?? []) {
        for (const note of enemy.manualReview ?? []) warnings.push(`Combat "${id}" — ${enemy.name}: ${note}`);
      }
      if (!node.encounter?.pcSpawns || node.encounter.pcSpawns.length < 4) {
        warnings.push(`Combat "${id}" defines fewer than 4 pcSpawns.`);
      }
    } else if (node.type === 'downtime') {
      enqueueIfValid(node.nextNodeId, `Downtime "${id}" nextNodeId`);
      if (!node.vignettes || node.vignettes.length === 0) {
        warnings.push(`Downtime "${id}" has no NPC vignettes.`);
      }
    } else if (node.type === 'debrief') {
      debriefFound = true;
      debriefXp = Math.max(debriefXp, node.xpAward ?? 0);
    }
  }

  const unreachableCount = nodeIds.length - visited.size;
  if (unreachableCount > 0) {
    warnings.push(`${unreachableCount} scene node(s) are unreachable from "${session.startNodeId}".`);
  }
  if (!debriefFound) {
    warnings.push('No "debrief" node is reachable — players will not be able to record a completed Chronicle.');
  }
  if (combatCount === 0) {
    warnings.push('Session contains no tactical combat encounters.');
  }

  const estimatedXp = Math.max(debriefXp, combatXpSum + challengeCount * 30);
  if (estimatedXp < 350) {
    warnings.push(`Estimated XP (${estimatedXp} XP) is below the 500 XP full-session target.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      nodeCount: nodeIds.length,
      reachableNodes: visited.size,
      combatCount,
      challengeCount,
      debriefFound,
      estimatedXp,
    },
  };
}

/**
 * Full portable campaign save backup (.json) export and restore.
 */
export function buildCampaignBackupJson(campaign: CampaignState): string {
  return JSON.stringify(
    {
      format: 'wayfinder_campaign_backup_v1',
      exportedAt: new Date().toISOString(),
      campaign,
    },
    null,
    2
  );
}

export function parseCampaignBackupJson(rawText: string): CampaignState {
  const cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned);
  const candidate: CampaignState | undefined =
    parsed?.format === 'wayfinder_campaign_backup_v1' && parsed?.campaign
      ? parsed.campaign
      : parsed?.campaignTitle && Array.isArray(parsed?.roster) && Array.isArray(parsed?.sessions)
      ? parsed
      : undefined;

  if (!candidate || !candidate.campaignTitle || !Array.isArray(candidate.roster) || !Array.isArray(candidate.sessions)) {
    throw new Error('File is not a valid Wayfinder Chronicle campaign backup (.json).');
  }

  return migrateCampaignState(validateBackupCampaign(candidate));
}
