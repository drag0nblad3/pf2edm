import assert from 'node:assert/strict';
import {resolveDamagePackets,reduceDamagePackets,groupDamage,supportedAdditionalDamage} from '../src/lib/damagePackets';
import {rollFormula} from '../src/lib/pf2eRules';
const packets=[{type:'slashing',amount:8},{type:'fire',amount:5},{type:'fire',amount:3}];
assert.deepEqual(groupDamage(packets).map(p=>[p.type,p.amount]),[['slashing',8],['fire',8]]);
assert.equal(resolveDamagePackets({resistances:[{type:'physical',value:3}],weaknesses:[{type:'fire',value:4}]},packets).total,17);
assert.equal(resolveDamagePackets({immunities:['fire']},packets).total,8);
assert.equal(resolveDamagePackets({immunities:['precision']},[{type:'piercing',amount:10,precision:4}]).total,6);
assert.equal(resolveDamagePackets({immunities:['critical-hits']},[{type:'piercing',amount:10,precision:4}]).total,10);
assert.equal(resolveDamagePackets({immunities:['negative']},[{type:'void',amount:9}]).total,0);
assert.equal(reduceDamagePackets(packets,20,true).reduce((s,p)=>s+p.amount,0),8);
assert.equal(supportedAdditionalDamage([{formula:'1d6',type:'slashing'},{formula:'1d4',type:'fire'},{formula:'1d4',type:'bleed',category:'persistent'},{formula:'1',type:'acid',category:'splash'}]).length,2);
const old=Math.random;Math.random=()=>0;try{assert.equal(rollFormula('1d12+1d4+2').total,4);assert.equal(rollFormula('bad').total,0);}finally{Math.random=old;}
console.log('Typed damage packet regressions passed.');

// Distinct weaknesses stack; repeated grants of one weakness use the strongest.
assert.equal(resolveDamagePackets({weaknesses:[{type:'physical',value:2},{type:'slashing',value:3},{type:'slashing',value:1}]},[{type:'slashing',amount:8}]).total,13);
// One broad resistance per event, optimally assigned across its damage types.
assert.equal(resolveDamagePackets({resistances:[{type:'all',value:3}]},packets).total,13);
assert.equal(resolveDamagePackets({resistances:[{type:'all',value:3},{type:'fire',value:4}]},packets).total,9);
assert.equal(resolveDamagePackets({resistances:[{type:'precision',value:8}]},[{type:'piercing',amount:10,precision:3}]).total,7);

