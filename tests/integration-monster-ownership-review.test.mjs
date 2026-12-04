// Run only on disposable merge of Agent A's reviewed #123 ownership fix.
// Independent test based on original source archive and real encounter placements.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';
import {initializeCombatants,resolveRolledEffectSave} from '../src/lib/combatEngine';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,encounterCheckpointIdentity} from '../src/lib/rules/integration/encounterCheckpoint';
import catalog from '../src/data/compendium/runtime-monster-save-rules.json';
const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
assert.equal(archive.manifest.revision,catalog.revision);
const records=new Map(archive.rules.map(({record})=>[record.id,record]));
const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
const encounter={id:'ownership-review',title:'Ownership review',subtitle:'Fixture',description:'Regression only',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf');
assert.ok(wolf);
const foreignStat=instantiateCreature({compendiumId:wolf.id,id:'foreign',spawnX:7,spawnY:7});
const identity=encounterCheckpointIdentity('agent-d',encounter.id,'none',[pc],[]);
const checkpoint=(actor)=>({version:1,identity,snapshot:initialCombatantSnapshot([actor]),ownerId:actor.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'});
const decode=(actor,roots)=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actor)),identity,roots).snapshot.state[0];
const tags=p=>p.map(x=>(typeof x==='string'?x:x.or[0]).replace(/^item:trait:/,''));
let cases=0,positive=0;
for(const record of catalog.records){
 const raw=records.get(record.id),id=record.id+'/rule:0';
 assert.ok(raw&&raw.parentId===record.parentId);
 assert.deepEqual(raw.system.rules,[record.rule]);
 const stat=instantiateCreature({compendiumId:record.parentId,id:'owner:'+record.id,spawnX:3,spawnY:3});
 const placement={...encounter,enemies:[stat,foreignStat]};
 const actors=initializeCombatants([pc],placement,[]).filter(a=>a.side==='enemy');
 const actual=actors.find(a=>a.sourceEnemyId===stat.id),foreign=actors.find(a=>a.sourceEnemyId===foreignStat.id);
 assert.ok(actual&&foreign);
 const roots=expectedMonsterSaveRoots(placement.enemies,[]);
 const stamp=roots.get(actual.id);
 assert.ok(stamp,id);
 assert.equal(stamp.parentId,record.parentId);
 assert.deepEqual(actual.monsterSaveRoot,stamp);
 assert.notEqual(roots.get(foreign.id)?.parentId,record.parentId,id+' unrelated creature');
 const matches=(actual.abilities??[]).filter(a=>a.publishedSaveSourceId===record.id);
 assert.equal(matches.length,1,id);
 const owned=matches[0],owner={...actual,conditions:[],abilities:[owned]};
 const traits=tags(record.rule.predicate),save=record.rule.selector==='saving-throw'?'fortitude':record.rule.selector;
 const active=a=>resolveRolledEffectSave(a,save,10,20,traits).trace.filter(t=>t.modifier.source===id).length;
 assert.equal(active(owner),1,id+' fresh correct owner');positive++;
 assert.equal(active(decode(owner,roots)),1,id+' actual checkpoint with expected placement');positive++;
 assert.throws(()=>decode(owner),/authoritative encounter placement/,id);
 const noRoot={...owner,monsterSaveRoot:undefined};
 assert.equal(active(noRoot),0,id+' legacy source inert');cases++;
 assert.equal(active(decode(noRoot,roots)),0,id+' legacy reload inert');cases++;
 const foreignCopy={...foreign,conditions:[],abilities:[owned]};
 assert.equal(active(foreignCopy),0,id+' foreign ability copy');cases++;
 // An unproven foreign actor remains readable but inert. If it has its own
 // stamp, foreign ability membership must be rejected at checkpoint load.
 if(foreignCopy.monsterSaveRoot)assert.throws(()=>decode(foreignCopy,roots),/Foreign or duplicate/);
 else assert.equal(active(decode(foreignCopy,roots)),0,id+' foreign reload inert');
 cases++;
 const forged={...foreignCopy,monsterSaveRoot:{...stamp,actorId:foreign.id,placementId:foreign.sourceEnemyId}};
 assert.throws(()=>decode(forged,roots),/differs from encounter placement/,id+' forged root must fail independent placement validation');cases++;
 assert.throws(()=>decode({...owner,monsterSaveRoot:{...stamp,revision:'stale'}},roots),/Invalid or stale/);cases++;
 assert.throws(()=>decode({...owner,abilities:[owned,owned]},roots),/Foreign or duplicate/);cases++;
 assert.equal(active({...owner,abilities:[]}),0,id+' removed source');cases++;
 // Changed encounter placement must invalidate the old saved acquisition.
 const changed=expectedMonsterSaveRoots([{...stat,compendiumId:wolf.id},foreignStat],[]);
 assert.throws(()=>decode(owner,changed),/differs from encounter placement/);cases++;
}
console.log('Independent #120 candidate census: '+catalog.records.length+' exact sources; '+positive+' positive native/reloaded checks; '+cases+' negative ownership/placement checks. No RAW certification or merge.');
