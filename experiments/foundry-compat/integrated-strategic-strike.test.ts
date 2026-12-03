import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack,CombatEncounterData} from '../../src/types/pf2e';
import {resolveStrategicStrikeDice} from '../../src/lib/rules/imports/foundryStrategicStrike';
import {planStrikeDamage} from '../../src/lib/rules/integration/strikeDamage';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from '../../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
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

function withMode<T>(search:string,fn:()=>T):T{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{search}}});
 try{return fn();}finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window');}
}
const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
const tileMap=new Map();
const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'hero'}};
let transactions=0,active=0;
for(const level of [1,5,9,13,17,20])for(const useInt of [false,true])for(const matchesTarget of [false,true])for(const eligible of [false,true]){
 const w={...weapon,attackBonus:30,traits:eligible?['Agile']:[]};
 const a={...owner,level,weapons:[w],heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:20,
   playerAttributes:{str:2,dex:3,con:2,int:4,wis:1,cha:0},stratagemUseInt:useInt,devisedTargetId:matchesTarget?target.id:'other'} as Combatant;
 const t={...target,ac:15,speedFt:25,vision:'normal',initiative:10,currentHp:100,maxHp:100,heroPoints:0} as Combatant;
 const initial=initialCombatantSnapshot([a,t]),request=strikeRequest('strategic:'+transactions,a.id,t.id,w.id);
 const native=withMode('',()=>dispatchCombatAction(initial,request,0,geometry,new SeededRandom(42)));
 const pilot=withMode('?foundryRules=1',()=>dispatchCombatAction(initial,request,0,geometry,new SeededRandom(42)));
 assert.ok(pilot.route.route==='resolver'&&pilot.route.result.status==='completed',JSON.stringify(pilot.route));
 assert.deepEqual(pilot,native);
 const damage=pilot.snapshot.receipts[0].events.find(e=>e.type==='damage.before');
 const packets=damage?.data.packets as unknown as {precision?:number}[]|undefined;
 const precision=(packets??[]).reduce((n,p)=>n+(p.precision??0),0);
 assert.equal(precision>0,useInt&&matchesTarget&&eligible);
 if(precision>0)active++;
 transactions++;
}
console.log(JSON.stringify({scope:'Strategic Strike actual atomic Intelligence substitution eligibility',transactions,active}));
