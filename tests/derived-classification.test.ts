import assert from 'node:assert/strict';
import {inferWeaponGroup} from '../src/lib/compendium/characterRules';
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {recallLoreTier, hasDubiousKnowledge} from '../src/lib/rules/combat/recallKnowledge';
import {matchLootToConsumable} from '../src/data/outfitterCatalog';
import {classifyFeatAcquisition} from '../src/lib/pathbuilder/feats';
import type {Combatant} from '../src/types/pf2e';

// Exact legacy lookup is allowed only to resolve identity.
assert.equal(inferWeaponGroup('Javelin'),'dart');
assert.equal(inferWeaponGroup('Unknown sword-shaped object'),'other');
const javelin=lookupEquipmentByName('Javelin')!;
assert.equal(inferWeaponGroup('Renamed bow',javelin.id),'dart');
assert.equal(inferWeaponGroup('Javelin','invalid-id'),'other');

// Taxonomy and explicit subjects, not display labels.
const target={name:'Undead Hunter',subtitle:'Warfare and Pathfinder',traits:['humanoid'],recallLoreSubjects:{specific:['Orc Scrapper'],unspecific:['Warfare']}};
assert.equal(recallLoreTier(target,'Orc Scrapper Lore'),'specific');
const renamed={...target,name:'A different name',subtitle:'An unrelated title'};
assert.equal(recallLoreTier(renamed,'Orc Scrapper Lore'),'specific');
assert.equal(recallLoreTier(target,'Humanoid Lore'),'unspecific');
assert.equal(recallLoreTier(target,'Warfare Lore'),'unspecific');
assert.equal(recallLoreTier(target,'Undead Lore'),undefined);
assert.equal(recallLoreTier(target,'Pathfinder Society Lore'),undefined);
assert.equal(recallLoreTier(target,'Orc Lore'),undefined);
assert.equal(recallLoreTier({traits:['animal']},'Engineering Lore'),undefined);
assert.equal(hasDubiousKnowledge({level:2,feats:[{name:'Not Dubious Knowledge',level:1}]} as unknown as Combatant),false);

// Preserve exact rank, do not classify named containers or ambiguous scrolls.
assert.equal(matchLootToConsumable('Scroll of Heal (Rank 2) ×2','loot')?.quantity,2);
assert.equal(matchLootToConsumable('Scroll of Heal (Rank 2) ×2','loot')?.id,'loot-shop-scroll-heal-2');
assert.equal(matchLootToConsumable('Scroll of Heal','loot'),null);
assert.equal(matchLootToConsumable('Painting of Minor Healing Potion','loot'),null);
assert.equal(matchLootToConsumable('Renamed supply','loot','shop-minor-healing-potion')?.healFormula,'1d8');
assert.equal(matchLootToConsumable('Minor Healing Potion','loot','missing'),null);

assert.equal(classifyFeatAcquisition('Fighter Dedication','Class'),'Archetype');
assert.equal(classifyFeatAcquisition('Custom Dedication-themed feat','Class'),'Class');
assert.equal(classifyFeatAcquisition('Toughness',''),'General');
assert.equal(classifyFeatAcquisition('Battle Medicine',''),'Skill');
assert.equal(classifyFeatAcquisition('Battle Medicine','General'),'General');
assert.equal(classifyFeatAcquisition('Unresolved choice','Class',true),'Archetype');
console.log('Derived classification regressions passed');
