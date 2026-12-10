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
const earlyExpert=fixture(1,2);
for(const className of ['Rogue','Investigator']){
 const result=advanceChosenSkills(className,earlyExpert,1,2,deltas,['arcana']);
 assert.equal(result.ok,true);
 if(result.ok)assert.deepEqual(result.skills.arcana,{profRank:4,modifier:8});
 assert.equal(advanceChosenSkills(className,fixture(1,4),1,2,deltas,['arcana']).ok,false);
}
assert.equal(advanceChosenSkills('Fighter',earlyExpert,1,2,deltas,['arcana']).ok,false);
assert.equal(advanceSkills(earlyExpert,'int',1,2,deltas,true).skills.arcana.profRank,4);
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
const earlyLore=advanceCharacterSkillChoices({...hero,className:'Rogue',level:1,skills:earlyExpert,lores:[{name:'Sailing Lore',profRank:2,modifier:4}]},2,deltas,[{kind:'lore',name:'Sailing'}]);
assert.equal(earlyLore.ok,true);
if(earlyLore.ok)assert.deepEqual(earlyLore.lores,[{name:'Sailing Lore',profRank:4,modifier:7}]);
const newLore=advanceCharacterSkillChoices(hero,3,deltas,[{kind:'lore',name:'Architecture Lore'}]);
assert.equal(newLore.ok,true);
if(newLore.ok)assert.deepEqual(newLore.lores[1],{name:'Architecture Lore',profRank:2,modifier:6});
assert.equal(advanceCharacterSkillChoices(hero,3,deltas,[{kind:'lore',name:'Athletics'}]).ok,false);
assert.equal(advanceCharacterSkillChoices({...hero,lores:[...hero.lores,{...hero.lores[0],name:'sailing'}]},3,deltas,[{kind:'lore',name:'sailing'}]).ok,false);
const stylist={...hero,className:'Swashbuckler',subclass:'Fencer'};
assert.equal(advanceCharacterSkillChoices(stylist,3,deltas,[{kind:'lore',name:'Sailing'},{kind:'skill',skill:'deception'}]).ok,true);
assert.equal(advanceCharacterSkillChoices(stylist,3,deltas,[{kind:'skill',skill:'athletics'},{kind:'lore',name:'Sailing'}]).ok,false);
assert.equal(advanceCharacterSkillChoices({...stylist,subclass:'Unknown'},3,deltas,[{kind:'skill',skill:'athletics'},{kind:'skill',skill:'deception'}]).ok,false);

import {createLevelAdvancementDraft,levelDraftMatchesActor,levelAdvancementRequirements,stageLevelSkillChoices,stageLevelFeatChoices} from '../src/lib/campaigns/levelAdvancementDraft';
const draft=createLevelAdvancementDraft(hero)!;
assert.ok(draft);
assert.equal(draft.toLevel,3);
assert.equal(levelDraftMatchesActor(hero,JSON.parse(JSON.stringify(draft))),true);
assert.equal(levelDraftMatchesActor({...hero,level:3},draft),false);
assert.equal(levelDraftMatchesActor({...hero,id:'another-character'},draft),false);
assert.equal(levelDraftMatchesActor(hero,{...draft,sourceRevision:'stale'}),false);
assert.equal(levelAdvancementRequirements(hero,draft)?.boostCount,0);
assert.equal(levelAdvancementRequirements(hero,draft)?.skillSlots.length,1);
assert.equal(levelAdvancementRequirements(hero,draft)?.featSlots[0].kind,'general');
assert.equal(stageLevelSkillChoices(hero,draft,hero.attributes).ok,false);
const chosenDraft={...draft,skillChoices:[{kind:'lore' as const,name:'Sailing'}]};
assert.equal(stageLevelSkillChoices(hero,chosenDraft,hero.attributes).ok,true);
assert.equal(stageLevelSkillChoices(hero,chosenDraft,{...hero.attributes,int:2}).ok,false);
assert.equal(stageLevelFeatChoices(hero,chosenDraft,hero).ok,false);
const levelFour={...hero,level:4,attributes:{...hero.attributes,str:4},iconicPartialBoosts:[]};
const boostDraft={...createLevelAdvancementDraft(levelFour)!,boosts:['str','dex','con','wis'] as const};
const selected={...boostDraft,boosts:[...boostDraft.boosts],skillChoices:[{kind:'skill' as const,skill:'athletics' as const}]};
const nextAttributes={...levelFour.attributes,dex:2,con:3,wis:1};
assert.equal(stageLevelSkillChoices(levelFour,selected,nextAttributes).ok,true);
assert.equal(stageLevelSkillChoices(levelFour,selected,{...nextAttributes,str:5}).ok,false);
assert.equal(stageLevelSkillChoices({...levelFour,iconicPartialBoosts:['str']},selected,{...nextAttributes,str:5}).ok,true);
assert.equal(stageLevelSkillChoices(levelFour,{...selected,boosts:['str','str','con','wis']},nextAttributes).ok,false);

