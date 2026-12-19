import type { CharacterSheet, ImportedFeat, ProficiencyRank, SkillKey } from '../types/pf2e';
import { findDedication, GRANTED_ABILITY_NOTES, type DedicationOption } from '../data/archetypes/dedications';
import { isDniCompendiumFeat, isDniFeat } from './compendium/contentDni';
import { lookupCompendiumFeat, type CompendiumFeat } from './pf2eRulesCompendium';
import { resolveDedications } from './archetypeDedications';
import { classifyImportedFeat } from './pf2eCompendium';
import { canonicalFeatName } from './rulesFilter';
import { ownedArchetypeGrant } from './rules/imports/archetypeGrants';
import { sentinelArmorRanks } from './reviewedArmorRanks';
import { reprojectVerifiedArmorRanks } from './inventoryArmor';
import { nativeAncestryWeaponRank } from './ancestryFeatEffects';
import { fighterWeaponRankInput } from './campaigns/classAdvancementChoices';
import { getWeaponSpecializationBonus } from './pf2eClassProgression';

const martialRoots: Readonly<Record<string, { id: string; grant: 'fighter' | 'monk' | 'ranger' | 'investigator' | 'guardian' | 'barbarian' | 'swashbuckler' }>> = {
  'Fighter Dedication': { id: 'feats:mvNa9KfQooHYEXoA', grant: 'fighter' },
  'Monk Dedication': { id: 'feats:renUpSO6MJXPSXow', grant: 'monk' },
  'Ranger Dedication': { id: 'feats:R00qiDE5pBctgtyU', grant: 'ranger' },
  'Investigator Dedication': { id: 'feats:CZXhJS55rG5H6PpB', grant: 'investigator' },
  'Guardian Dedication': { id: 'feats:zNInvTqZrDdNJAS7', grant: 'guardian' },
  'Barbarian Dedication': { id: 'feats:WVU0c8rgcpGSRqSi', grant: 'barbarian' },
  'Swashbuckler Dedication': { id: 'feats:eAlrvPVb8qt8Lruw', grant: 'swashbuckler' },
};

const BOUNTY_HUNTER_ID = 'feats:tKaesXO5nlZ2sspx';
const MONSTER_HUNTER_ID = 'feats:YTTJqRKH8QZl6al2';

export function reviewedMartialDedication(feat: CompendiumFeat): boolean {
  const row = martialRoots[feat.n];
  return !!row && feat.sourceId === row.id && feat.l === 2 && !isDniCompendiumFeat(feat);
}

export function reviewedBountyHunterDedication(feat: CompendiumFeat): boolean {
  return feat.n === 'Bounty Hunter Dedication' && feat.sourceId === BOUNTY_HUNTER_ID && feat.l === 2 && !isDniCompendiumFeat(feat);
}

type Choice = { label: string; option?: DedicationOption; skills: SkillKey[] };

