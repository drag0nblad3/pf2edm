import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat,WeaponAttack,GridTile} from '../src/types/pf2e';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {collectStrikeDamageRiders,settleStrikeDamageRiders,type StrikeDamageRider} from '../src/lib/rules/imports/strikeDamageRiders';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {countAlliesWithMeleeReach} from '../src/lib/rules/integration/meleeReach';
import {publishedMonsterStrikeRider,monsterStrikeRiders} from '../src/lib/monsterRules';
import {investigatorWeapon} from '../src/lib/playerRules';
import {sneakAttackWeaponEligible} from '../src/lib/rules/integration/sneakAttack';
import type {EnemyAbility} from '../src/types/pf2e';

const feat=(name:string,sourceBook?:string):ImportedFeat=>({id:name,name,level:1,category:'Class',summary:'',ruleStatus:'resolved',actions:'passive',...(sourceBook?{sourceBook}:{})});
const weapon={id:'knife',name:'Knife',group:'knife',attackBonus:10,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as WeaponAttack;
const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:6,actionsRemaining:3,currentHp:40,maxHp:40,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false} as unknown as Combatant;
const target={...hero,id:'target',side:'enemy' as const,x:1};
const ally1={...hero,id:'ally1',x:1,y:1};
const ally2={...hero,id:'ally2',side:'ally' as const,x:2};
const tiles=new Map<string,GridTile>();
const die=(s:number)=>Math.min(s,4);
const plan=(a:Combatant,w=weapon,crit=false,offGuard=false,state:Combatant[]=[a,target],t=target)=>planStrikeDamage(a,t,w,state,1,crit,offGuard,false,{tileMap:tiles},die);
const bare={...weapon,traits:['Unarmed']};
const lethal={...hero,feats:[feat('Bloody Blows'),feat('Coating of Slime')]};
assert.deepEqual(plan(lethal,bare,false).persistentOnHit,[]);
assert.deepEqual(plan(lethal,bare,true).persistentOnHit.map(p=>[p.type,p.formula]),[['bleed','1d4'],['acid','1d4']]);
assert.deepEqual(plan(lethal,{...bare,traits:['Unarmed','Nonlethal']},true).persistentOnHit.map(p=>p.type),['acid']);
assert.deepEqual(plan(lethal,weapon,true).persistentOnHit,[]);
assert.deepEqual(plan({...lethal,feats:[feat('Bloody Blows','Homebrew')]},bare,true).persistentOnHit,[]);
const scalpel={...hero,feats:[feat("Scalpel's Point")],devisedTargetId:target.id,devisedRoll:18};
assert.deepEqual(plan(scalpel,weapon,true).persistentOnHit.map(p=>p.formula),['1d6']);
assert.deepEqual(plan(scalpel,weapon,false).persistentOnHit,[]);
assert.deepEqual(plan({...scalpel,devisedTargetId:'another'},weapon,true).persistentOnHit,[]);
assert.deepEqual(plan(scalpel,{...weapon,damageType:'bludgeoning'},true).persistentOnHit,[]);
const surgeon={...hero,feats:[feat('Artery Map')],skillRanks:{medicine:6 as const}};
assert.deepEqual(plan(surgeon,weapon,false,true).persistentOnHit.map(p=>p.formula),['1d6']);
assert.deepEqual(plan({...surgeon,skillRanks:{medicine:8}},weapon,false,true).persistentOnHit.map(p=>p.formula),['1d10']);
assert.deepEqual(plan(surgeon,weapon,true,true).persistentOnHit.map(p=>p.formula),['2d6']);
assert.deepEqual(plan(surgeon,weapon,false,false).persistentOnHit,[]);
assert.deepEqual(plan(surgeon,{...weapon,group:'sword'},false,true).persistentOnHit,[]);
const poison={...hero,feats:[feat('Envenomed Edge')]};
assert.deepEqual(plan(poison,weapon,true).persistentOnHit.map(p=>[p.type,p.formula]),[['poison','1d4']]);
assert.deepEqual(plan(poison,{...weapon,damageType:'bludgeoning'},true).persistentOnHit,[]);
const pack={...hero,feats:[feat('Pack Attack'),feat('Pack Attack')]};
assert.equal(plan(pack,weapon,false,false,[pack,target,ally1,ally2]).precisionDmg,4);
assert.equal(plan(pack,weapon,true,false,[pack,target,ally1,ally2]).precisionDmg,8);
assert.equal(plan(pack,weapon,false,false,[pack,target,ally1]).precisionDmg,0);
assert.equal(plan(pack,weapon,false,false,[pack,target,ally1,{...ally2,defeated:true}]).precisionDmg,0);
assert.equal(plan(pack,weapon,false,false,[pack,target,ally1,ally1]).precisionDmg,0);
assert.equal(collectStrikeDamageRiders(pack,target,weapon,[pack,target,ally1,ally2],{critical:false,offGuard:false}).riders.length,0);
const sneaky={...hero,level:14,sneakAttackDice:3,sneakAttackDie:6,feats:[feat('Sly Striker')]};
const agile={...weapon,traits:['Agile']};
assert.equal(plan(sneaky,agile,false,false).precisionDmg,8);
assert.equal(plan({...sneaky,level:8},agile,false,false).precisionDmg,4);
assert.equal(plan(sneaky,agile,true,false).precisionDmg,16);
assert.equal(plan(sneaky,agile,false,true).precisionDmg,12); // ordinary Sneak Attack only
assert.equal(plan(sneaky,weapon,false,false).precisionDmg,0);
// A scoped rider's explicit underlying type and critical-inclusion mode
// survive the native settlement and packet IWR boundary. Synthetic candidates
// exercise semantics, not permission to activate new imported rules.
const reviewedRider=collectStrikeDamageRiders(pack,target,weapon,[pack,target,ally1,ally2],{critical:true,offGuard:false,tileMap:tiles}).riders[0];
assert.ok(reviewedRider);
const original:StrikeDamageRider={...reviewedRider,count:1,sides:4,doubleOnCritical:undefined};
const mixed:StrikeDamageRider[]=[
 {...original,id:'base-precision',type:'slashing',category:'precision',criticalOnly:false},
 {...original,id:'other-precision',type:'fire',category:'precision',criticalOnly:false,doubleOnCritical:false},
 {...original,id:'crit-only',type:'cold',category:'ordinary',criticalOnly:true},
 {...original,id:'persistent',type:'acid',category:'persistent',criticalOnly:false,doubleOnCritical:false},
];
const normalRiders=settleStrikeDamageRiders(mixed,false,die,weapon.damageType);
assert.equal(normalRiders.precision,4);
assert.deepEqual(normalRiders.packets,[{amount:4,type:'fire',precision:4}]);
assert.deepEqual(normalRiders.persistent.map(x=>[x.type,x.formula]),[['acid','1d4']]);
const criticalRiders=settleStrikeDamageRiders(mixed,true,die,weapon.damageType);
assert.equal(criticalRiders.precision,8);
assert.deepEqual(criticalRiders.packets,[{amount:4,type:'fire',precision:4},{amount:4,type:'cold'}]);
assert.deepEqual(criticalRiders.persistent.map(x=>[x.type,x.formula]),[['acid','1d4']]);
const packets=[{type:'slashing',amount:14+criticalRiders.precision,precision:criticalRiders.precision},...criticalRiders.packets];
assert.equal(resolveDamagePackets({...target,hasPrecisionImmunity:true},packets).total,18);
assert.equal(resolveDamagePackets({...target,resistances:[{type:'fire',value:3}]},packets).total,27);
let invalidDraws=0;
assert.throws(()=>settleStrikeDamageRiders([mixed[0],mixed[0]],true,()=>{invalidDraws++;return 4},weapon.damageType));
assert.equal(invalidDraws,0);
assert.throws(()=>settleStrikeDamageRiders([mixed[0]],true,()=>5,weapon.damageType));
const hit=plan(pack,weapon,false,false,[pack,target,ally1,ally2]);
assert.equal(hit.baseDmg,11);
assert.equal(resolveDamagePackets({...target,hasPrecisionImmunity:true},[{amount:hit.baseDmg,type:weapon.damageType,precision:hit.precisionDmg}]).total,7);
const pd=plan(lethal,bare,true);
const applied=applyCombatDamage([lethal,target],{targetId:target.id,rawDamage:pd.baseDmg,damageType:bare.damageType,isCrit:true,extra:{persistent:pd.persistentOnHit}},hero.id,()=>{throw Error('unexpected die')});
assert.equal(applied.state.find(c=>c.id===target.id)?.conditions.filter(c=>c.name==='Persistent Damage').length,2);
// Both source families share geometry, but ordinary monster damage is not precision.
const wolf={...hero,id:'wolf',side:'enemy' as const,packAttackFormula:'1d4'};
const prey={...target,side:'pc' as const};
const wolfA={...ally1,id:'wolf-a',side:'enemy' as const};
const wolfB={...ally2,id:'wolf-b',side:'enemy' as const};
const wolves=[wolf,prey,wolfA,wolfB];
const wolfHit=(state:Combatant[],map:Map<string,GridTile>|undefined=tiles,crit=false)=>planStrikeDamage(wolf,prey,weapon,state,1,crit,false,false,{tileMap:map},die);
assert.equal(wolfHit(wolves).baseDmg,11);
assert.equal(wolfHit(wolves).precisionDmg,0);
assert.equal(wolfHit(wolves,tiles,true).baseDmg,22);
assert.equal(wolfHit([wolf,prey,wolfA,wolfA]).baseDmg,7);
assert.equal(wolfHit([wolf,prey,wolfA,{...wolfB,weapons:[{...weapon,handsRequired:1}],heldWeaponHands:{}}]).baseDmg,7);
assert.equal(wolfHit([wolf,prey,wolfA,{...wolfB,zFt:20}]).baseDmg,7);
assert.equal(planStrikeDamage(wolf,prey,weapon,wolves,1,false,false,false,undefined,die).baseDmg,7);
const farAlly={...wolfB,x:3,weapons:[{...weapon,reachFt:10}]};
const wallMap=new Map<string,GridTile>([['2,0',{x:2,y:0,terrain:'wall'} as GridTile]]);
assert.equal(countAlliesWithMeleeReach(wolf,prey,[wolf,prey,wolfA,farAlly],tiles),2);
assert.equal(wolfHit([wolf,prey,wolfA,farAlly],wallMap).baseDmg,7);
assert.equal(countAlliesWithMeleeReach(pack,target,[pack,target,ally1,ally2],tiles),2);
assert.equal(countAlliesWithMeleeReach(pack,target,[pack,target,ally1,ally2],undefined),0);
const passive=(name:string,description:string):EnemyAbility=>({name,description,type:'passive',actions:'free'});
const ordinarySneak=passive('Sneak Attack','The runaway blueblood deals an extra 1d6 damage to @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard] creatures.');
const precisionSneak=passive('Sneak Attack','The spy deals an extra 2d6 precision damage to off-guard creatures.');
assert.deepEqual(publishedMonsterStrikeRider(ordinarySneak),{formula:'1d6',category:'ordinary',predicate:'off-guard'});
assert.deepEqual(publishedMonsterStrikeRider(precisionSneak),{formula:'2d6',category:'precision',predicate:'off-guard'});
assert.equal(publishedMonsterStrikeRider({...precisionSneak,type:'manual'}),undefined);
assert.equal(publishedMonsterStrikeRider(passive('Sneak Attack','The spy deals 1d6 extra fire damage to off-guard creatures.')),undefined);
assert.equal(publishedMonsterStrikeRider(passive('Sneak Attack','The spy deals 1d6 extra precision damage to any creature.')),undefined);
assert.deepEqual(monsterStrikeRiders({...wolf,abilities:[ordinarySneak,ordinarySneak]}).filter(r=>r.predicate==='off-guard'),[]);
const rogueMonster={...hero,side:'enemy' as const,monsterSneakFormula:'9d6',abilities:[ordinarySneak]};
assert.equal(plan(rogueMonster,weapon,false,true).baseDmg,11);
assert.equal(plan(rogueMonster,weapon,false,true).precisionDmg,0);
assert.equal(plan(rogueMonster,weapon,false,false).baseDmg,7);
const monsterPrecision={...rogueMonster,abilities:[precisionSneak]};
assert.equal(plan(monsterPrecision,weapon,true,true).baseDmg,30);
assert.equal(plan(monsterPrecision,weapon,true,true).precisionDmg,16);
const javelin={...weapon,isRanged:true,traits:['Thrown'],group:'dart' as const};
const spear={...weapon,isRanged:true,traits:['Thrown-20']};
assert.equal(sneakAttackWeaponEligible(javelin),true);
// Player Core 2 Devise a Stratagem expressly requires agile or finesse for thrown weapons.
assert.equal(investigatorWeapon(javelin),false);
assert.equal(investigatorWeapon({...javelin,traits:['Thrown','Agile']}),true);
assert.equal(plan(sneaky,javelin,false,true).precisionDmg,12);
assert.equal(plan(sneaky,javelin,false,false).precisionDmg,8);
assert.equal(sneakAttackWeaponEligible(spear),false);
assert.equal(investigatorWeapon(spear),false);
assert.equal(plan(sneaky,spear,false,true).precisionDmg,0);
assert.equal(plan(sneaky,spear,false,false).precisionDmg,0);
assert.equal(plan(sneaky,{...spear,traits:['Thrown 20','Finesse']},false,true).precisionDmg,12);
console.log('Inherited Strike riders: context, precision, critical-only persistence, source identity and mitigation passed.');

