// Independent low-level common equipment acquisition from a known unbaked
// imported stat base. Loot is explicitly placed in inventory; this does not
// certify merchant purchase, magic item activations, or all item mechanics.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants,resolveCombatSkillCheck} from '../src/lib/combatEngine';
import {setWornItemRule} from '../src/lib/rules/imports/wornItemModifiers';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {decodeFixtureCheckpoint} from './integration-checkpoint-authority';
import type {CharacterSheet,CombatEncounterData,Combatant} from '../src/types/pf2e';

const items=[
 {id:'equipment:2gYZiUw9yjtb0yJY',name:'Demon Mask',file:'equipment/demon-mask.json',selector:'intimidation',usage:'wornmask'},
 {id:'equipment:58mczRPEMWRcBrYK',name:"Killer's Belt",file:'equipment/killers-belt.json',selector:'intimidation',usage:'wornbelt'},
 {id:'equipment:NUEwFlFb7RJnLD4w',name:'Mask of Mercy',file:'equipment/mask-of-mercy.json',selector:'medicine',usage:'wornmask'}
] as const;
const [mask,belt,mercy]=items;
const rawRoot=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const manifest=JSON.parse(readFileSync(rawRoot+'manifest.json','utf8'));
assert.equal(manifest.revision,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
const raw=readSourcePacks(rawRoot,manifest,['equipment']);
for(const item of items){
 const r=raw.find(r=>r.id===item.id);
 assert.ok(r,item.id);
 assert.equal(r.name,item.name);
 assert.equal(r.file,item.file);
 assert.equal(r.system.level.value,4);
 assert.equal(r.system.traits.rarity,'common');
 assert.ok(r.system.traits.value.includes('invested'));
 assert.equal(r.system.usage.value,item.usage);
 assert.deepEqual(r.system.rules,[{key:'FlatModifier',selector:item.selector,type:'item',value:1}]);
}
const draft=createRecommendedDraft('Fighter',4);
const built=buildCharacterSheetFromDraft({...draft,name:'Worn source fixture',attachCompanion:false});
const base={...built,passiveItemBase:'pathbuilder-skill-perception-v1' as const,wornItemRules:[]} as CharacterSheet;
const unbaked=JSON.stringify(base);
const owned={...base,equipment:[...base.equipment,...items.map(i=>i.name)]};
const encounter:CombatEncounterData={id:'g-worn-statistic',title:'Worn source verification',subtitle:'Verification',description:'Explicit common item inventory and active investments',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
const spawn=(sheet:CharacterSheet)=>initializeCombatants([JSON.parse(JSON.stringify(sheet))],encounter,[]).find(c=>c.side==='pc')!;
const naked=spawn(base),nativeInt=naked.skills.intimidation,nativeMed=naked.skills.medicine;
assert.ok(typeof nativeInt==='number'&&typeof nativeMed==='number','Fixture must have both native skill statistics');
const withMask=setWornItemRule(owned,mask.id,true);
const withBoth=setWornItemRule(withMask,belt.id,true);
assert.deepEqual(withBoth.wornItemRules?.map(x=>x.sourceId).sort(),[mask.id,belt.id].sort());
const active=spawn(withBoth);
const native=resolveCombatSkillCheck(active,'intimidation');
assert.equal(native.base,nativeInt);
assert.equal(native.total,nativeInt+1,'Two equal item bonuses do not stack');
assert.equal(active.skills.intimidation,nativeInt+1);
const sourceRows=native.trace.filter(t=>[mask.id+'/rule:0',belt.id+'/rule:0'].includes(t.modifier.source));
assert.equal(sourceRows.length,2);
assert.equal(sourceRows.filter(t=>t.applied).length,1);
assert.equal(resolveCombatSkillCheck(active,'intimidation',[{source:'fixture:greater-item',type:'item',value:2}]).total,nativeInt+2);
assert.equal(resolveCombatSkillCheck(active,'intimidation',[{source:'fixture:status',type:'status',value:1},{source:'fixture:circumstance',type:'circumstance',value:2}]).total,nativeInt+4);
assert.equal(resolveCombatSkillCheck(active,'medicine').total,nativeMed);
assert.equal(spawn(withBoth).skills.intimidation,active.skills.intimidation,'Repeated spawn must derive from unmodified sheet');
assert.equal(JSON.stringify(base),unbaked);
assert.equal(withBoth.skills.intimidation.modifier,base.skills.intimidation.modifier);

const beltOnly=setWornItemRule(withBoth,mask.id,false);
const maskOnly=setWornItemRule(withBoth,belt.id,false);
for(const sheet of [beltOnly,maskOnly])assert.equal(resolveCombatSkillCheck(spawn(sheet),'intimidation').total,nativeInt+1);
assert.equal(resolveCombatSkillCheck(spawn(setWornItemRule(beltOnly,belt.id,false)),'intimidation').total,nativeInt);
const replacement=setWornItemRule(withBoth,mercy.id,true);
assert.deepEqual(replacement.wornItemRules?.map(x=>x.sourceId).sort(),[belt.id,mercy.id].sort());
const switched=spawn(replacement);
assert.equal(resolveCombatSkillCheck(switched,'intimidation').total,nativeInt+1);
assert.equal(resolveCombatSkillCheck(switched,'medicine').total,nativeMed+1);
assert.equal(resolveCombatSkillCheck(spawn(setWornItemRule(replacement,belt.id,false)),'intimidation').total,nativeInt);
for(const sheet of [{...withBoth,equipment:base.equipment},{...withBoth,wornItemRules:withBoth.wornItemRules?.map(x=>({...x,invested:false}))}]){
 assert.equal(resolveCombatSkillCheck(spawn(sheet),'intimidation').total,nativeInt);
}
assert.equal(setWornItemRule(base,mask.id,true),base,'Unowned item must not activate');

const identity=encounterCheckpointIdentity('worker-g',encounter.id,'none',[withBoth],[]);
function checkpoint(actor:Combatant):EncounterCheckpoint{
 return {version:1,identity,snapshot:initialCombatantSnapshot([actor]),ownerId:actor.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
}
const restored=decodeFixtureCheckpoint(JSON.stringify(checkpoint(active)),identity,[withBoth],encounter,[]);
assert.equal(resolveCombatSkillCheck(restored.snapshot.state[0],'intimidation').total,nativeInt+1);
// No legitimate equipment in authoritative sheet; copying a previously valid
// projected subtotal and its catalog IDs cannot establish possession.
const forged={...naked,skills:{...naked.skills,intimidation:active.skills.intimidation},wornSkillState:active.wornSkillState};
const decode=(actor:Combatant,sheet:CharacterSheet)=>decodeFixtureCheckpoint(JSON.stringify(checkpoint(actor)),identity,[sheet],encounter,[]);
assert.throws(()=>decode(forged,base),/Ordinary worn skill ownership/);
assert.throws(()=>decode(active,beltOnly),/Ordinary worn skill ownership/);
assert.throws(()=>decode({...active,wornSkillState:undefined},withBoth),/Ordinary worn skill ownership/);
assert.throws(()=>decode({...active,wornSkillState:{...active.wornSkillState!,revision:'stale'}},withBoth),/Ordinary worn skill ownership/);
assert.throws(()=>decode({...active,wornSkillState:{...active.wornSkillState!,sourceIds:[mask.id,mask.id]}},withBoth),/Ordinary worn skill ownership/);
assert.throws(()=>decode({...active,wornSkillState:{...active.wornSkillState!,included:{...active.wornSkillState!.included,intimidation:2}}},withBoth),/Ordinary worn skill ownership/);
assert.throws(()=>decode({...active,skills:{...active.skills,intimidation:nativeInt+2}},withBoth),/projected statistics/);
assert.throws(()=>decode({...naked,skills:{...naked.skills,intimidation:nativeInt+1}},base),/projected statistics/);
const valid=checkpoint(active);
const working={...active,wornSkillState:{...active.wornSkillState!,sourceIds:[mask.id]}};
const pending={...valid,snapshot:{...valid.snapshot,pending:{workingState:[working]}}};
assert.throws(()=>decodeFixtureCheckpoint(JSON.stringify(pending),identity,[withBoth],encounter,[]),/Ordinary worn skill ownership/);
console.log('Independent worn statistic overlap, investment removal, slot replacement, fresh projection and foreign checkpoint rejection passed');
const test='tests/integration-worn-statistic-ownership.ts';
export const wornOverlapChecks=items.map(i=>({id:i.id,sourceFile:i.file,scope:'native-worn-statistic-overlap-and-reprojection',test,ruleIds:[i.id+'/rule:0']}));
export const wornOverlapBlockers: Array<{id:string;sourceFile:string;scope:string;test:string;reason:string}>=[];
