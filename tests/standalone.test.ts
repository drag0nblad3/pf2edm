import assert from 'node:assert/strict';
import './class-feats.test';
import type { CampaignState, CharacterSheet, SpellEntry } from '../src/types/pf2e';
import { preserveCampaignCharacterState } from '../src/lib/characterSync';
import { applyExternalRuleResults, queueExternalRule, buildExternalRulesExport } from '../src/lib/externalRules';
import { buildDeviceBackup, parseDeviceBackup, restoreDeviceBackup, SLOT_KEY, PROGRESS_PREFIX } from '../src/lib/deviceBackup';

const spell: SpellEntry = {id:'s1',name:'Example Spell',rank:1,actions:2,tradition:'arcane',targetType:'utility',rangeFt:0,description:'Manual',ruleStatus:'custom'};
const pc = { id:'hero', name:'Hero', level:2, attributes:{}, skills:{}, saves:{}, xp:850, maxHp:20,currentHp:7,tempHp:2,heroPoints:2,focusPointsMax:2,focusPointsCurrent:0,feats:[],specials:[], weapons:[], equipment:['Campaign loot'],consumables:[],sessionsPlayed:[],focusSpells:[],spellcasters:[{name:'Wizard',tradition:'arcane',castingType:'prepared',slotsMax:{1:2},slotsUsed:{1:1},spells:[spell],preparedSlots:{1:[{spellName:spell.name,expended:true},{spellName:spell.name,expended:false}]}}]} as unknown as CharacterSheet;
const next = {...pc, xp:0,maxHp:30,currentHp:30,tempHp:0,heroPoints:1,focusPointsCurrent:2,equipment:['Planned gear'],spellcasters:[{...pc.spellcasters[0],slotsMax:{1:3},slotsUsed:{1:0},preparedSlots:undefined}]};
const synced = preserveCampaignCharacterState(pc,next);
assert.equal(synced.xp,850); assert.equal(synced.currentHp,17); assert.equal(synced.heroPoints,2); assert.equal(synced.focusPointsCurrent,0); assert.deepEqual(synced.equipment,['Campaign loot']); assert.equal(synced.spellcasters[0].slotsUsed[1],1); assert.equal(synced.spellcasters[0].preparedSlots?.[1][0].expended,true);
assert.equal(preserveCampaignCharacterState({...pc,currentHp:0},next).currentHp,0);
const queued = queueExternalRule(pc,'spell',spell);
const request = buildExternalRulesExport([queued]).requests[0];
assert.ok(request.requestId); assert.equal(request.rankOrLevel,1);
const packet = {format:'wayfinder-rule-results-v1',results:[{requestId:request.requestId,characterId:pc.id,source:'Example source for test',patch:{actions:2,targetType:'singleEnemy',rangeFt:30,damageFormula:'2d6',damageType:'fire',description:'Reviewed test spell'}}]};
const resolved = applyExternalRuleResults(queued,JSON.stringify(packet));
assert.equal(resolved.applied,1); assert.equal(resolved.character.spellcasters[0].spells[0].damageFormula,'2d6'); assert.equal(buildExternalRulesExport([resolved.character]).requests.length,0);
assert.throws(()=>applyExternalRuleResults(queued,JSON.stringify({...packet,results:[{...packet.results[0],patch:{...packet.results[0].patch,damageFormula:'garbage'}}]})));
assert.equal(applyExternalRuleResults(pc,JSON.stringify(packet),true).applied,0);
assert.equal(queueExternalRule(queued,'spell',spell).externalRuleRequests?.length,0);

const campaign = {id:'camp',campaignTitle:'Test',roster:[queued],sessions:[{id:'s',schemaVersion:1,startNodeId:'start',nodes:{start:{type:'test'}}}],activeSessionId:'s',activePartyIds:['hero'],worldFlags:[],foreshadowingLedger:[],knownNpcs:[],completedSessions:[],factionReputation:{}} as unknown as CampaignState;
const store = {activeCampaignId:'camp',campaigns:[campaign]};
function memoryStorage(): Storage {
  const entries = new Map<string,string>();
  return {get length(){return entries.size;},key:i=>[...entries.keys()][i]??null,getItem:k=>entries.get(k)??null,setItem:(k,v)=>{entries.set(k,v)},removeItem:k=>{entries.delete(k)},clear:()=>entries.clear()};
}
const storage = memoryStorage();
const progressKey = PROGRESS_PREFIX+'camp:s';
const progress={schemaVersion:1,currentNodeId:'start',visitedNodes:[],visitedLeadIds:[],sessionFlags:[],noticedSeeds:[],adjudicationNotes:[],lootFound:[],convTranscript:[],askedOptionIds:[],partyHp:{hero:7},partyFocus:{hero:0},consumablesUsedByPc:{},hotspotResults:{}};
storage.setItem(progressKey,JSON.stringify(progress));
const backup = parseDeviceBackup(buildDeviceBackup(store,storage));
assert.equal(backup.store.campaigns[0].roster[0].externalRuleRequests?.length,1);
assert.deepEqual(backup.progress[progressKey],progress);
const restored=memoryStorage(); restored.setItem('unrelated','keep');
restoreDeviceBackup(backup,restored);
assert.deepEqual(JSON.parse(restored.getItem(SLOT_KEY)!),store); assert.deepEqual(JSON.parse(restored.getItem(progressKey)!),progress); assert.equal(restored.getItem('unrelated'),'keep');
assert.throws(()=>parseDeviceBackup(JSON.stringify({...backup,format:'wayfinder-device-backup-v1',progress:{bad:progress}})));
console.log('Standalone regression tests passed.');