import {combineDamageEffects,mitigateDamage,mitigateAlternativePhysicalDefense} from '../src/lib/rules/resolution/damage';
import type {DamageSourceContext} from '../src/lib/rules/imports/monsterDamageDefenses';
const ignoringFire:DamageSourceContext={resistanceIgnores:[{sourceId:'application:ignore-fire',defenseType:'fire'}]};
const defenses={resistances:[{type:'fire',value:7},{type:'all',value:3}],weaknesses:[{type:'fire',value:2}]};
const incoming=[{type:'fire',amount:10},{type:'cold',amount:8}];
assert.equal(resolveDamagePackets(defenses,incoming).total,10);
const bypassed=resolveDamagePackets(defenses,incoming,undefined,ignoringFire);
assert.equal(bypassed.total,17);
assert.deepEqual(bypassed.ignoredResistances,[{id:'resistance:0',sources:['application:ignore-fire']}]);
assert.equal(resolveDamagePackets(defenses,incoming).total,10); // no next-action leakage
assert.equal(resolveDamagePackets({...defenses,immunities:['fire']},incoming,undefined,ignoringFire).total,5);
assert.equal(resolveDamagePackets({resistances:[{type:'all',value:3}]},incoming,undefined,ignoringFire).total,15);
assert.equal(resolveDamagePackets(defenses,incoming,{mode:'personal',type:'personal',amount:2},ignoringFire).total,19);
const effect={components:[{source:'hit',type:'fire',amount:10}],resistanceIgnores:ignoringFire.resistanceIgnores};
assert.equal(mitigateDamage(effect,{resistances:[{id:'compound',require:['fire','all-damage'],value:3}]}).total,7);
const combined=combineDamageEffects([effect,{components:[{source:'other',type:'fire',amount:5}]}]);
const fireDefense={resistances:[{id:'fire',require:['fire'],value:8}]};
const local=mitigateDamage(combined,fireDefense);
assert.equal(local.total,10);
assert.deepEqual(local.ignoredResistances,[]);
assert.deepEqual(local.partiallyIgnoredResistances,[{id:'fire',sources:['application:ignore-fire']}]);
assert.equal(mitigateDamage({components:[{source:'other',type:'fire',amount:5}]},fireDefense).total,0);
assert.equal(mitigateDamage(combineDamageEffects([effect,{components:[{source:'cold',type:'cold',amount:10}]}]),{resistances:[{id:'fire',require:['fire'],value:8},{id:'cold',require:['cold'],value:3}]}).total,17);
assert.equal(mitigateDamage(combined,{...fireDefense,immunities:[{id:'immune',require:['fire']}]}).total,0);
assert.throws(()=>mitigateDamage({components:[{source:'hit',type:'fire',amount:5,resistanceIgnores:[{sourceId:'application:ignore-fire',defenseType:'cold'}]}],resistanceIgnores:ignoringFire.resistanceIgnores},fireDefense));
const taggedContact=combineDamageEffects([{components:[],resistanceIgnores:ignoringFire.resistanceIgnores,contactWeaknesses:[{defenseId:'contact',damageType:'fire'}]}]);
assert.equal(mitigateDamage(taggedContact,{...fireDefense,weaknesses:[{id:'contact',require:['fire'],value:4}]}).total,4);
assert.equal(mitigateDamage(combineDamageEffects([effect]),{resistances:[{id:'fire',require:['fire'],value:3}]}).total,10);
assert.throws(()=>resolveDamagePackets(defenses,incoming,undefined,{resistanceIgnores:[{sourceId:'bad',defenseType:'*'}]}));

// Native packet projection cannot coalesce equal damage types before applying local facts.
const indexed:DamageSourceContext={packetResistanceIgnores:[{packetIndex:1,ignores:ignoringFire.resistanceIgnores!}]};
const twoFire=[{type:'fire',amount:3},{type:'fire',amount:10,precision:2}];
assert.equal(resolveDamagePackets({resistances:[{type:'fire',value:8}]},twoFire,undefined,indexed).total,10);
assert.equal(resolveDamagePackets({resistances:[{type:'fire',value:8}],hasPrecisionImmunity:true},twoFire,undefined,indexed).total,8);
assert.equal(resolveDamagePackets({resistances:[{type:'fire',value:8}]},twoFire).total,5);
assert.throws(()=>resolveDamagePackets({},twoFire,undefined,{packetResistanceIgnores:[{packetIndex:2,ignores:ignoringFire.resistanceIgnores!}]}));
assert.throws(()=>resolveDamagePackets({},twoFire,undefined,{packetResistanceIgnores:[...indexed.packetResistanceIgnores!,...indexed.packetResistanceIgnores!]}));

// The same damage scaling kernel is used by legacy spells, monster basic
// saves, native primitive damage and explicit four-degree outcome tables.
import {basicDamage,scaleBasicPackets,scaleSpellAttackPackets,scaleSpellDamagePackets} from '../src/lib/spellEffects';
import {basicSaveMultiplier,scaleDamage} from '../src/lib/rules/resolution/damage';
{
 const degrees=['criticalSuccess','success','failure','criticalFailure'] as const;
 for(const amount of [0,1,3,8])for(const degree of degrees){
  assert.equal(basicDamage(amount,degree),scaleDamage(amount,basicSaveMultiplier(degree)));
  const input=[{type:'fire',amount}];
  assert.deepEqual(scaleBasicPackets(input,degree),scaleSpellDamagePackets(input,basicSaveMultiplier(degree)));
 }
 assert.equal(basicDamage(1,'success'),1);
 assert.deepEqual(scaleBasicPackets([{type:'piercing',amount:3,precision:1}],'success'),[{type:'piercing',amount:1,precision:1}]);
 assert.deepEqual(scaleSpellAttackPackets([{type:'cold',amount:3,precision:1}],'criticalSuccess'),[{type:'cold',amount:6,precision:2}]);
 assert.deepEqual(scaleBasicPackets([{type:'fire',amount:1}],'criticalSuccess'),[]);
}


