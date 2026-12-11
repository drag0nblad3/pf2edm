import assert from 'node:assert/strict';
import { calculateFallingDamage } from '../src/lib/pf2eRules';
import { DAILY_PREPARATION_MINUTES, takeDailyRest, type RestClock } from '../src/lib/restTracking';

// Player Core: only falls of more than 5 feet deal damage.
assert.equal(calculateFallingDamage(5, false), 0);
assert.equal(calculateFallingDamage(10, false), 5);
assert.equal(calculateFallingDamage(15, true, 2), 0, 'Cat Fall treats 15 ft as 5 ft');
assert.equal(calculateFallingDamage(60, true, 4), 17);

// Daily preparations take an hour after the 8-hour rest.
const clock = { day: 1, totalMinutes: 600, minutesSinceDailyPrep: 600, shortRestsToday: 0, log: [] } as unknown as RestClock;
const rested = takeDailyRest(clock, 'rest');
assert.equal(DAILY_PREPARATION_MINUTES, 60);
assert.equal(rested.totalMinutes, 600 + 9 * 60);
assert.equal(rested.minutesSinceDailyPrep, 0);
assert.equal(rested.day, 2);
console.log('Ported core rules: falling and daily preparation timing passed');

import { tacticalSkillTrainingAllows } from '../src/lib/rules/exploration/skillTrainingFeats';
// Feint and Disarm are trained-only; Trip, Shove and Reposition are not.
assert.equal(tacticalSkillTrainingAllows({ skillRanks: { deception: 0 } }, 'feint'), false);
assert.equal(tacticalSkillTrainingAllows({ skillRanks: { deception: 2 } }, 'feint'), true);
assert.equal(tacticalSkillTrainingAllows({ skillRanks: { athletics: 0 } }, 'disarm'), false);
assert.equal(tacticalSkillTrainingAllows({ skillRanks: { athletics: 0 } }, 'reposition'), true);
assert.equal(tacticalSkillTrainingAllows({ skillRanks: { athletics: 0 } }, 'trip'), true);
console.log('Trained-only Feint and Disarm passed');

import type {ImportedFeat} from '../src/types/pf2e';
import { strikeLethality } from '../src/lib/rules/combat/statistics';
// Nonlethal attacks: -2 only when the choice differs from the weapon's trait.
assert.deepEqual(strikeLethality({ traits: ['agile'] }), { nonlethal: false, penalty: 0 });
assert.deepEqual(strikeLethality({ traits: ['agile'] }, true), { nonlethal: true, penalty: -2 });
assert.deepEqual(strikeLethality({ traits: ['nonlethal', 'agile'] }), { nonlethal: true, penalty: 0 });
assert.deepEqual(strikeLethality({ traits: ['Nonlethal'] }, false), { nonlethal: false, penalty: -2 });
console.log('Nonlethal attack choice passed');
const wrestlerLethality={side:'pc' as const,level:2,feats:[{id:'wrestler-root',name:'Wrestler Dedication',category:'Archetype',level:2,publishedFeatSourceId:'feats:5npovgLMUlvtot2J'} as ImportedFeat]};
assert.deepEqual(strikeLethality({traits:['unarmed','nonlethal']},false,wrestlerLethality),{nonlethal:false,penalty:0});
assert.deepEqual(strikeLethality({traits:['nonlethal']},false,wrestlerLethality),{nonlethal:false,penalty:-2});
assert.deepEqual(strikeLethality({traits:['unarmed','nonlethal']},undefined,wrestlerLethality),{nonlethal:true,penalty:0});
assert.equal(strikeLethality({traits:['unarmed','nonlethal']},false,{...wrestlerLethality,level:1}).penalty,-2);

// Stage Fighting (Gladiator level 4) removes only the nonlethal-choice penalty.
const gladiatorRoot={id:'gladiator-root',name:'Gladiator Dedication',category:'Archetype',level:2,slot:'Free Archetype 2',publishedFeatSourceId:'feats:Dm0YMEvSY0qg0jA0'} as ImportedFeat;
const stageFighting={id:'stage-fighting',name:'Stage Fighting',category:'Archetype',level:4,slot:'Free Archetype 4',publishedFeatSourceId:'feats:1wTXeBrYU6BVEEOn'} as ImportedFeat;
const gladiator={side:'pc' as const,level:4,feats:[gladiatorRoot,stageFighting]};
assert.deepEqual(strikeLethality({traits:['agile']},true,gladiator),{nonlethal:true,penalty:0});
assert.deepEqual(strikeLethality({traits:['unarmed']},true,gladiator),{nonlethal:true,penalty:0});
assert.deepEqual(strikeLethality({traits:['nonlethal']},false,gladiator),{nonlethal:false,penalty:-2});
for(const invalid of [{...gladiator,feats:[stageFighting]},{...gladiator,level:3},{...gladiator,feats:[gladiatorRoot,{...stageFighting,publishedFeatSourceId:'feats:forged'}]},{...gladiator,feats:[gladiatorRoot,stageFighting,stageFighting]}]){
 assert.equal(strikeLethality({traits:[]},true,invalid).penalty,-2);
}


