import assert from 'node:assert/strict';
import type { CombatEncounterData, Combatant, WeaponAttack } from '../src/types/pf2e';
import { dispatchCombatAction, initialCombatantSnapshot, strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { ownedPublishedRangedAuthority } from '../src/lib/rules/integration/strikeTraitAdmission';
import { strikeLethality } from '../src/lib/rules/combat/strikeLethality';
import { WEAPON_PROPERTY_RUNE_SPECS, weaponPropertyRuneEntry } from '../src/lib/rules/integration/propertyRuneCatalog';
import { lookupEquipment, searchEquipment } from '../src/lib/equipmentCompendium';

const encounter: CombatEncounterData = {
  id: 'property-runes-arena',
  title: 'Property Runes Arena',
  subtitle: '',
  description: '',
  severity: 'Low',
  xpReward: 0,
  gridWidth: 10,
  gridHeight: 10,
  ambientLight: 'bright',
  terrainTiles: [],
  pcSpawns: [{ x: 1, y: 1 }],
  enemies: [],
};

const tileMap = new Map();
const baseGeometry = {
  encounter,
  tileMap,
  strike: {
    encounter,
    tileMap,
    lightSources: [],
    darknessZones: [],
    round: 1,
    turnOwnerId: 'hero',
  },
};

function makeHero(weapon: WeaponAttack): Combatant {
  return {
    id: 'hero',
    name: 'Rune Hero',
    side: 'pc',
    level: 8,
    vision: 'normal',
    x: 1,
    y: 1,
    zFt: 0,
    maxHp: 90,
    currentHp: 90,
    tempHp: 0,
    ac: 24,
    speedFt: 25,
    perception: 14,
    initiative: 20,
    saves: { fortitude: 14, reflex: 14, will: 12 },
    skills: { athletics: 14 },
    weapons: [weapon],
    heldWeaponHands: { [weapon.id]: 1 },
    freeHands: 1,
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    battleMedicineUsedOn: [],
    sneakAttackDice: 0,
    actionsRemaining: 3,
    reactionAvailable: true,
    attacksThisTurn: 0,
    conditions: [],
    heroPoints: 0,
    tokenColor: '#3b82f6',
    subtitle: 'Fighter 8',
    defeated: false,
    className: 'Fighter',
    hasCritSpecialization: false,
    playerAttributes: { str: 4, dex: 3, con: 2, int: 0, wis: 1, cha: 0 },
  };
}

function makeTarget(id: string, x: number, y: number, extra: Partial<Combatant> = {}): Combatant {
  return {
    id,
    name: id,
    side: 'enemy',
    level: 5,
    vision: 'normal',
    x,
    y,
    zFt: 0,
    maxHp: 120,
    currentHp: 120,
    tempHp: 0,
    ac: 20,
    speedFt: 25,
    perception: 10,
    initiative: 10,
    saves: { fortitude: 10, reflex: 10, will: 10 },
    skills: {},
    weapons: [],
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    battleMedicineUsedOn: [],
    sneakAttackDice: 0,
    actionsRemaining: 3,
    reactionAvailable: true,
    attacksThisTurn: 0,
    conditions: [],
    heroPoints: 0,
    tokenColor: '#ef4444',
    subtitle: 'Foe 5',
    defeated: false,
    ...extra,
  };
}

function meleeWeapon(runes: WeaponAttack['propertyRunes'], extra: Partial<WeaponAttack> = {}): WeaponAttack {
  return {
    id: 'wpn-test',
    name: '+1 Longsword',
    group: 'sword',
    weaponCategory: 'martial',
    attackBonus: 18,
    potency: 1,
    striking: 0,
    attackAttribute: 'str',
    damageDice: 1,
    damageDie: 8,
    damageBonus: 4,
    damageType: 'slashing',
    propertyRunes: runes,
    isRanged: false,
    reachFt: 5,
    reload: 0,
    loaded: true,
    traits: ['Versatile P'],
    ...extra,
  };
}

function fixedRandom(values: readonly number[]) {
  let i = 0;
  return { next: () => values[Math.min(i++, values.length - 1)] };
}

function runStrike(
  combatants: Combatant[],
  req: ReturnType<typeof strikeRequest>,
  values: readonly number[]
) {
  const res = dispatchCombatAction(
    initialCombatantSnapshot(combatants),
    req,
    0,
    baseGeometry,
    fixedRandom(values)
  );
  assert.equal(res.route.route, 'resolver', JSON.stringify(res.route));
  assert.equal(res.route.result.status, 'completed', JSON.stringify(res.route.result));
  return { snapshot: res.snapshot, result: res.route.result };
}

const publishedDaggerRecord = searchEquipment({ query: 'Dagger', type: 'weapon' }).find((e) => e.n === 'Dagger')!;
assert.ok(publishedDaggerRecord && lookupEquipment(publishedDaggerRecord.id));

// 1. Returning thrown dagger: admitted natively and keeps weapon ready across Strikes.
{
  const dagger: WeaponAttack = {
    id: 'wpn-ret-dagger',
    equipmentSourceId: publishedDaggerRecord.id,
    name: 'Dagger',
    group: 'knife',
    weaponCategory: 'simple',
    attackBonus: 17,
    potency: 1,
    striking: 0,
    attackAttribute: 'dex',
    damageDice: 1,
    damageDie: 4,
    damageBonus: 4,
    damageType: 'piercing',
    propertyRunes: [weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.returning)],
    isRanged: true,
    rangeIncrementFt: 10,
    reachFt: 5,
    reload: 0,
    loaded: true,
    traits: ['Agile', 'Finesse', 'Thrown 10 ft.', 'Versatile S'],
  };
  const hero = makeHero(dagger);
  const foe = makeTarget('foe-ret', 3, 1);
  const { snapshot } = runStrike([hero, foe], strikeRequest('strike-ret', hero.id, foe.id, dagger.id), [0.6, 0.5]);
  const afterHero = snapshot.state.find((c) => c.id === hero.id)!;
  assert.equal(afterHero.weapons.find((w) => w.id === dagger.id)?.loaded, true);
  assert.equal(afterHero.heldWeaponHands?.[dagger.id], 1);
}

