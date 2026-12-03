import assert from 'node:assert/strict';
import type {Combatant,ConditionInstance,WeaponAttack} from '../../src/types/pf2e';
import {resolveObservedStatusModifier} from '../../src/lib/rules/imports/foundryActiveModifiers';
import {combatStatusCandidates,combatConditionCandidates,combatStatusBonus} from '../../src/lib/rules/integration/combatConditionModifiers';
import {getEffectiveAttackBonus} from '../../src/lib/combatEngine';
import {stackModifiers} from '../../src/lib/rules/resolution/modifiers';
const bindings=[['bless','attack',1],['bane','attack',-1],['courageous','attack',1],['courageous','damage',1],['courageousFear','save-fear',1]] as const;
for(const [key,domain,value] of bindings){
 const r=resolveObservedStatusModifier(key,domain,value,'hero','translated');
 assert.equal(r.mode,'translated',JSON.stringify(r.issues));assert.equal(r.value,value);
 assert.equal(resolveObservedStatusModifier(key,domain,0,'hero','translated').mode,'inactive');
 assert.equal(resolveObservedStatusModifier(key,domain,value*2,'hero','translated').mode,'fallback');
}
assert.equal(resolveObservedStatusModifier('courageous','save-fear',1,'hero','translated').mode,'fallback');
assert.equal(resolveObservedStatusModifier('bless','damage',1,'hero','translated').mode,'fallback');
const weapon={id:'sword',name:'Sword',attackBonus:12,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Agile'],propertyRunes:[],potency:0} as unknown as WeaponAttack;
const hero={id:'hero',name:'Hero',side:'pc',level:5,conditions:[],weapons:[weapon],attacksThisTurn:0,currentHp:50,maxHp:50,tempHp:0,defeated:false,x:0,y:0,zFt:0} as unknown as Combatant;
const enemy={...hero,id:'enemy',side:'enemy' as const,x:1};
function withMode<T>(search:string,fn:()=>T):T{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{search}}});
 try{return fn();}finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window');}
}
let cases=0;
for(const bless of [false,true])for(const aura of [false,true])for(const courage of [false,true])for(const bane of [0,1,2])for(const frightened of [0,1,2,3])for(const vsId of [undefined,'enemy','other']){
 const conditions:ConditionInstance[]=[...(bless?[{name:'Blessed' as const}]:[]),...(aura?[{name:'Bless Aura' as const}]:[]),...(courage?[{name:'Courageous' as const}]:[]),...(bane?[{name:'Baned' as const,value:bane,vsId}]:[]),...(frightened?[{name:'Frightened' as const,value:frightened}]:[])];
 const a={...hero,conditions};
 for(const tag of ['attack','damage','save-fear'] as const){
  const native=combatStatusCandidates(a,tag,'native'),pilot=combatStatusCandidates(a,tag,'translated');
  assert.deepEqual(pilot,native);
  assert.equal(stackModifiers(pilot).total,Number(courage||tag==='attack'&&(bless||aura)));
 }
 for(const tag of ['attack-melee','attack-ranged','attack-spell','fortitude','skill'] as const){
  assert.deepEqual(combatConditionCandidates(a,tag,undefined,enemy.id,'translated'),combatConditionCandidates(a,tag,undefined,enemy.id,'native'));
 }
 const native=withMode('',()=>getEffectiveAttackBonus(a,weapon,enemy,0)),pilot=withMode('?foundryRules=1',()=>getEffectiveAttackBonus(a,weapon,enemy,0));
 assert.deepEqual(pilot,native);
 assert.equal(conditions.length,a.conditions.length);
 cases++;
}
console.log(JSON.stringify({scope:'Active Bless, Bane, Courageous Anthem native candidates, status stacking and actual attack bonuses',cases,bindings:bindings.length}));