const intelligent={...levelFour,ancestry:'Human',heritage:'Versatile Human',languages:['Common'],attributes:{...levelFour.attributes,int:2}};
const intDraft={...createLevelAdvancementDraft(intelligent)!,boosts:['int','dex','con','wis'] as const};
const intChoices={...intDraft,boosts:[...intDraft.boosts],skillChoices:[{kind:'skill' as const,skill:'athletics' as const}]};
const intAttributes={...intelligent.attributes,int:3,dex:2,con:3,wis:1};
assert.equal(levelAdvancementRequirements(intelligent,intChoices)?.intelligenceGrant,true);
assert.equal(stageLevelSkillChoices(intelligent,intChoices,intAttributes).ok,false);
const learned={...intChoices,intelligenceTraining:{kind:'skill' as const,skill:'athletics' as const},intelligenceLanguage:'dwarven'};
const gained=stageLevelSkillChoices(intelligent,learned,intAttributes);
assert.equal(gained.ok,true);
if(gained.ok){
 assert.deepEqual(gained.skills.athletics,{profRank:4,modifier:11});
 assert.deepEqual(gained.languages,['Common','Dwarven']);
 assert.equal(gained.increases.length,2);
}
assert.equal(intelligent.skills.athletics.profRank,0);
assert.equal(stageLevelSkillChoices(intelligent,{...learned,intelligenceLanguage:'Common'},intAttributes).ok,false);
assert.equal(stageLevelSkillChoices(intelligent,{...learned,intelligenceLanguage:'Invented Language'},intAttributes).ok,false);
assert.equal(stageLevelSkillChoices(intelligent,{...learned,intelligenceTraining:{kind:'skill',skill:'arcana'}},intAttributes).ok,false);
const loreTraining=stageLevelSkillChoices(intelligent,{...learned,intelligenceTraining:{kind:'lore',name:'Architecture'}},intAttributes);
assert.equal(loreTraining.ok,true);
if(loreTraining.ok)assert.deepEqual(loreTraining.lores.find(l=>l.name==='Architecture Lore'),{name:'Architecture Lore',profRank:2,modifier:10});
const partialInt={...intelligent,attributes:{...intelligent.attributes,int:4}};
assert.equal(levelAdvancementRequirements(partialInt,intChoices)?.intelligenceGrant,false);
assert.equal(stageLevelSkillChoices(partialInt,learned,{...intAttributes,int:4}).ok,false);
assert.equal(stageLevelSkillChoices(partialInt,intChoices,{...intAttributes,int:4}).ok,true);

import {stageDirectClassFeatures} from '../src/lib/campaigns/levelAdvancementDraft';
const clean={...hero,feats:[],specials:[],maxHp:25,currentHp:15};
const fighterThree={...clean,level:3,maxHp:35,currentHp:25};
const direct=stageDirectClassFeatures(clean,fighterThree);
assert.equal(direct.ok,true);
if(direct.ok){
 assert.equal(direct.character.feats.find(f=>f.name==='Bravery')?.publishedFeatSourceId,'class-features:GJKJafDGuX4BeAeN');
 assert.equal(direct.character.feats.find(f=>f.name==='Bravery')?.level,3);
 assert.equal(direct.unresolved.length,0);
 assert.equal(stageDirectClassFeatures(clean,direct.character).ok,true);
}
assert.deepEqual(clean.feats,[]);
const fighterFour={...clean,level:4};
const mandatoryChoice=stageDirectClassFeatures(fighterFour,{...fighterFour,level:5});
assert.equal(mandatoryChoice.ok,true);
if(mandatoryChoice.ok){
 assert.ok(mandatoryChoice.unresolved.some(g=>g.name==='Fighter Weapon Mastery'));
 assert.ok(!mandatoryChoice.character.feats.some(f=>f.name==='Fighter Weapon Mastery'));
}
const clericTwo={...clean,className:'Cleric'};
const nestedGrant=stageDirectClassFeatures(clericTwo,{...clericTwo,level:3});
assert.equal(nestedGrant.ok,true);
if(nestedGrant.ok)assert.ok(nestedGrant.unresolved.some(g=>g.name==='Second Doctrine'));
