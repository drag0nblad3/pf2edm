import assert from 'node:assert/strict';
import {defaultOwnedSourceIssues,defaultOwnedRules,defaultOwnedRuleDisposition} from '../src/lib/rules/imports/ownedRuleAdmission';
import {inheritedEffectSaveModifiers,inheritedEffectSaveDegree} from '../src/lib/rules/imports/inheritedCheckEffects';
import {resolveInitiativeModifier,resolveContextualFeatCheck,ownedVitalityDiceSize,type FeatOwner,type SourceRecord} from '../src/lib/rules/imports/runtimeModifiers';
import {vitalSpellDice} from '../src/lib/spellEffects';
import type {Combatant} from '../src/types/pf2e';
import inventory from '../src/data/compendium/owned-rule-inventory.json';

const ember='feats:l6Atklyi9p93IFRj', anatomy='ancestry-features:mEDTJi7d1bTEiwUD';
const owner:FeatOwner={id:'hero',level:2,feats:[
 {id:'ember',name:'Emberkin',level:1,publishedFeatSourceId:ember,actions:'passive'},
 {id:'anatomy',name:'Unusual Anatomy',level:0,publishedFeatSourceId:anatomy,actions:'passive'},
]};
assert.deepEqual(defaultOwnedRuleDisposition(ember),[]);
assert.deepEqual(defaultOwnedRuleDisposition(anatomy),[]);
const candidates=(who:FeatOwner,save:'fortitude'|'will',traits?:string[])=>inheritedEffectSaveModifiers(who,save,traits).candidates;
assert.equal(candidates(owner,'will',['fire']).filter(m=>m.value===1).length,1);
assert.equal(candidates(owner,'fortitude',['poison']).filter(m=>m.value===1).length,1);
assert.equal(candidates(owner,'will',['poison']).length,0);
assert.equal(candidates(owner,'fortitude',[]).length,0);
assert.equal(candidates(owner,'fortitude',undefined).length,0);
assert.equal(candidates({...owner,feats:[]},'will',['fire']).length,0);
assert.equal(candidates({...owner,feats:[{name:'Reactive Shield'}] as unknown as FeatOwner['feats']},'will',['fire']).length,0);
assert.equal(candidates({...owner,feats:[...owner.feats!,owner.feats![0]]},'will',['fire']).length,1);
assert.equal(candidates({...owner,feats:[{...owner.feats![0],name:'Wrong'}]},'will',['fire']).length,0);
assert.equal(candidates({...owner,level:0},'will',['fire']).length,0);
assert.equal(candidates({...owner,feats:[{...owner.feats![0],publishedFeatSourceId:undefined}]},'will',['fire']).length,0);
const raw=(inventory.records as unknown as SourceRecord[]).find(r=>r.id===ember)!;
const mixed={...raw,system:{...raw.system,rules:[...raw.system.rules,{key:'GrantItem',uuid:'unknown'}]}};
assert.ok(defaultOwnedSourceIssues(mixed).some(i=>i.code==='unsupported-grant-pack'));
const unknown={...raw,system:{...raw.system,rules:[...raw.system.rules,{key:'FlatModifier',selector:'saving-throw',type:'status',value:1,predicate:['unknown-option']}]}};
assert.ok(defaultOwnedSourceIssues(unknown).some(i=>i.code==='unmapped-option'));
const missingConsumer={...raw,system:{...raw.system,rules:[...raw.system.rules,{key:'DamageDice'}]}};
assert.ok(defaultOwnedSourceIssues(missingConsumer).some(i=>i.code==='unsupported-dice-override-shape'));
assert.equal(defaultOwnedRules(owner,new Set([ember]),inventory.revision).records.some(r=>r.id===ember),false);
assert.throws(()=>defaultOwnedRules(owner,new Set(),'stale'),/revision mismatch/);
console.log('Default owned rule admission: published passive save checks, exact ownership, predicates, duplicate grants, whole-source blockers and overrides passed');

