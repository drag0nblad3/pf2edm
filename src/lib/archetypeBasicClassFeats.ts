import type { CharacterSheet, ImportedFeat } from '../types/pf2e';
import featLinks from '../data/compendium/feats-source-links.json';
import { isDniCompendiumFeat, isDniFeat } from './compendium/contentDni';
import { listCompendiumFeats, lookupCompendiumFeat, lookupArchivedFeatMechanics, normalizeRulesName, type CompendiumFeat } from './pf2eRulesCompendium';
import { classifyImportedFeat } from './pf2eCompendium';
import { checkFeatEligibility, contextFromCharacter, canonicalFeatName } from './rulesFilter';
import { knownKineticElements, blastElements } from './playerRules';
import { projectClassSkillFloors } from './classSkillFloors';
import { reconcileClassFeatSkillGrants } from './classFeatSkillGrants';
import { findDedication } from '../data/archetypes/dedications';
import { ANIMAL_COMPANION_PRESETS, createAnimalCompanion, createFamiliar, projectClassFamiliarProfile, rescaleCompanionToLevel } from './pf2eCompanions';
import { applyGrantedClassFeatFocus } from './rules/spellcasting/archetypeChosenFocus';
import { projectClassFeatLores } from './rules/exploration/skillTrainingFeats';

import { DRUID_ORDERS } from './druidOrderSources';
import { basicClassFeatRoots, advancedClassFeatRoots, multiclassDruidExplorations, grantedMulticlassFeatRecords, DRUID_EXPLORER_SOURCE, DRUID_ORDER_MAGIC_SOURCE, type BasicClassFeatRow } from './archetypeClassFeatSources';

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
  const explorations = row.classTrait==='druid'?multiclassDruidExplorations(pc):[];
  for(const {name} of explorations){
    ctx.owned.add(normalizeRulesName(name));
    if(['Cultivation Order','Spore Order'].includes(name))ctx.owned.add('leaf order');
  }
  const kineticElements = row.classTrait === 'kineticist' ? knownKineticElements([pc.subclass ?? '', ...pc.specials]) : [];

  const animalId = 'feats:f2Pl5dWEL9ZvEyI1';
  const animals = (pc.companions ?? []).filter(c => c.kind === 'animal_companion' && !c.purchasedMount);
  const familiar = (pc.companions ?? []).some(c => c.kind === 'familiar');
  const animalChoices = () => animals.length ? [] : ANIMAL_COMPANION_PRESETS.filter(p => (p.minLevel ?? 1) <= pc.level && !/access/i.test(p.note ?? '')).map(p=>p.subtype);
  const leshyChoices = (orderName:string|undefined) => familiar ? [] : (option==='Spore Order'||orderName==='Spore Order')?['Fungus']:['Plant','Fungus'];
  const choiceOptions = (f: CompendiumFeat): string[] | undefined => {
    if (!['wizard', 'druid'].includes(row.classTrait)) return;
    switch (f.sourceId) {
      case animalId: return animalChoices().map(p => f.n + ' | ' + p);
      case 'feats:7y1BCJLrdk9mKXlc': return leshyChoices(option).map(v => f.n + ' | ' + v);
      case 'feats:bcxIg7wi8ZAhvhOD': return row.classTrait === 'wizard' && familiar ? [] : [f.n];
      case 'feats:yozSCfdLFHVBbTxj': return animals.length === 1 && animals[0].companionGrantSourceId === animalId ? [f.n] : [];
      case 'feats:N7dTFxpjXGn4ddq8': return familiar ? [f.n] : [];
      case DRUID_EXPLORER_SOURCE:
        if(!option||!def?.option?.choices.some(c=>c.name===option))return [];
        return Object.entries(DRUID_ORDERS).flatMap(([name,order])=>{
          if(name===option||explorations.some(x=>x.name===name)||owned.has(canonicalFeatName(order.feat)))return [];
          const source=lookupCompendiumFeat(order.feat);
          if(source?.sourceId!==order.featSource||isDniCompendiumFeat(source))return [];
          const choices=order.feat==='Animal Companion'?animalChoices():order.feat==='Leshy Familiar'?leshyChoices(name):[''];
          return choices.map(v=>f.n+' | '+name+(v?': '+v:''));
        });
      case DRUID_ORDER_MAGIC_SOURCE:{
        const taken=grantedMulticlassFeatRecords(pc,DRUID_ORDER_MAGIC_SOURCE,'Order Magic','druid',4);
        return explorations.filter(x=>!taken.some(t=>t.extra===x.name)&&!pc.focusSpells.some(s=>s.name===x.order.spells[0])).map(x=>f.n+' | '+x.name);
      }
      default: return undefined;
    }
  };
  return pool
    .filter((f) => {
      if (!f.sourceId || f.c !== 'class' || f.l < 1 || f.l > maxChildLevel || !f.t.includes(row.classTrait)) return false;
      if (f.ra && f.ra !== 'common' || isDniCompendiumFeat(f)) return false;
      if (nameCounts.get(normalizeRulesName(f.n)) !== 1 || (owned.has(canonicalFeatName(f.n)) && ![DRUID_EXPLORER_SOURCE,DRUID_ORDER_MAGIC_SOURCE].includes(f.sourceId))) return false;
      if (childNeedsSubChoice(f) && choiceOptions(f) === undefined) return false;
      if (f.t.includes('impulse')) {
        const elems = Object.keys(blastElements).filter((e) => f.t.includes(e));
        if (!kineticElements.length || elems.some((e) => !kineticElements.includes(e as typeof kineticElements[number]))) return false;
      }
      return checkFeatEligibility(f, ctx, { slotLevel: maxChildLevel }).status === 'ok';
    })
    .flatMap((f) => choiceOptions(f) ?? [f.n])
    .sort((a, b) => a.localeCompare(b));
}

