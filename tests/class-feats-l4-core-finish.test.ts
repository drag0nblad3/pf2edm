import assert from 'node:assert/strict';
import type { CharacterSheet, Combatant, ImportedFeat } from '../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {slotReplacements,planSlotReplacement} from '../src/lib/rules/spellcasting/preparedSlotReplacement';
import {swapSignature,versatileSignatureSwaps} from '../src/lib/rules/spellcasting/bardAcquisition';
import {refreshDailyResources} from '../src/lib/dailyResources';
import {advancementParameterOptions} from '../src/lib/advancementFeatParameters';
import {lookupCompendiumFeat,lookupCompendiumSpell} from '../src/lib/pf2eRulesCompendium';
import {
  CORE_FINISH_FEAT_SPECS,
  ownsCoreFinishFeat,
  farabellusFlipAcBonus,
  inuredToAlchemyStageReduction,
  settleKnockSenseHit,
  brutalCrushStupefiedValue,
  ripAndTearBleedFormula,
  prayerTouchedWeaponBonus,
  undyingConvictionStatusBonus,
  inspiringResilienceBonus,
  strategicReposeDamageType,
  peafowlStanceFreeStepEligible,
  tranceOfCeleritySpeedBonusFt,
  psiStrikesExtraDamage,
} from '../src/lib/rules/integration/classFeatsL4CoreFinish';
import {
  CORE_REST_FEAT_SPECS,
  ownsCoreRestFeat,
  ghostWranglerHasGhostTouch,
  ritualResearcherCircumstanceBonus,
  acceleratingTouchSpeedBonusFt,
  snareSpecialistDailySnares,
  magicalTricksterSneakAttackAllowed,
} from '../src/lib/rules/integration/classFeatsL4CoreRest';
import { hasCondition } from '../src/lib/rules/combat/conditionState';

const makeFeat = (spec: { id: string; name: string; level: number }): ImportedFeat => ({
  id: spec.id,
  name: spec.name,
  category: 'Class',
  level: spec.level,
  publishedFeatSourceId: spec.id,
  summary: '',
  ruleStatus: 'resolved',
});

const actor = (overrides: Partial<Combatant>): Combatant =>
  ({
    id: 'pc1',
    name: 'Hero',
    side: 'pc',
    className: 'Fighter',
    level: 4,
    x: 1,
    y: 1,
    zFt: 0,
    maxHp: 40,
    currentHp: 40,
    tempHp: 0,
    ac: 20,
    speedFt: 25,
    saves: { fortitude: 8, reflex: 8, will: 8 },
    perception: 8,
    spellDC: 20,
    actionsRemaining: 3,
    reactionAvailable: true,
    conditions: [],
    weapons: [],
    feats: [],
    traits: [],
    ...overrides,
  }) as Combatant;

// Verify exact ownership across all 49 core-finish specs + 48 core-rest specs (97 feats total)
for (const [key, spec] of Object.entries(CORE_FINISH_FEAT_SPECS)) {
  const pc = actor({ className: spec.classes[0], level: Math.max(4, spec.level), feats: [makeFeat(spec)] });
  assert.equal(ownsCoreFinishFeat(pc, key as keyof typeof CORE_FINISH_FEAT_SPECS), true, `Expected ownership for ${key}`);
  assert.equal(ownsCoreFinishFeat({ ...pc, feats: [{ ...makeFeat(spec), publishedFeatSourceId: 'feats:conflict' }] }, key as keyof typeof CORE_FINISH_FEAT_SPECS), false, `Expected conflict rejection for ${key}`);
}
for (const [key, spec] of Object.entries(CORE_REST_FEAT_SPECS)) {
  const pc = actor({ className: spec.classes[0], level: Math.max(4, spec.level), feats: [makeFeat(spec)] });
  assert.equal(ownsCoreRestFeat(pc, key as keyof typeof CORE_REST_FEAT_SPECS), true, `Expected ownership for ${key}`);
  assert.equal(ownsCoreRestFeat({ ...pc, feats: [{ ...makeFeat(spec), publishedFeatSourceId: 'feats:conflict' }] }, key as keyof typeof CORE_REST_FEAT_SPECS), false, `Expected conflict rejection for ${key}`);
}