const aquatic='ancestry-features:d5TYEND07kwWRBIq', affliction='feats:5oazhjGmSwfPTlh3';
const degreeOwner:FeatOwner={id:'degree-hero',level:5,feats:[
 {id:'aquatic',name:'Aquatic Grace',level:0,publishedFeatSourceId:aquatic,actions:'passive'},
 {id:'affliction',name:'Affliction Resistance',level:5,publishedFeatSourceId:affliction,actions:'passive'},
]};
assert.deepEqual(defaultOwnedRuleDisposition(aquatic),[]);
assert.deepEqual(defaultOwnedRuleDisposition(affliction),[]);
const degree=(who:FeatOwner,traits?:string[],initial:'failure'|'success'='success')=>inheritedEffectSaveDegree(who,'fortitude',initial,traits).degree;
assert.equal(degree(degreeOwner,['water']),'criticalSuccess');
assert.equal(degree(degreeOwner,['poison']),'criticalSuccess');
assert.equal(degree(degreeOwner,['poison'],'failure'),'failure');
assert.equal(degree(degreeOwner,[]),'success');
assert.equal(degree(degreeOwner,undefined),'success');
assert.equal(degree({...degreeOwner,feats:[]},['water']),'success');
assert.equal(degree({...degreeOwner,level:4},['poison']),'success');
assert.equal(candidates(degreeOwner,'fortitude',['poison']).filter(m=>m.value===1).length,1);
assert.equal(inheritedEffectSaveModifiers(degreeOwner,'fortitude',['poison']).issues.length,0);
assert.equal(inheritedEffectSaveDegree({...degreeOwner,feats:[...degreeOwner.feats!,degreeOwner.feats![1]]},'fortitude','success',['poison']).matchingSources.length,1);
const blocked=(inventory.records as unknown as SourceRecord[]).find(r=>r.id==='feats:3SiZ4hrNi8aWjP8J')!;
assert.ok(defaultOwnedSourceIssues(blocked).length>0);
console.log('Default conditional save degree and mixed modifier/degree source tests passed');

const surveyor='class-features:TIvzBALymvb56L79',climber='ancestry-features:gZvgt5n5OYO3av2V',pack='feats:aGpH394T1xr2ey88';
const actionOwner:FeatOwner={id:'action-hero',level:7,feats:[
 {id:'surveyor',name:'Battlefield Surveyor',level:7,publishedFeatSourceId:surveyor,actions:'passive'},
 {id:'climber',name:'Natural Climber',level:0,publishedFeatSourceId:climber,actions:'passive'},
 {id:'pack',name:'Pack Hunter',level:1,publishedFeatSourceId:pack,actions:'passive'},
]};
for(const id of [surveyor,climber,pack])assert.deepEqual(defaultOwnedRuleDisposition(id),[]);
assert.equal(resolveInitiativeModifier(actionOwner,10,[],'perception').total,12);
assert.equal(resolveInitiativeModifier(actionOwner,10,[],'stealth').total,10);
assert.equal(resolveInitiativeModifier(actionOwner,10).total,10);
assert.equal(resolveInitiativeModifier({...actionOwner,level:6},10,[],'perception').total,10);
assert.equal(resolveInitiativeModifier(actionOwner,10,[{source:'other',type:'circumstance',value:3}],'perception').total,13);
assert.equal(resolveContextualFeatCheck(actionOwner,'climb','athletics',10).total,12);
assert.equal(resolveContextualFeatCheck(actionOwner,'escape','athletics',10).total,10);
assert.equal(resolveContextualFeatCheck(actionOwner,'climb','acrobatics',10).total,10);
assert.equal(resolveContextualFeatCheck(actionOwner,'aid','athletics',10).total,12);
assert.equal(resolveContextualFeatCheck(actionOwner,'aid','attack',10).total,10);
assert.equal(resolveContextualFeatCheck({...actionOwner,feats:actionOwner.feats!.map(f=>({...f,publishedFeatSourceId:undefined}))},'aid','athletics',10).total,10);
assert.equal(resolveContextualFeatCheck({...actionOwner,feats:[...actionOwner.feats!,actionOwner.feats![2]]},'aid','athletics',10).total,12);
const packSource=(inventory.records as unknown as SourceRecord[]).find(r=>r.id===pack)!;
assert.ok(defaultOwnedSourceIssues({...packSource,system:{...packSource.system,rules:[{key:'FlatModifier',selector:'skill-check',type:'circumstance',value:2,predicate:[{not:'action:aid'}]}]}}).some(i=>i.code==='unbound-selector'));
assert.ok(defaultOwnedSourceIssues({...packSource,system:{...packSource.system,rules:[...packSource.system.rules,{key:'GrantItem',uuid:'unknown'}]}}).some(i=>i.code==='unsupported-grant-pack'));
console.log('Default initiative and scoped skill rules: published roots, context, stacking and fail-closed tests passed');

