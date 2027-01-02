/** Decides the status players see beside every option. Three words, strict at the top:
 *  complete — every printed rule was checked: its compiled entry has no unresolved clause, a real cast in the engine
 *             had nothing left over, its text is covered clause by clause, or a review of the whole entry is on record;
 *  partial  — the app's live code acts on it, but no such check covers all of it;
 *  none     — nothing in play reads it, so choosing it only records the choice. */
import {readFileSync} from 'node:fs';
import {listCompendiumFeats, listCompendiumSpells, listFamiliarAbilities, listStaves, listTactics, lookupCompendiumFeat, normalizeRulesName} from '../../src/lib/pf2eRulesCompendium';
import {resolveSpellEntry} from '../../src/lib/compendium/spellRules';
import {defaultOwnedRuleDisposition} from '../../src/lib/rules/imports/ownedRuleAdmission';
import {probeCasterSpells} from '../../src/lib/rules/integration/spellGreenlight';
import {arena, probe} from '../../src/lib/rules/integration/spellGreenlightFixtures';
import {strikeWeaponNativeIssues} from '../../src/lib/rules/integration/strikeWeaponCapability';
import {mundaneWeaponProfile} from '../../src/lib/inventoryWeapon';
import {ARMOR_CATALOG, BUILDER_ANCESTRIES, BUILDER_BACKGROUNDS, BUILDER_CLASSES, SHIELD_CATALOG, WEAPON_CATALOG, type WeaponCatalogItem} from '../../src/lib/pf2eBuilderData';
import {acquiredPublishedBaseWeapon} from '../../src/data/characterBuilder/publishedBaseWeapons';
import {PSYCHIC_MINDS} from '../../src/data/characterBuilder/classes';
import {heritageSourceFacts} from '../../src/lib/characterSourceFacts';
import {sorcererBloodline} from '../../src/lib/rules/spellcasting/sorcererAcquisition';
import {WIZARD_THESES} from '../../src/lib/rules/spellcasting/wizardTheses';
import {animistApparitions} from '../../src/lib/animistApparitions';
import {ANIMAL_COMPANION_PRESETS, EIDOLON_PRESETS, companionOptionLabel} from '../../src/lib/companionPresets';
import {mundaneArmorRecord, searchEquipment, type EquipmentRecord} from '../../src/lib/equipmentCompendium';
import {isDniCompendiumEquipment, isDniCompendiumFeat, isDniCompendiumSpell} from '../../src/lib/compendium/contentDni';
import {foldSupport, type SupportData, type SupportKind, type SupportStatus} from '../../src/lib/optionSupport';
import type {Combatant, SpellcasterProfile} from '../../src/types/pf2e';
import {mechanicalSentences, textCoverage} from '../owned-text-coverage.mjs';
import {noCombatMechanics} from '../campaign-census-equipment.mjs';
import type {LiveCode} from './live-code';
import {ownedCheckDegree, ownedCheckModifiers, type OwnedCheck} from '../../src/lib/rules/imports/ownedCheckRules';
import {ownedRuleDefenses} from '../../src/lib/rules/imports/ownedDefenseRules';
import {ownedRuleSenseRange} from '../../src/lib/rules/imports/ownedSenseRules';
import {ownedCriticalSpecialization} from '../../src/lib/rules/imports/ownedStrikeRules';
import {ownedRuleSpeed} from '../../src/lib/rules/imports/ownedSpeedRules';
import {classifyImportedFeat} from '../../src/lib/pf2eCompendium';

type Compiled = {sourceId: string; status: string};
type Review = {kind: string; name: string; status: string};
type OwnedRecord = {id: string; name?: string; system: {rules?: unknown[]}};
type Edge = {className: string; level: number; id: string; sourceName: string};
const json = <T>(root: string, path: string) => JSON.parse(readFileSync(`${root}/${path}`, 'utf8')) as T;
/** Haunted: the entity's offer to Aid with its skill, and the fear when that check fails, are still the GM's to play.
 * Royalty: what your family's influence does for you is too. Feybound: puzzles, story contests and some class feats
 * roll their own skill check without reading Fey's Fortune. */
