import {authoredSkillModifiers,authoredSkillChoices,authoredDegreeAdjustments} from '../src/lib/rules/exploration/authoredSkillActions';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import assert from 'node:assert/strict';
import type {CharacterSheet,ExplorationHotspot} from '../src/types/pf2e';
import {resolveExplorationCheck,resolveExplorationAssurance,resolveExplorationAttempt,resolveDialogueAttempt} from '../src/lib/campaignExploration';
import {ancestrySocialModifiers} from '../src/lib/ancestrySocialPassives';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {flexibleStudies,ancestralLongevity,agelessSpirit,ancientMemories,ancestryPreparedSkillOptions,ancestryPreparedSkillSources,validAncestryPreparationChoices,preparedAncestryResistances} from '../src/lib/ancestryPreparedChoices';
import {effectiveExplorationSkillRank,projectExplorationTemporarySkill} from '../src/lib/rules/integration/temporaryMutagenSkills';
import {resolveSqueeze,squeezeEligibility} from '../src/lib/rules/exploration/squeeze';
import {followExpertStealth} from '../src/lib/rules/combat/encounterExplorationSetup';
import {followerCircumstance} from '../src/lib/rules/exploration/lowLevelSkillFeats';
import {canAttemptSkillAction,trainedActionAccessModifiers} from '../src/lib/rules/exploration/skillActionAccess';
import {skillOutcomeContributions} from '../src/lib/rules/exploration/skillOutcomeRules';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
export function verifyAncestrySkillAccess(lock:ExplorationHotspot,lockActor:CharacterSheet,noviceLock:CharacterSheet){
const watched={...lockActor,ancestry:'Awakened Animal',level:1,explorationActivity:'Follow the Expert' as const,feats:[{...classifyImportedFeat('Learn by Watching','Ancestry',1),slot:'Ancestry Feat 1'}],skills:{...lockActor.skills,stealth:{modifier:2,profRank:0 as const}}};
const leader={...lockActor,skills:{...lockActor.skills,stealth:{modifier:8,profRank:4 as const}}};
assert.equal(followExpertStealth(watched,leader,0).effectiveStealth,5);
assert.equal(followExpertStealth({...watched,feats:[]},leader,0).effectiveStealth,3);
assert.equal(followExpertStealth({...watched,ancestry:'Human'},leader,0).effectiveStealth,3);
assert.equal(followExpertStealth({...watched,skills:{...watched.skills,stealth:{modifier:5,profRank:2}}},leader,0).effectiveStealth,5);
const drillFeat={...classifyImportedFeat('Expert Drill Sergeant','Ancestry',5),slot:'Ancestry Feat 5'};
const drillLeader={...leader,ancestry:'Hobgoblin',heritage:'Other',level:5,feats:[drillFeat]};
assert.equal(followExpertStealth(watched,drillLeader,0).totalCirc,3);
assert.equal(followExpertStealth(watched,drillLeader,4).totalCirc,4);
assert.equal(followerCircumstance(watched,6,drillLeader),4);
assert.equal(followerCircumstance(watched,8,drillLeader),4);
assert.equal(followerCircumstance(watched,2,drillLeader),0);
for(const invalid of [{...drillLeader,feats:[]},{...drillLeader,ancestry:'Human'},{...drillLeader,level:4},{...drillLeader,feats:[{...drillFeat,slot:undefined}]},{...drillLeader,feats:[{...drillFeat,sourceLink:undefined,publishedFeatSourceId:undefined}]}])
 assert.equal(followExpertStealth(watched,invalid,0).totalCirc,2);
const keen={...watched,level:5,feats:[{...classifyImportedFeat('Keen Follower','General',3),slot:'General Feat 3'}]};
assert.equal(followerCircumstance(keen,4,drillLeader),3);
assert.equal(followerCircumstance(keen,6,drillLeader),4);
const combatLeader={side:'pc',sourceCharacterId:drillLeader.id,playerAncestry:'Hobgoblin',playerHeritage:'Other',level:5,feats:[drillFeat]};
assert.equal(followerCircumstance(watched,4,combatLeader),3);
assert.equal(followerCircumstance(watched,4,{...combatLeader,sourceCharacterId:undefined}),2);
assert.equal(followerCircumstance(watched,4,{...combatLeader,masterCombatantId:'master'}),2);
const insightFeat={...classifyImportedFeat('Ancestral Insight','Ancestry',1),slot:'Ancestry Feat 1'};
const insightOwner:CharacterSheet={...lockActor,ancestry:'Azarketi',level:1,feats:[insightFeat],lores:[{name:'Azlanti Lore',modifier:9,profRank:2}],skills:{...lockActor.skills,society:{modifier:0,profRank:0},arcana:{modifier:0,profRank:0},nature:{modifier:0,profRank:0},occultism:{modifier:0,profRank:0},religion:{modifier:0,profRank:0}}};
const insightScene:ExplorationHotspot={id:'ancestral-history',label:'Ancient ruins',description:'Recall the origin of the ruins',skill:'society',checkAction:'recall-knowledge-ancient-history',isSecret:true,dc:30,alternateLore:{names:['Azlanti Lore'],dc:30},outcomes:{success:'Recognized',failure:'Unknown',criticalFailure:'Misidentified'}};
const insightCheck=resolveExplorationCheck(insightScene,[insightOwner],'auto')!;
assert.equal(insightCheck.actionLore?.name,'Azlanti Lore');
assert.equal(resolveExplorationAttempt(insightScene,insightCheck,()=>1)?.check?.degree,'failure');
assert.equal(resolveExplorationAttempt(insightScene,{...insightCheck,actor:{...insightOwner,feats:[]}},()=>1)?.check?.degree,'criticalFailure');
assert.equal(resolveExplorationAttempt(insightScene,{...insightCheck,actionLore:{name:'Other Lore',rank:2}},()=>1)?.check?.degree,'criticalFailure');
assert.equal(skillOutcomeContributions(insightOwner,'recall-knowledge','lore',2,{loreName:'Alghollthu Lore',rolled:true}).degreeAdjustments[0]?.to,'failure');
assert.equal(skillOutcomeContributions(insightOwner,'recall-knowledge','lore',2,{loreName:'Azlanti Lore',rolled:false}).degreeAdjustments.length,0);
const rivethunRoot={...classifyImportedFeat('Rivethun Disciple','Ancestry',1),slot:'Ancestry Feat 1'};
const rivethun:CharacterSheet={...lockActor,ancestry:'Dwarf',level:1,feats:[rivethunRoot],persistentConditions:[{name:'Clumsy',value:1}],skills:{...lockActor.skills,crafting:{modifier:5,profRank:2},athletics:{modifier:5,profRank:2}}};
assert.equal(explorationSkillModifier(rivethun,'crafting','repair'),explorationSkillModifier({...rivethun,feats:[]},'crafting','repair')+1);
assert.equal(explorationSkillModifier(rivethun,'athletics','climb'),explorationSkillModifier({...rivethun,feats:[]},'athletics','climb'));
const stupefied={...rivethun,persistentConditions:[{name:'Stupefied' as const,value:1}]};
assert.equal(explorationSkillModifier(stupefied,'athletics','climb'),explorationSkillModifier({...stupefied,feats:[]},'athletics','climb')+1);
assert.equal(explorationSkillModifier({...rivethun,persistentConditions:[]},'crafting','repair'),explorationSkillModifier({...rivethun,feats:[],persistentConditions:[]},'crafting','repair'));

assert.equal(resolveExplorationCheck(lock,[noviceLock],'auto'),undefined);
const brawn={...lockActor,ancestry:'Centaur',feats:[{...classifyImportedFeat('Practiced Brawn','Ancestry',1),slot:'Ancestry Feat 1'}]};
const pry={...lock,skill:'athletics' as const,checkAction:'force-open-pry' as const};
assert.equal(resolveExplorationCheck(pry,[brawn],'auto')!.modifier,resolveExplorationCheck(pry,[{...brawn,feats:[]}],'auto')!.modifier+1);
assert.equal(authoredSkillModifiers({...pry,checkAction:'climb'},brawn,'athletics').some(m=>m.source==='feats:jABl7ROkV1tsX87g'),false);
const cleverLock={...noviceLock,level:5,attributes:{...noviceLock.attributes,dex:2},feats:[classifyImportedFeat('Clever Improviser','Ancestry',5)]};
assert.ok(resolveExplorationCheck(lock,[cleverLock],'auto'));
assert.equal(resolveExplorationAssurance(lock,[cleverLock],'auto'),undefined);
const innateFeat=classifyImportedFeat('Innate Understanding','Ancestry',1);
const innateLock={...noviceLock,ancestry:'Samsaran',feats:[innateFeat]};
assert.equal(innateFeat.publishedFeatSourceId,'feats:GhBZU3qjq4JnVKjB');
assert.equal(resolveExplorationAttempt(lock,resolveExplorationCheck(lock,[innateLock],'auto'),()=>11)?.succeeded,true);
assert.equal(resolveExplorationAssurance(lock,[innateLock],'auto'),undefined);
assert.equal(resolveExplorationCheck(lock,[{...innateLock,feats:[]}],'auto'),undefined);
assert.equal(resolveExplorationCheck(lock,[{...innateLock,feats:[{...innateFeat,publishedFeatSourceId:'feats:wrong',sourceLink:undefined,id:'wrong'}]}],'auto'),undefined);
// Squeeze uses the same access permission and typed candidates. Amorphous
// Aspect independently prevents a critical failure from trapping its owner.
const passage={distanceFt:10,dc:20,minimumRank:2 as const};
const squeezeBase={...lockActor,ancestry:'Human',heritage:'Nephilim',level:5,skills:{...lockActor.skills,acrobatics:{profRank:2 as const,modifier:5}},feats:[]};
const amorphousFeat={...classifyImportedFeat('Amorphous Aspect','Ancestry',5),slot:'Ancestry Feat 5'};
const flexible={...squeezeBase,feats:[amorphousFeat]};
assert.equal(squeezeEligibility(flexible,passage).ok,true);
const before=resolveSqueeze(squeezeBase,passage,undefined,1),after=resolveSqueeze(flexible,passage,undefined,1);
assert.ok(before.ok&&before.stuck&&before.degree==='criticalFailure');
assert.ok(after.ok&&!after.stuck&&after.degree==='failure');
assert.equal(after.total,before.total!+1);
for(const [name,ancestry,heritage,level,improves,protects] of [
 ['Lightless Litheness','Fetchling','Other',5,false,true],
 ['Flexible Form','Ghoran','Other',1,true,false],
 ['Extra Squishy','Goblin','Other',1,true,false],
 ['Slither','Kobold','Other',1,true,false],
 ['Fluid Contortionist','Human','Undine',5,true,true],
] as const){
 const feat={...classifyImportedFeat(name,'Ancestry',level),slot:'Ancestry Feat '+level};
 const pc={...squeezeBase,ancestry,heritage,level,feats:[feat]};
 const normal=resolveSqueeze(pc,passage,undefined,15);
 assert.ok(normal.ok&&normal.degree===(improves?'criticalSuccess':'success')&&normal.crossed,name);
 assert.equal(normal.minutes,name==='Slither'?0.1:improves?1:2,name);
 const bad=resolveSqueeze(pc,passage,undefined,1);
 assert.ok(bad.ok&&bad.degree===(protects?'failure':'criticalFailure')&&bad.stuck===!protects,name);
 for(const other of [{...pc,feats:[]},{...pc,ancestry:'Human',heritage:'Versatile Human'},{...pc,feats:[{...feat,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}]}]){
  const result=resolveSqueeze(other,passage,undefined,15);
  assert.ok(result.ok&&result.degree==='success',name);
 }
}
const innateSqueeze={...innateLock,skills:{...innateLock.skills,acrobatics:{profRank:0 as const,modifier:2}}};
const permitted=squeezeEligibility(innateSqueeze,passage);
assert.ok(permitted.ok&&permitted.requiresCheck&&permitted.modifier>=4);
assert.equal(squeezeEligibility(innateSqueeze,{...passage,minimumRank:6}).ok,false);
const longevityFeat={...classifyImportedFeat('Ancestral Longevity','Ancestry',1),slot:'Ancestry 1'};
const elf={...noviceLock,ancestry:'Elf',heritage:'Woodland Elf',level:1,attributes:{...noviceLock.attributes,dex:2},feats:[longevityFeat],daily:undefined};
const key=ancestralLongevity.sourceId;
assert.ok(ancestryPreparedSkillOptions(elf).some(s=>s.key==='thievery'));
const prepared={...elf,daily:{ancestryPreparationChoices:{[key]:'thievery'}}};
assert.equal(projectExplorationTemporarySkill(prepared,'thievery')?.base,5);
assert.equal(effectiveExplorationSkillRank(prepared,'thievery'),2);
assert.equal(prepared.skills.thievery.profRank,0);
assert.equal(resolveExplorationAttempt(lock,resolveExplorationCheck(lock,[prepared],'auto'),()=>10)?.succeeded,true);
assert.equal(resolveExplorationCheck(lock,[elf],'auto'),undefined);
assert.equal(resolveExplorationCheck(lock,[{...prepared,feats:[]}],'auto'),undefined);
assert.deepEqual(preparedAncestryResistances(prepared),[]);
assert.deepEqual(validAncestryPreparationChoices({...prepared,skills:{...prepared.skills,thievery:{profRank:2 as const,modifier:5}}},prepared.daily.ancestryPreparationChoices),{});
assert.equal(projectExplorationTemporarySkill({...prepared,skills:{...prepared.skills,thievery:{profRank:0 as const,modifier:99}}},'thievery'),undefined);
// Ageless Spirit uses the same daily choice, rank and real authored check route.
const leshy={...elf,ancestry:'Leshy',heritage:'Other',feats:[{...classifyImportedFeat('Ageless Spirit','Ancestry',1),slot:'Ancestry Feat 1'}]};
const spiritKey=agelessSpirit.sourceId;
const spirit={...leshy,daily:{ancestryPreparationChoices:{[spiritKey]:'thievery'}}};
assert.ok(ancestryPreparedSkillOptions(leshy).some(s=>s.key==='thievery'));
assert.deepEqual(validAncestryPreparationChoices(spirit,spirit.daily.ancestryPreparationChoices),{[spiritKey]:'thievery'});
assert.equal(projectExplorationTemporarySkill(spirit,'thievery')?.sourceId,spiritKey);
assert.equal(resolveExplorationAttempt(lock,resolveExplorationCheck(lock,[spirit],'auto'),()=>10)?.succeeded,true);
assert.equal(spirit.skills.thievery.profRank,0);
assert.equal(resolveExplorationCheck(lock,[{...spirit,feats:[]}],'auto'),undefined);
assert.deepEqual(validAncestryPreparationChoices({...spirit,ancestry:'Elf'},spirit.daily.ancestryPreparationChoices),{});
assert.deepEqual(validAncestryPreparationChoices(spirit,{[key]:'thievery'}),{});
const memories={...elf,ancestry:'Ghoran',heritage:'Other',feats:[{...classifyImportedFeat('Ancient Memories','Ancestry',1),slot:'Ancestry Feat 1'}],daily:{ancestryPreparationChoices:{[ancientMemories.sourceId]:'thievery'}}};
assert.ok(ancestryPreparedSkillOptions(memories).some(s=>s.key==='thievery'));
assert.equal(projectExplorationTemporarySkill(memories,'thievery')?.sourceId,ancientMemories.sourceId);
assert.equal(resolveExplorationAttempt(lock,resolveExplorationCheck(lock,[memories],'auto'),()=>10)?.succeeded,true);
assert.equal(memories.skills.thievery.profRank,0);
assert.equal(projectExplorationTemporarySkill({...memories,feats:[]},'thievery'),undefined);
assert.equal(projectExplorationTemporarySkill({...memories,ancestry:'Elf'},'thievery'),undefined);
assert.deepEqual(validAncestryPreparationChoices(memories,{[ancientMemories.sourceId]:'not-a-skill'}),{});
// Flexible Studies (investigator L1) uses the same daily temporary-trained choice.
const studious={...elf,ancestry:'Human',heritage:'Versatile Human',className:'Investigator',feats:[classifyImportedFeat('Flexible Studies','Class',1)],daily:{ancestryPreparationChoices:{[flexibleStudies.sourceId]:'thievery'}}};
assert.ok(ancestryPreparedSkillOptions(studious).some(s=>s.key==='thievery'));
assert.deepEqual(validAncestryPreparationChoices(studious,studious.daily.ancestryPreparationChoices),{[flexibleStudies.sourceId]:'thievery'});
assert.equal(projectExplorationTemporarySkill(studious,'thievery')?.sourceId,flexibleStudies.sourceId);
assert.equal(effectiveExplorationSkillRank(studious,'thievery'),2);assert.equal(studious.skills.thievery.profRank,0,'never a permanent rank');
assert.equal(projectExplorationTemporarySkill({...studious,className:'Rogue'},'thievery'),undefined);
const ingenuity={...noviceLock,ancestry:'Halfling',heritage:'Other',level:5,feats:[{...classifyImportedFeat('Halfling Luck','Ancestry',1),slot:'Ancestry Feat 1'},{...classifyImportedFeat('Halfling Ingenuity','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.ok(canAttemptSkillAction(ingenuity,0,2));
assert.ok(!canAttemptSkillAction(ingenuity,0,4));
assert.deepEqual(trainedActionAccessModifiers(ingenuity,0,2),[]);
assert.ok(resolveExplorationCheck(lock,[ingenuity],'auto'));
assert.equal(ingenuity.skills.thievery.profRank,0);
for(const invalid of [{...ingenuity,level:4},{...ingenuity,ancestry:'Human'},{...ingenuity,feats:ingenuity.feats.slice(1)},{...ingenuity,feats:ingenuity.feats.slice(0,1)}])
 assert.ok(!canAttemptSkillAction(invalid,0,2));
const socialRows=[
 ['Voice of the Elements','Human','Dragonblood',5,'diplomacy','make-impression','elemental',1],
 ['Animal Elocutionist','Gnome','Other',1,'diplomacy','make-impression','animal',1],
 ['Animal Speaker','Sprite','Other',5,'diplomacy','make-impression','animal',1],
 ['Animal Soul Siblings','Human','Versatile Human',5,'diplomacy','gather-information','animal',1],
 ["You're So Cute!",'Awakened Animal','Other',1,'performance','make-impression','humanoid',1],
 ['Political Acumen','Elf','Woodland Elf',1,'perception','sense-motive','elf',2]
] as const;
for(const [name,ancestry,heritage,level,skill,action,target,value] of socialRows){
 const feat={...classifyImportedFeat(name,'Ancestry',level),slot:'Ancestry Feat '+level};
 const actor={...elf,ancestry,heritage,level,feats:[feat]};
 assert.equal(ancestrySocialModifiers(actor,skill,action,[target])[0]?.value,value,name);
 assert.deepEqual(ancestrySocialModifiers(actor,skill,action,['construct']),[],name);
 assert.deepEqual(ancestrySocialModifiers(actor,skill,'climb',[target]),[],name);
 assert.deepEqual(ancestrySocialModifiers({...actor,feats:[]},skill,action,[target]),[],name);
}
// Live secret Sense Motive uses the same source-owned ancestry candidates.
const political={...elf,feats:[{...classifyImportedFeat('Political Acumen','Ancestry',1),slot:'Ancestry Feat 1'}]};
const motive:ExplorationHotspot={id:'elf-motive',label:'Assess motives',description:'Read the speaker',checkAction:'sense-motive',isSecret:true,targetTraits:['elf'],dc:15,outcomes:{success:'Understood',failure:'Unclear'}};
const ordinaryMotive=resolveExplorationCheck(motive,[{...political,feats:[]}],'auto')!;
const politicalCheck=resolveExplorationCheck(motive,[political],'auto')!;
assert.equal(politicalCheck.modifier,ordinaryMotive.modifier+2);
assert.equal(resolveExplorationAttempt(motive,politicalCheck,()=>15-politicalCheck.modifier)?.succeeded,true);
assert.equal(resolveExplorationCheck({...motive,targetTraits:['human']},[political],'auto')?.modifier,ordinaryMotive.modifier);
assert.equal(resolveExplorationCheck({...motive,targetTraits:undefined},[political],'auto')?.modifier,ordinaryMotive.modifier);
const creative={...elf,ancestry:'Human',heritage:'Nephilim',feats:[{...classifyImportedFeat('Creative Prodigy','Ancestry',1),slot:'Ancestry Feat 1'}]};
assert.deepEqual(ancestrySocialModifiers(creative,'performance','make-impression'),[]);
assert.equal(ancestrySocialModifiers({...creative,feats:[...creative.feats,{...classifyImportedFeat('Proteankin','Ancestry',1),slot:'Ancestry Feat 1'}]},'performance','make-impression')[0]?.value,1);
const animalSpeaker={...elf,ancestry:'Gnome',heritage:'Other',skills:{...elf.skills,diplomacy:{profRank:2 as const,modifier:4}},feats:[{...classifyImportedFeat('Animal Elocutionist','Ancestry',1),slot:'Ancestry Feat 1'}]};
const impression:ExplorationHotspot={...lock,skill:'diplomacy',checkAction:'make-impression',targetTraits:['animal'],dc:15};
assert.equal(resolveExplorationCheck(impression,[animalSpeaker],'auto')?.modifier,(resolveExplorationCheck(impression,[{...animalSpeaker,feats:[]}],'auto')?.modifier??0)+1);


const nightVoice={...elf,ancestry:'Human',heritage:'Dhampir',feats:[{...classifyImportedFeat('Voice of the Night','Ancestry',1),slot:'Ancestry Feat 1'}]};
assert.equal(ancestrySocialModifiers(nightVoice,'diplomacy','make-impression',['animal','wolf'])[0]?.value,1);
assert.deepEqual(ancestrySocialModifiers(nightVoice,'diplomacy','make-impression',['animal']),[]);
assert.deepEqual(ancestrySocialModifiers(nightVoice,'diplomacy','make-impression',['wolf']),[]);
assert.deepEqual(ancestrySocialModifiers(nightVoice,'diplomacy','request',['animal','wolf']),[]);
const bats={...elf,ancestry:'Sprite',heritage:'Nyktera Sprite',feats:[{...classifyImportedFeat('Speak with Bats','Ancestry',1),slot:'Ancestry Feat 1'}]};
for(const action of ['make-impression','request']){
 assert.equal(ancestrySocialModifiers(bats,'diplomacy',action,['animal','bat'])[0]?.value,2);
 assert.deepEqual(ancestrySocialModifiers(bats,'diplomacy',action,['animal','rat']),[]);
}
assert.deepEqual(ancestrySocialModifiers({...bats,heritage:'Draxie Sprite'},'diplomacy','request',['animal','bat']),[]);
const peace={...elf,ancestry:'Human',heritage:'Dromaar',skills:{...elf.skills,diplomacy:{profRank:2 as const,modifier:4}},feats:[{...classifyImportedFeat('Monstrous Peacemaker','Ancestry',1),slot:'Ancestry Feat 1'}]};
for(const target of ['giant','goblin','kobold','orc']){
 assert.equal(ancestrySocialModifiers(peace,'diplomacy','request',[target])[0]?.value,1);
 assert.equal(ancestrySocialModifiers(peace,'perception','sense-motive',[target])[0]?.value,1);
}
const orcMotive={...motive,targetTraits:['orc']};
assert.equal(resolveExplorationCheck(orcMotive,[peace],'auto')?.modifier,resolveExplorationCheck(orcMotive,[{...peace,feats:[]}],'auto')!.modifier+1);
assert.equal(resolveExplorationCheck({...orcMotive,checkAction:'detect-shapechanged-disguise'},[peace],'auto')?.modifier,resolveExplorationCheck({...orcMotive,checkAction:'detect-shapechanged-disguise'},[{...peace,feats:[]}],'auto')?.modifier);
assert.deepEqual(ancestrySocialModifiers(peace,'diplomacy','request',['humanoid']),[]);
assert.deepEqual(ancestrySocialModifiers({...peace,feats:[]},'diplomacy','request',['orc']),[]);
const orcImpression={...impression,targetTraits:['orc']};
assert.equal(resolveExplorationCheck(orcImpression,[peace],'auto')?.modifier,(resolveExplorationCheck(orcImpression,[{...peace,feats:[]}],'auto')?.modifier??0)+1);


const trickster={...elf,ancestry:'Human',heritage:'Fadrim',feats:[{...classifyImportedFeat('Trickster Fadrim','Ancestry',1),slot:'Ancestry Feat 1'}],skills:{...elf.skills,diplomacy:{profRank:0 as const,modifier:0},deception:{profRank:2 as const,modifier:7}}};
const request:ExplorationHotspot={...impression,checkAction:'request',targetTraits:['humanoid']};
assert.equal(resolveExplorationCheck(request,[trickster],'auto')?.actionSkill,'deception');
assert.equal(resolveExplorationCheck(request,[{...trickster,feats:[]}],'auto')?.actionSkill,'diplomacy');
assert.equal(resolveExplorationCheck(request,[{...trickster,heritage:'Versatile Human'}],'auto')?.actionSkill,'diplomacy');
assert.equal(resolveExplorationCheck(impression,[trickster],'auto')?.actionSkill,'diplomacy');
// Shared authored action and result paths; no generic skill or target bonus.
const ancestryActor=(ancestry:string,heritage:string,name:string):CharacterSheet=>({...elf,ancestry,heritage,feats:[{...classifyImportedFeat(name,'Ancestry',1),slot:'Ancestry Feat 1'}],skills:{...elf.skills,performance:{modifier:8,profRank:2},deception:{modifier:1,profRank:0},nature:{modifier:8,profRank:2},survival:{modifier:2,profRank:0},thievery:{modifier:7,profRank:2},crafting:{modifier:7,profRank:2}}});
const kitsune=ancestryActor('Kitsune','Other','Seven Changes Performance');
for(const checkAction of ['impersonate-simple','impersonate-noble-simple','impersonate-faith','impersonate-secret-society'] as const){
 const h={...lock,skill:'deception' as const,checkAction,dc:17,isSecret:true};
 assert.ok(authoredSkillChoices(h,kitsune,undefined).includes('performance'));
 assert.equal(resolveExplorationCheck(h,[kitsune],'auto')?.actionSkill,'performance');
 assert.ok(!authoredSkillChoices(h,{...kitsune,feats:[]},undefined).includes('performance'));
}
assert.ok(!authoredSkillChoices({...lock,skill:'deception',checkAction:'lie'},kitsune,undefined).includes('performance'));
const primal=ancestryActor('Human','Dragonblood','Primal Dragonblood');
const navigate={...lock,skill:'survival' as const,checkAction:'sense-direction' as const,terrain:'forest' as const,dc:17};
assert.equal(resolveExplorationCheck(navigate,[primal],'auto')?.actionSkill,'nature');
assert.ok(!authoredSkillChoices({...navigate,terrain:undefined},primal,undefined).includes('nature'));
assert.ok(!authoredSkillChoices({...navigate,inSettlement:true},primal,undefined).includes('nature'));
assert.ok(!authoredSkillChoices(navigate,{...primal,heritage:'Versatile Human'},undefined).includes('nature'));
const strix=ancestryActor('Strix','Other','Story Crooner');
const performanceScene={...lock,skill:'performance' as const,checkAction:'perform' as const,targetTraits:['strix'],dc:17};
assert.equal(resolveExplorationCheck(performanceScene,[strix],'auto')?.modifier,(resolveExplorationCheck(performanceScene,[{...strix,feats:[]}],'auto')?.modifier??0)+1);
assert.deepEqual(ancestrySocialModifiers(strix,'performance','perform',['elf']),[]);
assert.deepEqual(ancestrySocialModifiers(strix,'performance','make-impression',['strix']),[]);
const halfling=ancestryActor('Halfling','Other','Adroit Manipulation');
const azarketi=ancestryActor('Azarketi','Other','Pelagic Aptitude');
const aiuvarin=ancestryActor('Human','Aiuvarin','Earned Glory');
for(const [pc,h,skill,source,from,to] of [
 [halfling,{...lock,skill:'thievery',checkAction:'pick-a-lock'},'thievery','feats:Ugw1zZStQhg6iz8h','success','criticalSuccess'],
 [azarketi,{...navigate,terrain:'aquatic'},'survival','feats:Y8c8hAyjNAiqgxAO','criticalFailure','failure'],
 [aiuvarin,{...impression,targetTraits:['elf']},'performance','feats:nfERPRCITBp970HO','criticalFailure','failure'],
] as const){
 const ctx:ExplorationHotspot={...h,targetTraits:h.targetTraits?[...h.targetTraits]:undefined};
 assert.ok(authoredDegreeAdjustments(ctx,pc,skill).some(d=>d.source===source&&d.from===from&&d.to===to));
 for(const other of [{...pc,feats:[]},{...pc,ancestry:'Dwarf',heritage:'Other'},{...pc,feats:pc.feats.map(f=>({...f,slot:undefined}))}])
  assert.ok(!authoredDegreeAdjustments(ctx,other,skill).some(d=>d.source===source));
}
assert.ok(!authoredDegreeAdjustments(navigate,azarketi,'survival').some(d=>d.source==='feats:Y8c8hAyjNAiqgxAO'));
assert.ok(!authoredDegreeAdjustments({...impression,targetTraits:['elf']},aiuvarin,'diplomacy').some(d=>d.source==='feats:nfERPRCITBp970HO'));
assert.ok(!authoredDegreeAdjustments({...impression,targetTraits:['human']},aiuvarin,'performance').some(d=>d.source==='feats:nfERPRCITBp970HO'));
const dwarf=ancestryActor('Dwarf','Other','Eye for Treasure');
for(const action of ['recall-knowledge','recall-knowledge-ancient-history'])assert.equal(explorationSkillModifier(dwarf,'crafting',action),explorationSkillModifier({...dwarf,feats:[]},'crafting',action)+1);
assert.equal(explorationSkillModifier(dwarf,'crafting','identify-magic'),explorationSkillModifier({...dwarf,feats:[]},'crafting','identify-magic'));
assert.equal(explorationSkillModifier(dwarf,'nature','recall-knowledge'),explorationSkillModifier({...dwarf,feats:[]},'nature','recall-knowledge'));
const tracker={...elf,ancestry:'Minotaur',heritage:'Other',level:5,feats:[{...classifyImportedFeat('Natural Orienteering','Ancestry',5),slot:'Ancestry Feat 5'}],skills:{...elf.skills,survival:{profRank:2 as const,modifier:7}}};
const track:ExplorationHotspot={...lock,skill:'survival',checkAction:'track',dc:17};
for(const checkAction of ['track','track-settlement','sense-direction'] as const){
 const h={...track,checkAction};
 for(const [pc,expected] of [[tracker,'criticalSuccess'],[{...tracker,feats:[] as CharacterSheet['feats']},'success'],[{...tracker,ancestry:'Human'},'success'],[{...tracker,level:4},'success']] as const){
  const check=resolveExplorationCheck(h,[pc],'auto');assert.ok(check);
  assert.equal(resolveExplorationAttempt(h,check,()=>17-check.modifier)?.check?.degree,expected);
 }
}
// Urban tracking, navigation and local-resident skill permissions.
const urbanRoot={...classifyImportedFeat('Urban Jungle','Ancestry',5),slot:'Ancestry Feat 5'};
const urban={...tracker,ancestry:'Awakened Animal',feats:[urbanRoot],skills:{...tracker.skills,society:{profRank:2 as const,modifier:9}}};
for(const checkAction of ['track','track-settlement','track-full-speed'] as const){
 const h={...track,checkAction,inSettlement:true as const};
 assert.ok(authoredSkillChoices(h,urban,undefined).includes('society'));
 assert.ok(authoredSkillChoices(h,urban,undefined).includes('survival'));
 assert.equal(resolveExplorationCheck(h,[urban],'auto')?.actionSkill,'society');
 assert.ok(!authoredSkillChoices({...h,inSettlement:undefined},urban,undefined).includes('society'));
 assert.ok(!authoredSkillChoices(h,{...urban,ancestry:'Human'},undefined).includes('society'));
 assert.ok(!authoredSkillChoices(h,{...urban,level:4},undefined).includes('society'));
}
const fullUrban={...track,checkAction:'track-full-speed' as const,inSettlement:true as const};
assert.equal(resolveExplorationCheck(fullUrban,[{...urban,feats:[]}],'auto'),undefined);
assert.equal(authoredSkillModifiers(fullUrban,urban,'survival').some(m=>m.value===-5),false);
for(const [name,ancestry,expected] of [['Warren Navigator','Ratfolk','success'],['Spelunker','Shisk','failure']] as const){
 const pc={...tracker,ancestry,level:1,feats:[{...classifyImportedFeat(name,'Ancestry',1),slot:'Ancestry Feat 1'}]};
 const direction={...track,checkAction:'sense-direction' as const};
 const check=resolveExplorationCheck(direction,[pc],'auto');assert.ok(check);
 assert.equal(resolveExplorationAttempt(direction,check,()=>17-check.modifier)?.check?.degree,'criticalSuccess',name);
 assert.equal(resolveExplorationAttempt(direction,check,()=>15-check.modifier)?.check?.degree,expected,name);
 assert.equal(authoredDegreeAdjustments(direction,{...pc,ancestry:'Human'},'survival').length,0,name);
}
for(const [name,ancestry,level] of [['Spelunker','Shisk',1],['Athletic Might','Orc',5],['Sure Feet','Halfling',1]] as const){
 const pc={...tracker,ancestry,level,feats:[{...classifyImportedFeat(name,'Ancestry',level),slot:'Ancestry Feat '+level}],skills:{...tracker.skills,athletics:{profRank:2 as const,modifier:7}}};
 const h={...track,checkAction:'climb' as const,skill:'athletics' as const};
 const check=resolveExplorationCheck(h,[pc],'auto');assert.ok(check);
 assert.equal(resolveExplorationAttempt(h,check,()=>17-check.modifier)?.check?.degree,'criticalSuccess',name);
}
const camouflaged={...tracker,ancestry:'Vishkanya',level:1,feats:[{...classifyImportedFeat('Social Camouflage','Ancestry',1),slot:'Ancestry Feat 1'}],skills:{...tracker.skills,deception:{profRank:2 as const,modifier:7},diplomacy:{profRank:2 as const,modifier:4}}};
const localGather:ExplorationHotspot={...track,skill:'diplomacy',checkAction:'gather-information',inSettlement:true,socialContext:{localResidentActorIds:[camouflaged.id]}};
assert.equal(resolveExplorationCheck(localGather,[camouflaged],'auto')?.actionSkill,'deception');
assert.equal(resolveExplorationCheck({...localGather,socialContext:undefined},[camouflaged],'auto')?.actionSkill,'diplomacy');
assert.equal(resolveExplorationCheck({...localGather,inSettlement:undefined},[camouflaged],'auto')?.actionSkill,'diplomacy');
const disguiseContext={localResidentActorIds:[camouflaged.id],selfDisguise:{actorId:camouflaged.id,apparentAncestry:'Human',passingAsLocalResident:true as const}};
assert.equal(ancestrySocialModifiers(camouflaged,'deception','impersonate-simple',undefined,disguiseContext)[0]?.value,1);
assert.deepEqual(ancestrySocialModifiers(camouflaged,'deception','impersonate-simple',undefined,{...disguiseContext,localResidentActorIds:[]}),[]);
// Explicitly authored lies and identity disguises only.
const mastermind={...tracker,ancestry:'Human',heritage:'Dromaar',level:1,feats:[{...classifyImportedFeat('Overlooked Mastermind','Ancestry',1),slot:'Ancestry Feat 1'}],skills:{...tracker.skills,deception:{profRank:2 as const,modifier:7}}};
const ignorance:ExplorationHotspot={...track,skill:'deception',checkAction:'lie',isSecret:true,socialContext:{claimingIgnoranceActorIds:[mastermind.id]}};
const ignoranceCheck=resolveExplorationCheck(ignorance,[mastermind],'auto');
assert.ok(ignoranceCheck);
assert.equal(ignoranceCheck.modifier,(resolveExplorationCheck({...ignorance,socialContext:undefined},[mastermind],'auto')?.modifier??0)+2);
assert.equal(resolveExplorationAttempt(ignorance,ignoranceCheck,()=>20)?.succeeded,true);
assert.deepEqual(ancestrySocialModifiers(mastermind,'deception','lie',undefined,{claimingIgnoranceActorIds:[]}),[]);
assert.deepEqual(ancestrySocialModifiers({...mastermind,heritage:'Other'},'deception','lie',undefined,ignorance.socialContext),[]);
const sinister={...mastermind,heritage:'Naari',feats:[{...classifyImportedFeat('Sinister Appearance','Ancestry',1),slot:'Ancestry Feat 1'}]};
const tieflingSelf={selfDisguise:{actorId:sinister.id,apparentAncestry:'Human',pretendingTieflingSelf:true as const}};
assert.equal(ancestrySocialModifiers(sinister,'deception','impersonate-simple',undefined,tieflingSelf)[0]?.value,2);
assert.deepEqual(ancestrySocialModifiers(sinister,'deception','lie',undefined,tieflingSelf),[]);
assert.deepEqual(ancestrySocialModifiers(sinister,'deception','impersonate-simple',undefined,{selfDisguise:{...tieflingSelf.selfDisguise,pretendingTieflingSelf:undefined}}),[]);
// Contextual ancestry bonuses use actual action and explicit subject facts.
const masonry={...tracker,ancestry:'Minotaur',level:1,feats:[{...classifyImportedFeat('Eye for Masonry','Ancestry',1),slot:'Ancestry Feat 1'}]};
const stoneDoor:ExplorationHotspot={...track,checkAction:'force-open-pry',skill:'athletics',targetTraits:['stone-door']};
const stoneDevice:ExplorationHotspot={...track,checkAction:'disable-a-device',skill:'thievery',targetTraits:['stone-device']};
for(const [h,skill] of [[stoneDoor,'athletics'],[stoneDevice,'thievery']] as const){
 const source='feats:ULa46pgES3yWw3NJ';
 assert.equal(authoredSkillModifiers(h,masonry,skill).find(m=>m.source===source)?.value,1);
 assert.equal(authoredSkillModifiers({...h,targetTraits:['stone']},masonry,skill).some(m=>m.source===source),false);
 assert.equal(authoredSkillModifiers(h,{...masonry,ancestry:'Human'},skill).some(m=>m.source===source),false);
}
const traditional={...tracker,ancestry:'Elf',level:1,feats:[{...classifyImportedFeat('Traditional Ways','Ancestry',1),slot:'Ancestry Feat 1'}]};
const regional:ExplorationHotspot={...track,skill:'nature',checkAction:'recall-knowledge-ancient-history',isSecret:true,targetTraits:['kyonin']};
for(const skill of ['nature','society'] as const){
 const source='feats:XMPUFhCUC9OILIJH';
 assert.equal(authoredSkillModifiers({...regional,skill},traditional,skill).find(m=>m.source===source)?.value,2);
 assert.equal(authoredSkillModifiers({...regional,skill,targetTraits:['elf']},traditional,skill).some(m=>m.source===source),false);
}
const enclave={...tracker,ancestry:'Ratfolk',level:1,feats:[{...classifyImportedFeat('Warren Friend','Ancestry',1),slot:'Ancestry Feat 1'}],skills:{...tracker.skills,diplomacy:{profRank:2 as const,modifier:4}}};
const enclaveGather:ExplorationHotspot={...track,skill:'diplomacy',checkAction:'gather-information',inSettlement:true,socialContext:{ratfolkEnclaveContactActorIds:[enclave.id]}};
assert.equal(resolveExplorationCheck(enclaveGather,[enclave],'auto')?.modifier,(resolveExplorationCheck({...enclaveGather,socialContext:undefined},[enclave],'auto')?.modifier??0)+1);
assert.equal(authoredSkillModifiers({...enclaveGather,inSettlement:undefined},enclave,'diplomacy').some(m=>m.source==='feats:jmW8aZ5JGH3m6dL6'),false);
const ambassador={...animalSpeaker,ancestry:'Awakened Animal',level:5,feats:[{...classifyImportedFeat('Natural Ambassador','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.equal(ancestrySocialModifiers(ambassador,'diplomacy','request',['animal'])[0]?.value,1);
assert.deepEqual(ancestrySocialModifiers(ambassador,'diplomacy','request',['humanoid']),[]);
assert.deepEqual(ancestrySocialModifiers({...ambassador,feats:[]},'diplomacy','request',['animal']),[]);


const friend={...animalSpeaker,ancestry:'Faun',feats:[{...classifyImportedFeat('Friend to All','Ancestry',1),slot:'Ancestry Feat 1'}]};
for(const traits of [['animal'],['beast'],['dragon']]){
 assert.equal(ancestrySocialModifiers(friend,'diplomacy','request',traits)[0]?.value,2);
}
for(const traits of [[],['fey'],['humanoid'],['humanoid','beast'],['unknown']])assert.deepEqual(ancestrySocialModifiers(friend,'diplomacy','request',traits),[]);
assert.equal(resolveExplorationCheck(impression,[friend],'auto')?.modifier,(resolveExplorationCheck(impression,[{...friend,feats:[]}],'auto')?.modifier??0)+2);
assert.deepEqual(ancestrySocialModifiers({...friend,feats:[]},'diplomacy','request',['animal']),[]);

const waterTalk={...animalSpeaker,ancestry:'Azarketi',level:5,feats:[{...classifyImportedFeat('Aquatic Conversationalist','Ancestry',5),slot:'Ancestry Feat 5'}]};
for(const tag of ['aquatic','amphibious']){
 assert.equal(ancestrySocialModifiers(waterTalk,'diplomacy','make-impression',['animal',tag])[0]?.value,1);
 assert.deepEqual(ancestrySocialModifiers(waterTalk,'diplomacy','make-impression',[tag]),[]);
}
assert.deepEqual(ancestrySocialModifiers(waterTalk,'diplomacy','make-impression',['animal']),[]);
assert.deepEqual(ancestrySocialModifiers({...waterTalk,feats:[]},'diplomacy','make-impression',['animal','aquatic']),[]);
const waterImpression={...impression,targetTraits:['animal','aquatic']};
assert.equal(resolveExplorationCheck(waterImpression,[waterTalk],'auto')?.modifier,(resolveExplorationCheck(waterImpression,[{...waterTalk,feats:[]}],'auto')?.modifier??0)+1);
const nocturnal={...animalSpeaker,ancestry:'Human',heritage:'Dhampir',feats:[{...classifyImportedFeat('Nocturnal Charm','Ancestry',1),slot:'Ancestry Feat 1'}]};
assert.equal(ancestrySocialModifiers(nocturnal,'deception','lie',['humanoid'])[0]?.value,1);
assert.equal(ancestrySocialModifiers(nocturnal,'diplomacy','gather-information',['humanoid'])[0]?.value,1);
assert.deepEqual(ancestrySocialModifiers(nocturnal,'diplomacy','request',['humanoid']),[]);
assert.deepEqual(ancestrySocialModifiers(nocturnal,'deception','lie',['animal']),[]);
assert.deepEqual(ancestrySocialModifiers({...nocturnal,heritage:'Versatile Human'},'deception','lie',['humanoid']),[]);
const woodcraft={...tracker,ancestry:'Elf',heritage:'Woodland Elf',feats:[{...classifyImportedFeat('Woodcraft','Ancestry',1),slot:'Ancestry Feat 1'}]};
const wildGuide={...tracker,ancestry:'Leshy',heritage:'Leaf Leshy',level:1,feats:[{...classifyImportedFeat('Wilderness Born','Ancestry',1),slot:'Ancestry Feat 1'}]};
const direction:ExplorationHotspot={...track,checkAction:'sense-direction',terrain:'forest',dc:17};
assert.equal(authoredSkillModifiers({...direction,inSettlement:undefined},wildGuide,'survival').find(m=>m.source==='feats:uUPc3k9a6gExLOnN')?.value,1);
assert.ok(!authoredSkillModifiers({...direction,inSettlement:true},wildGuide,'survival').some(m=>m.source==='feats:uUPc3k9a6gExLOnN'));
for(const [h,pc,expected] of [[direction,woodcraft,'criticalSuccess'],[{...direction,terrain:'plains'},woodcraft,'success'],[direction,{...woodcraft,feats:[] as CharacterSheet['feats']},'success']] as const){
 const check=resolveExplorationCheck(h,[pc],'auto');assert.ok(check);
 assert.equal(resolveExplorationAttempt(h,check,()=>17-check.modifier)?.check?.degree,expected);
}
// The existing authored check owner resolves Subsist and Cover Tracks.
const subsist:ExplorationHotspot={...direction,checkAction:'subsist',terrain:'forest'};
const subsistTown:ExplorationHotspot={...subsist,inSettlement:true,terrain:undefined};
assert.deepEqual(authoredSkillChoices(subsist,{...primal,feats:[]},undefined),['survival']);
assert.ok(authoredSkillChoices(subsist,primal,undefined).includes('nature'));
assert.ok(!authoredSkillChoices(subsistTown,primal,undefined).includes('nature'));
assert.deepEqual(authoredSkillChoices({...subsist,terrain:undefined},primal,undefined),[]);
assert.equal(resolveExplorationCheck(subsist,[primal],'auto')?.actionSkill,'nature');
const faun=ancestryActor('Faun','Other','Song of Abundance');
assert.equal(resolveExplorationCheck(subsist,[faun],'auto')?.actionSkill,'performance');
assert.ok(!authoredSkillChoices(subsistTown,faun,undefined).includes('performance'));
assert.ok(!authoredSkillChoices(subsist,{...faun,ancestry:'Human'},undefined).includes('performance'));
const scavenger={...ancestryActor('Goblin','Other','City Scavenger'),skills:{...faun.skills,society:{modifier:3,profRank:2 as const},survival:{modifier:8,profRank:2 as const}}};
assert.ok(authoredSkillChoices(subsistTown,scavenger,undefined).includes('survival'));
assert.deepEqual(authoredSkillChoices(subsistTown,{...scavenger,feats:[]},undefined),['society']);
for(const [pc,bonus] of [[scavenger,1],[{...scavenger,heritage:'Irongut Goblin'},2],[{...scavenger,feats:[] as CharacterSheet['feats']},0]] as const){
 for(const h of [subsist,subsistTown]){
  assert.equal((authoredSkillModifiers(h,pc,'survival').find(m=>m.source==='feats:g388ImzpenYBoiEF')?.value??0),bonus);
 }
 assert.equal((authoredSkillModifiers(subsistTown,pc,'society').find(m=>m.source==='feats:g388ImzpenYBoiEF')?.value??0),bonus);
}
assert.ok(!authoredSkillModifiers(direction,scavenger,'survival').some(m=>m.source==='feats:g388ImzpenYBoiEF'));
const aquaticSubsist={...subsist,terrain:'aquatic' as const,dc:30};
const aquaticCheck=resolveExplorationCheck(aquaticSubsist,[azarketi],'auto');assert.ok(aquaticCheck);
assert.equal(resolveExplorationAttempt(aquaticSubsist,aquaticCheck,()=>2)?.check?.degree,'failure');
assert.ok(!authoredDegreeAdjustments(subsist,azarketi,'survival').some(d=>d.source==='feats:Y8c8hAyjNAiqgxAO'));
for(const h of [subsist,{...subsist,checkAction:'cover-tracks' as const}]){
 const check=resolveExplorationCheck(h,[woodcraft],'auto');assert.ok(check);
 assert.equal(resolveExplorationAttempt(h,check,()=>h.dc!-check.modifier)?.check?.degree,'criticalSuccess');
 assert.equal(resolveExplorationAttempt({...h,dc:30}, {...check,dc:30},()=>2)?.check?.degree,'failure');
 assert.ok(!authoredDegreeAdjustments({...h,terrain:'plains'},woodcraft,'survival').some(d=>d.source==='feats:Y1bEisU8jVCsIYk3'));
}
// Explicit authored context is not a blanket trait bonus or a passive DC change.
const swimmer={...ancestryActor('Athamaru','Other','Decisive Swimmer'),skills:{...faun.skills,athletics:{modifier:9,profRank:2 as const},diplomacy:{modifier:1,profRank:0 as const}}};
const dispute:ExplorationHotspot={...request,targetTraits:['amphibious'],socialContext:{settlingDisputeWithPerson:true}};
assert.equal(resolveExplorationCheck(dispute,[swimmer],'auto')?.actionSkill,'athletics');
for(const h of [{...dispute,socialContext:undefined},{...dispute,targetTraits:['humanoid']},{...dispute,checkAction:'make-impression' as const}])
 assert.ok(!authoredSkillChoices(h,swimmer,undefined).includes('athletics'));
assert.ok(!authoredSkillChoices(dispute,{...swimmer,feats:[]},undefined).includes('athletics'));
assert.ok(!authoredSkillChoices(dispute,{...swimmer,skills:{...swimmer.skills,athletics:{modifier:1,profRank:0}}},undefined).includes('athletics'));
const official={...ancestryActor('Kobold','Heavenscribe Kobold','Friend of the Family'),level:5,skills:{...faun.skills,diplomacy:{modifier:6,profRank:2 as const}},feats:[{...classifyImportedFeat('Friend of the Family','Ancestry',5),slot:'Ancestry Feat 5'}]};
const officialScene:ExplorationHotspot={...request,socialContext:{targetRole:'official'}};
assert.equal(resolveExplorationCheck(officialScene,[official],'auto')?.modifier,(resolveExplorationCheck(officialScene,[{...official,feats:[]}],'auto')?.modifier??0)+2);
assert.deepEqual(ancestrySocialModifiers({...official,heritage:'Other'},'diplomacy','request',[],officialScene.socialContext),[]);
assert.deepEqual(ancestrySocialModifiers(official,'diplomacy','request',[]),[]);
assert.deepEqual(ancestrySocialModifiers({...official,level:4},'diplomacy','request',[],officialScene.socialContext),[]);
const beauty=ancestryActor('Nymph','Other','Otherworldly Beauty');
const beautyContext={visibleActorIds:[beauty.id]};
assert.equal(ancestrySocialModifiers(beauty,'diplomacy','make-impression',[],beautyContext)[0]?.value,1);
assert.deepEqual(ancestrySocialModifiers(beauty,'diplomacy','make-impression',[],{visibleActorIds:['different-actor']}),[]);
assert.deepEqual(ancestrySocialModifiers(beauty,'diplomacy','request',[],beautyContext),[]);
const watchful=ancestryActor('Halfling','Other','Watchful Halfling');
const sense:ExplorationHotspot={...impression,skill:undefined,checkAction:'sense-motive',isSecret:true,socialContext:{detectingInfluence:'possession'}};
const watching=resolveExplorationCheck(sense,[watchful],'auto'),unwatching=resolveExplorationCheck(sense,[{...watchful,feats:[]}],'auto');
assert.ok(watching&&unwatching);
assert.equal(watching.modifier,unwatching.modifier+2);
assert.equal(resolveExplorationCheck({...sense,socialContext:undefined},[watchful],'auto')?.modifier,unwatching.modifier);
const disguises: ReadonlyArray<readonly [CharacterSheet,string,number,{apparentAncestry:string;concealsFeyLineage?:true;concealsElvenLineage?:true}]>=[
 [ancestryActor('Human','Fadrim','Auf Fadrim'),'feats:IfBhcpCX8WZSP1qP',2,{apparentAncestry:'Human',concealsFeyLineage:true}],
 [{...ancestryActor('Strix','Other','Feathered Cloak'),level:5,feats:[{...classifyImportedFeat('Feathered Cloak','Ancestry',5),slot:'Ancestry Feat 5'}]},'feats:zwqawaXccARDV0jL',2,{apparentAncestry:'Human'}],
 [ancestryActor('Leshy','Peachchild Leshy','Childlike Plant'),'feats:rypk6QBqwz9biJuF',4,{apparentAncestry:'Human'}],
 [ancestryActor('Human','Aiuvarin','Round Ears'),'feats:ecJms2jtd6cZ5rQK',4,{apparentAncestry:'Human',concealsElvenLineage:true}],
];
for(const [pc,source,value,appearance] of disguises){
 const socialContext={selfDisguise:{actorId:pc.id,...appearance}};
 const h:ExplorationHotspot={...lock,skill:'deception',checkAction:'impersonate-simple',socialContext};
 assert.equal(authoredSkillModifiers(h,pc,'deception').find(m=>m.source===source)?.value,value);
 assert.ok(!authoredSkillModifiers({...h,socialContext:undefined},pc,'deception').some(m=>m.source===source));
 assert.ok(!authoredSkillModifiers({...h,checkAction:'lie'},pc,'deception').some(m=>m.source===source));
 assert.ok(!authoredSkillModifiers({...h,socialContext:{selfDisguise:{...socialContext.selfDisguise,actorId:'other'}}},pc,'deception').some(m=>m.source===source));
 assert.ok(!authoredSkillModifiers(h,{...pc,feats:[]},'deception').some(m=>m.source===source));
}
const officialDialogue={id:'official-context',label:'Request',skill:'diplomacy' as const,checkAction:'request' as const,dc:15,outcomes:{success:'Agrees'},socialContext:{targetRole:'official' as const}};
assert.equal(resolveDialogueAttempt(officialDialogue,[official],'auto',()=>10)?.check.total,resolveDialogueAttempt({...officialDialogue,socialContext:undefined},[official],'auto',()=>10)!.check.total+2);
const empath={...animalSpeaker,ancestry:'Human',heritage:'Versatile Human',level:5,feats:[{...classifyImportedFeat('Empathy Incarnate','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.equal(resolveExplorationCheck(impression,[empath],'auto')?.dc,13);
assert.equal(resolveExplorationCheck(request,[empath],'auto')?.dc,13);
assert.equal(resolveExplorationCheck(impression,[{...empath,feats:[]}],'auto')?.dc,15);
const gathering:ExplorationHotspot={...impression,checkAction:'gather-information',dc:30};
const gatherCheck=resolveExplorationCheck(gathering,[empath],'auto');
assert.ok(gatherCheck);assert.equal(gatherCheck.dc,30);
assert.equal(resolveExplorationAttempt(gathering,gatherCheck,()=>2)?.check?.degree,'failure');

const visitor={...animalSpeaker,ancestry:'Shoony',heritage:'Paddler Shoony',feats:[{...classifyImportedFeat('Esteemed Visitor','Ancestry',1),slot:'Ancestry Feat 1'}]};
const settlement:ExplorationHotspot={...gathering,inSettlement:true};
for(const [h,pc,degree] of [[settlement,visitor,'failure'],[gathering,visitor,'criticalFailure'],[settlement,{...visitor,feats:[] as CharacterSheet['feats']},'criticalFailure'],[{...settlement,checkAction:'request'},visitor,'criticalFailure']] as const){
 const check=resolveExplorationCheck(h,[pc],'auto');assert.ok(check);
 assert.equal(resolveExplorationAttempt(h,check,()=>2)?.check?.degree,degree);
}
const visitorDialogue={id:'visitor-dialogue',label:'Gather Information',skill:'diplomacy' as const,checkAction:'gather-information' as const,inSettlement:true as const,dc:30,outcomes:settlement.outcomes};
assert.equal(resolveDialogueAttempt(visitorDialogue,[visitor],'auto',()=>2)?.check.degree,'failure');
for(const [targetLevel,degree] of [[3,'criticalSuccess'],[5,'success'],[6,'success'],[undefined,'success']] as const){
 const h={...impression,targetLevel};
 const check=resolveExplorationCheck(h,[empath],'auto');assert.ok(check);
 assert.equal(resolveExplorationAttempt(h,check,()=>check.dc-check.modifier)?.check?.degree,degree);
}
const lowerRequest={...request,targetLevel:4};
const lowerCheck=resolveExplorationCheck(lowerRequest,[empath],'auto');assert.ok(lowerCheck);
assert.equal(resolveExplorationAttempt(lowerRequest,lowerCheck,()=>lowerCheck.dc-lowerCheck.modifier)?.check?.degree,'criticalSuccess');

const animalScene:ExplorationHotspot={id:'animal-talk',label:'Animal conversation',description:'A willing animal',skill:'diplomacy',targetTraits:['animal'],animalEmpathy:{action:'make-impression',minutes:1},dc:15,outcomes:{success:'Understands',failure:'Refuses'}};
assert.equal(resolveExplorationCheck(animalScene,[animalSpeaker],'auto')?.modifier,5);
// The existing animal communication permission still gates this authored action;
// Empathy Incarnate adds its DC and degree effects only once permission exists.
const animalEmpath={...animalSpeaker,level:5,feats:[...animalSpeaker.feats,...empath.feats]};
for(const action of ['make-impression','simple-request'] as const){
 const scene={...animalScene,targetLevel:3,animalEmpathy:{action,minutes:1}};
 const check=resolveExplorationCheck(scene,[animalEmpath],'auto')!;
 assert.equal(check.dc,13);
 assert.equal(resolveExplorationAttempt(scene,check,()=>check.dc-check.modifier)?.check?.degree,'criticalSuccess');
 assert.equal(resolveExplorationCheck(scene,[{...animalEmpath,feats:empath.feats}],'auto'),undefined);
 const equalLevel={...scene,targetLevel:5};
 const equalCheck=resolveExplorationCheck(equalLevel,[animalEmpath],'auto')!;
 assert.equal(resolveExplorationAttempt(equalLevel,equalCheck,()=>equalCheck.dc-equalCheck.modifier)?.check?.degree,'success');
}
const ambassadorCheck=resolveExplorationCheck(animalScene,[ambassador],'auto');assert.ok(ambassadorCheck);
assert.equal(ambassadorCheck.modifier,5);
assert.equal(resolveExplorationAttempt(animalScene,ambassadorCheck,()=>15-ambassadorCheck.modifier)?.succeeded,true);
assert.equal(resolveExplorationCheck({...animalScene,animalEmpathy:{action:'simple-request',minutes:1}},[ambassador],'auto')?.modifier,5);
assert.equal(resolveExplorationCheck(animalScene,[{...ambassador,feats:[]}],'auto'),undefined);
assert.equal(resolveExplorationCheck(animalScene,[{...ambassador,level:4}],'auto'),undefined);
assert.equal(resolveExplorationCheck({...animalScene,targetTraits:['beast']},[ambassador],'auto'),undefined);
assert.equal(resolveExplorationCheck(animalScene,[{...animalSpeaker,feats:[]}],'auto'),undefined);
assert.equal(resolveExplorationCheck(animalScene,[waterTalk],'auto'),undefined);
assert.equal(resolveExplorationCheck({...animalScene,targetTraits:['animal','aquatic']},[waterTalk],'auto')?.modifier,5);
const batSpeaker={...animalSpeaker,ancestry:'Sprite',heritage:'Nyktera Sprite',feats:[{...classifyImportedFeat('Speak with Bats','Ancestry',1),slot:'Ancestry Feat 1'}]};
const nightSpeaker={...nocturnal,feats:[{...classifyImportedFeat('Voice of the Night','Ancestry',1),slot:'Ancestry Feat 1'}]};
const batScene={...animalScene,targetTraits:['animal','bat']};
assert.equal(resolveExplorationCheck(batScene,[batSpeaker],'auto')?.modifier,6);
assert.equal(resolveExplorationCheck(batScene,[nightSpeaker],'auto')?.modifier,5);
assert.equal(resolveExplorationCheck({...batScene,targetTraits:['bat']},[batSpeaker],'auto'),undefined);
assert.equal(resolveExplorationCheck(batScene,[{...batSpeaker,heritage:'Draxie Sprite'}],'auto'),undefined);
const allSpeaker={...batSpeaker,level:5,feats:[...batSpeaker.feats,{...classifyImportedFeat('Animal Speaker','Ancestry',5),slot:'Ancestry Feat 5'}]};
assert.equal(resolveExplorationCheck(animalScene,[allSpeaker],'auto')?.modifier,5);
assert.equal(resolveExplorationCheck(batScene,[allSpeaker],'auto')?.modifier,6);
// Taxonomy-specific ancestry conversation permissions use the same actual
// authored check and settlement path, never a blanket animal empathy grant.
for(const [name,ancestry,heritage,tag,nonmatch] of [
 ['Skittertalk','Anadi','Other','spider','insect'],
 ['Bug Friends','Gremlin','Mitflit Gremlin','crab','rodent'],
 ['Koi Secrets','Kobold','Other','fish','aquatic'],
 ['Reptile Speaker','Lizardfolk','Other','reptile','amphibian'],
 ['Wave Speaker','Merfolk','Other','amphibious','rodent'],
 ['Cattle Speech','Minotaur','Other','bison','mammal'],
 ['Ratspeak','Ratfolk','Other','rodent','bat'],
 ['Small Speak','Surki','Other','terrestrial-invertebrate','fish'],
 ['Croak Talker','Tripkee','Other','frog','amphibious'],
] as const){
 const root={...classifyImportedFeat(name,'Ancestry',1),slot:'Ancestry Feat 1'};
 const speaker={...animalSpeaker,ancestry,heritage,level:1,feats:[root]};
 for(const action of ['make-impression','simple-request'] as const){
  const scene:ExplorationHotspot={...animalScene,targetTraits:['animal',tag],animalEmpathy:{action,minutes:1}};
  const check=resolveExplorationCheck(scene,[speaker],'auto');
  assert.ok(check,name);
  assert.equal(resolveExplorationAttempt(scene,check,()=>20)?.succeeded,true,name);
  assert.equal(resolveExplorationCheck({...scene,targetTraits:['animal',nonmatch]},[speaker],'auto'),undefined,name);
  assert.equal(resolveExplorationCheck({...scene,targetTraits:[tag]},[speaker],'auto'),undefined,name);
  assert.equal(resolveExplorationCheck(scene,[{...speaker,ancestry:'Human'}],'auto'),undefined,name);
  assert.equal(resolveExplorationCheck(scene,[{...speaker,feats:[]}],'auto'),undefined,name);
  assert.equal(resolveExplorationCheck(scene,[{...speaker,feats:[{...root,sourceLink:undefined,publishedFeatSourceId:undefined}]}],'auto'),undefined,name);
  if(name==='Bug Friends')assert.equal(resolveExplorationCheck(scene,[{...speaker,heritage:'Other'}],'auto'),undefined,name);
 }
}
// Plant communication uses the same authored check/settlement path as animals.
for(const [name,ancestry,heritage,tags,otherTags,bonus] of [
 ['Speak with Flowers','Ghoran','Other',['plant','flowering-plant'],['plant','tree'],0],
 ['Speak with Kindred','Leshy','Fungus Leshy',['fungus'],['animal'],2],
 ['Treespeech','Human','Ardande',['plant','tree'],['plant','flowering-plant'],0],
] as const){
 const root={...classifyImportedFeat(name,'Ancestry',5),slot:'Ancestry Feat 5'};
 const speaker={...animalSpeaker,ancestry,heritage,level:5,feats:[root]};
 for(const action of ['make-impression','simple-request'] as const){
  const scene:ExplorationHotspot={...animalScene,targetTraits:[...tags],animalEmpathy:{kind:'plant',action,minutes:1}};
  const check=resolveExplorationCheck(scene,[speaker],'auto');
  assert.ok(check,name);
  assert.equal(check.modifier,4+bonus,name);
  assert.equal(resolveExplorationAttempt(scene,check,()=>20)?.succeeded,true,name);
  assert.equal(resolveExplorationCheck({...scene,targetTraits:[...otherTags]},[speaker],'auto'),undefined,name);
  assert.equal(resolveExplorationCheck(scene,[{...speaker,level:4}],'auto'),undefined,name);
  assert.equal(resolveExplorationCheck(scene,[{...speaker,feats:[]}],'auto'),undefined,name);
  assert.equal(resolveExplorationCheck(scene,[animalSpeaker],'auto'),undefined,name);
  assert.equal(resolveExplorationAttempt(scene,{...check,actor:animalSpeaker},()=>20),undefined,name);
  assert.equal(resolveExplorationAssurance(scene,[speaker],'auto'),undefined,name);
 }
}
const leafSpeaker={...animalSpeaker,ancestry:'Leshy',heritage:'Leaf Leshy',level:5,feats:[{...classifyImportedFeat('Speak with Kindred','Ancestry',5),slot:'Ancestry Feat 5'}]};
const leafScene:ExplorationHotspot={...animalScene,targetTraits:['plant','deciduous-tree'],animalEmpathy:{kind:'plant',action:'make-impression',minutes:1}};
assert.equal(resolveExplorationCheck(leafScene,[leafSpeaker],'auto')?.modifier,6);
assert.equal(resolveExplorationCheck({...leafScene,targetTraits:['plant','flowering-plant']},[leafSpeaker],'auto')?.modifier,4);
const skeleton={...animalSpeaker,ancestry:'Skeleton',heritage:'Sturdy Skeleton',feats:[{...classifyImportedFeat('Undead Empathy','Ancestry',1),slot:'Ancestry Feat 1'}]};
const undead:ExplorationHotspot={id:'undead-talk',label:'Undead conversation',description:'A willing mindless undead',skill:'diplomacy',checkAction:'request',targetTraits:['undead','mindless'],undeadEmpathy:{willingToListen:true,simpleRequest:true,controllerLevel:3},dc:15,outcomes:{success:'Agrees',failure:'Refuses'}};
const undeadCheck=resolveExplorationCheck(undead,[skeleton],'auto');assert.ok(undeadCheck);
const ordinary=resolveExplorationAttempt(undead,undeadCheck,()=>15-undeadCheck.modifier);
assert.equal(ordinary?.check?.degree,'success');assert.equal(ordinary?.succeeded,false);assert.equal(ordinary?.narrative,'Refuses');
assert.equal(resolveExplorationAttempt(undead,undeadCheck,()=>20)?.succeeded,true);
assert.equal(resolveExplorationAttempt({...undead,undeadEmpathy:{willingToListen:true,simpleRequest:true,controllerLevel:1}},undeadCheck,()=>15-undeadCheck.modifier)?.succeeded,true);
assert.equal(resolveExplorationCheck(undead,[animalSpeaker],'auto'),undefined);
assert.equal(resolveExplorationCheck({...undead,undeadEmpathy:undefined},[skeleton],'auto'),undefined);
assert.equal(resolveExplorationCheck({...undead,undeadEmpathy:{willingToListen:true}},[skeleton],'auto'),undefined);
assert.equal(resolveExplorationCheck({...undead,targetTraits:['undead']},[skeleton],'auto'),undefined);
assert.equal(resolveExplorationAttempt(undead,{...undeadCheck,actor:animalSpeaker},()=>20),undefined);
const assuranceFeat={...classifyImportedFeat('Assurance','Skill',1,'diplomacy'),slot:'Skill Feat 1'};
const assuredSkeleton={...skeleton,feats:[...skeleton.feats,assuranceFeat]};
const assuredUndead=resolveExplorationAssurance(undead,[assuredSkeleton],'auto');assert.ok(assuredUndead);
assert.equal(resolveExplorationAssurance(undead,[{...assuredSkeleton,feats:[assuranceFeat]}],'auto'),undefined);
assert.equal(resolveExplorationAttempt(undead,assuredUndead,()=>{throw Error('Assurance must not roll')},assuredUndead.fixedTotal)?.succeeded,false);

}

{
 // Tome implement: two skills lent each day, at ranks that grow with level and the adept benefit.
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',8),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const feature=(id:string,name:string)=>({id,publishedFeatSourceId:id,name,category:'Feature' as const,level:7,actions:'passive' as const,summary:name,ruleStatus:'resolved' as const,...(name==='Implement Adept'?{extra:'Tome'}:{})});
 const adept=[feature('class-features:Obm4ItMIIr0whYeO','Implement Adept'),feature('class-features:gR8ODlO6au0laXo4','Adept Benefit (Tome)')];
 const reader=(level:number,feats:typeof adept=[])=>({...base,level,specials:['Tome Implement'],secondImplement:undefined,feats:[...base.feats.filter(f=>!f.name.startsWith('Adept Benefit')&&f.name!=='Implement Adept'),...feats]});
 const ranks=(pc:ReturnType<typeof reader>)=>ancestryPreparedSkillSources(pc).filter(r=>r.feat==='Tome implement').map(r=>r.rank??2);
 assert.deepEqual([ranks(reader(1)),ranks(reader(3)),ranks(reader(5)),ranks(reader(8)),ranks(reader(8,adept)),ranks(reader(9,adept)),ranks({...reader(8),specials:['Mirror Implement']})],[[2,2],[4,2],[4,4],[4,4],[6,4],[6,6],[]]);
 const pc=reader(8,adept),[first,second]=ancestryPreparedSkillSources(pc).filter(r=>r.feat==='Tome implement').map(r=>r.sourceId),plain=(rank:number)=>Object.entries(pc.skills).filter(([,v])=>v.profRank===rank).map(([k])=>k as keyof typeof pc.skills);
 const [unread,other]=plain(0);
 assert.deepEqual(validAncestryPreparationChoices(pc,{[first]:unread,[second]:unread}),{[first]:unread},'two different skills');
 const day={...pc,daily:{ancestryPreparationChoices:{[first]:unread,[second]:other}}};
 const lent=projectExplorationTemporarySkill(day,unread)!,less=projectExplorationTemporarySkill(day,other)!;
 assert.deepEqual([lent.rank,lent.base-pc.skills[unread].modifier,less.rank,less.base-pc.skills[other].modifier],[6,14,4,12]);
 const known=plain(2)[0];
 if(known)assert.equal(projectExplorationTemporarySkill({...pc,daily:{ancestryPreparationChoices:{[first]:known}}},known)!.base-pc.skills[known].modifier,4,'trained becomes master');
 console.log('Tome implement: daily skills by level, for a thaumaturge who has the tome.');
}