import {resolveWeaponDice,rollWeaponDamage,type WeaponDiceOverride} from '../src/lib/rules/resolution/weaponDamage';
const baseDice={count:2,faces:8};
const dieChanges:WeaponDiceOverride[]=[
 {id:'upgrade-a',priority:10,mode:'upgrade'},
 {id:'upgrade-b',priority:10,mode:'upgrade'},
 {id:'crit-count',priority:20,mode:'count',value:3,outcome:'critical'},
 {id:'crit-faces',priority:20,mode:'faces',value:12,outcome:'critical'},
];
assert.deepEqual(resolveWeaponDice(baseDice,false,dieChanges),{count:2,faces:10,appliedIds:['upgrade-a','upgrade-b']});
assert.deepEqual(resolveWeaponDice(baseDice,true,dieChanges),{count:3,faces:12,appliedIds:['upgrade-a','upgrade-b','crit-count','crit-faces']});
assert.deepEqual(resolveWeaponDice(baseDice,true,[...dieChanges].reverse()),resolveWeaponDice(baseDice,true,dieChanges));
assert.equal(resolveWeaponDice(baseDice,false,[...dieChanges,{id:'down',priority:10,mode:'downgrade'}]).faces,8);
assert.deepEqual(baseDice,{count:2,faces:8});
assert.equal(resolveWeaponDice({count:1,faces:12},false,dieChanges).faces,12);
assert.equal(resolveWeaponDice({count:1,faces:4},false,[{id:'down',priority:0,mode:'downgrade'}]).faces,4);
assert.equal(resolveWeaponDice(baseDice,false,[]).faces,8);
assert.throws(()=>resolveWeaponDice(baseDice,false,[dieChanges[0],dieChanges[0]]));
assert.throws(()=>resolveWeaponDice(baseDice,false,[{id:'bad',priority:0,mode:'count',value:11}]));
const actualRoll=rollWeaponDamage({weaponDice:2,dieSize:8,flat:2,strikingDice:2,critical:true,fatalDie:12,deadlyDie:8,diceOverrides:dieChanges},s=>s);
assert.deepEqual(actualRoll.baseDice,[12,12,12]);
assert.deepEqual(actualRoll.deadly,[8]); // still based on two striking dice
assert.deepEqual(actualRoll.fatal,[12]);
assert.equal(actualRoll.total,96);

