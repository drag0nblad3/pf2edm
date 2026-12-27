import type { CharacterSheet, ImportedFeat } from '../types/pf2e';
import featLinks from '../data/compendium/feats-source-links.json';
import { isDniCompendiumFeat, isDniFeat } from './compendium/contentDni';
import { listCompendiumFeats, lookupArchivedFeatMechanics, normalizeRulesName, type CompendiumFeat } from './pf2eRulesCompendium';
import { classifyImportedFeat } from './pf2eCompendium';
import { checkFeatEligibility, contextFromCharacter, canonicalFeatName } from './rulesFilter';
import { knownKineticElements, blastElements } from './playerRules';
import { projectClassSkillFloors } from './classSkillFloors';
import { reconcileClassFeatSkillGrants } from './classFeatSkillGrants';
import { projectClassFeatLores } from './rules/exploration/skillTrainingFeats';

type BasicClassFeatRow = {
  readonly name: string;
  readonly rootId: string;
  readonly rootName: string;
  readonly classTrait: string;
};

/** Level-4 multiclass archetype feats that grant one 1st- or 2nd-level feat
 * from the corresponding class. */
const basicClassFeatRoots: Readonly<Record<string, BasicClassFeatRow>> = {
  'feats:h5ZT9i79BFVJ0VfE': { name: 'Basic Concoction', rootId: 'feats:CJMkxlxHiHZQYDCz', rootName: 'Alchemist Dedication', classTrait: 'alchemist' },
  'feats:7sJ7DzulbMjGWABJ': { name: 'Spiritual Awakening', rootId: 'feats:5hFFM5TmhKYSQwtG', rootName: 'Animist Dedication', classTrait: 'animist' },
  'feats:Sr6CcCXceV8ALAmB': { name: 'Basic Fury', rootId: 'feats:WVU0c8rgcpGSRqSi', rootName: 'Barbarian Dedication', classTrait: 'barbarian' },
  'feats:JM0umAUx30mAkuTz': { name: "Basic Muse's Whispers", rootId: 'feats:dIH771mt4PcVTyAs', rootName: 'Bard Dedication', classTrait: 'bard' },
  'feats:uKBT0D9gxdwMcwNl': { name: 'Basic Devotion', rootId: 'feats:0YjetnLVIUz9zQt5', rootName: 'Champion Dedication', classTrait: 'champion' },
  'feats:7Pb1WL8abrPBTPrH': { name: 'Basic Dogma', rootId: 'feats:smCDaPlpRDA47xjK', rootName: 'Cleric Dedication', classTrait: 'cleric' },
  'feats:pYG2LqJ644pzwtIG': { name: 'Basic Field Training', rootId: 'feats:e9iVLfL7KIfUG3NV', rootName: 'Commander Dedication', classTrait: 'commander' },
  'feats:kUa8PBjKmBk04zmc': { name: 'Basic Wilding', rootId: 'feats:vhw3n86TEs6laopA', rootName: 'Druid Dedication', classTrait: 'druid' },
  'feats:MzlfDSCx4fLJEVS2': { name: 'Basic Glory', rootId: 'feats:qvWmW5JWpVBDyGqe', rootName: 'Exemplar Dedication', classTrait: 'exemplar' },
  'feats:baD02AcIpU7xUBlD': { name: 'Basic Maneuver', rootId: 'feats:mvNa9KfQooHYEXoA', rootName: 'Fighter Dedication', classTrait: 'fighter' },
  'feats:FQEV0unwDlvPkyGo': { name: 'Basic Defender', rootId: 'feats:zNInvTqZrDdNJAS7', rootName: 'Guardian Dedication', classTrait: 'guardian' },
  'feats:1VrV24hhPSEvuKgT': { name: 'Basic Shooting', rootId: 'feats:USt0jwK8XI5loG4E', rootName: 'Gunslinger Dedication', classTrait: 'gunslinger' },
  'feats:asPQEfYCcsbYxx6K': { name: 'Basic Breakthrough', rootId: 'feats:JIpjpZ8VneQomkZw', rootName: 'Inventor Dedication', classTrait: 'inventor' },
  'feats:X0NFLIn1bqj6bnd0': { name: 'Basic Deduction', rootId: 'feats:CZXhJS55rG5H6PpB', rootName: 'Investigator Dedication', classTrait: 'investigator' },
  'feats:6tDIVv2gafdO6GV4': { name: 'Through the Gate', rootId: 'feats:CbfszeYw3cf99kdv', rootName: 'Kineticist Dedication', classTrait: 'kineticist' },
  'feats:TltRTR1e5KGly64k': { name: 'Basic Martial Magic', rootId: 'feats:TxKWgxor49xntDlU', rootName: 'Magus Dedication', classTrait: 'magus' },
  'feats:BridkNEysTuSOOLM': { name: 'Basic Kata', rootId: 'feats:renUpSO6MJXPSXow', rootName: 'Monk Dedication', classTrait: 'monk' },
  'feats:xX9qEsxYh01N3rdX': { name: 'Basic Death Dealing', rootId: 'feats:Tt6WVxyR4YjmvZLO', rootName: 'Necromancer Dedication', classTrait: 'necromancer' },
  'feats:NdgMxlz5I1ddT0Zi': { name: 'Basic Mysteries', rootId: 'feats:OUNj8nXTHwGcEdlh', rootName: 'Oracle Dedication', classTrait: 'oracle' },
  'feats:sHS5LQfBHdCsv6vZ': { name: 'Basic Thoughtform', rootId: 'feats:OW3W2vMARiojda7e', rootName: 'Psychic Dedication', classTrait: 'psychic' },
  'feats:mV911W6MTGMvHPbE': { name: "Basic Hunter's Trick", rootId: 'feats:R00qiDE5pBctgtyU', rootName: 'Ranger Dedication', classTrait: 'ranger' },
  'feats:xMTC8UOerwGyCtaN': { name: 'Basic Trickery', rootId: 'feats:bCWieNDC1CD35tin', rootName: 'Rogue Dedication', classTrait: 'rogue' },
  'feats:jIDyfWxYArbqWH9O': { name: 'Basic Rune Magic', rootId: 'feats:q80NDr8pDhyCyyAl', rootName: 'Runesmith Dedication', classTrait: 'runesmith' },
  'feats:nT9Z4OPDTOg2AGYc': { name: 'Basic Blood Potency', rootId: 'feats:5UQagWB13Z8xR5Z6', rootName: 'Sorcerer Dedication', classTrait: 'sorcerer' },
  'feats:TC6zELq2BOqVfgMh': { name: 'Basic Synergy', rootId: 'feats:SwzPqEsLzZpNufvm', rootName: 'Summoner Dedication', classTrait: 'summoner' },
  'feats:sE7x3QAel4VGdkgn': { name: 'Basic Flair', rootId: 'feats:eAlrvPVb8qt8Lruw', rootName: 'Swashbuckler Dedication', classTrait: 'swashbuckler' },
  'feats:YehcIyxY5KnhPlx5': { name: 'Basic Thaumaturgy', rootId: 'feats:gQAQRHxpFKEkNQFs', rootName: 'Thaumaturge Dedication', classTrait: 'thaumaturge' },
  'feats:geESDWQVvwScyPph': { name: 'Basic Witchcraft', rootId: 'feats:y0vdu6DGhKKElmE6', rootName: 'Witch Dedication', classTrait: 'witch' },
  'feats:DBsqWivnSaEo8jz5': { name: 'Basic Arcana', rootId: 'feats:oQ6EZRFXbHWCx08C', rootName: 'Wizard Dedication', classTrait: 'wizard' },
};

