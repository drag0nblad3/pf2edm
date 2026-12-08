import test from 'node:test';
import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, WeaponAttack } from '../../src/types/pf2e';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../../src/lib/pf2eBuilderData';
import { initialCombatantSnapshot, dispatchCombatAction, graspingReachRequest } from '../../src/lib/rules/integration/basicCombatActions';
import { graspingReachActive, graspingReachWeaponEligible } from '../../src/lib/ancestryFeatEffects';
import { meleeReachFt } from '../../src/lib/rules/combat/sizeEffects';
import { planStrikeDamage } from '../../src/lib/rules/integration/strikeDamage';
import {collectOwnedWeaponSteps,collectOwnedWeaponAdjustments,ownedWeaponReachFloor} from '../../src/lib/rules/integration/weaponStepRules';
import {equipmentModeProfile,GRASPING_REACH_MODE,AGILE_SHIELD_MODE} from '../../src/lib/rules/integration/equipmentModeDefinitions';
import {readEquipmentModeSelection,writeEquipmentModeSelection} from '../../src/lib/rules/integration/equipmentModeState';
import { reconcileReachBoundConditions } from '../../src/lib/rules/combat/conditionState';

const encounter = { id: 'enc-gr', title: 'Arena', gridWidth: 10, gridHeight: 10, ambientLight: 'bright', enemies: [], tiles: [] } as unknown as CombatEncounterData;
const tileMap = new Map<string, GridTile>(Array.from({ length: 100 }, (_, i) => [`${i % 10},${Math.floor(i / 10)}`, { x: i % 10, y: Math.floor(i / 10), terrain: 'open', elevation: 0, cover: 'none' } as GridTile]));
const geo = (turnOwnerId: string) => ({ encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], round: 1, turnOwnerId, defensiveWindows: true } });
const rng = { next: () => 0.5 };

