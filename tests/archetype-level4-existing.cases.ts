import assert from 'node:assert/strict';
import type { CharacterSheet, SkillKey } from '../src/types/pf2e';
import type { CharacterBuilderDraft } from '../src/lib/pf2eBuilderData';
import { acquireAdvancementFeat, advancementFeatSlots } from '../src/lib/advancementFeatChoices';
import { advancementParameterKind, advancementParameterOptions, applyAdvancementParameter } from '../src/lib/advancementFeatParameters';
import { applyDomainInnateDirectDedication, applyDomainInnateDirectFollowup } from '../src/lib/archetypeDomainInnateFollowups';
import { classifyImportedFeat, resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { createFamiliar } from '../src/lib/pf2eCompanions';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { ownedDamageDefenses } from '../src/lib/rules/imports/ownedDamageDefenses';
import { advancedAlchemyCapacity } from '../src/lib/alchemistClass';
import { refreshDailyResources } from '../src/lib/dailyResources';
import { isArchetypeSpellstrikeOnly } from '../src/lib/rules/integration/spellCastResources';

type BuildFn = (cls: string, level: number, patch: Partial<CharacterBuilderDraft>) => CharacterSheet;

function slotIndexFor(pc: CharacterSheet, kind: 'free-archetype' | 'class'): number {
  const slots = advancementFeatSlots(pc.className, pc.level, true) ?? [];
  const idx = slots.findIndex((s) => s.kind === kind);
  assert.notEqual(idx, -1, `Missing open ${kind} slot at level ${pc.level} for ${pc.className}`);
  return idx;
}

function toLevel4(pc: CharacterSheet): CharacterSheet {
  return {
    ...pc,
    level: 4,
    spellcasters: pc.spellcasters.map((sc) => {
      const r = sc.proficiencyRank ?? 2;
      return {
        ...sc,
        attackBonus: pc.attributes[sc.ability] + 4 + r,
        spellDC: 10 + pc.attributes[sc.ability] + 4 + r,
      };
    }),
  };
}

function acquireCommon(
  pc: CharacterSheet,
  featName: string,
  kind: 'free-archetype' | 'class' = 'free-archetype',
  extra?: string,
) {
  const feat = lookupCompendiumFeat(featName);
  assert.ok(feat?.sourceId, `Missing feat ${featName}`);
  const slotIndex = slotIndexFor(pc, kind);
  return acquireAdvancementFeat(pc, { slotIndex, sourceId: feat.sourceId, extra }, true);
}

function grantGated(pc: CharacterSheet, featName: string, slotLabel: string, extra?: string): CharacterSheet {
  const feat = lookupCompendiumFeat(featName)!;
  assert.ok(feat?.sourceId, `Missing feat ${featName}`);
  if (advancementParameterKind(feat)) {
    assert.ok(extra && advancementParameterOptions(pc, feat)?.options.includes(extra), `${featName}: ${extra}`);
  }
  const rec = { ...classifyImportedFeat(feat.n, 'Archetype', pc.level, extra), slot: slotLabel };
  const after: CharacterSheet = { ...pc, feats: [...pc.feats, rec] };
  let next = extra ? applyAdvancementParameter(after, feat, rec) : applyDomainInnateDirectDedication(pc, after, feat);
  if (!extra && feat.l === 4 && next) next = applyDomainInnateDirectFollowup(pc, next, feat);
  assert.ok(next, featName);
  return next;
}

export function runArchetypeLevelFourExistingCases(build: BuildFn): void {
  const allSkills: SkillKey[] = [
    'arcana', 'crafting', 'occultism', 'religion', 'nature', 'stealth', 'survival',
    'athletics', 'intimidation', 'deception', 'diplomacy', 'medicine', 'society',
  ];
  const ftrL2: CharacterSheet = {
    ...build('Fighter', 2, { trainedSkills: allSkills }),
    attributes: { str: 4, dex: 2, con: 2, int: 2, wis: 2, cha: 2 },
  };
  const wizL2: CharacterSheet = {
    ...build('Wizard', 2, { trainedSkills: allSkills }),
    attributes: { str: 0, dex: 2, con: 2, int: 4, wis: 2, cha: 2 },
  };

  // 1. Hedge Mage Dedication -> Basic Hedge Mage Spellcasting (R1 slot unlocked)
  const hmRes2 = acquireCommon(ftrL2, 'Hedge Mage Dedication', 'free-archetype', 'Skill: arcana · Ability: int');
  assert.ok(hmRes2.ok, JSON.stringify(hmRes2));
  assert.equal(acquireCommon(hmRes2.character, 'Basic Hedge Mage Spellcasting', 'class').ok, false);
  const hmRes4 = acquireCommon(toLevel4(hmRes2.character), 'Basic Hedge Mage Spellcasting', 'free-archetype');
  assert.ok(hmRes4.ok, JSON.stringify(hmRes4));
  const hmDed = lookupCompendiumFeat('Hedge Mage Dedication')!;
  const hmPool = hmRes4.character.spellcasters.find((sc) => sc.archetypeDedicationSourceId === hmDed.sourceId);
  assert.equal(hmPool?.slotsMax[1], 1);
  assert.equal(hmPool?.slotsUsed[1], 0);

  // 2. Infernal Pactbreaker Dedication -> Basic Pactbreaker Spellcasting (R1 divine slot unlocked)
  const pbL2 = grantGated(ftrL2, 'Infernal Pactbreaker Dedication', 'Free Archetype 2');
  const pbRes4 = acquireCommon(toLevel4(pbL2), 'Basic Pactbreaker Spellcasting', 'free-archetype');
  assert.ok(pbRes4.ok, JSON.stringify(pbRes4));
  const pbDed = lookupCompendiumFeat('Infernal Pactbreaker Dedication')!;
  const pbPool = pbRes4.character.spellcasters.find((sc) => sc.archetypeDedicationSourceId === pbDed.sourceId);
  assert.equal(pbPool?.tradition, 'divine');
  assert.equal(pbPool?.slotsMax[1], 1);

  // 3. Stonebound Dedication -> Stone Guardian (Summon Elemental innate primal R2, 1/day)
  const sbL2 = grantGated(ftrL2, 'Stonebound Dedication', 'Free Archetype 2', 'Standard');
  const sbRes4 = acquireCommon(toLevel4(sbL2), 'Stone Guardian', 'free-archetype');
  assert.ok(sbRes4.ok, JSON.stringify(sbRes4));
  const sgPool = sbRes4.character.spellcasters.find((sc) => sc.name === 'Stone Guardian (Innate)');
  assert.ok(sgPool?.spells.some((s) => s.name === 'Summon Elemental' && s.rank === 2 && s.innateUsesPerDay === 1));

  // 4. Guerrilla Dedication -> Snare Expert (grants Snare Crafting) & Guerrilla Weaponry (upgrades blowgun + action)
  const grRes2 = acquireCommon(ftrL2, 'Guerrilla Dedication', 'free-archetype', 'thievery');
  assert.ok(grRes2.ok, JSON.stringify(grRes2));
  const withBlowgun: CharacterSheet = {
    ...toLevel4(grRes2.character),
    weapons: [
      ...grRes2.character.weapons,
      {
        id: 'wpn-blowgun',
        name: 'Blowgun',
        group: 'dart',
        weaponCategory: 'simple',
        attackBonus: 8,
        potency: 0,
        striking: 0,
        damageDie: 1,
        damageDice: 1,
        damageBonus: 0,
        damageType: 'piercing',
        traits: ['Agile', 'Nonlethal'],
        isRanged: true,
        rangeIncrementFt: 20,
        reachFt: 5,
        reload: 0,
        propertyRunes: [],
      },
    ],
  };
  const grWithSnare = acquireCommon(withBlowgun, 'Snare Expert', 'free-archetype');
  assert.ok(grWithSnare.ok, JSON.stringify(grWithSnare));
  assert.ok(grWithSnare.character.feats.some((f) => f.publishedFeatSourceId === 'feats:DMetdzt1VJL2Y62i' && f.slot === 'Granted by Snare Expert'));
  const grWithWpn = acquireCommon(withBlowgun, 'Guerrilla Weaponry', 'class');
  assert.ok(grWithWpn.ok, JSON.stringify(grWithWpn));
  const upgradedBlowgun = grWithWpn.character.weapons.find((w) => w.id === 'wpn-blowgun');
  assert.equal(upgradedBlowgun?.damageDie, 4);
  assert.ok(upgradedBlowgun?.traits.includes('Deadly d4'));
  assert.ok(grWithWpn.character.feats.some((f) => f.name === 'Guerrilla Assault' && f.actions === 1));

  // Reject Snare Expert without Crafting proficiency
  const noCraft = build('Fighter', 2, { trainedSkills: ['stealth', 'survival', 'deception'] });
  const noCraftDed = acquireCommon(noCraft, 'Guerrilla Dedication', 'free-archetype', 'thievery');
  assert.ok(noCraftDed.ok, JSON.stringify(noCraftDed));
  assert.equal(acquireCommon(toLevel4(noCraftDed.character), 'Snare Expert', 'free-archetype').ok, false);

  // 5. Talisman Dabbler Dedication -> Quick Fix (grants Rapid Affixture + Affix a Talisman)
  const tdRes2 = acquireCommon(ftrL2, 'Talisman Dabbler Dedication', 'free-archetype');
  assert.ok(tdRes2.ok, JSON.stringify(tdRes2));
  const tdRes4 = acquireCommon(toLevel4(tdRes2.character), 'Quick Fix', 'free-archetype');
  assert.ok(tdRes4.ok, JSON.stringify(tdRes4));
  assert.ok(tdRes4.character.feats.some((f) => f.publishedFeatSourceId === 'feats:x9xA8P2Vlz98He7C' && f.slot === 'Granted by Quick Fix'));
  assert.ok(tdRes4.character.feats.some((f) => f.name === 'Affix a Talisman' && f.ruleStatus === 'resolved'));

  // 6. Corpse Tender Dedication -> Command Corpse (requires Harm, grants Command Undead)
  const ctL2 = grantGated(wizL2, 'Corpse Tender Dedication', 'Free Archetype 2');
  const commandCorpse = lookupCompendiumFeat('Command Corpse')!;
  const noHarmL4 = toLevel4(ctL2);
  const noHarmRec = { ...classifyImportedFeat(commandCorpse.n, 'Archetype', 4), slot: 'Free Archetype 4' };
  assert.equal(applyDomainInnateDirectFollowup(noHarmL4, { ...noHarmL4, feats: [...noHarmL4.feats, noHarmRec] }, commandCorpse), undefined);
  const harmEntry = resolveSpellEntry('Harm', 1, 'divine', 4, false, true);
  const ctWithHarm: CharacterSheet = {
    ...noHarmL4,
    spellcasters: [
      ...noHarmL4.spellcasters,
      {
        name: "Corpse Tender's Font (Innate)",
        castingSource: 'innate',
        castingType: 'innate',
        tradition: 'divine',
        ability: 'cha',
        proficiencyRank: 2,
        attackBonus: 8,
        spellDC: 18,
        slotsMax: {},
        slotsUsed: {},
        spells: [{ ...harmEntry, innateUsesPerDay: 1 }],
      },
    ],
  };
  const ctRes4 = grantGated(ctWithHarm, 'Command Corpse', 'Free Archetype 4');
  assert.ok(ctRes4.feats.some((f) => f.publishedFeatSourceId === 'feats:xYakFeP6olBsxpZN' && f.slot === 'Granted by Command Corpse'));

  // 7. Worm Caller Dedication -> Worm Sense (darkvision + tremorsense 5 ft)
  const wcL2 = grantGated(ftrL2, 'Worm Caller Dedication', 'Free Archetype 2');
  const wcRes4 = acquireCommon(toLevel4(wcL2), 'Worm Sense', 'free-archetype');
  assert.ok(wcRes4.ok, JSON.stringify(wcRes4));
  assert.equal(wcRes4.character.vision, 'darkvision');
  assert.ok(wcRes4.character.specials.includes('Tremorsense (imprecise) 5 ft'));

  // 8. Starstone Aspirant -> Norgorber's Secret (mental resistance) + Lastwall Necromantic Resistance (void resistance)
  const saL2 = grantGated(ftrL2, 'Starstone Aspirant Dedication', 'Free Archetype 2');
  const saRes4 = acquireCommon(toLevel4(saL2), "Norgorber's Secret", 'free-archetype');
  assert.ok(saRes4.ok, JSON.stringify(saRes4));
  const saDef = ownedDamageDefenses({ ...saRes4.character, side: 'pc' });
  assert.ok(saDef.resistances.some((r) => r.type === 'mental' && r.value === 2));

  const lwL2 = grantGated(ftrL2, 'Lastwall Sentry Dedication', 'Free Archetype 2');
  const lwRes4 = acquireCommon(toLevel4(lwL2), 'Necromantic Resistance', 'free-archetype');
  assert.ok(lwRes4.ok, JSON.stringify(lwRes4));
  const lwDef = ownedDamageDefenses({ ...lwRes4.character, side: 'pc' });
  assert.ok(lwDef.resistances.some((r) => r.type === 'void' && r.value === 2));

  // 9. Hellbound Aspirant Dedication -> Fiendish Arms (Hoof & Horn attacks + Invoke Infernal Flames)
  const hbL2 = grantGated(ftrL2, 'Hellbound Aspirant Dedication', 'Free Archetype 2');
  const hbRes4 = acquireCommon(toLevel4(hbL2), 'Fiendish Arms', 'free-archetype');
  assert.ok(hbRes4.ok, JSON.stringify(hbRes4));
  assert.ok(hbRes4.character.weapons.some((w) => w.name === 'Hoof' && w.damageDie === 4 && w.traits.includes('Sanctified')));
  assert.ok(hbRes4.character.weapons.some((w) => w.name === 'Horn' && w.damageDie === 6 && w.traits.includes('Sanctified')));
  assert.ok(hbRes4.character.feats.some((f) => f.name === 'Invoke Infernal Flames' && f.actions === 'free'));

  // 10. Wylderheart Dedication -> Demon-Hunting Companion (young animal companion with fiend scent)
  const whL2 = grantGated(ftrL2, 'Wylderheart Dedication', 'Free Archetype 2');
  const demonComp = lookupCompendiumFeat('Demon-Hunting Companion')!;
  const whOpts = advancementParameterOptions(toLevel4(whL2), demonComp);
  assert.ok(whOpts?.options.includes('Wolf'));
  const whRes4 = grantGated(toLevel4(whL2), 'Demon-Hunting Companion', 'Free Archetype 4', 'Wolf');
  const dhAnimal = whRes4.companions?.find((c) => c.kind === 'animal_companion' && c.subtype === 'Wolf');
  assert.ok(dhAnimal?.specialAbilities?.includes('Scent (imprecise) 30 ft (fiends only)'));

  // 11. Soul Warden Dedication -> Psychopomp Familiar (upgrades existing familiar)
  const swBase = grantGated(wizL2, 'Soul Warden Dedication', 'Free Archetype 2', 'I worship Pharasma');
  const psychoFam = lookupCompendiumFeat('Psychopomp Familiar')!;
  assert.deepEqual(advancementParameterOptions(toLevel4(swBase), psychoFam)?.options, []);
  const swWithFam: CharacterSheet = {
    ...toLevel4(swBase),
    companions: [{ ...createFamiliar(4, swBase.ac), id: swBase.id + ':fam' }],
  };
  const pfOpts = advancementParameterOptions(swWithFam, psychoFam);
  assert.deepEqual(pfOpts?.options, ['Soul Sight', 'Spirit Touch']);
  const swRes4 = acquireCommon(swWithFam, 'Psychopomp Familiar', 'free-archetype', 'Soul Sight');
  assert.ok(swRes4.ok, JSON.stringify(swRes4));
  const fam = swRes4.character.companions?.find((c) => c.kind === 'familiar');
  assert.ok(fam?.specialAbilities?.includes('Speech'));
  assert.ok(fam?.specialAbilities?.includes('Psychopomp'));
  assert.ok(fam?.specialAbilities?.some((a) => a.startsWith('Soul Sight:')));

  // 12. Champion Dedication -> Devout Magic (choice of devotion focus spell)
  const chL2Res = acquireCommon(ftrL2, 'Champion Dedication', 'free-archetype', 'Justice · Skills: acrobatics, performance');
  assert.ok(chL2Res.ok, JSON.stringify(chL2Res));
  const chL2 = chL2Res.character;
  const dmFeat = lookupCompendiumFeat('Devout Magic')!;
  const dmOpts = advancementParameterOptions(toLevel4(chL2), dmFeat);
  assert.ok(dmOpts?.options.includes('Lay on Hands'));
  assert.ok(dmOpts?.options.includes('Shields of the Spirit'));
  assert.equal(acquireCommon(toLevel4(ftrL2), 'Devout Magic', 'free-archetype', 'Lay on Hands').ok, false);
  const dmRes4 = acquireCommon(toLevel4(chL2), 'Devout Magic', 'free-archetype', 'Lay on Hands');
  assert.ok(dmRes4.ok, JSON.stringify(dmRes4));
  assert.ok(dmRes4.character.focusSpells.some((s) => s.name === 'Lay on Hands' && s.isFocus && s.rank === 2));
  assert.equal(dmRes4.character.focusPointsMax, 1);

  // 13. Beastmaster Dedication -> Additional Companion (repeatable up to 4 companions)
  const bmL2Res = acquireCommon(ftrL2, 'Beastmaster Dedication', 'free-archetype', 'Bear');
  assert.ok(bmL2Res.ok, JSON.stringify(bmL2Res));
  const bmL2 = bmL2Res.character;
  const acFeat = lookupCompendiumFeat('Additional Companion')!;
  assert.ok(advancementParameterOptions(toLevel4(bmL2), acFeat)?.options.includes('Wolf'));
  const bmRes4 = acquireCommon(toLevel4(bmL2), 'Additional Companion', 'free-archetype', 'Wolf');
  assert.ok(bmRes4.ok, JSON.stringify(bmRes4));
  assert.equal((bmRes4.character.companions ?? []).filter((c) => c.kind === 'animal_companion').length, 2);
  const bmRes4b = acquireCommon(bmRes4.character, 'Additional Companion', 'class', 'Cat');
  assert.ok(bmRes4b.ok, JSON.stringify(bmRes4b));
  assert.equal((bmRes4b.character.companions ?? []).filter((c) => c.kind === 'animal_companion').length, 3);
  const atCap: CharacterSheet = {
    ...bmRes4b.character,
    companions: [
      ...(bmRes4b.character.companions ?? []),
      { ...(bmRes4b.character.companions ?? [])[0], id: 'cap-4' },
    ],
  };
  assert.deepEqual(advancementParameterOptions(atCap, acFeat)?.options, []);

  // 14. Vampire Dedication -> Nocturnal Kindred (1/day divine innate Animal Allies, heightened from L5)
  const vpL2 = grantGated(ftrL2, 'Vampire Dedication', 'Free Archetype 2');
  const nkRes4 = acquireCommon(toLevel4(vpL2), 'Nocturnal Kindred', 'free-archetype');
  assert.ok(nkRes4.ok, JSON.stringify(nkRes4));
  const nkPool = nkRes4.character.spellcasters.find((sc) => sc.name === 'Nocturnal Kindred (Innate)');
  assert.ok(nkPool?.spells.some((s) => s.name === 'Animal Allies' && s.rank === 1 && s.innateUsesPerDay === 1));
  const ftrNoNature: CharacterSheet = {
    ...toLevel4(vpL2),
    skills: { ...vpL2.skills, nature: { ...vpL2.skills.nature, profRank: 0, modifier: 2 } },
  };
  assert.equal(acquireCommon(ftrNoNature, 'Nocturnal Kindred', 'free-archetype').ok, false);

  // 15. Infernal Pactbreaker Dedication -> Contract Blade (simple sword 1d6 S, Finesse, Magical, Parry)
  const cbRes4 = acquireCommon(toLevel4(pbL2), 'Contract Blade', 'class');
  assert.ok(cbRes4.ok, JSON.stringify(cbRes4));
  const blade = cbRes4.character.weapons.find((w) => w.name === 'Contract Blade');
  assert.ok(blade);
  assert.equal(blade.weaponCategory, 'simple');
  assert.equal(blade.group, 'sword');
  assert.equal(blade.damageDie, 6);
  assert.equal(blade.damageType, 'slashing');
  assert.ok(blade.traits.includes('Finesse') && blade.traits.includes('Magical') && blade.traits.includes('Parry'));

  // 16. Investigator Dedication -> Investigator's Stratagem (Devise a Stratagem, no Int substitution note)
  const invL2Res = acquireCommon(ftrL2, 'Investigator Dedication', 'free-archetype', 'Skills: acrobatics, performance');
  assert.ok(invL2Res.ok, JSON.stringify(invL2Res));
  const invRes4 = acquireCommon(toLevel4(invL2Res.character), "Investigator's Stratagem", 'free-archetype');
  assert.ok(invRes4.ok, JSON.stringify(invRes4));
  assert.ok(invRes4.character.feats.some((f) => f.name === 'Devise a Stratagem' && f.slot === "Granted by Investigator's Stratagem"));
  assert.ok(invRes4.character.specials.some((s) => /cannot substitute Intelligence/i.test(s)));

  // 17. Magus Dedication -> Spellstriker (Spellstrike + 1-minute recharge restriction)
  const magL2Res = acquireCommon(ftrL2, 'Magus Dedication', 'free-archetype', 'Arcane spellbook · Skills: acrobatics');
  assert.ok(magL2Res.ok, JSON.stringify(magL2Res));
  const stRes4 = acquireCommon(toLevel4(magL2Res.character), 'Spellstriker', 'free-archetype');
  assert.ok(stRes4.ok, JSON.stringify(stRes4));
  assert.ok(stRes4.character.feats.some((f) => f.name === 'Spellstrike' && f.slot === 'Granted by Spellstriker'));
  assert.equal(isArchetypeSpellstrikeOnly(stRes4.character), true);
  assert.equal(isArchetypeSpellstrikeOnly({ ...stRes4.character, className: 'Magus' }), false);

  // 18. Alchemist Dedication -> Advanced Alchemy (4 daily consumables, no +Int or versatile vials)
  const alcL2Res = acquireCommon(ftrL2, 'Alchemist Dedication', 'free-archetype', 'Skills: acrobatics');
  assert.ok(alcL2Res.ok, JSON.stringify(alcL2Res));
  const alcL2 = alcL2Res.character;
  assert.equal(advancedAlchemyCapacity(toLevel4(alcL2)), 0);
  const alcRes4 = acquireCommon({ ...toLevel4(alcL2), formulaBook: ["Alchemist's Fire", 'Elixir of Life'] }, 'Advanced Alchemy', 'free-archetype');
  assert.ok(alcRes4.ok, JSON.stringify(alcRes4));
  assert.equal(advancedAlchemyCapacity(alcRes4.character), 4);
  const refreshedDaily = refreshDailyResources(alcRes4.character, undefined);
  const totalPrepared = (refreshedDaily.advancedAlchemy ?? []).reduce((s, p) => s + p.count, 0);
  // Alchemist Dedication owns 4 versatile vials; Advanced Alchemy adds 4 daily consumables (not 4 + Int).
  assert.equal(refreshedDaily.vials?.max, 4);
  assert.equal(totalPrepared, 4);
}
