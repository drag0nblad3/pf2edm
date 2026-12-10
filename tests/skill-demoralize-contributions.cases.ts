import assert from 'node:assert/strict';
import {skillActionContributions} from '../src/lib/rules/combat/skillActionContributions';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';

const actor={level:7,playerAttributes:{str:5,dex:0,con:0,int:0,wis:0,cha:0},skillRanks:{intimidation:6 as const},feats:[
 classifyImportedFeat('Intimidating Prowess','Skill',2),classifyImportedFeat('Terrified Retreat','Skill',7)]};
const context={action:'demoralize' as const,skill:'intimidation' as const,physicalMenace:true,targetLevel:6};
const result=skillActionContributions(actor,{...context,degree:'criticalSuccess'});
assert.equal(result.modifiers[0].value,2);
assert.equal(result.ignoreLanguagePenalty,true);
assert.deepEqual(result.grants,[{name:'Fleeing',durationRounds:1,expiresAt:'end'}]);
assert.equal(skillActionContributions({...actor,playerAttributes:{...actor.playerAttributes,str:3}},context).modifiers[0].value,1);
assert.equal(skillActionContributions(actor,{...context,physicalMenace:false}).ignoreLanguagePenalty,false);
assert.deepEqual(skillActionContributions(actor,{...context,targetLevel:7,degree:'criticalSuccess'}).grants,[]);
assert.deepEqual(skillActionContributions(actor,{...context,skill:'performance',degree:'criticalSuccess'}).modifiers,[]);
assert.deepEqual(skillActionContributions({...actor,feats:[]},context),{modifiers:[],ignoreLanguagePenalty:false,grants:[]});