// Alternative mitigation selectors are not damage conversions. Concussive
// uses the weaker piercing/bludgeoning immunity or resistance, not weakness.
const hit={components:[{source:'physical-hit',type:'piercing',amount:10}]};
const piercing={id:'p',require:['piercing']},bludgeoning={id:'b',require:['bludgeoning']};
const weak=[{...piercing,id:'weak-p',value:2},{...bludgeoning,id:'weak-b',value:9}];
const resolveAlt=(defenses:Parameters<typeof mitigateAlternativePhysicalDefense>[1])=>mitigateAlternativePhysicalDefense(hit,defenses,'bludgeoning');
let alt=resolveAlt({immunities:[piercing],weaknesses:weak});
assert.equal(alt.total,12);assert.equal(alt.mitigationType,'bludgeoning');
assert.deepEqual(alt.weaknesses,[{id:'weak-p',type:'piercing',amount:2}]);
assert.equal(alt.byType[0].type,'piercing');
alt=resolveAlt({resistances:[{...piercing,value:8},{...bludgeoning,value:3}],weaknesses:weak});
assert.equal(alt.total,9);assert.deepEqual(alt.resistances,[{id:'b',type:'piercing',amount:3}]);
assert.equal(resolveAlt({immunities:[piercing,bludgeoning]}).total,0);
assert.equal(resolveAlt({immunities:[bludgeoning],weaknesses:weak}).total,12);
assert.equal(resolveAlt({resistances:[{id:'physical',require:['physical'],value:5}]}).total,5);
assert.equal(resolveAlt({weaknesses:[{...bludgeoning,value:20}]}).total,10);
const high=resolveAlt({resistances:[{...piercing,value:20},{...bludgeoning,value:15}],weaknesses:[{...piercing,id:'weak-p',value:10}]});
assert.equal(high.mitigationType,'bludgeoning');assert.equal(high.total,5);
const magical={components:[{...hit.components[0],tags:['magical']}]};
assert.equal(mitigateAlternativePhysicalDefense(magical,{resistances:[{...piercing,value:5},{...bludgeoning,value:9,except:['magical']}]},'bludgeoning').total,10);
assert.equal(mitigateAlternativePhysicalDefense({...hit,resistanceIgnores:[{sourceId:'ignore-p',defenseType:'piercing'}]},{resistances:[{...piercing,value:5},{...bludgeoning,value:3}]},'bludgeoning').mitigationType,'piercing');
assert.throws(()=>mitigateAlternativePhysicalDefense({components:[...hit.components,{source:'rider',type:'fire',amount:3}]},{},'bludgeoning'),/scope/);
assert.throws(()=>mitigateAlternativePhysicalDefense(hit,{},'fire'),/scope/);
assert.equal(mitigateDamage(hit,{immunities:[piercing]}).total,0,'ordinary damage unchanged');


