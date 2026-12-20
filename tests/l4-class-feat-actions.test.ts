import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, ImportedFeat } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import type { GroundGeometry } from '../src/lib/rules/integration/groundMovement';
import {
  L4_CLASS_FEAT_ACTION_SPECS,
  L4_CLASS_FEAT_EFFECT,
  applyL4ClassFeatChange,
  l4ClassFeatRequest,
} from '../src/lib/rules/integration/l4ClassFeatActions';
import { GUARDIAN_FEAT_IDS, isCoveringStanceActive, isHamperingStanceActive } from '../src/lib/rules/integration/guardianFollowups';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { MAGUS_FEAT_IDS } from '../src/lib/rules/integration/magusFollowups';
import { THAUMATURGE_FEAT_IDS } from '../src/lib/rules/integration/thaumaturgeFollowups';
import { CORE_FINISH_FEAT_SPECS } from '../src/lib/rules/integration/classFeatsL4CoreFinish';
import { CORE_REST_FEAT_SPECS } from '../src/lib/rules/integration/classFeatsL4CoreRest';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';
import { exclusiveScopedEffect } from '../src/lib/rules/effects/sourceScopedEffects';
import { getEffectiveSkill } from '../src/lib/rules/combat/statistics';

function makeFeat(id: string, name: string, level = 1): ImportedFeat {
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

function makeTileMap(width = 12, height = 12): Map<string, GridTile> {
  const m = new Map<string, GridTile>();
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      m.set(`${x},${y}`, { x, y, terrain: 'open' });
    }
  }
  return m;
}

function baseActor(overrides: Partial<Combatant>): Combatant {
  return {
    id: 'actor',
    name: 'Hero',
    side: 'pc',
    level: 4,
    className: 'Guardian',
    currentHp: 40,
    maxHp: 40,
    tempHp: 0,
    ac: 20,
    speed: 25,
    x: 2,
    y: 2,
    actionsRemaining: 3,
    reactionAvailable: true,
    defeated: false,
    saves: { fortitude: 10, reflex: 8, will: 8 },
    conditions: [],
    traits: ['human', 'humanoid'],
    abilityMods: { str: 4, dex: 2, con: 3, int: 1, wis: 1, cha: 3 },
    skills: { deception: 9, intimidation: 9, nature: 9, performance: 11 },
    skillRanks: { deception: 2, intimidation: 2, nature: 2, performance: 4 },
    feats: [],
    weapons: [],
    sourceScopedEffects: [],
    ...overrides,
  } as Combatant;
}

const tileMap = makeTileMap();
const encounter: CombatEncounterData = {
  id: 'l4-resolver-test',
  title: 'L4 Test',
  subtitle: 'ActionResolver verification',
  description: 'L1-L4 class feat action tests',
  severity: 'Low',
  xpReward: 0,
  gridWidth: 12,
  gridHeight: 12,
  terrainTiles: [],
  pcSpawns: [{ x: 2, y: 2 }],
  ambientLight: 'bright',
  enemies: [],
};

function makeGeometry(turnOwnerId: string): GroundGeometry {
  return {
    encounter,
    tileMap,
    strike: {
      encounter,
      tileMap,
      lightSources: [],
      darknessZones: [],
      turnOwnerId,
      round: 1,
      nowSeconds: 0,
    },
  };
}

const fixedRandom = { next: () => 0.99 };
const allSpecs = L4_CLASS_FEAT_ACTION_SPECS;
assert.ok(allSpecs.length >= 13, 'expected at least 13 registered L4 class feat actions');

// Helper to run an action through preview + dispatch + replay check
function runAction(
  actor: Combatant,
  others: Combatant[],
  actionId: string,
  targetIds: string[] = [],
  random = fixedRandom,
) {
  const start = initialCombatantSnapshot([actor, ...others]);
  const g = makeGeometry(actor.id);
  const req = l4ClassFeatRequest(`req:${actionId}`, actor.id, actionId, targetIds);
  const preview = previewBasicAction(start, req, g);
  assert.ok(preview.route === 'resolver' && preview.result.allowed, `${actionId} preview denied: ${JSON.stringify(preview)}`);
  const done = dispatchCombatAction(start, req, 0, g, random);
  assert.equal(done.snapshot.receipts[0]?.status, 'completed', `${actionId} did not complete: ${JSON.stringify(done.snapshot.receipts)}`);
  const updatedActor = done.snapshot.state.find((c) => c.id === actor.id)!;
  assert.equal(updatedActor.actionsRemaining, actor.actionsRemaining - 1, `${actionId} should debit exactly 1 action`);
  // Verify receipt replay matches
  const change = done.snapshot.receipts[0]?.changes?.find((c) => c.type === L4_CLASS_FEAT_EFFECT);
  assert.ok(change, `${actionId} should emit a state change receipt`);
  const replayed = applyL4ClassFeatChange(
    start.state.map((c) => (c.id === actor.id ? { ...c, actionsRemaining: c.actionsRemaining - 1 } : c)),
    change,
    g.strike,
  );
  assert.ok(replayed.length === start.state.length, `${actionId} replay failed`);
  return done.snapshot.state;
}