const OPEN_BACKGROUNDS = new Set(['Haunted', 'Royalty', 'Feybound']);
const worst = (a: SupportStatus, b: SupportStatus): SupportStatus => (a === 'none' || b === 'none' ? (a === b ? 'none' : 'partial') : a === b ? a : 'partial');

/** Clauses that a table read by one shared rule settles in full. A feat found in live code whose every mechanical
 * clause is one of these has nothing left to play. */
const SETTLED_CLAUSES = [
  // Skill training and the feats it comes with (ancestryAcquisition.ts); the granted feat's own status counts too.
  /^(?:you )?(?:also )?(?:gain the trained proficiency rank|(?:become|are) trained|you(?:'re| are| become) trained) in (?!.*(?:weapon|choice of))[^.]*\.?$/i,
  /^if you(?:'re| are| were| would automatically become) (?:already )?(?:become )?trained in [^.]*, you (?:instead )?become trained in (?:a|another) skill of your choice\.?$/i,
  /^(?:you )?(?:also )?gain the [A-Z][^.]*? (?:skill |general )?feat(?: for [A-Z][^.]* Lore| as a bonus feat)?\.?$/,
  // Weapon familiarity (ancestryWeaponFamiliarity.ts).
  /^you (?:also )?gain access to (?:all )?(?:uncommon )?[^.]*$/i,
  /^you have familiarity with (?!.*of your choice)[^.]*you treat (?:any of )?these [^.]*as (?:simple|martial) weapons\.?$/i,
  // Flat Speed (ancestryMovement.ts) and dying values.
  /^your speed increases by 5 feet\.?$/i,
  /^you die from the dying condition at dying 5, rather than dying 4\.?$/i,
  /^at 5th level, whenever you get a critical hit with one of these weapons, you get its critical specialization effect\.?$/i,
];
/** Ancestry feats whose published rules the standing readers play without any code naming them: a Speed, a sense, a
 * resistance, or a check or save that comes out differently for an owner than for the same hero without the feat. */
const SPEEDS = ['burrow', 'climb', 'fly', 'swim'] as const, SENSES = ['bloodsense', 'echolocation', 'lifesense', 'scent', 'tremorsense'] as const;
const CHECKS: readonly Pick<OwnedCheck, 'kind' | 'statistic'>[] = [
  ...(['fortitude', 'reflex', 'will'] as const).map((statistic) => ({kind: 'save' as const, statistic})),
  ...(['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation', 'medicine', 'nature', 'occultism', 'performance', 'religion', 'society', 'stealth', 'survival', 'thievery'] as const)
    .map((statistic) => ({kind: 'skill' as const, statistic})),
  {kind: 'perception', statistic: 'perception'},
];
function standingRulesPlay(name: string, rules: readonly unknown[] = []): boolean {
  if (!rules.length) return false;
  const entry = lookupCompendiumFeat(name)!, kin = entry.t.map((t) => t.toLowerCase().replaceAll('-', ' '));
  const ancestry = BUILDER_ANCESTRIES.find((a) => kin.includes(a.name.toLowerCase()))?.name;
  const heritage = ancestry ? '' : BUILDER_ANCESTRIES[0].heritages.find((h) => kin.includes(h.name.toLowerCase()))?.name ?? '';
  const bow = {id: 'bow', name: 'Longbow', group: 'bow', weaponCategory: 'martial', isRanged: true, traits: [], damageType: 'piercing'}, fangs = {...bow, name: 'Fangs', group: 'brawling', weaponCategory: 'unarmed', isRanged: false, traits: ['unarmed']};
  const owner = (feats: readonly string[]) => ({...probe('support-ancestry', 'pc', 0, 20), sourceCharacterId: 'support', className: 'Fighter', playerAncestry: ancestry ?? 'Human', playerHeritage: heritage, speedFt: 25,
    conditions: /self:condition:wounded/.test(JSON.stringify(rules)) ? [{name: 'Wounded', value: 1}] : [],
    feats: feats.map((n) => ({...classifyImportedFeat(n, 'Ancestry', entry.l), slot: 'Ancestry'}))}) as unknown as Combatant;
  const has = owner([name]), not = owner([]), text = JSON.stringify(rules);
  const named = (prefix: string) => [...text.matchAll(new RegExp('"' + prefix + ':trait:([a-z-]+)"', 'g'))].map((m) => m[1]);
  const facts = [{}, {effectTraits: [...new Set([...named('item'), ...named('origin:item')])], originTraits: named('origin'), targetTraits: named('target'), magical: true, spell: true, damaging: false}];
  const actions = [undefined, ...[...text.matchAll(/"action:([a-z-]+)"/g)].map((m) => m[1])];
  const play = (o: Combatant) => JSON.stringify([SPEEDS.map((k) => ownedRuleSpeed(o, k)), SENSES.map((k) => ownedRuleSenseRange(o, k)), ownedRuleDefenses(o), [bow, fangs].map((w) => ownedCriticalSpecialization(o, w as never)),
    CHECKS.map((c) => facts.map((f) => actions.map((action) => [ownedCheckModifiers(o, {...c, ...f, action}).map((m) => m.value), ownedCheckDegree(o, {...c, ...f, action}, 'success').degree, ownedCheckDegree(o, {...c, ...f, action}, 'criticalFailure').degree])))]);
  return play(has) !== play(not);
}
/** A sentence with no number and no rules word is story text. */
const RULES_WORD =
  /\d|\b(?:trained|expert|master|legendary|gain|increase|bonus|penalt|check|save|saving|roll|dc|action|reaction|strike|attack|damage|speed|feat|skill|spell|cantrip|focus|hit points?|hp|immun|resist|weak|range|feet|treat|instead|can|must|choose|choice|if|when|whenever|until|level|proficien|access|familiar|condition|sense|vision|unarmed|weapon|armor|shield|item|critical|success|fail)/i;
const grantedFeats = (text: string) => [...text.matchAll(/gain the ([A-Z][A-Za-z' -]+?) (?:skill |general )?feat/g)].map((m) => m[1]);

export function buildOptionSupport(root: string, live: LiveCode): SupportData {
  const compiled = new Map(json<Compiled[]>(root, 'src/data/compendium/compiled-entries.json').map((e) => [e.sourceId, e.status]));
  const owned = new Map(json<{records: OwnedRecord[]}>(root, 'src/data/compendium/owned-rule-inventory.json').records.map((r) => [r.id, r]));
  const reviews = new Map(json<Review[]>(root, 'scripts/player-automation-evidence.json').map((r) => [r.kind + '|' + normalizeRulesName(r.name), r.status]));
  const edges = json<{records: Edge[]}>(root, 'src/data/compendium/class-feature-edges.json').records;
  const rows = new Map<SupportKind, Map<string, SupportStatus>>();
  const put = (kind: SupportKind, name: string, status: SupportStatus) => {
    const list = rows.get(kind) ?? rows.set(kind, new Map()).get(kind)!;
    list.set(normalizeRulesName(name), status);
  };
  const evidence = (sourceId: string | undefined, name: string): SupportStatus => {
    const entry = sourceId ? compiled.get(sourceId) : undefined;
    return entry === 'automated' ? 'complete' : entry === 'partial' || live.has(sourceId, name) ? 'partial' : 'none';
  };

  const feats = new Map<string, SupportStatus>();
  const featStatus = (name: string, seen: readonly string[] = []): SupportStatus => {
    const f = lookupCompendiumFeat(name), key = f ? normalizeRulesName(f.n) : '';
    if (!f || seen.includes(key)) return 'none';
    const known = feats.get(key);
    if (known) return known;
    const decide = (): SupportStatus => {
      if (isDniCompendiumFeat(f)) return 'none';
      const review = reviews.get('feat|' + key), found = evidence(f.sourceId, f.n);
      if (review === 'engine' || found === 'complete') return 'complete';
      if (review === 'unimplemented') return 'none';
      const record = f.sourceId ? owned.get(f.sourceId) : undefined, admitted = f.sourceId ? defaultOwnedRuleDisposition(f.sourceId) : undefined;
      const runs = admitted?.length === 0;
      if (review === 'partial' || review === 'manual') return runs || found === 'partial' ? 'partial' : 'none';
      if (runs && record && textCoverage({pack: 'feats', system: {rules: record.system.rules, description: {value: f.d}}}).status === 'covered') return 'complete';
      if (found === 'partial') {
        const clauses = (mechanicalSentences(f.d) as string[]).filter((c) => RULES_WORD.test(c));
        if (clauses.length && clauses.every((c) => SETTLED_CLAUSES.some((rule) => rule.test(c))))
          return grantedFeats(f.d).every((g) => featStatus(g, [...seen, key]) === 'complete') ? 'complete' : 'partial';
        return 'partial';
      }
      return runs || (f.c === 'ancestry' && standingRulesPlay(f.n, record?.system.rules)) ? 'partial' : 'none';
    };
    const status = decide();
    feats.set(key, status);
    return status;
  };
  for (const f of listCompendiumFeats(undefined, {includeDni: true})) put('feat', f.n, featStatus(f.n));

  for (const s of listCompendiumSpells(undefined, {includeDni: true})) {
    const focus = !!s.fo, level = Math.max(1, s.r * 2 - 1), tradition = (s.tr[0] ?? 'arcane') as SpellcasterProfile['tradition'];
    const found = evidence(s.sourceId, s.n);
    let status = found;
    if (isDniCompendiumSpell(s)) status = 'none';
    else if (found !== 'complete') {
      const spell = resolveSpellEntry(s.n, s.r, tradition as never, level, focus);
      const caster = {
        ...probe('support-caster', 'pc', 0, level),
        className: 'Wizard',
        spellcasters: [{name: 'Support', castingType: 'spontaneous', tradition, ability: 'int', proficiencyRank: 2, attackBonus: level + 6, spellDC: level + 16, slotsMax: s.r ? {[s.r]: 1} : {}, slotsUsed: {}, spells: focus ? [] : [spell]}],
        focusSpells: focus ? [spell] : [],
        focusPointsMax: 1,
        focusPointsCurrent: 1,
      } as unknown as Combatant;
      const casts = probeCasterSpells(caster);
      if (casts.length && casts.every((c) => !c.issues.length)) status = 'complete';
      else if (!spell.manualOnly) status = 'partial';
    }
    put('spell', s.n, status);
  }

  const striker = {...probe('support-striker', 'pc', 0, 1), className: 'Fighter'} as Combatant;
  const mods = {str: 3, dex: 3, con: 0, int: 0, wis: 0, cha: 0};
  const strikeStatus = (w: WeaponCatalogItem): SupportStatus => {
    const weapon = mundaneWeaponProfile(w, 'support-weapon', 'Fighter', 1, mods, 2, false);
    return strikeWeaponNativeIssues({...striker, weapons: [weapon]}, weapon, arena()).length ? 'partial' : 'complete';
  };
  const strikes = new Map(WEAPON_CATALOG.map((w) => [normalizeRulesName(w.name), strikeStatus(w)]));
  const armorTraits = new Set(['flexible', 'noisy', 'comfort', 'aquadynamic', 'hindering', 'bulwark', 'adjusted']);
  const shields = new Set(SHIELD_CATALOG.map((s) => normalizeRulesName(s.name)));
  const itemStatus = (e: EquipmentRecord): SupportStatus => {
    if (isDniCompendiumEquipment(e)) return 'none';
    const found = evidence(e.id, e.n), key = normalizeRulesName(e.n);
    if (found === 'complete' || e.type === 'treasure') return 'complete';
    if (e.type === 'weapon' && e.l === 0 && strikes.has(key)) return strikes.get(key)!;
    // Plain ammunition has no rules past its count, which ammunitionStock.ts keeps for any stack with a base type.
    if (e.type === 'ammo' && e.l === 0 && e.baseItem) return 'complete';
    // Any other weapon the inventory turns into a Strike when a character buys it.
    const bought = e.type === 'weapon' ? acquiredPublishedBaseWeapon(e) : undefined;
    // A magic staff is also its spells and charges, which no Strike probe covers.
    if (bought) return e.t.includes('staff') && e.l > 0 ? 'partial' : strikeStatus(bought);
    if (mundaneArmorRecord(e)) return e.t.every((t) => armorTraits.has(t)) ? 'complete' : 'partial';
    if (e.type === 'shield' && e.l === 0 && shields.has(key)) return e.t.length ? 'partial' : 'complete';
    if (noCombatMechanics({type: e.type, system: {rules: [], traits: {value: e.t}, description: {value: e.d}}})) return 'complete';
    return found;
  };
  // One name can be printed twice; the offered record decides, so later rows never hide an earlier one.
  const items = searchEquipment({includeDni: true});
  for (const e of [...items].reverse()) put('item', e.n, itemStatus(e));
  for (const w of WEAPON_CATALOG) put('item', w.name, strikes.get(normalizeRulesName(w.name))!);
  for (const e of [...ARMOR_CATALOG, ...SHIELD_CATALOG]) if (!rows.get('item')!.has(normalizeRulesName(e.name))) put('item', e.name, 'complete');
  for (const s of listStaves({includeDni: true})) if (!rows.get('item')!.has(normalizeRulesName(s.n))) put('item', s.n, 'partial');

  for (const a of BUILDER_ANCESTRIES) {
    put('ancestry', a.name, a.manualReview?.length ? 'partial' : 'complete');
    for (const h of a.heritages) {
      const facts = heritageSourceFacts(a.name, h.name, h.sourceId);
      const played =
        !h.manualReview || (h.sourceId && defaultOwnedRuleDisposition(h.sourceId)?.length === 0) || live.has(h.sourceId, h.name) || live.heritageWord(h.name.split(' ')[0]) ||
        (facts && (facts.senses.length || facts.resistances.length || facts.countsAs.length || facts.extraLanguageCount));
      put('heritage', h.name, played ? 'partial' : 'none');
    }
  }
  // Boosts, the trained skill and the Lore all reach the sheet, so the background is as finished as its feats.
  for (const b of BUILDER_BACKGROUNDS) for (const name of new Set([b.name, b.published ?? b.name])) put('background', name, [b.bonusFeat, ...Object.values(b.featBySkill ?? {}), ...(b.featChoice ?? []), b.generalFeat ?? ''].filter(Boolean).map((n) => featStatus(n)).reduce(worst, OPEN_BACKGROUNDS.has(b.name) ? 'partial' : 'complete'));

  const subclassWords = (name: string) => [name, name.replace(/\s*\([^)]*\)/g, ''), name.replace(/\s*\([^)]*\)/g, '').replace(/ (?:Racket|Edge|Order|Muse|Cause|Instinct|Mystery|Eidolon|Implement|Gate)$/, '')];
  for (const c of BUILDER_CLASSES) {
    const early = edges.filter((e) => e.className === c.name && e.level <= 1);
    let played = early.some((e) => live.has(e.id, e.sourceName) || defaultOwnedRuleDisposition(e.id)?.length === 0);
    for (const s of c.subclasses.filter(Boolean)) {
      const works = subclassWords(s).some((w) => live.has(undefined, w) || live.keyed(w)) || s in PSYCHIC_MINDS || !!sorcererBloodline(c.name, s) || /^Dual Gate/.test(s);
      if (works) played = true;
      // The Fighter has no printed subclass: its entry is a fighting-style label with no rules to play.
      put('subclass', s, c.name === 'Fighter' ? 'complete' : lookupCompendiumFeat(s)?.n === s ? featStatus(s) : works ? 'partial' : 'none');
    }
    put('class', c.name, played ? 'partial' : 'none');
  }

  // Choices inside a class: an implement, a way, an ikon, a subconscious mind, a thesis, an apparition.
  for (const r of owned.values())
    if (r.id.startsWith('class-features:') && r.name) put('feature', r.name, live.has(r.id, r.name) || defaultOwnedRuleDisposition(r.id)?.length === 0 ? 'partial' : 'none');
  for (const thesis of WIZARD_THESES) put('feature', thesis, live.has(undefined, thesis) ? 'partial' : 'none');
  for (const a of animistApparitions) put('feature', a.name, 'partial');

  for (const a of listFamiliarAbilities()) put('familiar', a.n, live.has(undefined, a.n) || /^Elemental Familiar \(/.test(a.n) ? 'partial' : 'none');
  for (const t of listTactics()) put('tactic', t.n, live.has(undefined, t.n) ? 'partial' : 'none');
  for (const p of [...ANIMAL_COMPANION_PRESETS, ...EIDOLON_PRESETS]) put('companion', companionOptionLabel(p), 'partial');
  return foldSupport(rows);
}