import { adoptedAncestryChoice, auditAncestryFeatSlots } from '../src/lib/ancestryFeatSlots';
// Adopted Ancestry opens the chosen ancestry's (non-lineage) feats.
assert.equal(adoptedAncestryChoice('Adopted Ancestry (Elf)'), 'elf');
assert.equal(adoptedAncestryChoice('Adopted Ancestry: Half-Elf'), 'aiuvarin');
const human = { ancestryName: 'Human', heritageName: 'Skilled Human', level: 5 };
assert.deepEqual(auditAncestryFeatSlots({ ...human, selectedFeats: ['Otherworldly Magic'] }).unmatched, ['Otherworldly Magic']);
const adopted = auditAncestryFeatSlots({ ...human, selectedFeats: ['Adopted Ancestry (Elf)', 'Otherworldly Magic'] });
assert.deepEqual(adopted.unmatched, []);
assert.equal(adopted.used, 1);
console.log('Adopted Ancestry passed');

import { heritageAthleticsDegree } from '../src/lib/ancestryHeritageRules';
import { isOffGuardAgainst } from '../src/lib/rules/combat/statistics';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import type { Combatant } from '../src/types/pf2e';
// Sure Feet: Climb/Balance success becomes a critical success; not off-guard while climbing.
const sure = { side: 'pc', playerAncestry: 'Halfling', playerHeritage: 'Gutsy Halfling', level: 1, feats: [{ name: 'Sure Feet', level: 1 }] } as unknown as Combatant;
assert.equal(heritageAthleticsDegree(sure, 'climb', 'success'), 'criticalSuccess');
assert.equal(heritageAthleticsDegree(sure, 'balance', 'success'), 'criticalSuccess');
assert.equal(heritageAthleticsDegree({ ...sure, feats: [] }, 'climb', 'success'), 'success');
const climber = { ...sure, id: 'h', conditions: [{ name: 'Climbing' }] } as unknown as Combatant;
assert.equal(isOffGuardAgainst(climber, null, []).offGuard, false);
assert.equal(isOffGuardAgainst({ ...climber, feats: [] }, null, []).offGuard, true);

// Iron Fists: fists lose nonlethal and gain shove.
const orc = { ...createRecommendedDraft('Fighter', 1), ancestryName: 'Orc', heritageName: 'Hold-Scarred Orc', secondaryWeaponId: 'fist' };
const fistTraits = (feats: string[]) => buildCharacterSheetFromDraft({ ...orc, selectedFeats: [...orc.selectedFeats, ...feats] }).weapons.find((w) => w.id === 'wpn-b-fist')!.traits;
assert.ok(fistTraits([]).includes('Nonlethal'));
assert.ok(!fistTraits(['Iron Fists']).includes('Nonlethal'));
assert.ok(fistTraits(['Iron Fists']).includes('Shove'));
console.log('Sure Feet and Iron Fists passed');

import { addSpellStatusDamage, burnItSpellBonus } from '../src/lib/spellEffects';
// Burn It!: status bonus of half the spell rank (min 1) to all-fire spell damage.
const goblin = { level: 5, feats: [{ name: 'Burn It!', level: 1 }] } as unknown as Combatant;
assert.equal(burnItSpellBonus(goblin, 3, [{ type: 'fire', amount: 10 }]), 1);
assert.equal(burnItSpellBonus(goblin, 6, [{ type: 'fire', amount: 10 }]), 3);
assert.equal(burnItSpellBonus(goblin, 6, [{ type: 'cold', amount: 10 }]), 0);
assert.equal(burnItSpellBonus({ ...goblin, feats: [] }, 6, [{ type: 'fire', amount: 10 }]), 0);
// Status bonuses don't stack: the higher one applies.
assert.equal(addSpellStatusDamage([{ type: 'fire', amount: 10 }], 2, goblin, 6)[0].amount, 13);
assert.equal(addSpellStatusDamage([{ type: 'fire', amount: 10 }], 4, goblin, 6)[0].amount, 14);
console.log('Burn It! passed');

import { resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { spellTargetCount } from '../src/lib/rules/integration/spellTargetSelection';
// Heightened Fear (3rd) and Slow (6th) target several creatures.
assert.equal(spellTargetCount(resolveSpellEntry('Fear', 1, 'arcane', 5)), undefined);
assert.deepEqual(spellTargetCount(resolveSpellEntry('Fear', 3, 'arcane', 5)), { min: 1, max: 5 });
assert.equal(resolveSpellEntry('Slow', 3, 'arcane', 5).targetType, 'singleEnemy');
assert.deepEqual(spellTargetCount(resolveSpellEntry('Slow', 6, 'arcane', 11)), { min: 1, max: 10 });
console.log('Heightened Fear and Slow targets passed');

import { heritageSeekModifiers } from '../src/lib/ancestryHeritageRules';
import { keenEyesTargetDC } from '../src/lib/rules/integration/keenEyes';
// Whisper Elf and Sensate Gnome senses.
const whisper = { side: 'pc', sourceCharacterId: 'e', playerAncestry: 'Elf', playerHeritage: 'Whisper Elf', conditions: [] } as unknown as Combatant;
assert.equal(keenEyesTargetDC(whisper, 11), 9);
assert.equal(keenEyesTargetDC(whisper, 5), 3);
assert.equal(keenEyesTargetDC({ ...whisper, conditions: [{ name: 'Deafened' }] } as Combatant, 11), 11);
assert.equal(heritageSeekModifiers(whisper, 30, 'hidden')[0]?.value, 2);
assert.equal(heritageSeekModifiers(whisper, 35, 'hidden').length, 0);
const sensate = { ...whisper, playerAncestry: 'Gnome', playerHeritage: 'Sensate Gnome' } as Combatant;
assert.equal(heritageSeekModifiers(sensate, 20, 'undetected')[0]?.value, 2);
assert.equal(heritageSeekModifiers(sensate, 20, 'hidden').length, 0);
console.log('Whisper Elf and Sensate Gnome passed');