// Packet adapters must use the same source-bound alternative in ordinary IWR
// and exact reviewed monster IWR, including the forced-weakness second pass.
const altSource:DamageSourceContext={physicalDefenseAlternative:'bludgeoning'};
const typedHit=[{type:'piercing',amount:10}];
const typedDefenses={immunities:['piercing'],weaknesses:[{type:'piercing',value:2},{type:'bludgeoning',value:9}]};
assert.equal(resolveDamagePackets(typedDefenses,typedHit).total,0);
const typedAlternative=resolveDamagePackets(typedDefenses,typedHit,undefined,altSource);
assert.equal(typedAlternative.total,12);
assert.deepEqual(typedAlternative.mitigatedPackets,[{type:'piercing',amount:12}]);
assert.equal(resolveDamagePackets(typedDefenses,typedHit,{mode:'personal',type:'personal',amount:3},altSource).total,15);
assert.equal(resolveDamagePackets(typedDefenses,[],undefined,altSource).total,0);
assert.equal(resolveDamagePackets(typedDefenses,[{type:'piercing',amount:10,precision:2}],undefined,altSource).total,12);
assert.equal(resolveDamagePackets({...typedDefenses,immunities:['piercing','precision']},[{type:'piercing',amount:10,precision:2}],undefined,altSource).total,10);
assert.equal(resolveDamagePackets({resistances:[{type:'piercing',value:9},{type:'bludgeoning',value:3},{type:'precision',value:20}]},[{type:'piercing',amount:10,precision:2}],undefined,altSource).total,7);
assert.equal(resolveDamagePackets({immunities:['precision']},[{type:'piercing',amount:2,precision:2}],undefined,altSource).total,0);
assert.throws(()=>resolveDamagePackets(typedDefenses,[{type:'piercing',amount:10},{type:'fire',amount:2}],undefined,altSource),/scope/);
assert.throws(()=>resolveDamagePackets(typedDefenses,[{type:'fire',amount:10}],undefined,altSource),/pair/);
const reviewedTarget={...typedDefenses,id:'clockwork-probe',side:'enemy' as const,sourceEnemyId:'clockwork-placement',
 monsterSaveRoot:{parentId:'pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm',revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',actorId:'clockwork-probe',placementId:'clockwork-placement'}};
const reviewedAlt=resolveDamagePackets(reviewedTarget,typedHit,undefined,{...altSource,materials:[]});
assert.equal(reviewedAlt.total,7,'reviewed physical resistance still applies');
assert.deepEqual(reviewedAlt.mitigatedPackets,[{type:'piercing',amount:7}]);
assert.equal(resolveDamagePackets(reviewedTarget,typedHit,undefined,{...altSource,materials:['adamantine']}).total,12);
assert.equal(resolveDamagePackets(reviewedTarget,typedHit,{mode:'personal',type:'personal',amount:3},{...altSource,materials:[]}).total,10);


// Source owner and the just-settled Strike must agree with any alternative
// mitigation claimed by a damage receipt. Use the authored firearm itself.
import {bindStrikePhysicalDefense,validateStrikePhysicalDefenseReceipt} from '../src/lib/rules/integration/strikePhysicalDefense';
import {INITIAL_SESSION_THREE} from '../src/data/sessionThree';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
import type {Combatant} from '../src/types/pf2e';
{
 const encounter=Object.values(INITIAL_SESSION_THREE.nodes).flatMap(n=>n.type==='combat'?[n.encounter]:[]).find(e=>e.enemies.some(a=>a.id==='s3-overseer-vexen'))!;
 assert.ok(encounter);
 const actors:Combatant[]=[];
 spawnEncounterEnemies(actors,encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
 const actor=actors.find(a=>a.sourceEnemyId==='s3-overseer-vexen')!,w=actor.weapons.find(w=>w.name==='Runed Repeating Musket')!;
 assert.ok(w);
 const source=bindStrikePhysicalDefense(actor,w,typedHit,undefined,'ordinary','basic:strike');
 assert.deepEqual(source,{physicalDefenseAlternative:'bludgeoning',physicalDefenseWeaponId:w.id});
 const settled={...actor,lastStrikeHit:{targetId:'target',weaponId:w.id}};
 validateStrikePhysicalDefenseReceipt([settled],settled.id,'target',typedHit,source);
 assert.throws(()=>validateStrikePhysicalDefenseReceipt([settled],settled.id,'other',typedHit,source),/authority/);
 assert.throws(()=>validateStrikePhysicalDefenseReceipt([settled],settled.id,'target',typedHit,{...source,physicalDefenseAlternative:'piercing'}),/authority/);
 assert.throws(()=>validateStrikePhysicalDefenseReceipt([settled],settled.id,'target',typedHit,{...source,physicalDefenseWeaponId:'unowned'}),/authority/);
 assert.equal(bindStrikePhysicalDefense(actor,w,[...typedHit,{type:'fire',amount:2}],undefined,'ordinary','basic:strike'),undefined);
 assert.equal(bindStrikePhysicalDefense(actor,w,typedHit,undefined,'reaction','basic:strike'),undefined);
 assert.equal(bindStrikePhysicalDefense({...actor,weapons:[]},w,typedHit,undefined,'ordinary','basic:strike'),undefined);
}


// Native end-to-end settlement against actual target defenses, not merely
// a gate or plain-target greenlight. Fixed RNG holds the roll constant.
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
{
 const encounter=Object.values(INITIAL_SESSION_THREE.nodes).flatMap(n=>n.type==='combat'?[n.encounter]:[]).find(e=>e.enemies.some(a=>a.id==='s3-overseer-vexen'))!;
 const actors:Combatant[]=[];
 spawnEncounterEnemies(actors,encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
 const spawned=actors.find(a=>a.sourceEnemyId==='s3-overseer-vexen')!;
 const actor={...spawned,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const weapon=actor.weapons.find(w=>w.name==='Runed Repeating Musket')!;
 const target={id:'concussive-target',name:'Test defender',side:'pc',x:2,y:0,zFt:0,level:3,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:20,speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const arena={...encounter,ambientLight:'bright' as const};
 const tileMap=new Map();
 const g={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
 const run=(a:Combatant,t:Combatant)=>{
  const done=dispatchCombatAction(initialCombatantSnapshot([a,t]),strikeRequest('concussive-test',a.id,t.id,weapon.id),0,g as never,{next:()=>0.5});
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
  assert.equal(done.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining,2);
  return t.currentHp-done.snapshot.state.find(c=>c.id===t.id)!.currentHp;
 };
 const unmodified=run(actor,target);
 assert.ok(unmodified>3);
 assert.equal(run(actor,{...target,immunities:['piercing']}),unmodified);
 assert.equal(run(actor,{...target,immunities:['piercing','bludgeoning']}),0);
 assert.equal(run(actor,{...target,resistances:[{type:'piercing',value:8},{type:'bludgeoning',value:3}]}),unmodified-3);
 assert.equal(run(actor,{...target,weaknesses:[{type:'piercing',value:2},{type:'bludgeoning',value:9}]}),unmodified+2);
 const standard={...actor,weapons:actor.weapons.map(w=>w.id===weapon.id?{...w,traits:['Range Increment 60']}:w)};
 assert.equal(run(standard,{...target,immunities:['piercing']}),0);
 const mixed={...weapon,damageComponents:[{formula:'1d10+5',type:'piercing'},{formula:'1',type:'fire'}]};
 assert.ok(strikeWeaponTraitIssue({...actor,weapons:[mixed]},mixed,arena));
 const pc={...actor,side:'pc' as const};
 assert.ok(strikeWeaponTraitIssue(pc,weapon,arena));
}

// Area and splash are effect provenance, not ordinary damage types, and an
// individual weakness applies only once even to a mixed effect.
{
 const d={weaknesses:[{type:'area-damage',value:3},{type:'splash-damage',value:4}],resistances:[{type:'fire',value:2}]};
 const parts=[{type:'fire',amount:8},{type:'cold',amount:4}];
 assert.equal(resolveDamagePackets(d,parts).total,10);
 const area=resolveDamagePackets(d,parts,undefined,{areaDamage:true});
 assert.equal(area.total,13);
 assert.deepEqual(area.weaknesses,[{type:'area-damage',value:3}]);
 const splash=resolveDamagePackets(d,[{type:'fire',amount:8},{type:'fire',amount:2,tags:['splash-damage']}]);
 assert.equal(splash.total,12);
 assert.deepEqual(splash.weaknesses,[{type:'splash-damage',value:4}]);
 assert.equal(resolveDamagePackets(d,[{type:'fire',amount:0}],undefined,{areaDamage:true}).total,0);
}
