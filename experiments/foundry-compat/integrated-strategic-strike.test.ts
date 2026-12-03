import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../../src/types/pf2e';
import {resolveStrategicStrikeDice} from '../../src/lib/rules/imports/foundryStrategicStrike';
import {planStrikeDamage} from '../../src/lib/rules/integration/strikeDamage';
const weapon={id:'knife',name:'Knife',group:'knife',attackBonus:10,damageDice:1,damageDie:6,damageBonus:3,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['Agile'],propertyRunes:[]} as unknown as WeaponAttack;
const owner={id:'hero',name:'Hero',side:'pc',className:'Investigator',level:1,x:0,y:0,zFt:0,actionsRemaining:3,currentHp:40,maxHp:40,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false,devisedTargetId:'target',devisedRoll:18} as unknown as Combatant;
const target={...owner,id:'target',side:'enemy' as const,x:1};
let cases=0;
for(let level=1;level<=20;level++)for(const useInt of [false,true])for(const critical of [false,true])for(const type of ['piercing','slashing','bludgeoning']){
 const a={...owner,level},w={...weapon,damageType:type};
 const expected=useInt?1+Math.floor((level-1)/4):0;
 const translated=resolveStrategicStrikeDice(a,target,w,useInt,'translated');
 assert.equal(translated.count,expected);
 assert.equal(translated.mode,useInt?'translated':'inactive');
 const native=planStrikeDamage(a,target,w,[a,target],1,critical,false,useInt,{foundryMode:'native'},()=>3);
 const pilot=planStrikeDamage(a,target,w,[a,target],1,critical,false,useInt,{foundryMode:'translated'},()=>3);
 assert.equal(pilot.precisionDmg,expected*3*(critical?2:1));
 const {foundryPilot:na,foundryModifierPilot:nb,...n}=native;
 const {foundryPilot:pa,foundryModifierPilot:pb,...p}=pilot;
 assert.deepEqual(p,n);
 assert.equal(pa.strategicStrike,useInt?'translated':'inactive');
 cases++;
}
const missing=resolveStrategicStrikeDice({...owner,level:21},target,weapon,true,'translated');
assert.equal(missing.mode,'fallback');assert.equal(missing.count,6);
assert.equal(missing.issue?.code,'foundry-strategic-pilot-fallback');
// An already-stored stratagem is not the authority; caller's native decision is.
assert.equal(resolveStrategicStrikeDice(owner,target,weapon,false,'translated').count,0);
console.log(JSON.stringify({scope:'Strategic Strike native substitution gate, level scaling and full damage plan parity',cases}));
