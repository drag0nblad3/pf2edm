// Independent archive-backed imported weapon rank and opaque total audit.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {BUILDER_CLASSES} from '../src/lib/pf2eBuilderData';
import {parsePathbuilderJson,sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
type Category='simple'|'martial'|'advanced'|'unarmed';
type RecordSource={id:string;name:string;type:string;publication:{remaster:boolean};system:{description:{value:string};items?:Record<string,{level:number;uuid:string}>;attacks:Record<Category,number>;category?:string;group?:string;level?:{value:number}}};
type Pack={pack:string;source:{files:{file:string}[]}};
const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(root);
function pack(name:string):RecordSource[]{
 const p=(archive.manifest.packs as Pack[]).find(x=>x.pack===name);assert.ok(p,name);
 return p.source.files.flatMap(f=>readFileSync(root+f.file,'utf8').trim().split('\n').map(line=>JSON.parse(line) as RecordSource));
}
const classes=pack('classes'),features=new Map(pack('class-features').map(r=>[r.id,r])),equipment=pack('equipment');
const weapons=[['dagger','Dagger','simple','knife'],['longsword','Longsword','martial','sword'],['battleaxe','Battle Axe','martial','axe']] as const;
const sourceWeapons=weapons.map(([key,name,category,group])=>{
 const candidates=equipment.filter(r=>r.type==='weapon'&&r.name===name&&r.system.category===category&&r.system.group===group&&r.system.level?.value===0);
 assert.equal(candidates.length,1,name+' unique exact base weapon');
 return {key,name,category,group,id:candidates[0].id};
});
const weaponExpertise={
 'class-features:9XLUh9iMepZesdmc':{classes:['Champion','Magus','Investigator','Swashbuckler','Thaumaturge'],clause:/simple weapons.*martial weapons|martial weapons.*simple weapons/i},
 'class-features:EEUTd0jAyfwTLzjk':{classes:['Barbarian'],clause:/simple weapons, martial weapons, and unarmed attacks increase to expert/i},
 'class-features:QhoW8ivPvYmWzyEZ':{classes:['Ranger'],clause:/martial weapons, simple weapons, and unarmed attacks increases to expert/i},
 'class-features:v8UNEJR5IDKi8yqa':{classes:['Rogue'],clause:/expert proficiency in simple weapons, martial weapons, and unarmed attacks/i},
 'class-features:VgZIutWjFl8oZQFi':{classes:['Monk'],clause:/unarmed attacks and simple weapons increase to expert/i},
};
for(const [id,review] of Object.entries(weaponExpertise))assert.ok(review.clause.test(features.get(id)!.system.description.value),id);
const fighterMastery='class-features:gApJtAdNb9ST4Ms9';
assert.match(features.get(fighterMastery)!.system.description.value,/Choose one weapon group/);
const encounter:CombatEncounterData={id:'import-weapon-review',title:'Imported weapon review',subtitle:'Fixture',description:'Independent diagnostic',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
type Sheet=ReturnType<typeof parsePathbuilderJson>;
const rows:{classId:string;className:string;level:number;weaponId:string;group:string;category:string;sourceIds:string[];expected:number;actual:number;status:'match'|'review'}[]=[];
let directImports=0,reslices=0,projectionChecks=0,opaqueChecks=0,parityChecks=0,skipped=0;
const rankContribution=(sheet:Sheet,index:number)=>{
 const w=sheet.weapons[index];assert.ok(w);
 return w.attackBonus-sheet.attributes[w.attackAttribute??'str']-(w.potency??0);
};
const project=(sheet:Sheet)=>{
 const actor=initializeCombatants([sheet],encounter,[]).find(a=>a.side==='pc');assert.ok(actor);
 assert.deepEqual(actor.weapons.map(w=>[w.id,w.attackBonus]),sheet.weapons.map(w=>[w.id,w.attackBonus]));projectionChecks+=sheet.weapons.length;
};
for(const cls of BUILDER_CLASSES){
 const candidates=classes.filter(x=>x.name===cls.name&&x.publication.remaster);assert.equal(candidates.length,1,cls.name);
 const source=candidates[0];
 const grants=Object.values(source.system.items??{}).map(g=>({level:g.level,id:resolveReference(g.uuid,archive).targetId as string|undefined}));
 function oracle(category:Category,level:number){
  const start=source.system.attacks[category];assert.ok(Number.isInteger(start));
  let rank=start*2;const ids=[source.id];
  for(const g of grants){
   if(!g.id||g.level>level)continue;
   const review=weaponExpertise[g.id as keyof typeof weaponExpertise];
   if(review&&review.classes.includes(cls.name)&&(cls.name!=='Monk'||category==='simple')){rank=Math.max(rank,4);ids.push(g.id);}
  }
  return {rank,ids};
 }
 // Explicitly omit Fighter mastery group from the category-only export.
 // A category rank cannot identify which physical group was selected.
 const raw:Record<string,unknown>={name:cls.name+' imported weapon fixture',class:cls.name,ancestry:'Human',level:5,keyability:'str',
  abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10,breakdown:{ancestryFree:[]}},
  proficiencies:Object.fromEntries((['simple','martial','advanced','unarmed'] as const).map(c=>[c,oracle(c,5).rank])),
  weapons:sourceWeapons.map(w=>({name:w.name,prof:w.category,pot:0,str:'',die:'d6',damageType:'S'})),
  armor:[],equipment:[],feats:[],specials:[]};
 const parse=(level:number)=>parsePathbuilderJson({build:raw},undefined,undefined,{targetLevel:level,auditEquipmentWealth:false});
 const full=parse(5);directImports++;
 let chain=full;
 for(const level of [1,2,3,4,5]){
  const direct=parse(level);directImports++;
  chain=sliceCharacterFromBlueprint(chain,level);reslices++;
  assert.equal(chain.id,full.id);assert.equal(chain.level,level);
  assert.deepEqual(chain.weapons.map(w=>[w.id,w.attackBonus]),direct.weapons.map(w=>[w.id,w.attackBonus]));parityChecks+=sourceWeapons.length;
  project(chain);
  for(const [i,w] of sourceWeapons.entries()){
   assert.equal(chain.weapons[i].group,w.group);
   if(cls.name==='Cleric'&&w.category==='martial'){skipped++;continue;}
   const {rank,ids}=oracle(w.category,level);
   const expected=rank===0?0:level+rank,actual=rankContribution(chain,i);
   rows.push({classId:source.id,className:cls.name,level,weaponId:w.id,group:w.group,category:w.category,sourceIds:[...ids,w.id],expected,actual,status:actual===expected?'match':'review'});
  }
 }
 // Explicit attack totals are opaque final import evidence. Do not infer
 // ownership from a high total or normalize it using category-only ranks.
 const opaqueWeapons=sourceWeapons.map((w,i)=>({name:w.name,prof:w.category,pot:0,str:'',die:'d6',attack:19+i,damageType:'S'}));
 const opaque=parsePathbuilderJson({build:{...raw,weapons:opaqueWeapons}},undefined,undefined,{auditEquipmentWealth:false});
 for(const [i,w] of opaque.weapons.entries()){assert.equal(w.attackBonus,19+i);opaqueChecks++;}
 assert.equal(opaque.fighterWeaponGroup,undefined,'Do not infer Fighter group from opaque imported totals');
 const restored=sliceCharacterFromBlueprint(sliceCharacterFromBlueprint(opaque,1),5);reslices+=2;
 assert.deepEqual(restored.weapons.map(w=>w.attackBonus),opaque.weapons.map(w=>w.attackBonus));opaqueChecks+=opaque.weapons.length;
 project(restored);
}
const discrepancies=rows.filter(r=>r.status==='review');
const report={schemaVersion:1,revision:archive.manifest.revision,commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),scope:'Controlled category-only export-shaped weapons, exact source category/group and reviewed rank minima; no selected Fighter mastery or conditional training assumed. Opaque explicit totals are checked separately. Not legal-build certification.',summary:{directImports,reslices,projectionChecks,opaqueChecks,parityChecks,skipped,rankChecks:rows.length,discrepancies:discrepancies.length},probes:rows,discrepancies};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report,null,2));