const advancedClassFeatRoots: Readonly<Record<string, { readonly name: string; readonly basicId: string }>> = {
  'feats:HtH8MONAzx4eYuJY': { name: 'Advanced Concoction', basicId: 'feats:h5ZT9i79BFVJ0VfE' },
  'feats:1OK4gFxX0eyzuHvC': { name: "Animist's Power", basicId: 'feats:7sJ7DzulbMjGWABJ' },
  'feats:lt9bQDI7ZXPA7wPw': { name: 'Advanced Fury', basicId: 'feats:Sr6CcCXceV8ALAmB' },
  'feats:eTqWgfojpvuigdvx': { name: "Advanced Muse's Whispers", basicId: 'feats:JM0umAUx30mAkuTz' },
  'feats:7JjNWSuutkjrMrd0': { name: 'Advanced Devotion', basicId: 'feats:uKBT0D9gxdwMcwNl' },
  'feats:tkMEdh0gM07teWkx': { name: 'Advanced Dogma', basicId: 'feats:7Pb1WL8abrPBTPrH' },
  'feats:mFk9QMPrubJ1xfIU': { name: 'Advanced Field Training', basicId: 'feats:pYG2LqJ644pzwtIG' },
  'feats:l9K62T7qMCvJXUoY': { name: 'Advanced Wilding', basicId: 'feats:kUa8PBjKmBk04zmc' },
  'feats:cNYfClpqqGDC4j7A': { name: 'Advanced Glory', basicId: 'feats:MzlfDSCx4fLJEVS2' },
  'feats:euWpgjPNcDjeXAWQ': { name: 'Advanced Maneuver', basicId: 'feats:baD02AcIpU7xUBlD' },
  'feats:sabbfPz4YuVzRX1j': { name: 'Advanced Defender', basicId: 'feats:FQEV0unwDlvPkyGo' },
  'feats:XkemuXgSQtxFAhZ8': { name: 'Advanced Shooting', basicId: 'feats:1VrV24hhPSEvuKgT' },
  'feats:CmA8t7MRMOzLTeUj': { name: 'Advanced Breakthrough', basicId: 'feats:asPQEfYCcsbYxx6K' },
  'feats:L1rCuwsCKWd9zlS3': { name: 'Advanced Deduction', basicId: 'feats:X0NFLIn1bqj6bnd0' },
  'feats:ztRfsRDE7hdGbgG0': { name: 'Advanced Element Control', basicId: 'feats:6tDIVv2gafdO6GV4' },
  'feats:fSNgVtt8y5uTCYvf': { name: 'Advanced Martial Magic', basicId: 'feats:TltRTR1e5KGly64k' },
  'feats:TYP0Ee4o3p9LDodd': { name: 'Advanced Kata', basicId: 'feats:BridkNEysTuSOOLM' },
  'feats:IDXCr8LjtIKs2ETJ': { name: 'Advanced Death Dealing', basicId: 'feats:xX9qEsxYh01N3rdX' },
  'feats:PxTRE0mFEO3tyt8h': { name: 'Advanced Mysteries', basicId: 'feats:NdgMxlz5I1ddT0Zi' },
  'feats:BxO5l9tH9y1xNzzi': { name: 'Advanced Thoughtform', basicId: 'feats:sHS5LQfBHdCsv6vZ' },
  'feats:f754txt1ZyhVWXHk': { name: "Advanced Hunter's Trick", basicId: 'feats:mV911W6MTGMvHPbE' },
  'feats:rXY2fhyteYhaQnMl': { name: 'Advanced Trickery', basicId: 'feats:xMTC8UOerwGyCtaN' },
  'feats:VHay3f9GQoIeAo3r': { name: 'Advanced Rune Magic', basicId: 'feats:jIDyfWxYArbqWH9O' },
  'feats:S25iRw2X9hmGRMyO': { name: 'Advanced Blood Potency', basicId: 'feats:nT9Z4OPDTOg2AGYc' },
  'feats:lqs4MIlO1N1YglOi': { name: 'Advanced Synergy', basicId: 'feats:TC6zELq2BOqVfgMh' },
  'feats:SHhiLn0OSILEXNOj': { name: 'Advanced Flair', basicId: 'feats:sE7x3QAel4VGdkgn' },
  'feats:FIVuc2TRaLXiCGkn': { name: 'Advanced Thaumaturgy', basicId: 'feats:YehcIyxY5KnhPlx5' },
  'feats:pIG5hWjZtzZJ3VOZ': { name: 'Advanced Witchcraft', basicId: 'feats:geESDWQVvwScyPph' },
  'feats:Tg3Iyq55xW9PTSW9': { name: 'Advanced Arcana', basicId: 'feats:DBsqWivnSaEo8jz5' },
};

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
