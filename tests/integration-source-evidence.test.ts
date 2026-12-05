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
import type {CharacterSheet,CombatEncounterData,SkillKey,Combatant,SpellSaveOutcome} from '../src/types/pf2e';
import wornSaves from '../src/data/compendium/runtime-worn-save-rules.json';
import checkFeats from '../src/data/compendium/runtime-check-feat-rules.json';
import contextualFeats from '../src/data/compendium/runtime-contextual-feat-rules.json';
import {inheritedEffectSaveDegree,inheritedActionCheckDegree,reviewedDegreeIds} from '../src/lib/rules/imports/inheritedCheckEffects';
import {resolveContextualFeatCheck} from '../src/lib/rules/imports/runtimeModifiers';
import catalog from '../src/data/compendium/runtime-worn-item-rules.json';
import spells from '../src/data/compendium/runtime-spell-save-rules.json';
import monsterSaves from '../src/data/compendium/runtime-monster-save-rules.json';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {heightenSpell} from '../src/lib/rules/spellcasting/preparation';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {directSaveSpellRequest,executeDirectSaveSpell,previewDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {decodeFixtureCheckpoint} from './integration-checkpoint-authority';
import {instantiateCreature,searchCreatures} from '../src/lib/bestiary';

const root=fileURLToPath(new URL('../',import.meta.url));
const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
assert.equal(catalog.revision,archive.manifest.revision);
assert.equal(spells.revision,archive.manifest.revision);
assert.equal(monsterSaves.revision,archive.manifest.revision);
for(const c of [wornSaves,checkFeats,contextualFeats])assert.equal(c.revision,archive.manifest.revision);
const sources=new Map(archive.rules.map(({record})=>[record.id,record]));
const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Agent D source evidence'});
const encounter:CombatEncounterData={id:'source-evidence',title:'Source evidence fixture',subtitle:'Verification only',description:'Native integration regression',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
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
const ownershipGaps:string[]=[],monsterCheckpointGaps:string[]=[];
const checkpointIdentity=encounterCheckpointIdentity('agent-d','ownership-repro','none',[base],[]);
function checkpointRoundTrip(actor:Combatant,party:CharacterSheet[],placement:CombatEncounterData,alter?:(c:Combatant)=>Combatant):Combatant|undefined{
 const checkpoint:EncounterCheckpoint={version:1,identity:checkpointIdentity,snapshot:initialCombatantSnapshot([actor]),ownerId:actor.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 const restored=decodeFixtureCheckpoint(JSON.stringify(checkpoint),checkpointIdentity,party,placement,[]);
 assert.deepEqual(restored.snapshot.state[0],JSON.parse(JSON.stringify(actor)),'untampered checkpoint must load');
 if(!alter)return restored.snapshot.state[0];
 const mutated={...restored,snapshot:{...restored.snapshot,state:[alter(restored.snapshot.state[0])]}};
 // A future decoder may correctly reject corrupted ownership. Do not grant
 // scope credit from this branch; the positive path above must still load.
 try{return decodeFixtureCheckpoint(JSON.stringify(mutated),checkpointIdentity,party,placement,[]).snapshot.state[0];}
 catch{return undefined;}
}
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
 const matches=(actual.abilities??[]).filter(a=>a.publishedSaveSourceId===record.id);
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
 const restoredForeign=checkpointRoundTrip({...foreign,conditions:[]},[base],{...encounter,enemies:[foreignStat]},c=>({...c,abilities:[owned]}));
 if(restoredForeign&&resolveRolledEffectSave(restoredForeign,selected,10,20,positive).trace.some(t=>t.modifier.source===id))monsterCheckpointGaps.push(id);
 evidence.set(id,{id,compiled:['src/data/compendium/runtime-monster-save-rules.json#'+record.id],runtimeBound:['instantiateCreature -> initializeCombatants -> exact embedded ability source'],executable:['tests/integration-source-evidence.test.ts#'+id+' rolled-save selector and positive/negative trait contexts']});
 scopedChecks.push({id:record.id,scope:'monster-effect-save-resolution',test:'tests/integration-source-evidence.test.ts',sourceFile:record.file,ruleIds:[id]});
}
assert.ok(monsterIds.size>0);
console.log('Native monster save evidence: '+monsterIds.size+' exact embedded rules, '+savesTested+' rolled save contexts.');
console.log('Cross-parent copied source ID diagnostic: '+ownershipGaps.length+' affected rules; '+monsterCheckpointGaps.length+' survive checkpoint decoding (not full source ownership verification).');

// Exhaustive truth tables over each reviewed rule's small positive predicate domain.
// The oracle is independent of the native predicate translator.
type Positive=string|{or:Positive[]}|{and:Positive[]};
const tokensOf=(p:Positive):string[]=>typeof p==='string'?[tag(p)]:('or' in p?p.or:p.and).flatMap(tokensOf);
const predicateMatches=(p:Positive,options:readonly string[]):boolean=>typeof p==='string'?options.includes(tag(p)):'or' in p?p.or.some(x=>predicateMatches(x,options)):p.and.every(x=>predicateMatches(x,options));
const matchesAll=(p:Positive[],options:readonly string[])=>p.every(x=>predicateMatches(x,options));
function truthTable(predicates:Positive[][]){
 const options=[...new Set(predicates.flatMap(p=>p.flatMap(tokensOf)))].sort();
 assert.ok(options.length<=10,'Fixture domain too large');
 return [...Array.from({length:2**options.length},(_,i)=>options.filter((_,j)=>i&(1<<j))),['fixture-unrelated']];
}
const saveKeys=['fortitude','reflex','will'] as const;
const addEvidence=(id:string,compiled:string,bound:string,executed:string)=>{
 const e=evidence.get(id)??{id,compiled:[],runtimeBound:[],executable:[]};
 for(const [list,value] of [[e.compiled,compiled],[e.runtimeBound,bound],[e.executable,executed]] as const)if(!list.includes(value))list.push(value);
 evidence.set(id,e);
};
const selectedFor=(rule:{selector?:unknown},save:string)=>[rule.selector].flat().some(s=>s==='saving-throw'||s===save);
const typedSubtotal=(mods:readonly {type:string;value:number}[])=>[...new Set(mods.map(m=>m.type))].reduce((total,type)=>{
 const values=mods.filter(m=>m.type===type).map(m=>m.value);
 return total+Math.max(0,...values)+Math.min(0,...values);
},0);
let wornSaveContexts=0;
const wornSaveOwnershipGaps=new Set<string>(),wornCheckpointGaps=new Set<string>();
for(const item of wornSaves.records){
 const raw=sources.get(item.id);
 assert.ok(raw,item.id);
 assert.equal(raw.file,item.file);assert.equal(raw.name,item.name);assert.equal(raw.publication.title,item.publication);
 assert.equal(raw.system.usage.value,item.usage);assert.equal(raw.system.traits.value.includes('invested'),item.invested);
 const ids=new Set<string>();
 for(const m of item.saveModifiers){
  const id=item.id+'/rule:'+m.index,rule=raw.system.rules[m.index];
  assert.equal(rule.key,'FlatModifier',id);assert.equal(rule.type,m.type,id);assert.notEqual(rule.ignored,true,id);
  assert.deepEqual(m.selectors,[rule.selector].flat().filter(s=>['saving-throw',...saveKeys].includes(s)),id);
  if('variant' in m&&m.variant){
   assert.equal(item.id,'equipment:P9v4lpVpLlL7AGnw');
   assert.equal(m.variant,'fear');assert.equal(m.value,3);assert.deepEqual(m.predicate,['item:trait:fear']);
   assert.match(raw.system.description.value,/bonus increases to \+3 if the effect has the fear trait/i);
  }else{assert.equal(rule.value,m.value,id);assert.deepEqual(rule.predicate??[],m.predicate,id);}
  ids.add(id);
 }
 const traitSets=truthTable(item.saveModifiers.map(m=>m.predicate as Positive[]));
 for(const tier of [0,1,2,3] as const){
  const sheet={...base,equipment:[item.name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:tier,saves:{fortitude:base.saves.fortitude+tier,reflex:base.saves.reflex+tier,will:base.saves.will+tier},wornItemRules:[]} as CharacterSheet;
  const equipped=setWornItemRule(sheet,item.id,true),actor=spawn(equipped);
  assert.deepEqual(actor.wornSaveState?.sourceIds,[item.id],item.id);
  const rejected=[spawn({...equipped,equipment:[]}),spawn(setWornItemRule(equipped,item.id,false)),spawn({...equipped,passiveSaveBase:undefined}),spawn({...equipped,armorResilient:undefined}),spawn({...equipped,passiveItemBase:undefined}),...(item.invested?[spawn({...equipped,wornItemRules:[{sourceId:item.id,invested:false}]})]:[])];
  for(const save of saveKeys){
   const baseStat=base.saves[save],rune={type:'item',value:tier};
   const staticMods=item.saveModifiers.filter(m=>(m.selectors.includes(save)||m.selectors.includes('saving-throw'))&&!m.predicate.length);
   assert.equal(getEffectiveSave(actor,save),baseStat+typedSubtotal([rune,...staticMods]),item.id+' static save');
   for(const traits of traitSets){
    wornSaveContexts++;
    const expected=item.saveModifiers.filter(m=>(m.selectors.includes(save)||m.selectors.includes('saving-throw'))&&matchesAll(m.predicate as Positive[],traits));
    const roll=resolveRolledEffectSave(actor,save,10,baseStat+10,traits);
    assert.equal(roll.total,baseStat+typedSubtotal([rune,...expected]),item.id+' '+save+' '+tier+' '+traits);
    for(const m of item.saveModifiers){
     const id=item.id+'/rule:'+m.index+('variant' in m&&m.variant?'/'+m.variant:'');
     const found=roll.trace.filter(t=>t.modifier.source===id);
     assert.equal(found.length,expected.includes(m)?1:0,id);
     if(found.length)assert.equal(found[0].modifier.value,m.value,id);
    }
    const extra={source:'fixture:competitor',type:'item' as const,value:4};
    assert.equal(resolveRolledEffectSave(actor,save,10,baseStat+10,traits,[extra]).total,baseStat+typedSubtotal([rune,...expected,extra]),item.id+' stacking');
    for(const bad of rejected){
     const result=resolveRolledEffectSave(bad,save,10,baseStat+10,traits);
     assert.equal(result.total,sheet.saves[save],item.id+' invalid ownership/provenance');
     assert.ok(!result.trace.some(t=>t.modifier.source.startsWith(item.id+'/rule:')));
    }
    const duplicate={...actor,wornSaveState:{resilient:tier,sourceIds:[item.id,item.id]}};
    assert.equal(resolveRolledEffectSave(duplicate,save,10,baseStat+10,traits).total,roll.total,item.id+' duplicate source');
    // An unowned source inserted into the persisted combat projection must not
    // be mistaken for an acquired item. Record current adapter boundary.
    const forged={...rejected[0],wornSaveState:{resilient:tier,sourceIds:[item.id]}};
    for(const t of resolveRolledEffectSave(forged,save,10,baseStat+10,traits).trace){
     if(t.modifier.source.startsWith(item.id+'/rule:')){
      const id=item.id+'/rule:'+item.saveModifiers.find(m=>t.modifier.source.startsWith(item.id+'/rule:'+m.index))!.index;
      wornSaveOwnershipGaps.add(id);
      if(!wornCheckpointGaps.has(id)){
       const restored=checkpointRoundTrip(rejected[0],[{...equipped,equipment:[]}],encounter,c=>({...c,wornSaveState:{resilient:tier,sourceIds:[item.id]}}));
       if(restored&&resolveRolledEffectSave(restored,save,10,baseStat+10,traits).trace.some(t=>t.modifier.source===id||t.modifier.source.startsWith(id+'/')))wornCheckpointGaps.add(id);
      }
     }
    }
   }
  }
 }
 for(const id of ids)addEvidence(id,'src/data/compendium/runtime-worn-save-rules.json#'+id,'native worn save state / resilient baseline projection','native rolled saves: selector, trait truth table, rune tiers, stack, source rejection');
 scopedChecks.push({id:item.id,scope:'worn-effect-save-resolution',test:'tests/integration-source-evidence.test.ts',sourceFile:item.file,ruleIds:[...ids].sort()});
}
console.log('Native worn save evidence: '+wornSaves.records.length+' sources, '+wornSaveContexts+' trait/save/rune contexts; copied state ownership gaps: '+wornSaveOwnershipGaps.size+'; '+wornCheckpointGaps.size+' survive checkpoint decoding');
const degreeOrder=['criticalFailure','failure','success','criticalSuccess'] as const;
const featIdentityGaps=new Set<string>();
let featSaveContexts=0,actionContexts=0;
for(const record of [...checkFeats.records,...contextualFeats.records]){
 const raw=sources.get(record.id);
 assert.ok(raw,record.id);
 assert.equal(raw.name,record.name);assert.equal(raw.file,record.file);assert.deepEqual(raw.publication,record.publication);
 assert.deepEqual(raw.system.rules,record.system.rules);
 const feat={id:'fixture:'+record.id,name:record.name,sourceBook:record.publication.title,actions:'passive' as const,level:1,category:'Ancestry' as const,summary:'',ruleStatus:'resolved' as const};
 // This tests acquisition projection with explicitly supplied imported feat
 // metadata, not legal character-builder ancestry/class prerequisites.
 const actor=spawn({...base,feats:[feat],hasBravery:false}),without=spawn({...base,feats:[],hasBravery:false}),wrongBook=spawn({...base,feats:[{...feat,sourceBook:'fixture homebrew'}],hasBravery:false}),active=spawn({...base,feats:[{...feat,actions:2}],hasBravery:false}),noBook=spawn({...base,feats:[{...feat,sourceBook:undefined}],hasBravery:false});
 const rows=record.system.rules.map((rule,index)=>({rule:rule as {key:string;selector?:string|string[];predicate?:Positive[];type?:string;value?:number;adjustment?:Record<string,string>},index}));
 const saves=rows.filter(({rule})=>['FlatModifier','AdjustDegreeOfSuccess'].includes(rule.key)&&[rule.selector].flat().some(s=>['saving-throw',...saveKeys].includes(s as string)));
 if(saves.length){
  const ids=saves.map(({index})=>record.id+'/rule:'+index);
  for(const save of saveKeys){
   assert.equal(getEffectiveSave(actor,save),getEffectiveSave(without,save),record.id+' static');
   for(const traits of truthTable(saves.map(({rule})=>rule.predicate??[]))){
    const matching=saves.filter(({rule})=>selectedFor(rule,save)&&matchesAll(rule.predicate??[],traits));
    const modifiers=matching.filter(({rule})=>rule.key==='FlatModifier');
    const bonus=typedSubtotal(modifiers.map(({rule})=>({type:rule.type!,value:rule.value!})));
    for(const [i,degree] of degreeOrder.entries()){
     featSaveContexts++;
     const baseSave=without.saves[save],natural=10,offset=[-10,-1,0,10][i];
     const dc=natural+baseSave+bonus-offset;
     const result=resolveRolledEffectSave(actor,save,natural,dc,traits);
     assert.equal(result.total,baseSave+bonus,record.id+' '+save+' '+traits);
     assert.equal(result.rawDegree,degree,record.id);
     // Only reviewed degree rules execute; unreviewed ones (e.g. Sacred Body, inflicts:*) stay manual.
     const upgrades=matching.filter(({rule,index})=>rule.key==='AdjustDegreeOfSuccess'&&rule.adjustment?.[degree]==='one-degree-better'&&reviewedDegreeIds.has(record.id+'/rule:'+index));
     const expected=degreeOrder[Math.min(3,i+(upgrades.length?1:0))];
     assert.equal(result.degree,expected,record.id+' '+degree);
     const adjustment=inheritedEffectSaveDegree(actor,save,degree,traits);
     assert.deepEqual(adjustment.matchingSources.sort(),upgrades.map(({index})=>JSON.stringify([actor.id,record.id+'/rule:'+index])).sort(),record.id);
     for(const {index} of modifiers)assert.equal(result.trace.filter(t=>t.modifier.source===JSON.stringify([actor.id,record.id,index])&&t.applied).length,1,record.id);
     for(const bad of [without,wrongBook,active]){
      assert.equal(resolveRolledEffectSave(bad,save,natural,dc,traits).total,baseSave,record.id+' missing or incompatible acquisition');
      assert.equal(inheritedEffectSaveDegree(bad,save,degree,traits).matchingSources.length,0,record.id);
     }
     const ambiguous=resolveRolledEffectSave(noBook,save,natural,dc,traits);
     if(ambiguous.total!==baseSave)for(const {index} of modifiers)featIdentityGaps.add(record.id+'/rule:'+index);
     if(inheritedEffectSaveDegree(noBook,save,degree,traits).matchingSources.length)for(const {index} of upgrades)featIdentityGaps.add(record.id+'/rule:'+index);
    }
   }
  }
  for(const id of ids)addEvidence(id,'src/data/compendium/runtime-check-feat-rules.json#'+id,'imported feat projection / inherited effect saves','native rolled save modifiers and exact degree trace, trait truth tables and four degrees');
  scopedChecks.push({id:record.id,scope:'inherited-feat-effect-save',test:'tests/integration-source-evidence.test.ts',sourceFile:record.file,ruleIds:ids});
 }
 // Only the exact reviewed Aid/Escape/climb/Tumble Through subset. Exclude
 // unsupported unarmed Escape or Squeeze and other sibling mechanics.
 const actions=['aid','escape','climb','tumble-through'] as const;
 const reviewed=rows.filter(({rule})=>['FlatModifier','AdjustDegreeOfSuccess'].includes(rule.key)&&rule.predicate?.length===1&&typeof rule.predicate[0]==='string'&&actions.some(a=>rule.predicate![0]==='action:'+a));
 if(!reviewed.length)continue;
 const ids=reviewed.map(({index})=>record.id+'/rule:'+index);
 for(const action of actions)for(const selector of ['attack','athletics','acrobatics','medicine'] as const){
  const aliases=selector==='attack'?['check','attack','attack-roll']:['check','skill-check',selector];
  const relevant=reviewed.filter(({rule})=>[rule.selector].flat().some(s=>aliases.includes(s!))&&matchesAll(rule.predicate??[],['action:'+action]));
  const mods=relevant.filter(({rule})=>rule.key==='FlatModifier');
  const expected=typedSubtotal(mods.map(({rule})=>({type:rule.type!,value:rule.value!})));
  const result=resolveContextualFeatCheck(actor,action,selector,7);
  assert.equal(result.total,7+expected,record.id+' '+action+' '+selector);
  for(const {index} of mods)assert.equal(result.trace.filter(t=>t.modifier.source===JSON.stringify([actor.id,record.id,index])&&t.applied).length,1,record.id);
  for(const bad of [without,wrongBook,active])assert.equal(resolveContextualFeatCheck(bad,action,selector,7).total,7,record.id);
  if(resolveContextualFeatCheck(noBook,action,selector,7).total!==7)for(const {index} of mods)featIdentityGaps.add(record.id+'/rule:'+index);
  if(action==='aid'||action==='escape')for(const [i,degree] of degreeOrder.entries()){
   actionContexts++;
   const upgrades=relevant.filter(({rule})=>rule.key==='AdjustDegreeOfSuccess'&&rule.adjustment?.[degree]==='one-degree-better');
   const adjustment=inheritedActionCheckDegree(actor,action,selector,degree);
   assert.equal(adjustment.degree,degreeOrder[Math.min(3,i+(upgrades.length?1:0))],record.id+' '+action+' '+selector+' '+degree);
   assert.deepEqual(adjustment.matchingSources.sort(),upgrades.map(({index})=>JSON.stringify([actor.id,record.id+'/rule:'+index])).sort());
   for(const bad of [without,wrongBook,active])assert.equal(inheritedActionCheckDegree(bad,action,selector,degree).matchingSources.length,0);
   if(inheritedActionCheckDegree(noBook,action,selector,degree).matchingSources.length)for(const {index} of upgrades)featIdentityGaps.add(record.id+'/rule:'+index);
  }
 }
 for(const id of ids)addEvidence(id,'reviewed contextual/check feat catalog#'+id,'native contextual check/degree provider','native action selector, predicate and degree fixture');
 scopedChecks.push({id:record.id,scope:'inherited-feat-action-check',test:'tests/integration-source-evidence.test.ts',sourceFile:record.file,ruleIds:ids});
}
console.log('Native inherited feat evidence: '+featSaveContexts+' rolled-save contexts, '+actionContexts+' action-degree contexts; name-only fallback observations: '+featIdentityGaps.size);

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
// Published, non-area save spells: actual transaction through the existing
// guarded native resolver, with deterministic saves/damage and real resource
// payment. Area/focus spells stay at outcome-only scope until their route is
// independently exercised.
let castContexts=0,blockedCastRanks=0;
const multiTargetRanks:{id:string;rank:number}[]=[];
const blockedScopes:{id:string;scope:string;test:string;sourceFile:string;reason:string;variants?:number[]}[]=[];
// Cantrips are outside the ranked atomic direct-save route by design (reviewedAtomicDirectSaveSource
// rejects isCantrip); their save tables are covered by tests/rules-published-spell-outcomes.test.ts.
for(const record of spells.records.filter(s=>!s.area&&!s.focus&&s.baseRank>0)){
 const spell=resolveSpellEntry(record.name,record.baseRank,'arcane',Math.max(1,record.baseRank*2-1));
 assert.equal(spell.manualOnly,false,record.name);
 const testedRanks:number[]=[],rejectedRanks:number[]=[];
 for(let rank=Math.max(1,record.baseRank);rank<=3;rank++){
  // Heightened ranks that target several creatures (e.g. Fear 3rd: up to 5)
  // are outside this single-target route, like area spells. Their per-rank
  // outcome tables are asserted in tests/rules-published-spell-outcomes.test.ts.
  const heightened=heightenSpell(spell,rank);
  if(heightened.targetCount||heightened.targetType!=='singleEnemy'){
   assert.ok(heightened.saveOutcomes,record.name+' rank '+rank+' multi-target outcome table');
   multiTargetRanks.push({id:record.id,rank});
   continue;
  }
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',rank*2-1),name:'Source casting fixture'});
  const castStorageIdentity=encounterCheckpointIdentity('agent-d','spell-fixture','none',[sheet],[]);
  const castParty:CharacterSheet[]=[{...sheet,feats:[],spellcasters:[{name:'Source fixture caster',tradition:'arcane',castingType:'spontaneous',ability:'int',attackBonus:7,spellDC:17,slotsMax:{[rank]:1},slotsUsed:{},signatureSpells:[spell.name],spells:[spell]}]}];
  const castEncounter={...encounter,enemies:[instantiateCreature({compendiumId:wolf.id,id:'spell-target',spawnX:3,spawnY:1})]};
  const initialActors=initializeCombatants(castParty,castEncounter,[]);
  const hero=initialActors.find(c=>c.side==='pc')!;
  const wolfTarget=initialActors.find(c=>c.side==='enemy')!;
  const target={...wolfTarget,conditions:[],reactionAvailable:false,hasReactiveStrike:false,maxHp:200,currentHp:200,hasBravery:false,feats:[],immunities:[],resistances:[],weaknesses:[]};
  const selection={actorId:hero.id,optionKey:buildCastOptions(hero).find(o=>o.spell.name===record.name)!.key,rank:record.baseRank===0?0:rank,actionCost:2 as const};
  const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:hero.id};
  const data=record.ranks[String(rank) as keyof typeof record.ranks];
  assert.ok(data,record.name+' rank '+rank);
  const expectedDamage=('damageComponents' in data?data.damageComponents??[]:[]).reduce((n,c)=>{
   const dice=/^(\d+)d(\d+)$/.exec(c.formula);
   assert.ok(dice,c.formula);
   return n+Number(dice[1]); // deterministic minimum 1 per damage die
  },0);
  const probe=initialCombatantSnapshot([hero,target]);
  const probeRequest=directSaveSpellRequest('probe:'+record.id+':'+rank,selection,target.id);
  const availability=previewDirectSaveSpell(probe,probeRequest,geometry);
  if(!availability.allowed){
   // Current published definitions retain the generic resolved marker despite
   // their reviewed outcome table. Do not alter it to manufacture execution.
   const actual=buildCastOptions(hero).find(o=>o.key===selection.optionKey)!;
   assert.equal(actual.spell.ruleStatus,'resolved',record.name);
   assert.equal(actual.spell.manualOnly,false);
   assert.ok(actual.spell.saveOutcomes);
   assert.ok(availability.issues.some(x=>x.message==='Unsupported direct save spell definition'),JSON.stringify(availability));
   const rejected=executeDirectSaveSpell(probe,probeRequest,0,geometry,{next:()=>{throw Error('Rejected cast must not roll');}});
   assert.equal(rejected.status,'rejected');assert.equal(rejected.snapshot,probe);
   rejectedRanks.push(rank);blockedCastRanks++;
   continue;
  }
  for(const [i,degree] of degreeOrder.entries()){
   castContexts++;
   const defender={...target,saves:{...target.saves,[record.saveType]:17-10+[-10,-1,0,10][i]}};
   const initial=initialCombatantSnapshot([hero,defender]);
   const request=directSaveSpellRequest('published:'+record.id+':'+rank+':'+degree,selection,defender.id);
   const preview=previewDirectSaveSpell(initial,request,geometry);
   assert.ok(preview.allowed,record.name+' rank '+rank+' '+JSON.stringify(preview)+' '+JSON.stringify({hero:{id:hero.id,x:hero.x,y:hero.y,conditions:hero.conditions,actions:hero.actionsRemaining},defender:{id:defender.id,x:defender.x,y:defender.y,conditions:defender.conditions},selection,options:buildCastOptions(hero)}));
   let rolls=0;
   const result=executeDirectSaveSpell(initial,request,0,geometry,{next:()=>rolls++===0?.46:0});
   assert.equal(result.status,'completed',record.name+' '+JSON.stringify(result));
   const [caster,recipient]=result.snapshot.state;
   assert.equal(caster.actionsRemaining,1,record.name);
   assert.equal(caster.spellcasters?.[0].slotsUsed[rank],1,record.name);
   assert.equal(caster.attacksThisTurn,0);
   assert.equal(initial.state[0].actionsRemaining,3);
   assert.equal(initial.state[1].currentHp,200);
   const outcome:SpellSaveOutcome=data.saveOutcomes[degree] as SpellSaveOutcome;
   assert.equal(recipient.currentHp,200-Math.floor(expectedDamage*outcome.damageMultiplier),record.name+' '+degree);
   for(const condition of outcome.conditions){
    const actual=recipient.conditions.find(c=>c.name===condition.name);
    assert.ok(actual,record.name+' '+condition.name);
    assert.equal(actual.value,'value' in condition?condition.value:undefined);
    if('durationRounds' in condition)assert.equal(actual.durationRounds,condition.durationRounds);
    if('expiresOn' in condition)assert.equal(actual.expiresOnId,condition.expiresOn==='caster'?hero.id:recipient.id);
    if('expiresAt' in condition)assert.equal(actual.expiresAt,condition.expiresAt);
   }
   assert.equal(recipient.conditions.length,outcome.conditions.length,record.name+' '+degree);
   const receipt=result.snapshot.receipts[0];
   assert.equal(receipt.events.find(e=>e.type==='check.degree')?.data.degree,degree);
   assert.equal(receipt.changes.filter(c=>c.type==='spell.debit').length,1);
   assert.equal(receipt.changes.filter(c=>c.type==='spell.save-outcome').length,1);
   const checkpoint:EncounterCheckpoint={version:1,identity:castStorageIdentity,snapshot:result.snapshot,ownerId:hero.id,round:1,sequence:1,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
   const restored=decodeFixtureCheckpoint(JSON.stringify(checkpoint),castStorageIdentity,castParty,castEncounter,[]);
   assert.deepEqual(restored.snapshot,JSON.parse(JSON.stringify(result.snapshot)));
   const replay=executeDirectSaveSpell(restored.snapshot,request,0,geometry,{next:()=>{throw Error('Replayed cast must not roll');}});
   assert.equal(replay.status,'replayed');assert.deepEqual(replay.snapshot,restored.snapshot);
   const exhausted=executeDirectSaveSpell(restored.snapshot,{...request,id:request.id+':again'},1,geometry,{next:()=>{throw Error('Unavailable cast must not roll');}});
   assert.equal(exhausted.status,'rejected');assert.equal(exhausted.snapshot,restored.snapshot);
  }
  testedRanks.push(rank);
 }
 if(testedRanks.length)scopedChecks.push({id:record.id,scope:'published-direct-save-spell-transaction',test:'tests/integration-source-evidence.test.ts',sourceFile:record.file,variants:testedRanks});
 if(rejectedRanks.length)blockedScopes.push({id:record.id,scope:'published-direct-save-spell-transaction',test:'tests/integration-source-evidence.test.ts',sourceFile:record.file,reason:record.baseRank===0?'cantrip-or-multi-target-direct-cast-not-admitted':'published-resolved-marker-rejected-by-atomic-route',variants:rejectedRanks});
}
for(const id of new Set(multiTargetRanks.map(x=>x.id))){const r=spells.records.find(x=>x.id===id)!;scopedChecks.push({id,scope:'published-multi-target-save-outcome-only',test:'tests/rules-published-spell-outcomes.test.ts',sourceFile:r.file,variants:multiTargetRanks.filter(x=>x.id===id).map(x=>x.rank)});}
console.log('Published direct-save spell transaction evidence: '+castContexts+' completed rank/degree cases; '+blockedCastRanks+' rank routes rejected by production guard.');

// Independent real-builder journeys only export after every assertion passes.
// Keep scope distinct from the synthetic caster/outcome fixtures above.
const {publishedPreparedSpellChecks}=await import('./integration-published-prepared-spells');
const {publishedStrikeChecks,publishedStrikeBlockers}=await import('./integration-published-strikes');
const {overlapSpellCheck}=await import('./integration-overlapping-spells');
const {wornOverlapChecks,wornOverlapBlockers}=await import('./integration-worn-statistic-ownership');
for(const check of [...publishedPreparedSpellChecks,...publishedStrikeChecks,overlapSpellCheck,...wornOverlapChecks]){
 assert.equal(archive.docs.get(check.id)?.file,check.sourceFile);
 scopedChecks.push(check);
}
for(const blocker of [...publishedStrikeBlockers,...wornOverlapBlockers]){
 assert.equal(archive.docs.get(blocker.id)?.file,blocker.sourceFile);
 blockedScopes.push(blocker);
}
const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
assert.equal(execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'}).trim(),'','Evidence requires clean tracked sources');
const artifact={schemaVersion:1,revision:archive.manifest.revision,commit,entries:[],rules:[...evidence.values()].sort((a,b)=>a.id.localeCompare(b.id)),handlers:[],blockedScopes,observations:[...(ownershipGaps.length?[{code:'monster-copied-source-id',scope:'monster-effect-save-resolution',ruleIds:ownershipGaps.sort(),test:'tests/integration-source-evidence.test.ts',detail:'Copied exact ability source ID accepted on an unrelated instantiated creature; owner-root identity not independently checked by the save adapter.'}]:[]),...(monsterCheckpointGaps.length?[{code:'monster-checkpoint-foreign-source-id',scope:'monster-effect-save-resolution',ruleIds:monsterCheckpointGaps.sort(),test:'tests/integration-source-evidence.test.ts',detail:'Foreign embedded monster ability source survives native checkpoint decode and contributes to a rolled save.'}]:[]),...(wornSaveOwnershipGaps.size?[{code:'worn-copied-source-id',scope:'worn-effect-save-resolution',ruleIds:[...wornSaveOwnershipGaps].sort(),test:'tests/integration-source-evidence.test.ts',detail:'Copied persisted worn save source ID is accepted on a combatant without the corresponding equipped item.'}]:[]),...(wornCheckpointGaps.size?[{code:'worn-checkpoint-unowned-source-id',scope:'worn-effect-save-resolution',ruleIds:[...wornCheckpointGaps].sort(),test:'tests/integration-source-evidence.test.ts',detail:'Unowned worn item projection survives native checkpoint decode and contributes to a rolled save.'}]:[])],scopedChecks:scopedChecks.sort((a,b)=>a.id.localeCompare(b.id)||a.scope.localeCompare(b.scope))};
const out=process.argv[2];
if(out)writeFileSync(out,JSON.stringify(artifact,null,2)+'\n',{flag:'wx'});
console.log('Source evidence emitted only after all scoped native assertions passed; no whole-entry or RAW certification.');
