import assert from 'node:assert/strict';
import { ALL_SKILLS } from '../src/lib/pf2eRules';
import { advanceSkills } from '../src/lib/skillAdvancement';
import type { CharacterSheet, ProficiencyRank } from '../src/types/pf2e';

const deltas = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
function fixture(level: number, rank: ProficiencyRank): CharacterSheet['skills'] {
  return Object.fromEntries(ALL_SKILLS.map(s => [s.key, {
    profRank: rank, modifier: 2 + (rank ? level + rank : 0),
  }])) as CharacterSheet['skills'];
}
const capped = fixture(4, 4);
capped.athletics = { profRank: 0, modifier: 3 };
const trained = advanceSkills(capped, 'str', 4, 5, { ...deltas, str: 1 }, true);
assert.equal(trained.promotedSkill, 'athletics');
assert.deepEqual(trained.skills.athletics, { profRank: 2, modifier: 11 });
assert.equal(trained.increase, 7);
assert.equal(trained.skills.arcana.modifier, 11);
assert.equal(capped.athletics.profRank, 0);

const mixed = fixture(2, 0);
mixed.arcana = { profRank: 2, modifier: 6 };
const expert = advanceSkills(mixed, 'str', 2, 3, deltas, true);
assert.equal(expert.promotedSkill, 'arcana');
assert.deepEqual(expert.skills.arcana, { profRank: 4, modifier: 9 });
assert.equal(expert.skills.athletics.modifier, 2);
assert.equal(expert.increase, 2);

const noIncrease = advanceSkills(mixed, 'str', 2, 3, deltas, false);
assert.equal(noIncrease.promotedSkill, null);
assert.equal(noIncrease.skills.arcana.modifier, 7);
assert.equal(noIncrease.skills.athletics.modifier, 2);
assert.equal(advanceSkills(fixture(5, 4), 'int', 5, 6, deltas, true).promotedSkill, null);
assert.equal(advanceSkills(fixture(6, 4), 'int', 6, 7, deltas, true).skills.arcana.profRank, 6);
assert.equal(advanceSkills(fixture(14, 6), 'int', 14, 15, deltas, true).skills.arcana.profRank, 8);
console.log('Skill advancement tests passed');

import {advanceChosenSkills,skillIncreaseChoiceSlots} from '../src/lib/skillAdvancement';
const choice=advanceChosenSkills('Fighter',mixed,2,3,deltas,['athletics']);
assert.equal(choice.ok,true);
if(choice.ok){
 assert.deepEqual(choice.skills.athletics,{profRank:2,modifier:7});
 assert.deepEqual(choice.increases,[{skill:'athletics',fromRank:0,toRank:2}]);
 assert.equal(choice.skills.arcana.profRank,2);
}
assert.equal(mixed.athletics.profRank,0);
assert.equal(advanceChosenSkills('Fighter',mixed,1,2,deltas,['athletics']).ok,false);
assert.equal(advanceChosenSkills('Rogue',mixed,1,2,deltas,['athletics']).ok,true);
assert.equal(advanceChosenSkills('Fighter',mixed,2,3,deltas,[]).ok,false);
assert.equal(advanceChosenSkills('Fighter',mixed,2,4,deltas,['athletics']).ok,false);
assert.equal(advanceChosenSkills('Unknown',mixed,2,3,deltas,['athletics']).ok,false);
assert.equal(advanceChosenSkills('Fighter',fixture(6,4),6,7,deltas,['athletics']).ok,true);
assert.equal(advanceChosenSkills('Fighter',fixture(4,4),4,5,deltas,['athletics']).ok,false);
const swash=fixture(2,2);
const slots=skillIncreaseChoiceSlots('Swashbuckler',swash,3,'deception')!;
assert.deepEqual(slots[1],{restriction:'stylish-tricks',candidates:ALL_SKILLS.map(s=>s.key).filter(k=>k==='acrobatics'||k==='deception')});
assert.equal(advanceChosenSkills('Swashbuckler',swash,2,3,deltas,['athletics','deception'],'deception').ok,true);
assert.equal(advanceChosenSkills('Swashbuckler',swash,2,3,deltas,['athletics','society'],'deception').ok,false);
assert.equal(advanceChosenSkills('Swashbuckler',swash,2,3,deltas,['acrobatics','acrobatics'],'deception').ok,false);
assert.equal(swash.acrobatics.profRank,2);
const twice=advanceChosenSkills('Swashbuckler',fixture(2,0),2,3,deltas,['acrobatics','acrobatics'],'deception');
assert.equal(twice.ok,true);
if(twice.ok)assert.deepEqual(twice.skills.acrobatics,{profRank:4,modifier:9});

import {advanceCharacterSkillChoices} from '../src/lib/skillAdvancement';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
const hero={...createStarterRoster()[0],className:'Fighter',level:2,skills:mixed,attributes:{str:2,dex:1,con:2,int:1,wis:0,cha:0},lores:[{name:'Sailing Lore',profRank:2 as const,modifier:5}]};
const lore=advanceCharacterSkillChoices(hero,3,{...deltas,int:1},[{kind:'lore',name:'Sailing'}]);
assert.equal(lore.ok,true);
if(lore.ok){
 assert.deepEqual(lore.lores,[{name:'Sailing Lore',profRank:4,modifier:9}]);
 assert.deepEqual(lore.increases,[{lore:'Sailing Lore',fromRank:2,toRank:4}]);
}
assert.equal(hero.lores[0].profRank,2);
const newLore=advanceCharacterSkillChoices(hero,3,deltas,[{kind:'lore',name:'Architecture Lore'}]);
assert.equal(newLore.ok,true);
if(newLore.ok)assert.deepEqual(newLore.lores[1],{name:'Architecture Lore',profRank:2,modifier:6});
assert.equal(advanceCharacterSkillChoices(hero,3,deltas,[{kind:'lore',name:'Athletics'}]).ok,false);
assert.equal(advanceCharacterSkillChoices({...hero,lores:[...hero.lores,{...hero.lores[0],name:'sailing'}]},3,deltas,[{kind:'lore',name:'sailing'}]).ok,false);
const stylist={...hero,className:'Swashbuckler',subclass:'Fencer'};
assert.equal(advanceCharacterSkillChoices(stylist,3,deltas,[{kind:'lore',name:'Sailing'},{kind:'skill',skill:'deception'}]).ok,true);
assert.equal(advanceCharacterSkillChoices(stylist,3,deltas,[{kind:'skill',skill:'athletics'},{kind:'lore',name:'Sailing'}]).ok,false);
assert.equal(advanceCharacterSkillChoices({...stylist,subclass:'Unknown'},3,deltas,[{kind:'skill',skill:'athletics'},{kind:'skill',skill:'deception'}]).ok,false);