// Focused behavioral assertions — shared multi-class
const fighter = actor({
  className: 'Fighter',
  feats: [
    makeFeat(CORE_FINISH_FEAT_SPECS.farabellusFlip),
    makeFeat(CORE_FINISH_FEAT_SPECS.inuredToAlchemy),
    makeFeat(CORE_FINISH_FEAT_SPECS.knockSense),
  ],
});
assert.equal(farabellusFlipAcBonus(fighter), 2);
assert.equal(farabellusFlipAcBonus({ ...fighter, reactionAvailable: false }), 0);
assert.equal(inuredToAlchemyStageReduction(fighter, 'criticalSuccess', false), 3);
assert.equal(inuredToAlchemyStageReduction(fighter, 'success', true), 1);
const confusedAlly = actor({ id: 'a1', side: 'pc', conditions: [{ name: 'Confused' }] });
assert.equal(hasCondition(settleKnockSenseHit([fighter, confusedAlly], 'pc1', 'a1')[1], 'Confused'), false);

const druid = actor({ className: 'Druid', level: 12, feats: [makeFeat(CORE_FINISH_FEAT_SPECS.brutalCrush), makeFeat(CORE_FINISH_FEAT_SPECS.ripAndTear)] });
assert.equal(brutalCrushStupefiedValue(druid, 'criticalSuccess'), 3);
assert.equal(ripAndTearBleedFormula(druid), '2d6');

const oracle = actor({ className: 'Oracle', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.prayerTouchedWeapon), makeFeat(CORE_FINISH_FEAT_SPECS.tranceOfCelerity)] });
assert.deepEqual(prayerTouchedWeaponBonus(oracle, true), { dice: '1d6', type: 'vitality' });
assert.equal(tranceOfCeleritySpeedBonusFt(oracle, 3), 15);

const cleric = actor({ className: 'Cleric', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.undyingConviction)] });
const undeadAlly = actor({ id: 'u1', side: 'pc', x: 3, y: 1 });
assert.equal(undyingConvictionStatusBonus([cleric, undeadAlly], undeadAlly), 2);

const bard = actor({ className: 'Bard', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.inspiringResilience), makeFeat(CORE_REST_FEAT_SPECS.ritualResearcher), makeFeat(CORE_REST_FEAT_SPECS.bestialSnarling)] });
assert.equal(inspiringResilienceBonus([bard, undeadAlly], undeadAlly, true), 2);
assert.equal(ritualResearcherCircumstanceBonus(bard), 2);
const foe = actor({ id: 'e1', side: 'enemy', className: '', x: 2, y: 1, saves: { fortitude: 8, reflex: 8, will: 8 }, weaknesses: [{ type: 'area', value: 5 }] });

// Investigator
const inv = actor({ className: 'Investigator', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.strategicAssessment), makeFeat(CORE_FINISH_FEAT_SPECS.strategicRepose)] });
assert.equal(strategicReposeDamageType(inv, true), 'vitality');

// Monk
const monk = actor({ className: 'Monk', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.peafowlStance)] });
assert.equal(peafowlStanceFreeStepEligible(monk, true), true);

// Psychic
const psychic = actor({ className: 'Psychic', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.psiStrikes), makeFeat(CORE_FINISH_FEAT_SPECS.violentUnleash)] });
assert.deepEqual(psiStrikesExtraDamage(psychic, true), { dice: '1d6', type: 'force' });

// Wizard
const wizard = actor({ className: 'Wizard', feats: [makeFeat(CORE_FINISH_FEAT_SPECS.elementalDefense), makeFeat(CORE_FINISH_FEAT_SPECS.spellProtectionArray)] });

// Sorcerer
const sorc = actor({ className: 'Sorcerer', level: 5, feats: [makeFeat(CORE_FINISH_FEAT_SPECS.divineEvolution)] });

// Core-rest behavioral spot checks
const alch = actor({ className: 'Alchemist', feats: [makeFeat(CORE_REST_FEAT_SPECS.tenaciousToxins)] });
assert.equal(ghostWranglerHasGhostTouch(actor({ className: 'Barbarian', feats: [makeFeat(CORE_REST_FEAT_SPECS.ghostWrangler)] })), true);
assert.equal(acceleratingTouchSpeedBonusFt(actor({ className: 'Champion', feats: [makeFeat(CORE_REST_FEAT_SPECS.acceleratingTouch)] })), 10);
assert.equal(snareSpecialistDailySnares(actor({ className: 'Ranger', feats: [makeFeat(CORE_REST_FEAT_SPECS.snareSpecialist)] }), 4), 4);
const rogue = actor({ className: 'Rogue', feats: [makeFeat(CORE_REST_FEAT_SPECS.predictable), makeFeat(CORE_REST_FEAT_SPECS.magicalTrickster)] });
assert.equal(magicalTricksterSneakAttackAllowed(rogue, true), true);

