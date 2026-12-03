import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack,ImportedFeat} from '../../src/types/pf2e';
import {inheritedStrikeDamage,recordMountainRetaliation} from '../../src/lib/rules/imports/strikeFeatModifiers';
import {planStrikeDamage} from '../../src/lib/rules/integration/strikeDamage';
import {stackModifiers} from '../../src/lib/rules/resolution/modifiers';
import catalog from '../../src/data/compendium/runtime-strike-feat-rules.json';
const weapon={id:'sword',name:'Sword',attackBonus:9,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as unknown as WeaponAttack;
const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:10,actionsRemaining:3,currentHp:40,maxHp:40,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false} as unknown as Combatant;
const target={...hero,id:'target',side:'enemy' as const,x:1};
const feat=(r:typeof catalog.records[number])=>({id:r.id,name:r.name,level:1,category:'Class',summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:r.publication.title}) as ImportedFeat;
const owned=catalog.records.map(feat);
const scopes=[...owned.map(f=>[f]),owned,[...owned,owned[0]],[]];
const traitSets=[[],['human'],['demon'],['giant','orc'],['undead'],['undead','vampire'],['vampire'],['demon','undead','human']];
let cases=0,translatedCount=0;
for(const feats of scopes)for(const traits of traitSets)for(const frightened of [0,1,2,4])for(const rank of [0,2,4,6,8] as const)
for(const dice of [1,2,3,4])for(const form of ['melee','ranged','unarmed'])for(const critical of [false,true]){
 const t={...target,traits,conditions:frightened?[{name:'Frightened' as const,value:frightened}]:[]};
 const owner={...hero,feats,skillRanks:{intimidation:rank}};
 const w={...weapon,damageDice:dice,isRanged:form==='ranged',traits:form==='unarmed'?['unarmed']:[]} as WeaponAttack;
 const native=inheritedStrikeDamage(owner,t,w,'native'),pilot=inheritedStrikeDamage(owner,t,w,'translated');
 assert.deepEqual(pilot.candidates,native.candidates,JSON.stringify({feats:feats.map(f=>f.name),traits,frightened,rank,dice,form}));
 assert.deepEqual(pilot.issues,native.issues);
 assert.equal(pilot.pilot.fallback,0);translatedCount+=pilot.pilot.translated;
 assert.deepEqual(stackModifiers(pilot.candidates),stackModifiers(native.candidates));
 const a=planStrikeDamage(owner,t,w,[owner,t],1,critical,false,false,{foundryMode:'native'},s=>Math.min(s,4));
 const b=planStrikeDamage(owner,t,w,[owner,t],1,critical,false,false,{foundryMode:'translated'},s=>Math.min(s,4));
 const {foundryPilot:_a,foundryModifierPilot:_ma,...nativePlan}=a;
 const {foundryPilot:_b,foundryModifierPilot:_mb,...translatedPlan}=b;
 assert.deepEqual(translatedPlan,nativePlan);
 cases++;
}
// Explicit target-scoped retaliation and independently owned sources.
const mountain=owned.find(f=>f.name==='Mountain Strategy')!;
const owner=recordMountainRetaliation({...hero,feats:[mountain]},target,4,true);
const marked=inheritedStrikeDamage(owner,target,weapon,'translated');
assert.equal(stackModifiers(marked.candidates).total,1);
assert.equal(stackModifiers(inheritedStrikeDamage(owner,{...target,id:'other'},weapon,'translated').candidates).total,0);
const brute=owned.find(f=>f.name==='Fearsome Brute')!;
const unknown={...hero,feats:[brute],skillRanks:undefined};
const scared={...target,conditions:[{name:'Frightened' as const,value:2}]};
const fallback=inheritedStrikeDamage(unknown,scared,weapon,'translated');
assert.deepEqual(fallback.candidates,inheritedStrikeDamage(unknown,scared,weapon,'native').candidates);
assert.equal(fallback.pilot.fallback,1);
assert.equal(fallback.issues[0]?.code,'foundry-modifier-pilot-fallback');
assert.ok(translatedCount>0);
console.log(JSON.stringify({scope:'native strike modifier and complete damage-plan parity',sources:owned.length,cases,translatedCount}));
