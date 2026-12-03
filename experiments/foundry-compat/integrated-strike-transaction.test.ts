import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack,CombatEncounterData,ImportedFeat} from '../../src/types/pf2e';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from '../../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {planStrikeDamage} from '../../src/lib/rules/integration/strikeDamage';
import riders from '../../src/data/compendium/runtime-strike-rider-rules.json';
import modifiers from '../../src/data/compendium/runtime-strike-feat-rules.json';
const weapon={id:'fist',name:'Fist',group:'brawling',attackBonus:30,damageDice:2,damageDie:6,damageBonus:3,damageType:'bludgeoning',isRanged:false,reachFt:5,reload:0,traits:['Unarmed','Agile'],propertyRunes:[]} as unknown as WeaponAttack;
const feat=(r:{id:string;name:string;publication:{title:string}})=>({id:r.id,name:r.name,level:1,category:'Class',summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:r.publication.title}) as ImportedFeat;
const feats=[...riders.records,...modifiers.records].map(feat);
const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:14,actionsRemaining:3,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:3,sneakAttackDie:6,reactionAvailable:true,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:20,feats,skillRanks:{medicine:8,intimidation:6}} as unknown as Combatant;
const enemy={...hero,id:'enemy',name:'Enemy',side:'enemy' as const,x:1,initiative:10,feats:[],traits:['undead','vampire','human'],conditions:[{name:'Frightened' as const,value:2}]};
const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
const tileMap=new Map();
const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'hero'}};
function withMode<T>(search:string,fn:()=>T):T{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{search}}});
 try{return fn();}finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window');}
}
const direct=withMode('?foundryRules=1',()=>planStrikeDamage(hero,enemy,weapon,[hero,enemy],1,true,false,false,{tileMap},s=>Math.min(s,4)));
assert.ok(direct.foundryPilot.translated>0);assert.ok(direct.foundryModifierPilot.translated>0);
assert.equal(direct.foundryPilot.fallback+direct.foundryModifierPilot.fallback,0);
let cases=0,damaging=0,persistent=0;
for(const seed of [1,2,3,4,5,42,99,123,456,789])for(const defenses of ['normal','precision-immune','physical-resistance','bleed-immune']){
 const target={...enemy,...(defenses==='precision-immune'?{hasPrecisionImmunity:true}:defenses==='physical-resistance'?{resistances:[{type:'physical',value:5}]}:defenses==='bleed-immune'?{immunities:['bleed']}:{} )};
 const initial=initialCombatantSnapshot([hero,target]),request=strikeRequest('pilot:'+seed+':'+defenses,'hero','enemy','fist');
 const a=withMode('',()=>dispatchCombatAction(initial,request,0,geometry,new SeededRandom(seed)));
 const b=withMode('?foundryRules=1',()=>dispatchCombatAction(initial,request,0,geometry,new SeededRandom(seed)));
 assert.ok(a.route.route==='resolver'&&a.route.result.status==='completed',JSON.stringify(a.route));
 assert.deepEqual(b,a);
 const result=b.snapshot.state.find(c=>c.id==='enemy')!;
 if(result.currentHp<target.currentHp)damaging++;
 if(result.conditions.some(c=>c.name==='Persistent Damage'))persistent++;
 const replay=withMode('?foundryRules=1',()=>dispatchCombatAction(JSON.parse(JSON.stringify(b.snapshot)),request,0,geometry,new SeededRandom(999)));
 assert.deepEqual(JSON.parse(JSON.stringify(replay.snapshot)),JSON.parse(JSON.stringify(b.snapshot)));
 assert.equal(initial.state[1].currentHp,100);
 cases++;
}
assert.ok(damaging>0&&persistent>0);
console.log(JSON.stringify({scope:'atomic Strike transaction, receipt, save/replay and damage defenses parity',cases,damaging,persistent}));
