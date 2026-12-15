import assert from 'node:assert/strict';
import type {CharacterSheet,ExplorationHotspot,DialogueOption} from '../src/types/pf2e';
import {resolveExplorationCheck,resolveExplorationAttempt,resolveDialogueCheck,resolveDialogueAttempt} from '../src/lib/campaignExploration';
import {ownedToolkit} from '../src/lib/equipmentToolkits';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';

export function verifyNumericalWritingAndNegotiation(lockActor:CharacterSheet,decipher:ExplorationHotspot,impression:DialogueOption){
 // Existing scoped worn equipment must contribute to real authored skill checks.
 const wornBase={...lockActor,level:5,feats:[],passiveItemBase:'pathbuilder-skill-perception-v1' as const,
  equipment:[],wornItemRules:[],persistentConditions:[],skills:{...lockActor.skills,
  diplomacy:{profRank:2 as const,modifier:8},deception:{profRank:2 as const,modifier:8},
  intimidation:{profRank:2 as const,modifier:8},performance:{profRank:2 as const,modifier:8}}};
 const worn=(name:string,id:string,invested=true)=>({...wornBase,equipment:[name],wornItemRules:[{sourceId:'equipment:'+id,invested}]});
 const check=(pc:CharacterSheet,skill:NonNullable<ExplorationHotspot['skill']>,checkAction:NonNullable<ExplorationHotspot['checkAction']>,targetTraits?:string[],performanceSpecialty?:ExplorationHotspot['performanceSpecialty'])=>
  resolveExplorationCheck({id:'worn-scoped',label:'Authored check',description:'Fixture',skill,checkAction,targetTraits,performanceSpecialty,isSecret:true,dc:20,outcomes:{success:'Pass'}},[pc],'auto')?.modifier;
 for(const [name,id,value] of [
  ["Commander's Signet","Mi9zCb0x3M40C0kL",1],['Cloak of Repute','oC4ZMEdBJ3ia4ALm',1],['Cloak of Repute (Greater)','xzN8mFG2Z70SaXLa',2],['Cloak of Repute (Major)','NFFgDfLBkCjkj0dc',3],['Anima Robe','OKJYb2UuJ1aAKlJ3',2],
  ["Bort's Blessing","iS7hAQMAaThHYE8g",1],['Shawl of Seasons','o8l0mvCHAnQUfD6o',2],['Cape of the Open Sky','fw1lODFkJJk3umz0',3]
 ] as const){
  const pc=worn(name,id);
  assert.equal(check(pc,'diplomacy','make-impression'),8+value,name);
  assert.equal(check(pc,'diplomacy','make-impression-noble'),8+value,name);
  assert.equal(check(pc,'diplomacy','request'),8,name);
  assert.equal(check({...pc,wornItemRules:[]},'diplomacy','make-impression'),8,name);
 }
 const mantle=worn('Unmemorable Mantle','Oudcra1CGDmUq0BH');
 assert.equal(check(mantle,'deception','impersonate-simple'),9);
 assert.equal(check(mantle,'deception','lie'),8);
 const garland=worn('Graverose Garland','FeTIulA91s33rExI');
 assert.equal(check(garland,'deception','lie',['undead']),9);
 assert.equal(check(garland,'intimidation','coerce',['undead']),9);
 assert.equal(check(garland,'deception','lie',['human']),8);
 const belt=worn('Belt of the Five Kings','YCjVrQnHfOtpmjYW');
 assert.equal(check(belt,'diplomacy','make-impression',['dwarf']),9);
 assert.equal(check(belt,'diplomacy','request',['human']),8);
 const stole=worn('Stole of Civility','dRVDcmkaB2p8zPcs');
 assert.equal(check(stole,'diplomacy','make-impression',['human']),10);
 assert.equal(check(stole,'diplomacy','request'),8);
 const mask=worn('Persona Mask','MKupH1T018JubYJW');
 assert.equal(check(mask,'performance','perform',undefined,'oratory'),9);
 assert.equal(check(mask,'performance','perform',undefined,'dance'),8);
 const scarf=worn('Dancing Scarf','Epc1e1Q9M9bcwOR0');
 assert.equal(check(scarf,'performance','perform',undefined,'dance'),9);
 assert.equal(check(scarf,'performance','perform'),8);
 const lockOwner={...wornBase,equipment:[...lockActor.equipment],inventory:undefined};
 const plainLock=check(lockOwner,'thievery','pick-a-lock')!;
 assert.ok(Number.isFinite(plainLock));
 for(const [name,id,value] of [
  ['Gloves of Precision','Pa7wOKJfdSgMCtMg',2],['Gloves of Precision (Greater)','hXcKRAMkiaZSUvEh',3],
  ['Ring of Maniacal Devices','nLvP7U50hLqz26Uy',2],['Ring of Maniacal Devices (Greater)','Wkm2VYPsfGjWBtQe',3]
 ] as const){
  const pc={...lockOwner,equipment:[...lockOwner.equipment,name],wornItemRules:[{sourceId:'equipment:'+id,invested:true}]};
  assert.equal(check(pc,'thievery','pick-a-lock'),plainLock+value-(ownedToolkit([lockOwner],'thievery')?.bonus??0),name);
  assert.equal(check(pc,'thievery','disable-a-device'),check(pc,'thievery','pick-a-lock'),name);
 }
 const pryBase={...wornBase,skills:{...wornBase.skills,athletics:{profRank:2 as const,modifier:8}},inventory:undefined};
 const pryPlain=check(pryBase,'athletics','force-open-pry')!;
 assert.ok(Number.isFinite(pryPlain));
 for(const [name,id,value] of [
  ['Kinetic Wraps of Strength','KQxSa2AihDXJewBG',2],['Kinetic Wraps of Strength (Greater)','aiYkIeEfbuO8bvXx',3],
  ["Magical Medal (Gorilla's Might)",'vcq8mSC6518uTTAi',1]
 ] as const){
  const pc={...pryBase,equipment:[name],wornItemRules:[{sourceId:'equipment:'+id,invested:true}]};
  assert.equal(check(pc,'athletics','force-open-pry'),pryPlain+value,name);
 }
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