export function acquireBasicClassFeat(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  const row = rowFor(feat);
  if (!row || record.publishedFeatSourceId !== feat.sourceId || record.name !== feat.n || record.category !== 'Archetype' || !record.slot || !record.extra) return;
  const before: CharacterSheet = { ...pc, level:record.level, feats: pc.feats.filter((f) => f.id !== record.id && f.level <= record.level) };
  if (!basicClassFeatOptions(before, feat).includes(record.extra)) return;

  const [name, choice] = record.extra.split(' | ');
  const child = classifyImportedFeat(name, 'Class', record.level, choice);
  if (!child.publishedFeatSourceId || isDniFeat(child.name, child.publishedFeatSourceId)) return;
  const granted: ImportedFeat = {
    ...child,
    id: record.id + ':grant:' + child.publishedFeatSourceId,
    slot: 'Granted by ' + feat.n,
  };
  let next: CharacterSheet = { ...pc, feats: [...pc.feats, granted] };
  let effectChild=granted;
  if(child.publishedFeatSourceId===DRUID_EXPLORER_SOURCE){
    const [orderName,subchoice]=choice?.split(': ')??[];
    const order=DRUID_ORDERS[orderName as keyof typeof DRUID_ORDERS];
    if(!order)return;
    const orderFeat=classifyImportedFeat(order.feat,'Class',record.level,subchoice);
    if(orderFeat.publishedFeatSourceId!==order.featSource)return;
    effectChild={...orderFeat,id:granted.id+':grant:'+order.featSource,slot:'Granted by Order Explorer'};
    next={...next,feats:[...next.feats,effectChild]};
  }
  const source = effectChild.publishedFeatSourceId;
  const effectChoice=effectChild.extra;
  if (source === 'feats:f2Pl5dWEL9ZvEyI1' && effectChoice) {
    next = {...next, companions:[...(next.companions ?? []), {...createAnimalCompanion(effectChoice, pc.level), id: effectChild.id + ':animal', companionGrantSourceId: source}]};
  } else if (source === 'feats:yozSCfdLFHVBbTxj') {
    next = {...next, companions:next.companions?.map(c => c.companionGrantSourceId === 'feats:f2Pl5dWEL9ZvEyI1' ? rescaleCompanionToLevel(c, pc.level, pc.maxHp, pc.ac, true) : c)};
  } else if (source === 'feats:7y1BCJLrdk9mKXlc' || source === 'feats:bcxIg7wi8ZAhvhOD' && row.classTrait === 'wizard') {
    const familiar = {...createFamiliar(pc.level, pc.ac), id: effectChild.id + ':familiar', familiarGrantSourceId: source};
    next = {...next, companions:[...(next.companions ?? []), projectClassFamiliarProfile(familiar, next.className, next.level, next.feats)]};
  }
  const withFocus = applyGrantedClassFeatFocus(next, effectChild);
  if (!withFocus) return;
  next = withFocus;
  next = reconcileClassFeatSkillGrants(projectClassSkillFloors(next, pc.level));
  if (next.source === 'builder') {
    next = { ...next, lores: projectClassFeatLores(next.lores, next.feats, next.level, next.attributes.int, next.className) };
  }
  return next;
}

/** Creation uses the same acquisition operation, in historical slot order,
 * rather than allowing level-8 access to a level-4 pick. */
export function createdCasterClassFeatChoices(pc: CharacterSheet) {
  return pc.feats.flatMap(record => {
    if (!record.slot || record.category !== 'Archetype') return [];
    const feat = lookupCompendiumFeat(record.name);
    if (feat?.sourceId !== record.publishedFeatSourceId) return [];
    const row = feat && rowFor(feat);
    if (!feat || !row || !['wizard', 'druid'].includes(row.classTrait)) return [];
    return [{record, feat}];
  }).sort((a,b) => a.record.level - b.record.level);
}

export function createdCasterClassFeatOptions(pc: CharacterSheet, record: ImportedFeat, feat: CompendiumFeat) {
  const before = {...pc, level:record.level,
    feats:pc.feats.filter(f => f.level <= record.level && f.id !== record.id && !f.id.startsWith(record.id + ':grant:')),
    companions:pc.companions?.filter(c => !c.id.startsWith(record.id + ':grant:') &&
      !pc.feats.some(f => f.level > record.level && c.id.startsWith(f.id + ':grant:')))};
  return basicClassFeatOptions(before,feat);
}

export function withCreatedCasterClassFeats(pc: CharacterSheet, choices: Record<string,{feat?:string}> | undefined): CharacterSheet {
  for (const {record,feat} of createdCasterClassFeatChoices(pc)) {
    const extra = choices?.[record.slot!]?.feat;
    if (!extra || !createdCasterClassFeatOptions(pc,record,feat).includes(extra)) continue;
    const updated={...record,extra};
    const next={...pc,feats:pc.feats.map(f=>f.id===record.id?updated:f)};
    pc=acquireBasicClassFeat(next,feat,updated)??pc;
  }
  return pc;
}