// Critical-hit immunity removes doubling, not the successful critical outcome
// or critical-only additions. Precision immunity is independent.
const critImmune={...target,immunities:['critical-hits']};
const critOnImmune=plan(pack,weapon,true,false,[pack,critImmune,ally1,ally2],critImmune);
assert.equal(critOnImmune.criticalImmune,true);
assert.equal(critOnImmune.baseDmg,11);
assert.equal(critOnImmune.precisionDmg,4);
assert.equal(plan(pack,weapon,true,false,[pack,target,ally1,ally2]).baseDmg,22);
assert.equal(resolveDamagePackets({...critImmune,hasPrecisionImmunity:true},[{type:'slashing',amount:critOnImmune.baseDmg,precision:critOnImmune.precisionDmg}]).total,7);
const fatalWeapon={...weapon,traits:['fatal-d12','deadly-d8']};
const maxRoll=(s:number)=>s;
const fatalOnImmune=planStrikeDamage(hero,critImmune,fatalWeapon,[hero,critImmune],1,true,false,false,{tileMap:tiles},maxRoll);
assert.equal(fatalOnImmune.baseDmg,35); // d12 + 3, fatal d12, deadly d8
assert.equal(planStrikeDamage(hero,target,fatalWeapon,[hero,target],1,true,false,false,{tileMap:tiles},maxRoll).baseDmg,50);
assert.deepEqual(plan(lethal,bare,true,false,[lethal,critImmune],critImmune).persistentOnHit.map(p=>[p.type,p.formula]),[['bleed','1d4'],['acid','1d4']]);
const immuneTyped=settleStrikeDamageRiders(mixed,true,die,weapon.damageType,true);
assert.equal(immuneTyped.precision,4);
assert.deepEqual(immuneTyped.packets,[{amount:4,type:'fire',precision:4},{amount:4,type:'cold'}]);
const extraTypeWeapon={...weapon,damageComponents:[{formula:'1d8+3',type:'slashing'},{formula:'1d4',type:'fire'}]};
const immuneTypedStrike=planStrikeDamage(hero,critImmune,extraTypeWeapon,[hero,critImmune],1,true,false,false,{tileMap:tiles},die);
assert.equal(immuneTypedStrike.baseDmg,7);
assert.equal(immuneTypedStrike.extraPackets.find(p=>p.type==='fire')?.amount,4);

