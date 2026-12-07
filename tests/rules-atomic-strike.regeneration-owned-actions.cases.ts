import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem,CombatEncounterData} from '../src/types/pf2e';
import {reconstructEncounterStart,validEncounterStartEvidence,replayEncounterRegeneration} from '../src/lib/rules/integration/encounterStartReplay';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {expectedAncestryAuthority} from '../src/lib/rules/integration/ancestryAuthority';
import {expectedWornSaveAcquisitions,expectedEncounterWornSkills} from '../src/lib/rules/imports/wornItemModifiers';
import {expectedDiehardAcquisitions} from '../src/lib/rules/integration/dyingState';
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {directSaveSpellRequest,executeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {routeNativeAuthoredDamageItem} from '../src/lib/rules/integration/nativeAuthoredDamageItem';
import {routeNativeBomb} from '../src/lib/rules/integration/nativeBomb';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {directCaster,saveEnemy} from './rules-atomic-strike.spell-transactions.cases';

// Mixed history uses the published spell binder, an acquired class feat,
// inventory-backed damage and the ordinary turn resolver. The regeneration
// grant is synthetic so its mental/fire selectors exercise both pathways.
const encounterId='regen-owned-mixed';
const spell=resolveSpellEntry('Agonizing Despair',3,'occult',5);
const item:ConsumableItem={id:'authored-fire',name:'Authored fire payload',category:'other',quantity:1,usedThisSession:0,damageFormula:'1d4+2',damageType:'fire',autoHit:true};
const bomb:ConsumableItem={id:'held-fire',name:"Alchemist's Fire (Lesser)",category:'bomb',quantity:1,usedThisSession:0,damageFormula:'1d8',damageType:'fire',splashDamage:1,persistentDamage:{formula:'1',type:'fire'},itemLevel:1,traits:['alchemical','bomb','splash']};
const caster:Combatant={...hero,className:'Psychic',level:5,feats:[classifyImportedFeat('Psi Burst','Class',2)],psychicPsyche:{activeTurns:2,recoveryTurns:0,castThisTurn:false,window:false},spellcasters:[{...directCaster,name:'Psychic',tradition:'occult',slotsMax:{3:1},slotsUsed:{},spells:[spell]}],consumables:[item,bomb]};
const target:Combatant={...saveEnemy,currentHp:200,maxHp:200};
const initial=initialCombatantSnapshot([caster,target]);
const grant={recipientId:target.id,sourceId:'fixture:owned-mixed',amount:5,deactivationTypes:['fire','mental'],activation:'active' as const};
const authority=(turn:number)=>({encounterId,grants:[grant],recipientTurnIndices:new Map([[target.id,turn]])});
const encounter={...geometry.encounter,id:encounterId};
const ground={...geometry,encounter,strike:{...geometry.strike,encounter}};
const geom=(owner:string,round:number,turn:number)=>({...ground.strike,turnOwnerId:owner,round,regeneration:authority(turn)});
const restore=(snapshot:typeof initial,owner:string,round:number)=>replayRegenerationCheckpoint(encounterId,initial.state,[grant],{},JSON.parse(JSON.stringify(snapshot)),owner,round,ground);
const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:3,actionCost:2 as const};
const cast=executeDirectSaveSpell(initial,directSaveSpellRequest('regen-owned-spell',selection,target.id),0,geom(caster.id,1,0),{next:()=>.1});
assert.equal(cast.status,'completed',JSON.stringify(cast));
assert.equal(cast.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
assert.ok(cast.snapshot.state[1].currentHp<200);
assert.equal(restore(cast.snapshot,caster.id,1).committed.get(target.id)?.suppressions[0].throughTurnEnd,1);
const ability=routePlayerSaveAbility(cast.snapshot,'regen-owned-psi',caster.id,{kind:'psi',mode:'mental',targetId:target.id},geom(caster.id,1,0),{next:()=>.1});
assert.ok(ability.kind==='native'&&ability.result.status==='completed',JSON.stringify(ability));
let snapshot=ability.result.snapshot;
assert.equal(snapshot.state[0].actionsRemaining,0);
assert.ok(snapshot.state[0].abilityResources?.entries.some(e=>e.key==='feats:ryBj7phZqASQSEjV'));
assert.equal(restore(snapshot,caster.id,1).committed.get(target.id)?.suppressions[0].throughTurnEnd,1);
function boundary(owner:string,round:number,turn:number){
 const done=executeEndTurn(snapshot,endTurnRequest('regen-owned-turn:'+owner+':'+round,owner),{turnOwnerId:owner,round,encounterId,regeneration:authority(turn)},snapshot.revision,{next:()=>.99});
 assert.equal(done.status,'completed',JSON.stringify(done));snapshot=done.snapshot;
}
const hp=snapshot.state[1].currentHp;
boundary(caster.id,1,0);
assert.equal(snapshot.state[1].currentHp,hp);
assert.equal(restore(snapshot,target.id,1).recipientTurnIndices.get(target.id),1);
boundary(target.id,1,1);
assert.deepEqual(restore(snapshot,caster.id,2).committed.get(target.id)?.suppressions,[]);
const used=routeNativeAuthoredDamageItem(snapshot,'regen-owned-item',caster.id,target.id,item.id,geom(caster.id,2,1),{next:()=>.5});
assert.ok(used.kind==='native'&&used.result.status==='completed',JSON.stringify(used));
snapshot=used.result.snapshot;
assert.equal(snapshot.state[0].consumables?.find(i=>i.id===item.id)?.usedThisSession,1);
assert.equal(restore(snapshot,caster.id,2).committed.get(target.id)?.suppressions[0].throughTurnEnd,2);
const thrown=routeNativeBomb(snapshot,'regen-owned-bomb',caster.id,target.id,{kind:'held',itemId:bomb.id},geom(caster.id,2,1),{next:()=>.95});
assert.ok(thrown.kind==='native'&&thrown.result.status==='completed',JSON.stringify(thrown));
snapshot=thrown.result.snapshot;
assert.equal(snapshot.state[0].consumables?.find(i=>i.id===bomb.id)?.usedThisSession,1);
const restored=restore(snapshot,caster.id,2);
assert.equal(restored.committed.get(target.id)?.suppressions[0].throughTurnEnd,2);
assert.equal(snapshot.receipts.length,6);
assert.ok(snapshot.receipts.every(r=>Array.isArray(r.randomDraws)));
const forged={...snapshot,state:snapshot.state.map(a=>a.id===caster.id?{...a,consumables:a.consumables?.map(i=>({...i,usedThisSession:0}))}:a)};
assert.throws(()=>restore(forged,caster.id,2),/committed state differs/);
console.log('Regeneration mixed owned spell, feat, item, bomb, turn and checkpoint replay passed.');

// Reconstruct a genuine builder and published encounter without saved actors.
// Exploration Investigate also consumes deterministic secret dice/fact IDs.
{
 const sheet={...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',3)),explorationActivity:'Investigate' as const};
 const troll=searchCreatures({query:'Trollhound'}).find(c=>c.name==='Trollhound');
 assert.ok(troll);
 const placement=instantiateCreature({compendiumId:troll.id,id:'start-trollhound',spawnX:7,spawnY:7});
 const encounter={id:'regen-encounter-start',title:'Start replay',subtitle:'Regression',description:'Regression only',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[placement]} as CombatEncounterData;
 const evidence={algorithm:'mulberry32-v1' as const,seed:42};
 const a=reconstructEncounterStart([sheet],encounter,[],'none',evidence);
 const b=reconstructEncounterStart([sheet],encounter,[],'none',JSON.parse(JSON.stringify(evidence)));
 assert.deepEqual(a.init,b.init);
 assert.deepEqual(a.snapshot,b.snapshot);
 assert.deepEqual(a.authority,b.authority);
 assert.equal(a.binding.grants.length,1);
 assert.equal(a.binding.blocked.length,0);
 assert.equal(a.authority.recipientTurnIndices.get(a.binding.grants[0].recipientId),a.ownerId===a.binding.grants[0].recipientId?1:0);
 const other=reconstructEncounterStart([sheet],encounter,[],'none',{...evidence,seed:123});
 assert.notDeepEqual(a.init.initiativeObservations,other.init.initiativeObservations);
 assert.equal(validEncounterStartEvidence({...evidence,seed:-1}),false);
 assert.equal(validEncounterStartEvidence({...evidence,actorState:[]}),false);
 const lightSources=[...(encounter.lightSources??[]),...a.init.extraLightSources],darknessZones=encounter.darknessZones??[];
 const geom={turnOwnerId:a.ownerId,round:1,encounterId:encounter.id,regeneration:a.authority,sizeGeometry:{encounter,tileMap:buildTileMap(encounter.terrainTiles)},auraGeometry:{encounter,lightSources,darknessZones}};
 const ended=executeEndTurn(a.snapshot,endTurnRequest('seeded-first-end',a.ownerId),geom,0,{next:()=>.99});
 assert.equal(ended.status,'completed',JSON.stringify(ended));
 const change=ended.snapshot.receipts[0].changes.find(c=>c.type==='lifecycle.turn-boundary')!;
 const owner=ended.snapshot.state[Number(change.data.nextIndex)].id,round=Number(change.data.nextRound);
 const saved:EncounterCheckpoint={version:1,identity:'seeded-fixture',snapshot:ended.snapshot,startEvidence:evidence,ownerId:owner,round,sequence:1,presentedReceipts:1,lightSources,darknessZones,logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 const replay=(s:EncounterCheckpoint)=>replayEncounterRegeneration([sheet],encounter,[],'none',s);
 const authority=replay(saved);
 const decode=(s:EncounterCheckpoint)=>decodeEncounterCheckpoint(JSON.stringify(s),s.identity,expectedMonsterSaveRoots(encounter.enemies,[]),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet]),undefined,undefined,undefined,encounter,expectedAncestryAuthority([sheet]),expectedDiehardAcquisitions([sheet]),undefined,authority);
 assert.deepEqual(decode(saved).startEvidence,evidence);
 assert.deepEqual(replay(decode(saved)).recipientTurnIndices,authority.recipientTurnIndices);
 assert.throws(()=>replay({...saved,startEvidence:undefined}),/Missing encounter start evidence/);
 assert.throws(()=>replay({...saved,startEvidence:{...evidence,seed:123}}));
 assert.throws(()=>decode({...saved,startEvidence:{...evidence,seed:-1}}),/Malformed encounter start evidence/);
 console.log('Deterministic builder, published encounter, exploration startup and checkpoint authority replay passed.');
}
