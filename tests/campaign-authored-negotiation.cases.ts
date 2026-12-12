import assert from 'node:assert/strict';
import type {CharacterSheet,ExplorationHotspot,DialogueOption} from '../src/types/pf2e';
import {resolveExplorationCheck,resolveExplorationAttempt,resolveDialogueCheck,resolveDialogueAttempt} from '../src/lib/campaignExploration';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';

export function verifyNumericalWritingAndNegotiation(lockActor:CharacterSheet,decipher:ExplorationHotspot,impression:DialogueOption){
 // Explicit numerical writing and deal negotiation reuse the normal campaign resolver.
 const numerate={...lockActor,skills:{...lockActor.skills,society:{profRank:2 as const,modifier:8}},feats:[classifyImportedFeat('Eye for Numbers','Skill',1)]};
 assert.equal(numerate.feats[0].publishedFeatSourceId,'feats:0N8TtGSk5enoLBZ8');
 const tally:ExplorationHotspot={...decipher,checkAction:'decipher-writing-numerical',skill:'society',isSecret:true};
 assert.equal(resolveExplorationCheck(tally,[numerate],'auto')?.modifier,10);
 assert.equal(resolveExplorationCheck({...tally,checkAction:'decipher-writing'},[numerate],'auto')?.modifier,8);
 assert.equal(resolveExplorationCheck({...tally,isSecret:false},[numerate],'auto'),undefined);
 assert.equal(resolveExplorationAttempt(tally,resolveExplorationCheck(tally,[numerate],'auto'),()=>5)?.succeeded,true);
 const negotiator={...lockActor,level:3,lores:[{name:'Legal Lore',profRank:2 as const,modifier:12}],skills:{...lockActor.skills,diplomacy:{profRank:4 as const,modifier:8}},feats:[classifyImportedFeat('Contract Negotiator','Skill',1)]};
 assert.equal(negotiator.feats[0].publishedFeatSourceId,'feats:BujTSrQI7o0dZolY');
 const bargain:DialogueOption={...impression,checkAction:'request-negotiation',label:'Negotiate terms',dc:20};
 assert.equal(resolveDialogueCheck(bargain,[negotiator],'auto')?.label,'Legal Lore');
 assert.equal(resolveDialogueCheck(bargain,[negotiator],'auto')?.modifier,13);
 assert.equal(resolveDialogueAttempt(bargain,[negotiator],'auto',()=>7)?.succeeded,true);
 assert.equal(resolveDialogueCheck({...bargain,checkAction:'request'},[negotiator],'auto')?.label,'Diplomacy · Request');
 assert.equal(resolveDialogueCheck(bargain,[{...negotiator,feats:[]}],'auto')?.actionSkill,'diplomacy');
}
