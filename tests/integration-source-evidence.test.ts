// Exact source evidence for the existing native worn statistic provider.
// Whole-item RAW coverage is intentionally NOT asserted.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants,resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveRolledEffectSave,getEffectiveSave} from '../src/lib/combatEngine';
import {setWornItemRule,activeWornItems} from '../src/lib/rules/imports/wornItemModifiers';
import type {CharacterSheet,CombatEncounterData,SkillKey,Combatant} from '../src/types/pf2e';
import catalog from '../src/data/compendium/runtime-worn-item-rules.json';
import spells from '../src/data/compendium/runtime-spell-save-rules.json';
import monsterSaves from '../src/data/compendium/runtime-monster-save-rules.json';
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';

const root=fileURLToPath(new URL('../',import.meta.url));
const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
assert.equal(catalog.revision,archive.manifest.revision);
assert.equal(spells.revision,archive.manifest.revision);
assert.equal(monsterSaves.revision,archive.manifest.revision);
const sources=new Map(archive.rules.map(({record})=>[record.id,record]));
const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Agent D source evidence'});
const encounter={id:'source-evidence',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const spawn=(pc:CharacterSheet)=>initializeCombatants([JSON.parse(JSON.stringify(pc))],encounter,[]).find(c=>c.side==='pc')!;
const check=(actor:Combatant,selector:string,extra:Parameters<typeof resolveCombatSkillCheck>[2]=[])=>selector==='perception'?resolveCombatPerceptionCheck(actor,{},extra):resolveCombatSkillCheck(actor,selector as SkillKey,extra);
const evidence=new Map<string,{id:string;compiled:string[];runtimeBound:string[];executable:string[]}>();
const scopedChecks:{id:string;scope:string;test:string;sourceFile:string;ruleIds?:string[];variants?:number[]}[]=[];
const testedSources=new Set<string>();
let selectors=0;
for(const item of catalog.records){
 assert.ok(!testedSources.has(item.id),item.id);testedSources.add(item.id);
 const raw=sources.get(item.id);
 assert.ok(raw,item.id);
 assert.equal(raw.file,item.file);
 assert.equal(raw.name,item.name);
 assert.equal(raw.publication.title,item.publication);
 assert.equal(raw.system.usage.value,item.usage);
 assert.equal(raw.system.traits.value.includes('invested'),item.invested);
 const owned={...base,equipment:[item.name],passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[]} as CharacterSheet;
 const active=setWornItemRule(owned,item.id,true);
 assert.deepEqual(activeWornItems(active).active.map(x=>x.id),[item.id]);
 const actor=spawn(active),unowned=spawn({...active,equipment:[]}),inactive=spawn(setWornItemRule(active,item.id,false)),unknown=spawn({...active,passiveItemBase:undefined});
 const uninvested=item.invested?spawn({...active,wornItemRules:[{sourceId:item.id,invested:false}]}):null;
 const ruleIds=new Set<string>();
 for(const selector of new Set(item.modifiers.map(m=>m.selector))){
  selectors++;
  const mods=item.modifiers.filter(m=>m.selector===selector);
  const expected=Math.max(0,...mods.map(m=>m.value))+Math.min(0,...mods.map(m=>m.value));
  const stat=selector==='perception'?base.perception:base.skills[selector as SkillKey]?.modifier;
  assert.equal(typeof stat,'number',item.id+' '+selector);
  const result=check(actor,selector);
  assert.equal(result.total,stat!+expected,item.id+' '+selector);
  assert.equal(result.base,stat,item.id+' base provenance');
  const competitor=Math.max(0,...mods.map(m=>m.value))+1;
  const stronger=check(actor,selector,[{source:'fixture:stronger',type:'item',value:competitor}]);
  assert.equal(stronger.total,stat!+competitor+Math.min(0,...mods.map(m=>m.value)),item.id+' typed stacking');
  for(const other of [unowned,inactive,unknown,...(uninvested?[uninvested]:[])]){
   const rejected=check(other,selector);
   assert.equal(rejected.total,stat,item.id+' inactive/unknown');
   assert.ok(!rejected.trace.some(t=>t.modifier.source.startsWith(item.id+'/rule:')),item.id);
  }
  for(const m of mods){
   const id=item.id+'/rule:'+m.index,rule=raw.system.rules[m.index];
   assert.equal(rule.key,'FlatModifier',id);
   assert.equal(rule.type,'item',id);
   assert.equal(rule.value,m.value,id);
   assert.notEqual(rule.ignored,true,id);
   assert.ok([rule.selector].flat().includes(selector),id);
   assert.ok(!rule.predicate||Array.isArray(rule.predicate)&&!rule.predicate.length,id);
   assert.equal(result.trace.filter(t=>t.modifier.source===id&&t.modifier.type==='item'&&t.modifier.value===m.value).length,1,id);
   ruleIds.add(id);
   const previous=evidence.get(id)??{id,compiled:['src/data/compendium/runtime-worn-item-rules.json#'+id],runtimeBound:[],executable:[]};
   previous.runtimeBound.push('native ownedWornItemSources/setWornItemRule -> initializeCombatants -> '+selector);
   previous.executable.push('tests/integration-source-evidence.test.ts#'+id+' '+selector+' positive/negative native check trace');
   evidence.set(id,previous);
  }
 }
 // Make sure an array selector was not silently narrowed by the catalog.
 for(const id of ruleIds){
  const index=Number(id.split('/rule:')[1]);
  const rawSelectors=[raw.system.rules[index].selector].flat().sort();
  const catalogSelectors=item.modifiers.filter(m=>m.index===index).map(m=>m.selector).sort();
  assert.deepEqual(catalogSelectors,rawSelectors,id);
 }
 scopedChecks.push({id:item.id,scope:'worn-statistic-resolution',test:'tests/integration-source-evidence.test.ts',sourceFile:item.file,ruleIds:[...ruleIds].sort()});
}
assert.ok(evidence.size>0);
console.log('Native worn modifier evidence: '+testedSources.size+' exact item sources, '+evidence.size+' rule occurrences, '+selectors+' selector contexts.');
// Verify all reviewed embedded monster save rules against exact source data
// and the actual rolled-save pipeline after production encounter initialization.
type Term=string|{or:string[]};
const tag=(v:string)=>v.replace(/^item:trait:/,'');
const terms=(p:Term)=>typeof p==='string'?[tag(p)]:p.or.map(tag);
const appliesTo=(predicate:Term[],traits:string[])=>predicate.every(p=>terms(p).some(t=>traits.includes(t)));
const monsterIds=new Set<string>();
const ownershipGaps:string[]=[];
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf')!;
assert.ok(wolf);
const foreignStat=instantiateCreature({compendiumId:wolf.id,id:'foreign-owner',spawnX:7,spawnY:7});
const foreign=initializeCombatants([base],{...encounter,enemies:[foreignStat]},[]).find(c=>c.side==='enemy')!;
assert.ok(foreign);
let savesTested=0;
for(const record of monsterSaves.records){
 const id=record.id+'/rule:0',raw=sources.get(record.id);
 assert.ok(!monsterIds.has(record.id),record.id);monsterIds.add(record.id);
 assert.ok(raw&&archive.docs.has(record.parentId),record.id);
 assert.equal(raw.parentId,record.parentId);
 assert.equal(raw.file,record.file);
 assert.equal(raw.name,record.name);
 assert.deepEqual(raw.publication,record.publication);
 assert.deepEqual(raw.system.rules,[record.rule]);
 assert.equal(raw.system.description.value,'');
 assert.equal(raw.system.actionType.value,'passive');
 assert.equal(raw.system.actions.value,null);
 const stat=instantiateCreature({compendiumId:record.parentId,id:'monster:'+record.id,spawnX:7,spawnY:7});
 const actual=initializeCombatants([base],{...encounter,enemies:[stat]},[]).find(c=>c.side==='enemy')!;
 assert.ok(actual,record.id);
 const matches=actual.abilities.filter(a=>a.publishedSaveSourceId===record.id);
 assert.equal(matches.length,1,record.id+' instantiated source');
 const owned=matches[0],actor={...actual,conditions:[],abilities:[owned]};
 const predicate=record.rule.predicate as Term[];
 assert.ok(predicate.length>0);
 const positive=predicate.map(p=>terms(p)[0]);
 // Exercise each OR alternative individually and every single missing term.
 const traitSets=new Map<string,string[]>();
 const add=(xs:string[])=>{const t=[...new Set(xs)].sort();traitSets.set(JSON.stringify(t),t);};
 add([]);add(['fixture-unrelated']);add(positive);
 for(const [i,term] of predicate.entries()){
  for(const t of terms(term))add(positive.map((p,j)=>j===i?t:p));
  add(positive.filter(t=>!terms(term).includes(t)));
 }
 for(const save of ['fortitude','reflex','will'] as const){
  const baseline=getEffectiveSave(actor,save);
  assert.equal(baseline,stat.saves[save],id+' static save');
  const dc=baseline+10;
  for(const traits of traitSets.values()){
   savesTested++;
   const applies=(record.rule.selector==='saving-throw'||record.rule.selector===save)&&appliesTo(predicate,traits);
   const expected=applies?record.rule.value:0;
   const result=resolveRolledEffectSave(actor,save,10,dc,traits);
   assert.equal(result.total,baseline+expected,id+' '+save+' '+traits.join(','));
   assert.equal(result.rollTotal,10+baseline+expected,id);
   assert.equal(result.rawDegree,expected>=10?'criticalSuccess':expected>=0?'success':expected<=-10?'criticalFailure':'failure',id);
   assert.equal(result.trace.filter(t=>t.modifier.source===id).length,applies?1:0,id+' exact occurrence');
  }
  for(const rejected of [
   {...actor,abilities:[{...owned,publishedSaveSourceId:undefined}]},
   {...actor,abilities:[owned,owned]},
   {...actor,abilities:[{...owned,name:'unverified'}]},
   {...actor,abilities:[]},
  ]){
   const result=resolveRolledEffectSave(rejected,save,10,dc,positive);
   assert.equal(result.total,baseline,id+' invalid ownership');
   assert.ok(!result.trace.some(t=>t.modifier.source===id),id);
  }
  assert.equal(resolveRolledEffectSave(actor,save,10,dc).total,baseline,id+' unknown trait context');
 }
 // A persisted source ID copied to an unrelated actor is not the same as
 // an exact fresh acquisition. Record this known boundary independently;
 // do not silently treat the successful positive path as ownership parity.
 const selected=record.rule.selector==='saving-throw'?'fortitude':record.rule.selector as 'fortitude'|'reflex'|'will';
 const copied={...foreign,conditions:[],abilities:[owned]};
 if(resolveRolledEffectSave(copied,selected,10,20,positive).trace.some(t=>t.modifier.source===id))ownershipGaps.push(id);
 evidence.set(id,{id,compiled:['src/data/compendium/runtime-monster-save-rules.json#'+record.id],runtimeBound:['instantiateCreature -> initializeCombatants -> exact embedded ability source'],executable:['tests/integration-source-evidence.test.ts#'+id+' rolled-save selector and positive/negative trait contexts']});
 scopedChecks.push({id:record.id,scope:'monster-effect-save-resolution',test:'tests/integration-source-evidence.test.ts',sourceFile:record.file,ruleIds:[id]});
}
assert.ok(monsterIds.size>0);
console.log('Native monster save evidence: '+monsterIds.size+' exact embedded rules, '+savesTested+' rolled save contexts.');
console.log('Cross-parent copied source ID diagnostic: '+ownershipGaps.length+' affected rules (not full source ownership verification).');

// Reuse the existing independently maintained spell outcome regression.
// It tests the published catalog and real outcome resolution, not full casts.
await import('./rules-published-spell-outcomes.test');
for(const s of spells.records){
 const m=archive.docs.get(s.id);
 assert.ok(m);
 assert.equal(m.file,s.file);
 assert.deepEqual(m.publication,s.publication);
 scopedChecks.push({id:s.id,scope:'published-spell-save-outcome-resolution',test:'tests/rules-published-spell-outcomes.test.ts',sourceFile:s.file,variants:Object.keys(s.ranks).map(Number).sort((a,b)=>a-b)});
}
const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
assert.equal(execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'}).trim(),'','Evidence requires clean tracked sources');
const artifact={schemaVersion:1,revision:archive.manifest.revision,commit,entries:[],rules:[...evidence.values()].sort((a,b)=>a.id.localeCompare(b.id)),handlers:[],observations:ownershipGaps.length?[{code:'monster-copied-source-id',scope:'monster-effect-save-resolution',ruleIds:ownershipGaps.sort(),test:'tests/integration-source-evidence.test.ts',detail:'Copied exact ability source ID accepted on an unrelated instantiated creature; owner-root identity not independently checked by the save adapter.'}]:[],scopedChecks:scopedChecks.sort((a,b)=>a.id.localeCompare(b.id)||a.scope.localeCompare(b.scope))};
const out=process.argv[2];
if(out)writeFileSync(out,JSON.stringify(artifact,null,2)+'\n',{flag:'wx'});
console.log('Source evidence emitted only after all scoped native assertions passed; no whole-entry or RAW certification.');