test('Grasping Reach: source-pinned 2H weapon toggle, 10-ft reach, die step reduction, auto-clear and ownership', () => {
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Fighter', 1), ancestryName: 'Leshy', heritageName: 'Vine Leshy', selectedFeats: ['Grasping Reach'], attachCompanion: false });
  const feat = sheet.feats.find((f) => f.name === 'Grasping Reach');
  assert.ok(feat);
  assert.equal(feat.combatActionKey, 'grasping_reach');

  const greatsword = { id: 'gs', name: 'Greatsword', attackBonus: 9, damageDice: 1, damageDie: 12, damageBonus: 3, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: [], propertyRunes: [], handsRequired: 2 } as unknown as WeaponAttack;
  const glaive = { ...greatsword, id: 'glaive', name: 'Glaive', reachFt: 10, traits: ['reach'] } as WeaponAttack;
  const dagger = { ...greatsword, id: 'dag', name: 'Dagger', damageDie: 4, handsRequired: 1 } as WeaponAttack;
  const actor = {
    id: 'comb-pc-lesh1', sourceCharacterId: 'lesh1', name: 'Bramble', side: 'pc', className: 'Fighter', playerAncestry: 'Leshy', playerHeritage: 'Vine Leshy',
    x: 2, y: 2, zFt: 0, level: 1, size: 'Small', actionsRemaining: 3, currentHp: 20, maxHp: 20, tempHp: 0, ac: 18, perception: 6,
    saves: { fortitude: 7, reflex: 6, will: 6 }, conditions: [], weapons: [greatsword, glaive, dagger], heldWeaponHands: { gs: 2 }, freeHands: 0,
    attacksThisTurn: 0, sneakAttackDice: 0, reactionAvailable: true, defeated: false, speedFt: 25, vision: 'low-light', initiative: 14, heroPoints: 0, feats: [feat],
  } as unknown as Combatant;
  const foe = { ...actor, id: 'e1', side: 'enemy' as const, x: 4, feats: [] } as Combatant;

  assert.equal(graspingReachWeaponEligible(actor, greatsword), true);
  assert.equal(graspingReachWeaponEligible(actor, glaive), false);
  assert.equal(graspingReachWeaponEligible(actor, dagger), false);
  assert.equal(equipmentModeProfile(feat.publishedFeatSourceId??feat.sourceLink?.documentId??''),GRASPING_REACH_MODE);
  assert.equal(equipmentModeProfile('feats:unknown'),undefined);
  assert.equal(readEquipmentModeSelection(actor,GRASPING_REACH_MODE),null);
  assert.throws(()=>writeEquipmentModeSelection(actor,GRASPING_REACH_MODE,'  '),/Invalid equipment mode selection/);
  assert.throws(()=>writeEquipmentModeSelection(actor,AGILE_SHIELD_MODE,'gs'),/Invalid equipment mode selection/);

  const on = dispatchCombatAction(initialCombatantSnapshot([actor, foe]), graspingReachRequest('gr-1', actor.id, 'gs'), 0, geo(actor.id), rng);
  assert.equal(on.route.route === 'resolver' && on.route.result.status, 'completed');
  const extended = JSON.parse(JSON.stringify(on.snapshot.state.find((c) => c.id === actor.id)!)) as Combatant;
  assert.equal(extended.actionsRemaining, 2);
  assert.equal(readEquipmentModeSelection(extended,GRASPING_REACH_MODE),'gs');
  assert.equal(readEquipmentModeSelection(extended,AGILE_SHIELD_MODE),null);
  assert.throws(()=>readEquipmentModeSelection({...extended,id:'foreign'},GRASPING_REACH_MODE),/Invalid exclusive source inventory/);
  assert.equal(extended.graspingReachWeaponId,undefined);
  assert.equal(extended.sourceScopedEffects?.length,1);
  assert.equal(extended.sourceScopedEffects?.[0].sourceId,'feats:weYZzyMmlCIC2TZt');
  assert.equal(graspingReachActive({...actor,graspingReachWeaponId:'gs'} as Combatant,greatsword),false);
  assert.equal(graspingReachActive({...extended,sourceScopedEffects:[...extended.sourceScopedEffects!,...extended.sourceScopedEffects!]},greatsword),false);
  assert.equal(graspingReachActive({...extended,feats:[]},greatsword),false);
  assert.equal(graspingReachActive({...extended,feats:extended.feats!.map(f=>({...f,name:'Renamed'}))},greatsword),true);
  assert.equal(graspingReachActive({...extended,feats:extended.feats!.map(f=>({...f,publishedFeatSourceId:'feats:wrong'}))},greatsword),false);
  assert.equal(graspingReachActive({...extended,id:'different'},greatsword),false);
  assert.equal(graspingReachActive(extended, greatsword), true);
  assert.equal(meleeReachFt(extended, greatsword), 10);
  assert.deepEqual(collectOwnedWeaponAdjustments(extended,greatsword),[
    {sourceId:'feats:weYZzyMmlCIC2TZt',dieStep:'downgrade',reachFloorFeet:10}
  ]);
  assert.equal(ownedWeaponReachFloor(extended,glaive),undefined);
  assert.equal(ownedWeaponReachFloor({...extended,feats:[]},greatsword),undefined);
  assert.equal(ownedWeaponReachFloor({...extended,id:'foreign'},greatsword),undefined);
  assert.equal(ownedWeaponReachFloor({...extended,sourceScopedEffects:[...extended.sourceScopedEffects!,...extended.sourceScopedEffects!]},greatsword),undefined);
  assert.equal(meleeReachFt(extended,{reachFt:5,isRanged:false}),5);
  const enlarged={...extended,size:'Large' as const,conditions:[...extended.conditions,
    {name:'Enlarged' as const,sizeChange:{originalSize:'Small' as const,reachBonusFt:5,meleeDamageBonus:2}}]};
  assert.equal(meleeReachFt(enlarged,greatsword),15);
  assert.equal(meleeReachFt(enlarged,glaive),15);
  const shrunken={...extended,size:'Tiny' as const,conditions:[...extended.conditions,
    {name:'Shrunken' as const,sizeChange:{originalSize:'Small' as const,reachBonusFt:0,meleeDamageBonus:0}}]};
  assert.equal(meleeReachFt(shrunken,greatsword),0);
  assert.equal(greatsword.reachFt,5);
  assert.deepEqual(collectOwnedWeaponSteps(extended,foe,greatsword),[
    {id:'feats:weYZzyMmlCIC2TZt/weapon-die-step',priority:0,mode:'downgrade'}
  ]);
  assert.deepEqual(collectOwnedWeaponSteps(extended,foe,glaive),[]);
  assert.equal(planStrikeDamage(extended, foe, greatsword, [extended, foe], 1, false, false, false, {}, (s) => s).baseDmg, 13);

  // Toggling off restores d12 and 5-ft reach.
  const off = dispatchCombatAction(on.snapshot, graspingReachRequest('gr-2', actor.id, 'gs'), on.snapshot.revision, geo(actor.id), rng);
  const normal = off.snapshot.state.find((c) => c.id === actor.id)!;
  assert.equal(meleeReachFt(normal, greatsword), 5);
  assert.equal(planStrikeDamage(normal, foe, greatsword, [normal, foe], 1, false, false, false, {}, (s) => s).baseDmg, 15);

  // Auto-clears on losing 2-hand grip; rejects ineligible weapons and non-Leshy.
  const dropped=reconcileReachBoundConditions([{ ...extended, heldWeaponHands: { gs: 1 } }])[0];
  assert.equal(dropped.sourceScopedEffects?.length,0);
  assert.equal(graspingReachActive({...dropped,heldWeaponHands:{gs:2}},greatsword),false);
  const bad = dispatchCombatAction(initialCombatantSnapshot([actor, foe]), graspingReachRequest('gr-bad', actor.id, 'glaive'), 0, geo(actor.id), rng);
  assert.equal(bad.route.route === 'resolver' && bad.route.result.status, 'rejected');
  const nonLeshy = { ...actor, playerAncestry: 'Human', playerHeritage: 'Versatile Human' };
  const badOwn = dispatchCombatAction(initialCombatantSnapshot([nonLeshy, foe]), graspingReachRequest('gr-own', nonLeshy.id, 'gs'), 0, geo(nonLeshy.id), rng);
  assert.equal(badOwn.route.route === 'resolver' && badOwn.route.result.status, 'rejected');
});