import {alterDamageDice,type DamageDiceAlteration} from '../src/lib/rules/resolution/damageAlterations';
const changes:DamageDiceAlteration[]=[
 {id:'count',targetId:'other-precision',priority:10,property:'dice-number',mode:'add',value:1},
 {id:'faces',targetId:'other-precision',priority:20,property:'dice-faces',mode:'upgrade',value:null},
 {id:'type',targetId:'other-precision',priority:30,property:'damage-type',mode:'override',value:'electricity'},
 {id:'zero',targetId:'base-precision',priority:10,property:'dice-number',mode:'override',value:0},
];
const alterationResult=alterDamageDice(mixed,changes);
assert.deepEqual(alterationResult,alterDamageDice(mixed,[...changes].reverse()));
assert.equal(mixed[1].type,'fire');
assert.equal(mixed[1].count,1);
assert.equal(alterationResult.terms[1].type,'electricity');
assert.equal(alterationResult.terms[1].count,2);
assert.equal(alterationResult.terms[1].sides,6);
const alteredRiders=settleStrikeDamageRiders(mixed,true,maxRoll,weapon.damageType,false,changes);
assert.equal(alteredRiders.precision,0);
assert.deepEqual(alteredRiders.packets,[{amount:12,type:'electricity',precision:12},{amount:4,type:'cold'}]);
assert.equal(alteredRiders.alterationTrace?.length,4);
assert.equal(resolveDamagePackets({...target,resistances:[{type:'electricity',value:5}]},alteredRiders.packets).total,11);
assert.throws(()=>alterDamageDice(mixed,[{...changes[0],targetId:'not-present'}]));
assert.throws(()=>alterDamageDice(mixed,[changes[0],changes[0]]));
const doubledPersistent=mixed.map(r=>r.id==='persistent'?{...r,doubleOnCritical:true}:r);
let invalidAlterationDraws=0;
const forbiddenRoll=()=>{invalidAlterationDraws++;return 4};
assert.throws(()=>settleStrikeDamageRiders(doubledPersistent,true,forbiddenRoll,weapon.damageType,false,[{id:'huge',targetId:'persistent',priority:0,property:'dice-number',mode:'override',value:99}]),/native formula bounds/);
assert.throws(()=>settleStrikeDamageRiders(mixed,true,forbiddenRoll,weapon.damageType,false,[{id:'bleed',targetId:'other-precision',priority:0,property:'damage-type',mode:'override',value:'bleed'}]),/persistent damage timing/);
assert.equal(invalidAlterationDraws,0);
const actualPackRider=collectStrikeDamageRiders(pack,target,weapon,[pack,target,ally1,ally2],{critical:false,offGuard:false,tileMap:tiles}).riders[0];
assert.ok(actualPackRider);
const packState=[pack,target,ally1,ally2];
const alteredPack=planStrikeDamage(pack,target,weapon,packState,1,false,false,false,{tileMap:tiles,riderAlterations:[
 {id:'fixture:pack-type',targetId:actualPackRider.id,priority:0,property:'damage-type',mode:'override',value:'fire'},
]},die);
assert.equal(alteredPack.baseDmg,7);
assert.equal(alteredPack.precisionDmg,0);
assert.deepEqual(alteredPack.extraPackets,[{type:'fire',amount:4,precision:4}]);
assert.equal(plan(pack,weapon,false,false,packState).precisionDmg,4);

