import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {bindReviewedDerivedRoots} from '../src/lib/rules/core/reviewedDerivedRoots';
import {projectOwnedDerived,projectedProficiencyBonus} from '../src/lib/rules/core/ownedDerivedAlterations';
import {projectOwnedActorPreparation,projectedOrdinaryVision,projectedDexterityContribution} from '../src/lib/rules/core/ownedActorPreparation';
import {projectOwnedMartialProficiency,observeProjectedWeaponAttackBonus} from '../src/lib/rules/core/ownedMartialProficiency';
import {adjustedSpeed} from '../src/lib/rules/effects/movement';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {applyReviewedFeatAcquisitions,collectStampedFeatSources,featSelectionKey} from '../src/lib/rules/integration/persistedFeatSources';
import {applyReviewedChoices,collectReviewedChoices} from '../src/lib/rules/integration/reviewedChoiceSelections';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';

const packet=JSON.parse(readFileSync(process.argv[2],'utf8')),policy=packet.derivedPolicy;
const rootDir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(rootDir);
const raw=new Map(readPack(rootDir,archive,'feats').map(r=>[r.id,r]));
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
assert.equal(policy.revision,archive.manifest.revision);
for(const k of ['runtimeBound','executable','verified'])assert.equal(policy.summary[k],0);
const isolated=policy.isolated.records.filter(r=>r.status==='isolated-derived-shadow-draft');
const floors=policy.rankFloors.records.filter(r=>r.status==='rank-floor-composition-shadow-draft');
const roots=new Set([...isolated,...floors].map(r=>r.id));
assert.equal(roots.size,policy.summary.uniqueShadowDraftRoots);
assert.ok(roots.size>=35);
// Real native builder supplies fresh *fixture* skill ranks before attaching
// any candidate. This is not a claim that the Fighter legally owns these
// ancestry/archetype feats; no legal acquisition is inferred from a name.
const drafts=[1,3,5].map(level=>createRecommendedDraft('Fighter',level));
const sheets=drafts.map(d=>buildCharacterSheetFromDraft({...d,selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[]}));
const nativeBase=sheet=>({...Object.fromEntries(Object.entries(sheet.skills).map(([k,v])=>['rank:'+k,v.profRank])),
 // Saves and Perception in current builder are constructed directly from
 // attribute + level + rank (no feat adjustments at this construction step).
 'rank:perception':sheet.perception-sheet.attributes.wis-sheet.level,
 'rank:fortitude':sheet.saves.fortitude-sheet.attributes.con-sheet.level,
 'rank:reflex':sheet.saves.reflex-sheet.attributes.dex-sheet.level,
 'rank:will':sheet.saves.will-sheet.attributes.wis-sheet.level});
