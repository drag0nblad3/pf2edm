import {readFileSync,readdirSync} from 'node:fs';
import {checkPlace,spendComeback} from '../src/lib/rules/exploration/courteousComeback';
import {sceneSettlement,settledSceneIds} from '../src/data/campaigns/sceneSettlements';
import {refreshDailyResources} from '../src/lib/dailyResources';
import {resolveChallengeCheck} from '../src/lib/campaigns/challengeChecks';
import {verifyFamiliarSupport} from './campaign-familiar-support.cases';
import {verifyNumericalWritingAndNegotiation} from './campaign-authored-negotiation.cases';
import assert from 'node:assert/strict';
import type {ExplorationHotspot,DialogueOption} from '../src/types/pf2e';
import {resolveExplorationCheck,resolveExplorationAssurance,resolveExplorationAttempt,resolveDialogueCheck,resolveDialogueAttempt} from '../src/lib/campaignExploration';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {verifyAncestrySkillAccess} from './campaign-ancestry-skill-access.cases';

// Authored lock and alternate Lore routes.
import {createStarterRoster as lockRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {ensureCharacterInventory as lockInventory} from '../src/lib/inventorySynthesis';
import {ownedToolkit as lockToolkit} from '../src/lib/equipmentToolkits';
const lockBase=lockRoster(1).find(p=>p.id==='iconic-merisiel')!;
assert.ok(lockToolkit([lockBase],'thievery'));
const lockActor={...lockBase,lores:[],skills:{...lockBase.skills,thievery:{profRank:2 as const,modifier:8}},feats:[classifyImportedFeat('Assurance (Thievery)','Skill',1)]};
const lock:ExplorationHotspot={id:'lock',label:'Pick the locker',description:'Simple campaign lock',skill:'thievery',checkAction:'pick-a-lock',dc:15,outcomes:{success:'Opened',failure:'Locked'}};
assert.equal(resolveExplorationCheck(lock,[lockActor],'auto')?.label,'Thievery · Pick a Lock');
assert.equal(resolveExplorationAttempt(lock,resolveExplorationCheck(lock,[lockActor],'auto'),()=>15)?.succeeded,true);
const kitId=lockToolkit([lockActor],'thievery')!.itemId;
const noKit={...lockActor,inventory:lockInventory(lockActor).map(i=>i.id===kitId?{...i,carryState:'dropped' as const}:i)};
assert.equal(resolveExplorationCheck(lock,[noKit],'auto'),undefined);
assert.equal(resolveExplorationAssurance(lock,[noKit],'auto'),undefined);
assert.equal(resolveExplorationAssurance(lock,[lockActor],'auto')?.fixedTotal,13);
const noviceLock={...lockActor,skills:{...lockActor.skills,thievery:{profRank:0 as const,modifier:2}}};
verifyAncestrySkillAccess(lock,lockActor,noviceLock);
const loreLock={...noKit,lores:[{name:'Underworld Lore',profRank:2 as const,modifier:7}]};
assert.equal(resolveExplorationCheck({...lock,alternateLore:{names:['Underworld'],dc:13}},[loreLock],'auto')?.label,'Underworld Lore');
assert.equal(resolveExplorationCheck({...lock,skill:'arcana'},[lockActor],'auto'),undefined);

// Hobnobber depends on the chosen statistic.
const hobnobber={...lockActor,level:7,skills:{...lockActor.skills,diplomacy:{profRank:6 as const,modifier:12}},feats:[classifyImportedFeat('Hobnobber','Skill',1)]};
const rumor:ExplorationHotspot={id:'rumor',label:'Gather information',description:'Ask around',skill:'diplomacy',checkAction:'gather-information',dc:24,outcomes:{success:'Useful rumor',failure:'Nothing',criticalFailure:'Misleading rumor'}};
assert.equal(resolveExplorationAttempt(rumor,resolveExplorationCheck(rumor,[hobnobber],'auto'),()=>1)?.narrative,'Nothing');
const expertHobnobber={...hobnobber,skills:{...hobnobber.skills,diplomacy:{profRank:4 as const,modifier:12}}};
assert.equal(resolveExplorationAttempt(rumor,resolveExplorationCheck(rumor,[expertHobnobber],'auto'),()=>1)?.narrative,'Misleading rumor');
assert.equal(resolveExplorationAttempt(rumor,resolveExplorationCheck(rumor,[{...hobnobber,feats:[]}],'auto'),()=>1)?.narrative,'Misleading rumor');
const unrelated={...rumor,checkAction:'request' as const};
assert.equal(resolveExplorationAttempt(unrelated,resolveExplorationCheck(unrelated,[hobnobber],'auto'),()=>1)?.narrative,'Misleading rumor');

// Actual dialogue and authored identification use the same action choices.
const performer={...lockActor,skills:{...lockActor.skills,diplomacy:{profRank:0 as const,modifier:1},performance:{profRank:2 as const,modifier:8}},feats:[classifyImportedFeat('Impressive Performance','Skill',1)]};
const impression:DialogueOption={id:'impression',label:'Introduce yourself',skill:'diplomacy',checkAction:'make-impression',dc:15,outcomes:{success:'Impressed',failure:'Not impressed'}};
assert.equal(resolveDialogueCheck(impression,[performer],'auto')?.label,'Performance · Make an Impression');
assert.equal(resolveDialogueAttempt(impression,[performer],'auto',()=>10)?.succeeded,true);
assert.equal(resolveDialogueCheck({...impression,checkAction:'request'},[performer],'auto')?.label,'Diplomacy · Request');
const appraiser={...lockActor,level:2,skills:{...lockActor.skills,arcana:{profRank:0 as const,modifier:1},crafting:{profRank:2 as const,modifier:9}},feats:[classifyImportedFeat("Crafter's Appraisal",'Skill',1)]};
const identify:ExplorationHotspot={id:'identify',label:'Identify magic',description:'Examine a magic item',checkAction:'identify-magic-item',skill:'arcana',dc:15,isSecret:true,outcomes:{success:'Identified',failure:'Unclear',criticalFailure:'Misidentified'}};
assert.equal(resolveExplorationCheck(identify,[appraiser],'auto')?.label,'Crafting · Identify Magic');
assert.equal(resolveExplorationCheck({...identify,checkAction:'identify-magic'},[appraiser],'auto'),undefined);
const identifier={...appraiser,skills:{...appraiser.skills,arcana:{profRank:4 as const,modifier:5}},feats:[classifyImportedFeat('Assured Identification','Skill',2)]};
assert.equal(resolveExplorationAttempt(identify,resolveExplorationCheck(identify,[identifier],'auto'),()=>1)?.narrative,'Unclear');
assert.equal(resolveExplorationAttempt(identify,resolveExplorationCheck(identify,[{...identifier,feats:[]}],'auto'),()=>1)?.narrative,'Misidentified');
const decipher:ExplorationHotspot={...identify,checkAction:'decipher-writing',skill:'arcana'};
assert.equal(resolveExplorationCheck(decipher,[appraiser],'auto'),undefined);
assert.equal(resolveExplorationCheck(decipher,[identifier],'auto')?.label,'Arcana · Decipher Writing');

// Published scoped bonuses are admitted by the registry and consumed by the
// same authored campaign action used for actor selection and resolution.
import {defaultOwnedRuleDisposition} from '../src/lib/rules/imports/ownedRuleAdmission';
const cipherFeat=classifyImportedFeat('Multilingual Cipher','Skill',4);
const cipherSource={...cipherFeat,id:'feats:B4nuabUvA1rk7Hej',publishedFeatSourceId:'feats:B4nuabUvA1rk7Hej',sourceLink:undefined,sourceBook:'Pathfinder Player Core 2',actions:'passive' as const};
// Its default-on bonus requires the owned Linguist Dedication and expert Society.
const linguistRoot={...classifyImportedFeat('Linguist Dedication','Archetype',2),publishedFeatSourceId:'feats:u6SDVWbzHnBBPNMo'};
const cipherActor={...identifier,level:4,feats:[linguistRoot,cipherSource],skills:{...identifier.skills,society:{...identifier.skills.society,profRank:4 as const}}};
assert.deepEqual(defaultOwnedRuleDisposition('feats:B4nuabUvA1rk7Hej'),[]);
assert.equal(resolveExplorationCheck(decipher,[cipherActor],'auto')?.modifier,resolveExplorationCheck(decipher,[{...cipherActor,feats:[]}],'auto')!.modifier+1);
assert.equal(resolveExplorationCheck(identify,[cipherActor],'auto')?.modifier,resolveExplorationCheck(identify,[{...cipherActor,feats:[]}],'auto')?.modifier);
const entourageFeat=classifyImportedFeat('Entourage','Skill',7);
const entourageSource={...entourageFeat,id:'feats:6vwLzzrFfeiR9pm0',publishedFeatSourceId:'feats:6vwLzzrFfeiR9pm0',sourceLink:undefined,sourceBook:'Pathfinder Lost Omens Character Guide',actions:'passive' as const};
const gathering={...impression,checkAction:'gather-information' as const};
const investigator={...performer,level:7,feats:[entourageSource]};
assert.deepEqual(defaultOwnedRuleDisposition('feats:6vwLzzrFfeiR9pm0'),[]);
assert.equal(resolveDialogueCheck(gathering,[investigator],'auto')?.modifier,resolveDialogueCheck(gathering,[{...investigator,feats:[]}],'auto')!.modifier+1);
assert.equal(resolveDialogueCheck(impression,[investigator],'auto')?.modifier,resolveDialogueCheck(impression,[{...investigator,feats:[]}],'auto')?.modifier);

// Quick Identification reuses the actual selected check statistic and clock.
import {hotspotMinutes,dialogueMinutes} from '../src/lib/campaigns/explorationTime';
import {resolveDialogueNarration} from '../src/lib/campaignExploration';
const quickIdentifier={...identifier,feats:[classifyImportedFeat('Quick Identification','Skill',1)]};
assert.equal(hotspotMinutes(identify,identifier,'arcana'),10);
const idCheck=resolveExplorationCheck(identify,[quickIdentifier],'auto')!;
assert.equal(hotspotMinutes(identify,idCheck.actor,idCheck.actionSkill),1);
const masterIdentifier={...quickIdentifier,level:7,skills:{...quickIdentifier.skills,arcana:{profRank:6 as const,modifier:15}}};
assert.equal(hotspotMinutes(identify,masterIdentifier,'arcana'),.1);
assert.equal(hotspotMinutes({...identify,timeMinutes:.1},quickIdentifier,'arcana'),.1);
const quickAppraiser={...appraiser,feats:[...appraiser.feats,...quickIdentifier.feats]};
const appraisal=resolveExplorationCheck(identify,[quickAppraiser],'auto')!;
assert.equal(appraisal.actionSkill,'crafting');
assert.equal(hotspotMinutes(identify,appraisal.actor,appraisal.actionSkill),10);
const inquiry:DialogueOption={id:'identify-dialogue',label:'Identify the item',skill:'arcana',checkAction:'identify-magic-item',dc:15,outcomes:{success:'Identified',failure:'Unclear'}};
const outcome=resolveDialogueNarration(inquiry,masterIdentifier,[masterIdentifier],masterIdentifier.id,()=>10)!;
assert.equal(outcome.actionSkill,'arcana');
assert.equal(dialogueMinutes(inquiry,masterIdentifier,outcome.actionSkill),.1);

// One-shot authored Lie: the listener DC is secret and Half-Truths permits
// Diplomacy only when both expert ranks and the exact owned feat are present.
const liar={...lockActor,level:4,skills:{...lockActor.skills,deception:{profRank:4 as const,modifier:8},diplomacy:{profRank:4 as const,modifier:12}},feats:[classifyImportedFeat('Half-Truths','Skill',2)]};
assert.equal(liar.feats[0].publishedFeatSourceId,'feats:bmtf49jRKBCfdC5W');
const lieOption:DialogueOption={id:'one-shot-lie',label:'Mislead the guard',skill:'deception',checkAction:'lie',dc:20,isSecret:true,outcomes:{success:'The guard believes you.',failure:'The guard is not convinced.'}};
assert.equal(resolveDialogueCheck(lieOption,[liar],'auto')?.actionSkill,'diplomacy');
assert.equal(resolveDialogueCheck(lieOption,[{...liar,feats:[]}],'auto')?.actionSkill,'deception');
assert.equal(resolveDialogueCheck(lieOption,[{...liar,skills:{...liar.skills,deception:{profRank:2 as const,modifier:8}}}],'auto')?.actionSkill,'deception');
assert.equal(resolveDialogueCheck({...lieOption,isSecret:false},[liar],'auto'),undefined);
const believed=resolveDialogueNarration(lieOption,liar,[liar],liar.id,()=>10)!;
assert.equal(believed.succeeded,true);assert.equal(believed.secret,true);assert.equal(believed.text,'The guard believes you.');
const exposed=resolveDialogueNarration(lieOption,liar,[liar],liar.id,()=>1)!;
assert.equal(exposed.succeeded,false);assert.match(exposed.text,/twisting words/);assert.equal(exposed.secret,true);
assert.equal(dialogueMinutes(lieOption,liar,'diplomacy'),.1);
assert.equal(dialogueMinutes({...lieOption,timeMinutes:2},liar,'diplomacy'),2);

assert.equal(dialogueMinutes({...lieOption,timeMinutes:0},liar,'diplomacy'),.1);
import {nodes as standoffNodes} from '../src/data/campaigns/starstone/sessionSevenNodes02';
import {dialogueOptionAsked,dialogueAttemptKey} from '../src/lib/storyChoices';
const standoff=standoffNodes['node-s7-rival-standoff'];
assert.ok(standoff.type==='conversation');
const bluff=standoff.turns[standoff.startTurnId].options.find(o=>o.id==='opt-s7-standoff-bluff')!;
assert.equal(bluff.checkAction,'lie');assert.equal(bluff.isSecret,true);
assert.equal(bluff.setsFlag,'s7_selene_rattled');
assert.equal(resolveDialogueCheck(bluff,[liar],'auto')?.actionSkill,'diplomacy');
assert.equal(resolveDialogueNarration(bluff,liar,[liar],liar.id,()=>15)?.succeeded,true);
assert.equal(dialogueMinutes(bluff,liar,'diplomacy'),.5);
assert.equal(dialogueOptionAsked(bluff,[dialogueAttemptKey(bluff,liar.id)],'another-speaker'),true);

const archaeology={...lockActor,level:2,lores:[],skills:{...lockActor.skills,religion:{profRank:2 as const,modifier:7},society:{profRank:4 as const,modifier:8}},feats:[classifyImportedFeat('Archaeologist Dedication','Archetype',2)]};
const ancient:ExplorationHotspot={id:'ancient-rk',label:'Recall a First Age custom',description:'Recall a historical mariner’s invocation',checkAction:'recall-knowledge-ancient-history',skill:'religion',isSecret:true,dc:18,outcomes:{success:'Known',failure:'Unknown'}};
const noArchaeology={...archaeology,feats:[]};
assert.equal(resolveExplorationCheck(ancient,[archaeology],'auto')?.modifier,resolveExplorationCheck(ancient,[noArchaeology],'auto')!.modifier+1);
assert.equal(resolveExplorationCheck({...ancient,isSecret:false},[archaeology],'auto'),undefined);
assert.equal(resolveExplorationCheck({...ancient,skill:'athletics'},[archaeology],'auto'),undefined);
assert.equal(resolveExplorationCheck({...ancient,checkAction:undefined},[archaeology],'auto')?.modifier,resolveExplorationCheck({...ancient,checkAction:undefined},[noArchaeology],'auto')?.modifier);
for(const feats of [[{...archaeology.feats[0],publishedFeatSourceId:'feats:forged'}],[...archaeology.feats,...archaeology.feats]]){
 assert.equal(resolveExplorationCheck(ancient,[{...archaeology,feats}],'auto')?.modifier,resolveExplorationCheck(ancient,[noArchaeology],'auto')?.modifier);
}
assert.equal(resolveExplorationAttempt(ancient,resolveExplorationCheck(ancient,[archaeology],'auto'),()=>10)?.succeeded,true);
assert.equal(resolveExplorationAttempt(ancient,resolveExplorationCheck(ancient,[noArchaeology],'auto'),()=>10)?.succeeded,false);

// Authored religious and secret-society contexts use the same exploration/dialogue
// resolver, secret checks, skill ownership and activity time as ordinary actions.
const occultSpeaker={...lockActor,skills:{...lockActor.skills,occultism:{profRank:2 as const,modifier:9},deception:{profRank:0 as const,modifier:1},diplomacy:{profRank:0 as const,modifier:1}},feats:[classifyImportedFeat('Deceptive Worship','Skill',1),classifyImportedFeat('Schooled in Secrets','Skill',1)]};
const faithCover:DialogueOption={id:'faith-cover',label:'Pose as a typical worshipper',skill:'deception',checkAction:'impersonate-faith',isSecret:true,dc:15,outcomes:{success:'Accepted',failure:'Suspicious'}};
assert.equal(resolveDialogueCheck(faithCover,[occultSpeaker],'auto')?.actionSkill,'occultism');
assert.equal(resolveDialogueAttempt(faithCover,[occultSpeaker],'auto',()=>10)?.succeeded,true);
assert.equal(resolveDialogueCheck({...faithCover,isSecret:false},[occultSpeaker],'auto'),undefined);
assert.equal(resolveDialogueCheck({...faithCover,checkAction:'impersonate-simple'},[occultSpeaker],'auto')?.actionSkill,'deception');
assert.equal(resolveDialogueCheck({...faithCover,checkAction:'lie-faith-membership'},[occultSpeaker],'auto')?.actionSkill,'occultism');
assert.equal(resolveDialogueCheck({...faithCover,checkAction:'lie'},[occultSpeaker],'auto')?.actionSkill,'deception');
assert.equal(dialogueMinutes({...faithCover,checkAction:'lie-faith-membership'},occultSpeaker,'occultism'),.1);
const cultInquiry:DialogueOption={...faithCover,id:'cult-inquiry',label:'Ask about the secret society',skill:'diplomacy',checkAction:'gather-information-secret-society',isSecret:false};
assert.equal(resolveDialogueCheck(cultInquiry,[occultSpeaker],'auto')?.actionSkill,'occultism');
assert.equal(resolveDialogueCheck({...cultInquiry,checkAction:'gather-information'},[occultSpeaker],'auto')?.actionSkill,'diplomacy');
assert.equal(dialogueMinutes(cultInquiry,occultSpeaker,'occultism'),120);
assert.equal(resolveDialogueCheck({...faithCover,checkAction:'impersonate-secret-society'},[occultSpeaker],'auto')?.actionSkill,'occultism');
assert.equal(resolveDialogueCheck(faithCover,[{...occultSpeaker,feats:[]}],'auto')?.actionSkill,'deception');
const canonStudent={...lockActor,skills:{...lockActor.skills,religion:{profRank:2 as const,modifier:5}},feats:[classifyImportedFeat('Student of the Canon','Skill',1)]};
const scripture:ExplorationHotspot={id:'scripture',label:'Read the scripture',description:'Religious writing',skill:'religion',checkAction:'decipher-writing-religious',dc:20,isSecret:true,outcomes:{success:'Understood',failure:'Unclear',criticalFailure:'Misread'}};
assert.equal(resolveExplorationAttempt(scripture,resolveExplorationCheck(scripture,[canonStudent],'auto'),()=>1)?.check?.degree,'failure');
assert.equal(resolveExplorationAttempt(scripture,resolveExplorationCheck(scripture,[{...canonStudent,feats:[]}],'auto'),()=>1)?.check?.degree,'criticalFailure');
const secularWriting={...scripture,checkAction:'decipher-writing' as const};
assert.equal(resolveExplorationAttempt(secularWriting,resolveExplorationCheck(secularWriting,[canonStudent],'auto'),()=>1)?.check?.degree,'criticalFailure');
const tenets={...scripture,checkAction:'recall-knowledge-faith-tenets' as const};
assert.equal(resolveExplorationAttempt(tenets,resolveExplorationCheck(tenets,[canonStudent],'auto'),()=>1)?.check?.degree,'failure');
assert.equal(resolveExplorationCheck({...tenets,isSecret:false},[canonStudent],'auto'),undefined);
const ownTenets={...tenets,sameFaithActorIds:[canonStudent.id]};
const canonDegree=(h:ExplorationHotspot,actor:typeof canonStudent,natural:number)=>resolveExplorationAttempt(h,resolveExplorationCheck(h,[actor],'auto'),()=>natural)?.check?.degree;
assert.equal(canonDegree(ownTenets,canonStudent,1),'failure'); // One upgrade only.
assert.equal(canonDegree(ownTenets,canonStudent,12),'success');
assert.equal(canonDegree(ownTenets,canonStudent,15),'criticalSuccess');
assert.equal(canonDegree({...ownTenets,sameFaithActorIds:['different-actor']},canonStudent,12),'failure');
assert.equal(canonDegree({...scripture,sameFaithActorIds:[canonStudent.id]},canonStudent,12),'failure');
assert.equal(canonDegree(ownTenets,{...canonStudent,feats:[]},12),'failure');


// Explicitly authored contexts for four more level-one skill feats.
const fireFighter={...lockActor,skills:{...lockActor.skills,nature:{profRank:2 as const,modifier:7},survival:{profRank:2 as const,modifier:7}},feats:[classifyImportedFeat('Stifle Flames','Skill',1)]};
const wildfire:ExplorationHotspot={id:'wildfire',label:'Extinguish flames',description:'Ordinary burning brush',skill:'survival',checkAction:'extinguish-nonmagical-fire',dc:19,outcomes:{success:'Extinguished',failure:'Burning'}};
assert.equal(resolveExplorationCheck(wildfire,[fireFighter],'auto')?.modifier,resolveExplorationCheck(wildfire,[{...fireFighter,feats:[]}],'auto')!.modifier+2);
assert.equal(resolveExplorationCheck({...wildfire,checkAction:undefined},[fireFighter],'auto')?.modifier,resolveExplorationCheck({...wildfire,checkAction:undefined},[{...fireFighter,feats:[]}],'auto')?.modifier);
const oddity={...occultSpeaker,skills:{...occultSpeaker.skills,arcana:{profRank:2 as const,modifier:4}},feats:[classifyImportedFeat('Oddity Identification','Skill',1)]};
const fortuneEffect={...identify,checkAction:'identify-magic-oddity' as const};
assert.equal(resolveExplorationCheck(fortuneEffect,[oddity],'auto')?.actionSkill,'occultism');
assert.equal(resolveExplorationCheck(fortuneEffect,[oddity],'auto')?.modifier,11);
assert.equal(resolveExplorationCheck({...fortuneEffect,checkAction:'identify-magic'},[oddity],'auto')?.actionSkill,'arcana');
const glimpsed={...scripture,skill:'society' as const,checkAction:'decipher-writing-glimpsed' as const,outcomes:{success:'Read the message',failure:'Unclear',criticalFailure:'Owner notices the attempt'}};
const glanceReader={...lockActor,skills:{...lockActor.skills,society:{profRank:2 as const,modifier:7}},feats:[classifyImportedFeat('Glean Contents','Skill',1)]};
assert.equal(resolveExplorationCheck(glimpsed,[glanceReader],'auto')?.modifier,8);
assert.equal(resolveExplorationCheck(glimpsed,[{...glanceReader,feats:[]}],'auto'),undefined);
assert.equal(resolveExplorationAttempt(glimpsed,resolveExplorationCheck(glimpsed,[glanceReader],'auto'),()=>1)?.narrative,'Owner notices the attempt');
const examiner={...lockActor,skills:{...lockActor.skills,medicine:{profRank:2 as const,modifier:7}},feats:[classifyImportedFeat('Forensic Acumen','Skill',1)]};
const body={...scripture,skill:'medicine' as const,checkAction:'recall-knowledge-forensic' as const};
assert.equal(hotspotMinutes(body,examiner,'medicine'),5);
assert.equal(hotspotMinutes(body,{...examiner,feats:[]},'medicine'),10);
assert.equal(hotspotMinutes({...body,timeMinutes:40},examiner,'medicine'),20);

// Additional permission and speed variants use existing resolution and activity clock.
const streetScholar={...lockActor,skills:{...lockActor.skills,society:{profRank:2 as const,modifier:8}},feats:[classifyImportedFeat('Streetwise','Skill',1)]};
const localRumor={...rumor,skill:'society' as const,checkAction:'recall-knowledge-local-rumor' as const,isSecret:true,dc:20};
assert.ok(resolveExplorationCheck(localRumor,[streetScholar],'auto'));
assert.equal(resolveExplorationCheck(localRumor,[{...streetScholar,feats:[]}],'auto'),undefined);
assert.equal(hotspotMinutes(localRumor,streetScholar,'society'),.1);
assert.equal(hotspotMinutes(rumor,streetScholar,'society'),120);
const scout={...lockActor,skills:{...lockActor.skills,survival:{profRank:2 as const,modifier:9}},feats:[classifyImportedFeat('Experienced Tracker','Skill',1)]};
const trail={...wildfire,checkAction:'track-full-speed' as const,skill:'survival' as const,timeMinutes:60};
assert.equal(resolveExplorationCheck(trail,[scout],'auto')?.modifier,resolveExplorationCheck({...trail,checkAction:'track'},[scout],'auto')!.modifier-5);
assert.equal(hotspotMinutes(trail,scout,'survival'),30);
assert.equal(resolveExplorationCheck(trail,[{...scout,feats:[]}],'auto'),undefined);
const masterScout={...scout,level:7,skills:{...scout.skills,survival:{profRank:6 as const,modifier:15}}};
assert.equal(resolveExplorationCheck(trail,[masterScout],'auto')?.modifier,resolveExplorationCheck({...trail,checkAction:'track'},[masterScout],'auto')?.modifier);
const oddityKnowledge={...fortuneEffect,checkAction:'recall-knowledge-oddity' as const};
assert.equal(resolveExplorationCheck(oddityKnowledge,[oddity],'auto')?.actionSkill,'occultism');
assert.equal(hotspotMinutes(oddityKnowledge,oddity,'occultism'),.1);
const sealed={...glimpsed,checkAction:'decipher-writing-sealed' as const};
assert.ok(resolveExplorationCheck(sealed,[glanceReader],'auto'));
assert.equal(resolveExplorationCheck(sealed,[{...glanceReader,feats:[]}],'auto'),undefined);
assert.equal(resolveExplorationCheck(sealed,[glanceReader],'auto')?.modifier,resolveExplorationCheck(glimpsed,[glanceReader],'auto')!.modifier-1);

// Terrain expertise is an acquired specific choice, never a global bonus.
import {terrainExpertiseChoice} from '../src/lib/rules/exploration/skillTrainingFeats';
import {advancementParameterOptions,validateAdvancementParameter} from '../src/lib/advancementFeatParameters';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
const terrainFeat=lookupCompendiumFeat('Terrain Expertise')!;
const plainsScout={...scout,feats:[classifyImportedFeat('Terrain Expertise','Skill',1,'Plains')]};
assert.equal(terrainExpertiseChoice(plainsScout.feats[0].name,plainsScout.feats[0].extra),'plains');
assert.ok(advancementParameterOptions(plainsScout,terrainFeat)?.options.includes('swamp'));
assert.equal(advancementParameterOptions(plainsScout,terrainFeat)?.options.includes('plains'),false);
assert.equal(validateAdvancementParameter(plainsScout,terrainFeat,'plains').ok,false);
assert.equal(validateAdvancementParameter(plainsScout,terrainFeat,'swamp').ok,true);
const plainsTrail={...trail,checkAction:'track' as const,terrain:'plains' as const};
assert.equal(resolveExplorationCheck(plainsTrail,[plainsScout],'auto')?.modifier,resolveExplorationCheck(plainsTrail,[{...plainsScout,feats:[]}],'auto')!.modifier+1);
assert.equal(resolveExplorationCheck({...plainsTrail,terrain:'swamp'},[plainsScout],'auto')?.modifier,resolveExplorationCheck({...plainsTrail,terrain:'swamp'},[{...plainsScout,feats:[]}],'auto')!.modifier);
const wildlife={...plainsTrail,checkAction:'survey-wildlife' as const,timeMinutes:undefined,isSecret:true};
const naturalist={...plainsScout,feats:[...plainsScout.feats,classifyImportedFeat('Survey Wildlife','Skill',1)]};
assert.ok(resolveExplorationCheck(wildlife,[naturalist],'auto'));
assert.equal(resolveExplorationCheck(wildlife,[plainsScout],'auto'),undefined);
assert.equal(hotspotMinutes(wildlife,naturalist,'survival'),10);

verifyNumericalWritingAndNegotiation(lockActor,decipher,impression);
verifyFamiliarSupport({impression,rumor,lock,ancient,hobnobber,expertHobnobber,performer,investigator,lockActor,noKit});

import {resolveForensicFollowUp} from '../src/lib/campaignExploration';
{
 const source={...body,forensicFollowUp:{skill:'medicine' as const,dc:15,outcomes:{success:'Further clue',failure:'Unclear'}}};
 const check=resolveExplorationCheck(source,[examiner],examiner.id);
 assert.ok(check);
 const follow=resolveForensicFollowUp(source,check,'success',()=>10);
 assert.ok(follow);
 assert.equal(follow.check.modifier,check.modifier+2);
 assert.equal(resolveForensicFollowUp(source,check,'failure',()=>10),undefined);
 assert.equal(resolveForensicFollowUp(source,check&&{...check,actor:{...examiner,feats:[]}},'success',()=>10),undefined);
}

import {planAuthoredInvestigation,authoredInvestigationModifiers} from '../src/lib/rules/exploration/investigationCases';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',1),subclassName:'Interrogation'});
 const question={investigationTopicId:'case:missing-ledger',opensInvestigation:true as const,checkAction:'make-impression' as const};
 const lead=planAuthoredInvestigation(pc,question,0,1,true);
 assert.ok(lead);
 assert.equal(lead.extraMinutes,0);
 const first={...pc,daily:lead.daily};
 assert.equal(authoredInvestigationModifiers(first,question.investigationTopicId)[0]?.value,1);
 assert.deepEqual(authoredInvestigationModifiers(first,'other'),[]);
 assert.equal(planAuthoredInvestigation(first,{...question,investigationTopicId:'case:second'},599,1,true),undefined);
 const second=planAuthoredInvestigation(first,{...question,investigationTopicId:'case:second'},600,1,true)!;
 assert.equal(planAuthoredInvestigation({...first,daily:second.daily},{...question,investigationTopicId:'case:third'},1200,1,true),undefined,'with both slots full the player names the lead to end');
 const third=planAuthoredInvestigation({...first,daily:second.daily},{...question,investigationTopicId:'case:third'},1200,1,true,{replace:question.investigationTopicId})!;
 assert.equal(third.replaced,question.investigationTopicId);
 assert.equal(planAuthoredInvestigation({...first,daily:third.daily},question,1800,1,true),undefined);
 assert.equal(planAuthoredInvestigation({...pc,subclass:'Empiricism'},question,0,1,true)?.extraMinutes,1);
 assert.equal(planAuthoredInvestigation(pc,{...question,opensInvestigation:undefined},0,1,true),undefined);
}