// Exact action-local base dice overrides are consumed by the native Strike planner.
const scopedDice=planStrikeDamage(hero,target,weapon,[hero,target],1,false,false,false,{tileMap:tiles,diceOverrides:[{id:'fixture:faces',priority:10,mode:'faces',value:12},{id:'fixture:count',priority:10,mode:'count',value:2}]},maxRoll);
assert.equal(scopedDice.baseDmg,27);
assert.deepEqual(scopedDice.weaponDiceOverrideIds,['fixture:count','fixture:faces']);
assert.equal(planStrikeDamage(hero,target,weapon,[hero,target],1,false,false,false,{tileMap:tiles},maxRoll).baseDmg,11);
assert.equal(weapon.damageDice,1);

import {rollStrikeCheck} from '../src/lib/rules/integration/strikeCheck';
// Contributions affect this roll only, with ordinary typed stacking and natural degrees.
let scopedRolls=[19,4];
const scopedCheck=rollStrikeCheck(hero,target.id,weapon,10,20,()=>scopedRolls.shift()!,{
 misfortune:'fixture:misfortune',modifiers:[{source:'fixture:status',type:'status',value:2}],
 degreeAdjustments:[{source:'fixture:degree',from:'failure',shift:1}],
});
assert.equal(scopedCheck.nat,4);
assert.equal(scopedCheck.total,16);
assert.equal(scopedCheck.degree,'success');
assert.equal(scopedRolls.length,0);
assert.equal(rollStrikeCheck(hero,target.id,weapon,10,20,()=>4).degree,'failure');
let cancelledDraws=0;
const cancelledCheck=rollStrikeCheck(hero,target.id,weapon,10,20,()=>{cancelledDraws++;return 10},{fortune:'fixture:fortune',misfortune:'fixture:misfortune'});
assert.equal(cancelledCheck.fortuneCancelled,true);
assert.equal(cancelledDraws,1);
const substitutedCheck=rollStrikeCheck(hero,target.id,weapon,10,20,()=>{throw Error('unexpected die')},{substitution:{source:'fixture:substitution',value:20,effectType:'fortune'}});
assert.equal(substitutedCheck.degree,'criticalSuccess');