const healing='feats:zYhcEX4JnrZ08HfV',harming='feats:1W0a6YCyoYv8dm4e';
const vitalOwner={id:'cleric',side:'pc' as const,className:'Cleric',level:3,feats:[
 {id:'healing',name:'Healing Hands',level:1,category:'Class',publishedFeatSourceId:healing,actions:'passive',ruleStatus:'automated'},
 {id:'harming',name:'Harming Hands',level:1,category:'Class',publishedFeatSourceId:harming,actions:'passive',ruleStatus:'automated'},
]} as Pick<Combatant,'id'|'side'|'className'|'level'|'feats'>;
for(const id of [healing,harming])assert.deepEqual(defaultOwnedRuleDisposition(id),[]);
for(const rank of [1,2,5,10]){
 assert.equal(vitalSpellDice(vitalOwner,'heal',rank),rank+'d10');
 assert.equal(vitalSpellDice(vitalOwner,'harm',rank),rank+'d10');
 assert.equal(vitalSpellDice(vitalOwner,'lay on hands',rank),rank+'d6');
}
assert.equal(ownedVitalityDiceSize({...vitalOwner,feats:[vitalOwner.feats![0]]},'harm').sides,undefined);
assert.equal(ownedVitalityDiceSize({...vitalOwner,feats:[...vitalOwner.feats!,vitalOwner.feats![0]]},'heal').contributions.length,1);
assert.equal(vitalSpellDice({...vitalOwner,side:'enemy'},'heal',2),'2d8');
assert.equal(vitalSpellDice({...vitalOwner,level:0},'heal',2),'2d8');
assert.equal(vitalSpellDice({...vitalOwner,feats:[{...vitalOwner.feats![0],publishedFeatSourceId:harming}]},'heal',2),'2d8');
assert.equal(vitalSpellDice({...vitalOwner,feats:[{...vitalOwner.feats![0],publishedFeatSourceId:undefined}]},'heal',2),'2d10');
const healSource=(inventory.records as unknown as SourceRecord[]).find(r=>r.id===healing)!;
assert.ok(defaultOwnedSourceIssues({...healSource,system:{...healSource.system,rules:[{...healSource.system.rules[0],selector:'spell-damage'}]}}).some(i=>i.code==='unsupported-dice-override-shape'));
assert.ok(defaultOwnedSourceIssues({...healSource,system:{...healSource.system,rules:[...healSource.system.rules,{key:'GrantItem',uuid:'unknown'}]}}).some(i=>i.code==='unsupported-grant-pack'));
console.log('Default owned vitality dice size: published Heal/Harm rules, exact ownership, both domains, ranks, duplicates and legacy fallback passed');

const blockedOwner:FeatOwner={...owner,feats:[...owner.feats!,{id:'toughness',name:'Toughness',level:1,actions:'passive',sourceBook:'Mismatched fixture source',publishedFeatSourceId:'feats:AmP0qu7c5dlBSath'}]};
const withManual=inheritedEffectSaveModifiers(blockedOwner,'will',['fire']);
assert.equal(withManual.candidates.filter(m=>m.value===1).length,1);
assert.deepEqual(withManual.issues,[]);
assert.ok(withManual.admissionIssues.some(i=>i.ruleId?.startsWith('feats:AmP0qu7c5dlBSath')));
const normalDegree=inheritedEffectSaveDegree(blockedOwner,'fortitude','success',['disease']);
assert.deepEqual(normalDegree.issues,[]);
assert.ok(normalDegree.admissionIssues.some(i=>i.ruleId?.startsWith('feats:AmP0qu7c5dlBSath')));
assert.equal(normalDegree.degree,'success');
const ordinaryInit=resolveInitiativeModifier(blockedOwner,8,[],'perception');
assert.deepEqual(ordinaryInit.issues,[]);
assert.ok(ordinaryInit.admissionIssues.some(i=>i.ruleId?.startsWith('feats:AmP0qu7c5dlBSath')));
console.log('Manual owned source diagnostics no longer poison otherwise valid native checks');