// Loremaster's permanent Lore is an alternative statistic, not a permission
// to read hidden writing or an automatic success on every secret check.
{
 const root=classifyImportedFeat('Loremaster Dedication','Archetype',2);
 const mastery=classifyImportedFeat('Orthographic Mastery','Skill',4);
 const lore={name:'Loremaster Lore',profRank:2 as const,modifier:14};
 const reader={...lockActor,level:4,lores:[lore],feats:[root,mastery],skills:{...lockActor.skills,religion:{profRank:0 as const,modifier:0},society:{profRank:0 as const,modifier:0},arcana:{profRank:0 as const,modifier:0}}};
 const numerical={...scripture,skill:'society' as const,checkAction:'decipher-writing-numerical' as const};
 for(const h of [scripture,secularWriting,numerical]){
   assert.equal(resolveExplorationCheck(h,[reader],'auto')?.label,lore.name);
   assert.equal(resolveExplorationAttempt(h,resolveExplorationCheck(h,[reader],'auto'),()=>10)?.succeeded,true);
   assert.equal(resolveExplorationAssurance(h,[reader],'auto'),undefined);
   const assured={...reader,feats:[root,mastery,{...classifyImportedFeat('Assurance','Skill',1),name:'Assurance (Loremaster Lore)'}]};
   assert.equal(resolveExplorationAssurance(h,[assured],'auto')?.fixedTotal,16);
   assert.notEqual(resolveExplorationCheck(h,[{...reader,feats:[mastery]}],'auto')?.label,lore.name);
   assert.notEqual(resolveExplorationCheck(h,[{...reader,level:3}],'auto')?.label,lore.name);
   assert.notEqual(resolveExplorationCheck(h,[{...reader,lores:[lore,lore]}],'auto')?.label,lore.name);
   assert.notEqual(resolveExplorationCheck(h,[{...reader,feats:[root,{...mastery,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]}],'auto')?.label,lore.name);
 }
 assert.equal(resolveExplorationCheck(glimpsed,[reader],'auto'),undefined);
 assert.equal(resolveExplorationCheck(sealed,[reader],'auto'),undefined);
 assert.equal(resolveExplorationCheck({...numerical,isSecret:false},[reader],'auto'),undefined);
 assert.notEqual(resolveExplorationCheck({...scripture,checkAction:undefined},[reader],'auto')?.label,lore.name);
}

 // Tricksterbane: secret detection of an explicitly authored shapechanged
 // disguise, not ordinary Sense Motive, Stealth or an arbitrary skill check.
 {
  const root=classifyImportedFeat('Spirit Warrior Dedication','Archetype',2);
  const oath=classifyImportedFeat('Tricksterbane Oath','Archetype',4);
  const warrior={...lockActor,level:4,perception:8,feats:[root,oath]};
  const plain={...warrior,feats:[]};
  const disguise={id:'unknown-traveler',label:'Examine the traveler',description:'Look more closely',
    checkAction:'detect-shapechanged-disguise' as const,isSecret:true,dc:20,
    outcomes:{success:'Something is different.',failure:'Nothing unusual.'}};
  const modifier=(pc:typeof warrior)=>resolveExplorationCheck(disguise,[pc],pc.id)?.modifier;
  assert.equal(modifier(warrior),modifier(plain)!+4);
  assert.equal(modifier({...warrior,feats:[oath]}),modifier(plain));
  assert.equal(modifier({...warrior,feats:[root,oath,oath]}),modifier(plain));
  assert.equal(modifier({...warrior,level:3}),modifier(plain));
  assert.equal(resolveExplorationCheck(disguise,[warrior],'auto')?.label,'Perception · Seek');
  assert.equal(resolveExplorationCheck({...disguise,isSecret:false},[warrior],'auto'),undefined);
  assert.equal(resolveExplorationCheck({...disguise,skill:'deception'},[warrior],'auto'),undefined);
  assert.equal(resolveExplorationAssurance(disguise,[warrior],'auto'),undefined);
  assert.equal(resolveExplorationCheck({...disguise,checkAction:'sense-motive'},[warrior],'auto')?.modifier,8);
  const dialog=resolveDialogueNarration(disguise,warrior,[warrior],warrior.id,()=>10)!;
  assert.equal(dialog.succeeded,true);
  assert.equal(dialog.secret,true);
  assert.equal(dialog.text,disguise.outcomes.success);
  assert.ok(dialog.gmDetail?.includes('Perception · Seek'));
  assert.equal(resolveDialogueAttempt(disguise,[plain],plain.id,()=>10)?.succeeded,false);
 }

// Assured Identification prevents false ordinary-success results on a
// source-authored cursed item, while critical success still reveals it.
const cursedIdentification:ExplorationHotspot={...identify,checkAction:'identify-magic-item',targetTraits:['curse'],outcomes:{success:'An apparently harmless charm.',criticalSuccess:'The charm carries a curse.',failure:'You cannot identify the item.',criticalFailure:'Misidentified'}};
const cursedCheck=resolveExplorationCheck(cursedIdentification,[identifier],'auto')!;
assert.ok(cursedCheck);
const plainIdentifier={...identifier,feats:[]};
const plainCursedCheck=resolveExplorationCheck(cursedIdentification,[plainIdentifier],'auto')!;
assert.equal(resolveExplorationAttempt(cursedIdentification,cursedCheck,()=>10)?.narrative,'You cannot identify the item.');
assert.equal(resolveExplorationAttempt(cursedIdentification,plainCursedCheck,()=>10)?.narrative,'An apparently harmless charm.');
assert.equal(resolveExplorationAttempt(cursedIdentification,cursedCheck,()=>20)?.narrative,'The charm carries a curse.');
assert.equal(resolveExplorationAttempt(cursedIdentification,cursedCheck,()=>1)?.narrative,'You cannot identify the item.');
for(const ordinary of [{...cursedIdentification,targetTraits:[]},{...cursedIdentification,checkAction:'identify-magic' as const},{...cursedIdentification,outcomes:{success:'Identified',failure:'Unclear'}}]){
 const check=resolveExplorationCheck(ordinary,[identifier],'auto')!;
 assert.equal(resolveExplorationAttempt(ordinary,check,()=>10)?.succeeded,true);
}
// Glean Contents: ordinary failure remains unnoticed; a missing authored
// critical-failure narrative must not silently erase the discovery clause.
for(const context of ['decipher-writing-glimpsed','decipher-writing-sealed'] as const){
 const letter={...glimpsed,checkAction:context,dc:20,outcomes:{success:'Read',failure:'Unclear'}};
 const check=resolveExplorationCheck(letter,[glanceReader],'auto')!;
 assert.match(resolveExplorationAttempt(letter,check,()=>1)!.narrative,/owner notices/);
 assert.equal(resolveExplorationAttempt(letter,check,()=>8)?.narrative,'Unclear');
 assert.equal(resolveExplorationAttempt(letter,check,()=>20)?.narrative,'Read');
}

// Source-owned Bard social substitutions now reach the real campaign check
// selection and outcome path, not only the combat Demoralize/Feint helpers.
{
 const versatile=classifyImportedFeat('Versatile Performance','Class',1);
 assert.equal(versatile.publishedFeatSourceId,'feats:jBp91q4uzwd4FeSX');
 const bard={...lockActor,className:'Bard',level:1,subclass:'Polymath',feats:[versatile],skills:{...lockActor.skills,diplomacy:{profRank:0 as const,modifier:1},deception:{profRank:0 as const,modifier:1},performance:{profRank:2 as const,modifier:8}}};
 const disguise:DialogueOption={id:'bard-disguise',label:'Disguise as a guard',skill:'deception',checkAction:'impersonate-simple',dc:15,isSecret:true,outcomes:{success:'Accepted',failure:'Rejected'}};
 assert.equal(resolveDialogueCheck(impression,[bard],'auto')?.actionSkill,'performance');
 assert.equal(resolveDialogueCheck(impression,[{...bard,feats:[{...versatile,category:'Feature',slot:'Subclass grant'}]}],'auto')?.actionSkill,'performance');
 assert.equal(resolveDialogueAttempt(impression,[bard],'auto',()=>10)?.succeeded,true);
 assert.equal(resolveDialogueCheck(disguise,[bard],'auto')?.actionSkill,'performance');
 assert.equal(resolveDialogueCheck({...impression,checkAction:'request'},[bard],'auto')?.actionSkill,'diplomacy');
 assert.equal(resolveDialogueCheck(lieOption,[bard],'auto')?.actionSkill,'deception');
 const legacy={...versatile,id:'legacy-versatile-performance',publishedFeatSourceId:undefined,sourceLink:undefined};
 assert.equal(resolveDialogueCheck(impression,[{...bard,feats:[legacy]}],'auto')?.actionSkill,'performance');
 for(const denied of [{...bard,feats:[]},{...bard,className:'Fighter' as const},{...bard,feats:[{...versatile,publishedFeatSourceId:'feats:wrong'}]}])assert.equal(resolveDialogueCheck(impression,[denied],'auto')?.actionSkill,'diplomacy');
 const bamboozling=classifyImportedFeat('Bamboozling Performance','Class',1);
 assert.equal(bamboozling.publishedFeatSourceId,'feats:3z786H8IQzEqtSpq');
 const trickster={...bard,subclass:'Trickster',specials:[],feats:[bamboozling]};
 assert.equal(resolveDialogueCheck(lieOption,[trickster],'auto')?.actionSkill,'performance');
 assert.equal(resolveDialogueCheck(disguise,[trickster],'auto')?.actionSkill,'performance');
 assert.equal(resolveDialogueCheck(impression,[trickster],'auto')?.actionSkill,'diplomacy');
 assert.equal(resolveDialogueCheck(lieOption,[{...trickster,subclass:'Polymath'}],'auto')?.actionSkill,'deception');
 const native=buildCharacterSheetFromDraft({...createRecommendedDraft('Bard',1),subclassName:'Trickster Muse',selectedFeats:[]});
 const nativeTrickster={...native,skills:{...native.skills,deception:{profRank:0 as const,modifier:1},performance:{profRank:2 as const,modifier:8}}};
 assert.equal(resolveDialogueCheck(lieOption,[nativeTrickster],'auto')?.actionSkill,'performance');
 assert.equal(resolveDialogueCheck(disguise,[nativeTrickster],'auto')?.actionSkill,'performance');
 assert.equal(resolveDialogueAttempt(lieOption,[nativeTrickster],'auto',()=>15)?.succeeded,true);
}

// Actual muse-granted Bardic Lore, Loremaster Lore and Diverse Lore now
// contribute to ordinary authored knowledge checks on the regular DC.
{
 const loreFeat=classifyImportedFeat('Bardic Lore','Feature',1);
 assert.equal(loreFeat.publishedFeatSourceId,'feats:uVXEZblPRuCyPRua');
 const bard={...lockActor,className:'Bard',subclass:'Enigma Muse',level:2,feats:[{...loreFeat,slot:'Subclass grant'}],lores:[{name:'Bardic Lore',profRank:2 as const,modifier:12}],skills:{...lockActor.skills,religion:{profRank:2 as const,modifier:3},occultism:{profRank:2 as const,modifier:3}}};
 const dedication=classifyImportedFeat('Loremaster Dedication','Archetype',2);
 const diverse=classifyImportedFeat('Diverse Lore','Class',1);
 const master={...bard,className:'Wizard',feats:[dedication],lores:[{name:'Loremaster Lore',profRank:2 as const,modifier:12}]};
 const thaumaturge={...bard,className:'Thaumaturge',feats:[diverse],lores:[{name:'Esoteric Lore',profRank:2 as const,modifier:12}]};
 for(const action of ['recall-knowledge-ancient-history','recall-knowledge-faith-tenets','recall-knowledge-oddity'] as const){
  const knowledge:ExplorationHotspot={...ancient,skill:'religion',checkAction:action,dc:18};
  const picked=resolveExplorationCheck(knowledge,[bard],'auto')!;
  assert.equal(picked.label,'Bardic Lore');assert.equal(picked.dc,18);
  assert.equal(resolveExplorationAttempt(knowledge,picked,()=>10)?.succeeded,true);
  assert.equal(resolveExplorationCheck(knowledge,[master],'auto')?.label,'Loremaster Lore');
  assert.equal(resolveExplorationCheck(knowledge,[thaumaturge],'auto')?.label,'Esoteric Lore');
  assert.equal(resolveExplorationCheck(knowledge,[thaumaturge],'auto')?.modifier,picked.modifier-2);
  assert.equal(resolveExplorationCheck(knowledge,[{...bard,feats:[...bard.feats,dedication]}],'auto')?.modifier,picked.modifier+1);
  for(const rejected of [{...bard,feats:[]},{...bard,feats:[{...loreFeat,publishedFeatSourceId:'feats:wrong'}]},{...bard,className:'Fighter'},{...bard,lores:[]}])assert.notEqual(resolveExplorationCheck(knowledge,[rejected],'auto')?.label,'Bardic Lore');
  assert.notEqual(resolveExplorationCheck(knowledge,[{...thaumaturge,feats:[]}],'auto')?.label,'Esoteric Lore');
 }
 assert.notEqual(resolveExplorationCheck({...ancient,checkAction:'decipher-writing',skill:'religion'},[bard],'auto')?.label,'Bardic Lore');
 assert.notEqual(resolveDialogueCheck(impression,[thaumaturge],'auto')?.label,'Esoteric Lore');
}


// The shared authored resolver settles both the preliminary check and final outcome.
{
 const actor={...lockActor,level:2,skills:{...lockActor.skills,diplomacy:{profRank:4 as const,modifier:8},crafting:{profRank:2 as const,modifier:8},intimidation:{profRank:2 as const,modifier:8}},feats:[classifyImportedFeat('Glad-Hand','Skill',2),classifyImportedFeat('Vicious Critique','Skill',1)]};
 const meet:DialogueOption={id:'glad-intro',label:'Introduce yourself',skill:'diplomacy',checkAction:'make-impression',dc:18,outcomes:{success:'Welcomed',failure:'Refused'}};
 let rolls=[10];
 const quick=resolveDialogueAttempt(meet,[actor],actor.id,()=>rolls.shift()!);
 assert.equal(quick?.succeeded,true);assert.equal(quick?.attemptMinutes,.1);assert.equal(rolls.length,0);
 rolls=[2,10];const retry=resolveDialogueAttempt(meet,[actor],actor.id,()=>rolls.shift()!);
 assert.equal(retry?.succeeded,true);assert.equal(retry?.attemptMinutes,1.1);assert.equal(rolls.length,0);
 rolls=[2];const unowned=resolveDialogueAttempt(meet,[{...actor,feats:[]}],actor.id,()=>rolls.shift()!);
 assert.equal(unowned?.succeeded,false);assert.equal(unowned?.attemptMinutes,undefined);assert.equal(rolls.length,0);
 const coerce:DialogueOption={id:'criticize-wares',label:'Criticize the wares',skill:'intimidation',checkAction:'coerce',waresCritiqueDc:18,dc:18,outcomes:{success:'Agrees',failure:'Refuses'}};
 rolls=[10,10];const critique=resolveDialogueAttempt(coerce,[actor],actor.id,()=>rolls.shift()!);
 assert.equal(critique?.check.degree,'criticalSuccess');assert.equal(rolls.length,0);
 rolls=[2,10];const penalty=resolveDialogueAttempt(coerce,[actor],actor.id,()=>rolls.shift()!);
 assert.equal(penalty?.check.total,17);assert.equal(penalty?.succeeded,false);
 rolls=[10];const unrelated=resolveDialogueAttempt({...coerce,waresCritiqueDc:undefined},[actor],actor.id,()=>rolls.shift()!);
 assert.equal(unrelated?.check.degree,'success');assert.equal(rolls.length,0);
}

// Courteous Comeback: a critically failed Diplomacy check in a settlement is rolled again, once a month there.
{
 const human={...lockActor,ancestry:'Human',heritage:'Skilled Human',daily:undefined as import('../src/types/pf2e').DailyResources|undefined,skills:{...lockActor.skills,diplomacy:{profRank:2 as const,modifier:2}},feats:[classifyImportedFeat('Courteous Comeback','Ancestry',1)]};
 const ask:DialogueOption={id:'ask',label:'Ask',skill:'diplomacy',dc:18,outcomes:{success:'Yes',failure:'No',criticalFailure:'Get out'}};
 const place=checkPlace(sceneSettlement('s1-rain-market'),1000)!;
 assert.deepEqual(place,{settlement:'kafira',nowSeconds:1000});
 let rolls=[2,18];
 const said=(actor=human,where:typeof place|null=place,opt=ask,dice=[2,18])=>{rolls=dice;return resolveDialogueNarration(opt,actor,[actor],actor.id,()=>rolls.shift()!,where??undefined)!;};
 const saved=said();
 assert.equal(saved.succeeded,true);assert.match(saved.text,/Courteous Comeback.*Yes/);assert.deepEqual(saved.comeback,place);assert.equal(rolls.length,0);
 const spent={...human,daily:spendComeback(undefined,place)} as typeof human;
 for(const [why,actor,where,opt,dice] of [['not in a settlement',human,checkPlace(sceneSettlement('s8-ssira-parley'),1000)??null,ask,[2]],['used this month',spent,{...place,nowSeconds:1000+29*86400},ask,[2]],
  ['not owned',{...human,feats:[]},place,ask,[2]],['only a critical failure',human,place,ask,[8]],['only Diplomacy',{...human,skills:{...human.skills,deception:human.skills.diplomacy}},place,{...ask,skill:'deception'},[2]]] as const){
  const r=said(actor as typeof human,where,opt as DialogueOption,[...dice]);
  assert.deepEqual([r.succeeded,r.comeback],[false,undefined],why);
 }
 assert.ok(said(spent,{...place,nowSeconds:1000+30*86400}).comeback,'a month later');
 assert.ok(said(spent,{settlement:'mzala',nowSeconds:1000}).comeback,'another settlement');
 assert.deepEqual(Object.keys(refreshDailyResources(human as never,{...spent.daily,actionReadyAt:{...spent.daily!.actionReadyAt,'daily-thing':5}}).actionReadyAt??{}),Object.keys(spent.daily!.actionReadyAt!),'a night does not renew it');
 rolls=[2,18];const influence=resolveChallengeCheck(human,'diplomacy',18,()=>rolls.shift()!,place)!;
 assert.deepEqual([influence.degree,influence.comeback],['success',place]);
}
// Every scene on the settlement list exists, once.
{
 const base=new URL('../src/data/campaigns/',import.meta.url),text=(readdirSync(base,{recursive:true}) as string[]).filter(f=>/\.(ts|json)$/.test(f)&&!f.endsWith('sceneSettlements.ts')).map(f=>readFileSync(new URL(f,base),'utf8')).join('\n');
 assert.equal(new Set(settledSceneIds).size,settledSceneIds.length);
 for(const id of settledSceneIds)assert.ok(text.includes("id: '"+id+"'")||text.includes('"id": "'+id+'"')||text.includes("id:'"+id+"'")||text.includes('id: "'+id+'"'),id);
}

// Authored creature Recall Knowledge: actual selected Lore, exact ownership,
// ordinary typed bonuses and original rolled degree. No change to fixed checks.
{
 const source=(name:string,category:'Skill'|'Archetype',level:number,id:string)=>({...classifyImportedFeat(name,category,level),category,publishedFeatSourceId:id,sourceLink:undefined});
 const unmistakable=source('Unmistakable Lore','Skill',2,'feats:XvX1EyxWbbBF32NV');
 const tactical=source('Tactical Acumen','Skill',2,'feats:d2opppdcH19LrAgy');
 const lastwall=source('Lastwall Sentry Dedication','Archetype',2,'feats:bWYnjNa2RknMoibg');
 const familiar=source('Familiar Foe','Skill',4,'feats:0UzxiSrTfVs0jvBa');
 const actor={...lockActor,level:4,feats:[unmistakable,tactical,lastwall,familiar],skills:{...lockActor.skills,religion:{profRank:4 as const,modifier:4}},lores:[{name:'Warfare Lore',profRank:4 as const,modifier:10}]};
 const creature:ExplorationHotspot={id:'recall-troop',label:'Identify troop',description:'Examine the troop',checkAction:'recall-knowledge-creature',skill:'religion',isSecret:true,targetTraits:['troop','undead'],dc:23,outcomes:{success:'Identified',failure:'Unknown',criticalFailure:'Misidentified'}};
 const check=resolveExplorationCheck(creature,[actor],'auto')!;
 assert.equal(check.label,'Warfare Lore');
 assert.equal(check.dc,21);
 assert.equal(check.modifier,11);
 assert.equal(resolveExplorationAttempt(creature,check,()=>1)?.narrative,'Unknown');
 assert.equal(resolveExplorationAttempt(creature,check,()=>1,1)?.narrative,'Misidentified');
 const noFamiliar={...actor,feats:[unmistakable,tactical]};
 assert.equal(resolveExplorationCheck(creature,[noFamiliar],'auto')?.modifier,10);
 const noTactical={...actor,feats:[unmistakable]};
 assert.equal(resolveExplorationCheck(creature,[noTactical],'auto')?.actionSkill,'religion');
 assert.equal(resolveExplorationCheck({...creature,targetTraits:['beast']},[actor],'auto')?.actionSkill,'religion');
 const loreOnly={...creature,targetTraits:['beast'],alternateLore:{names:['Warfare'],dc:21}};
 assert.equal(resolveExplorationAttempt(loreOnly,resolveExplorationCheck(loreOnly,[noTactical],'auto'),()=>1)?.narrative,'Unknown');
 const unowned={...noTactical,feats:[]};
 assert.equal(resolveExplorationAttempt(loreOnly,resolveExplorationCheck(loreOnly,[unowned],'auto'),()=>1)?.narrative,'Misidentified');
 const ordinary={...creature,checkAction:'recall-knowledge-ancient-history' as const};
 assert.equal(resolveExplorationCheck(ordinary,[actor],'auto')?.actionSkill,'religion');
 assert.equal(resolveExplorationCheck({...creature,isSecret:false},[actor],'auto'),undefined);
 assert.equal(resolveExplorationCheck({...creature,targetTraits:undefined},[actor],'auto'),undefined);
}

import {verifyPassiveConcealment} from './campaign-passive-concealment.cases';
verifyPassiveConcealment(lockActor);



{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Investigator',1),selectedFeats:[]});
 const topic='case:feat-test';
 const owner={...pc,daily:{...pc.daily,investigationCases:{active:[topic],dismissedToday:[]}},inventory:lockActor.inventory,skills:{...pc.skills,thievery:{profRank:2 as const,modifier:8}}};
 const underworld=classifyImportedFeat('Underworld Investigator','Class',1),red=classifyImportedFeat('Eliminate Red Herrings','Class',1);
 const owned={...owner,feats:[...owner.feats,underworld,red]};
 const caseLock={...lock,investigationTopicId:topic};
 const base=resolveExplorationCheck(caseLock,[owner],'auto');
 assert.ok(base);
 assert.equal(resolveExplorationCheck(caseLock,[owned],'auto')?.modifier,base.modifier+1);
 assert.equal(resolveExplorationCheck({...caseLock,investigationTopicId:'unrelated'},[owned],'auto')?.modifier,base.modifier);
 const history:ExplorationHotspot={id:'history-investigation',label:'Recall Knowledge',description:'Case clue',skill:'society',checkAction:'recall-knowledge-ancient-history',isSecret:true,dc:40,investigationTopicId:topic,outcomes:{success:'Known',failure:'Unknown',criticalFailure:'False'}};
 const check=resolveExplorationCheck(history,[owned],'auto');
 assert.ok(check);
 assert.equal(resolveExplorationAttempt(history,check,()=>1)?.check?.degree,'failure');
 assert.equal(resolveExplorationAttempt({...history,investigationTopicId:'other'},check,()=>1)?.check?.degree,'criticalFailure');
 assert.equal(resolveExplorationAttempt(history,resolveExplorationCheck(history,[owner],'auto'),()=>1)?.check?.degree,'criticalFailure');
}

 // Acrobatic Performer uses the actual substituted statistic and requires
 // training in both skills for the bonus, not merely the alternative check.
 {
  const feat=classifyImportedFeat('Acrobatic Performer','Skill',1);
  const actor={...lockActor,feats:[feat],skills:{...lockActor.skills,acrobatics:{profRank:2 as const,modifier:10},performance:{profRank:2 as const,modifier:4}}};
  const dance:ExplorationHotspot={id:'acrobatic-performer',label:'Acrobatic dance',description:'Perform a dance for the audience',skill:'performance',checkAction:'perform',performanceSpecialty:'dance',dc:15,outcomes:{success:'Applause',failure:'Unimpressed'}};
  const picked=resolveExplorationCheck(dance,[actor],'auto');
  assert.equal(picked?.actionSkill,'acrobatics');
  const untrained={...actor,skills:{...actor.skills,performance:{profRank:0 as const,modifier:0}}};
  const other=resolveExplorationCheck(dance,[untrained],'auto');
  assert.equal(other?.actionSkill,'acrobatics');
  assert.equal(picked!.modifier,other!.modifier+1);
  assert.equal(resolveExplorationCheck(dance,[{...actor,feats:[]}],'auto')?.actionSkill,'performance');
 }
// Sacred Wilds Oath: both ordinary and animal communication impressions
// must use the same typed candidate, without granting it on simple requests.
{
 const exact=(name:string,id:string,level:number)=>({...classifyImportedFeat(name,'Archetype',level),publishedFeatSourceId:id,sourceLink:undefined});
 const root=exact('Spirit Warrior Dedication','feats:lxfVXvlOK8id3MqA',2);
 const oath=exact('Sacred Wilds Oath','feats:ZXkVo5iTTT8Uc8jv',4);
 const actor={...lockActor,level:4,feats:[root,oath],lores:[],skills:{...lockActor.skills,diplomacy:{profRank:2 as const,modifier:8}}};
 const baseline={...actor,feats:[]};
 const h:ExplorationHotspot={id:'sacred-beast',label:'Calm the beast',description:'An authored opportunity to speak',skill:'diplomacy',targetTraits:['beast'],dc:20,outcomes:{success:'Impressed',failure:'Not impressed'}};
 const ordinary={...h,checkAction:'make-impression' as const};
 const animal={...h,animalEmpathy:{action:'make-impression' as const,minutes:1}};
 const request={...animal,animalEmpathy:{action:'simple-request' as const,minutes:1}};
 const requestCheck=resolveExplorationCheck(request,[actor],'auto')!;
 assert.ok(requestCheck);
 assert.equal(resolveExplorationCheck(ordinary,[actor],'auto')?.modifier,resolveExplorationCheck(ordinary,[baseline],'auto')!.modifier+2);
 assert.equal(resolveExplorationCheck(animal,[actor],'auto')?.modifier,requestCheck.modifier+2);
 assert.equal(resolveExplorationCheck({...animal,targetTraits:['animal']},[actor],'auto')?.modifier,requestCheck.modifier);
 assert.equal(resolveExplorationCheck(animal,[{...actor,feats:[oath]}],'auto'),undefined);
 assert.equal(resolveExplorationCheck(animal,[{...actor,feats:[root,{...oath,publishedFeatSourceId:'feats:forged'}]}],'auto'),undefined);
 assert.equal(resolveExplorationCheck(animal,[{...actor,level:3}],'auto'),undefined);
 assert.equal(resolveExplorationCheck({...animal,targetTraits:['fey']},[actor],'auto')?.modifier,requestCheck.modifier+2);
 assert.equal(resolveExplorationCheck({...animal,targetTraits:['kami']},[actor],'auto')?.modifier,requestCheck.modifier+2);
}
import {verifyKnowledgeFollowups} from './campaign-knowledge-followups.cases';
verifyKnowledgeFollowups(naturalist,wildlife);

import {verifyDisguiseAndCipherFeats} from './campaign-disguise-cipher.cases';
verifyDisguiseAndCipherFeats(lockActor);
 // Forager operates on the actual Survival Subsist result, not other checks
 // or the ordinary settlement-based Society statistic.
 {
  const forager={...lockActor,level:1,feats:[classifyImportedFeat('Forager','Skill',1)],skills:{...lockActor.skills,survival:{profRank:2 as const,modifier:5},society:{profRank:2 as const,modifier:5}}};
  const forage:ExplorationHotspot={id:'forager-subsist',label:'Forage for food',description:'Find food in the forest',checkAction:'subsist',skill:'survival',terrain:'forest',dc:20,outcomes:{success:'Food found',failure:'No food',criticalFailure:'No food'}};
  const degree=(h:ExplorationHotspot,actor:import('../src/types/pf2e').CharacterSheet,natural:number)=>resolveExplorationAttempt(h,resolveExplorationCheck(h,[actor],'auto'),()=>natural)?.check?.degree;
  assert.equal(degree(forage,forager,1),'success');
  assert.equal(degree(forage,forager,10),'success');
  assert.equal(degree(forage,forager,20),'criticalSuccess');
  assert.equal(degree(forage,{...forager,feats:[]},1),'criticalFailure');
  assert.equal(degree({...forage,checkAction:'sense-direction'},forager,1),'criticalFailure');
  assert.equal(degree({...forage,inSettlement:true,terrain:undefined,skill:'society'},forager,1),'criticalFailure');
  assert.equal(degree(forage,{...forager,skills:{...forager.skills,survival:{profRank:0,modifier:0}}},1),'criticalFailure');
 }

// Worn exploration items: source ownership and the precise degree gate.
{
 const base={...lockActor,level:3,feats:[],skills:{...lockActor.skills,survival:{profRank:2 as const,modifier:10}}};
 const hotspot:ExplorationHotspot={id:'track-item',label:'Follow tracks',description:'Follow tracks',checkAction:'track',skill:'survival',dc:20,timeMinutes:60,outcomes:{success:'Found',failure:'Lost'}};
 const item={id:'tracker',name:"Tracker's Goggles",equipmentSourceId:'equipment:ZEqAx8jEc6zhX3V1',carryState:'worn' as const,quantity:1,invested:true,category:'equipment' as const};
 const actor={...base,inventory:[item]} as unknown as typeof base;
 const check={actor,label:'Track',modifier:10,dc:20,actionSkill:'survival' as const};
 assert.equal(resolveExplorationAttempt(hotspot,check,()=>5)?.trackRetryAfterMinutes,30);
 assert.equal(resolveExplorationAttempt(hotspot,{...check,actor:{...actor,inventory:[{...item,invested:false}]} as unknown as typeof base},()=>5)?.trackRetryAfterMinutes,60);
 assert.notEqual(resolveExplorationAttempt(hotspot,check,()=>1)?.trackRetryAfterMinutes,30);
 const subsist={...hotspot,id:'subsist-item',checkAction:'subsist' as const};
 const cloak={...item,id:'cloak',name:'Coyote Cloak',equipmentSourceId:'equipment:mvMeloQxSiEGIlhL'};
 assert.equal(resolveExplorationAttempt(subsist,{...check,actor:{...base,inventory:[cloak]} as unknown as typeof base},()=>20)?.subsistAdditionalCreatures,2);
 assert.equal(resolveExplorationAttempt(subsist,{...check,actor:base},()=>20)?.subsistAdditionalCreatures,1);
}