import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {normalizeTraits} from '../src/lib/rules/traits/traitRegistry';
const volleyBow={...weapon,isRanged:true,rangeIncrement:100,traits:['Volley 30 ft','Deadly d10']};
const volleyArcher={...hero,feats:[],weapons:[volleyBow]};
for(const spelling of ['Volley 30 ft','volley-30','Volley 30']){
 for(const [squares,expected] of [[5,-2],[6,-2],[7,0]]){
  const defender={...target,x:squares};
  const result=getEffectiveAttackBonus(volleyArcher,{...volleyBow,traits:[spelling]},defender,0);
  assert.equal(result.modifierTrace.find(t=>t.applied&&t.modifier.source==='Volley')?.modifier.value??0,expected);
 }
}
assert.equal(normalizeTraits(['Volley 30 ft','Volley 20 ft'],'weapon').conflicts.includes('volley'),true);
assert.equal(normalizeTraits(['Volley 30 ft garbage'],'weapon').inputs[0].status,'invalid-parameter');
assert.equal(normalizeTraits(['Volley 0 ft'],'weapon').inputs[0].status,'invalid-parameter');

import {supportedStrikeTraits} from '../src/lib/rules/integration/atomicStrike';
for(const traits of [['Deadly d10','Volley 30 ft'],['deadly-d10','fatal-d12'],['Two-Hand d10'],['Fatal Aim d12'],['versatile piercing'],['Versatile P']])assert.equal(supportedStrikeTraits(traits),true,traits.join(','));
for(const traits of [['Deadly d7'],['Fatal d12','Fatal d10'],['Two-Hand 2d10'],['Volley 0 ft'],['Scatter 10 ft'],['unknown-trait']])assert.equal(supportedStrikeTraits(traits),false,traits.join(','));

