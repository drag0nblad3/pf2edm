import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack } from '../src/types/pf2e';
import { resolveContextualFeatCheck } from '../src/lib/rules/imports/runtimeModifiers';
import { inheritedEffectSaveModifiers,inheritedEffectSaveDegree } from '../src/lib/rules/imports/inheritedCheckEffects';
import { resolveEffectSave,getEffectiveSave } from '../src/lib/combatEngine';
const pc={id:'hero',side:'pc',saves:{fortitude:7,reflex:6,will:5},conditions:[],feats:[]} as unknown as Combatant;
// The production acquisition boundary preserves source ID. Renaming an owned
 // feat is harmless; matching its display name alone is not ownership.
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import { getEffectiveAC,getEffectiveAttackBonus } from '../src/lib/rules/combat/statistics';
import { RuleRegistry } from '../src/lib/rules/core/ruleRegistry';
import ownedCatalog from '../src/data/compendium/runtime-owned-statistic-rules.json';
import { collectFeatModifiers,ownedAttackTargetOffGuard } from '../src/lib/rules/imports/runtimeModifiers';
const ownedWell=classifyImportedFeat('Well-Versed','Class',1);
const ownedDread=classifyImportedFeat('Dread Striker','Class',4);
const ownedRage=classifyImportedFeat('Barbarian Dedication','Archetype',2);
const waxed=classifyImportedFeat('Waxed Feathers','Ancestry',1);
assert.equal(ownedWell.publishedFeatSourceId,'feats:iX5HEqRImhKzfPR2');
assert.equal(ownedDread.publishedFeatSourceId,'feats:9SYnbjFgyucjhN5e');
assert.equal(ownedRage.publishedFeatSourceId,'feats:WVU0c8rgcpGSRqSi');
assert.equal(waxed.publishedFeatSourceId,'feats:BRGdj5leyVFRHEUM');
const ownedActor={...pc,level:5,feats:[{...ownedWell,name:'Renamed owned feat'},waxed]} as Combatant;
assert.equal(resolveEffectSave(ownedActor,'will',['auditory','sonic']).total,6);
assert.equal(resolveEffectSave(ownedActor,'will',['water']).total,6);
assert.equal(resolveEffectSave(ownedActor,'will',['fire']).total,5);
assert.equal(getEffectiveSave(ownedActor,'will'),5);
assert.equal(resolveEffectSave({...ownedActor,feats:[{...ownedWell,publishedFeatSourceId:undefined}]},'will',['sonic']).total,5);
assert.equal(resolveEffectSave({...ownedActor,feats:[{...ownedWell,publishedFeatSourceId:'feats:bogus'}]},'will',['sonic']).total,5);
assert.equal(resolveEffectSave({...ownedActor,feats:[ownedWell,{...ownedWell,id:'second-grant'}]},'will',['sonic']).total,6);
assert.equal(inheritedEffectSaveModifiers({...ownedActor,feats:[ownedWell,{...ownedWell,id:'second-grant'}]},'will',['sonic']).candidates.length,1);
assert.equal(resolveEffectSave(ownedActor,'will',['sonic','water'],[{source:'larger',type:'circumstance',value:2},{source:'status',type:'status',value:1}]).total,8);

