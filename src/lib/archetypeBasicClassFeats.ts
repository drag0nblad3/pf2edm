import type { CharacterSheet, ImportedFeat } from '../types/pf2e';
import featLinks from '../data/compendium/feats-source-links.json';
import { isDniCompendiumFeat, isDniFeat } from './compendium/contentDni';
import { listCompendiumFeats, lookupArchivedFeatMechanics, normalizeRulesName, type CompendiumFeat } from './pf2eRulesCompendium';
import { classifyImportedFeat } from './pf2eCompendium';
import { checkFeatEligibility, contextFromCharacter, canonicalFeatName } from './rulesFilter';
import { knownKineticElements, blastElements } from './playerRules';
import { projectClassSkillFloors } from './classSkillFloors';
import { reconcileClassFeatSkillGrants } from './classFeatSkillGrants';
import { findDedication } from '../data/archetypes/dedications';
import { projectClassFeatLores } from './rules/exploration/skillTrainingFeats';

import { basicClassFeatRoots, advancedClassFeatRoots, type BasicClassFeatRow } from './archetypeClassFeatSources';

type ResolvedClassFeatRow = BasicClassFeatRow & {
  readonly minLevel: 4 | 6;
  readonly basicId?: string;
  readonly basicName?: string;
};

function rowFor(feat: CompendiumFeat): ResolvedClassFeatRow | undefined {
  if (!feat.sourceId || !feat.t.includes('archetype') || isDniCompendiumFeat(feat)) return;
  if (feat.l === 4) {
    const row = basicClassFeatRoots[feat.sourceId];
    return row && row.name === feat.n ? { ...row, minLevel: 4 } : undefined;
  }
  if (feat.l === 6) {
    const adv = advancedClassFeatRoots[feat.sourceId];
    const basic = adv && adv.name === feat.n ? basicClassFeatRoots[adv.basicId] : undefined;
    return basic ? { ...basic, name: adv.name, minLevel: 6, basicId: adv.basicId, basicName: basic.name } : undefined;
  }
  return;
}

export function isBasicClassFeatGrant(feat: CompendiumFeat): boolean {
  return !!rowFor(feat);
}

function ownsDedicationRoot(pc: CharacterSheet, row: ResolvedClassFeatRow): boolean {
  const matches = pc.feats.filter((f) =>
    f.name === row.rootName && f.category === 'Archetype' &&
    Number.isSafeInteger(f.level) && f.level >= 2 && f.level <= pc.level &&
    (f.sourceLink
      ? f.sourceLink.documentId === row.rootId && f.sourceLink.revision === featLinks.revision && (!f.publishedFeatSourceId || f.publishedFeatSourceId === row.rootId)
      : f.publishedFeatSourceId === row.rootId) &&
    !isDniFeat(f.name, row.rootId),
  );
  if (matches.length !== 1) return false;
  if (!row.basicId || !row.basicName) return true;
  return pc.feats.some((f) => f.publishedFeatSourceId === row.basicId || canonicalFeatName(f.name) === canonicalFeatName(row.basicName!));
}

export function childNeedsSubChoice(feat: CompendiumFeat): boolean {
  const rules = feat.sourceId ? lookupArchivedFeatMechanics(feat.sourceId)?.system.rules : undefined;
  if (Array.isArray(rules) && rules.some((rule) => rule && typeof rule === 'object' && rule.key === 'ChoiceSet')) return true;
  return /\b(?:choose|select|pick) (?:one|a|an|two|three|four|five|up to) (?:skill|spell|cantrip|feat|language|ancestry|weapon group|archetype|heritage|familiar ability|alchemical item|formula|lesson|deity|domain)\b/i.test(feat.d);
}

export function basicClassFeatOptions(pc: CharacterSheet, feat: CompendiumFeat): string[] {
  const row = rowFor(feat);
  if (!row || pc.source !== 'builder' || pc.level < row.minLevel || !ownsDedicationRoot(pc, row)) return [];
  if (row.minLevel === 4 && pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId || canonicalFeatName(f.name) === canonicalFeatName(feat.n))) return [];

  const maxChildLevel = row.minLevel === 6 ? Math.floor(pc.level / 2) : 2;
  const pool = listCompendiumFeats();
  const nameCounts = new Map<string, number>();
  for (const f of pool) {
    const k = normalizeRulesName(f.n);
    nameCounts.set(k, (nameCounts.get(k) ?? 0) + 1);
  }
  const owned = new Set(pc.feats.map((f) => canonicalFeatName(f.name)));
  const ctx = { ...contextFromCharacter(pc), className: row.classTrait };
  // A dedication grants membership, not the chosen subclass's free feat,
  // focus pool, curriculum or other class features.
  const def = findDedication(row.rootName);
  const root = pc.feats.find(f => f.publishedFeatSourceId === row.rootId);
  const label = def?.option?.label;
  const option = label && root?.extra?.split(' · ').find(v => v.startsWith(label + ': '))?.slice(label.length + 2);
  if (option && def?.option?.choices.some(c => c.name === option)) {
    ctx.owned.add(normalizeRulesName(option));
    if (row.classTrait === 'druid' && ['Cultivation Order', 'Spore Order'].includes(option)) ctx.owned.add('leaf order');
  }
  const kineticElements = row.classTrait === 'kineticist' ? knownKineticElements([pc.subclass ?? '', ...pc.specials]) : [];

  return pool
    .filter((f) => {
      if (!f.sourceId || f.c !== 'class' || f.l < 1 || f.l > maxChildLevel || !f.t.includes(row.classTrait)) return false;
      if (f.ra && f.ra !== 'common' || isDniCompendiumFeat(f)) return false;
      if (nameCounts.get(normalizeRulesName(f.n)) !== 1 || owned.has(canonicalFeatName(f.n))) return false;
      if (childNeedsSubChoice(f)) return false;
      if (f.t.includes('impulse')) {
        const elems = Object.keys(blastElements).filter((e) => f.t.includes(e));
        if (!kineticElements.length || elems.some((e) => !kineticElements.includes(e as typeof kineticElements[number]))) return false;
      }
      return checkFeatEligibility(f, ctx, { slotLevel: maxChildLevel }).status === 'ok';
    })
    .map((f) => f.n)
    .sort((a, b) => a.localeCompare(b));
}

export function acquireBasicClassFeat(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  const row = rowFor(feat);
  if (!row || record.publishedFeatSourceId !== feat.sourceId || record.name !== feat.n || record.category !== 'Archetype' || !record.slot || !record.extra) return;
  const before: CharacterSheet = { ...pc, feats: pc.feats.filter((f) => f.id !== record.id) };
  if (!basicClassFeatOptions(before, feat).includes(record.extra)) return;

  const child = classifyImportedFeat(record.extra, 'Class', record.level);
  if (!child.publishedFeatSourceId || isDniFeat(child.name, child.publishedFeatSourceId)) return;
  const granted: ImportedFeat = {
    ...child,
    id: record.id + ':grant:' + child.publishedFeatSourceId,
    slot: 'Granted by ' + feat.n,
  };
  let next: CharacterSheet = { ...pc, feats: [...pc.feats, granted] };
  next = reconcileClassFeatSkillGrants(projectClassSkillFloors(next, pc.level));
  if (next.source === 'builder') {
    next = { ...next, lores: projectClassFeatLores(next.lores, next.feats, next.level, next.attributes.int, next.className) };
  }
  return next;
}