function choices(pc: CharacterSheet, feat: CompendiumFeat, settling = false): Choice[] {
  if (!reviewedMartialDedication(feat) || pc.source !== 'builder' || pc.level < 2) return [];
  const def = findDedication(feat.n);
  if (!def || def.className?.toLowerCase() === pc.className.toLowerCase()) return [];
  if (pc.feats.filter((f) => f.publishedFeatSourceId === feat.sourceId || f.name === feat.n).length !== (settling ? 1 : 0)) return [];
  if (feat.n === 'Guardian Dedication') {
    const previewFeats = settling
      ? pc.feats
      : [...pc.feats, { ...classifyImportedFeat(feat.n, 'Archetype', pc.level), slot: 'Guardian preview' }];
    const ranks = sentinelArmorRanks(pc.className, pc.subclass, pc.level, previewFeats);
    if (!ranks || !reprojectVerifiedArmorRanks(pc, ranks)) return [];
  }
  const allSkills = (Object.keys(pc.skills) as SkillKey[]).sort();
  const baseTrained = new Set(allSkills.filter((k) => pc.skills[k].profRank > 0));
  const options: readonly (DedicationOption | undefined)[] = def.option?.choices ?? [undefined];
  const grants = def.skills ?? [];
  const result: Choice[] = [];

  for (const option of options) {
    const walk = (index: number, trained: Set<SkillKey>, picks: SkillKey[], autoTrained: SkillKey[], prevUnrestricted?: SkillKey) => {
      if (index === grants.length) {
        const parts: string[] = [];
        if (option) parts.push(option.name);
        if (picks.length) parts.push('Skills: ' + picks.join(', '));
        else if (!option) parts.push(autoTrained.length ? 'Trained: ' + autoTrained.join(', ') : 'Standard');
        result.push({ label: parts.join(' · '), option, skills: picks });
        return;
      }
      const g = grants[index];
      const untrained = (keys: readonly SkillKey[] = allSkills) => keys.filter((k) => pc.skills[k] !== undefined && !trained.has(k));
      if (g.kind === 'train') {
        if (!trained.has(g.skill)) {
          walk(index + 1, new Set([...trained, g.skill]), picks, [...autoTrained, g.skill]);
          return;
        }
        for (const k of untrained()) {
          if (prevUnrestricted && k <= prevUnrestricted) continue;
          walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained, k);
        }
        return;
      }
      if (g.kind === 'trainAny') {
        for (const k of untrained()) {
          if (prevUnrestricted && k <= prevUnrestricted) continue;
          walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained, k);
        }
        return;
      }
      if (g.kind === 'trainOneOf' || (g.kind === 'trainOption' && g.orSkill)) {
        const pool = g.kind === 'trainOneOf'
          ? g.options
          : [g.orSkill!, ...(option?.skills ?? [])].filter((k, i, a) => a.indexOf(k) === i);
        const open = untrained(pool);
        if (open.length === 1) {
          walk(index + 1, new Set([...trained, open[0]]), picks, [...autoTrained, open[0]]);
          return;
        }
        const candidates = open.length > 1 ? open : untrained();
        for (const k of candidates) {
          walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained, open.length > 1 ? undefined : k);
        }
      }
    };
    walk(0, baseTrained, [], []);
  }
  return result;
}

export function martialDedicationOptions(pc: CharacterSheet, feat: CompendiumFeat): string[] {
  return choices(pc, feat).map((x) => x.label);
}

function appendGrantedAbilities(
  pc: CharacterSheet,
  featName: string,
  grants: readonly { name: string; level: number; category?: 'Skill' }[],
): ImportedFeat[] {
  const seen = new Set(pc.feats.map((f) => canonicalFeatName(f.name)));
  const added: ImportedFeat[] = [];
  for (const grant of grants) {
    const key = canonicalFeatName(grant.name);
    if (seen.has(key)) continue;
    seen.add(key);
    const classified = classifyImportedFeat(grant.name, grant.category ?? 'Feature', grant.level);
    const note = GRANTED_ABILITY_NOTES[grant.name];
    added.push({
      ...classified,
      ...(classified.ruleStatus === 'custom' && note ? { actions: note.actions, summary: note.summary, ruleStatus: 'resolved' as const } : {}),
      slot: 'Granted by ' + featName,
    });
  }
  return [...pc.feats, ...added];
}

/** Settle a reviewed level-2 martial or class dedication through the shared
 * dedication resolver, then apply its weapon, fist, or armor projection. */