// Each newly admitted save clause must pass the real statistic path, not
// merely translate to a candidate. The same generic engine serves every row.
for(const [name,level,save,traits,expected] of [
 ['Waxed Feathers',1,'reflex',['water'],1],
 ['Animalistic Resistance',5,'fortitude',['disease'],2],
 ['Animalistic Resistance',5,'will',['poison'],2],
 ['Aegis of the Dissolution',1,'will',['darkness'],1],
 ['Aegis of the Dissolution',1,'reflex',['shadow'],1],
 ['Noble Resolve',5,'will',['mental'],1],
 ['Noble Resolve',5,'fortitude',['mental'],0],
 ["Tangle-Tongue's Wit",1,'will',['linguistic'],2],
] as const){
 const feat=classifyImportedFeat(name,'Ancestry',level);
 assert.ok(feat.publishedFeatSourceId,name);
 const actor={...pc,level,feats:[feat]};
 const result=resolveEffectSave(actor,save,traits);
 assert.equal(result.total,pc.saves[save]+expected,name+' matching selector/traits');
 assert.equal(result.trace.filter(t=>t.applied&&t.modifier.source===JSON.stringify([actor.id,feat.publishedFeatSourceId,0])).length,expected?1:0,name+' exact occurrence');
 assert.equal(resolveEffectSave(actor,save,['force']).total,pc.saves[save],name+' predicate miss');
 assert.equal(resolveEffectSave({...actor,feats:[]},save,traits).total,pc.saves[save],name+' unowned');
 assert.equal(getEffectiveSave(actor,save),pc.saves[save],name+' static save');
}
const linked={...ownedWell,publishedFeatSourceId:undefined,sourceLink:{
 documentId:'feats:iX5HEqRImhKzfPR2',revision:ownedCatalog.revision,
 acquisitionId:'fixture:acquisition',fingerprint:'fixture:fingerprint',selectionKey:'fixture:selection'
}};
assert.equal(resolveEffectSave({...ownedActor,feats:[linked]},'will',['sonic']).total,6);
assert.equal(resolveEffectSave({...ownedActor,feats:[{...linked,sourceLink:{...linked.sourceLink,revision:'0'.repeat(40)}}]},'will',['sonic']).total,5);
assert.equal(resolveEffectSave({...ownedActor,feats:[{...linked,publishedFeatSourceId:'feats:bogus'}]},'will',['sonic']).total,5);
assert.equal(resolveEffectSave({...ownedActor,level:0,feats:[ownedWell]},'will',['sonic']).total,5);

