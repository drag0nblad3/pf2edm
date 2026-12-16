import {authoredSkillModifiers} from '../src/lib/rules/exploration/authoredSkillActions';
import {archetypeCheckModifiers,archetypeSocialCheckModifiers} from '../src/lib/rules/imports/archetypeGrants';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import type {ExplorationHotspot} from '../src/types/pf2e';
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
// Source-scoped archetype check contributions: shared authored checks and
// save candidates, not global changes to the stored character statistics.
{
 const sheet=build('Fighter',4,{});
 const row=(name:string,level:number,id:string)=>{
  const f=classifyImportedFeat(name,'Archetype',level);
  assert.equal(f.publishedFeatSourceId,id,name);
  return {...f,slot:'Free Archetype '+level};
 };
 const vampire=row('Vampire Dedication',2,'feats:I5hzE0XT2BsjatS3');
 const charm=row('Manipulative Charm',4,'feats:lkLwEfc3ZhLJSkVr');
 const actor={...sheet,feats:[vampire,charm]};
 const owner={...actor,side:'pc' as const};
 const hot:ExplorationHotspot={id:'charm-lie',label:'Lie to a humanoid',description:'Speak to a guard',checkAction:'lie',skill:'deception',targetTraits:['humanoid'],dc:18,outcomes:{success:'Convinced',failure:'Suspicious'}};
 const mod={source:charm.publishedFeatSourceId,type:'circumstance',value:1};
 assert.deepEqual(archetypeSocialCheckModifiers(owner,'lie','deception',['humanoid']),[mod]);
 assert.deepEqual(archetypeSocialCheckModifiers(owner,'gather-information','diplomacy',['HUMANOID']),[mod]);
 assert.deepEqual(archetypeSocialCheckModifiers(owner,'make-impression-noble','diplomacy',['humanoid']),[mod]);
 assert.deepEqual(archetypeSocialCheckModifiers(owner,'lie','diplomacy',['humanoid']),[]);
 assert.deepEqual(archetypeSocialCheckModifiers(owner,'request','diplomacy',['humanoid']),[]);
 assert.deepEqual(archetypeSocialCheckModifiers(owner,'lie','deception',['beast']),[]);
 assert.deepEqual(archetypeSocialCheckModifiers(owner,'lie','deception',undefined),[]);
 assert.deepEqual(archetypeSocialCheckModifiers({...owner,feats:[charm]},'lie','deception',['humanoid']),[]);
 assert.deepEqual(archetypeSocialCheckModifiers({...owner,level:3},'lie','deception',['humanoid']),[]);
 assert.ok(authoredSkillModifiers(hot,actor,'deception').some(m=>m.source===charm.publishedFeatSourceId&&m.value===1));
 assert.ok(authoredSkillModifiers({...hot,checkAction:'make-impression-negotiation',skill:'diplomacy'},actor,'diplomacy').some(m=>m.source===charm.publishedFeatSourceId));
 assert.ok(!authoredSkillModifiers({...hot,targetTraits:['beast']},actor,'deception').some(m=>m.source===charm.publishedFeatSourceId));
 const hellknight=row('Hellknight Dedication',2,'feats:qhs0mWbaLKsdckZX');
 const ardent=row('Ardent Armiger',4,'feats:iKOcwFCbNX1a2OFT');
 const magic=row('Magic Warrior Dedication',2,'feats:5FOqVC9Q0eEKEf3w');
 const saves={side:'pc' as const,level:4,feats:[hellknight,ardent,magic]};
 const saveMod=(id:string)=>({source:id,type:'circumstance',value:1});
 assert.deepEqual(archetypeCheckModifiers(saves,'effect-save',{inflicts:['Controlled','Frightened']}),[saveMod('feats:iKOcwFCbNX1a2OFT')]);
 assert.deepEqual(archetypeCheckModifiers(saves,'effect-save',{effect:['fear','mental']}),[]);
 assert.deepEqual(archetypeCheckModifiers(saves,'effect-save',{effect:['divination']}),[saveMod('feats:5FOqVC9Q0eEKEf3w')]);
 assert.deepEqual(archetypeCheckModifiers({...saves,feats:[ardent]},'effect-save',{inflicts:['controlled']}),[]);
 assert.deepEqual(archetypeCheckModifiers({...saves,level:3},'effect-save',{inflicts:['frightened']}),[]);
 assert.deepEqual(archetypeCheckModifiers({...saves,feats:[{...magic,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]},'effect-save',{effect:['divination']}),[]);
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