import {ownedDamageDefenses} from '../src/lib/rules/imports/ownedDamageDefenses';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {resistanceValue} from '../src/lib/rules/imports/ownedDefenseTranslation';
const damageFeat=(id:string,name:string,level:number)=>({id:'owned:'+id,name,level,publishedFeatSourceId:id,actions:'passive',category:'Ancestry',ruleStatus:'resolved',summary:''} as NonNullable<Combatant['feats']>[number]);
const heat=damageFeat('feats:qKNo7Sr1dtVqhhAa','Inured to the Heat',5);
const storm=damageFeat('feats:qm1lIMLVdsQtVFT0','Stormsoul',1);
const thought=damageFeat('feats:5C0XMnfTuvgSKD7o','Become Thought',20);
for(const f of [heat,storm,thought])assert.deepEqual(defaultOwnedRuleDisposition(f.publishedFeatSourceId!),[]);
const defender={id:'defender',side:'pc' as const,level:6,feats:[heat,storm],conditions:[],resistances:[{type:'fire',value:2}]};
const expected=[{type:'fire',value:4},{type:'electricity',value:3}];
assert.deepEqual(ownedDamageDefenses(defender).resistances.sort((a,b)=>a.type.localeCompare(b.type)),expected.sort((a,b)=>a.type.localeCompare(b.type)));
assert.equal(resolveDamagePackets(defender,[{type:'fire',amount:10},{type:'electricity',amount:10}]).total,13);
assert.equal(resolveDamagePackets({...defender,resistances:[{type:'fire',value:6}]},[{type:'fire',amount:10}]).total,4);
assert.equal(resolveDamagePackets({...defender,feats:[heat,heat]},[{type:'fire',amount:10}]).total,6);
assert.equal(resolveDamagePackets({...defender,feats:[{...heat,publishedFeatSourceId:undefined}]},[{type:'fire',amount:10}]).total,8);
assert.equal(resolveDamagePackets({...defender,level:1},[{type:'fire',amount:10}]).total,8);
assert.equal(resolveDamagePackets({...defender,side:'enemy'},[{type:'fire',amount:10}]).total,8);
const high={...defender,level:20,feats:[thought],resistances:[]};
assert.equal(resolveDamagePackets(high,[{type:'slashing',amount:14}]).total,4);
assert.equal(resolveDamagePackets(high,[{type:'mental',amount:6}]).total,11);
assert.equal(resolveDamagePackets({...high,weaknesses:[{type:'mental',value:3}]},[{type:'mental',amount:6}]).total,11);
assert.equal(resistanceValue('max(floor(@actor.level/2),1)',1),1);
assert.equal(resistanceValue('floor(@actor.level / 2)',5),2);
assert.equal(resistanceValue('@actor.level + @actor.abilities.con.mod',5),undefined);
const heatSource=(inventory.records as unknown as SourceRecord[]).find(r=>r.id===heat.publishedFeatSourceId)!;
assert.ok(defaultOwnedSourceIssues({...heatSource,system:{...heatSource.system,rules:[{...heatSource.system.rules[0],exceptions:['magical']}]}}).some(i=>i.code==='unsupported-defense-shape'));
assert.ok(defaultOwnedSourceIssues({...heatSource,system:{...heatSource.system,rules:[...heatSource.system.rules,{key:'GrantItem',uuid:'unknown'}]}}).some(i=>i.code==='unsupported-grant-pack'));
console.log('Default owned damage defenses: literal/scaled resistances, combined resistance and weakness, exact acquisition, native mitigation, deduplication and closed source grammar passed');

import './owned-passive-grants.cases';
import './owned-choice-grants.cases';
import './owned-check-rules.cases';
import './owned-origin-rules.cases';
import './owned-speed-rules.cases';
import './owned-body-rules.cases';

import './owned-actor-projection.cases';
import './gang-up-campaign.cases';

// Both previously independent handlers must remain available in one registry.
import {ownedOffGuardProtectionLevel} from '../src/lib/rules/imports/ownedActorValues';
import {ownedUntrainedProficiency} from '../src/lib/rules/imports/ownedGrantRuntime';
import type {Combatant as CombinedCombatant} from '../src/types/pf2e';
const combinedOwner={id:'combined-rogue',side:'pc',className:'Rogue',level:5,feats:[{id:'combined-clever',name:'Clever Improviser',level:5,actions:'passive',publishedFeatSourceId:'feats:KcbSxOPYC5CUqbZQ'}]} as unknown as CombinedCombatant;
assert.equal(ownedOffGuardProtectionLevel(combinedOwner,new Set()).level,5);
assert.equal(ownedUntrainedProficiency(combinedOwner).value,4);
assert.equal(ownedOffGuardProtectionLevel({...combinedOwner,feats:[]},new Set()).level,5);
assert.equal(ownedUntrainedProficiency({...combinedOwner,feats:[]}).value,0);

