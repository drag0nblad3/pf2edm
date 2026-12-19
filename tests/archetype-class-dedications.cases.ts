import assert from 'node:assert/strict';
import {dedicationCantripChoices} from '../src/lib/archetypeDedications';
import {SPELL_POOL_BY_TRADITION,auditDraftArchetypes,createRecommendedDraft,type CharacterBuilderDraft} from '../src/lib/pf2eBuilderData';
import type {CharacterSheet,WeaponAttack} from '../src/types/pf2e';
import { acquireAdvancementFeat, advancementFeatSlots } from '../src/lib/advancementFeatChoices';
import { advancementParameterOptions, applyAdvancementParameter } from '../src/lib/advancementFeatParameters';
import { applyDomainInnateDirectFollowup } from '../src/lib/archetypeDomainInnateFollowups';
import {
  archetypeBaseKinesisProfile,
  seneschalSpellReady,
  spendSeneschalSpell,
  KINETICIST_DED_ID,
  BASE_KINESIS_ID,
  SUMMONER_DED_ID,
  INITIAL_EIDOLON_ABILITY_ID,
  HALLOWED_NECROMANCER_DED_ID,
  SACRED_SPELLS_ID,
  SENESCHAL_WITCH_DED_ID,
  SENESCHAL_SPELL_ID,
} from '../src/lib/archetypeClassDedicationL4';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { createEidolon } from '../src/lib/pf2eCompanions';
type Build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>,boostsFor?:string[])=>CharacterSheet;
export function runClassDedicationCases(build:Build,weapon:(sheet:CharacterSheet,id:string)=>WeaponAttack){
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

// Saved selections must not override the selected bloodline/patron or
// introduce ranked, foreign-tradition, unknown or duplicate cantrips.
{
  const pc=build('Fighter',2,{freeArchetypeFeats:['Wizard Dedication'],
    dedicationChoices:{'Wizard Dedication':{cantrips:['Electric Arc','electric arc','Heal','not a spell']}}});
  const sc=pc.spellcasters.find(s=>s.name.startsWith('Wizard Dedication'))!;
  assert.equal(sc.spells.length,4);
  assert.equal(new Set(sc.spells.map(s=>s.name.toLowerCase())).size,4);
  assert.equal(sc.spells.filter(s=>s.name==='Electric Arc').length,1);
  assert.ok(!sc.spells.some(s=>['Heal','not a spell'].includes(s.name)));
  const fey=build('Fighter',2,{freeArchetypeFeats:['Sorcerer Dedication'],
    dedicationChoices:{'Sorcerer Dedication':{option:'Fey',tradition:'divine',cantrips:['Divine Lance','Electric Arc']}}});
  const sorcerer=fey.spellcasters.find(s=>s.name.startsWith('Sorcerer Dedication'))!;
  assert.equal(sorcerer.tradition,'primal');
  assert.equal(sorcerer.spells.length,2);
  assert.ok(!sorcerer.spells.some(s=>s.name==='Divine Lance'));
  assert.ok(sorcerer.spells.some(s=>s.name==='Electric Arc'));
}

// Full common cantrip catalog is available, not just the recommendation list.
{
  const recommended=SPELL_POOL_BY_TRADITION.arcane.cantrips;
  const available=dedicationCantripChoices('arcane');
  const additional=available.find(n=>!recommended.includes(n));
  assert.ok(additional,'catalog must include choices beyond recommendations');
  const pc=build('Fighter',2,{freeArchetypeFeats:['Wizard Dedication'],
    dedicationChoices:{'Wizard Dedication':{cantrips:[additional]}}});
  const sc=pc.spellcasters.find(s=>s.name.startsWith('Wizard Dedication'))!;
  assert.ok(sc.spells.some(s=>s.name===additional));
  const attack=dedicationCantripChoices('arcane',true);
  assert.ok(attack.length>0&&attack.every(n=>available.includes(n)));
}

// Level-4 class-dedication follow-ups: Base Kinesis, Initial Eidolon Ability, Sacred Spells, Seneschal Spell.
{
  const slot4 = (pc: CharacterSheet) => (advancementFeatSlots(pc.className, 4, true) ?? []).findIndex((s) => s.kind === 'free-archetype');
  const ftrL2 = build('Fighter', 2, { selectedFeats: [], freeArchetypeFeats: [] });

  // 1. Base Kinesis (Kineticist Dedication): effective level = half character level, Level (+4) -> +15 ft, +1 Bulk
  assert.deepEqual(archetypeBaseKinesisProfile(4), { effectiveLevel: 2, rangeFt: 30, maxBulk: 'L' });
  assert.deepEqual(archetypeBaseKinesisProfile(10), { effectiveLevel: 5, rangeFt: 45, maxBulk: '1' });
  const kinBase: CharacterSheet = {
    ...ftrL2,
    level: 4,
    feats: [
      ...ftrL2.feats,
      { ...classifyImportedFeat('Kineticist Dedication', 'Archetype', 2), publishedFeatSourceId: KINETICIST_DED_ID, slot: 'Free Archetype 2' },
    ],
  };
  assert.equal(acquireAdvancementFeat({ ...ftrL2, level: 4 }, { slotIndex: slot4(ftrL2), sourceId: BASE_KINESIS_ID }, true).ok, false);
  const bkRes = acquireAdvancementFeat(kinBase, { slotIndex: slot4(kinBase), sourceId: BASE_KINESIS_ID }, true);
  assert.ok(bkRes.ok, JSON.stringify(bkRes));
  assert.ok(bkRes.character.specials.some((s) => s.includes('Base Kinesis (effective kineticist level 2: 30 ft, max L Bulk)')));

  // 2. Initial Eidolon Ability (Summoner Dedication): grants preset initial ability; fails without eidolon
  const sumNoEidolon: CharacterSheet = {
    ...ftrL2,
    level: 4,
    companions: [],
    feats: [
      ...ftrL2.feats,
      { ...classifyImportedFeat('Summoner Dedication', 'Archetype', 2), publishedFeatSourceId: SUMMONER_DED_ID, slot: 'Free Archetype 2' },
    ],
  };
  assert.equal(acquireAdvancementFeat(sumNoEidolon, { slotIndex: slot4(sumNoEidolon), sourceId: INITIAL_EIDOLON_ABILITY_ID }, true).ok, false);
  const rawEidolon = createEidolon('Dragon Eidolon', 4, 40);
  const strippedEidolon = { ...rawEidolon, id: 'eid-1', specialAbilities: (rawEidolon.specialAbilities ?? []).filter((a) => !a.includes('Breath Weapon')) };
  const sumWithEidolon: CharacterSheet = { ...sumNoEidolon, companions: [strippedEidolon] };
  const eidRes = acquireAdvancementFeat(sumWithEidolon, { slotIndex: slot4(sumWithEidolon), sourceId: INITIAL_EIDOLON_ABILITY_ID }, true);
  assert.ok(eidRes.ok, JSON.stringify(eidRes));
  assert.ok(eidRes.character.companions?.find((c) => c.id === 'eid-1')?.specialAbilities?.includes('Breath Weapon (Draconic Frenzy)'));

  // 3. Sacred Spells (Hallowed Necromancer Dedication): prepared Refocus swap AND spontaneous signature pair
  const sacredFeat = lookupCompendiumFeat('Sacred Spells')!;
  const wizL4 = build('Wizard', 4, { selectedFeats: [], freeArchetypeFeats: [] });
  const hnPrep: CharacterSheet = {
    ...wizL4,
    feats: [
      ...wizL4.feats,
      { ...classifyImportedFeat('Hallowed Necromancer Dedication', 'Archetype', 2), publishedFeatSourceId: HALLOWED_NECROMANCER_DED_ID, slot: 'Free Archetype 2' },
    ],
  };
  assert.equal(advancementParameterOptions(wizL4, sacredFeat)?.options.length, 0);
  assert.ok(advancementParameterOptions(hnPrep, sacredFeat)?.options.includes('Prepared: Refocus swap'));
  const hnPrepRes = acquireAdvancementFeat(hnPrep, { slotIndex: slot4(hnPrep), sourceId: SACRED_SPELLS_ID, extra: 'Prepared: Refocus swap' }, true);
  assert.ok(hnPrepRes.ok, JSON.stringify(hnPrepRes));
  assert.ok(hnPrepRes.character.specials.some((s) => s.startsWith('Sacred Spells:') && s.includes('(Refocus swap)')));

  const sorcL4 = build('Sorcerer', 4, { selectedFeats: [], freeArchetypeFeats: [] });
  const hnSpon: CharacterSheet = {
    ...sorcL4,
    feats: [
      ...sorcL4.feats,
      { ...classifyImportedFeat('Hallowed Necromancer Dedication', 'Archetype', 2), publishedFeatSourceId: HALLOWED_NECROMANCER_DED_ID, slot: 'Free Archetype 2' },
    ],
  };
  const sponOpt = 'Spontaneous: Infuse Vitality | Magic Stone';
  assert.ok(advancementParameterOptions(hnSpon, sacredFeat)?.options.includes(sponOpt));
  const sponRec = { ...classifyImportedFeat(sacredFeat.n, 'Archetype', 4, sponOpt), publishedFeatSourceId: SACRED_SPELLS_ID, slot: 'Free Archetype 4' };
  const hnSponRes = applyAdvancementParameter({ ...hnSpon, feats: [...hnSpon.feats, sponRec] }, sacredFeat, sponRec);
  assert.ok(hnSponRes);
  assert.ok(hnSponRes.spellcasters[0].spells.some((s) => s.name === 'Infuse Vitality'));
  assert.ok(hnSponRes.spellcasters[0].spells.some((s) => s.name === 'Magic Stone'));

  // 4. Seneschal Spell (Seneschal Witch Dedication): 1/hour frequency enforcement
  const senFeat = lookupCompendiumFeat('Seneschal Spell')!;
  const senBefore: CharacterSheet = {
    ...wizL4,
    feats: [
      ...wizL4.feats,
      { ...classifyImportedFeat('Seneschal Witch Dedication', 'Archetype', 2), publishedFeatSourceId: SENESCHAL_WITCH_DED_ID, slot: 'Free Archetype 2' },
    ],
  };
  const senAfter: CharacterSheet = {
    ...senBefore,
    feats: [
      ...senBefore.feats,
      { ...classifyImportedFeat('Seneschal Spell', 'Archetype', 4), publishedFeatSourceId: SENESCHAL_SPELL_ID, slot: 'Free Archetype 4' },
    ],
  };
  const senApplied = applyDomainInnateDirectFollowup(senBefore, senAfter, senFeat);
  assert.ok(senApplied);
  assert.ok(senApplied.specials.some((s) => s.includes('Seneschal Spell (1 action, 1/hour)')));
  assert.equal(seneschalSpellReady(senApplied, 1000), true);
  const senSpent = spendSeneschalSpell(senApplied, 1000);
  assert.equal(seneschalSpellReady(senSpent, 2000), false);
  assert.equal(seneschalSpellReady(senSpent, 4600), true);
}

}
