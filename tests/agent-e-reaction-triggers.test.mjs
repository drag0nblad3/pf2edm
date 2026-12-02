import test from 'node:test';
import assert from 'node:assert/strict';
import {matchReactionTrigger,createReactionEligibility} from '../src/lib/rules/resolution/reactionTriggers.mjs';
const e=(type='action.started',id='e')=>({id,type,transactionId:'tx',actorId:'actor',actionId:'test',targetIds:['r','other'],data:{}});
const traits=(...ids)=>ids.map(id=>({id}));
const strike=(type,f)=>matchReactionTrigger('reactive-strike',e(type),'r',f);
test('manipulate start and ranged attack window differ in disruption',()=>{
 const m=strike('action.started',{inMeleeReach:true,actionTraits:traits('manipulate')});
 assert.equal(m.eligible,true);assert.equal(m.effect.disruptOnCritical,true);assert.equal(m.effect.ignoreMap,true);assert.equal(m.effect.countTowardMap,false);
 const ranged=strike('check.before',{inMeleeReach:true,checkKind:'attack',rangedAttack:true});
 assert.equal(ranged.eligible,true);assert.equal(ranged.effect.disruptOnCritical,false);
 assert.equal(strike('action.started',{inMeleeReach:true,rangedAttack:true}).eligible,false);
 assert.equal(strike('action.started',{inMeleeReach:false,actionTraits:traits('manipulate')}).eligible,false);
});
test('movement triggers at departure or stationary end; not forced movement or entry',()=>{
 const f={inMeleeReach:true,voluntaryMove:true,actionTraits:traits('move')};
 assert.equal(strike('movement.leave',f).eligible,true);
 assert.equal(strike('movement.enter',f).eligible,false);
 assert.equal(strike('action.started',f).eligible,false);
 assert.equal(strike('action.completed',{...f,leftSquare:false}).eligible,true);
 assert.equal(strike('action.completed',{...f,leftSquare:true}).eligible,false);
 assert.equal(strike('movement.leave',{...f,voluntaryMove:false}).eligible,false);
});
test('Nimble Dodge is target and check scoped; strict visibility and encumbrance',()=>{
 const f={targetId:'r',checkKind:'attack',targetedByAttack:true,canSeeAttacker:true,encumbered:false,checkId:'attack-1'};
 const n=(type,facts)=>matchReactionTrigger('nimble-dodge',e(type),'r',facts);
 assert.deepEqual(n('check.before',f).effect,{kind:'scoped-ac-modifier',modifierType:'circumstance',value:2,checkId:'attack-1',targetId:'r'});
 assert.equal(n('check.before',{...f,canSeeAttacker:false}).eligible,false);
 assert.equal(n('check.before',{...f,encumbered:undefined}).eligible,false);
 assert.equal(n('check.before',{...f,targetId:'other'}).eligible,false);
 assert.equal(n('check.degree',f).eligible,false);
});
test('Shield Block requires actual positive physical attack damage and ready shield',()=>{
 const f={targetId:'r',damageFromAttack:true,shieldRaised:true,shieldUsable:true,shieldId:'shield',damageId:'dmg',damageComponents:[{type:'fire',amount:8},{type:'slashing',amount:1}]};
 const n=facts=>matchReactionTrigger('shield-block',e('damage.before'),'r',facts);
 assert.equal(n(f).eligible,true);assert.equal(n(f).effect.damageId,'dmg');
 assert.equal(n({...f,damageComponents:[{type:'fire',amount:8},{type:'slashing',amount:0}]}).eligible,false);
 assert.equal(n({...f,shieldUsable:false}).eligible,false);
 assert.equal(n({...f,damageFromAttack:false}).eligible,false);
 assert.equal(matchReactionTrigger('shield-block',e('damage.hpLost'),'r',f).eligible,false);
});
test('Reactive Shield occurs on melee Strike hit and reassesses the same check',()=>{
 const f={targetId:'r',checkKind:'attack',meleeStrike:true,attackerEnemy:true,degree:'success',shieldWielded:true,shieldUsable:true,shieldId:'s',checkId:'c'};
 const n=facts=>matchReactionTrigger('reactive-shield',e('check.degree'),'r',facts);
 assert.equal(n(f).effect.kind,'raise-shield-and-reassess');
 assert.equal(n({...f,degree:'failure'}).eligible,false);
 assert.equal(n({...f,meleeStrike:false}).eligible,false);
 assert.equal(n({...f,attackerEnemy:false}).eligible,false);
});
const grants=[{reactorId:'r',actionId:'reactive-strike',ruleId:'reactive-strike'},{reactorId:'r',actionId:'reactive-strike',ruleId:'reactive-strike'},{reactorId:'other',actionId:'reactive-strike',ruleId:'reactive-strike'}];
function provider(overrides={}) {return createReactionEligibility({
 grants:()=>grants,facts:(s,a,e,r)=>({inMeleeReach:s[r]===true,actionTraits:traits('manipulate')}),
 triggerAllowed:(s,a,e,g,id)=>!s.suppressed,legal:(s,a,e,g)=>s.available===true,...overrides,
});}
test('candidate discovery deduplicates grants, respects exact exceptions and resources',()=>{
 const p=provider(),state={r:true,other:true,available:true},event=e();
 assert.equal(p.candidates(state,{},event).length,2);
 assert.equal(p.candidates({...state,suppressed:true},{},event).length,0);
 assert.equal(p.candidates({...state,available:false},{},event).length,0);
 assert.equal(p.inspect({...state,suppressed:true},{},event).diagnostics[0].reason,'trigger-suppressed-or-unresolved');
 const c=p.candidates(state,{},event)[0];
 assert.equal(p.selected(state,{},event,c).effect.targetId,'actor');
 assert.throws(()=>p.selected({...state,r:false},{},event,c),/no longer eligible/);
 assert.throws(()=>p.selected(state,{},event,{...c,actionId:'fake'}),/no longer eligible/);
});
test('Step and Release exceptions are delegated by exact trigger ID, not blanket disabling',()=>{
 const p=provider({facts:()=>({inMeleeReach:true,voluntaryMove:true,actionTraits:traits('move','manipulate')}),triggerAllowed:(s,a,e,g,id)=>!s.suppress.includes(id)});
 const state={available:true,suppress:['reactive-strike:movement']};
 assert.equal(p.candidates(state,{},e('movement.leave')).length,0);
 assert.equal(p.candidates(state,{},e('action.started')).length,2);
 assert.equal(p.candidates({...state,suppress:['reactive-strike:manipulate']},{},e('action.started')).length,0);
});
test('unsupported or conflicting grant rules are not silently accepted',()=>{
 const p=provider({grants:()=>[{reactorId:'r',actionId:'x',ruleId:'unknown'}]});
 assert.equal(p.inspect({available:true,r:true},{},e()).diagnostics[0].reason,'unsupported-reaction');
 const q=provider({grants:()=>[grants[0],{...grants[0],ruleId:'shield-block'}]});
 assert.throws(()=>q.inspect({available:true,r:true},{},e()),/Conflicting/);
});
