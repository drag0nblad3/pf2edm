import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DEDICATIONS, findDedication } from '../src/data/archetypes/dedications';
import { auditDraftArchetypes, buildCharacterSheetFromDraft, createRecommendedDraft, type CharacterBuilderDraft } from '../src/lib/pf2eBuilderData';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { ensureDailyResources, refreshDailyResources, setPreparedInWilderness, spendArchetypeItem, vialMax } from '../src/lib/dailyResources';
import { dedicationRageAcModifier, medicHealingBonus, medicImmunityOverrideAvailable, spendMedicImmunityOverride, withMarshalAura, hasSurpriseAttack, hasHuntPrey, rageInstinctText, hasPanache, stylishCombatantBonus, panacheSpeed, hasDedicationBlast, elementalBlastDice, impulseAttackModifier } from '../src/lib/rules/integration/dedicationCombatEffects';
import { surpriseAttackApplies } from '../src/lib/rules/combat/statistics';
import { blastDamageDice, knownKineticElements, panacheSpeedBonus, rageDamageProfile, stylishBonus, swashbucklerBravado } from '../src/lib/playerRules';
import { combatStatusBonus } from '../src/lib/rules/integration/combatConditionModifiers';
import type { Combatant,ImportedFeat,SpellcasterProfile } from '../src/types/pf2e';
import {reviewedArchetypeSlots,archetypeSpellChoices,acquireArchetypeSpell} from '../src/lib/rules/spellcasting/archetypeSlots';
import {dedicationAttackCantrips} from '../src/lib/archetypeDedications';
import {buildCastOptions} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {lookupCompendiumSpell} from '../src/lib/pf2eRulesCompendium';
import {collectActionGrants} from '../src/lib/rules/imports/actionGrants';
import {sneakAttackProfile} from '../src/lib/rules/integration/sneakAttack';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {ownedMaximumHpBonus,ownedMaximumHpDelta} from '../src/lib/rules/imports/ownedVitalityRuntime';

