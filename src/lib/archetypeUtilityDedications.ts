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
import { ensureDailyResources } from './dailyResources';
import { loreIdentity, projectNamedLoreRankFloor } from './rules/exploration/skillTrainingFeats';

const parameterizedRoots: Readonly<Record<string, { id: string; grant: 'alchemist' | 'kineticist' | 'champion' }>> = {
  'Alchemist Dedication': { id: 'feats:CJMkxlxHiHZQYDCz', grant: 'alchemist' },
  'Kineticist Dedication': { id: 'feats:CbfszeYw3cf99kdv', grant: 'kineticist' },
  'Champion Dedication': { id: 'feats:0YjetnLVIUz9zQt5', grant: 'champion' },
};

const directRoots: Readonly<Record<string, { id: string; grant: 'herbalist' | 'poisoner' | 'talismanDabbler' | 'snarecrafter' | 'scrollTrickster' | 'wildMimic' }>> = {
  'Herbalist Dedication': { id: 'feats:5CRt5Dy9eLv5LpRF', grant: 'herbalist' },
  'Poisoner Dedication': { id: 'feats:y7DDs03GtDnmhxFp', grant: 'poisoner' },
  'Talisman Dabbler Dedication': { id: 'feats:1t5479E6bdvFs4E7', grant: 'talismanDabbler' },
  'Snarecrafter Dedication': { id: 'feats:4MUbwilvb9dI0X59', grant: 'snarecrafter' },
  'Scroll Trickster Dedication': { id: 'feats:uxHWqFbYD0ZvkeF8', grant: 'scrollTrickster' },
  'Wild Mimic Dedication': { id: 'feats:U9mK9TXbGriGeMOW', grant: 'wildMimic' },
};

export const NATURAL_MEDICINE_ID = 'feats:WC4xLBGmBsdOdHWu';
export const SNARE_CRAFTING_ID = 'feats:DMetdzt1VJL2Y62i';
const TRICK_MAGIC_ITEM_ID = 'feats:uR62fVC9FyQAMCO1';

export function reviewedUtilityChoiceDedication(feat: CompendiumFeat): boolean {
  const row = parameterizedRoots[feat.n];
  return !!row && feat.sourceId === row.id && feat.l === 2 && !isDniCompendiumFeat(feat);
}

export function reviewedDirectUtilityDedication(feat: CompendiumFeat): boolean {
  const row = directRoots[feat.n];
  return !!row && feat.sourceId === row.id && feat.l === 2 && !isDniCompendiumFeat(feat);
}

export function ownsExactPrerequisiteFeat(pc: CharacterSheet, name: string, sourceId: string): boolean {
  return pc.feats.some((f) => f.name === name && f.publishedFeatSourceId === sourceId && f.level <= pc.level && !isDniFeat(f.name, sourceId));
}

export function canAcquireDirectUtilityDedication(pc: CharacterSheet, feat: CompendiumFeat): boolean {
  const row = directRoots[feat.n];
  if (!row || feat.sourceId !== row.id || feat.l !== 2 || pc.source !== 'builder' || isDniCompendiumFeat(feat)) return false;
  if (row.grant === 'herbalist') return (pc.skills.nature?.profRank ?? 0) >= 2 && ownsExactPrerequisiteFeat(pc, 'Natural Medicine', NATURAL_MEDICINE_ID);
  if (row.grant === 'snarecrafter') return (pc.skills.crafting?.profRank ?? 0) >= 2 && ownsExactPrerequisiteFeat(pc, 'Snare Crafting', SNARE_CRAFTING_ID);
  if (row.grant === 'wildMimic') return (pc.skills.nature?.profRank ?? 0) >= 2 && !pc.lores.some((l) => loreIdentity(l.name) === 'wild mimic');
  return true;
}

type Choice = { label: string; option?: DedicationOption; skills: SkillKey[] };

function choices(pc: CharacterSheet, feat: CompendiumFeat, settling = false): Choice[] {
  if (!reviewedUtilityChoiceDedication(feat) || pc.source !== 'builder' || pc.level < 2) return [];
  const def = findDedication(feat.n);
  if (!def || def.className?.toLowerCase() === pc.className.toLowerCase()) return [];
  if (pc.feats.filter((f) => f.publishedFeatSourceId === feat.sourceId || f.name === feat.n).length !== (settling ? 1 : 0)) return [];
  if (feat.n === 'Champion Dedication') {
    const previewFeats = settling
      ? pc.feats
      : [...pc.feats, { ...classifyImportedFeat(feat.n, 'Archetype', pc.level), slot: 'Champion preview' }];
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
      if (g.kind === 'trainAny' || g.kind === 'trainChoice') {
        for (const k of untrained()) {
          if (prevUnrestricted && k <= prevUnrestricted) continue;
          walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained, k);
        }
      }
    };
    walk(0, baseTrained, [], []);
  }
  return result;
}

export function utilityChoiceDedicationOptions(pc: CharacterSheet, feat: CompendiumFeat): string[] {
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

export function acquireUtilityChoiceDedication(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  const row = parameterizedRoots[feat.n];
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
    const prior = skills[key], nextRank = resolved.skillRanks[key];
    if (nextRank > prior.profRank) {
      skills[key] = { ...prior, profRank: nextRank, modifier: prior.modifier + nextRank - prior.profRank + (prior.profRank === 0 ? pc.level : 0) };
    }
  }

  let next: CharacterSheet = {
    ...pc,
    skills,
    feats: appendGrantedAbilities(pc, feat.n, resolved.grants),
    ...(picked.option && def.option ? { specials: [...pc.specials, def.option.label + ': ' + picked.option.name] } : {}),
  };

  if (row.grant === 'alchemist') {
    next = { ...next, daily: ensureDailyResources(next) };
  }

  if (row.grant === 'champion') {
    const armorRanks = sentinelArmorRanks(next.className, next.subclass, next.level, next.feats);
    const projected = armorRanks && reprojectVerifiedArmorRanks(next, armorRanks);
    if (!projected) return;
    next = projected;
  }

  return next;
}

export function applyDirectUtilityDedication(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  const row = directRoots[feat.n];
  if (!row || feat.sourceId !== row.id || feat.l !== 2) return after;
  if (!canAcquireDirectUtilityDedication(before, feat) || !ownedArchetypeGrant({ ...after, side: 'pc' }, row.grant)) return;

  if (row.grant === 'herbalist' || row.grant === 'poisoner' || row.grant === 'talismanDabbler' || row.grant === 'snarecrafter') {
    return { ...after, daily: ensureDailyResources(after) };
  }
  if (row.grant === 'scrollTrickster') {
    if (before.feats.some((f) => f.publishedFeatSourceId === TRICK_MAGIC_ITEM_ID || canonicalFeatName(f.name) === 'trick magic item')) return after;
    const child = classifyImportedFeat('Trick Magic Item', 'Skill', after.level);
    if (child.publishedFeatSourceId !== TRICK_MAGIC_ITEM_ID || isDniFeat(child.name, child.publishedFeatSourceId)) return;
    return { ...after, feats: [...after.feats, { ...child, slot: 'Granted by Scroll Trickster Dedication' }] };
  }
  if (row.grant === 'wildMimic') {
    const rank: ProficiencyRank = after.skills.nature?.profRank === 8 ? 4 : 2;
    return { ...after, lores: projectNamedLoreRankFloor(after.lores, 'Wild Mimic Lore', rank, after.level, after.attributes.int) };
  }
  return after;
}
