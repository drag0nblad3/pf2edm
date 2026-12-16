import assert from 'node:assert/strict';
import type {CharacterSheet,ExplorationHotspot} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {resolveExplorationCheck,resolveExplorationAttempt,resolveKnowledgeFollowUp} from '../src/lib/campaignExploration';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
import {sessionSkillModifiers} from '../src/lib/campaigns/challengeChecks';
import {familiarSkillSupport} from '../src/lib/rules/exploration/familiarSkillSupport';

export function verifyKnowledgeFollowups(base:CharacterSheet,trail:ExplorationHotspot){
 const actor={...base,level:3,feats:[{...classifyImportedFeat('Survey Wildlife','Skill',1),publishedFeatSourceId:'feats:tGIXuk0XeWmG04CX'}],skills:{...base.skills,survival:{...base.skills.survival,profRank:4 as const,modifier:10},nature:{...base.skills.nature,profRank:2 as const,modifier:8},society:{...base.skills.society,profRank:2 as const,modifier:8}}};
 const scene={...trail,wildlifeFollowUp:{skill:'nature' as const,dc:16,outcomes:{success:'Species identified',failure:'Unknown'},setFlagOnSuccess:'species'}};
 const check=resolveExplorationCheck(scene,[actor],actor.id);
 assert.ok(check);
 const expected=explorationSkillModifier(actor,'nature','recall-knowledge',{extra:[...sessionSkillModifiers(actor,'nature'),...familiarSkillSupport(actor,'nature',undefined)]});
 const follow=resolveKnowledgeFollowUp(scene,check,'success',()=>12);
 assert.equal(follow?.check.modifier,expected-2);
 assert.equal(follow?.flag,'species');assert.equal(follow?.name,'Survey Wildlife');
 assert.equal(resolveKnowledgeFollowUp(scene,check,'failure',()=>{throw Error('unexpected follow-up')}),undefined);
 assert.equal(resolveKnowledgeFollowUp({...scene,wildlifeFollowUp:undefined},check,'success',()=>12),undefined);
 assert.equal(resolveKnowledgeFollowUp(scene,{...check,actor:{...actor,feats:[]}},'success',()=>12),undefined);
 assert.equal(resolveKnowledgeFollowUp(scene,{...check,actor:{...actor,feats:actor.feats.map(f=>({...f,sourceLink:undefined,publishedFeatSourceId:'feats:wrong'}))}},'success',()=>12),undefined);
 const master={...actor,level:7,skills:{...actor.skills,survival:{...actor.skills.survival,profRank:6 as const,modifier:14}}};
 const masterExpected=explorationSkillModifier(master,'nature','recall-knowledge',{extra:[...sessionSkillModifiers(master,'nature'),...familiarSkillSupport(master,'nature',undefined)]});
 assert.equal(resolveKnowledgeFollowUp(scene,resolveExplorationCheck(scene,[master],master.id),'criticalSuccess',()=>12)?.check.modifier,masterExpected);
 const dubious={...actor,feats:[{...classifyImportedFeat('Dubious Knowledge','Skill',1),publishedFeatSourceId:'feats:1Bt7uCW2WI4sM84P'}]};
 const h:ExplorationHotspot={id:'dubious',label:'Old records',description:'Recall a historical fact',checkAction:'recall-knowledge-ancient-history',skill:'society',isSecret:true,dc:18,outcomes:{success:'Known',failure:'Unknown',criticalFailure:'Mistaken'},dubiousFacts:['The site was abandoned','The site was destroyed']};
 const rk=resolveExplorationCheck(h,[dubious],dubious.id)!;
 assert.ok(rk);
 const fail=resolveExplorationAttempt(h,rk,()=>10,17);
 assert.equal(fail?.check?.degree,'failure');assert.equal(fail?.succeeded,false);assert.ok(fail?.narrative.includes('The site was abandoned / The site was destroyed'));
 assert.equal(resolveExplorationAttempt(h,rk,()=>10,7)?.narrative,'Mistaken');
 assert.equal(resolveExplorationAttempt(h,rk,()=>10,18)?.narrative,'Known');
 assert.equal(resolveExplorationAttempt({...h,dubiousFacts:undefined},rk,()=>10,17)?.narrative,'Unknown');
 assert.equal(resolveExplorationAttempt(h,{...rk,actor:{...dubious,feats:[]}},()=>10,17)?.narrative,'Unknown');
}
