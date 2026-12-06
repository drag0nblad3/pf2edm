import assert from 'node:assert/strict';
import type {CharacterSheet,Combatant,CombatEncounterData,SaveKey} from '../src/types/pf2e';
import catalog from '../src/data/compendium/runtime-worn-save-rules.json';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {setWornItemRule,expectedWornSaveAcquisitions,expectedEncounterWornSkills} from '../src/lib/rules/imports/wornItemModifiers';
import {initializeCombatants,resolveRolledEffectSave,getEffectiveSave} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,saveEncounterCheckpoint,loadEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Worn source ownership'});
const keys=['fortitude','reflex','will'] as const;
const encounter={id:'worn-source-ownership',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const spawn=(sheet:CharacterSheet)=>initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
const identity='worn-source-ownership';
function checkpoint(actor:Combatant):EncounterCheckpoint{
 return {version:1,identity,snapshot:initialCombatantSnapshot([actor]),ownerId:actor.id,round:1,sequence:0,presentedReceipts:0,
 lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
}
const decode=(actor:Combatant,sheet:CharacterSheet)=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actor)),identity,new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet])).snapshot.state[0];
type Term=string|{or:Term[]}|{and:Term[]};
const tags=(p:Term):string[]=>typeof p==='string'?[p.replace(/^item:trait:/,'')]:('or'in p?p.or:p.and).flatMap(tags);
const match=(p:Term,traits:readonly string[]):boolean=>typeof p==='string'?traits.includes(tags(p)[0]):'or'in p?p.or.some(t=>match(t,traits)):p.and.every(t=>match(t,traits));
let contexts=0,foreign=0;
for(const item of catalog.records){
 for(const tier of [0,1,2,3] as const){
  const sheet:CharacterSheet={...base,equipment:[item.name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:tier,
    saves:{fortitude:base.saves.fortitude+tier,reflex:base.saves.reflex+tier,will:base.saves.will+tier},wornItemRules:[]};
  const equipped=setWornItemRule(sheet,item.id,true);
  const actor=spawn(equipped),unownedSheet={...equipped,equipment:[]},unowned=spawn(unownedSheet);
  const state=actor.wornSaveState!,stamp=actor.wornSaveAcquisition!;
  assert.deepEqual(state.sourceIds,[item.id]);assert.deepEqual(stamp.sourceIds,[item.id]);
  const restored=decode(actor,equipped);
  const allTags=[...new Set(item.saveModifiers.flatMap(m=>(m.predicate as Term[]).flatMap(tags)))].sort();
  assert.ok(allTags.length<=10);
  const traitSets=Array.from({length:2**allTags.length},(_,i)=>allTags.filter((_,j)=>i&(1<<j)));
  const hasSource=(actor:Combatant,save:SaveKey,traits:string[])=>resolveRolledEffectSave(actor,save,10,20,traits).trace.some(t=>t.modifier.source.startsWith(item.id+'/rule:'));
  for(const save of keys)for(const traits of traitSets){
   contexts++;
   const expected=item.saveModifiers.filter(m=>(m.selectors.includes(save)||m.selectors.includes('saving-throw'))&&(m.predicate as Term[]).every(t=>match(t,traits)));
   assert.equal(hasSource(actor,save,traits),expected.length>0);
   assert.equal(hasSource(restored,save,traits),expected.length>0);
   assert.equal(resolveRolledEffectSave(restored,save,10,20,traits).total,resolveRolledEffectSave(actor,save,10,20,traits).total);
   const forged={...unowned,wornSaveState:state};
   assert.equal(hasSource(forged,save,traits),false);
   assert.equal(resolveRolledEffectSave(forged,save,10,20,traits).total,unownedSheet.saves[save]);
   assert.equal(hasSource({...actor,wornSaveAcquisition:undefined},save,traits),false);
   assert.equal(getEffectiveSave({...actor,wornSaveAcquisition:undefined},save),sheet.saves[save]);
   assert.equal(hasSource({...actor,wornSaveAcquisition:{...stamp,revision:'stale'}},save,traits),false);
   assert.equal(hasSource({...actor,wornSaveState:{...state,resilient:((tier+1)%4) as 0|1|2|3}},save,traits),false);
  }
  assert.throws(()=>decode({...unowned,wornSaveState:state},unownedSheet),/Invalid or stale worn save acquisition/);
  assert.throws(()=>decode({...unowned,wornSaveState:state,wornSaveAcquisition:stamp},unownedSheet),/differs from character sheet/);
  assert.throws(()=>decode({...actor,wornSaveAcquisition:{...stamp,revision:'stale'}},equipped),/stale/);
  assert.throws(()=>decode({...actor,sourceCharacterId:'other'},equipped),/stale/);
  const changedTier={...equipped,armorResilient:((tier+1)%4) as 0|1|2|3};
  assert.throws(()=>decode(actor,changedTier),/differs from character sheet/);
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actor)),identity,new Map()),/authoritative character sheet/);
  const legacy=decode({...actor,wornSaveAcquisition:undefined},equipped);
  assert.equal(getEffectiveSave(legacy,'will'),sheet.saves.will);
  const copy={...unowned,wornSaveState:state,wornSaveAcquisition:undefined};
  const legacyCopied=decode(copy,unownedSheet);
  assert.equal(hasSource(legacyCopied,'will',allTags),false);
  foreign++;
  const valid=checkpoint(actor),trusted=expectedWornSaveAcquisitions([equipped]);
  const withWorking=(working:Combatant)=>({...valid,snapshot:{...valid.snapshot,pending:{workingState:[working]}}});
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(withWorking({...actor,wornSaveAcquisition:undefined})),identity,new Map(),trusted,expectedEncounterWornSkills([equipped])),/changed during pending transaction/);
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(withWorking({...actor,wornSaveState:{...state,sourceIds:[]}})),identity,new Map(),trusted,expectedEncounterWornSkills([equipped])),/Invalid or stale/);
 }
}
assert.equal(foreign,catalog.records.length*4);
console.log('Worn save ownership: '+catalog.records.length+' sources, '+contexts+' selector/trait/rune contexts, '+foreign+' checkpoint acquisition cases passed.');
