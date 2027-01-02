import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { AttributeKey, CombatEncounterData, Combatant } from '../src/types/pf2e';
import { BACKGROUND_PICKS } from '../src/lib/builderPickerOptions';
import { pickerMatches, valueCounts } from '../src/lib/pickerFilter';
import contentDni from '../src/data/compendium/content-dni.json';
import { BUILDER_BACKGROUNDS, backgroundIssue, isPlainBackground, resolveBuilderBackground, type BackgroundChoices } from '../src/data/characterBuilder/backgrounds';
import { BACKGROUND_DEITIES, backgroundDeity } from '../src/data/characterBuilder/backgroundDeities';
import { FERAL_CHILD, WARDING_SIGN } from '../src/data/characterBuilder/backgroundAbilities';
import { buildCharacterSheetFromDraft, builderFreeSkillBudget, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { BROAD_LORES, LORE_SUBJECTS } from '../src/data/characterBuilder/loreSubjects';
import { loreApplies, loreIdentity, lorePicks, loreSubject, loreTooBroad } from '../src/lib/rules/exploration/loreSubjects';
import { trainIntelligenceSkill } from '../src/lib/skillAdvancement';
import { validateBuilderIdentityAndBoosts } from '../src/lib/characterBuilderChoices';
import { fortunateDice, canUseFeysFortune } from '../src/lib/campaigns/sessionFortune';
import { buildTacticalActionList } from '../src/components/buildTacticalActionList';
import { DEFAULT_ACTION_LIST_QUERY } from '../src/lib/rulesFilter';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import { initializeCombatants } from '../src/lib/rules/combat/encounterInitialization';
import { dispatchCombatAction, initialCombatantSnapshot } from '../src/lib/rules/integration/basicCombatActions';
import { dyingMaximum } from '../src/lib/rules/integration/dyingState';
import { l4ClassFeatRequest } from '../src/lib/rules/integration/l4ClassFeatActions';
import { resolveNativeSaveResponses, saveResponsePossible } from '../src/lib/rules/integration/nativeSaveResponses';
import { FEYS_FORTUNE } from '../src/lib/rules/integration/skillFeatIds';
import { ownedRuleSenseRange } from '../src/lib/rules/imports/ownedSenseRules';
import { nextRollFortune, rollSkillDie, spendAttackMisfortune, spendCheckMisfortune } from '../src/lib/rules/combat/attackMisfortune';

/** The pinned books' own rows. */
type Source = { id: string; name: string; publication: { title: string }; system: { boosts: Record<string, { value: AttributeKey[] }>; description: { value: string }; items: Record<string, { name: string }>; trainedSkills: { value: string[] }; traits: { rarity: string } } };
const sources = new Map(readFileSync('data/pf2e-source/backgrounds-001.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Source).map((s) => [s.name, s]));
const dni = new Set(contentDni.entries.map((e) => e.id));
const core = [...sources.values()].filter((s) => ['Pathfinder Player Core', 'Pathfinder Player Core 2'].includes(s.publication.title));
const all = new Map(BUILDER_BACKGROUNDS.map((b) => [b.name, b]));

// Every background of the two player books is here, except the nine on the Do Not Implement list.
assert.equal(core.length, 63);
assert.deepEqual(core.filter((s) => !dni.has(s.id) && !all.has(s.name)).map((s) => s.name), []);
assert.equal(core.filter((s) => dni.has(s.id)).length, 9);
assert.equal(all.size, BUILDER_BACKGROUNDS.length);

// Each row says what its source says.
const sourceOf = (b: (typeof BUILDER_BACKGROUNDS)[number]) => sources.get(b.published ?? b.name)!;
for (const b of BUILDER_BACKGROUNDS) {
  if (b.name === 'Pathfinder Hopeful') continue; // takes any boost here
  const s = sourceOf(b);
  assert.ok(s, b.name);
  const boosts = Object.values(s.system.boosts).filter((x) => x.value.length), text = s.system.description.value.replace(/@UUID\[[^\]]*Item\.([^\]]+)\]/g, '$1').replace(/<[^>]+>/g, '');
  assert.equal(boosts.length, b.boosts ?? 2, s.name + ' boosts');
  if (!b.deityChoice) assert.deepEqual([...b.boostOptions].sort(), [...boosts[0].value].sort(), s.name + ' boost options');
  assert.equal(b.rarity ?? 'common', s.system.traits.rarity, s.name);
  for (const k of s.system.trainedSkills.value) assert.ok(b.trainedSkills.includes(k as never), `${s.name} trains ${k}`);
  for (const k of [...b.trainedSkills, ...(b.name === 'Haunted' ? [] : b.skillChoice ?? [])]) assert.ok(text.toLowerCase().includes(k), `${s.name}: ${k}`);
  if (b.loreName && !b.loreChoice) assert.ok(text.includes(b.loreName), `${s.name}: ${b.loreName}`);
  if (Array.isArray(b.loreChoice)) for (const l of b.loreChoice) assert.ok(text.includes(l.replace(/ Lore$/, '')), `${s.name}: ${l}`);
  if (!b.loreName && !b.deityChoice && !/Additional Lore/.test(b.bonusFeat)) assert.ok(!/ Lore\b/.test(text), `${s.name} has a Lore in the book`);
  const feats = [...(b.featBySkill ? Object.values(b.featBySkill) : b.featChoice ? b.featChoice : b.bonusFeat ? [b.bonusFeat] : []), ...(b.generalFeat ? [b.generalFeat] : [])].map((f) => f.replace(/ \(.*/, ''));
  // Royalty adds to a feat you may take later (Leverage Connections, which is not in the game).
  const linked = [...s.system.description.value.split('If you later gain')[0].matchAll(/@UUID\[Compendium\.pf2e\.feats-srd\.Item\.([^\]]+)\]/g)].map((m) => m[1]);
  // Three from one book name their feat without a link. Unsponsored's other feat is DNI.
  if (linked.length) assert.deepEqual([...new Set(feats)].sort(), [...new Set(linked)].filter((f) => b.name !== 'Unsponsored' || f !== 'Group Impression').sort(), s.name + ' feats');
  else for (const f of feats) assert.ok(text.includes(f), `${s.name}: ${f}`);
}

// Every Strength of Thousands background is here, and each one from another book adds a pairing of boosts and skill.
for (const s of sources.values()) if (s.publication.title.includes('Strength of Thousands')) assert.ok(BUILDER_BACKGROUNDS.some((b) => sourceOf(b) === s), s.name);
{
  const seen = new Set<string>(), extra = BUILDER_BACKGROUNDS.findIndex((b) => b.name === 'Eidolon Contact');
  assert.ok(extra > 0);
  BUILDER_BACKGROUNDS.forEach((b, i) => {
    const pairs = b.boostOptions.length > 3 ? [] : [...b.trainedSkills, ...(b.name === 'Haunted' ? [] : b.skillChoice ?? [])].map((k) => [...b.boostOptions].sort().join() + ':' + k);
    if (i >= extra) assert.ok(pairs.some((p) => !seen.has(p)), b.name + ' adds nothing new');
    for (const p of pairs) seen.add(p);
  });
}

// The picker: two boosts narrow to backgrounds that offer both, and a value's count is what choosing it leaves.
{
  const names = (text: string, chosen: Record<string, string[]>) => pickerMatches(BACKGROUND_PICKS, text, chosen).map((o) => o.value);
  const both = names('', { boost: ['STR', 'CHA'], book: ['Player Core books'] });
  assert.ok(both.includes('Gladiator') && !both.includes('Warrior') && !both.includes('Acolyte'));
  const counts = valueCounts(BACKGROUND_PICKS, '', { boost: ['STR', 'CHA'], skill: ['Athletics'] }, 'skill', false);
  for (const [skill, n] of counts) assert.equal(names('', { boost: ['STR', 'CHA'], skill: [skill] }).length, n, skill);
  assert.equal(valueCounts(BACKGROUND_PICKS, '', { boost: ['STR'] }, 'boost', true).get('CHA'), names('', { boost: ['STR', 'CHA'] }).length);
  assert.deepEqual(names('circus', { feat: ['Steady Balance'] }), ['Acrobat']);
  assert.equal(names('', { book: ['Strength of Thousands'] }).length, 6);
}

// Every choice a background leaves is asked for, and the sheet then holds what it gives.
const answers = (name: string): BackgroundChoices => {
  const b = all.get(name)!, deity = b.deityChoice ? BACKGROUND_DEITIES[0] : undefined;
  return { backgroundName: name, backgroundDeityId: deity?.id, backgroundTraining: (deity?.skills ?? b.skillChoice)?.at(-1),
    backgroundLore: typeof b.loreChoice === 'string' ? 'Testing Lore' : b.loreChoice?.at(-1), backgroundFeatOption: Array.isArray(b.featOption) ? b.featOption.at(-1) : b.featChoice?.at(-1) };
};
const build = (name: string, patch: Partial<ReturnType<typeof createRecommendedDraft>> = {}) => {
  const chosen = { ...createRecommendedDraft('Fighter', 1), ...answers(name) }, b = resolveBuilderBackground(chosen);
  const [one, two, three] = [b.boostOptions[0], ...(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).filter((k) => k !== b.boostOptions[0])];
  const draft = { ...chosen, backgroundFixedBoost: one, backgroundFreeBoost: two, ...(b.boosts === 3 ? { backgroundThirdBoost: three } : {}), ...patch };
  return { b, draft, sheet: buildCharacterSheetFromDraft(draft) };
};
for (const row of BUILDER_BACKGROUNDS) {
  const open = row.deityChoice || row.loreChoice || row.skillChoice || Array.isArray(row.featOption) || row.featChoice;
  assert.equal(!!backgroundIssue({ backgroundName: row.name }), !!open, row.name + ' asks');
  const { b, draft, sheet } = build(row.name);
  assert.equal(backgroundIssue(draft), undefined, row.name);
  assert.equal(validateBuilderIdentityAndBoosts(draft), undefined, row.name);
  for (const k of b.trainedSkills) assert.ok(sheet.skills[k].profRank >= 2, `${row.name} ${k}`);
  assert.equal(b.loreName ? sheet.lores.filter((l) => l.name === b.loreName).length : 1, 1, row.name + ' Lore');
  assert.ok(sheet.lores.every((l) => l.name), row.name);
  for (const f of [b.bonusFeat, b.generalFeat].filter(Boolean) as string[]) {
    const [, base, extra] = /^(.*?)(?: \((.*)\))?$/.exec(f)!, got = sheet.feats.find((x) => x.name.startsWith(base) && x.slot === 'Background grant');
    assert.ok(got, `${row.name}: ${f}`);
    if (extra) assert.ok((got.name + got.extra).includes(extra), `${row.name}: ${f} ${got.extra}`);
  }
}
// One boost, two or three.
const spread = (name: string) => Object.values(build(name).sheet.attributes).reduce((a, b) => a + b, 0);
assert.deepEqual([spread('Feral Child'), spread('Amnesiac')].map((n) => n - spread('Miner')), [-1, 1]);
const { draft: amnesiac } = build('Amnesiac');
assert.ok(validateBuilderIdentityAndBoosts({ ...amnesiac, backgroundThirdBoost: undefined }), 'the third boost is asked for');
// A skill the class already trains is traded for another.
const warrior = (name: string) => { const { draft } = build(name, { className: 'Monk' }); return builderFreeSkillBudget(draft, 0); };
assert.ok(warrior('Acrobat') >= warrior('Merchant'));
// Raised by Belief takes its boost, skill and Lore from the deity.
{
  const sarenrae = BACKGROUND_DEITIES.find((d) => d.name === 'Sarenrae')!, r = resolveBuilderBackground({ backgroundName: 'Raised by Belief', backgroundDeityId: sarenrae.id });
  assert.deepEqual([r.loreName, r.trainedSkills, r.bonusFeat, [...r.boostOptions].sort()], ['Sarenrae Lore', ['medicine'], 'Assurance (Medicine)', ['con', 'wis']]);
  assert.equal(backgroundDeity('deities:none'), undefined);
}
// A feat that grants a whole background offers only those with nothing left to choose, and never a rare one.
assert.ok(isPlainBackground(all.get('Miner')!) && !isPlainBackground(all.get('Hermit')!) && !isPlainBackground(all.get('Returned')!));

// ---- What the rare ones do in play
const field = { id: 'field', title: '', subtitle: '', description: '', severity: 'Low', xpReward: 0, gridWidth: 12, gridHeight: 12, terrainTiles: [], pcSpawns: [{ x: 3, y: 3 }], ambientLight: 'bright',
  enemies: [{ id: 'brute', name: 'Brute', level: 1, role: 'Brute', maxHp: 300, ac: 12, perception: 8, speedFt: 25, saves: { fortitude: 8, reflex: 4, will: 4 }, traits: ['humanoid'], abilities: [], recallKnowledgeDC: 15, recallKnowledgeSkills: ['society'], weapons: [], tactics: 'brute', spawnX: 4, spawnY: 3, spawnElevationFt: 0, tokenColor: '#000' }] } as unknown as CombatEncounterData;
const fight = (name: string, patch = {}) => initializeCombatants([build(name, patch).sheet], field, []);
const owner = (state: readonly Combatant[]) => state.find((c) => c.side === 'pc')!;
const geometry = (turnOwnerId: string) => ({ encounter: field, tileMap: new Map(), strike: { encounter: field, tileMap: new Map(), lightSources: [], darknessZones: [], round: 1, turnOwnerId, nowSeconds: 1000, defensiveWindows: true, outcomeWindows: false } });

// Feral Child: scent, and sight one step better than the ancestry's.
{
  const sheet = (ancestryName: string, heritageName: string) => build('Feral Child', { ancestryName, heritageName }).sheet.vision;
  assert.deepEqual([sheet('Human', 'Versatile Human'), sheet('Elf', 'Ancient Elf')], ['low-light', 'darkvision']);
  const pc = owner(fight('Feral Child'));
  assert.ok(pc.feats?.some((f) => f.publishedFeatSourceId === FERAL_CHILD));
  assert.equal(ownedRuleSenseRange(pc, 'scent'), 30);
  assert.equal(ownedRuleSenseRange(owner(fight('Miner')), 'scent'), undefined);
}
// Blessed: Guidance as a divine innate cantrip.
assert.deepEqual(build('Blessed').sheet.spellcasters?.map((c) => [c.tradition, c.castingType, c.spells.map((s) => s.name)]), [['divine', 'innate', ['Guidance']]]);
// Returned: dying 5, not 4.
assert.deepEqual([dyingMaximum(owner(fight('Returned'))), dyingMaximum(owner(fight('Miner')))], [5, 4]);
// Cursed: Warding Sign answers magic before the save, +3 against a curse.
{
  const pc = { ...owner(fight('Cursed')), heroPoints: 0 }, bonus = (traits: string[], magical: boolean) => {
    const offered: string[] = [];
    let value = 0;
    const windows = { chooseSaveBeforeRoll: (_: Combatant, ids: readonly string[]) => { offered.push(...ids); return ids.find((i) => i.endsWith(WARDING_SIGN)); }, chooseSaveFortuneBeforeRoll: () => undefined, chooseSaveAfterRoll: () => undefined, chooseSaveReroll: () => false } as never;
    resolveNativeSaveResponses(pc, { save: 'will', traits, magical, nowSeconds: 1000 }, (_a, natural, extra) => { value = extra.reduce((a, m) => a + m.value, 0); return { natural, rollTotal: natural, dc: 20, degree: 'success' } as never; }, () => 10, windows, true);
    return value;
  };
  assert.deepEqual([bonus(['mental'], true), bonus(['curse', 'occult'], true), bonus(['poison'], false)], [2, 3, 0]);
  const spell = { save: 'will' as const, traits: ['mental'], magical: true, nowSeconds: 1000 };
  assert.equal(saveResponsePossible(pc, spell), true);
  assert.equal(saveResponsePossible({ ...pc, reactionAvailable: false }, spell), false);
  assert.equal(saveResponsePossible({ ...owner(fight('Miner')), heroPoints: 0 }, spell), false);
}
// Feybound: declared for free, once a day, and spent on the next skill check but on no attack.
{
  const state = fight('Feybound'), pc = owner(state), foe = state.find((c) => c.side === 'enemy')!;
  const g = geometry(pc.id), start = state.map((c) => ({ ...c, actionsRemaining: 3, ...(c === foe ? { x: pc.x + 1, y: pc.y } : {}) }));
  const press = (from: Combatant[]) => dispatchCombatAction(initialCombatantSnapshot(from), l4ClassFeatRequest('fey' + from.length, pc.id, FEYS_FORTUNE, [], {}), 0, g, new SeededRandom(3));
  assert.ok(buildTacticalActionList(pc, 3, DEFAULT_ACTION_LIST_QUERY, DEFAULT_ACTION_LIST_QUERY, {}, () => {}).activeFeats.some((f) => f.publishedFeatSourceId === FEYS_FORTUNE), 'on the Feats tab');
  const ready = press(start).snapshot.state as Combatant[], held = owner(ready);
  assert.deepEqual([held.conditions.map((c) => c.name), held.actionsRemaining], [["Fey's Fortune"], 3]);
  assert.equal(press(ready).snapshot.revision, 0, 'once a day');
  assert.equal(press(fight('Miner')).snapshot.revision, 0);
  const die = (...v: number[]) => () => v.shift()!;
  assert.deepEqual([rollSkillDie(held, die(3, 17)), rollSkillDie(pc, die(3, 17))], [17, 3]);
  assert.equal(nextRollFortune(held), undefined);
  assert.equal(spendAttackMisfortune(held).conditions.length, 1);
  assert.equal(spendCheckMisfortune(held).conditions.length, 0);
  for (const [actionId, kind] of [['basic:demoralize', 'Demoralize'], ['basic:feint', 'Feint'], ['basic:recall-knowledge', 'Recall Knowledge']]) {
    let n = 0;
    const d20s = [3, 17], random = { next: () => ((d20s[n++] ?? 10) - 0.5) / 20 };
    const able = ready.map((c) => (c.id === pc.id ? { ...c, heroPoints: 0, skillRanks: { ...c.skillRanks, deception: 2, intimidation: 2, society: 2 } } : c)) as Combatant[];
    const run = dispatchCombatAction(initialCombatantSnapshot(able), { id: kind, actorId: pc.id, actionId, targetIds: [foe.id] }, 0, g, random);
    assert.ok(run.snapshot.revision > 0, kind + JSON.stringify((run.route as { result?: { issues?: unknown } }).result?.issues));
    assert.equal(n, 2, kind + ' rolls two dice');
    assert.ok(!owner(run.snapshot.state).conditions.some((c) => c.name === "Fey's Fortune"), kind + ' uses it up');
  }
  // Between fights.
  const used: string[] = [], dice = fortunateDice(pc.id, (id) => used.push(id), die(3, 17, 5))(pc.id);
  assert.deepEqual([dice.lucky, used.length, dice.roll(), dice.roll(), used], [true, 0, 17, 5, [pc.id]]);
  const sheet = build('Feybound').sheet;
  assert.equal(canUseFeysFortune(sheet), true);
  assert.equal(canUseFeysFortune({ ...sheet, daily: { ...sheet.daily, classFeatureDailyUses: [FEYS_FORTUNE] } }), false);
  assert.equal(canUseFeysFortune(build('Miner').sheet), false);
}
// Lores: everything a background names is on the one list, and nothing on it is too broad.
{
  const ids = LORE_SUBJECTS.map((s) => loreIdentity(s.name)), faiths = new Set(BACKGROUND_DEITIES.map((d) => loreIdentity(d.name)));
  assert.equal(new Set(ids).size, ids.length, 'each subject is listed once');
  assert.deepEqual(ids.filter((id) => Object.hasOwn(BROAD_LORES, id)), []);
  for (const b of BUILDER_BACKGROUNDS) for (const lore of [b.loreName, ...(Array.isArray(b.loreChoice) ? b.loreChoice : [])])
    if (lore) assert.ok(loreSubject(lore) || faiths.has(loreIdentity(lore)), `${b.name}: ${lore} is not on the Lore list`);
  for (const broad of ['Monsters', 'Monster Lore', 'All Creatures', 'Magic', 'History', 'Cities', 'Deities', 'Arcana']) assert.match(loreTooBroad(broad) ?? '', /covers too much/, broad);
  for (const fine of ['Undead', 'Vampire Lore', 'Sarenrae', 'Tea', 'Pathfinder Society']) assert.equal(loreTooBroad(fine), undefined, fine);
  // Pickers: one kind, not what is known already, and an older character's own odd Lore but not a broad one.
  assert.ok(lorePicks({ groups: ['Undead'] }).every((p) => p.tags.kind === 'Undead'));
  assert.ok(!lorePicks({ taken: ['Sailing Lore'] }).some((p) => p.label === 'Sailing'));
  assert.ok(lorePicks({ current: 'Kite Flying Lore' }).some((p) => p.value === 'Kite Flying Lore'));
  assert.ok(!lorePicks({ current: 'Monster Lore' }).some((p) => p.label === 'Monster'));
  // Learning about the subject, or doing that trade; not every task that mentions it.
  assert.ok(loreApplies('Undead Lore', 'religion', 'Study the undead guarding the crypt'));
  assert.ok(!loreApplies('Undead Lore', 'religion', 'Hold back the undead with a prayer'));
  assert.ok(!loreApplies('Undead Lore', 'religion', 'Study the temple mural'));
  assert.ok(loreApplies('Engineering Lore', 'crafting', 'Repair the broken winch'));
  assert.ok(!loreApplies('Engineering Lore', 'athletics', 'Turn the winch'));
  // Level-up: a new broad Lore is refused.
  const pc = { ...build('Miner').sheet, level: 1 }, train = trainIntelligenceSkill(pc, { kind: 'lore', name: 'Monster Lore' });
  assert.ok(!train.ok && /covers too much/.test(train.reason));
  assert.ok(trainIntelligenceSkill(pc, { kind: 'lore', name: 'Undead Lore' }).ok);
}
console.log('Background checks passed.');
