import { getEffectiveAttackBonus, getEffectiveAC, resolveEffectiveSave } from '../src/lib/combatEngine';
import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack } from '../src/types/pf2e';
import { validateStrike, rollStrikeCheck } from '../src/lib/rules/integration/strikeCheck';
import { planStrikeDamage } from '../src/lib/rules/integration/strikeDamage';
import { applyCombatDamage } from '../src/lib/rules/integration/combatDamage';
import { rollFormula } from '../src/lib/pf2eRules';
const weapon={id:'sword',name:'Sword',attackBonus:9,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as unknown as WeaponAttack;
const actor={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:1,actionsRemaining:3,currentHp:20,maxHp:20,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false} as unknown as Combatant;
const target={...actor,id:'enemy',name:'Enemy',side:'enemy' as const,x:1};
const state=[actor,target],tiles=new Map();
assert.equal(validateStrike(actor,target,weapon,state,tiles,1,true).allowed,true);
assert.equal(validateStrike(actor,{...target,x:3},weapon,state,tiles,1,true).allowed,false);
assert.equal(validateStrike({...actor,conditions:[{name:'Restrained'}]},target,weapon,state,tiles,1,true).allowed,false);
assert.equal(validateStrike({...actor,conditions:[{name:'Stunned',value:1}]},target,weapon,state,tiles,1,true).allowed,false);
assert.equal(validateStrike(actor,target,{...weapon,reload:1,loaded:false},state,tiles,1,true).allowed,false);
const exhausted={...actor,actionsRemaining:0};
assert.equal(validateStrike(exhausted,target,weapon,[exhausted,target],tiles,1,true).allowed,false);
assert.equal(validateStrike(exhausted,target,weapon,[exhausted,target],tiles,0,false).allowed,true);
let count=0;
const devised={...actor,devisedTargetId:target.id,devisedRoll:15};
const check=rollStrikeCheck(devised,target.id,9,20,()=>{count++;return 1});
assert.equal(check.nat,15);assert.equal(check.degree,'success');assert.equal(count,0);
const fortune={...actor,conditions:[{name:'Sure Strike' as const}]};
const dice=[2,18];assert.equal(rollStrikeCheck(fortune,target.id,9,20,()=>dice.shift()!).nat,18);assert.equal(dice.length,0);
assert.equal(rollFormula('2d6+3',()=>4).total,11);
const die=(s:number)=>{assert.equal(s,8);return 4};
const hit=planStrikeDamage(actor,target,weapon,state,1,false,false,false,undefined,die);
assert.equal(hit.baseDmg,7);assert.equal(hit.precisionDmg,0);
const critical=planStrikeDamage(actor,target,weapon,state,1,true,false,false,undefined,die);
assert.equal(critical.baseDmg,14);
const sneaky={...actor,sneakAttackDice:1,sneakAttackDie:6};
const agile={...weapon,traits:['Agile']};
const sneak=planStrikeDamage(sneaky,target,agile,state,1,true,true,false,undefined,()=>4);
assert.equal(sneak.baseDmg,22);assert.equal(sneak.precisionDmg,8);
const fakeAgile=planStrikeDamage(sneaky,target,{...weapon,traits:['not-agile']},state,1,false,true,false,undefined,()=>4);
assert.equal(fakeAgile.precisionDmg,0);
const damaged=applyCombatDamage(state,{targetId:target.id,rawDamage:hit.baseDmg,damageType:weapon.damageType},actor.id,()=>{throw Error('unexpected roll')});
assert.equal(damaged.state[1].currentHp,13);assert.equal(target.currentHp,20);
console.log('Shared Strike preflight, injected attack and damage planning passed.');

const stacked={...actor,conditions:[{name:'Prone' as const},{name:'Frightened' as const,value:2},{name:'Enfeebled' as const,value:3},{name:'Stupefied' as const,value:1},{name:'Aided' as const,value:2},{name:'Guidance' as const},{name:'Guidance Armed' as const},{name:'Courageous' as const}]};
const extra=[{source:'Sweep',type:'circumstance' as const,value:1},{source:'Prepared Aid',type:'circumstance' as const,value:3}];
const typed=getEffectiveAttackBonus(stacked,weapon,target,0,{includeGuidance:true,extraModifiers:extra});
assert.equal(typed.bonus,8); // 9 -3 status -2 circumstance +1 status +3 circumstance
assert.equal(typed.modifierTrace.filter(t=>t.applied&&t.modifier.type==='circumstance'&&t.modifier.value>0).length,1);
assert.equal(getEffectiveAttackBonus(stacked,weapon,target,0,{includeGuidance:true,extraModifiers:extra,ignoreCircumstancePenalties:true}).bonus,10);
assert.equal(getEffectiveAttackBonus(stacked,weapon,target,0,{includeGuidance:true,extraModifiers:extra,attackAttributeOverride:'int'}).bonus,9);
assert.equal(typed.modifierTrace.filter(t=>t.applied&&t.modifier.type==='status'&&t.modifier.value>0).length,1);
console.log('Typed Strike modifiers, Guidance, Aid, Sweep and attribute override passed.');

const defense={...actor,ac:18,saves:{fortitude:7,reflex:6,will:5},shieldHeld:true,shield:{name:'Steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},conditions:[
 {name:'Shield Raised' as const},{name:'Taking Cover' as const},{name:'Grabbed' as const},{name:'Frightened' as const,value:2},{name:'Lay on Hands AC' as const,value:2},{name:'Reinforced' as const}
]};
const acInfo=getEffectiveAC(defense,null,[defense],tiles,{extraCircumstanceAC:3});
assert.equal(acInfo.ac,19); // 18 -2 status +2 status -2 off guard +3 circumstance
assert.equal(acInfo.circumstanceBonus,3);
assert.equal(acInfo.modifierTrace.filter(t=>t.applied&&t.modifier.type==='circumstance'&&t.modifier.value>0).length,1);
assert.equal(acInfo.modifierTrace.filter(t=>t.applied&&t.modifier.source==='Off-Guard').length,1);
const saveInfo=resolveEffectiveSave(defense,'fortitude',[{source:'larger status',type:'status',value:3},{source:'cover',type:'circumstance',value:2}]);
assert.equal(saveInfo.total,10);
assert.ok(saveInfo.trace.some(t=>t.modifier.source==='Reinforced'&&!t.applied));
console.log('Shared AC and save candidates, independent signs, and suppression attribution passed.');
