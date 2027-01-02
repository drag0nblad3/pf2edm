/** What the engine plays of each creature, found by spawning it and running its Strikes, abilities and spells through the
 * same probes as the campaign census. generate.mjs shares the work out and keeps the answers. */
import creatures from '../../src/data/compendium/creatures.json';
import {createCampaignState} from '../../src/data/campaigns/factory';
import {registerBuiltInAdventurePaths} from '../../src/data/campaigns/registerBuiltInAdventurePaths';
import {listAuthoredCampaignDefinitions} from '../../src/data/campaigns/definitions';
import {instantiateCreature, lookupCreature} from '../../src/lib/bestiary';
import {isDniMonsterAbility} from '../../src/lib/monsterSpells';
import {spawnEncounterEnemies} from '../../src/lib/rules/combat/encounterEnemies';
import {buildTileMap} from '../../src/lib/rules/combat/gridGeometry';
import {embeddedEntries} from '../../src/lib/rules/imports/compiledEntries';
import {creatureRuleRecords} from '../../src/lib/rules/imports/creatureRules';
import {abilityGreenlightIssues} from '../../src/lib/rules/integration/abilityGreenlight';
import {enemyTurnIssues} from '../../src/lib/rules/integration/enemyGreenlight';
import {strikeGreenlightIssues} from '../../src/lib/rules/integration/strikeGreenlight';
import {ownedRuleDarkvision, ownedRuleLowLight} from '../../src/lib/rules/imports/ownedSenseRules';
import {ownedCriticalOn19, ownedStrikeDamageModifiers, ownedStrikeDice, ownedTraitWeapon} from '../../src/lib/rules/imports/ownedStrikeRules';
import {ownedFastHealing} from '../../src/lib/rules/imports/ownedVitalityRuntime';
import {publishedAllAroundVision} from '../../src/lib/rules/integration/monsterAllAroundVision';
import {constructArmorHardness} from '../../src/lib/rules/integration/publishedDamagePassives';
import {publishedMonsterFeatures} from '../../src/lib/monsterRules';
import {standingRules} from '../option-support/standing-rules';
import type {Combatant, CombatEncounterData, EnemyAbility, EnemyStatblock} from '../../src/types/pf2e';

/** A Strike, ability or spell of a creature. `glossary` names the shared rule its text points to. */
export interface Part {name: string; kind: 'strike' | 'ability' | 'spell'; status: 'done' | 'partial' | 'unchecked' | 'missing' | 'dni'; note?: string; glossary?: string}
/** `names`: what a campaign calls the other placements of the same foe. */
export interface Creature {id: string; name: string; level: number; book: string; campaigns: string[]; names?: string[]}
interface Found extends Creature {foe?: EnemyStatblock; encounter?: CombatEncounterData}

const probe = <T>(run: () => T): T | string[] => {
  try {return run();} catch (error) {return ['The probe failed: ' + String(error instanceof Error ? error.message : error).slice(0, 120)];}
};
const arena = (foe: EnemyStatblock) => ({id: 'creature-probe', gridWidth: 20, gridHeight: 20, enemies: [foe], terrainTiles: [], ambientLight: 'bright', pcSpawns: [{x: 0, y: 0}]}) as unknown as CombatEncounterData;
const parts = (foe: Pick<EnemyStatblock, 'abilities' | 'weapons'>) => JSON.stringify([foe.abilities, foe.weapons].map((list) => list.map((p) => p.name).sort()));

/** Every published creature the game holds, then every foe a campaign writes for itself. */
function listAll(): Found[] {
  const found = new Map<string, Found>((creatures as {id: string; name: string; level: number; source: string}[]).map((c) => [c.id, {id: c.id, name: c.name, level: c.level, book: c.source, campaigns: []}]));
  registerBuiltInAdventurePaths();
  for (const {id: campaignId, title} of listAuthoredCampaignDefinitions())
    for (const session of createCampaignState(campaignId).sessions)
      for (const node of Object.values(session.nodes)) {
        if (node.type !== 'combat') continue;
        for (const foe of node.encounter.enemies) {
          const published = foe.compendiumId ? publishedFoe(foe.compendiumId) : undefined;
          const own = !published || parts(foe) !== parts(published);
          const id = own ? JSON.stringify([campaignId, foe.level, foe.maxHp, parts(foe)]) : foe.compendiumId!;
          const row = found.get(id) ?? found.set(id, {id, name: foe.name, level: foe.level, book: title, campaigns: [], foe, encounter: node.encounter}).get(id)!;
          if (!row.campaigns.includes(title)) row.campaigns.push(title);
          if (own && foe.name !== row.name && !row.names?.includes(foe.name)) (row.names ??= []).push(foe.name);
        }
      }
  return [...found.values()];
}
function publishedFoe(id: string): EnemyStatblock | undefined {
  try {return instantiateCreature({compendiumId: id, id: 'probe', spawnX: 8, spawnY: 8});} catch {return undefined;}
}
const all = listAll();
export const list = (): Creature[] => all.map(({foe: _foe, encounter: _encounter, ...row}) => row);

function spawn(foe: EnemyStatblock, encounter: CombatEncounterData): Combatant | undefined {
  const index = encounter.enemies.indexOf(foe), flags = [...new Set(encounter.enemies.flatMap((e) => e.conditionalFlag ?? []))];
  for (const set of [[], flags]) {
    const spawned: Combatant[] = [];
    spawnEncounterEnemies(spawned, encounter, set, new Set(set), buildTileMap(encounter.terrainTiles ?? []), 'none', undefined, undefined, () => 10);
    const actor = spawned.find((c) => c.id === `comb-en-${foe.id}-${index}`);
    if (actor) return actor;
  }
}

