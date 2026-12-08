import test from 'node:test';
import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack } from '../../src/types/pf2e';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../../src/lib/pf2eBuilderData';
import { titanSlingerApplies } from '../../src/lib/ancestryFeatEffects';
import { planStrikeDamage } from '../../src/lib/rules/integration/strikeDamage';
import {collectOwnedWeaponSteps,collectOwnedWeaponAdjustments,TITAN_SLINGER_SOURCE} from '../../src/lib/rules/integration/weaponStepRules';

const sling = { id: 'sling', name: 'Sling', attackBonus: 7, damageDice: 1, damageDie: 6, damageBonus: 0, damageType: 'bludgeoning', isRanged: true, rangeIncrementFt: 50, reload: 1, traits: ['propulsive'], propertyRunes: [], handsRequired: 1, group: 'sling' } as unknown as WeaponAttack;
const bow = { ...sling, id: 'bow', name: 'Shortbow', damageType: 'piercing', group: 'bow' } as WeaponAttack;

test('Titan Slinger: source-pinned sling damage die upgrade vs Large+ targets, ownership and persistence', () => {
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Ranger', 1), ancestryName: 'Halfling', heritageName: 'Wildwood Halfling', selectedFeats: ['Titan Slinger'], attachCompanion: false });
  const feat = sheet.feats.find((f) => f.name === 'Titan Slinger');
  assert.ok(feat);

  const actor = {
    id: 'comb-pc-half1', sourceCharacterId: 'half1', name: 'Pip', side: 'pc', className: 'Ranger', playerAncestry: 'Halfling', playerHeritage: 'Wildwood Halfling',
    x: 0, y: 0, zFt: 0, level: 1, size: 'Small', actionsRemaining: 3, currentHp: 18, maxHp: 18, tempHp: 0, ac: 18, perception: 7,
    saves: { fortitude: 6, reflex: 8, will: 6 }, conditions: [], weapons: [sling, bow], heldWeaponHands: { sling: 1 }, attacksThisTurn: 0,
    sneakAttackDice: 0, reactionAvailable: true, defeated: false, speedFt: 25, vision: 'normal', initiative: 15, heroPoints: 0, feats: [feat],
  } as unknown as Combatant;
  const ogre = { ...actor, id: 'e-ogre', side: 'enemy' as const, size: 'Large' as const, x: 4, feats: [] } as Combatant;
  const giant = { ...ogre, id: 'e-giant', size: 'Huge' as const } as Combatant;
  const bandit = { ...ogre, id: 'e-bandit', size: 'Medium' as const } as Combatant;

  assert.equal(titanSlingerApplies(actor, ogre, sling), true);
  assert.deepEqual(collectOwnedWeaponAdjustments(actor,sling),[]);
  assert.deepEqual(collectOwnedWeaponAdjustments(actor,sling,ogre),[
    {sourceId:TITAN_SLINGER_SOURCE,dieStep:'upgrade'}
  ]);
  assert.equal(titanSlingerApplies({...actor,feats:[{...feat,name:'Renamed'}]},ogre,sling),true);
  assert.equal(titanSlingerApplies({...actor,feats:[{...feat,publishedFeatSourceId:'feats:wrong'}]},ogre,sling),false);
  assert.equal(titanSlingerApplies({...actor,feats:[{...feat,slot:undefined}]},ogre,sling),false);
  assert.deepEqual(collectOwnedWeaponSteps({...actor,feats:[feat,feat]},ogre,sling),[
    {id:TITAN_SLINGER_SOURCE+'/weapon-die-step',priority:0,mode:'upgrade'}
  ]);
  assert.equal(titanSlingerApplies(actor, giant, sling), true);
  assert.equal(titanSlingerApplies(actor, bandit, sling), false);
  assert.equal(titanSlingerApplies(actor, ogre, bow), false);
  assert.equal(titanSlingerApplies({ ...actor, playerAncestry: 'Human', playerHeritage: 'Versatile Human' }, ogre, sling), false);

  const dmgLarge = planStrikeDamage(actor, ogre, sling, [actor, ogre], 1, false, false, false, {}, (sides) => sides);
  const dmgMedium = planStrikeDamage(actor, bandit, sling, [actor, bandit], 1, false, false, false, {}, (sides) => sides);
  assert.equal(dmgLarge.baseDmg, 8);
  assert.equal(dmgMedium.baseDmg, 6);
  const opposed=planStrikeDamage(actor,ogre,sling,[actor,ogre],1,false,false,false,
    {diceOverrides:[{id:'fixture:opposed',priority:0,mode:'downgrade'}]},sides=>sides);
  assert.equal(opposed.baseDmg,6);
  assert.equal(sling.damageDie,6);
  assert.equal(actor.actionsRemaining, 3);

  const restored = JSON.parse(JSON.stringify(actor)) as Combatant;
  assert.equal(titanSlingerApplies(restored, ogre, sling), true);
});