const foe = baseActor({
  id: 'foe',
  name: 'Goblin',
  side: 'enemy',
  x: 3,
  y: 2,
  ac: 18,
  saves: { fortitude: 6, reflex: 6, will: 4 },
  traits: ['goblin', 'humanoid'],
});

const ally = baseActor({
  id: 'ally',
  name: 'Ally',
  side: 'pc',
  x: 2,
  y: 3,
  currentHp: 20,
});

// 1. Guardian: Covering Stance, Hampering Stance, Shielding Taunt, Armored Courage
{
  const guardianFeats = [
    makeFeat(GUARDIAN_FEAT_IDS.coveringStance, 'Covering Stance', 2),
    makeFeat(GUARDIAN_FEAT_IDS.hamperingStance, 'Hampering Stance', 2),
    makeFeat(GUARDIAN_FEAT_IDS.shieldingTaunt, 'Shielding Taunt', 2),
    makeFeat(GUARDIAN_FEAT_IDS.armoredCourage, 'Armored Courage', 4),
  ];
  const guardian = baseActor({
    id: 'guardian',
    className: 'Guardian',
    wornArmorCategory: 'heavy',
    feats: guardianFeats,
    conditions: [{ name: 'Frightened', value: 1 }],
  });
  const s1 = runAction(guardian, [foe, ally], GUARDIAN_FEAT_IDS.coveringStance);
  assert.ok(isCoveringStanceActive(s1.find((c) => c.id === guardian.id)!), 'Covering Stance should be active');

  const s2 = runAction(guardian, [foe, ally], GUARDIAN_FEAT_IDS.hamperingStance);
  assert.ok(isHamperingStanceActive(s2.find((c) => c.id === guardian.id)!), 'Hampering Stance should be active');

  const gSheet = buildCharacterSheetFromDraft(createRecommendedDraft('Guardian', 1));
  const shielded = {
    ...guardian,
    feats: [...gSheet.feats.filter((f) => f.category === 'Feature'), ...guardianFeats],
    shieldHeld: true,
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20, brokenThreshold: 10 },
  } as Combatant;
  const s3 = runAction(shielded, [foe, ally], GUARDIAN_FEAT_IDS.shieldingTaunt, [foe.id]);
  const g3 = s3.find((c) => c.id === shielded.id)!;
  assert.ok(g3.conditions.some((c) => c.name === 'Shield Raised'), 'Shielding Taunt should raise shield');

  const s4 = runAction(guardian, [foe, ally], GUARDIAN_FEAT_IDS.armoredCourage);
  const g4 = s4.find((c) => c.id === guardian.id)!;
  assert.ok(g4.tempHp > 0 || !g4.conditions.some((c) => c.name === 'Frightened'), 'Armored Courage should grant temp HP or reduce Frightened');
}

// 2. Magus: Spell Parry, Running Recharge, Magus's Analysis
{
  const magus = baseActor({
    id: 'magus',
    className: 'Magus',
    freeHands: 1,
    spellstrikeSpent: true,
    feats: [
      makeFeat(MAGUS_FEAT_IDS.spellParry, 'Spell Parry', 2),
      makeFeat(MAGUS_FEAT_IDS.runningRecharge, 'Running Recharge', 4),
      makeFeat(MAGUS_FEAT_IDS.magusAnalysis, "Magus's Analysis", 1),
    ],
  });
  const s1 = runAction(magus, [foe], MAGUS_FEAT_IDS.spellParry);
  assert.ok(getEffectiveAC(s1.find((c) => c.id === magus.id)!, foe, s1, tileMap).ac >= getEffectiveAC(magus, foe, [magus, foe], tileMap).ac);

  const s2 = runAction(magus, [foe], MAGUS_FEAT_IDS.runningRecharge);
  assert.equal(s2.find((c) => c.id === magus.id)!.spellstrikeSpent, false, 'Running Recharge should recharge Spellstrike');

  const s3 = runAction(magus, [foe], MAGUS_FEAT_IDS.magusAnalysis, [foe.id]);
  assert.equal(s3.find((c) => c.id === magus.id)!.spellstrikeSpent, false, "Magus's Analysis should recharge Spellstrike");
}

