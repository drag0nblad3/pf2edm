import assert from 'node:assert/strict';
import type { CombatEncounterData, Combatant, GridTile, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import type { RuleEvent } from '../src/lib/rules/core/contracts';
import { STRIKE, strikeSource, resolvePilotStrike, type StrikeGeometry } from '../src/lib/rules/integration/atomicStrike';
import { defensiveCandidates, applyDefensiveReaction } from '../src/lib/rules/integration/strikeDefensiveReactions';
import {
  L4_DEFENSIVE_REACTION_ACTIONS,
  L4_DEFENSIVE_REACTION_PAYMENT,
  L4_DEFENSIVE_REACTION_SPECS,
  applyL4DefensiveReactionPayment,
} from '../src/lib/rules/integration/l4DefensiveReactions';

function makeFeat(id: string, name: string, level: number): ImportedFeat {
  return {
    id,
    publishedFeatSourceId: id,
    name,
    category: 'Class',
    level,
    summary: '',
    ruleStatus: 'resolved',
  };
}

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 10; x++) {
  for (let y = 0; y < 10; y++) {
    tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
  }
}

const encounter: CombatEncounterData = {
  id: 'l4-def-react-enc',
  title: 'Defensive Reaction Trigger Test',
  subtitle: 'L4 Strike reaction windows',
  description: 'Verifies live defensiveCandidates and applyDefensiveReaction for 5 L4 reactions',
  severity: 'Low',
  xpReward: 0,
  gridWidth: 10,
  gridHeight: 10,
  terrainTiles: [],
  pcSpawns: [{ x: 2, y: 2 }],
  ambientLight: 'bright',
  enemies: [],
};

const geometry: StrikeGeometry = {
  encounter,
  tileMap,
  lightSources: [],
  darknessZones: [],
  round: 1,
  turnOwnerId: 'foe',
  defensiveWindows: true,
  outcomeWindows: true,
};

const meleeWeapon: WeaponAttack = {
  id: 'w-melee',
  name: 'Longsword',
  group: 'sword',
  attackBonus: 12,
  damageDice: 1,
  damageDie: 8,
  damageBonus: 4,
  damageType: 'slashing',
  isRanged: false,
  reachFt: 5,
  reload: 0,
  propertyRunes: [],
  traits: [],
};

const rangedWeapon: WeaponAttack = {
  id: 'w-ranged',
  name: 'Shortbow',
  group: 'bow',
  attackBonus: 12,
  damageDice: 1,
  damageDie: 6,
  damageBonus: 2,
  damageType: 'piercing',
  isRanged: true,
  rangeIncrementFt: 60,
  reachFt: 5,
  reload: 0,
  propertyRunes: [],
  traits: [],
};

function makeActor(overrides: Partial<Combatant>): Combatant {
  return {
    id: 'pc',
    name: 'PC',
    side: 'pc',
    level: 4,
    className: 'Fighter',
    currentHp: 40,
    maxHp: 40,
    tempHp: 0,
    ac: 20,
    speed: 25,
    x: 2,
    y: 2,
    actionsRemaining: 3,
    attacksThisTurn: 0,
    reactionAvailable: true,
    defeated: false,
    saves: { fortitude: 10, reflex: 8, will: 8 },
    conditions: [],
    traits: ['human', 'humanoid'],
    abilityMods: { str: 4, dex: 2, con: 3, int: 1, wis: 1, cha: 1 },
    skills: {},
    feats: [],
    weapons: [meleeWeapon],
    sourceScopedEffects: [],
    ...overrides,
  } as unknown as Combatant;
}

const foe = makeActor({
  id: 'foe',
  name: 'Raider',
  side: 'enemy',
  x: 3,
  y: 2,
  weapons: [meleeWeapon, rangedWeapon],
});

function trigger(id: string, targetId: string, type: RuleEvent['type'], data: RuleEvent['data']): RuleEvent {
  return { id, type, actorId: foe.id, actionId: STRIKE, targetIds: [targetId], source: strikeSource, data };
}

// 1. Farabellus Flip: melee targeting only
{
  const spec = L4_DEFENSIVE_REACTION_SPECS.farabellusFlip;
  const fighter = makeActor({ className: 'Fighter', feats: [makeFeat(spec.id, spec.name, spec.level)] });
  const meleeEvt = trigger('e-ff-m', fighter.id, 'check.before', { window: 'targeting', weaponId: meleeWeapon.id });
  const rangedEvt = trigger('e-ff-r', fighter.id, 'check.before', { window: 'targeting', weaponId: rangedWeapon.id });
  const mChoices = defensiveCandidates([foe, fighter], meleeEvt, geometry);
  const ff = mChoices.find((c) => c.actionId === L4_DEFENSIVE_REACTION_ACTIONS.farabellusFlip);
  assert.ok(ff, 'Farabellus Flip should be offered on melee Strike');
  assert.equal(
    defensiveCandidates([foe, fighter], rangedEvt, geometry).some((c) => c.actionId === L4_DEFENSIVE_REACTION_ACTIONS.farabellusFlip),
    false,
    'Farabellus Flip must not be offered on ranged Strike',
  );
  const applied = applyDefensiveReaction([foe, fighter], ff, meleeEvt, geometry);
  assert.equal(applied.changes[0]?.type, L4_DEFENSIVE_REACTION_PAYMENT);
  assert.equal(applied.changes[0]?.data.value, 2);
  const paidState = applyL4DefensiveReactionPayment([foe, fighter], applied.changes[0]);
  assert.equal(paidState.find((c) => c.id === fighter.id)!.reactionAvailable, false);
}

