// Source-backed low-level class statistic audit; deliberately diagnostic
// when builder/native values differ. Never silently repair production stats.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {BUILDER_CLASSES,createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {allClassSourceNames} from '../src/lib/characterSourceFacts';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';

const archivePath=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const archive=loadArchive(archivePath); // validates all source bytes/counts
type ArchivePack={pack:string;source:{files:{file:string}[]}};
type SourceRecord={id:string;name:string;publication:{remaster:boolean};system:{hp:number;perception:number;savingThrows:Record<'fortitude'|'reflex'|'will',number>;description:{value:string};items?:Record<string,{uuid:string;level:number}>}};
const readPack=(name:string):SourceRecord[]=>{
 const pack=(archive.manifest.packs as ArchivePack[]).find(p=>p.pack===name);
 assert.ok(pack,name);
 return pack.source.files.flatMap(f=>readFileSync(archivePath+f.file,'utf8').trim().split('\n').map(line=>JSON.parse(line) as SourceRecord));
};
const classes=readPack('classes'),features=readPack('class-features'),ancestries=readPack('ancestries');
const human=ancestries.find(r=>r.id==='ancestries:IiG7DgeLWYrSNXuX');
assert.ok(human&&human.name==='Human');
assert.equal(human.system.hp,8);
const featById=new Map(features.map(f=>[f.id,f]));
const stats=['fortitude','reflex','will','perception'] as const;
type Stat=typeof stats[number];
// Individually reviewed source IDs and exact prose clauses. Generic display
// names never establish an acquisition. The class's literal progression
// reference must resolve to the exact reviewed source at its stated level.
const upgrades:Record<string,{stat:Stat;clause:RegExp}>={
 'class-features:70jqXP2eS4tRZ0Ok':{stat:'fortitude',clause:/proficiency rank for Fortitude saves increases to expert/i},
 'class-features:F57Na5VxfBp56kke':{stat:'fortitude',clause:/proficiency rank for Fortitude saves increases to expert/i},
 'class-features:Ftz5jVa9X6aXybkC':{stat:'reflex',clause:/proficiency rank for Reflex saves increases to expert/i},
 'class-features:GJKJafDGuX4BeAeN':{stat:'will',clause:/proficiency rank for Will saves increases to expert/i},
 'class-features:JCqACxgrm5ixX0Jy':{stat:'perception',clause:/proficiency rank for Perception increases to expert/i},
 'class-features:NhcF2CbXA8R1UCg4':{stat:'will',clause:/proficiency rank for Will saves increases to expert/i},
 'class-features:QiMlJ33kNEoyh1M0':{stat:'perception',clause:/Your proficiency rank in Perception and your eidolon's proficiency rank in Perception increase to expert/i},
 'class-features:TUOeATt52P43r5W0':{stat:'reflex',clause:/proficiency rank for Reflex saves increases to expert/i},
 'class-features:Wpdeh6EkcAKA60oH':{stat:'will',clause:/proficiency rank for Will saves increases to expert/i},
};
for(const [id,review] of Object.entries(upgrades)){
 const f=featById.get(id);
 assert.ok(f&&review.clause.test(f.system.description.value),id);
}
const encounter:CombatEncounterData={id:'class-stat-review',title:'Class statistic review',subtitle:'Fixture',description:'Independent source audit',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const details:{classId:string;className:string;level:number;stat:string;expected:number;actual:number;sourceIds:string[];basis:string}[]=[];
const lowerBounds:{classId:string;className:string;level:number;stat:string;minimum:number;actual:number;sourceIds:string[]}[]=[];
const probes:{id:string;kind:string;sourceIds:string[];expected:unknown;actual:unknown;status:'match'|'review'|'skipped';reason?:string}[]=[];
let hpChecks=0,rankChecks=0,projectionChecks=0,skips=0,builds=0;
const reviewedUpgradeEdges=new Set<string>();
const testedRoots=new Set<string>();
assert.deepEqual(BUILDER_CLASSES.map(c=>c.name).sort(),[...allClassSourceNames()].sort(),'Every current published class has a controlled probe');
for(const cls of BUILDER_CLASSES){
 const matches=classes.filter(r=>r.name===cls.name&&r.publication.remaster===true);
 assert.equal(matches.length,1,cls.name+' exact reviewed remaster source');
 const source=matches[0];testedRoots.add(source.id);
 const granted:{id:string;level:number;stat:Stat}[]=[];
 for(const [key,item] of Object.entries(source.system.items??{}) as [string,{uuid:string;level:number}][]){
  if(!Number.isInteger(item.level)||item.level>5)continue;
  const reference=resolveReference(item.uuid,archive);
  if(reference.targetId&&Object.hasOwn(upgrades,reference.targetId)){
   const id=reference.targetId;granted.push({id,level:item.level,stat:upgrades[id].stat});
   reviewedUpgradeEdges.add(source.id+'/progression:'+key);
  }
 }
 for(const level of [1,2,3,4,5]){
  const draft=createRecommendedDraft(cls.name,level);
  assert.equal(draft.ancestryName,'Human');
  // Exclude optional feats and their statistic adjustments. This is a
  // controlled builder probe, not a claim of a complete legal character.
  const sheet=buildCharacterSheetFromDraft({...draft,name:cls.name+' baseline '+level,selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
  assert.equal(sheet.className,cls.name);assert.equal(sheet.level,level);
  const actor=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
  assert.ok(actor);
  assert.equal(actor.maxHp,sheet.maxHp);projectionChecks++;
  assert.equal(actor.perception,sheet.perception);projectionChecks++;
  assert.deepEqual(actor.saves,sheet.saves);projectionChecks+=3;
  builds++;
  const probeId=(kind:string)=>JSON.stringify([source.id,level,kind]);
  for(const [stat,expected,actual] of [
   ['maxHp',sheet.maxHp,actor.maxHp],['perception',sheet.perception,actor.perception],
   ...(['fortitude','reflex','will'] as const).map(k=>[k,sheet.saves[k],actor.saves[k]])
  ] as const) probes.push({id:probeId('projection:'+stat),kind:'projection',sourceIds:[source.id],expected,actual,status:'match'});
  const expectedHp=human.system.hp+(source.system.hp+sheet.attributes.con)*level;
  hpChecks++;
  probes.push({id:probeId('hp'),kind:'hp',sourceIds:[source.id,human.id],expected:expectedHp,actual:sheet.maxHp,status:sheet.maxHp===expectedHp?'match':'review'});
  if(sheet.maxHp!==expectedHp)details.push({classId:source.id,className:cls.name,level,stat:'maxHp',expected:expectedHp,actual:sheet.maxHp,sourceIds:[source.id,human.id],basis:'structured-source-hp'});
  for(const stat of stats){
   // Cleric doctrine depends on a selected subclass and nested grant
   // choices. Skip save rank assertions rather than guessing those rules.
   if(cls.name==='Cleric'&&stat!=='perception'){skips++;probes.push({id:probeId('rank:'+stat),kind:'rank-skipped',sourceIds:[source.id],expected:null,actual:null,status:'skipped',reason:'Cleric doctrine not independently reviewed'});continue;}
   const start=stat==='perception'?source.system.perception:source.system.savingThrows[stat];
   assert.ok(Number.isInteger(start)&&start>=1&&start<=4,source.id+' '+stat);
   const active=granted.filter(g=>g.stat===stat&&g.level<=level);
   const minimum=Math.max(start*2,...active.map(()=>4));
   const value=stat==='perception'?sheet.perception-sheet.attributes.wis-level:sheet.saves[stat]-sheet.attributes[stat==='fortitude'?'con':stat==='reflex'?'dex':'wis']-level;
   const ids=[source.id,...active.map(x=>x.id)];
   rankChecks++;
   probes.push({id:probeId('rank:'+stat),kind:'rank',sourceIds:ids,expected:minimum,actual:value,status:value===minimum?'match':'review'});
   // For higher levels, the reference is a reviewed minimum, not proof
   // there are no additional conditional increases. Record under-rank as
   // a concrete deficit and higher rank as review-needed, not false RAW.
   if(value<minimum)lowerBounds.push({classId:source.id,className:cls.name,level,stat,minimum,actual:value,sourceIds:ids});
   if(value!==minimum)details.push({classId:source.id,className:cls.name,level,stat,expected:minimum,actual:value,sourceIds:ids,basis:level===1?'structured-starting-rank':'reviewed-minimum-rank'});
  }
 }
}
assert.equal(testedRoots.size,BUILDER_CLASSES.length);
const report={schemaVersion:1,revision:archive.manifest.revision,commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),scope:'Human recommended-class baseline, optional selections removed; structured HP and base save/perception rank plus individually reviewed direct expert upgrades. No subclass completeness or whole-class certification.',
 summary:{builds,uniqueRoots:testedRoots.size,hpChecks,rankChecks,projectionChecks,skippedSubclassSaveChecks:skips,reviewedUpgradeEdges:reviewedUpgradeEdges.size,discrepancies:details.length,underRank:lowerBounds.length,affectedClasses:new Set(details.map(x=>x.classId)).size},discrepancies:details,underRank:lowerBounds,probeSchemaVersion:1,probes};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report,null,2));
