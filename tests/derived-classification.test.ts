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
// A kind no creature trait names goes by the published creature, never the name on show.
assert.equal(recallLoreTier({traits:['animal'],recallLoreSubjects:{specific:['Dire Wolf']}},'Canine Lore'),'unspecific');
assert.equal(recallLoreTier({traits:['animal'],recallLoreSubjects:{specific:['Dire Wolf']}},'Feline Lore'),undefined);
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

import {monsterAbilityRuleKey,publishedMonsterFeatures,publishedMonsterStrikeRider} from '../src/lib/monsterRules';
import type {EnemyAbility} from '../src/types/pf2e';
const ferocity:EnemyAbility={name:'Last Stand',ruleSlug:'ferocity',actions:'reaction',type:'manual',description:'Published reaction.'};
assert.equal(publishedMonsterFeatures([ferocity]).hasFerocity,true);
assert.equal(publishedMonsterFeatures([{...ferocity,name:'Ferocity',ruleSlug:'unrelated-reaction'}]).hasFerocity,false);
assert.equal(publishedMonsterFeatures([{...ferocity,name:'Ferocity',ruleSlug:undefined}]).hasFerocity,true);
assert.equal(monsterAbilityRuleKey({name:'Old label',ruleSlug:'negative-healing'}),'void-healing');
const rider:EnemyAbility={name:'Renamed rider',ruleSlug:'sneak-attack',actions:'free',type:'passive',description:'The creature deals 1d6 extra precision damage to off-guard creatures.'};
assert.deepEqual(publishedMonsterStrikeRider(rider),{formula:'1d6',category:'precision',predicate:'off-guard'});
assert.equal(publishedMonsterStrikeRider({...rider,name:'Sneak Attack',ruleSlug:'custom-rider'}),undefined);
assert.equal(publishedMonsterStrikeRider({...rider,description:'Unrelated effect.'}),undefined);

import {weaponUsageHands,weaponAttachedToShield} from '../src/lib/weaponEquipmentFacts';
import {classCriticalEligibility} from '../src/lib/rules/integration/classCriticalPredicates';
import type {WeaponAttack} from '../src/types/pf2e';
const sword={id:'sword',name:'Longsword',weaponCategory:'martial',group:'sword',traits:[],isRanged:false} as unknown as WeaponAttack;
const crossbow={...sword,name:'Hand Crossbow',group:'crossbow',isRanged:true} as WeaponAttack;
assert.deepEqual(weaponUsageHands(crossbow),{held:1,attack:1});
assert.deepEqual(weaponUsageHands({...sword,name:'Greatsword'}),{held:2,attack:2});
assert.equal(weaponAttachedToShield({...sword,name:'Not a Shield Boss'}),false);
assert.equal(weaponAttachedToShield({...sword,name:'Renamed attachment',traits:['attached-to-shield']}),true);
assert.equal(weaponAttachedToShield({...sword,name:'Shield Boss'}),true);
const fighter={id:'fighter',className:'Fighter',level:5,conditions:[],playerFighterWeaponGroup:'sword'} as unknown as Combatant;
assert.equal(classCriticalEligibility(fighter,sword),true);
assert.equal(classCriticalEligibility(fighter,{...sword,group:'axe'}),false);
assert.equal(classCriticalEligibility({...fighter,level:4},sword),false);
const prey={id:'prey',conditions:[]} as unknown as Combatant;
const ranger={...fighter,className:'Ranger',huntedPreyId:'prey'};
assert.equal(classCriticalEligibility(ranger,sword,prey),true);
assert.equal(classCriticalEligibility(ranger,sword,{...prey,id:'other'}),false);
const rogue={...fighter,className:'Rogue'};
assert.equal(classCriticalEligibility(rogue,{...sword,traits:['finesse']},prey,true),true);
assert.equal(classCriticalEligibility(rogue,{...sword,traits:['finesse']},prey,false),false);
assert.equal(classCriticalEligibility({...fighter,className:'Wizard',level:11},sword),false);
