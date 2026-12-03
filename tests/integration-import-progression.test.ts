// Independent imported progression and blueprint replay audit. Controlled fixtures, not legal builds.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {BUILDER_CLASSES} from '../src/lib/pf2eBuilderData';
import {parsePathbuilderJson,sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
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
const encounter:CombatEncounterData={id:'import-stat-review',title:'Imported statistic review',subtitle:'Fixture',description:'Independent source audit',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const rows:{classId:string;className:string;level:number;stat:string;expected:number;actual:number;sourceIds:string[];path:string;status:'match'|'review'}[]=[];
let imports=0,reslices=0,projections=0,roundTrips=0,skipped=0,opaqueChecks=0;
type Sheet=ReturnType<typeof parsePathbuilderJson>;
function rank(sheet:Sheet,stat:Stat){
 return stat==='perception'?sheet.perception-sheet.attributes.wis-sheet.level:sheet.saves[stat]-sheet.attributes[stat==='fortitude'?'con':stat==='reflex'?'dex':'wis']-sheet.level;
}
function mechanical(sheet:Sheet){return {level:sheet.level,maxHp:sheet.maxHp,attributes:sheet.attributes,perception:sheet.perception,saves:sheet.saves};}
function transfer(sheet:Sheet){
 const actor=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc');assert.ok(actor);
 assert.equal(actor.maxHp,sheet.maxHp);assert.equal(actor.perception,sheet.perception);assert.deepEqual(actor.saves,sheet.saves);projections+=5;
}
for(const cls of BUILDER_CLASSES){
 const matches=classes.filter(r=>r.name===cls.name&&r.publication.remaster===true);
 assert.equal(matches.length,1,cls.name);
 const source=matches[0];
 const granted:{id:string;level:number;stat:Stat}[]=[];
 for(const item of Object.values(source.system.items??{}) as {uuid:string;level:number}[]){
  const r=resolveReference(item.uuid,archive);
  if(r.targetId&&Object.hasOwn(upgrades,r.targetId))granted.push({id:r.targetId,level:item.level,stat:upgrades[r.targetId].stat});
 }
 const expected=(stat:Stat,level:number)=>Math.max((stat==='perception'?source.system.perception:source.system.savingThrows[stat])*2,...granted.filter(g=>g.stat===stat&&g.level<=level).map(()=>4));
 // Deliberately minimal export-shaped fixtures: rank caps come from source,
 // not the production progression profile. No claim of actual legal build.
 const proficiencies=Object.fromEntries(stats.map(stat=>[stat,expected(stat,5)]));
 const raw:Record<string,unknown>={name:cls.name+' imported fixture',class:cls.name,ancestry:'Human',level:5,keyability:'str',proficiencies,
  abilities:{str:18,dex:14,con:14,int:10,wis:14,cha:10,breakdown:{ancestryFree:['str','wis'],backgroundBoosts:['str','con'],classBoosts:['str'],mapLevelledBoosts:{1:['str','dex','con','wis'],5:['str','dex','con','wis']}}},
  attributes:{ancestryhp:human.system.hp,classhp:source.system.hp},feats:[],specials:[],weapons:[],armor:[],equipment:[]};
 // Full import is authoritative for final supplied ranks; no invented
 // grants or extra rune bonuses. Explicitly test a deliberately opaque
 // above-baseline export rank independently of progression assumptions.
 const full=parsePathbuilderJson({build:raw},undefined,undefined,{auditEquipmentWealth:false});imports++;
 assert.equal(full.level,5);assert.ok(full.pathbuilderBlueprint);
 for(const stat of stats){assert.equal(rank(full,stat),proficiencies[stat],cls.name+' full import '+stat);opaqueChecks++;}
 const opaque=parsePathbuilderJson({build:{...raw,proficiencies:{...proficiencies,perception:8}}},undefined,undefined,{auditEquipmentWealth:false});
 assert.equal(rank(opaque,'perception'),8,cls.name+' opaque imported final rank');opaqueChecks++;
 const wounded={...full,currentHp:full.maxHp-3,tempHp:2,heroPoints:1,xp:123};
 const original=JSON.stringify(wounded);
 let chain=wounded;
 for(const level of [1,2,3,4,5]){
  const direct=parsePathbuilderJson({build:raw},undefined,undefined,{targetLevel:level,auditEquipmentWealth:false});imports++;
  const sliced=sliceCharacterFromBlueprint(wounded,level);reslices++;
  chain=sliceCharacterFromBlueprint(chain,level);reslices++;
  assert.equal(sliced.id,wounded.id);assert.equal(chain.id,wounded.id);
  assert.equal(sliced.currentHp,sliced.maxHp-3);assert.equal(chain.currentHp,chain.maxHp-3);
  assert.equal(sliced.tempHp,2);assert.equal(sliced.heroPoints,1);assert.equal(sliced.xp,123);
  assert.deepEqual(sliced.pathbuilderBlueprint?.rawBuild,raw);
  assert.deepEqual(mechanical(sliced),mechanical(direct),cls.name+' direct vs blueprint '+level);
  assert.deepEqual(mechanical(chain),mechanical(direct),cls.name+' repeated down/up blueprint '+level);
  roundTrips+=2;
  transfer(sliced);
  for(const stat of stats){
   if(cls.name==='Cleric'&&stat!=='perception'){skipped++;continue;}
   const want=expected(stat,level),actual=rank(sliced,stat);
   const sourceIds=[source.id,...granted.filter(g=>g.stat===stat&&g.level<=level).map(g=>g.id)];
   rows.push({classId:source.id,className:cls.name,level,stat,expected:want,actual,sourceIds,path:'import-blueprint',status:actual===want?'match':'review'});
   assert.ok(actual<=proficiencies[stat],cls.name+' import final cap '+stat);
  }
 }
 assert.equal(JSON.stringify(wounded),original,'Blueprint reslice mutated original');
 assert.deepEqual(mechanical(chain),mechanical(full),cls.name+' full restored');
 // A source export may omit a reviewed upgrade. Do not invent rank past
 // the explicit imported cap in a lower-level blueprint.
 const capped=parsePathbuilderJson({build:{...raw,proficiencies:{...proficiencies,perception:2}}},undefined,undefined,{targetLevel:4,auditEquipmentWealth:false});
 assert.ok(rank(capped,'perception')<=2,cls.name+' explicit cap');opaqueChecks++;
}
const report={schemaVersion:1,revision:archive.manifest.revision,commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),scope:'Controlled minimal level-five Pathbuilder-shaped exports with source-backed rank caps, direct imports, down/up blueprint replay, native encounter initialization and opaque full-level rank preservation. No subclass completeness or legal-build certification.',summary:{imports,reslices,projections,roundTrips,skipped,opaqueChecks,rankChecks:rows.length,discrepancies:rows.filter(r=>r.status==='review').length},probes:rows,discrepancies:rows.filter(r=>r.status==='review')};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report,null,2));