// 2. Hit the Dirt!: ranged targeting only
{
  const spec = L4_DEFENSIVE_REACTION_SPECS.hitTheDirt;
  const gun = makeActor({ className: 'Gunslinger', feats: [makeFeat(spec.id, spec.name, spec.level)] });
  const meleeEvt = trigger('e-htd-m', gun.id, 'check.before', { window: 'targeting', weaponId: meleeWeapon.id });
  const rangedEvt = trigger('e-htd-r', gun.id, 'check.before', { window: 'targeting', weaponId: rangedWeapon.id });
  assert.equal(
    defensiveCandidates([foe, gun], meleeEvt, geometry).some((c) => c.actionId === L4_DEFENSIVE_REACTION_ACTIONS.hitTheDirt),
    false,
  );
  const htd = defensiveCandidates([foe, gun], rangedEvt, geometry).find((c) => c.actionId === L4_DEFENSIVE_REACTION_ACTIONS.hitTheDirt);
  assert.ok(htd, 'Hit the Dirt! should be offered on ranged Strike');
  const applied = applyDefensiveReaction([foe, gun], htd, rangedEvt, geometry);
  assert.equal(applied.changes[0]?.data.value, 2);
}

// 3. Emergency Targe: reactive-shield hit for Sparkling Targe Magus
{
  const spec = L4_DEFENSIVE_REACTION_SPECS.emergencyTarge;
  const magus = makeActor({
    className: 'Magus',
    playerSubclass: 'Sparkling Targe',
    shieldHeld: true,
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20, brokenThreshold: 10 },
    feats: [makeFeat(spec.id, spec.name, spec.level)],
  });
  const rsEvt = trigger('e-et', magus.id, 'check.degree', { window: 'reactive-shield', degree: 'success', melee: true });
  const et = defensiveCandidates([foe, magus], rsEvt, geometry).find((c) => c.actionId === L4_DEFENSIVE_REACTION_ACTIONS.emergencyTarge);
  assert.ok(et, 'Emergency Targe should be offered on hit');
  const applied = applyDefensiveReaction([foe, magus], et, rsEvt, geometry);
  assert.ok(applied.changes.some((c) => c.type === L4_DEFENSIVE_REACTION_PAYMENT));
  assert.ok(applied.changes.some((c) => c.type === 'strike.raiseShield'), 'Emergency Targe must raise shield');
}

// 4. Deflecting Wave: bludgeoning (level) / fire (2 * level), not mental
{
  const spec = L4_DEFENSIVE_REACTION_SPECS.deflectingWave;
  const kin = makeActor({ className: 'Kineticist', level: 4, feats: [makeFeat(spec.id, spec.name, spec.level)] });
  const fireEvt = trigger('e-dw-f', kin.id, 'damage.before', { window: 'damage', packets: [{ type: 'fire', amount: 12 }] });
  const mentalEvt = trigger('e-dw-m', kin.id, 'damage.before', { window: 'damage', packets: [{ type: 'mental', amount: 12 }] });
  const dw = defensiveCandidates([foe, kin], fireEvt, geometry).find((c) => c.actionId === L4_DEFENSIVE_REACTION_ACTIONS.deflectingWave);
  assert.ok(dw, 'Deflecting Wave should be offered on fire damage');
  const applied = applyDefensiveReaction([foe, kin], dw, fireEvt, geometry);
  assert.equal(applied.changes[0]?.data.value, 8);
  assert.equal(
    defensiveCandidates([foe, kin], mentalEvt, geometry).some((c) => c.actionId === L4_DEFENSIVE_REACTION_ACTIONS.deflectingWave),
    false,
  );
}

// 5. Void Siphon (Necromancer): living only, void only
{
  const spec = L4_DEFENSIVE_REACTION_SPECS.voidSiphon;
  const necro = makeActor({ className: 'Necromancer', level: 4, feats: [makeFeat(spec.id, spec.name, spec.level)] });
  const voidEvt = trigger('e-vs-v', necro.id, 'damage.before', { window: 'damage', packets: [{ type: 'void', amount: 10 }] });
  const vs = defensiveCandidates([foe, necro], voidEvt, geometry).find((c) => c.actionId === L4_DEFENSIVE_REACTION_ACTIONS.voidSiphon);
  assert.ok(vs, 'Void Siphon should be offered on void damage');
  const applied = applyDefensiveReaction([foe, necro], vs, voidEvt, geometry);
  assert.equal(applied.changes[0]?.data.value, 2);
  const undead = { ...necro, traits: ['undead'] };
  assert.equal(
    defensiveCandidates([foe, undead], voidEvt, geometry).some((c) => c.actionId === L4_DEFENSIVE_REACTION_ACTIONS.voidSiphon),
    false,
  );
}

// 6. atomicStrike honors l4AcBonus (+2 circumstance AC)
{
  const fighter = makeActor({ ac: 20 });
  const base = resolvePilotStrike(
    [foe, fighter],
    { id: 's-base', rootId: 's-base', actorId: foe.id, actionId: STRIKE, mode: 'ordinary' },
    fighter.id,
    meleeWeapon.id,
    geometry,
    { next: () => 0.5 },
    { deferCheck: true },
  );
  const boosted = resolvePilotStrike(
    [foe, fighter],
    { id: 's-boost', rootId: 's-boost', actorId: foe.id, actionId: STRIKE, mode: 'ordinary' },
    fighter.id,
    meleeWeapon.id,
    geometry,
    { next: () => 0.5 },
    { deferCheck: true, l4AcBonus: 2 },
  );
  assert.equal(boosted.checkPlan!.ac, base.checkPlan!.ac + 2, 'l4AcBonus should raise Strike target AC by +2');
}

console.log('L4 defensive reaction triggers (5 Strike-window reactions + l4AcBonus) passed.');