// Feats that change spell slots: an extra restricted slot, one slot swapped in
// ten minutes, and one signature spell changed at daily preparations.
{
  const own=(pc:CharacterSheet,name:string,sourceId:string,extra?:string):CharacterSheet=>({...pc,feats:[...pc.feats,{id:'slot-feat',name,category:'Class',level:4,slot:'Level 4 class feat',summary:'',ruleStatus:'resolved',publishedFeatSourceId:sourceId,...(extra?{extra}:{})}]});
  const base=buildCharacterSheetFromDraft(createRecommendedDraft('Sorcerer',4));
  const pool=base.spellcasters[0],divine:CharacterSheet=own({...base,spellcasters:[{...pool,tradition:'divine'}]},'Divine Evolution','feats:WHOCaVobY7N3UTtA');
  const top=Math.max(...Object.entries(pool.slotsMax).filter(([,n])=>n>0).map(([r])=>Number(r)));
  const extras=(pc:CharacterSheet)=>buildCastOptions(pc).filter(o=>o.extraSlotSource);
  assert.deepEqual(extras(divine).map(o=>[o.spell.name,o.spell.rank,o.usable]),[['Heal',top,true],['Harm',top,true]]);
  assert.equal(extras({...divine,feats:base.feats}).length,0);
  assert.equal(extras({...divine,spellcasters:[{...pool,tradition:'primal'}]}).length,0,'the bloodline tradition must match the feat');
  const cast=planCastResources(divine,{actorId:divine.id,optionKey:extras(divine)[0].key,rank:top});
  assert.ok(cast.ok);assert.equal(cast.resources.spellcasters,undefined,'ordinary slots are untouched');
  const spent={...divine,daily:cast.resources.daily};
  assert.ok(extras(spent).every(o=>!o.usable),'Heal and Harm share the one slot');
  assert.equal(planCastResources(spent,{actorId:divine.id,optionKey:extras(divine)[1].key,rank:top}).ok,false);
  assert.ok(extras({...spent,daily:refreshDailyResources(spent,spent.daily)}).every(o=>o.usable),'daily preparations restore it');

  const druid=own(buildCharacterSheetFromDraft(createRecommendedDraft('Druid',4)),'Elemental Summons','feats:011wnYpjIwCEzFtl');
  const swaps=slotReplacements(druid);
  assert.ok(swaps.length&&swaps.every(s=>s.rank>=2&&s.choices.join()==='Summon Elemental'),'only slots of its own rank or higher');
  const swapped=planSlotReplacement(druid,{...swaps[0],newName:'Summon Elemental'},true)!;
  assert.ok(buildCastOptions({...druid,spellcasters:swapped}).some(o=>o.spell.name==='Summon Elemental'&&o.defaultRank===swaps[0].rank&&o.usable));
  assert.equal(slotReplacements({...druid,feats:druid.feats.slice(0,-1)}).length,0);

  const witchBase=buildCharacterSheetFromDraft(createRecommendedDraft('Witch',4)),tradition=witchBase.spellcasters[0].tradition;
  const rites=lookupCompendiumFeat('Rites of Convocation')!,options=advancementParameterOptions(witchBase,rites)!.options;
  assert.ok(options.length&&options.every(n=>{const s=lookupCompendiumSpell(n)!;return s.t.includes('summon')&&s.tr.includes(tradition);}));
  const chosen=options.find(n=>lookupCompendiumSpell(n)!.r<=2)!,witch=own(witchBase,'Rites of Convocation','feats:j01dM0ZAC7KzShx0',chosen);
  assert.ok(slotReplacements(witch).every(s=>s.choices.join()===chosen)&&slotReplacements(witch).length>0);
  assert.equal(slotReplacements(own(witchBase,'Rites of Convocation','feats:j01dM0ZAC7KzShx0')).length,0,'an unrecorded choice offers nothing');

  const bard=own(buildCharacterSheetFromDraft(createRecommendedDraft('Bard',4)),'Versatile Signature','feats:toFhkS9QbObxg6cp'),songs=bard.spellcasters[0];
  const first=songs.spells.find(s=>s.rank===1&&!s.isCantrip&&!s.isFocus)!,held={...songs,signatureSpells:[first.name]},changes=versatileSignatureSwaps(bard,held);
  assert.ok(changes.length&&changes.every(c=>c.from===first.name&&c.rank===1&&c.to!==first.name));
  assert.deepEqual(swapSignature(held,changes[0]),[changes[0].to]);assert.deepEqual(swapSignature(held,undefined),[first.name]);
  assert.equal(versatileSignatureSwaps({...bard,feats:[]},held).length,0);
}

console.log(`Core finish L1-L4 class feats passed (${Object.keys(CORE_FINISH_FEAT_SPECS).length + Object.keys(CORE_REST_FEAT_SPECS).length} feats).`);