// Alternate statistics replace the base; situational candidates are stacked once.
const alternateActor={...hero,feats:[],conditions:[]};
const alternateOptions={baseStatistic:{sourceId:'fixture:alternate',total:14,attribute:'int' as const},extraModifiers:[{source:'fixture:status',type:'status' as const,value:2},{source:'fixture:weaker',type:'status' as const,value:1}],modifierAdjustments:[{id:'fixture:adjust',priority:0,target:{source:'fixture:status'},mode:'override' as const,value:3}]};
const alternateResult=getEffectiveAttackBonus(alternateActor,weapon,target,1,alternateOptions);
assert.equal(alternateResult.bonus,12); // 14 - 5 MAP + 3 status
assert.equal(alternateResult.baseStatisticSource,'fixture:alternate');
assert.equal(alternateResult.modifierAdjustmentTrace?.length,1);
assert.equal(getEffectiveAttackBonus(alternateActor,weapon,target,0).bonus,10);
assert.equal(weapon.attackBonus,10);
assert.throws(()=>getEffectiveAttackBonus(alternateActor,weapon,target,0,{...alternateOptions,attackAttributeOverride:'str'}));
assert.throws(()=>getEffectiveAttackBonus(alternateActor,weapon,target,0,{baseStatistic:{sourceId:'',total:14,attribute:'int'}}));

import {settlePendingStrikeRoll} from '../src/lib/rules/integration/atomicStrike';
const pendingRoll={natural:9,bonus:10,ac:20,degreeAdjustments:[{source:'fixture:degree',from:'failure' as const,shift:1 as const}]};
assert.equal(settlePendingStrikeRoll(pendingRoll).degree,'success');
assert.equal(settlePendingStrikeRoll({...pendingRoll,ac:30}).degree,'criticalFailure');
assert.equal(settlePendingStrikeRoll({...pendingRoll,natural:20}).degree,'criticalSuccess');
assert.equal(settlePendingStrikeRoll({...pendingRoll,degreeAdjustments:undefined}).degree,'failure');
assert.equal(settlePendingStrikeRoll(JSON.parse(JSON.stringify(pendingRoll))).degree,'success');

import {snapshotStrikeDamageContributions} from '../src/lib/rules/integration/atomicStrike';
const damageInput={diceOverrides:[{id:'fixture:deferred-faces',priority:0,mode:'faces' as const,value:12}],riderAlterations:[{id:'fixture:deferred-type',targetId:actualPackRider.id,priority:0,property:'damage-type' as const,mode:'override' as const,value:'fire'}]};
const capturedDamage=snapshotStrikeDamageContributions(damageInput)!;
damageInput.diceOverrides[0].value=4;
damageInput.riderAlterations[0].value='cold';
const restoredDamage=JSON.parse(JSON.stringify(capturedDamage));
const deferredDamage=planStrikeDamage(pack,target,weapon,packState,1,false,false,false,{tileMap:tiles,...restoredDamage},maxRoll);
assert.equal(deferredDamage.baseDmg,15);
assert.deepEqual(deferredDamage.extraPackets,[{type:'fire',amount:4,precision:4}]);
assert.deepEqual(deferredDamage.weaponDiceOverrideIds,['fixture:deferred-faces']);
assert.equal(plan(pack,weapon,false,false,packState).baseDmg,11);
assert.equal(snapshotStrikeDamageContributions(),undefined);

