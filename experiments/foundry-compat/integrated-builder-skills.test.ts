import assert from 'node:assert/strict';
import type {ImportedFeat,ProficiencyRank,SkillKey} from '../../src/types/pf2e';
import {ALL_SKILLS} from '../../src/lib/pf2eRules';
import {resolveFreshBuilderSkills} from '../../src/lib/rules/imports/foundryBuilderSkills';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../../src/lib/pf2eBuilderData';
const feat=(name:string,category:ImportedFeat['category'],extra:Partial<ImportedFeat>={}):ImportedFeat=>({id:name,name,category,level:1,summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:'Pathfinder Player Core',...extra});
const natural=feat('Natural Skill','Ancestry'),training=feat('Skill Training','Skill');
const zero=()=>Object.fromEntries(ALL_SKILLS.map(s=>[s.key,0])) as Record<SkillKey,ProficiencyRank>;
const choices={skilledHuman:'arcana',naturalSkill:['nature','medicine'],skillTraining:'stealth'} as const;
const owner={ancestry:'Human',heritage:'Skilled Human',level:1,intelligence:2,feats:[natural,training],choices};
let cases=0;
for(let level=1;level<=20;level++)for(const skill of ALL_SKILLS)for(const rank of [0,2,4,6,8] as const){
 const base=zero();base[skill.key]=rank;
 const result=resolveFreshBuilderSkills(base,{...owner,level,feats:[],choices:{skilledHuman:skill.key}},'translated');
 assert.equal(result.ranks[skill.key],Math.max(rank,level>=5?4:2));
 assert.deepEqual(result.applied.skilledHuman,[skill.key]);
 assert.deepEqual(result.issues,[]);
 assert.equal(base[skill.key],rank);
 assert.deepEqual(resolveFreshBuilderSkills(base,{...owner,level},'native').ranks,base);
 cases++;
}
const combined=resolveFreshBuilderSkills(zero(),{...owner,level:5},'translated');
assert.deepEqual(combined.applied,{skilledHuman:['arcana'],naturalSkill:['nature','medicine'],skillTraining:['stealth']});
assert.equal(combined.ranks.arcana,4);
for(const s of ['nature','medicine','stealth'] as const)assert.equal(combined.ranks[s],2);
for(const naturalSkill of [[],['nature'],['nature','nature'],['arcana','nature'],Array(2),['nature',undefined]] as any[]){
 const result=resolveFreshBuilderSkills(zero(),{...owner,choices:{...choices,naturalSkill}},'translated');
 assert.equal(result.applied.naturalSkill,undefined);
 assert.equal(result.ranks.nature,0);assert.equal(result.ranks.medicine,0);
}
assert.equal(resolveFreshBuilderSkills(zero(),{...owner,intelligence:0},'translated').applied.skillTraining,undefined);
assert.equal(resolveFreshBuilderSkills(zero(),{...owner,ancestry:'Elf'},'translated').applied.naturalSkill,undefined);
assert.equal(resolveFreshBuilderSkills(zero(),{...owner,feats:[{...natural,ruleStatus:'custom'}]},'translated').applied.naturalSkill,undefined);
assert.equal(resolveFreshBuilderSkills(zero(),{...owner,feats:[training,training]},'translated').applied.skillTraining,undefined);
const trained=zero();trained.stealth=2;
assert.equal(resolveFreshBuilderSkills(trained,owner,'translated').applied.skillTraining,undefined);
assert.equal(resolveFreshBuilderSkills(zero(),{...owner,choices:{...choices,skillTraining:'nature'}},'translated').applied.skillTraining,undefined);
let builderCases=0;
for(const level of [1,3,5,10,20]){
 const draft={...createRecommendedDraft('Wizard',level),ancestryName:'Human',heritageName:'Skilled Human',selectedFeats:['Natural Skill','Skill Training']};
 const native=buildCharacterSheetFromDraft(draft,'native');
 const free=ALL_SKILLS.map(s=>s.key).filter(k=>native.skills[k].profRank===0);
 assert.ok(free.length>=4);
 const selected={skilledHuman:free[0],naturalSkill:[free[1],free[2]],skillTraining:free[3]};
 const pilot=buildCharacterSheetFromDraft({...draft,builderSkillChoices:selected},'translated');
 assert.equal(pilot.heritageSkillChoice,free[0]);
 assert.equal(pilot.feats.find(f=>f.name.toLowerCase()==='natural skill')?.extra,free.slice(1,3).join(', '),JSON.stringify(pilot.feats));
 assert.equal(pilot.feats.find(f=>f.name.toLowerCase()==='skill training')?.extra,free[3]);
 for(const skill of ALL_SKILLS){
  const expected=skill.key===free[0]?(level>=5?4:2):free.slice(1,4).includes(skill.key)?2:native.skills[skill.key].profRank;
  assert.equal(pilot.skills[skill.key].profRank,expected);
  assert.equal(pilot.skills[skill.key].modifier,pilot.attributes[skill.ability]+(expected?level+expected:0));
 }
 const removed=buildCharacterSheetFromDraft({...draft,selectedFeats:[],builderSkillChoices:selected},'translated');
 assert.equal(removed.skills[free[1]].profRank,0);assert.equal(removed.skills[free[3]].profRank,0);
 assert.equal(JSON.parse(JSON.stringify(pilot)).heritageSkillChoice,free[0]);
 builderCases++;
}
console.log(JSON.stringify({scope:'selected skill source choices, heritage level progression and actual fresh builder',cases,builderCases}));