// 2. Merciful: always nonlethal with 0 penalty even when lethal requested, negates persistent damage, crit Fascinated.
{
  const weapon = meleeWeapon([
    weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.merciful),
    weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.wounding),
  ]);
  assert.deepEqual(strikeLethality(weapon, false), { nonlethal: true, penalty: 0 });
  const hero = makeHero(weapon);
  const foe = makeTarget('foe-merciful', 2, 1, { currentHp: 5, maxHp: 5 });
  const { snapshot } = runStrike(
    [hero, foe],
    strikeRequest('strike-merciful', hero.id, foe.id, weapon.id, false),
    [0.95, 0.5]
  );
  const afterFoe = snapshot.state.find((c) => c.id === foe.id)!;
  const dmgChange = snapshot.receipts.at(-1)!.changes.find((c) => c.type === 'strike.damage')!;
  assert.equal(dmgChange.data.nonlethal, true);
  assert.ok(afterFoe.conditions.some((c) => c.name === 'Fascinated' && c.durationRounds === 10));
  assert.equal(afterFoe.conditions.some((c) => c.name === 'Persistent Damage'), false);
  assert.equal(afterFoe.conditions.some((c) => c.name === 'Dying'), false);
}

// 3. Fearsome (Greater): crit inflicts Frightened 2.
{
  const weapon = meleeWeapon([weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS['fearsome-greater'])]);
  const { snapshot } = runStrike(
    [makeHero(weapon), makeTarget('foe-fear', 2, 1)],
    strikeRequest('strike-fear-g', 'hero', 'foe-fear', weapon.id),
    [0.95, 0.5]
  );
  const foe = snapshot.state.find((c) => c.id === 'foe-fear')!;
  assert.equal(foe.conditions.find((c) => c.name === 'Frightened')?.value, 2);
}

// 4. Vitalizing: persistent vitality + crit Enfeebled 1 vs undead; no rider vs living humanoid.
{
  const weapon = meleeWeapon([weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.vitalizing)]);
  const undeadRes = runStrike(
    [makeHero(weapon), makeTarget('undead-foe', 2, 1, { traits: ['undead'] })],
    strikeRequest('strike-vit-u', 'hero', 'undead-foe', weapon.id),
    [0.95, 0.5]
  );
  const undeadFoe = undeadRes.snapshot.state.find((c) => c.id === 'undead-foe')!;
  assert.ok(undeadFoe.conditions.some((c) => c.name === 'Persistent Damage' && c.damageType === 'vitality' && c.damageFormula === '2d6'));
  assert.equal(undeadFoe.conditions.find((c) => c.name === 'Enfeebled')?.value, 1);

  const livingRes = runStrike(
    [makeHero(weapon), makeTarget('living-foe', 2, 1, { traits: ['humanoid'] })],
    strikeRequest('strike-vit-l', 'hero', 'living-foe', weapon.id),
    [0.95, 0.5]
  );
  const livingFoe = livingRes.snapshot.state.find((c) => c.id === 'living-foe')!;
  assert.equal(livingFoe.conditions.some((c) => c.name === 'Persistent Damage'), false);
  assert.equal(livingFoe.conditions.some((c) => c.name === 'Enfeebled'), false);
}