type Answer = Pick<Part, 'status' | 'note'>;
const judged = (issues: readonly string[]): Answer => (issues.length ? {status: 'partial', note: issues.join('; ')} : {status: 'done'});

/** Everything the standing readers make of a creature. An ability that changes the answer when it is taken away plays. */
function readings(rules: readonly unknown[]): (c: Combatant) => string {
  // A stat block may print the trait alone, as in {"predicate": ["mental"]}.
  const bare = rules.flatMap((rule) => JSON.stringify((rule as {predicate?: unknown}).predicate ?? []).match(/(?<=")[a-z-]+(?=")/g) ?? []);
  const standing = standingRules(rules, bare), foe = {traits: bare};
  return (c) => JSON.stringify([standing(c), ownedFastHealing(c)?.amount, constructArmorHardness(c), publishedAllAroundVision(c), ownedRuleDarkvision(c), ownedRuleLowLight(c),
    publishedMonsterFeatures(c.abilities ?? []), c.weapons.map((w) => [ownedStrikeDice(c, foe, w, w.damageDie), ownedStrikeDamageModifiers(c, w, bare), ownedCriticalOn19(c, w), ownedTraitWeapon(c, w, false).traits])]);
}

/** The parts of one creature. `named` says whether live code names an ability. `turns` also plays its turns, which takes
 * about a second. */
export function inspect(id: string, named: (name: string) => boolean, turns = false): {parts: Part[]; turns?: string[]} {
  const row = all.find((c) => c.id === id)!, record = lookupCreature(id), foe = row.foe ?? publishedFoe(id);
  const texts = new Map(record?.abilities.map((a) => [a.name, a.text]));
  const glossary = (name: string) => {const rule = /\[Reference: (\w+)\]\s*$/.exec(texts.get(name) ?? '')?.[1]; return rule ? {glossary: rule} : {};};
  if (!foe) {
    const refused = {status: 'missing' as const, note: 'the game refuses to place this creature: it has no attack the game can play'};
    return {parts: [...[...texts.keys()].map((name): Part => ({name, kind: 'ability', ...refused, ...glossary(name)})), ...[...new Set(record?.spells.map((s) => s.name))].map((name): Part => ({name, kind: 'spell', ...refused}))], turns: [refused.note]};
  }
  const encounter = row.encounter ?? arena(foe), spawned = probe(() => spawn(foe, encounter) ?? ['it never enters the fight']);
  if (Array.isArray(spawned)) return {parts: [], turns: spawned};
  const actor = spawned;
  const compiled = new Map((embeddedEntries.get(id) ?? []).flatMap((e) => [...e.actions, ...e.rules].map((a) => [a.source?.name, e] as const)));
  const published = new Map(creatureRuleRecords(actor).map((r) => [r.name, r.system.rules]));
  const isSpell = (a: EnemyAbility) => a.type === 'spell' || (!!record && !texts.has(a.name) && record.spells.some((s) => s.name === a.name));
  const answer = (a: EnemyAbility): Answer => {
    if (isDniMonsterAbility(foe.compendiumId, a)) return {status: 'dni'};
    // The listed spells each have a line of their own.
    if (/^\[Reference: (?:Constant|AtWill)Spells\]$/.test(texts.get(a.name) ?? '')) return {status: 'done'};
    const issues = probe(() => abilityGreenlightIssues(actor, actor.abilities?.find((x) => x.name === a.name && x.description === a.description) ?? a, encounter));
    if (issues) return judged(issues);
    const entry = compiled.get(a.name);
    if (entry) return entry.status === 'automated' ? {status: 'done'} : {status: 'partial', note: entry.unresolvedClauses.join('; ')};
    const reads = readings(published.get(a.name) ?? []);
    // "+1 Status to All Saves vs. Magic" and "Fast Healing 5" say all they do in their name, so nothing is left once it counts.
    if (reads(actor) !== reads({...actor, abilities: actor.abilities?.filter((x) => x.name !== a.name)}))
      return texts.get(a.name)?.replace(/\[Reference: \w+\]/, '').trim() ? {status: 'unchecked', note: 'the game reads it; nobody has compared all of its text'} : {status: 'done'};
    if (a.type !== 'manual' && a.type !== 'passive') return {status: 'unchecked', note: 'the older board code plays it, which no probe covers'};
    // Code that names a spell is about heroes casting it.
    if (!isSpell(a) && named(a.name)) return {status: 'unchecked', note: "the code names it; nobody has checked this creature's version"};
    return {status: 'missing'};
  };
  const found = new Map<string, Part>(), order = ['dni', 'done', 'unchecked', 'missing', 'partial'];
  // One spell can be prepared three times. The line shows the one with the most left to do.
  const add = (part: Part) => {
    const at = part.kind + '|' + part.name, old = found.get(at);
    if (!old || order.indexOf(part.status) > order.indexOf(old.status)) found.set(at, part);
  };
  for (const w of actor.weapons) {
    const issues = probe(() => strikeGreenlightIssues(actor, w.id, encounter)).map((i) => (i === 'On-hit effect not migrated' ? `the attack plays, but not all of what a hit adds (${w.attackEffects?.join(', ')})` : i));
    add({name: w.name, kind: 'strike', ...judged(issues)});
  }
  for (const a of foe.abilities) add({name: a.name, kind: isSpell(a) ? 'spell' : 'ability', ...answer(a), ...glossary(a.name)});
  return {parts: [...found.values()], ...(turns ? {turns: probe(() => {const t = enemyTurnIssues(actor, encounter); return [...t.ai, ...t.persistence];})} : {})};
}
