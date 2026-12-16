import {authoredSkillModifiers,authoredDegreeAdjustments} from '../src/lib/rules/exploration/authoredSkillActions';
import type {ExplorationHotspot,ImportedFeat} from '../src/types/pf2e';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {dedicationCantripChoices} from '../src/lib/archetypeDedications';
import { DEDICATIONS, findDedication } from '../src/data/archetypes/dedications';
import { SPELL_POOL_BY_TRADITION, auditDraftArchetypes, buildCharacterSheetFromDraft, createRecommendedDraft, type CharacterBuilderDraft } from '../src/lib/pf2eBuilderData';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { ensureDailyResources, refreshDailyResources, setPreparedInWilderness, spendArchetypeItem, vialMax } from '../src/lib/dailyResources';
import { dedicationRageAcModifier, medicHealingBonus, medicImmunityOverrideAvailable, spendMedicImmunityOverride, withMarshalAura, hasSurpriseAttack, hasHuntPrey, rageInstinctText, hasPanache, stylishCombatantBonus, panacheSpeed, hasDedicationBlast, elementalBlastDice, impulseAttackModifier } from '../src/lib/rules/integration/dedicationCombatEffects';
import { surpriseAttackApplies,strikeLethality } from '../src/lib/rules/combat/statistics';
import { blastDamageDice, knownKineticElements, panacheSpeedBonus, rageDamageProfile, stylishBonus, swashbucklerBravado } from '../src/lib/playerRules';
import { combatStatusBonus } from '../src/lib/rules/integration/combatConditionModifiers';
import type { Combatant } from '../src/types/pf2e';
import {archetypeArmorRanks,sentinelArmorRanks} from '../src/lib/reviewedArmorRanks';
import {settleNightlyVitality} from '../src/lib/rules/integration/sessionVitality';
import {nightlyArmorOption,advanceVerifiedArmor} from '../src/lib/inventoryArmor';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
export function runArchetypeRuntimeCases(build:(cls:string,level:number,patch:Partial<CharacterBuilderDraft>,boostsFor?:string[])=>ReturnType<typeof buildCharacterSheetFromDraft>){
// Shared Recall Knowledge rules must work outside combat, with the exact
// acquired root and feat, the authored creature action and explicit traits.
{
  const feat=(name:string,publishedFeatSourceId:string,level:number,category:'Archetype'|'Skill'='Archetype')=>
    ({name,publishedFeatSourceId,level,category} as ImportedFeat);
  const lastwall=feat('Lastwall Sentry Dedication','feats:bWYnjNa2RknMoibg',2);
  const familiar=feat('Familiar Foe','feats:0UzxiSrTfVs0jvBa',4,'Skill');
  const spirit=feat('Spirit Warrior Dedication','feats:lxfVXvlOK8id3MqA',2);
  const oath=feat('Tricksterbane Oath','feats:VT94b8incDrn91ga',4);
  const base=build('Fighter',4,{});
  const actor={...base,level:4,feats:[lastwall,familiar,spirit,oath],
    skills:{...base.skills,religion:{...base.skills.religion,profRank:4 as const}}};
  const hotspot=(targetTraits:string[],checkAction:ExplorationHotspot['checkAction']='recall-knowledge-creature')=>
    ({checkAction,targetTraits,skill:'religion',isSecret:true,outcomes:{}} as ExplorationHotspot);
  const bonuses=(h:ExplorationHotspot,a=actor)=>authoredSkillModifiers(h,a,'religion')
    .filter(m=>[familiar.publishedFeatSourceId,oath.publishedFeatSourceId].includes(m.source));
  const degrees=(h:ExplorationHotspot,a=actor)=>authoredDegreeAdjustments(h,a,'religion')
    .filter(m=>m.source===familiar.publishedFeatSourceId);
  assert.deepEqual(bonuses(hotspot(['undead'])),[{source:familiar.publishedFeatSourceId,type:'circumstance',value:1}]);
  assert.deepEqual(degrees(hotspot([' Undead '])),[{source:familiar.publishedFeatSourceId,from:'criticalFailure',to:'failure'}]);
  assert.deepEqual(bonuses(hotspot(['shapechanger'])),[{source:oath.publishedFeatSourceId,type:'circumstance',value:2}]);
  assert.equal(bonuses(hotspot(['undead','shapechanger'])).length,2,'typed stack receives both candidates');
  assert.deepEqual(degrees(hotspot(['shapechanger'])),[]);
  assert.deepEqual(bonuses(hotspot([])),[]);
  assert.deepEqual(bonuses(hotspot(['undead'],'recall-knowledge-ancient-history')),[]);
  assert.deepEqual(degrees(hotspot(['undead'],'recall-knowledge-ancient-history')),[]);
  assert.deepEqual(bonuses(hotspot(['undead','shapechanger']),{...actor,feats:[familiar,oath]}),[]);
  assert.deepEqual(degrees(hotspot(['undead']),{...actor,feats:[familiar]}),[]);
  assert.deepEqual(bonuses(hotspot(['undead','shapechanger']),{...actor,level:3}),[]);
  assert.deepEqual(degrees(hotspot(['undead']),{...actor,level:3}),[]);
  assert.deepEqual(bonuses(hotspot(['undead']),{...actor,feats:[lastwall,{...familiar,publishedFeatSourceId:'feats:forged'}]}),[]);
  assert.deepEqual(bonuses(hotspot(['undead']),{...actor,feats:[lastwall,familiar,familiar]}),[]);
  assert.equal(authoredSkillModifiers(hotspot(['undead']),actor,'athletics').some(m=>m.source===familiar.publishedFeatSourceId),false);
}

// Daily items: Alchemist Dedication vials, Herbalist, Poisoner, Talisman Dabbler, Snarecrafter.
{
  const alch = build('Fighter', 2, { freeArchetypeFeats: ['Alchemist Dedication'] });
  assert.equal(vialMax(alch), 4);
  assert.deepEqual(ensureDailyResources(alch).vials, { current: 4, max: 4 });
  // Daily items only: several dedications at once (the builder's dedication lock would stop
  // this), so the feats are attached directly as an imported sheet would carry them.
  const items = build('Fighter', 8, { level: 8, trainedSkills: ['crafting', 'nature'] });
  const owned = ['Herbalist Dedication', 'Medic Dedication', 'Poisoner Dedication', 'Talisman Dabbler Dedication', 'Snarecrafter Dedication']
    .map((name) => ({ ...items.feats[0], id: 'fixture-' + name, name, category: 'Archetype' as const }));
  const pc = { ...items, feats: [...items.feats, ...owned],
    skills: { ...items.skills, crafting: { ...items.skills.crafting, profRank: 6 as const } } };
  const d = ensureDailyResources(pc);
  const byKey = Object.fromEntries((d.archetypeItems ?? []).map((i) => [i.key, i]));
  assert.equal(byKey['herbal-items'].max, 4);
  assert.equal(byKey['poisons'].max, 4);
  assert.equal(byKey['talismans'].max, 2);
  assert.equal(byKey['snares'].max, 6, 'master Crafting');
  const spent = spendArchetypeItem(d, 'poisons')!;
  assert.equal(spent.archetypeItems!.find((i) => i.key === 'poisons')!.current, 3);
  assert.equal(refreshDailyResources(pc, spent).archetypeItems!.find((i) => i.key === 'poisons')!.current, 4);
  const town = setPreparedInWilderness(pc, d, false);
  assert.equal(town.archetypeItems!.find((i) => i.key === 'herbal-items')!.max, 2);
}

// Combat: Rage AC, Medic, Marshal's aura.
{
  const raging = { conditions: [{ name: 'Raging' as const }], className: 'Fighter', feats: [{ name: 'Barbarian Dedication' }] } as unknown as Combatant;
  assert.equal(dedicationRageAcModifier(raging).value, -1);
  assert.equal(dedicationRageAcModifier({ ...raging, className: 'Barbarian' }).value, 0);
  assert.equal(dedicationRageAcModifier({ ...raging, conditions: [] }).value, 0);
  const medic = { level:2, feats: [{ name: 'Medic Dedication',category:'Archetype',level:2,publishedFeatSourceId:'feats:MJg24e9fJd7OASvF' }], skillRanks: { medicine: 4 }, daily: {} } as unknown as Combatant;
  assert.deepEqual([15, 20, 30, 40].map((dc) => medicHealingBonus(medic, dc)), [0, 5, 10, 15]);
  assert.equal(medicImmunityOverrideAvailable(medic), true);
  const used = spendMedicImmunityOverride(medic);
  assert.equal(medicImmunityOverrideAvailable(used), false);
  assert.equal(medicImmunityOverrideAvailable({ ...used, medicOverrideUsedThisEncounter: false, skillRanks: { medicine: 6 } }), false, 'unknown elapsed time cannot reset hourly use');
  assert.equal(medicImmunityOverrideAvailable({ ...used, medicOverrideUsedThisEncounter: false }), false, 'daily at expert');
  const marshal = { id: 'm', side: 'pc', defeated: false, conditions: [], feats: [{ name: 'Marshal Dedication' }] } as unknown as Combatant;
  const ally = { id: 'a', side: 'pc', defeated: false, conditions: [], feats: [] } as unknown as Combatant;
  const near = withMarshalAura(ally, [marshal, ally], () => true);
  assert.equal(combatStatusBonus(near, 'save-fear'), 1);
  assert.equal(combatStatusBonus(near, 'attack'), 0);
  assert.equal(combatStatusBonus(withMarshalAura(ally, [marshal, ally], () => false), 'save-fear'), 0);
  assert.equal(combatStatusBonus(withMarshalAura(marshal, [marshal], () => false), 'save-fear'), 1, 'the marshal is in their own aura');
}

// Combat: class features granted by a dedication run through the same rules as the class's.
{
  const feats = (...names: string[]) => names.map((name) => ({ name }));
  const pc = (className: string, names: string[], extra: Record<string, unknown> = {}) =>
    ({ id: 'p', side: 'pc', level: 6, className, conditions: [], feats: feats(...names), ...extra }) as unknown as Combatant;

  // Surprise Attack (Rogue Dedication).
  const foe = { id: 'f', side: 'enemy', firstRoundActive: true, firstTurnStarted: false, conditions: [] } as unknown as Combatant;
  const sneaky = pc('Fighter', ['Rogue Dedication', 'Surprise Attack'], { firstRoundActive: true, initiativeStatistic: 'stealth' });
  assert.equal(hasSurpriseAttack(sneaky), true);
  assert.equal(surpriseAttackApplies(sneaky, foe), true);
  assert.equal(surpriseAttackApplies(pc('Fighter', [], { firstRoundActive: true, initiativeStatistic: 'stealth' }), foe), false);

  // Hunt Prey (Ranger and Bounty Hunter Dedications).
  assert.equal(hasHuntPrey(pc('Wizard', ['Bounty Hunter Dedication', 'Hunt Prey'])), true);
  assert.equal(hasHuntPrey(pc('Wizard', [])), false);

  // Dedication Rage: instinct abilities don't apply, so the damage stays +2.
  const furyText = { playerSubclass: 'Fury Instinct' };
  assert.equal(rageInstinctText(pc('Fighter', ['Barbarian Dedication'], furyText)), '');
  assert.equal(rageDamageProfile(6, rageInstinctText(pc('Fighter', ['Barbarian Dedication'], furyText)), false).damage, 2);
  assert.ok(rageInstinctText(pc('Barbarian', [], furyText)).includes('Fury'));

  // Swashbuckler Dedication: panache through bravado, Stylish Combatant +1, +5 ft speed with panache.
  const dedSwash = pc('Fighter', ['Swashbuckler Dedication', 'Panache', 'Stylish Combatant'], { level: 12, playerSpecials: ['Style: Fencer'] });
  assert.equal(hasPanache(dedSwash), true);
  assert.equal(swashbucklerBravado(dedSwash as never, 'feint'), true, 'fencer style feint is bravado');
  assert.equal(swashbucklerBravado(dedSwash as never, 'tumble-through'), true);
  assert.equal(stylishCombatantBonus(dedSwash, stylishBonus), 1);
  assert.equal(panacheSpeed(dedSwash, panacheSpeedBonus), 5);
  const classSwash = pc('Swashbuckler', [], { level: 12 });
  assert.equal(stylishCombatantBonus(classSwash, stylishBonus), 2);
  assert.equal(panacheSpeed(classSwash, panacheSpeedBonus), panacheSpeedBonus(12));
  assert.equal(swashbucklerBravado(pc('Fighter', [], { playerSpecials: ['Style: Fencer'] }) as never, 'feint'), false);

  // Kineticist Dedication: trained impulse attack (level + 2 + Con), 1 die plus Improved Elemental Blast.
  const dedKin = pc('Fighter', ['Kineticist Dedication', 'Elemental Blast'], { level: 8, conMod: 3, classDC: 26 });
  assert.equal(hasDedicationBlast(dedKin), true);
  assert.equal(impulseAttackModifier(dedKin), 13);
  assert.equal(elementalBlastDice(dedKin, blastDamageDice), 1);
  assert.equal(elementalBlastDice({ ...dedKin, feats: [...dedKin.feats!, { name: 'Improved Elemental Blast' }] } as Combatant, blastDamageDice), 2);
  const classKin = pc('Kineticist', [], { level: 8, classDC: 26 });
  assert.equal(impulseAttackModifier(classKin), 16);
  assert.equal(elementalBlastDice(classKin, blastDamageDice), blastDamageDice(8));

  // The builder records the dedication's style and element where combat reads them.
  const kin = build('Fighter', 2, { selectedFeats: ['Kineticist Dedication'], dedicationChoices: { 'Kineticist Dedication': { option: 'Fire' } } });
  assert.deepEqual(knownKineticElements(kin.specials ?? []), ['fire']);
  const swash = build('Fighter', 2, { selectedFeats: ['Swashbuckler Dedication'], dedicationChoices: { 'Swashbuckler Dedication': { option: 'Fencer' } } });
  assert.ok((swash.specials ?? []).includes('Style: Fencer'));
}

}
