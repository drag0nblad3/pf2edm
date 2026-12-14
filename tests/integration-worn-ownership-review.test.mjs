// Check worn-save ownership at the encounter checkpoint boundary.
// A real sheet is the independent authority; saved actor claims are not.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants,resolveRolledEffectSave,resolveEffectiveSave} from '../src/lib/combatEngine';
import {setWornItemRule,expectedWornSaveAcquisitions,expectedEncounterWornSkills} from '../src/lib/rules/imports/wornItemModifiers';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,encounterCheckpointIdentity} from '../src/lib/rules/integration/encounterCheckpoint';
import catalog from '../src/data/compendium/runtime-worn-save-rules.json';
const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
assert.equal(archive.manifest.revision,catalog.revision);
const records=new Map(archive.rules.map(({record})=>[record.id,record]));
const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
const encounter={id:'worn-ownership-review',title:'Worn ownership review',subtitle:'Fixture',description:'Regression only',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
const spawn=sheet=>initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc');
const keys=['fortitude','reflex','will'];
const positiveTags=p=>typeof p==='string'?[p.replace(/^item:trait:/,'')]:p.and?p.and.flatMap(positiveTags):positiveTags(p.or[0]);
const tags=p=>p.flatMap(positiveTags);
const contextual=['item:magical','forced-movement','inflicts:prone','inflicts:dazzled','inflicts:confused','inflicts:controlled','inflicts:frightened','inflicts:stupefied','origin:trait:unholy','origin:trait:fiend','initial-disease-exposure'];
const facts=options=>({magical:options.includes('item:magical'),forcedMovement:options.includes('forced-movement'),inflictsProne:options.includes('inflicts:prone'),inflictedConditions:['Dazzled','Confused','Controlled','Frightened','Stupefied'].filter(condition=>options.includes('inflicts:'+condition.toLowerCase()))});
// The separate rules-worn-save-ownership suite covers per-item rune mechanics.
// Check every source here and exercise tier authentication on a general save bonus.
const tierExample=catalog.records.find(item=>item.saveModifiers[0].selectors.includes('saving-throw') &&
 item.saveModifiers[0].predicate.length===0);
assert.ok(tierExample,'Need an unconditional save modifier for rune checkpoint coverage');
const exhaustive=process.argv.includes('--all-tiers');
let positive=0,negative=0,cases=0;
for(const item of catalog.records){
 const raw=records.get(item.id);
 assert.ok(raw);
 assert.equal(raw.name,item.name);assert.equal(raw.file,item.file);
 const tiers=exhaustive||item===tierExample?[0,1,2,3]:[0];
 for(const tier of tiers){
  cases++;
  const plain={...base,id:'owner:'+item.id+':'+tier,equipment:[item.name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:tier,saves:Object.fromEntries(keys.map(k=>[k,base.saves[k]+tier])),wornItemRules:[]};
  const sheet=setWornItemRule(plain,item.id,true);
  const actor=spawn(sheet);
  const expected=expectedWornSaveAcquisitions([sheet]);
  const proof=expected.get(actor.id);
  assert.ok(proof,item.id);assert.deepEqual(actor.wornSaveAcquisition,proof);assert.deepEqual(proof.sourceIds,[item.id]);
  const identity=encounterCheckpointIdentity('agent-d',encounter.id,'none',[sheet],[]);
  const checkpoint=a=>({version:1,identity,snapshot:initialCombatantSnapshot([a]),ownerId:a.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'});
  const decode=(a,authority,owner=sheet)=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(a)),identity,new Map(),authority,expectedEncounterWornSkills([owner])).snapshot.state[0];
  const original=item.saveModifiers[0],selector=original.selectors.includes('saving-throw')?'fortitude':original.selectors[0],defenseDC=selector.endsWith('-dc'),save=selector.replace(/-dc$/,''),options=tags(original.predicate),traits=options.filter(t=>!contextual.includes(t)),context=facts(options),id=item.id+'/rule:'+original.index;
  const roll=a=>defenseDC?resolveEffectiveSave(a,save,[],traits,undefined,undefined,{...context,defenseDC:true}):resolveRolledEffectSave(a,save,10,20,traits,[],['unholy','fiend'].filter(trait=>options.includes('origin:trait:'+trait)),{magical:context.magical,movement:context,affliction:options.includes('initial-disease-exposure')?{kind:'exposure'}:undefined});
  const active=a=>roll(a).trace.some(t=>t.modifier.source===id||t.modifier.source.startsWith(id+'/'));
  const baseline=plain.saves[save];
  assert.equal(active(actor),true,item.id+' equipped trace');positive++;
  const restored=decode(actor,expected);
  assert.deepEqual(restored,JSON.parse(JSON.stringify(actor)));
  assert.equal(roll(restored).total,roll(actor).total,item.id+' reload total');positive++;
  assert.throws(()=>decode(actor),/authoritative character sheet/);negative++;
  const legacy={...actor,wornSaveAcquisition:undefined};
  assert.equal(active(legacy),false);assert.equal(roll(legacy).total,baseline);negative++;
  assert.equal(active(decode(legacy,expected)),false);negative++;
  const unownedSheet={...sheet,equipment:[]},unowned=spawn(unownedSheet),unownedAuthority=expectedWornSaveAcquisitions([unownedSheet]);
  assert.equal(active(unowned),false);negative++;
  const copied={...unowned,wornSaveState:actor.wornSaveState};
  assert.equal(active(copied),false,item.id+' copied state');negative++;
  assert.throws(()=>decode(copied,unownedAuthority,unownedSheet),/Invalid or stale/);negative++;
  const forged={...copied,wornSaveAcquisition:proof};
  assert.throws(()=>decode(forged,unownedAuthority,unownedSheet),/differs from character sheet/);negative++;
  assert.throws(()=>decode({...actor,wornSaveAcquisition:{...proof,revision:'stale'}},expected),/Invalid or stale/);negative++;
  assert.throws(()=>decode({...actor,wornSaveAcquisition:{...proof,resilient:(tier+1)%4}},expected),/Invalid or stale/);negative++;
  assert.throws(()=>decode({...actor,wornSaveAcquisition:{...proof,sourceIds:[item.id,item.id]}},expected),/Invalid or stale/);negative++;
  const foreignSheet={...unownedSheet,id:'foreign:'+item.id+':'+tier},foreign=spawn(foreignSheet);
  const foreignAuthority=expectedWornSaveAcquisitions([foreignSheet]);
  const foreignCopy={...foreign,wornSaveState:actor.wornSaveState,wornSaveAcquisition:proof};
  assert.equal(active(foreignCopy),false);negative++;
  assert.throws(()=>decode(foreignCopy,foreignAuthority,foreignSheet),/Invalid or stale/);negative++;
  const rewritten={...foreignCopy,wornSaveAcquisition:{...proof,actorId:foreign.id,characterId:foreignSheet.id}};
  assert.throws(()=>decode(rewritten,foreignAuthority,foreignSheet),/differs from character sheet/);negative++;
  const removed=setWornItemRule(sheet,item.id,false);
  assert.throws(()=>decode(actor,expectedWornSaveAcquisitions([removed]),removed),/differs from character sheet/);negative++;
  const duplicateOwners=expectedWornSaveAcquisitions([sheet,sheet]);
  assert.equal(duplicateOwners.size,0);negative++;
  assert.throws(()=>decode(actor,duplicateOwners),/differs from character sheet/);negative++;
 }
}
console.log('Worn-save ownership: '+catalog.records.length+' sources, '+cases+' source/tier cases, '+positive+' positive and '+negative+' negative checks.');
