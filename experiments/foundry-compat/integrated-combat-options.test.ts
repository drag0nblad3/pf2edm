import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../../src/types/pf2e';
import {resolveRageRollOption,resolveObservedRollOption} from '../../src/lib/rules/imports/foundryCombatOptions';
import {planStrikeDamage} from '../../src/lib/rules/integration/strikeDamage';
import {combatContextOptions} from '../../src/lib/rules/integration/combatContextOptions';
import type {RuleSource} from '../../src/lib/rules/core/contracts';
const weapon={id:'sword',name:'Sword',attackBonus:15,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as unknown as WeaponAttack;
const owner={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:1,className:'Barbarian',playerSubclass:'Fury',actionsRemaining:3,currentHp:30,maxHp:30,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false} as unknown as Combatant;
const target={...owner,id:'target',side:'enemy' as const,x:1};
for(const state of [false,true]){
 const r=resolveRageRollOption(owner.id,state,'translated');
 assert.equal(r.active,state);assert.equal(r.mode,state?'translated':'inactive');assert.equal(r.issue,undefined);
 assert.equal(resolveRageRollOption(owner.id,state,'native').active,state);
}
const source:RuleSource={id:'test:pack',name:'Pack Attack',kind:'feat'};
const rule={key:'RollOption',domain:'damage',option:'pack-attack',toggleable:true};
const binding={domain:'damage' as const,option:'pack-attack',toggleable:true};
for(const active of [false,true]){
 const result=resolveObservedRollOption(owner.id,source,'test:pack/rule:0',rule,binding,active,'translated');
 assert.equal(result.active,active);assert.equal(result.mode,'translated');assert.equal(result.issue,undefined);
}
for(const bad of [{...rule,domain:'attack'},{...rule,option:'other'},{...rule,removeAfterRoll:true},{...rule,toggleable:false}]){
 const result=resolveObservedRollOption(owner.id,source,'test:pack/rule:0',bad,binding,true,'translated');
 assert.equal(result.mode,'fallback');assert.equal(result.active,true);assert.equal(result.issue?.code,'foundry-roll-option-fallback');
}
let cases=0;
for(let level=1;level<=20;level++)for(const raging of [false,true])for(const agile of [false,true])for(const ranged of [false,true])for(const critical of [false,true])for(const side of ['pc','enemy'] as const){
 const a={...owner,level,side,conditions:raging?[{name:'Raging' as const}]:[]},w={...weapon,isRanged:ranged,traits:agile?['Agile']:[]};
 const t={...target,side:side==='pc'?'enemy' as const:'pc' as const};
 const legacy=planStrikeDamage(a,t,w,[a,t],1,critical,false,false,{foundryMode:'native'},s=>Math.min(4,s));
 const pilot=planStrikeDamage(a,t,w,[a,t],1,critical,false,false,{foundryMode:'translated'},s=>Math.min(4,s));
 const {foundryPilot:oldTrace,...oldPlan}=legacy;
 const {foundryPilot:newTrace,...newPlan}=pilot;
 // Flat modifier diagnostic mode is independent of the option migration.
 const {foundryModifierPilot:_a,...oldResult}=oldPlan;
 const {foundryModifierPilot:_b,...newResult}=newPlan;
 assert.deepEqual(newResult,oldResult);
 assert.equal(newTrace.rage,side==='pc'&&raging?'translated':'inactive');
 assert.equal(a.conditions.length,Number(raging));cases++;
}
console.log(JSON.stringify({scope:'observed Rage roll option, all levels, agility, range, critical damage and NPC fallback',cases}));

import {rollObservedAttackNatural,resolveSureStrikeFortune} from '../../src/lib/rules/imports/foundryAttackFortune';
import {rollStrikeCheck} from '../../src/lib/rules/integration/strikeCheck';
let fortuneCases=0;
for(let first=1;first<=20;first++)for(let second=1;second<=20;second++)for(const active of [false,true])for(const devised of [false,true]){
 const a={...owner,conditions:active?[{name:'Sure Strike' as const}]:[],...(devised?{devisedTargetId:target.id,devisedRoll:7}:{})};
 const rollFor=()=>{let draws=0;return {roll:(sides:number)=>{assert.equal(sides,20);return [first,second][draws++];},count:()=>draws};};
 const native=rollFor(),pilot=rollFor();
 const legacy=rollStrikeCheck(a,target.id,8,19,native.roll,'native');
 const result=rollStrikeCheck(a,target.id,8,19,pilot.roll,'translated');
 assert.deepEqual(result,legacy);
 assert.equal(pilot.count(),devised?0:active?2:1);
 assert.equal(pilot.count(),native.count());
 assert.equal(result.nat,devised?7:active?Math.max(first,second):first);
 fortuneCases++;
}
assert.equal(resolveSureStrikeFortune(owner.id,true,'translated').mode,'translated');
const dice=[1,20];const fortune=rollObservedAttackNatural(owner.id,true,()=>dice.shift()!,'translated');
assert.equal(fortune.natural,20);assert.deepEqual(fortune.dice,[1,20]);assert.equal(dice.length,0);
assert.equal(resolveSureStrikeFortune(owner.id,false,'translated').mode,'inactive');
console.log(JSON.stringify({scope:'Sure Strike source-backed fortune, RNG consumption and substitution precedence',fortuneCases}));
