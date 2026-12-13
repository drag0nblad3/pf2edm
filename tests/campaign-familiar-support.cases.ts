import assert from 'node:assert/strict';
import type {ExplorationHotspot,DialogueOption} from '../src/types/pf2e';
import {resolveExplorationCheck,resolveExplorationAssurance,resolveDialogueCheck} from '../src/lib/campaignExploration';
import {createFamiliar} from '../src/lib/pf2eCompanions';
import type {CharacterSheet} from '../src/types/pf2e';

export function verifyFamiliarSupport({impression,rumor,lock,ancient,hobnobber,expertHobnobber,performer,investigator,lockActor,noKit}:{
 impression:DialogueOption,rumor:ExplorationHotspot,lock:ExplorationHotspot,ancient:ExplorationHotspot,
 hobnobber:CharacterSheet,expertHobnobber:CharacterSheet,performer:CharacterSheet,investigator:CharacterSheet,lockActor:CharacterSheet,noKit:CharacterSheet}){
 const unrelated={...rumor,checkAction:'request' as const};
 const gathering={...impression,checkAction:'gather-information' as const};
 const pip=createFamiliar(1,15);
 function supported(pc:CharacterSheet,...dailyAbilities:string[]){
  return {...pc,companions:[{...pip,dailyAbilities}]};
 }
 const diplomat=supported(hobnobber,'Ambassador','Snoop');
 assert.equal(resolveDialogueCheck(impression,[diplomat],'auto')?.modifier,14);
 assert.equal(resolveDialogueCheck({...impression,checkAction:'make-impression-negotiation'},[diplomat],'auto')?.modifier,14);
 assert.equal(resolveExplorationCheck(rumor,[diplomat],'auto')?.modifier,14);
 assert.equal(resolveExplorationCheck(unrelated,[diplomat],'auto')?.modifier,12);
 assert.equal(resolveExplorationCheck(rumor,[supported(hobnobber,'Ambassador')],'auto')?.modifier,12);
 assert.equal(resolveDialogueCheck(impression,[supported(hobnobber,'Snoop')],'auto')?.modifier,12);
 assert.equal(resolveExplorationCheck(rumor,[supported(expertHobnobber,'Snoop')],'auto')?.modifier,13);
 assert.equal(resolveDialogueCheck(impression,[supported(performer,'Ambassador')],'auto')?.modifier,8);
 assert.equal(resolveDialogueCheck(impression,[supported(performer,'Accompanist')],'auto')?.modifier,9);
 assert.equal(resolveDialogueCheck(gathering,[supported(investigator,'Snoop')],'auto')?.modifier,
  resolveDialogueCheck(gathering,[investigator],'auto')?.modifier);
 assert.equal(resolveExplorationCheck(rumor,[{...diplomat,companions:[{...diplomat.companions[0],currentHp:0}]}],'auto')?.modifier,12);
 assert.equal(resolveExplorationCheck(rumor,[diplomat,{...hobnobber,id:'other'}],'other')?.modifier,12);
 const burglar=supported(lockActor,'Partner in Crime');
 assert.equal(resolveExplorationCheck(lock,[burglar],'auto')?.modifier,resolveExplorationCheck(lock,[lockActor],'auto')!.modifier+1);
 assert.equal(resolveExplorationAssurance(lock,[burglar],'auto')?.fixedTotal,13);
 assert.equal(resolveExplorationCheck(lock,[supported(noKit,'Partner in Crime')],'auto'),undefined);
 const theology=(...choices:string[])=>resolveExplorationCheck(ancient,[supported(lockActor,...choices)],'auto')!.modifier;
 assert.equal(theology('Erudite'),theology()+1);
 assert.equal(theology('Second Opinion','Skilled (Religion)'),theology()+1);
 assert.equal(theology('Second Opinion','Skilled (Arcana)'),theology());
 assert.equal(theology('Second Opinion','Skilled (Religion)','Erudite'),theology()+1);

}