export function acquireMartialDedication(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  const row = martialRoots[feat.n];
  const def = findDedication(feat.n);
  if (!row || !def || record.name !== feat.n || record.category !== 'Archetype' || record.level !== pc.level || !record.slot ||
    record.publishedFeatSourceId !== feat.sourceId || lookupCompendiumFeat(feat.n)?.sourceId !== feat.sourceId) return;
  if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, row.grant)) return;
  const before: CharacterSheet = { ...pc, feats: pc.feats.filter((f) => f.id !== record.id) };
  const picked = choices(before, feat).find((x) => x.label === record.extra);
  if (!picked) return;

  const ranks = Object.fromEntries(Object.entries(before.skills).map(([key, value]) => [key, value.profRank])) as Record<SkillKey, ProficiencyRank>;
  const owned = new Set(before.feats.map((f) => f.name.toLowerCase()));
  const resolved = resolveDedications({
    className: before.className,
    level: before.level,
    feats: [{ name: feat.n, level: before.level }],
    baseSkillRanks: ranks,
    attributes: before.attributes,
    classArmorRank: 2,
    owned,
    hasFamiliar: !!before.companions?.some((c) => c.kind === 'familiar'),
    hasSlotSpellcasting: before.spellcasters.some((s) => Object.values(s.slotsMax).some(Boolean)),
    choices: { [feat.n]: { option: picked.option?.name, skills: picked.skills } },
    cantripPool: () => [],
  });
  const applied = resolved.applied[0];
  if (!applied || applied.blocked || applied.skillPicks.length !== picked.skills.length || applied.skillPicks.some((p) => p.defaulted)) return;

  const skills = { ...pc.skills };
  for (const key of Object.keys(skills) as SkillKey[]) {
    const prior = skills[key], next = resolved.skillRanks[key];
    if (next > prior.profRank) {
      skills[key] = { ...prior, profRank: next, modifier: prior.modifier + next - prior.profRank + (prior.profRank === 0 ? pc.level : 0) };
    }
  }

  let next: CharacterSheet = {
    ...pc,
    skills,
    feats: appendGrantedAbilities(pc, feat.n, resolved.grants),
    ...(picked.option && def.option ? { specials: [...pc.specials, def.option.label + ': ' + picked.option.name] } : {}),
  };

  if (row.grant === 'fighter') {
    const weapons = next.weapons.map((w) => {
      const input = fighterWeaponRankInput(before, w);
      if (!input) return w;
      const rank = (sheet: CharacterSheet) => nativeAncestryWeaponRank(sheet.className, sheet.level, input, sheet.feats, sheet.fighterWeaponGroup, sheet.subclass);
      const oldRank = rank(before), newRank = rank(next);
      return oldRank === newRank ? w : {
        ...w,
        attackBonus: w.attackBonus + (newRank ? next.level + newRank : 0) - (oldRank ? before.level + oldRank : 0),
        damageBonus: w.damageBonus + getWeaponSpecializationBonus(next.className, next.level, newRank) - getWeaponSpecializationBonus(before.className, before.level, oldRank),
      };
    });
    const sheetDetails = next.sheetDetails?.proficiencies?.weapons
      ? {
          ...next.sheetDetails,
          proficiencies: {
            ...next.sheetDetails.proficiencies,
            weapons: {
              ...next.sheetDetails.proficiencies.weapons,
              martial: Math.max(next.sheetDetails.proficiencies.weapons.martial ?? 0, 2) as ProficiencyRank,
            },
          },
        }
      : next.sheetDetails;
    next = { ...next, weapons, ...(sheetDetails ? { sheetDetails } : {}) };
  }

  if (row.grant === 'monk') {
    next = {
      ...next,
      weapons: next.weapons.map((w) =>
        w.id === 'wpn-b-fist' && w.weaponCategory === 'unarmed' && w.group === 'brawling' && w.damageDie === 4 &&
        w.traits.some((t) => t.toLowerCase() === 'unarmed')
          ? { ...w, damageDie: 6 }
          : w,
      ),
    };
  }

  if (row.grant === 'guardian') {
    const armorRanks = sentinelArmorRanks(next.className, next.subclass, next.level, next.feats);
    const projected = armorRanks && reprojectVerifiedArmorRanks(next, armorRanks);
    if (!projected) return;
    next = projected;
  }

  return next;
}

/** Bounty Hunter Dedication grants Hunt Prey, or Monster Hunter if the
 * character already has Hunt Prey (such as a Ranger). */
export function applyBountyHunterAcquisition(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  if (!reviewedBountyHunterDedication(feat)) return after;
  if (before.source !== 'builder' || !ownedArchetypeGrant({ ...after, side: 'pc' }, 'bountyHunter')) return;
  const alreadyHasHuntPrey = before.className.trim().toLowerCase() === 'ranger' ||
    before.feats.some((f) => canonicalFeatName(f.name) === 'hunt prey');
  if (alreadyHasHuntPrey) {
    if (before.feats.some((f) => f.publishedFeatSourceId === MONSTER_HUNTER_ID || canonicalFeatName(f.name) === 'monster hunter')) return after;
    const child = classifyImportedFeat('Monster Hunter', 'Feature', after.level);
    if (child.publishedFeatSourceId !== MONSTER_HUNTER_ID || isDniFeat(child.name, child.publishedFeatSourceId)) return;
    return { ...after, feats: [...after.feats, { ...child, slot: 'Granted by Bounty Hunter Dedication' }] };
  }
  return { ...after, feats: appendGrantedAbilities(after, feat.n, [{ name: 'Hunt Prey', level: after.level }]) };
}
