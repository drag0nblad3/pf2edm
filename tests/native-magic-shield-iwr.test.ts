import {advanceElapsedConditions,persistentElapsedCondition} from '../src/lib/rules/integration/elapsedConditions';
import {consumeMagicShieldBlock} from '../src/lib/rules/integration/magicShieldBlock';
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {createDamageWindows,NativeDamageWindow} from '../src/lib/rules/integration/nativeDamageWindows';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';

const actor=(id:string,side:'pc'|'enemy'):Combatant=>({id,name:id,side,x:0,y:0,zFt:0,level:1,actionsRemaining:3,currentHp:30,maxHp:30,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,reactionAvailable:true,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:0,reflex:0,will:0},skills:{},immunities:[],weaknesses:[],resistances:[]} as unknown as Combatant);
const source=actor('source','enemy');
const target={...actor('target','pc'),conditions:[{name:'Magic Shield' as const,value:5,durationRounds:1}]};
const request={id:'shield-probe',actorId:source.id,actionId:'spell:test',targetIds:[target.id]};
const noRoll=()=>{throw Error('Unexpected damage response die');};
function run(t:Combatant,magical:boolean,choices:Parameters<typeof createDamageWindows>[1],amount=10){
 const windows=createDamageWindows(request,choices);
 const result=settleSaveOutcome([source,t],{packets:[{type:'fire',amount}],conditions:[],persistent:[]},{
  originId:source.id,targetId:t.id,turnOwnerId:source.id,fallbackDamageType:'fire',criticalDamage:false,magical,spell:magical,
  damageSource:{magical,ghostTouch:false},protectDamage:(s,p,d,m)=>windows.protect(s,t.id,magical,p,'test',d,m)
 },noRoll);
 windows.finish();return result;
}
function offer(t:Combatant,amount=10){
 try{run(t,true,[],amount);throw Error('Expected response window');}
 catch(e){if(!(e instanceof NativeDamageWindow))throw e;return e;}
}
const weak={...target,weaknesses:[{type:'fire',value:3}]};
const window=offer(weak,2);
assert.equal(window.event.data.amount,5);
const accepted=[{windowId:window.event.id,choiceId:window.choice.id}];
const result=run(weak,true,accepted,2);
assert.equal(result.damage,0,'Hardness is applied after weakness, not before IWR');
assert.equal(result.state[1].currentHp,30);
assert.equal(result.state[1].reactionAvailable,false);
assert.ok(result.state[1].conditions.some(c=>c.name==='Shield Spell Immunity'));
assert.ok(!result.state[1].conditions.some(c=>c.name==='Magic Shield'));
const resistant={...target,resistances:[{type:'fire',value:3}]};
const next=offer(resistant);
assert.equal(next.event.data.amount,7);
assert.equal(run(resistant,true,[{windowId:next.event.id,choiceId:next.choice.id}]).damage,2);
const declined=run(resistant,true,[{windowId:next.event.id,choiceId:null}]);
assert.equal(declined.damage,7);assert.equal(declined.state[1].reactionAvailable,true);
const immune=run({...target,immunities:['fire']},true,[]);
assert.equal(immune.damage,0);assert.equal(immune.state[1].reactionAvailable,true);
assert.equal(run(target,false,[]).damage,10);
assert.equal(run({...target,reactionAvailable:false},true,[]).damage,10);
console.log('native magical shield IWR response passed');

const mixed=[{type:'slashing',amount:2},{type:'fire',amount:8}];
const strikeInput={targetId:target.id,rawDamage:10,damageType:'slashing',extra:{packets:mixed,physicalAttack:true,strike:true,attackerId:source.id}};
const physical=applyCombatDamage([source,target],{...strikeInput,extra:{...strikeInput.extra,blockHardness:5}},source.id,noRoll);
assert.equal(physical.damage,8,'ordinary physical Shield Block must not reduce nonphysical packets');
const magical=applyCombatDamage([source,target],{...strikeInput,extra:{...strikeInput.extra,magicShieldHardness:5,damageSource:{magical:true,ghostTouch:false}}},source.id,noRoll);
assert.equal(magical.damage,5,'verified magical Strike may block all damage types once');
assert.throws(()=>applyCombatDamage([source,target],{...strikeInput,extra:{...strikeInput.extra,magicShieldHardness:5}},source.id,noRoll),/Invalid magical Shield Block/);

const timed=consumeMagicShieldBlock([source,target],target.id,5,120)!.find(c=>c.id===target.id)!;
const cooldown=timed.conditions.find(c=>c.name==='Shield Spell Immunity')!;
assert.equal(cooldown.expiresAtSeconds,720);
assert.equal(cooldown.durationRounds,undefined);
assert.equal(persistentElapsedCondition(cooldown),true);
assert.equal(advanceElapsedConditions(timed.conditions,719).some(c=>c.name==='Shield Spell Immunity'),true);
assert.equal(advanceElapsedConditions(timed.conditions,720).some(c=>c.name==='Shield Spell Immunity'),false);
assert.equal(advanceElapsedConditions(timed.conditions,undefined).some(c=>c.name==='Shield Spell Immunity'),true);
assert.equal(persistentElapsedCondition({name:'Magic Shield',expiresAtSeconds:720}),false);
assert.equal(persistentElapsedCondition({name:'Shield Spell Immunity',durationRounds:100}),false);