import './owned-vitality-runtime.cases';

 // Ordinary ancestry saves use the same production collector for traits and
 // degree upgrades; no ancestry-specific execution route is necessary.
const tideId='feats:T4ulOYkFh8gq2kY9',snoutId='ancestry-features:dtNsRAhCRfteA1ev',constructedId='ancestry-features:mnhmhOKWLiOD0lev';
const ancestrySaveOwner:FeatOwner={id:'ancestry-save-hero',level:1,feats:[
 {id:'tide',name:'Tide-hardened',level:1,publishedFeatSourceId:tideId,actions:'passive'},
 {id:'snout',name:'Blunt Snout',level:0,publishedFeatSourceId:snoutId,actions:'passive'},
 {id:'constructed',name:'Constructed',level:0,publishedFeatSourceId:constructedId,actions:'passive'},
]};
for(const id of [tideId,snoutId,constructedId])assert.deepEqual(defaultOwnedRuleDisposition(id),[]);
for(const trait of ['cold','water']){
 assert.equal(candidates(ancestrySaveOwner,'fortitude',[trait]).filter(m=>m.value===1).length,1);
 assert.equal(degree(ancestrySaveOwner,[trait]),'criticalSuccess');
 assert.equal(degree(ancestrySaveOwner,[trait],'failure'),'failure');
}
for(const trait of ['olfactory','inhaled']){
 for(const [initial,expected] of [['criticalFailure','failure'],['failure','success'],['success','criticalSuccess'],['criticalSuccess','criticalSuccess']] as const){
  assert.equal(inheritedEffectSaveDegree(ancestrySaveOwner,'fortitude',initial,[trait]).degree,expected);
 }
}
for(const trait of ['disease','poison','radiation'])assert.equal(candidates(ancestrySaveOwner,'will',[trait]).filter(m=>m.value===1).length,1);
assert.equal(candidates(ancestrySaveOwner,'will',['fire']).length,0);
assert.equal(degree(ancestrySaveOwner,['fire']),'success');
assert.equal(degree(ancestrySaveOwner,undefined),'success');
assert.equal(degree({...ancestrySaveOwner,feats:[]},['olfactory'],'failure'),'failure');
assert.equal(degree({...ancestrySaveOwner,feats:[{...ancestrySaveOwner.feats![1],publishedFeatSourceId:undefined}]},['olfactory'],'failure'),'failure');
const snoutSource=(inventory.records as unknown as SourceRecord[]).find(r=>r.id===snoutId)!;
assert.ok(defaultOwnedSourceIssues({...snoutSource,system:{...snoutSource.system,rules:[{...snoutSource.system.rules[0],adjustment:{all:'one-degree-better',failure:'one-degree-better'}}]}}).some(i=>i.code==='unsupported-degree-adjustment'));
console.log('Ancestry save trait admission: cold and water, inhaled and olfactory, disease/poison/radiation, all-degree upgrade and exact ownership passed');

import {ownedNativeModifierValue} from '../src/lib/rules/imports/runtimeModifiers';
const distant='feats:UlbviuA09S5bldJE';
const bowOwner:FeatOwner={id:'centaur',side:'pc',level:5,feats:[{id:'distant',name:'Distant Archer',level:5,category:'Ancestry',actions:'passive',publishedFeatSourceId:distant}]};
assert.deepEqual(defaultOwnedRuleDisposition(distant),[]);
assert.deepEqual(defaultOwnedRuleDisposition('feats:74WUIwtTHHFrw0CM'),[]);
assert.equal(ownedNativeModifierValue(bowOwner,'bow-range-penalty',-2),-1);
assert.equal(ownedNativeModifierValue(bowOwner,'bow-range-penalty',-4),-3);
assert.equal(ownedNativeModifierValue(bowOwner,'bow-range-penalty',0),0);
assert.equal(ownedNativeModifierValue({...bowOwner,level:4},'bow-range-penalty',-2),-2);
assert.equal(ownedNativeModifierValue({...bowOwner,feats:[...bowOwner.feats!,bowOwner.feats![0]]},'bow-range-penalty',-2),-1);
assert.equal(ownedNativeModifierValue({...bowOwner,feats:[]},'bow-range-penalty',-2),-2);
assert.equal(ownedNativeModifierValue(bowOwner,'free-hand-fist-parry',1),1);
