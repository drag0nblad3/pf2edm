/** Level-4 class feats automated through the shared rules code: Twin Parry
 * (resolver action + AC), Far Shot (range increment), Dread Striker (off-guard),
 * Cobra Stance (engine stance) and feat-driven companion maturity. */
import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack, CombatEncounterData } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, dispatchCombatAction, twinParryRequest, equipmentRequest } from '../src/lib/rules/integration/basicCombatActions';
import { classStanceRequest } from '../src/lib/rules/integration/classStanceActions';
import { getEffectiveAC, isOffGuardAgainst, getEffectiveSave } from '../src/lib/rules/combat/statistics';
import { strikeRangeIncrement, twinParryBonus } from '../src/lib/playerRules';
import { applyCombatDamage } from '../src/lib/rules/integration/combatDamage';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';

const feat = (name: string, level = 4) => ({ id: name, name, level, category: 'Class' });
const sword = { id: 'sword', name: 'Shortsword', attackBonus: 9, damageDice: 1, damageDie: 6, damageBonus: 3, damageType: 'piercing',
  isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse'], propertyRunes: [], hands: 1 } as unknown as WeaponAttack;
const mainGauche = { ...sword, id: 'mg', name: 'Main-gauche', traits: ['Agile', 'Parry', 'Disarm'] } as WeaponAttack;
const hero = { id: 'hero', name: 'Hero', side: 'pc', className: 'Fighter', x: 0, y: 0, zFt: 0, level: 4, actionsRemaining: 3, currentHp: 40, maxHp: 40, tempHp: 0,
  ac: 20, saves: { fortitude: 8, reflex: 8, will: 6 }, conditions: [], weapons: [sword, { ...sword, id: 'sword2' }], heldWeaponHands: { sword: 1, sword2: 1 },
  attacksThisTurn: 0, sneakAttackDice: 0, reactionAvailable: true, defeated: false, speedFt: 25, vision: 'normal', initiative: 20,
  feats: [feat('Twin Parry')] } as unknown as Combatant;
const enemy = { ...hero, id: 'enemy', name: 'Enemy', side: 'enemy' as const, x: 1, feats: [], initiative: 10 } as Combatant;
const encounter = { gridWidth: 8, gridHeight: 8, ambientLight: 'bright' } as CombatEncounterData;
const tileMap = new Map();
const geometry = { encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], round: 1, turnOwnerId: 'hero' } };
const rng = { next: () => 0.5 };

// ---- Twin Parry: 1 action, +1 circumstance AC (+2 with a parry weapon), lost with the requirement.
const parried = dispatchCombatAction(initialCombatantSnapshot([hero, enemy]), twinParryRequest('tp-1', 'hero'), 0, geometry, rng);
assert.ok(parried.route.route === 'resolver' && parried.route.result.status === 'completed', JSON.stringify(parried.route));
const parryHero = parried.snapshot.state[0];
assert.equal(parryHero.actionsRemaining, 2);
assert.equal(twinParryBonus(parryHero), 1);
assert.equal(getEffectiveAC(parryHero, enemy, [parryHero, enemy], tileMap).ac, 21);
assert.equal(twinParryBonus({ ...parryHero, weapons: [sword, mainGauche], heldWeaponHands: { sword: 1, mg: 1 } }), 2, 'parry trait upgrades to +2');
const again = previewBasicAction(parried.snapshot, twinParryRequest('tp-2', 'hero'), geometry);
assert.ok(again.route === 'resolver' && !again.result.allowed, 'already parrying');
const oneWeapon = previewBasicAction(initialCombatantSnapshot([{ ...hero, heldWeaponHands: { sword: 1 } }, enemy]), twinParryRequest('tp-3', 'hero'), geometry);
assert.ok(oneWeapon.route === 'resolver' && !oneWeapon.result.allowed, 'needs two melee weapons');
const noFeat = previewBasicAction(initialCombatantSnapshot([{ ...hero, feats: [] }, enemy]), twinParryRequest('tp-4', 'hero'), geometry);
assert.ok(noFeat.route === 'resolver' && !noFeat.result.allowed, 'needs the feat');
// Stowing a weapon ends the parry.
const released = dispatchCombatAction(parried.snapshot, equipmentRequest('tp-stow', 'hero', 'basic:stow', { kind: 'weapon', weaponId: 'sword2' }), parried.snapshot.revision, geometry, rng);
assert.ok(released.route.route === 'resolver' && released.route.result.status === 'completed', JSON.stringify(released.route));
assert.ok(!released.snapshot.state[0].conditions.some(c => c.name === 'Twin Parry'));
assert.equal(classifyImportedFeat('Twin Parry', 'Class', 4).combatActionKey, 'twin_parry');

// ---- Far Shot doubles ranged increments (any source of the feat).
const bow = { ...sword, id: 'bow', name: 'Longbow', isRanged: true, rangeIncrementFt: 100, traits: ['Deadly d10', 'Volley 30 ft'] } as WeaponAttack;
const ranger = { ...hero, className: 'Ranger', weapons: [bow], feats: [feat('Far Shot')] } as Combatant;
assert.equal(strikeRangeIncrement(ranger, bow), 200);
assert.equal(strikeRangeIncrement({ ...ranger, feats: [] }, bow), 100);
assert.equal(strikeRangeIncrement(ranger, sword), undefined, 'melee weapons have no increment');