// 5. Wounding: 1d6 persistent bleed on hit, 2d6 persistent bleed on crit.
{
  const weapon = meleeWeapon([weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.wounding)]);
  const hitRes = runStrike(
    [makeHero(weapon), makeTarget('foe-w1', 2, 1)],
    strikeRequest('strike-w1', 'hero', 'foe-w1', weapon.id),
    [0.5, 0.5]
  );
  assert.ok(hitRes.snapshot.state.find((c) => c.id === 'foe-w1')!.conditions.some((c) => c.name === 'Persistent Damage' && c.damageType === 'bleed' && c.damageFormula === '1d6'));
  const critRes = runStrike(
    [makeHero(weapon), makeTarget('foe-w2', 2, 1)],
    strikeRequest('strike-w2', 'hero', 'foe-w2', weapon.id),
    [0.95, 0.5]
  );
  assert.ok(critRes.snapshot.state.find((c) => c.id === 'foe-w2')!.conditions.some((c) => c.name === 'Persistent Damage' && c.damageType === 'bleed' && c.damageFormula === '2d6'));
}

// 6. Astral: 1d6 spirit damage + Ghost Touch overcomes incorporeal resistance.
{
  const weapon = meleeWeapon([weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.astral)]);
  const ghost = makeTarget('ghost-foe', 2, 1, {
    traits: ['incorporeal', 'undead'],
    resistances: [{ type: 'all', value: 5 }],
  });
  const { snapshot } = runStrike(
    [makeHero(weapon), ghost],
    strikeRequest('strike-astral', 'hero', ghost.id, weapon.id),
    [0.5, 0.5, 0.5]
  );
  const receipt = snapshot.receipts.at(-1)!;
  const dmgChange = receipt.changes.find((c) => c.type === 'strike.damage')!;
  const packets = dmgChange.data.packets as Array<{ amount: number; type: string }>;
  assert.ok(packets.some((p) => p.type === 'spirit' && p.amount > 0));
  assert.equal((dmgChange.data.damageSource as { ghostTouch?: boolean })?.ghostTouch, true);
}

// 7. Flaming: 1d6 fire on hit; 1d10 persistent fire only on crit.
{
  const weapon = meleeWeapon([weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.flaming)]);
  const hitRes = runStrike(
    [makeHero(weapon), makeTarget('foe-fl1', 2, 1)],
    strikeRequest('strike-fl1', 'hero', 'foe-fl1', weapon.id),
    [0.5, 0.5, 0.5]
  );
  assert.equal(hitRes.snapshot.state.find((c) => c.id === 'foe-fl1')!.conditions.some((c) => c.name === 'Persistent Damage'), false);
  const critRes = runStrike(
    [makeHero(weapon), makeTarget('foe-fl2', 2, 1)],
    strikeRequest('strike-fl2', 'hero', 'foe-fl2', weapon.id),
    [0.95, 0.5, 0.5]
  );
  assert.ok(critRes.snapshot.state.find((c) => c.id === 'foe-fl2')!.conditions.some((c) => c.name === 'Persistent Damage' && c.damageType === 'fire' && c.damageFormula === '1d10'));
}

// 8. Corrosive: 1d6 acid + 3d6 object damage to raised shield on crit.
{
  const weapon = meleeWeapon([weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.corrosive)]);
  const shielded = makeTarget('foe-corr', 2, 1, {
    shieldHeld: true,
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20, brokenThreshold: 10 },
    conditions: [{ name: 'Shield Raised' }],
  });
  const { snapshot } = runStrike(
    [makeHero(weapon), shielded],
    strikeRequest('strike-corr', 'hero', shielded.id, weapon.id),
    [0.95, 0.5, 0.5, 0.9, 0.9, 0.9]
  );
  const shieldChange = snapshot.receipts.at(-1)!.changes.find((c) => c.id.endsWith(':corrosive:shield'));
  assert.ok(shieldChange, 'expected corrosive critical shield damage');
  assert.ok(snapshot.state.find((c) => c.id === shielded.id)!.shield!.currentHp < 20);
}

