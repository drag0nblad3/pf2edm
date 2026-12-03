import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat,WeaponAttack,GridTile} from '../../src/types/pf2e';
import {collectStrikeDamageRiders,settleStrikeDamageRiders} from '../../src/lib/rules/imports/strikeDamageRiders';
import {countAlliesWithMeleeReach} from '../../src/lib/rules/integration/meleeReach';
import {sneakAttackWeaponEligible} from '../../src/lib/rules/integration/sneakAttack';
import {devisedForTarget} from '../../src/lib/playerRules';
import catalog from '../../src/data/compendium/runtime-strike-rider-rules.json';
import {planStrikeDamage} from '../../src/lib/rules/integration/strikeDamage';
import {foundryRiderMode} from '../../src/lib/rules/imports/foundryPilotMode';
const weapon={id:'knife',name:'Knife',group:'knife',attackBonus:10,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as WeaponAttack;
const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:6,actionsRemaining:3,currentHp:40,maxHp:40,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false} as unknown as Combatant;
const target={...hero,id:'target',side:'enemy' as const,x:1},ally1={...hero,id:'ally1',x:1,y:1},ally2={...hero,id:'ally2',side:'ally' as const,x:2};
const tiles=new Map<string,GridTile>();
let cases=0,active=0,inactive=0;
for(const record of catalog.records){
 const feat={id:record.id,name:record.name,level:1,category:'Class',summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:record.publication.title} as ImportedFeat;
 const index=record.system.rules.findIndex(r=>r.key==='DamageDice');
 for(const level of [8,14])for(const sneakAttackDice of [2,3])for(const rank of [2,6,8] as const)
 for(const critical of [false,true])for(const offGuard of [false,true])for(const weaponTraits of [[],['Agile'],['Unarmed'],['Unarmed','Nonlethal']])
 for(const damageType of ['slashing','bludgeoning'])for(const withAllies of [false,true])for(const devised of [false,true]){
   const owner={...hero,level,sneakAttackDice,skillRanks:{medicine:rank},feats:[feat],...(devised?{devisedTargetId:target.id,devisedRoll:18}:{})};
   const w={...weapon,traits:weaponTraits,damageType} as WeaponAttack;
   const combatants=withAllies?[owner,target,ally1,ally2]:[owner,target,ally1];
   const native=collectStrikeDamageRiders(owner,target,w,combatants,{critical,offGuard,tileMap:tiles,foundryMode:'native'});
   const translated=collectStrikeDamageRiders(owner,target,w,combatants,{critical,offGuard,tileMap:tiles,foundryMode:'translated'});
   assert.deepEqual(translated.riders,native.riders,JSON.stringify({record:record.name,level,sneakAttackDice,rank,critical,offGuard,weaponTraits,damageType,withAllies,devised}));
   assert.deepEqual(translated.issues,native.issues);
   assert.equal(translated.pilot.translated,native.riders.length);
   assert.equal(translated.pilot.fallback,0);
   assert.equal(translated.pilot.packAttack,record.name==='Pack Attack'?'translated':'inactive');
   if(record.name==='Pack Attack')assert.equal(translated.riders.length,Number(countAlliesWithMeleeReach(owner,target,combatants,tiles)>=2));
   const nativePlan=planStrikeDamage(owner,target,w,combatants,1,critical,offGuard,false,{tileMap:tiles,foundryMode:'native'},s=>Math.min(s,4));
   const translatedPlan=planStrikeDamage(owner,target,w,combatants,1,critical,offGuard,false,{tileMap:tiles,foundryMode:'translated'},s=>Math.min(s,4));
   const {foundryPilot:legacyTrace,foundryModifierPilot:legacyModifierTrace,...legacyResult}=nativePlan;
   const {foundryPilot:pilotTrace,foundryModifierPilot:pilotModifierTrace,...pilotResult}=translatedPlan;
   assert.deepEqual(pilotResult,legacyResult);
   assert.equal(legacyModifierTrace.translated,0);assert.equal(pilotModifierTrace.translated,0);
   assert.equal(legacyTrace.translated,0);assert.equal(pilotTrace.translated,native.riders.length);
   cases++;if(translated.riders.length)active++;else inactive++;
 }
}
assert.ok(active>0&&inactive>0);
console.log(JSON.stringify({scope:'native opt-in strike collector and complete damage-plan parity',sources:catalog.records.length,cases,active,inactive}));

assert.equal(foundryRiderMode(undefined,''),'native');
assert.equal(foundryRiderMode(undefined,'?foundryRules=1'),'translated');
assert.equal(foundryRiderMode('native','?foundryRules=1'),'native');
assert.equal(foundryRiderMode(undefined,'?foundryRules=true'),'native');
// Missing native skill rank preserves existing legacy behavior and reports fallback.
const artery=catalog.records.find(r=>r.name==='Artery Map')!;
const feat={id:artery.id,name:artery.name,level:1,category:'Class',summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:artery.publication.title} as ImportedFeat;
const owner={...hero,feats:[feat],skillRanks:undefined};
const legacy=collectStrikeDamageRiders(owner,target,weapon,[owner,target],{critical:false,offGuard:true,foundryMode:'native'});
const fallback=collectStrikeDamageRiders(owner,target,weapon,[owner,target],{critical:false,offGuard:true,foundryMode:'translated'});
assert.equal(legacy.riders.length,1);assert.deepEqual(fallback.riders,legacy.riders);
assert.equal(fallback.pilot.fallback,1);assert.equal(fallback.pilot.translated,0);
assert.equal(fallback.issues[0]?.code,'foundry-pilot-fallback');
console.log('Opt-in mode, fallback and native default verified');

const pack=catalog.records.find(r=>r.name==='Pack Attack')!;
const packOwner={...hero,feats:[{id:pack.id,name:pack.name,level:1,category:'Archetype',summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:pack.publication.title} as ImportedFeat]};
const unknownGeometry=collectStrikeDamageRiders(packOwner,target,weapon,[packOwner,target,ally1,ally2],{critical:false,offGuard:false,foundryMode:'translated'});
assert.equal(unknownGeometry.pilot.packAttack,'inactive');assert.equal(unknownGeometry.riders.length,0);
const deadAlly={...ally2,defeated:true};
const inactivePack=collectStrikeDamageRiders(packOwner,target,weapon,[packOwner,target,ally1,deadAlly],{critical:false,offGuard:false,tileMap:tiles,foundryMode:'translated'});
assert.equal(inactivePack.pilot.packAttack,'translated');assert.equal(inactivePack.riders.length,0);