// ---------------------------------------------------------------- Data vs the Foundry archive
const archive = new Map<string, any>();
for (const file of readdirSync('data/pf2e-source').filter((f) => /^feats-\d+\.jsonl$/.test(f))) {
  for (const line of readFileSync(`data/pf2e-source/${file}`, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const d = JSON.parse(line);
    archive.set(d.sourceId, d);
  }
}
const classes = readFileSync('data/pf2e-source/classes-001.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).name as string);
for (const cls of classes) assert.ok(findDedication(`${cls} Dedication`), `missing class dedication: ${cls}`);
assert.ok(DEDICATIONS.length >= 55, 'expected class dedications plus a broad set of popular archetypes');

for (const def of DEDICATIONS) {
  const src = archive.get(def.foundryId);
  assert.ok(src, `${def.name}: Foundry id ${def.foundryId} not in archive`);
  assert.equal(src.name, def.name, `${def.name}: Foundry name mismatch`);
  assert.equal(src.system.level.value, def.level, `${def.name}: level`);
  assert.ok(src.system.traits.value.includes('dedication'), `${def.name}: not a dedication`);
  assert.equal(src.publication.title, def.source, `${def.name}: source`);
  assert.ok(lookupCompendiumFeat(def.name), `${def.name}: not in the runtime compendium`);
  // Fixed skill training must match a Foundry skill rule when Foundry encodes one.
  const ruleSkills = new Set(
    (src.system.rules ?? []).filter((r: any) => r.key === 'ActiveEffectLike' && /^system\.skills\.[a-z]+\.rank$/.test(r.path ?? ''))
      .map((r: any) => r.path.split('.')[2])
  );
  for (const g of def.skills ?? []) {
    if ((g.kind === 'train' || g.kind === 'expert' || g.kind === 'trainOrExpert') && ruleSkills.size)
      assert.ok(ruleSkills.has(g.skill), `${def.name}: ${g.skill} not in Foundry rules`);
  }
  const text: string = src.system.description.value;
  if (def.martialWeapons) assert.match(text, /trained in martial weapons/i, `${def.name}: martial`);
  if (def.armor === 'sentinel') assert.match(text, /light armor and medium armor/i, `${def.name}: armor`);
}

// ---------------------------------------------------------------- Builder application
// Dedications enforce their attribute prerequisites, so give each fixture the
// boosts its chosen dedications require (two boosts each => +2 at 1st level).
const ATTRS = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' } as const;
const qualifying = (draft: CharacterBuilderDraft, boostsFor: string[] = []): Partial<CharacterBuilderDraft> => {
  const needed = [...new Set([...draft.selectedFeats, ...(draft.freeArchetypeFeats ?? []), ...boostsFor].flatMap((n) =>
    [...(lookupCompendiumFeat(n)?.pre ?? '').toLowerCase().matchAll(/(strength|dexterity|constitution|intelligence|wisdom|charisma) \+?\d/g)].map((m) => ATTRS[m[1] as keyof typeof ATTRS])))];
  if (!needed.length) return {};
  const fill = [...new Set([...needed, ...draft.freeBoostsLvl1, 'str', 'dex', 'con', 'int', 'wis', 'cha'])] as CharacterBuilderDraft['freeBoostsLvl1'];
  return { freeBoostsLvl1: fill.slice(0, 4), ancestryFreeBoosts: [needed[0], needed[1] ?? fill.find((a) => a !== needed[0])!] as CharacterBuilderDraft['ancestryFreeBoosts'],
    ...(needed[2] ? { backgroundFreeBoost: needed[2] } : {}) };
};
/** `boostsFor` gives a baseline sheet the same attributes as the dedication sheet it is compared with. */
const build = (cls: string, level: number, patch: Partial<CharacterBuilderDraft>, boostsFor: string[] = []) => {
  const draft = { ...createRecommendedDraft(cls, level), selectedFeats: [], freeArchetypeFeats: [], ...patch };
  return buildCharacterSheetFromDraft({ ...draft, ...qualifying(draft, boostsFor), ...patch.freeBoostsLvl1 ? { freeBoostsLvl1: patch.freeBoostsLvl1 } : {} });
};
const weapon = (sheet: ReturnType<typeof build>, id: string) => sheet.weapons.find((w) => w.id === `wpn-b-${id}`)!;

// Fighter Dedication in a class feat slot: a wizard becomes trained in martial weapons.
{
  const base = build('Wizard', 2, { primaryWeaponId: 'longsword', secondaryWeaponId: '' }, ['Fighter Dedication']);
  const ded = build('Wizard', 2, { primaryWeaponId: 'longsword', secondaryWeaponId: '', selectedFeats: ['Fighter Dedication'],
    dedicationChoices: { 'Fighter Dedication': { skills: ['athletics'] } } });
  assert.equal(weapon(ded, 'longsword').attackBonus - weapon(base, 'longsword').attackBonus, 2 + 2, 'trained: +level +2');
  assert.equal(ded.skills.athletics.profRank, 2);
  const f = ded.feats.find((x) => x.name === 'Fighter Dedication')!;
  assert.match(f.extra ?? '', /Fighter class DC \d+/);
  assert.match(f.summary, /martial weapons/);
}

// The same dedication in a Free Archetype slot applies identically.
{
  const viaFa = build('Wizard', 2, { primaryWeaponId: 'longsword', secondaryWeaponId: '', freeArchetypeFeats: ['Fighter Dedication'],
    dedicationChoices: { 'Fighter Dedication': { skills: ['athletics'] } } });
  const viaClass = build('Wizard', 2, { primaryWeaponId: 'longsword', secondaryWeaponId: '', selectedFeats: ['Fighter Dedication'],
    dedicationChoices: { 'Fighter Dedication': { skills: ['athletics'] } } });
  assert.equal(weapon(viaFa, 'longsword').attackBonus, weapon(viaClass, 'longsword').attackBonus);
  assert.equal(viaFa.skills.athletics.profRank, 2);
}

// Your own class's dedication can't be taken: the acquisition audit blocks it, so it grants nothing.
{
  const fighter = build('Fighter', 2, { selectedFeats: ['Fighter Dedication'] });
  assert.equal(fighter.feats.some((f) => f.name === 'Fighter Dedication'), false);
  const audit = auditDraftArchetypes({ ...createRecommendedDraft('Fighter', 2), selectedFeats: ['Fighter Dedication'], freeArchetypeFeats: [] });
  assert.equal(audit.blocked.length, 1);
}

// Wizard Dedication on a fighter: arcane cantrips, Arcana, spell DC trained.
{
  const pc = build('Fighter', 2, { freeArchetypeFeats: ['Wizard Dedication'] });
  const sc = pc.spellcasters.find((s) => s.name.startsWith('Wizard Dedication'))!;
  assert.ok(sc, 'dedication spellcaster');
  assert.equal(sc.tradition, 'arcane');
  assert.equal(sc.castingType, 'prepared');
  assert.equal(sc.spells.length, 4);
  assert.equal(sc.preparedCantrips?.length, 2);
  assert.equal(sc.spellDC, 10 + pc.attributes.int + 2 + 2);
  assert.deepEqual(sc.slotsMax, {});
  assert.ok(pc.skills.arcana.profRank >= 2);
}

// Sorcerer Dedication takes its tradition and skills from the bloodline.
{
  const pc = build('Fighter', 2, { freeArchetypeFeats: ['Sorcerer Dedication'],
    dedicationChoices: { 'Sorcerer Dedication': { option: 'Fey' } } });
  const sc = pc.spellcasters.find((s) => s.name.startsWith('Sorcerer Dedication'))!;
  assert.equal(sc.tradition, 'primal');
  assert.equal(sc.castingType, 'spontaneous');
  assert.equal(pc.skills.deception.profRank, 2);
  assert.equal(pc.skills.nature.profRank, 2);
}

// Sentinel: untrained armor becomes trained; class armor is not changed.
{
  const plain = build('Wizard', 2, { armorId: 'breastplate' }, ['Sentinel Dedication']);
  const sentinel = build('Wizard', 2, { armorId: 'breastplate', selectedFeats: ['Sentinel Dedication'] });
  assert.equal(sentinel.ac - plain.ac, 2 + 2, 'trained in medium armor');
  const ranger = build('Ranger', 2, { armorId: 'half_plate', selectedFeats: ['Sentinel Dedication'] });
  const rangerPlain = build('Ranger', 2, { armorId: 'half_plate' }, ['Sentinel Dedication']);
  assert.equal(ranger.ac - rangerPlain.ac, 2 + 2, 'ranger already has light+medium, so heavy');
}

// Skill dedications.
{
  const medic = build('Fighter', 2, { selectedFeats: ['Medic Dedication', 'Battle Medicine'], trainedSkills: ['medicine'] }); // Battle Medicine is a prerequisite
  assert.equal(medic.skills.medicine.profRank, 4);
  const acrobat = build('Rogue', 8, { selectedFeats: ['Acrobat Dedication'], trainedSkills: ['acrobatics'] });
  assert.equal(acrobat.skills.acrobatics.profRank, 6, 'master at 7th');
  const dandy = build('Bard', 2, { freeArchetypeFeats: ['Dandy Dedication'], trainedSkills: ['deception', 'diplomacy'] }); // trained in Diplomacy is a prerequisite
  assert.equal(dandy.skills.deception.profRank, 4);
  assert.equal(dandy.skills.society.profRank >= 2, true);
  const viking = build('Fighter', 2, { freeArchetypeFeats: ['Viking Dedication'] });
  assert.ok(viking.lores.some((l) => l.name === 'Sailing Lore') && viking.lores.some((l) => l.name === 'Warfare Lore'));
}

// Granted abilities and companions.
{
  const rogueDed = build('Fighter', 2, { freeArchetypeFeats: ['Rogue Dedication'] });
  assert.ok(rogueDed.feats.some((f) => f.name === 'Surprise Attack' && f.slot === 'Granted by Rogue Dedication'));
  const dww = build('Ranger', 2, { freeArchetypeFeats: ['Dual-Weapon Warrior Dedication'] });
  assert.equal(dww.feats.find((f) => f.name === 'Double Slice')?.combatActionKey, 'double_slice');
  const barb = build('Fighter', 2, { freeArchetypeFeats: ['Barbarian Dedication'] });
  assert.equal(barb.feats.find((f) => f.name === 'Rage')?.combatActionKey, 'rage');
  const beast = build('Fighter', 2, { attachCompanion: false, trainedSkills: ['nature'], freeArchetypeFeats: ['Beastmaster Dedication'] }); // trained in Nature is a prerequisite
  assert.equal((beast.companions ?? []).filter((c) => c.kind === 'animal_companion').length, 1);
  const fam = build('Fighter', 2, { attachCompanion: false, freeArchetypeFeats: ['Familiar Master Dedication'] });
  assert.equal((fam.companions ?? []).filter((c) => c.kind === 'familiar').length, 1);
  const monk = build('Fighter', 2, { primaryWeaponId: 'fist', secondaryWeaponId: '', freeArchetypeFeats: ['Monk Dedication'] });
  assert.equal(weapon(monk, 'fist').damageDie, 6);
  assert.ok(!weapon(monk, 'fist').traits.includes('Nonlethal'));
  const blessed = build('Fighter', 2, { freeArchetypeFeats: ['Blessed One Dedication'] });
  assert.ok(blessed.focusSpells.some((s) => s.name === 'Lay on Hands'));
  assert.equal(blessed.focusPointsMax, 1);
}

// Archer: martial bows use the class's simple-weapon proficiency.
{
  const plain = build('Wizard', 2, { primaryWeaponId: 'longbow', secondaryWeaponId: '' }, ['Archer Dedication']);
  const archer = build('Wizard', 2, { primaryWeaponId: 'longbow', secondaryWeaponId: '', selectedFeats: ['Archer Dedication'] });
  if (plain.weapons[0]?.id === 'wpn-b-longbow') assert.ok(weapon(archer, 'longbow').attackBonus > weapon(plain, 'longbow').attackBonus);
}

// Rogue Dedication's bonus skill feat.
{
  const pc = build('Fighter', 2, { freeArchetypeFeats: ['Rogue Dedication'], dedicationChoices: { 'Rogue Dedication': { feat: 'Cat Fall' } } });
  const f = pc.feats.find((x) => x.name === 'Cat Fall');
  assert.equal(f?.category, 'Skill');
  assert.equal(f?.slot, 'Granted by Rogue Dedication');
  const bad = build('Fighter', 2, { freeArchetypeFeats: ['Rogue Dedication'], dedicationChoices: { 'Rogue Dedication': { feat: 'Power Attack' } } });
  assert.ok(!bad.feats.some((x) => x.name === 'Power Attack'), 'only skill feats');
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
  const medic = { feats: [{ name: 'Medic Dedication' }], skillRanks: { medicine: 4 }, daily: {} } as unknown as Combatant;
  assert.deepEqual([15, 20, 30, 40].map((dc) => medicHealingBonus(medic, dc)), [0, 5, 10, 15]);
  assert.equal(medicImmunityOverrideAvailable(medic), true);
  const used = spendMedicImmunityOverride(medic);
  assert.equal(medicImmunityOverrideAvailable(used), false);
  assert.equal(medicImmunityOverrideAvailable({ ...used, medicOverrideUsedThisEncounter: false, skillRanks: { medicine: 6 } }), true, 'hourly at master');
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

// Source-owned follow-up slot grants: two more archetypes use the same
// progression, acquisition choices, and cast resource transaction.
{
  const sheet=build('Fighter',8,{});
  const feat=(name:string,level:number):ImportedFeat=>{
    const source=lookupCompendiumFeat(name)!;
    assert.ok(source.sourceId&&archive.has(source.sourceId.replace(/^feats:/,'')),name);
    return {...sheet.feats[0],id:'archetype-fixture-'+name,name,category:'Archetype',publishedFeatSourceId:source.sourceId,level,slot:'Free Archetype '+level};
  };
  const ea=[feat('Eldritch Archer Dedication',6),feat('Basic Eldritch Archer Spellcasting',8)];
  const pool:SpellcasterProfile={name:'Eldritch Archer Dedication (Arcane)',tradition:'arcane',castingType:'spontaneous',castingSource:'archetype',archetypeDedicationSourceId:ea[0].publishedFeatSourceId,ability:'cha',proficiencyRank:2,attackBonus:10,spellDC:20,slotsMax:{},slotsUsed:{},spells:[]};
  const entitled=reviewedArchetypeSlots(pool,ea,8,{});
  assert.deepEqual(entitled?.slotsMax,{1:1,2:1,3:1});
  assert.deepEqual(reviewedArchetypeSlots(pool,ea.slice(0,1),8,{})?.slotsMax,{});
  const advanced=[...ea,feat('Expert Eldritch Archer Spellcasting',12),feat('Master Eldritch Archer Spellcasting',18)];
  assert.equal(reviewedArchetypeSlots(pool,advanced,18,{})?.rank,6);
  assert.equal(reviewedArchetypeSlots(pool,advanced,18,{})?.slotsMax[7],1);
  const ready={...pool,slotsMax:entitled!.slotsMax};
  const learned=acquireArchetypeSpell(ready,ea,8,{},1,'Force Barrage');
  assert.equal(learned.spells[0]?.publishedSpellSourceId,lookupCompendiumSpell('Force Barrage')?.sourceId);
  const actor={...sheet,spellcasters:[learned]};
  const option=buildCastOptions(actor).find(o=>o.spell.name==='Force Barrage'&&o.kind==='spontaneous')!;
  assert.ok(option?.usable);
  const paid=planCastResources(actor,{actorId:actor.id,optionKey:option.key,rank:1});
  assert.ok(paid.ok);
  assert.equal(paid.resources.spellcasters?.[0].slotsUsed[1],1);
  assert.equal(learned.slotsUsed[1]??0,0);
  assert.equal(acquireArchetypeSpell(ready,ea,8,{},1,'Heal'),ready,'wrong tradition');
  const attackCantrips=dedicationAttackCantrips('arcane');
  assert.ok(attackCantrips.length>0);
  assert.ok(attackCantrips.every(n=>lookupCompendiumSpell(n)?.atk));
  assert.ok(!attackCantrips.includes('Electric Arc'));

  const necro=[feat('Necromancer Dedication',2),feat('Basic Necromancer Spellcasting',4),feat('Expert Necromancer Spellcasting',12)];
  const dirge:SpellcasterProfile={...pool,name:'Necromancer Dedication (Occult)',tradition:'occult',castingType:'prepared',archetypeDedicationSourceId:necro[0].publishedFeatSourceId,ability:'int',preparationAccess:'known',slotsMax:{1:1,2:1,3:1}};
  assert.equal(reviewedArchetypeSlots(dirge,necro,12,{occultism:4})?.rank,2);
  assert.equal(reviewedArchetypeSlots(dirge,necro,12,{occultism:6})?.rank,4);
  assert.deepEqual(archetypeSpellChoices(dirge,necro,8,{occultism:2}),[{rank:1,remaining:2},{rank:2,remaining:2},{rank:3,remaining:2}]);
  const withSoothe=acquireArchetypeSpell(dirge,necro,8,{occultism:2},1,'Soothe');
  assert.equal(withSoothe.spells[0]?.publishedSpellSourceId,lookupCompendiumSpell('Soothe')?.sourceId);
  assert.equal(archetypeSpellChoices(withSoothe,necro,8,{occultism:2})[0]?.remaining,1);
  assert.equal(reviewedArchetypeSlots({...dirge,archetypeDedicationSourceId:'feats:forged'},necro,8,{occultism:2}),undefined);
}

// Actual action grant and ordinary Strike damage use the acquired follow-up,
// not a separate archetype action or a fabricated class identity.
{
  const sheet=build('Fighter',4,{});
  const feat=(name:string,level:number):ImportedFeat=>{
    const source=lookupCompendiumFeat(name)!;
    return {...sheet.feats[0],name,id:'archetype-grant-'+name,category:'Archetype',level,slot:'Free Archetype '+level,publishedFeatSourceId:source.sourceId,sourceLink:undefined};
  };
  const fighter=[feat('Fighter Dedication',2),feat('Reactive Striker',4)];
  const rogue=[feat('Rogue Dedication',2),feat('Sneak Attacker',4)];
  const actor={id:'a',side:'pc',className:'Wizard',level:4,feats:fighter,hasReactiveStrike:false,sneakAttackDice:0,conditions:[],weapons:[]} as unknown as Combatant;
  assert.equal(collectActionGrants(actor).find(g=>g.actionId==='reaction:reactive-strike')?.source.id,'feats:OqU6QXkMrZqToEEi');
  assert.ok(!collectActionGrants({...actor,feats:fighter.slice(1)}).some(g=>g.actionId==='reaction:reactive-strike'));
  assert.ok(!collectActionGrants({...actor,level:3}).some(g=>g.actionId==='reaction:reactive-strike'));
  const thief={...actor,feats:rogue};
  assert.deepEqual(sneakAttackProfile(thief),{count:1,sides:4});
  assert.deepEqual(sneakAttackProfile({...thief,level:6}),{count:1,sides:6});
  assert.deepEqual(sneakAttackProfile({...thief,level:18}),{count:1,sides:6});
  assert.deepEqual(sneakAttackProfile({...thief,feats:rogue.slice(1)}),{count:0,sides:6});
  assert.deepEqual(sneakAttackProfile({...thief,className:'Rogue',sneakAttackDice:2}),{count:2,sides:6});
  const weapon={...sheet.weapons[0],traits:['Finesse'],damageDice:1,damageDie:6,damageBonus:0,propertyRunes:[],isRanged:false};
  const attacker={...thief,x:0,y:0,weapons:[weapon]};
  const target={...actor,id:'t',side:'enemy' as const,feats:[],x:1,y:0};
  const damage=(offGuard:boolean,critical=false)=>planStrikeDamage(attacker,target,weapon,[attacker,target],1,critical,offGuard,false,undefined,s=>s);
  assert.equal(damage(true).precisionDmg,4);
  assert.equal(damage(false).precisionDmg,0);
  assert.equal(damage(true,true).precisionDmg,8);
}

// Every published Resiliency domain counts its own source increments only.
{
  const sheet=build('Wizard',4,{});
  const row=(name:string,level:number):ImportedFeat=>{
    const source=lookupCompendiumFeat(name)!;
    return {...sheet.feats[0],name,id:'hp-'+name,category:'Archetype',level,actions:'passive',sourceBook:source.src,publishedFeatSourceId:source.sourceId,sourceLink:undefined,slot:'Free Archetype '+level};
  };
  for(const name of ['Barbarian','Champion','Exemplar','Fighter','Guardian','Monk','Ranger']){
    const root=row(name+' Dedication',2),res=row(name+' Resiliency',4);
    const owner={id:'hp',className:'Wizard',level:4,feats:[root,res]};
    assert.equal(ownedMaximumHpBonus(owner),6,name);
    assert.equal(ownedMaximumHpBonus({...owner,feats:[res]}),0);
    assert.equal(ownedMaximumHpBonus({...owner,className:'Barbarian'}),0);
  }
  const f=[row('Fighter Dedication',2),row('Fighter Resiliency',4)];
  const before={id:'hp',className:'Wizard',level:4,feats:f};
  const after={...before,level:6,feats:[...f,row('Reactive Striker',6),row('Rogue Dedication',2)]};
  assert.equal(ownedMaximumHpDelta(before,after),3);
  assert.equal(ownedMaximumHpBonus({...after,feats:[...after.feats,after.feats[2]]}),9);
  assert.equal(ownedMaximumHpBonus({...before,className:'Fighter'}),0);
  const baseline=build('Wizard',4,{freeArchetypeFeats:['Fighter Dedication']});
  const resilient=build('Wizard',4,{freeArchetypeFeats:['Fighter Dedication','Fighter Resiliency']});
  assert.equal(resilient.maxHp-baseline.maxHp,6);
}

console.log(`Archetype dedication regressions passed (${DEDICATIONS.length} dedications).`);