// 9. Frost: 1d6 cold + DC 24 Fortitude save on crit -> Slowed 1 on failure.
{
  const weapon = meleeWeapon([weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.frost)]);
  const { snapshot } = runStrike(
    [makeHero(weapon), makeTarget('foe-frost', 2, 1, { saves: { fortitude: 8, reflex: 10, will: 10 } })],
    strikeRequest('strike-frost', 'hero', 'foe-frost', weapon.id),
    [0.95, 0.5, 0.5, 0.1]
  );
  const saveEvent = snapshot.receipts.at(-1)!.events.find((e) => e.actionId === 'property-rune:frost');
  assert.ok(saveEvent && saveEvent.data.dc === 24 && saveEvent.data.saveType === 'fortitude');
  assert.equal(snapshot.state.find((c) => c.id === 'foe-frost')!.conditions.find((c) => c.name === 'Slowed')?.value, 1);
}

// 10. Thundering: 1d6 sonic + DC 24 Fortitude save on crit -> Deafened 10 rounds (failure) / 600 rounds (crit fail).
{
  const weapon = meleeWeapon([weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.thundering)]);
  const failRes = runStrike(
    [makeHero(weapon), makeTarget('foe-th1', 2, 1, { saves: { fortitude: 10, reflex: 10, will: 10 } })],
    strikeRequest('strike-th1', 'hero', 'foe-th1', weapon.id),
    [0.95, 0.5, 0.5, 0.4]
  );
  assert.equal(failRes.snapshot.state.find((c) => c.id === 'foe-th1')!.conditions.find((c) => c.name === 'Deafened')?.durationRounds, 10);

  const critFailRes = runStrike(
    [makeHero(weapon), makeTarget('foe-th2', 2, 1, { saves: { fortitude: 5, reflex: 10, will: 10 } })],
    strikeRequest('strike-th2', 'hero', 'foe-th2', weapon.id),
    [0.95, 0.5, 0.5, 0.05]
  );
  assert.equal(critFailRes.snapshot.state.find((c) => c.id === 'foe-th2')!.conditions.find((c) => c.name === 'Deafened')?.durationRounds, 600);
}

// 11. Shock: 1d6 electricity + crit arcs equal electricity damage to up to 2 enemies within 10 ft, skipping allies and far foes.
{
  const weapon = meleeWeapon([weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.shock)]);
  const primary = makeTarget('foe-shock-main', 2, 1);
  const near1 = makeTarget('foe-shock-near1', 3, 1);
  const near2 = makeTarget('foe-shock-near2', 4, 1);
  const near3 = makeTarget('foe-shock-near3', 2, 3);
  const far = makeTarget('foe-shock-far', 6, 1);
  const ally = { ...makeHero(weapon), id: 'ally-1', x: 2, y: 2 };
  const { snapshot } = runStrike(
    [makeHero(weapon), ally, primary, near1, near2, near3, far],
    strikeRequest('strike-shock', 'hero', primary.id, weapon.id),
    [0.95, 0.5, 0.5]
  );
  const arcChanges = snapshot.receipts.at(-1)!.changes.filter((c) => c.type === 'strike.shock-arc');
  assert.equal(arcChanges.length, 2, 'Shock should arc to at most 2 nearby hostile targets');
  assert.equal(snapshot.state.find((c) => c.id === near1.id)!.currentHp < 120, true);
  assert.equal(snapshot.state.find((c) => c.id === far.id)!.currentHp, 120);
  assert.equal(snapshot.state.find((c) => c.id === ally.id)!.currentHp, 90);
}

// 12. ownedPublishedRangedAuthority admits Returning on a published thrown Dagger and rejects it without Returning.
{
  const dagger: WeaponAttack = {
    id: 'pub-dagger',
    equipmentSourceId: publishedDaggerRecord.id,
    name: 'Dagger',
    group: 'knife',
    weaponCategory: 'simple',
    attackBonus: 14,
    potency: 1,
    damageDice: 1,
    damageDie: 4,
    damageBonus: 3,
    damageType: 'piercing',
    propertyRunes: [],
    isRanged: true,
    rangeIncrementFt: 10,
    reachFt: 5,
    reload: 0,
    loaded: true,
    traits: [...publishedDaggerRecord.t],
  };
  const hero = makeHero(dagger);
  assert.equal(ownedPublishedRangedAuthority(hero, dagger), false);
  assert.equal(
    ownedPublishedRangedAuthority(hero, {
      ...dagger,
      propertyRunes: [weaponPropertyRuneEntry(WEAPON_PROPERTY_RUNE_SPECS.returning)],
    }),
    true
  );
}

console.log('Weapon property runes (Returning, Merciful, Fearsome/Greater, Vitalizing, Wounding, Astral, Flaming, Corrosive, Frost, Thundering, Shock) verified.');
