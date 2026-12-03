import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat,WeaponAttack,GridTile} from '../../src/types/pf2e';
import {collectStrikeDamageRiders,settleStrikeDamageRiders} from '../../src/lib/rules/imports/strikeDamageRiders';
import {countAlliesWithMeleeReach} from '../../src/lib/rules/integration/meleeReach';
import {sneakAttackWeaponEligible} from '../../src/lib/rules/integration/sneakAttack';
import {devisedForTarget} from '../../src/lib/playerRules';
import catalog from '../../src/data/compendium/runtime-strike-rider-rules.json';
import {shadowStrikeRider} from './shadow-strike.mjs';
const weapon={id:'knife',name:'Knife',group:'knife',attackBonus:10,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as WeaponAttack;
const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:6,actionsRemaining:3,currentHp:40,maxHp:40,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false} as unknown as Combatant;
const target={...hero,id:'target',side:'enemy' as const,x:1},ally1={...hero,id:'ally1',x:1,y:1},ally2={...hero,id:'ally2',side:'ally' as const,x:2};
const tiles=new Map<string,GridTile>();
const skipCode=(r:ReturnType<typeof shadowStrikeRider>)=>'code' in r?r.code:undefined;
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
   const native=collectStrikeDamageRiders(owner,target,w,combatants,{critical,offGuard,tileMap:tiles});
   const options=new Map<string,string>(),activeOptions:string[]=[];
   const bind=(key:string,value:boolean)=>{options.set(key,key);if(value)activeOptions.push(key);};
   const unarmed=w.traits.some(t=>t.toLowerCase()==='unarmed');
   bind('unarmed',unarmed);bind('nonlethal',w.traits.some(t=>t.toLowerCase()==='nonlethal'));
   bind('target:condition:off-guard',offGuard);bind('item:group:knife',w.group==='knife');
   for(const t of ['piercing','slashing'])bind('item:damage:type:'+t,w.damageType===t);
   bind('check:substitution:devise-a-stratagem',devisedForTarget(owner,target.id)!==undefined);
   bind('item:tag:sneak-attack',owner.sneakAttackDice>0&&sneakAttackWeaponEligible(w));
   bind('pack-attack',countAlliesWithMeleeReach(owner,target,combatants,tiles)>=2);
   const facts=new Map([['@actor.level',owner.level],['@actor.flags.system.sneakAttackDamage.number',owner.sneakAttackDice],['@actor.system.skills.medicine.rank',rank/2]]);
   const scope={ownerId:owner.id,targetId:target.id,acquisition:{ownerId:owner.id,sourceId:record.id,instanceId:feat.id,active:true},
    baseIncludesRiders:false,critical,options,activeOptions,facts,selectors:['strike-damage',...(unarmed?['unarmed-damage']:[])],base:{type:w.damageType,dieSize:'d'+w.damageDie}};
   const shadow=shadowStrikeRider(record,index,catalog.revision,scope);
   const shadowRiders=shadow.status==='candidate'&&'rider' in shadow?[shadow.rider]:[];
   const canonical=(r:any)=>({source:r.source.id,count:r.count,sides:r.sides,type:r.type,category:r.category,criticalOnly:r.criticalOnly});
   assert.deepEqual(shadowRiders.map(canonical),native.riders.map(canonical),JSON.stringify({record:record.name,level,sneakAttackDice,rank,critical,offGuard,weaponTraits,damageType,withAllies,devised,shadow}));
   // Exercise the existing native settlement, not a duplicated damage engine.
   assert.deepEqual(settleStrikeDamageRiders(shadowRiders as any,critical,s=>Math.min(s,4)),settleStrikeDamageRiders(native.riders,critical,s=>Math.min(s,4)));
   cases++;if(shadowRiders.length)active++;else inactive++;
   if(cases===1){
     assert.equal(skipCode(shadowStrikeRider(record,index,catalog.revision,{...scope,baseIncludesRiders:true})),'unverified-scope');
     assert.equal(skipCode(shadowStrikeRider(record,index,catalog.revision,{...scope,acquisition:{...scope.acquisition,ownerId:'other'}})),'unverified-scope');
     assert.equal(skipCode(shadowStrikeRider(record,index,'a'.repeat(40),scope)),'unreviewed-source');
   }
 }
}
assert.ok(active>0&&inactive>0);
console.log(JSON.stringify({scope:'native strike rider shadow parity; no live activation',sources:catalog.records.length,cases,active,inactive}));
