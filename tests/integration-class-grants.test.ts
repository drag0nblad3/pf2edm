// Native class grant projection only. The reviewed eight-node graph is a
// small subset of the complete archive progression, not all class features.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {BUILDER_CLASSES,createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {collectActionGrants,inheritedClassGrants,inheritedActionOptions} from '../src/lib/rules/imports/actionGrants';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {encounterCheckpointIdentity} from '../src/lib/rules/integration/encounterCheckpoint';
import {decodeFixtureCheckpoint} from './integration-checkpoint-authority';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import catalog from '../src/data/compendium/runtime-class-grants.json';
const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
assert.equal(catalog.revision,archive.manifest.revision);
const sources=new Map(archive.rules.map(({record})=>[record.id,record]));
const nodes=new Map(catalog.nodes.map(n=>[n.id,n]));
assert.equal(nodes.size,catalog.nodes.length);
const bindingById=new Map([
 ['class-features:NLHHHiAcdnZ5ohc2','activity:flurry-of-blows'],
 ['feats:jM72TjJ965jocBV8','reaction:shield-block'],
 ['actions:KAVf7AmRnbCAHrkT','reaction:reactive-strike']
]);
let archivedEdges=0;
for(const n of catalog.nodes){
 const meta=archive.docs.get(n.id);
 assert.ok(meta,n.id);
 assert.equal(meta.name,n.name);
 assert.equal(n.source.origin,'foundryvtt/pf2e@'+catalog.revision+':'+meta.file);
 assert.equal(n.source.edition,meta.publication.remaster?'remaster':'legacy');
 for(const edge of n.grants){
  const record=sources.get(n.id);
  assert.ok(record,n.id);
  const prefix=n.id+(n.kind==='class'?'/item:':'/rule:');
  assert.ok(edge.id.startsWith(prefix));
  const key=edge.id.slice(prefix.length);
  const raw=n.kind==='class'?record.system.items[key]:record.system.rules[Number(key)];
  assert.ok(raw,edge.id);
  assert.equal(raw.uuid,edge.reference,edge.id);
  assert.equal(edge.minLevel,n.kind==='class'?raw.level:1,edge.id);
  if(n.kind!=='class'){assert.equal(raw.key,'GrantItem');assert.notEqual(raw.ignored,true);}
  const target=resolveReference(raw.uuid,archive);
  assert.ok(['exact-source','name-review'].includes(target.status),edge.id);
  assert.equal(target.targetId,edge.targetId,edge.id);
  assert.ok(nodes.has(edge.targetId),edge.id);
  archivedEdges++;
 }
}
// Independent finite path enumeration (not the engine grant walker).
function expectedPaths(rootId:string,level:number){
 const result=new Map<string,string[][]>(),todo=[[rootId]];
 while(todo.length){
  const path=todo.pop()!,id=path.at(-1)!,node=nodes.get(id)!;
  const paths=result.get(id)??[];paths.push(path);result.set(id,paths);
  for(const edge of node.grants)if(level>=edge.minLevel){
   assert.ok(!path.includes(edge.targetId),'Cycle in audited catalog');
   todo.push([...path,edge.targetId]);
  }
 }
 return result;
}
const sorted=(paths:readonly (readonly string[])[])=>paths.map(x=>JSON.stringify(x)).sort();
const encounter:CombatEncounterData={id:'class-grant-evidence',title:'Class grant verification',subtitle:'Fixture',severity:'Low',xpReward:0,description:'Scoped native regression',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
function inspect(actor:Combatant,expected:Map<string,string[][]>){
 const result=inheritedClassGrants(actor);
 assert.deepEqual(result.issues,[]);
 assert.equal(result.ownerId,actor.id);
 assert.deepEqual(result.grants.map(g=>g.sourceId).sort(),[...expected.keys()].sort());
 for(const g of result.grants){
  assert.deepEqual(sorted(g.paths),sorted(expected.get(g.sourceId)!));
  assert.deepEqual(g.rootIds,[expected.get(g.sourceId)![0][0]]);
  assert.equal(g.source.id,g.sourceId);
 }
 const wanted=[...expected.keys()].filter(x=>bindingById.has(x));
 const grants=collectActionGrants(actor),inherited=grants.filter(g=>g.provenance==='class-progression');
 assert.deepEqual(inherited.map(g=>g.source.id).sort(),wanted.sort());
 assert.equal(new Set(grants.map(g=>g.actionId)).size,grants.length);
 assert.equal(new Set(grants.map(g=>g.occurrenceId)).size,grants.length);
 for(const g of inherited){
  assert.equal(g.ownerId,actor.id);assert.equal(g.actionId,bindingById.get(g.source.id));
  assert.equal(inheritedActionOptions(actor).filter(x=>x==='grant:'+g.actionId).length,1);
 }
 return inherited.map(g=>g.occurrenceId).sort();
}
// Independent completeness census for direct Shield Block acquisition.
// Resolve the actual raw archive edge, not the reviewed graph's own labels.
const directShieldRoots=archive.rules.filter(({record})=>record.type==='class'&&record.publication.remaster&&Object.values(record.system.items??{}).some((edge:any)=>edge.level===1&&resolveReference(edge.uuid,archive).targetId==='class-features:eZNCckLzbH3GyncH')).map(({record})=>record.id).sort();
const reviewedShieldRoots=catalog.nodes.filter(n=>n.kind==='class'&&n.grants.some(g=>g.targetId==='class-features:eZNCckLzbH3GyncH')).map(n=>n.id).sort();
assert.deepEqual(reviewedShieldRoots,directShieldRoots);
assert.equal(directShieldRoots.length,8);
let builds=0,positive=0,negative=0;
const reviewedClasses=catalog.nodes.filter(n=>n.kind==='class');
const missingNativeClassRoots=new Set<string>();
for(const cls of BUILDER_CLASSES)for(const level of [1,2,3,4,5]){
 const draft=createRecommendedDraft(cls.name,level);
 assert.equal(draft.className,cls.name);
 const sheet=buildCharacterSheetFromDraft({...draft,name:cls.name+' '+level});
 assert.equal(sheet.className,cls.name);assert.equal(sheet.level,level);
 const actor=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
 assert.ok(actor);
 const root=reviewedClasses.find(n=>n.name===cls.name);
 if(!root)missingNativeClassRoots.add(cls.name);
 const expected=root?expectedPaths(root.id,level):new Map<string,string[][]>();
 const ids=inspect(actor,expected);builds++;positive++;
 // Actual JSON checkpoint boundary with the current native schema.
 const identity=encounterCheckpointIdentity('agent-d',encounter.id,'none',[sheet],[]);
 const checkpoint={version:1,identity,snapshot:initialCombatantSnapshot([actor]),ownerId:actor.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 const restored=decodeFixtureCheckpoint(JSON.stringify(checkpoint),identity,[sheet],encounter,[]).snapshot.state[0];
 assert.deepEqual(inspect(restored,expected),ids);positive++;
 // Remove selected feats and legacy flags: the reviewed root alone grants
 // the scoped actions. Conversely removing class ownership removes those
 // grants. No claim that changing a real character's class is legal.
 const pure={...actor,feats:[],hasReactiveStrike:false,hasNimbleDodge:false,hasShieldBlock:false};
 assert.deepEqual(inspect(pure,expected),ids);positive++;
 for(const changed of [{...pure,side:'enemy' as const},{...pure,className:'Unreviewed fixture class'},{...pure,level:undefined}]){
  assert.equal(inheritedClassGrants(changed).grants.length,0);
  assert.equal(collectActionGrants(changed).length,0);negative++;
 }
 if(root){
  const other={...pure,id:actor.id+':other'};
  const otherIds=inspect(other,expected);
  assert.ok(otherIds.every(id=>!ids.includes(id)));positive++;
 }
}
console.log('Native class grant evidence: '+catalog.nodes.length+' reviewed nodes, '+archivedEdges+' archive edges, '+builds+' builder/encounter contexts, '+positive+' positive and '+negative+' negative checks; '+missingNativeClassRoots.size+' builder classes without a reviewed root in this graph. No whole-class certification.');