// ---- Dread Striker: frightened targets are off-guard to your attacks only.
const rogue = { ...hero, className: 'Rogue', feats: [classifyImportedFeat('Dread Striker','Class',4)] } as Combatant;
const scared = { ...enemy, x: 3, conditions: [{ name: 'Frightened', value: 1 }] } as Combatant;
assert.equal(isOffGuardAgainst(scared, rogue, [rogue, scared]).offGuard, true);
assert.equal(isOffGuardAgainst({ ...scared, conditions: [] }, rogue, [rogue, scared]).offGuard, false);
assert.equal(isOffGuardAgainst(scared, { ...rogue, feats: [] }, [rogue, scared]).offGuard, false);

// ---- Cobra Stance through the engine: Fortitude +1 circumstance, poison resistance half level.
const monk = { ...hero, className: 'Monk', weapons: [], heldWeaponHands: {}, wearingArmor: false, feats: [feat('Cobra Stance')] } as unknown as Combatant;
const cobra = dispatchCombatAction(initialCombatantSnapshot([monk, enemy]), classStanceRequest('cobra-1', 'hero', 'Cobra Stance'), 0, geometry, rng);
assert.ok(cobra.route.route === 'resolver' && cobra.route.result.status === 'completed', JSON.stringify(cobra.route));
const cobraMonk = cobra.snapshot.state[0];
assert.equal(getEffectiveSave(cobraMonk, 'fortitude'), 9);
assert.equal(getEffectiveSave(cobraMonk, 'reflex'), 8);
const noRoll = () => { throw Error('unexpected roll'); };
assert.equal(applyCombatDamage([cobraMonk, enemy], { targetId: 'hero', rawDamage: 5, damageType: 'poison' }, 'enemy', noRoll).hpDamage, 3, 'poison resistance 2 at level 4');
assert.equal(applyCombatDamage([monk, enemy], { targetId: 'hero', rawDamage: 5, damageType: 'poison' }, 'enemy', noRoll).hpDamage, 5);

// ---- Companions mature only through a Mature ... Companion feat.
const druidDraft = { ...createRecommendedDraft('Druid', 4), attachCompanion: true, companionKind: 'animal_companion' as const };
const young = buildCharacterSheetFromDraft({ ...druidDraft, selectedFeats: [] });
const matureCompanionPc = buildCharacterSheetFromDraft({ ...druidDraft, selectedFeats: ['Mature Animal Companion (Druid)'] });
const youngPet = young.companions?.find(c => c.kind === 'animal_companion');
const maturePet = matureCompanionPc.companions?.find(c => c.kind === 'animal_companion');
assert.equal(youngPet?.isMature, false, 'no feat, no maturity at level 4');
assert.equal(maturePet?.isMature, true);

console.log('Level-4 class feat regressions passed.');

// ---- Companion maturity everywhere comes only from a feat (Tyler, 2026-12-05).
import { createAnimalCompanion, hasMatureCompanionFeat, rescaleCompanionToLevel } from '../src/lib/pf2eCompanions';
import { createStarterRoster } from '../src/lib/pathbuilderParser';
import { applyPf2eLevelUp } from '../src/lib/campaignEngine';
assert.equal(createAnimalCompanion('Wolf', 8).isMature, false, 'level alone never matures');
assert.equal(hasMatureCompanionFeat([{ name: 'Mature Animal Companion (Ranger)', level: 6 }], 5), false);
assert.equal(hasMatureCompanionFeat([{ name: 'Mature Beastmaster Companion', level: 4 }], 4), true);
assert.equal(rescaleCompanionToLevel(createAnimalCompanion('Wolf', 3), 4, 50, 20).isMature, false);
// Iconic auto level-up: Lini's plan picks Mature Animal Companion (Druid) at 4, so Droogami matures then.
let lini = createStarterRoster().find(pc => pc.name.toLowerCase().startsWith('lini'))!;
while (lini.level < 4) {
  const prev = lini;
  lini = applyPf2eLevelUp({ ...lini, pendingLevelUp: true });
  if (lini.level < 4) assert.equal(lini.companions?.[0].isMature, false, "not mature before the feat");
  assert.ok(lini.level > prev.level);
}
const liniFeat = hasMatureCompanionFeat(lini.feats, 4);
assert.equal(liniFeat, true, 'Lini plan takes Mature Animal Companion (Druid) at 4');
assert.equal(lini.companions?.[0].isMature, liniFeat, 'maturity follows the Mature Animal Companion feat');
// Only the explicit granting feats count; other "companion" feats do not.
import { MATURE_COMPANION_FEATS } from '../src/lib/pf2eCompanions';
import { readFileSync as readArchive } from 'node:fs';
const archiveNames = new Set(['feats-001', 'feats-002', 'feats-003'].flatMap(f => readArchive(`data/pf2e-source/${f}.jsonl`, 'utf8').trim().split('\n').map(l => (JSON.parse(l).name as string).toLowerCase())));
for (const name of MATURE_COMPANION_FEATS) if (name !== 'mature animal companion') assert.ok(archiveNames.has(name), name + ' is in the archive');
assert.equal(hasMatureCompanionFeat([{ name: 'Loyal Warhorse', level: 6 }], 6), true);
assert.equal(hasMatureCompanionFeat([{ name: 'Incredible Companion (Druid)', level: 8 }], 8), false);