// 3. Thaumaturge: Divine Disharmony, Root to Life
{
  const thaum = baseActor({
    id: 'thaum',
    className: 'Thaumaturge',
    feats: [
      makeFeat(THAUMATURGE_FEAT_IDS.divineDisharmony, 'Divine Disharmony', 1),
      makeFeat(THAUMATURGE_FEAT_IDS.rootToLife, 'Root to Life', 1),
    ],
  });
  assert.ok(Math.max(getEffectiveSkill(thaum, 'deception'), getEffectiveSkill(thaum, 'intimidation')) > 0);
  const s1 = runAction(thaum, [foe], THAUMATURGE_FEAT_IDS.divineDisharmony, [foe.id]);
  assert.ok(s1.find((c) => c.id === foe.id)!.conditions.some((c) => c.name === 'Off-Guard'), 'Divine Disharmony should apply Off-Guard on high roll');

  const dyingAlly: Combatant = { ...ally, currentHp: 0, conditions: [{ name: 'Dying', value: 1 }] };
  const s2 = runAction(thaum, [dyingAlly], THAUMATURGE_FEAT_IDS.rootToLife, [dyingAlly.id]);
  assert.ok(!s2.find((c) => c.id === dyingAlly.id)!.conditions.some((c) => c.name === 'Dying'), 'Root to Life should remove Dying');
}

// 4. Core L1–L4: Spell Protection Array, Violent Unleash, Leading Dance, Bestial Snarling
{
  const wizard = baseActor({
    id: 'wizard',
    className: 'Wizard',
    feats: [makeFeat(CORE_FINISH_FEAT_SPECS.spellProtectionArray.id, 'Spell Protection Array', 4)],
  });
  const s1 = runAction(wizard, [ally], CORE_FINISH_FEAT_SPECS.spellProtectionArray.id, [ally.id]);
  assert.ok(
    exclusiveScopedEffect(s1.find((c) => c.id === wizard.id)!.sourceScopedEffects ?? [], wizard.id, CORE_FINISH_FEAT_SPECS.spellProtectionArray.id),
    'Spell Protection Array should place scoped effect',
  );

  // Violent Unleash requires active psyche
  const inactivePsychic = baseActor({
    id: 'psychic',
    className: 'Psychic',
    feats: [makeFeat(CORE_FINISH_FEAT_SPECS.violentUnleash.id, 'Violent Unleash', 4)],
    psychicPsyche: { castThisTurn: false, window: false, activeTurns: 0, recoveryTurns: 0 },
  });
  const rejected = dispatchCombatAction(
    initialCombatantSnapshot([inactivePsychic, foe]),
    l4ClassFeatRequest('vu-reject', inactivePsychic.id, CORE_FINISH_FEAT_SPECS.violentUnleash.id),
    0,
    makeGeometry(inactivePsychic.id),
    fixedRandom,
  );
  assert.equal(rejected.snapshot.revision, 0, 'Violent Unleash must reject when psyche is not unleashed');

  const activePsychic = {
    ...inactivePsychic,
    psychicPsyche: { castThisTurn: false, window: false, activeTurns: 2, recoveryTurns: 0 },
    spellcasters: [{ name: 'Psychic', tradition: 'occult', castingType: 'spontaneous', ability: 'int', attackBonus: 10, spellDC: 20, slotsMax: {}, slotsUsed: {}, spells: [] }],
  } as Combatant;
  const s2 = runAction(activePsychic, [foe], CORE_FINISH_FEAT_SPECS.violentUnleash.id, [], { next: () => 0.1 });
  assert.ok(s2.find((c) => c.id === foe.id)!.currentHp < foe.currentHp, 'Violent Unleash should deal damage to nearby foe');

  const swash = baseActor({
    id: 'swash',
    className: 'Swashbuckler',
    feats: [makeFeat(CORE_FINISH_FEAT_SPECS.leadingDance.id, 'Leading Dance', 4)],
  });
  runAction(swash, [foe], CORE_FINISH_FEAT_SPECS.leadingDance.id, [foe.id]);

  const bard = baseActor({
    id: 'bard',
    className: 'Bard',
    feats: [makeFeat(CORE_REST_FEAT_SPECS.bestialSnarling.id, 'Bestial Snarling', 2)],
  });
  const s4 = runAction(bard, [foe], CORE_REST_FEAT_SPECS.bestialSnarling.id, [foe.id]);
  assert.ok(s4.find((c) => c.id === foe.id)!.conditions.some((c) => c.name === 'Frightened'), 'Bestial Snarling should apply Frightened on high roll');
}

// 5. Reject unowned feat
{
  const unowned = baseActor({ id: 'plain', className: 'Fighter', feats: [] });
  const res = dispatchCombatAction(
    initialCombatantSnapshot([unowned, foe]),
    l4ClassFeatRequest('unowned-reject', unowned.id, MAGUS_FEAT_IDS.spellParry),
    0,
    makeGeometry(unowned.id),
    fixedRandom,
  );
  assert.equal(res.snapshot.revision, 0, 'Unowned feat action must be rejected');
}

console.log('L4 class feat ActionResolver actions: 13 actions registered, debited, replayed, and gated.');