// The archive's passive Rage predicate is projected by the shared save scope,
// not a dedicated Draconic Arrogance modifier or a permanent sheet bonus.
const arrogance=classifyImportedFeat('Draconic Arrogance','Class',1);
assert.equal(arrogance.publishedFeatSourceId,'feats:EOmTf95t03y4IGdp');
const dragon={...pc,level:1,className:'Barbarian',playerSubclass:'Dragon Instinct',feats:[arrogance],conditions:[{name:'Raging' as const}]};
for(const save of ['fortitude','reflex','will'] as const){
 assert.equal(resolveEffectSave(dragon,save,['emotion']).total,pc.saves[save]+2);
 assert.equal(resolveEffectSave(dragon,save,['emotion'],[{source:'other status',type:'status',value:1}]).total,pc.saves[save]+2);
 assert.equal(resolveEffectSave(dragon,save,['mental']).total,pc.saves[save]);
 assert.equal(resolveEffectSave({...dragon,conditions:[]},save,['emotion']).total,pc.saves[save]);
 assert.equal(resolveEffectSave({...dragon,feats:[]},save,['emotion']).total,pc.saves[save]);
 assert.equal(getEffectiveSave(dragon,save),pc.saves[save]);
}
// No duplicate legacy contribution; an illegal choice or conflicting source
// cannot acquire the feat merely by copying its display label.
assert.equal(resolveEffectSave(dragon,'will',['emotion']).trace.filter(t=>t.modifier.value===2&&t.modifier.type==='status').length,1);
assert.equal(resolveEffectSave({...dragon,playerSubclass:'Fury Instinct'},'will',['emotion']).total,5);
assert.equal(resolveEffectSave({...dragon,className:'Fighter'},'will',['emotion']).total,5);
assert.equal(resolveEffectSave({...dragon,feats:[{...arrogance,id:'legacy-dragon',publishedFeatSourceId:undefined,sourceLink:undefined}]},'will',['emotion']).total,7);
assert.equal(resolveEffectSave({...dragon,feats:[{...arrogance,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}]},'will',['emotion']).total,5);
const basicWeapon={id:'test-sword',name:'Sword',attackBonus:10,damageDice:1,damageDie:8,damageBonus:0,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as unknown as WeaponAttack;
const fighter={...ownedActor,name:'Attacker',className:'Rogue',x:0,y:0,zFt:0,weapons:[basicWeapon],attacksThisTurn:0,ac:15,conditions:[],feats:[ownedDread]} as Combatant;
const frightened={...fighter,id:'foe',name:'Foe',side:'enemy' as const,className:undefined,x:1,feats:[],conditions:[{name:'Frightened' as const,value:1}]};
const bare={...fighter,feats:[]};
const acAgainst=(attacker:Combatant,target:Combatant)=>getEffectiveAC(target,attacker,[attacker,target],new Map(),{ranged:false});
assert.equal(acAgainst(fighter,frightened).isOffGuard,true);
assert.equal(acAgainst(fighter,frightened).ac,acAgainst(bare,frightened).ac-2);
assert.equal(acAgainst(fighter,{...frightened,conditions:[]}).isOffGuard,false);
assert.equal(acAgainst({...fighter,feats:[{...ownedDread,publishedFeatSourceId:undefined}]},frightened).isOffGuard,false);
assert.equal(acAgainst({...fighter,feats:[ownedDread,{...ownedDread,id:'duplicate'}]},frightened).ac,acAgainst(fighter,frightened).ac);
assert.equal(ownedAttackTargetOffGuard(fighter,fighter.id,new Set(['frightened'])),false);
const rage={...fighter,className:'Fighter',feats:[ownedRage],conditions:[{name:'Raging' as const}]};
assert.equal(getEffectiveAC(rage,null,[rage],new Map()).ac,14);
assert.equal(getEffectiveAC({...rage,conditions:[]},null,[rage],new Map()).ac,15);
assert.equal(getEffectiveAC({...rage,feats:[]},null,[rage],new Map()).ac,15);
assert.equal(getEffectiveAC({...rage,feats:[ownedRage,{...ownedRage,id:'duplicate'}]},null,[rage],new Map()).ac,14);
const aid={...fighter,feats:[classifyImportedFeat('Reliable Squire','Class',2)]};
assert.equal(getEffectiveAttackBonus(aid,basicWeapon,frightened).bonus,getEffectiveAttackBonus(bare,basicWeapon,frightened).bonus);
assert.equal(resolveContextualFeatCheck(aid,'aid','attack',7).total,9);

const source={id:'test:source',kind:'feat' as const,name:'Test'};
const element={id:'test:occurrence',type:'FlatModifier',source,data:{selector:'will',type:'circumstance',value:1}};
const context={actorId:'hero',targetIds:[],actionId:'stat:will',source,traits:{},options:[],facts:{}};
const collected=new RuleRegistry().collect([element,element],context);
assert.equal(collected.modifiers.length,1);
assert.equal(collected.issues[0].code,'duplicate-element');
const conflicting={...element,data:{...element.data,value:-2}};
const unrelated={...element,id:'test:independent'};
for(const copies of [[element,conflicting],[conflicting,element]]){
 const result=new RuleRegistry().collect([...copies,unrelated],context);
 assert.deepEqual(result.modifiers.map(m=>m.id),[unrelated.id]);
 assert.equal(result.issues[0].code,'conflicting-element');
}
assert.equal(new RuleRegistry().collect([element,{...element,type:''}],context).modifiers.length,0);
assert.equal(new RuleRegistry().collect([element,{...element,data:{value:1,type:'circumstance',selector:'will'}}],context).modifiers.length,1);

const direct=collectFeatModifiers({id:'hero',feats:[ownedDread,ownedDread]},{
 selector:'ac',baseIncludesFeatModifiers:false,options:new Map([['target:condition:frightened','target:condition:frightened']]),
 activeOptions:['target:condition:frightened'],requireCompendiumId:true,ephemeralTargetId:'foe'
},ownedCatalog);
assert.equal(direct.modifiers.length,1);
assert.equal(direct.modifiers[0].value,-2);
assert.equal(direct.issues.length,0);
console.log('Owned production statistic elements: source acquisition, predicates, duplicates, stacking, AC, save and attack scope passed.');

import degreeCatalog from '../src/data/compendium/runtime-check-feat-rules.json';
// Registry degree collection must use acquisition identity, not the display label.
const degreeRecord=degreeCatalog.records.find(r=>r.name==='Undaunted')!;
const exactDegreeOwner={id:'hero',feats:[{id:'fixture:undaunted',name:degreeRecord.name,level:1,actions:'passive' as const,publishedFeatSourceId:degreeRecord.id}]};
const renamedDegreeOwner={...exactDegreeOwner,feats:exactDegreeOwner.feats!.map(f=>({...f,name:'Renamed'}))};
assert.equal(inheritedEffectSaveDegree(renamedDegreeOwner,'will','success',['emotion']).degree,'criticalSuccess');
for(const feats of [[],exactDegreeOwner.feats!.map(f=>({...f,publishedFeatSourceId:undefined})),
 exactDegreeOwner.feats!.map(f=>({...f,publishedFeatSourceId:'feats:unknown'})),
 exactDegreeOwner.feats!.map(f=>({...f,actions:1 as const}))]){
 assert.equal(inheritedEffectSaveDegree({...exactDegreeOwner,feats},'will','success',['emotion']).degree,'success');
}
assert.equal(inheritedEffectSaveDegree({...exactDegreeOwner,level:0},'will','success',['emotion']).degree,'success');
assert.equal(inheritedEffectSaveDegree(renamedDegreeOwner,'will','success',['fear']).degree,'success');


// Exact pinned toggle rows exercise the same registry and FlatModifier
// adapter, but are not yet wired to live reaction or activity windows.
import toggleCatalog from '../src/data/compendium/runtime-feat-rules.json';
const toggleCases=[
 {name:'Nimble Dodge',id:'feats:dNH8OHEvx3vI9NBQ',actions:'reaction' as const,selector:'ac' as const,domain:'ac',raw:'nimble-dodge',amount:2},
 {name:'Double Slice',id:'feats:onde0SxLoxLBTnvm',actions:2 as const,selector:'attack' as const,domain:'melee-strike-attack-roll',raw:'double-slice-second',amount:-2},
];
for(const t of toggleCases){
 const feat={id:'acquired:'+t.id,name:t.name,level:1,actions:t.actions,publishedFeatSourceId:t.id};
 const activation='window:'+t.raw;
 const binding={selector:t.selector,baseIncludesFeatModifiers:false,requireCompendiumId:true,
   options:new Map([['item:trait:agile','weapon:agile']]),activeOptions:[activation],
   sourceSelectors:[t.domain],ruleIds:new Set([t.id+'/rule:0',t.id+'/rule:1']),
   scopedRollOptions:new Map([[t.id+'/rule:0',{rawOption:t.raw,activationOption:activation}]])};
 const owner={id:'hero',level:1,feats:[feat]};
 const active=collectFeatModifiers(owner,binding,toggleCatalog);
 assert.deepEqual(active.issues,[],t.name);
 assert.deepEqual(active.modifiers.map(m=>m.value),[t.amount],t.name);
 assert.equal(collectFeatModifiers(owner,{...binding,activeOptions:[]},toggleCatalog).modifiers.length,0);
 assert.equal(collectFeatModifiers(owner,{...binding,activeOptions:['owned-option:'+t.raw]},toggleCatalog).modifiers.length,0);
 assert.equal(collectFeatModifiers({...owner,feats:[]},binding,toggleCatalog).modifiers.length,0);
 assert.equal(collectFeatModifiers({...owner,feats:[{...feat,publishedFeatSourceId:undefined}]},binding,toggleCatalog).modifiers.length,0);
 assert.equal(collectFeatModifiers({...owner,feats:[feat,{...feat,id:'duplicate'}]},binding,toggleCatalog).modifiers.length,1);
 if(t.selector==='attack')assert.equal(collectFeatModifiers(owner,{...binding,activeOptions:[activation,'weapon:agile']},toggleCatalog).modifiers.length,0);
}
const producer={id:'test:option',type:'RollOption',source,predicate:{option:'window:accepted'},
 data:{selector:'will',option:'owned-option:test'}};
const consumer={...element,predicate:{option:'owned-option:test'}};
const scope={...context,roll:{id:'test:roll',kind:'save' as const,selector:'will',subjectId:'hero'}};
const registry=new RuleRegistry();
const produced=registry.collect([consumer,producer],{...scope,options:['window:accepted']});
assert.deepEqual(produced.issues,[]);
assert.equal(produced.modifiers.length,1);
assert.equal(produced.rollOptions[0].source.id,source.id);
const disputedOption=registry.collect([consumer,producer,{...producer,data:{...producer.data,option:'owned-option:other'}}],{...scope,options:['window:accepted']},['owned-option:test','owned-option:other']);
assert.equal(disputedOption.rollOptions.length,0);
assert.equal(disputedOption.modifiers.length,0);
assert.ok(disputedOption.issues.some(i=>i.code==='conflicting-element'));

assert.equal(registry.collect([consumer,producer],{...scope,options:['owned-option:test']}).modifiers.length,0);
const cycle=registry.collect([consumer,{...producer,predicate:{not:{option:'owned-option:test'}}}],scope);
assert.equal(cycle.modifiers.length,0);
assert.equal(cycle.issues[0].code,'option-cycle');
assert.equal(registry.collect([consumer,producer],{...scope,roll:{...scope.roll,subjectId:'other'},options:['window:accepted']}).modifiers.length,0);


// DamageDice contributes typed terms to the same native rider settlement.
// Test the actual imported path and a distinct ordinary/precision term.
import {collectStrikeDamageRiders,settleStrikeDamageRiders} from '../src/lib/rules/imports/strikeDamageRiders';
const damageScope={...scope,roll:{id:'damage',kind:'damage' as const,selector:'strike-damage',subjectId:'hero'}};
const damageElement={id:'test:dice',type:'DamageDice',source,data:{selector:'strike-damage',count:1,sides:6,type:'fire',category:'ordinary',criticalOnly:false}};
const damageCollected=registry.collect([damageElement],damageScope);
assert.deepEqual(damageCollected.issues,[]);
assert.equal(settleStrikeDamageRiders(damageCollected.damageDice,true,()=>3,'slashing').packets[0].amount,6);
assert.equal(registry.collect([damageElement],scope).damageDice.length,0);
assert.equal(registry.collect([{...damageElement,data:{...damageElement.data,count:0}}],damageScope).issues.length,1);
assert.equal(registry.collect([{...damageElement,predicate:{option:'absent'}}],damageScope).damageDice.length,0);
assert.equal(registry.collect([damageElement,damageElement],damageScope).damageDice.length,1);
const bleedOwner={...fighter,level:5,feats:[classifyImportedFeat('Bloody Blows','Ancestry',5)]};
const fist={...basicWeapon,traits:['unarmed']};
const bleed=collectStrikeDamageRiders(bleedOwner,frightened,fist,[bleedOwner,frightened],{critical:true,offGuard:false});
assert.deepEqual(bleed.issues,[]);
assert.equal(bleed.riders.length,1);
assert.deepEqual(settleStrikeDamageRiders(bleed.riders,true,()=>{throw Error('Persistent dice must not roll now');},fist.damageType).persistent,[{formula:'1d4',type:'bleed',category:'persistent'}]);
assert.equal(collectStrikeDamageRiders(bleedOwner,frightened,fist,[bleedOwner,frightened],{critical:false,offGuard:false}).riders.length,0);
assert.equal(collectStrikeDamageRiders(bleedOwner,frightened,{...fist,traits:['unarmed','nonlethal']},[bleedOwner,frightened],{critical:true,offGuard:false}).riders.length,0);


// Resistance/Weakness use the native mitigation kernel, not a second pass.
import {mitigateDamage} from '../src/lib/rules/resolution/damage';
const mitigationScope={...damageScope,roll:{...damageScope.roll,selector:'damage-mitigation'}};
const resistance={id:'test:resistance',type:'Resistance',source,data:{type:'fire',value:3}};
const weakness={id:'test:weakness',type:'Weakness',source,data:{type:'cold',value:2}};
const defenses=registry.collect([resistance,weakness],mitigationScope);
assert.deepEqual(defenses.issues,[]);
const effect={components:[{source:'fire-hit',type:'fire',amount:6},{source:'cold-hit',type:'cold',amount:5}]};
assert.equal(mitigateDamage(effect,{resistances:defenses.damageDefenses.filter(d=>d.kind==='resistance'),
 weaknesses:defenses.damageDefenses.filter(d=>d.kind==='weakness')}).total,10);
assert.equal(registry.collect([resistance],damageScope).damageDefenses.length,0);
assert.equal(registry.collect([{...weakness,data:{type:'*',value:2}}],mitigationScope).issues.length,1);
assert.equal(registry.collect([{...resistance,data:{type:'fire',value:-1}}],mitigationScope).issues.length,1);
assert.equal(registry.collect([{...resistance,predicate:{option:'inactive'}}],mitigationScope).damageDefenses.length,0);
assert.equal(registry.collect([resistance,resistance],mitigationScope).damageDefenses.length,1);

// Damage ownership is exact and independent of the display label.
const bleedFeat=bleedOwner.feats![0];
assert.ok(bleedFeat.publishedFeatSourceId);
const ownedBleed=(feats:Combatant['feats'],level=5)=>collectStrikeDamageRiders(
 {...bleedOwner,feats,level},frightened,fist,[bleedOwner,frightened],{critical:true,offGuard:false}).riders;
assert.equal(ownedBleed([{...bleedFeat,name:'Renamed'}]).length,1);
assert.equal(ownedBleed([{...bleedFeat,publishedFeatSourceId:undefined}]).length,0);
assert.equal(ownedBleed([{...bleedFeat,publishedFeatSourceId:'feats:wrong'}]).length,0);
assert.equal(ownedBleed([bleedFeat],4).length,0);
assert.equal(ownedBleed([bleedFeat,{...bleedFeat,id:'duplicate-acquisition'}]).length,1);

// Check actual damage packet mitigation under exact passive resistance ownership.
import {inheritedResistance,druidFireResistance} from '../src/lib/rules/imports/inheritedResistance';
import {resolveDamagePackets} from '../src/lib/damagePackets';
const fireFeat=classifyImportedFeat('Fire Resistance','Class',4);
const fireActor={...fighter,level:4,className:'Druid',feats:[fireFeat]};
assert.equal(fireFeat.publishedFeatSourceId,'feats:qbH9ns3HMYBxIvEQ');
assert.equal(druidFireResistance(fireActor),2);
assert.equal(resolveDamagePackets(fireActor,[{type:'fire',amount:9}]).total,7);
assert.equal(druidFireResistance({...fireActor,feats:[{...fireFeat,name:'Renamed'}]}),2);
// Campaign-first policy: missing provenance alone does not invalidate an acquired, unambiguous class feat.
assert.equal(druidFireResistance({...fireActor,feats:[{...fireFeat,publishedFeatSourceId:undefined}]}),2);
assert.equal(druidFireResistance({...fireActor,feats:[]}),0);
assert.equal(druidFireResistance({...fireActor,className:'Fighter'}),0);
assert.equal(druidFireResistance({...fireActor,feats:[{...fireFeat,publishedFeatSourceId:'feats:wrong'}]}),0);
assert.equal(druidFireResistance({...fireActor,feats:[fireFeat,{...fireFeat,id:'duplicate'}]}),2);
const mentalFeat=classifyImportedFeat('Mental Buffer','Class',1);
const mentalActor={...fireActor,className:'Psychic',feats:[mentalFeat],psychicPsyche:{activeTurns:1,castThisTurn:false,window:false,recoveryTurns:0}};
assert.equal(inheritedResistance(mentalActor,'feats:UtRW3hYBTFG8HQLh'),4);
assert.equal(inheritedResistance({...mentalActor,feats:[{...mentalFeat,publishedFeatSourceId:'feats:wrong'}]},'feats:UtRW3hYBTFG8HQLh'),0);


// Registry and owned-runtime projection share dependency ordering. A chain
// can settle in any input order; absent/unknown negated options differ.
const chained={...producer,id:'test:chain',predicate:{option:'owned-option:test'},
 data:{selector:'will',option:'owned-option:chain'}};
const chainedConsumer={...consumer,predicate:{option:'owned-option:chain'}};
assert.equal(registry.collect([chainedConsumer,chained,producer],{...scope,options:['window:accepted']}).modifiers.length,1);
const negated={...consumer,predicate:{not:{option:'owned-option:absent'}}};
assert.equal(registry.collect([negated],scope).modifiers.length,0);
assert.equal(registry.collect([negated],scope,['owned-option:absent']).modifiers.length,1);


// All reviewed flat Strike contributions share the pinned acquisition gate.
import {inheritedStrikeDamage} from '../src/lib/rules/imports/strikeFeatModifiers';
const demonFeat=classifyImportedFeat('Demonbane Warrior','Ancestry',1);
const demonActor={...fighter,feats:[demonFeat]};
const demonTarget={...frightened,traits:['demon']};
const demonBonus=(feats:Combatant['feats'])=>inheritedStrikeDamage({...demonActor,feats},demonTarget,basicWeapon).candidates.filter(m=>m.applicable!==false).reduce((sum,m)=>sum+m.value,0);
assert.equal(demonFeat.publishedFeatSourceId,'feats:ng9H9flz4H6agiiV');
assert.equal(demonBonus([demonFeat]),basicWeapon.damageDice);
assert.equal(demonBonus([{...demonFeat,name:'Renamed'}]),basicWeapon.damageDice);
assert.equal(demonBonus([{...demonFeat,publishedFeatSourceId:undefined}]),0);
assert.equal(demonBonus([{...demonFeat,publishedFeatSourceId:'feats:wrong'}]),0);