import {projectEphemeralModifiers,type EphemeralModifierOccurrence} from '../src/lib/rules/integration/ephemeralModifiers';
import type {RuleContext} from '../src/lib/rules/core/contracts';
const ephemeralSource={id:'fixture:ephemeral',kind:'feat' as const,name:'Fixture'};
const ephemeralContext:RuleContext={actorId:hero.id,targetIds:[target.id,'other'],source:ephemeralSource,actionId:'basic:strike',traits:{},options:['fixture:enabled'],facts:{},instance:{id:'child',rootId:'root',actionId:'basic:strike',actorId:hero.id,mode:'subordinate',parentId:'parent'},roll:{id:'attack-roll',kind:'attack',selector:'attack',subjectId:hero.id,opposingId:target.id}};
const ephemeralRow:EphemeralModifierOccurrence={id:'occurrence',rootId:'root',instanceId:'child',rollId:'attack-roll',originId:hero.id,targetId:target.id,recipient:'origin',modifier:{id:'modifier',source:ephemeralSource,selector:'attack',type:'status',value:2,predicate:{option:'fixture:enabled'}}};
assert.equal(projectEphemeralModifiers(ephemeralContext,[ephemeralRow]).modifiers[0].value,2);
assert.equal(projectEphemeralModifiers({...ephemeralContext,options:[]},[ephemeralRow]).modifiers.length,0);
assert.equal(projectEphemeralModifiers({...ephemeralContext,roll:{...ephemeralContext.roll!,opposingId:'other'}},[ephemeralRow]).modifiers.length,0);
assert.equal(projectEphemeralModifiers({...ephemeralContext,instance:{...ephemeralContext.instance!,id:'sibling'}},[ephemeralRow]).modifiers.length,0);
assert.equal(projectEphemeralModifiers({...ephemeralContext,roll:undefined},[ephemeralRow]).modifiers.length,0);
assert.throws(()=>projectEphemeralModifiers(ephemeralContext,[ephemeralRow,ephemeralRow]));
const ephemeralSave:RuleContext={...ephemeralContext,roll:{id:'save-roll',kind:'save',selector:'fortitude',subjectId:target.id,opposingId:hero.id}};
const targetEffect:EphemeralModifierOccurrence={...ephemeralRow,rollId:'save-roll',recipient:'target',modifier:{...ephemeralRow.modifier,selector:'fortitude',value:-2}};
assert.equal(projectEphemeralModifiers(ephemeralSave,[targetEffect]).modifiers[0].value,-2);
assert.equal(projectEphemeralModifiers(ephemeralSave,[{...targetEffect,recipient:'origin'}]).modifiers.length,0);
assert.equal(projectEphemeralModifiers(ephemeralContext,[targetEffect]).modifiers.length,0);

import {getEffectiveAC} from '../src/lib/rules/combat/statistics';
const defenseContext:RuleContext={...ephemeralContext,roll:{id:'defense-roll',kind:'attack',selector:'ac',subjectId:target.id,opposingId:hero.id}};
const defenseRow:EphemeralModifierOccurrence={...ephemeralRow,id:'defensive',rollId:'defense-roll',recipient:'target',modifier:{...ephemeralRow.modifier,selector:'ac',type:'circumstance',value:2}};
const defenseModifiers=projectEphemeralModifiers(defenseContext,[defenseRow]).modifiers;
assert.equal(defenseModifiers.length,1);
const defenseTarget={...target,ac:20,feats:[],conditions:[]};
const defenseAttacker={...hero,feats:[]};
const defenseState=[defenseAttacker,defenseTarget];
const baseDefense=getEffectiveAC(defenseTarget,defenseAttacker,defenseState,tiles,{ranged:true});
const scopedDefense=getEffectiveAC(defenseTarget,defenseAttacker,defenseState,tiles,{ranged:true,extraCircumstanceAC:1,extraModifiers:defenseModifiers});
assert.equal(scopedDefense.ac,baseDefense.ac+2);
assert.equal(scopedDefense.modifierTrace.find(t=>t.modifier.source==='Defensive reaction')?.applied,false);
assert.equal(getEffectiveAC(defenseTarget,defenseAttacker,defenseState,tiles,{ranged:true}).ac,baseDefense.ac);
assert.equal(projectEphemeralModifiers(ephemeralContext,[defenseRow]).modifiers.length,0);
assert.equal(defenseTarget.ac,20);
