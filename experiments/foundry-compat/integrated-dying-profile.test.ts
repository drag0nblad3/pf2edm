import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat,ConditionInstance,WeaponAttack,CombatEncounterData} from '../../src/types/pf2e';
import {resolveDyingProfile} from '../../src/lib/rules/imports/foundryDyingProfile';
import {applyCombatDamage} from '../../src/lib/rules/integration/combatDamage';
import {finishStrikeDamage,applyStrikeChange} from '../../src/lib/rules/integration/atomicStrike';
import type {ActionInstance} from '../../src/lib/rules/core/contracts';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction} from '../../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {playerRecoveryDC} from '../../src/lib/playerRules';
const feat=(name:string,extra:Partial<ImportedFeat>={}):ImportedFeat=>({id:name,name,category:'General',level:1,summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:'Pathfinder Player Core',...extra});
const tough=feat('Toughness'),diehard=feat('Diehard');
const hero={id:'hero',name:'Hero',side:'pc',currentHp:0,maxHp:20,tempHp:0,actionsRemaining:0,reactionAvailable:true,initiative:10,conditions:[],defeated:false} as unknown as Combatant;
let cases=0;
for(const feats of [[],[tough],[diehard],[tough,diehard],[tough,tough,diehard,diehard]])for(let dying=0;dying<=5;dying++)for(let doomed=0;doomed<=5;doomed++){
 const a={...hero,feats},hasTough=feats.includes(tough),hasDiehard=feats.includes(diehard);
 const native=resolveDyingProfile(a,dying,doomed,'native'),pilot=resolveDyingProfile(a,dying,doomed,'translated');
 assert.equal(native.recoveryDC,playerRecoveryDC(dying,hasTough));
 assert.equal(pilot.recoveryDC,native.recoveryDC);
 assert.equal(pilot.deathAt,Math.max(1,(hasDiehard?5:4)-doomed));
 assert.equal(pilot.translated,Number(hasTough)+Number(hasDiehard));
 assert.deepEqual(pilot.issues,[]);
 cases++;
}
assert.equal(resolveDyingProfile({...hero,feats:[feat('Diehard',{sourceBook:'Homebrew'})]},3,0,'translated').deathAt,4);
assert.equal(resolveDyingProfile({...hero,feats:[feat('Diehard',{actions:'reaction'})]},3,0,'translated').deathAt,4);
assert.equal(resolveDyingProfile({...hero,feats:[feat('Diehard',{ruleStatus:'custom'})]},3,0,'translated').deathAt,4);
assert.equal(resolveDyingProfile({...hero,feats:[feat('Toughness',{sourceBook:'Homebrew'})]},3,0,'translated').recoveryDC,12);
assert.equal(resolveDyingProfile({...hero,feats:[feat('Toughness',{sourceBook:'Homebrew'})]},3,0,'translated').issues[0]?.code,'foundry-dying-pilot-fallback');
function withMode<T>(search:string,fn:()=>T):T{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{search}}});
 try{return fn();}finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window');}
}
let damageCases=0;
for(const hasDiehard of [false,true])for(const doomed of [0,1,2])for(const critical of [false,true])for(let dying=1;dying<=3;dying++){
 const conditions:ConditionInstance[]=[{name:'Dying',value:dying},{name:'Unconscious'},...(doomed?[{name:'Doomed' as const,value:doomed}]:[])];
 const a={...hero,conditions,feats:hasDiehard?[diehard]:[]};
 const result=withMode('?foundryRules=1',()=>applyCombatDamage([a],{targetId:a.id,rawDamage:1,damageType:'slashing',isCrit:critical},a.id,()=>{throw Error('Unexpected die');})).state[0];
 // At zero HP the existing damage transition still records incoming HP damage.
 const threshold=Math.max(1,(hasDiehard?5:4)-doomed);
 const next=dying+(critical?2:1);
 assert.equal(result.defeated,next>=threshold,JSON.stringify({dying,doomed,critical,hasDiehard,result}));
 assert.equal(result.conditions.find(c=>c.name==='Dying')?.value,Math.min(threshold,next));
 assert.equal(a.conditions[0].value,dying);
 damageCases++;
}
console.log(JSON.stringify({scope:'Toughness recovery and Diehard derived damage threshold',cases,damageCases}));

const victim={...hero,feats:[diehard],conditions:[{name:'Dying' as const,value:3},{name:'Unconscious' as const}]};
const instance:ActionInstance={id:'strike',rootId:'strike',actionId:'basic:strike',actorId:'foe',mode:'ordinary'};
const plan={targetId:victim.id,damageType:'slashing',packets:[{amount:1,type:'slashing'}],persistent:[],critical:false,attackerId:'foe',turnOwnerId:'foe'};
const planned=withMode('',()=>finishStrikeDamage([victim],instance,{...plan,foundryDying:true},new SeededRandom(42)));
assert.equal(planned.state[0].defeated,false);
assert.equal(planned.state[0].conditions.find(c=>c.name==='Dying')?.value,4);
assert.equal(planned.changes[0].data.foundryDying,true);
assert.deepEqual(withMode('',()=>applyStrikeChange([victim],JSON.parse(JSON.stringify(planned.changes[0])))),planned.state);
const legacy=withMode('?foundryRules=1',()=>finishStrikeDamage([victim],instance,plan,new SeededRandom(42)));
assert.equal(legacy.state[0].defeated,true);
assert.equal(Object.hasOwn(legacy.changes[0].data,'foundryDying'),false);
assert.deepEqual(withMode('?foundryRules=1',()=>applyStrikeChange([victim],JSON.parse(JSON.stringify(legacy.changes[0])))),legacy.state);
console.log('Derived dying mode is pinned in damage receipts; older receipts remain native.');

const weapon={id:'sword',name:'Sword',attackBonus:30,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as unknown as WeaponAttack;
const dyingTarget={...victim,x:1,y:0,zFt:0,ac:15,heroPoints:0,vision:'normal',level:1,speedFt:25,weapons:[],attacksThisTurn:0,sneakAttackDice:0,conditions:[{name:'Dying' as const,value:2},{name:'Unconscious' as const}]} as Combatant;
const foe={...dyingTarget,id:'foe',name:'Foe',side:'enemy',x:0,currentHp:20,conditions:[],feats:[],weapons:[weapon],actionsRemaining:3,initiative:20} as Combatant;
const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'foe'}};
const initial=initialCombatantSnapshot([foe,dyingTarget]),request=strikeRequest('diehard-critical','foe','hero','sword');
const ordinary=withMode('',()=>dispatchCombatAction(initial,request,0,geometry,new SeededRandom(42)));
const translated=withMode('?foundryRules=1',()=>dispatchCombatAction(initial,request,0,geometry,new SeededRandom(42)));
assert.ok(translated.route.route==='resolver'&&translated.route.result.status==='completed',JSON.stringify(translated.route));
assert.equal(ordinary.snapshot.state.find(c=>c.id==='hero')?.defeated,true);
const surviving=translated.snapshot.state.find(c=>c.id==='hero')!;
assert.equal(surviving.defeated,false);assert.equal(surviving.conditions.find(c=>c.name==='Dying')?.value,4);
assert.equal(dyingTarget.conditions[0].value,2);
console.log('Atomic critical Strike leaves verified Diehard target alive at dying 4 only in translated mode.');