let cases=0,realBases=0,negatives=0,roundTrips=0,traceRows=0;
function attach(d,baseSheet,selection){
 const rawDoc=raw.get(d.id);assert.ok(rawDoc);assert.equal(d.archiveFingerprint,archive.documentFingerprints.get(d.id));
 assert.deepEqual(d.inventory,rawDoc.system.rules.map((r,i)=>({id:d.id+'/rule:'+i,rawFingerprint:digest(r)})));
 const feat={id:'fixture:'+d.id,name:rawDoc.name,category:'Feature',level:rawDoc.system.level.value,slot:'fixture only',actions:'passive',summary:'Fixture acquisition only',sourceBook:rawDoc.publication.title,ruleStatus:'resolved'};
 const sheet={...baseSheet,id:'fixture:'+d.id+':'+baseSheet.id,feats:[feat]};
 const approval={documentId:d.id,revision:d.revision,fingerprint:d.fingerprint,ownerId:sheet.id,acquisitionId:'fixture-acquisition:'+d.id,selectionKey:featSelectionKey(feat)};
 const linked=applyReviewedFeatAcquisitions(sheet,[approval]);assert.ok(linked.ok);
 const choices=selection.map(s=>({...approval,occurrenceId:s.occurrenceId,rawFingerprint:d.inventory.find(i=>i.id===s.occurrenceId).rawFingerprint,value:s.value}));
 const chosen=applyReviewedChoices(linked.sheet,[approval],choices);assert.ok(chosen.ok);
 const restored=JSON.parse(JSON.stringify({...linked.sheet,feats:chosen.feats}));
 const stamps=collectStampedFeatSources(restored,[approval]);assert.deepEqual(stamps.issues,[]);assert.equal(stamps.sources.length,1);
 const decisions=collectReviewedChoices(restored,[approval],choices);assert.deepEqual(decisions.issues,[]);assert.equal(decisions.choices.length,selection.length);roundTrips++;
 const root={source:d.source,revision:d.revision,fingerprint:d.fingerprint,reviewId:'fixture-only:'+d.id,inventory:d.inventory,
 rows:d.rows.map(r=>({id:r.id,rawFingerprint:r.rawFingerprint,evidence:'Fixture-only archive policy exercise; not production review',
 ...(r.disposition==='disabled'?{disposition:'disabled'}:r.choiceDraft?{disposition:'choice',flag:r.choiceDraft.flag,alternatives:r.choiceDraft.alternatives}:{disposition:'disjoint',binding:r.binding})}))};
 const bound=bindReviewedDerivedRoots(restored.id,stamps.sources,decisions.choices,[root]);assert.deepEqual(bound.issues,[],d.name);
 assert.equal(bound.rows.length,d.rows.filter(r=>r.binding).length);
 const scope={context:{actorId:restored.id,targetIds:[],source:root.source,actionId:'fixture:derived',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
 // Independent negative paths: copied sheet, removed feat, no review,
 // stale stamp, incomplete inventory, and absent choice.
 assert.ok(collectStampedFeatSources({...restored,id:'foreign'},[approval]).issues.length);negatives++;
 assert.equal(collectStampedFeatSources({...restored,feats:[]},[approval]).sources.length,0);negatives++;
 assert.ok(collectStampedFeatSources(restored,[]).issues.length);negatives++;
 assert.ok(bindReviewedDerivedRoots(restored.id,[{...stamps.sources[0],fingerprint:'0'.repeat(64)}],decisions.choices,[root]).issues.length);negatives++;
 assert.ok(bindReviewedDerivedRoots(restored.id,stamps.sources,decisions.choices,[{...root,rows:root.rows.slice(1)}]).issues.length);negatives++;
 if(selection.length){assert.ok(bindReviewedDerivedRoots(restored.id,stamps.sources,[],[root]).issues.length);negatives++;
  assert.ok(collectReviewedChoices(restored,[approval],[]).issues.length);negatives++;}
 return {root,bound,scope,ownerId:restored.id};
}
function project(ctx,values,expected){
 const snapshot={ownerId:ctx.ownerId,phase:'applyAEs',provenance:'fresh-native',values};
 const result=projectOwnedDerived(snapshot,ctx.scope,ctx.bound.rows);
 assert.deepEqual(result.issues,[],ctx.root.source.name+' '+JSON.stringify(values));assert.deepEqual(result.values,expected);
 assert.equal(result.trace.length,ctx.bound.rows.length);
 assert.equal(new Set(result.trace.map(r=>r.occurrenceId)).size,result.trace.length);
 assert.deepEqual(snapshot.values,values);traceRows+=result.trace.length;cases++;
 for(const provenance of ['unknown','baked']){const rejected=projectOwnedDerived({...snapshot,provenance},ctx.scope,ctx.bound.rows);assert.ok(rejected.issues.length);assert.deepEqual(rejected.values,values);assert.deepEqual(rejected.trace,[]);negatives++;}
 const duplicate=projectOwnedDerived(snapshot,ctx.scope,[...ctx.bound.rows,ctx.bound.rows[0]]);assert.ok(duplicate.issues.length);assert.deepEqual(duplicate.trace,[]);negatives++;
 const unresolved=projectOwnedDerived(snapshot,ctx.scope,ctx.bound.rows.map(r=>({...r,ownership:'unresolved'})));assert.ok(unresolved.issues.length);assert.deepEqual(unresolved.trace,[]);negatives++;
 const reordered=projectOwnedDerived(snapshot,ctx.scope,[...ctx.bound.rows].reverse());assert.deepEqual(reordered,result);
}
for(const d of isolated){
 const ctx=attach(d,sheets[0],[]);
 for(const x of d.fixtureCases)project(ctx,{[d.slot]:x.base},{[d.slot]:x.expected});
 if(d.slot.startsWith('rank:')){
  for(const sheet of sheets){const base=nativeBase(sheet),ctx=attach(d,sheet,[]);
   const operand=ctx.bound.rows[0].binding.value*2,mode=ctx.bound.rows[0].binding.mode,b=base[d.slot];
   const result=mode==='upgrade'?Math.max(b,operand):mode==='downgrade'?Math.min(b,operand):mode==='override'?operand:NaN;
   assert.ok(Number.isSafeInteger(result));project(ctx,base,{...base,[d.slot]:result});realBases++;}
 }
}
for(const d of floors)for(const scenario of d.scenarios){
 const ctx=attach(d,sheets[0],scenario.selection);
 for(const rank of [0,2,4,6,8]){
  const values=Object.fromEntries(scenario.slots.map(s=>[s.slot,rank]));
  const expected=Object.fromEntries(scenario.slots.map(s=>[s.slot,s.fixtureCases.find(c=>c.base===rank).expected]));
  project(ctx,values,expected);
 }
 for(const sheet of sheets){const base=nativeBase(sheet),ctx=attach(d,sheet,scenario.selection);
  const expected={...base};for(const s of scenario.slots)expected[s.slot]=Math.max(base[s.slot],s.floor);
  project(ctx,base,expected);realBases++;}
}

// Exact bounded category and phase contracts; no named-content activation.
{
 const source={id:'fixture:rank-categories',name:'Fixture',kind:'feat',origin:'fixture'};
 const revision='fixture',ownerId='fixture:actor';
 const scope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:rank',traits:{},options:[],facts:{'self:level':3}},selectors:[],knownOptions:[],completeTraits:[]};
 const base={ownerId,phase:'applyAEs',provenance:'fresh-native',values:{'rank:attack:simple':2,'rank:attack:martial':0,'rank:attack:advanced':0,'rank:defense:medium':0,'rank:defense:light':4,'hp:recovery-multiplier':1}};
 const row=(slot,sourcePath,mode,value,order,phase='applyAEs')=>({occurrence:{source,revision,path:'system.rules.'+order},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:'+order,kind:'intrinsic',activation:'active'}},ownership:'disjoint',binding:{sourcePath,slot,phase,mode,value,priority:40,order}});
 const martial=row('rank:attack:martial','system.proficiencies.attacks.martial.rank','upgrade',1,0);
 const advanced=row('rank:attack:advanced','system.proficiencies.attacks.advanced.rank','upgrade',2,1);
 const heal=row('hp:recovery-multiplier','system.attributes.hp.recoveryMultiplier','add',1,2);
 const p=projectOwnedDerived(base,scope,[advanced,heal,martial]);
 assert.deepEqual(p.issues,[]);assert.deepEqual(p.values,{...base.values,'rank:attack:martial':2,'rank:attack:advanced':4,'hp:recovery-multiplier':2});
 assert.equal(projectedProficiencyBonus(p,'rank:attack:martial',3),5);assert.equal(projectedProficiencyBonus(p,'rank:defense:medium',3),0);
 assert.equal(projectedProficiencyBonus(p,'rank:defense:light',3),7);assert.equal(projectedProficiencyBonus(p,'rank:attack:simple',21),undefined);
 assert.deepEqual(projectOwnedDerived(base,scope,[]).values,base.values);
 const medium=row('rank:defense:medium','system.proficiencies.defenses.medium.rank','upgrade',2,0,'beforeDerived');
 assert.ok(projectOwnedDerived(base,scope,[medium]).issues.length);
 const prepared={...base,phase:'beforeDerived'};
 assert.equal(projectOwnedDerived(prepared,scope,[medium]).values['rank:defense:medium'],4);
 assert.ok(projectOwnedDerived(prepared,scope,[{...heal,binding:{...heal.binding,phase:'beforeDerived'}}]).issues.length);
 const bad=[{...martial,binding:{...martial.binding,sourcePath:'system.proficiencies.attacks.weapon-base-club.rank'}},{...martial,binding:{...martial.binding,value:5}},{...martial,binding:{...martial.binding,mode:'add'}},{...martial,binding:{...martial.binding,predicate:{not:{option:'unbound'}}}}];
 for(const b of bad){const result=projectOwnedDerived(base,scope,[advanced,b]);assert.ok(result.issues.length);assert.deepEqual(result.values,base.values);assert.deepEqual(result.trace,[]);}
 const inactive={...martial,stamp:{...martial.stamp,acquisition:{...martial.stamp.acquisition,activation:'inactive'}}};
 assert.deepEqual(projectOwnedDerived(base,scope,[inactive]).values,base.values);
}


 // Source-owned BaseSpeed and CreatureSize fixtures. Expected values are
 // authored independently of projector output; actual native consumers
 // check the prepared size and land Speed without activating content.
 {
  const source={id:'fixture:physical',name:'Fixture',kind:'feat',origin:'fixture'};
  const revision='fixture',ownerId='physical:owner';
  const scope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:physical',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
  const base={ownerId,phase:'beforeDerived',provenance:'fresh-native',speeds:{land:25,fly:null,swim:null,climb:null,burrow:null},size:'Medium',reachFt:5,manipulateReachFt:5,polymorphed:false};
  const row=(order,payload)=>({occurrence:{source,revision,path:'system.rules.'+order},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:'+order,kind:'intrinsic',activation:'active'}},ownership:'disjoint',priority:20,order,...payload});
  const speed=(order,selector,value,force=false)=>row(order,{kind:'base-speed',selector,value,force});
  const size=(order,value,extra={})=>row(order,{kind:'creature-size',value,polymorph:false,resizeEquipment:false,...extra});
  const project=(rows,b=base,s=scope)=>projectOwnedActorPreparation(b,s,rows);
  const normal=[speed(0,'land',30),speed(1,'land',40),speed(2,'swim',25),speed(3,'fly',0)];
  const p=project(normal);assert.deepEqual(p.issues,[]);
  assert.deepEqual(p.values.speeds,{land:40,swim:25,fly:null,climb:null,burrow:null});
  assert.deepEqual(project([...normal].reverse()),p);
  assert.equal(adjustedSpeed(p.values.speeds.land,-10),30);
  const forced=project([...normal,speed(4,'land',0,true),speed(5,'land',15,true)]);
  assert.equal(forced.values.speeds.land,15);
  assert.equal(project([...normal,speed(4,'land',0,true)]).values.speeds.land,0);
  assert.equal(adjustedSpeed(0,10),0);
  assert.equal(project([speed(0,'fly',20)]).values.speeds.fly,20);
  const grown=project([size(0,1),size(1,'Huge')]);assert.deepEqual(grown.issues,[]);
  assert.equal(grown.values.size,'Huge');assert.equal(grown.values.reachFt,10);assert.equal(footprintWidth({x:0,y:0,size:grown.values.size}),3);
  const reach=project([size(0,'Large',{reach:{mode:'override',value:15}}),size(1,'Tiny')]);
  assert.equal(reach.values.size,'Tiny');assert.equal(reach.values.reachFt,0);assert.equal(reach.values.manipulateReachFt,15);
  assert.equal(project([size(0,1,{maximumSize:'Medium',reach:{mode:'add',value:5}})]).values.reachFt,5);
  assert.equal(project([size(0,'Huge',{polymorph:true})],{...base,polymorphed:true}).values.size,'Medium');
  assert.deepEqual(project([]).values,base);
  const inactive={...normal[0],stamp:{...normal[0].stamp,acquisition:{...normal[0].stamp.acquisition,activation:'inactive'}}};
  assert.deepEqual(project([inactive]).values,base);
  for(const invalid of [speed(8,'teleport',50),speed(8,'swim',-5),size(8,'Huge',{resizeEquipment:true}),size(8,2),{...normal[0],predicate:{not:{option:'unknown'}}}]){
   const result=project([normal[1],invalid]);assert.ok(result.issues.length);assert.deepEqual(result.values,base);assert.deepEqual(result.trace,[]);
  }
  assert.ok(project([normal[0],normal[0]]).issues.length);
  assert.ok(project(normal,{...base,provenance:'baked'}).issues.length);
  assert.ok(project([speed(0,'fly',{fact:'speed:land'})],base,{...scope,context:{...scope.context,facts:{'speed:land':25}}}).issues.length);
  const {swim,...incomplete}=base.speeds;assert.ok(project(normal,{...base,speeds:incomplete}).issues.length);
  const sensory={...base,senses:[{type:'scent',acuity:'imprecise',rangeFt:30}],hasStandardVision:true,dexCap:3};
  const sense=(order,selector,acuity,range,force=false)=>row(order,{kind:'sense',selector,acuity,range,force});
  const cap=(order,value)=>row(order,{kind:'dex-cap',value});
  const vision=sense(0,'darkvision',undefined,15),longer=sense(1,'scent','vague',60),acute=sense(2,'scent','precise',10);
  const prepared=project([vision,longer,acute,cap(3,1),cap(4,2)],sensory);
  assert.deepEqual(prepared.issues,[]);assert.equal(projectedOrdinaryVision(prepared),'darkvision');
  assert.deepEqual(prepared.values.senses,[{type:'scent',acuity:'precise',rangeFt:10},{type:'darkvision',acuity:'precise',rangeFt:null}]);
  assert.equal(projectedDexterityContribution(prepared,4),1);assert.equal(projectedDexterityContribution(prepared,-2),-2);
  assert.equal(project([longer],sensory).values.senses[0].acuity,'vague');
  const forcedSense=project([sense(0,'scent','vague',5,true)],sensory);assert.equal(forcedSense.values.senses[0].rangeFt,5);
  assert.equal(project([sense(0,'scent','precise',0,true)],sensory).values.senses[0].rangeFt,30);
  assert.equal(projectedOrdinaryVision(project([sense(0,'low-light-vision')],sensory)),'low-light');
  assert.equal(projectedOrdinaryVision(project([],{...sensory,hasStandardVision:false})),undefined);
  assert.equal(projectedDexterityContribution(project([cap(0,-1)],sensory),3),-1);
  assert.equal(projectedDexterityContribution(project([],{...sensory,dexCap:null}),4),4);
  assert.deepEqual(project([],sensory).values,sensory);
  for(const invalid of [sense(7,'unknown','precise',10),sense(7,'scent',undefined,20),sense(7,'scent','precise',-5),cap(7,1.5)]){
   const result=project([vision,invalid],sensory);assert.ok(result.issues.length);assert.deepEqual(result.values,sensory);assert.deepEqual(result.trace,[]);
  }
  assert.ok(project([vision]).issues.length);assert.ok(project([cap(0,1)]).issues.length);
 }


 // Linked and predicate-defined martial proficiency. Fixture scopes are not
 // published acquisition proofs; explicitly test native per-item bonus parity.
 {
  const source={id:'fixture:martial',name:'Fixture',kind:'feat',origin:'fixture'},revision='fixture',ownerId='martial:owner';
  const actorScope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:martial',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
  const base={ownerId,itemId:'fixture:weapon',provenance:'fresh-native',level:3,kind:'attack',category:'advanced',categoryRanks:{simple:4,martial:4,advanced:0,unarmed:2},nativeSpecificRank:0};
  const itemScope=(b=base,opts=['item:trait:agile'])=>({...actorScope,itemInstanceId:b.itemId,knownOptions:['item:trait:agile'],context:{...actorScope.context,options:opts}});
  const row=(order,more={})=>({occurrence:{source,revision,path:'system.rules.'+order},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:'+order,kind:'intrinsic',activation:'active'}},ownership:'disjoint',kind:'attack',slug:'fixture-rank-'+order,priority:9,order,definition:{option:'item:trait:agile'},...more});
  const project=(rs,b=base,s=itemScope(b))=>projectOwnedMartialProficiency(b,actorScope,s,rs);
  const linked=row(0,{sameAs:'martial',maxRank:2}),fixed=row(1,{value:3});
  const p=project([linked,fixed]);assert.deepEqual(p.issues,[]);assert.equal(p.nativeRank,0);assert.equal(p.rank,6);assert.equal(p.bonus,9);
  assert.equal(project([linked]).rank,2);assert.equal(project([row(3,{sameAs:'advanced'})]).rank,0);
  assert.equal(project([row(4)]).rank,2);assert.equal(project([linked,fixed],base,itemScope(base,[])).rank,0);
  assert.equal(project([fixed],{...base,itemId:'fixture:sibling'},itemScope({...base,itemId:'fixture:sibling'},[])).rank,0);
  assert.equal(observeProjectedWeaponAttackBonus(p,{id:base.itemId,weaponCategory:'advanced',attackBonus:4},4),13);
  assert.equal(observeProjectedWeaponAttackBonus(p,{id:base.itemId,weaponCategory:'advanced',attackBonus:6},4),undefined);
  assert.equal(project([linked,fixed],{...base,nativeSpecificRank:8}).rank,8);
  const same=row(2,{slug:fixed.slug,value:1});
  assert.equal(project([fixed,same]).rank,2);assert.deepEqual(project([same,fixed]),project([fixed,same]));
  const inactive={...fixed,stamp:{...fixed.stamp,acquisition:{...fixed.stamp.acquisition,activation:'inactive'}}};
  assert.equal(project([inactive]).rank,0);assert.equal(project([]).rank,0);
  const armor={...base,kind:'defense',category:'heavy',categoryRanks:{unarmored:2,light:4,medium:0,heavy:0}};
  assert.equal(project([row(0,{kind:'defense',sameAs:'light'})],armor,itemScope(armor)).rank,4);
  for(const bad of [row(3,{sameAs:'heavy'}),row(3,{value:5}),row(3,{slug:'advanced'}),row(3,{definition:{not:{option:'unknown'}}}),row(3,{predicate:{not:{option:'unknown'}}})]){
   const result=project([fixed,bad]);assert.ok(result.issues.length);assert.equal(result.rank,undefined);assert.deepEqual(result.trace,[]);
  }
  assert.ok(project([fixed],base,{...itemScope(),itemInstanceId:'other'}).issues.length);
  assert.ok(project([fixed],{...base,provenance:'baked'}).issues.length);
  assert.ok(project([fixed,{...same,priority:fixed.priority,order:fixed.order}]).issues.length);
  assert.ok(project([fixed,{...same,ownership:'native-owned'}]).issues.length);
 }

assert.ok(cases>0&&realBases>0&&roundTrips>0);
console.log(JSON.stringify({uniqueRuntimeShadowRoots:roots.size,isolatedDrafts:isolated.length,rankFloorDrafts:floors.length,projectorCases:cases,nativeBuilderFixtureBases:realBases,acquisitionChoiceRoundTrips:roundTrips,negativeChecks:negatives,traceRows,readinessPromotion:false}));
