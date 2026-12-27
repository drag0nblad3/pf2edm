import assert from 'node:assert/strict';
import type {Combatant,EnemyStatblock} from '../src/types/pf2e';
import actionCatalog from '../src/data/compendium/runtime-creature-action-rules.json';
import curated from '../src/data/compendium/runtime-monster-save-rules.json';
import {hasSupportedCombatAction,instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {expectedMonsterSaveRoots,monsterSaveOwnershipIssue} from '../src/lib/rules/imports/monsterSaveModifiers';
import {ownedCheckModifiers,ownedCheckDegree} from '../src/lib/rules/imports/ownedCheckRules';
import {creatureRuleRecords} from '../src/lib/rules/imports/creatureRules';
import {ownedFastHealing} from '../src/lib/rules/imports/ownedVitalityRuntime';
import {ownedCriticalOn19} from '../src/lib/rules/imports/ownedStrikeRules';
import {getEffectiveAC,resolveCombatPerceptionDC,resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

// Every published creature's passive rules run through the one reader that
// plays characters' feats, with no reviewed record of its own.
const place=(id:string):Combatant=>{
 const enemy=instantiateCreature({compendiumId:id,id:'published',spawnX:3,spawnY:3});
 return initializeCombatants([],{...geometry.encounter,id:'creature-rules',enemies:[enemy],terrainTiles:[],pcSpawns:[],flagEffects:[]},[]).find(c=>c.side==='enemy')!;
};
// A creature without a combat action the bestiary supports cannot be placed.
const playable=(id:string)=>{const c=lookupCreature(id);return !!c&&hasSupportedCombatAction(c);};
const of=(name:string,key?:string)=>{
 const row=actionCatalog.records.find(r=>r.name===name&&playable(r.parentId)&&(!key||r.rules.some(x=>x.key===key)));
 assert.ok(row,name);
 const actor=place(row.parentId);
 assert.ok(creatureRuleRecords(actor).some(r=>r.id===row.id),name+' is owned in play');
 return {row,actor};
};
const root='pathfinder-monster-core-2:D5bZbv6KOSyDqEmj',item=root+'/item:pjKgG3BlSBcGOvHy';
assert.ok(!curated.records.some(r=>r.id===item));
const actor=place(root),will=(who:Combatant,effectTraits?:string[])=>ownedCheckModifiers(who,{kind:'save',statistic:'will',effectTraits});
const roots=expectedMonsterSaveRoots([{id:'published',compendiumId:root,traits:[]} as unknown as EnemyStatblock]);
assert.equal(monsterSaveOwnershipIssue(actor,roots),undefined);
assert.deepEqual(will(actor,['mental']),[{source:item+'/rule:0',type:'status',value:2}]);
assert.deepEqual(will(actor,['fire']),[]);
assert.deepEqual(will(actor),[],'an unstated effect trait is unknown, not false');
// Removed, rewritten or doubled abilities, or a borrowed placement, give nothing.
const mine=actor.abilities!.find(a=>a.name===actionCatalog.records.find(r=>r.id===item)!.name)!;
for(const abilities of [[],[{...mine,description:'changed'}],[mine,mine]])assert.deepEqual(will({...actor,abilities},['mental']),[]);
assert.deepEqual(will({...actor,id:'other'},['mental']),[]);
assert.equal(expectedMonsterSaveRoots([{id:'x',compendiumId:'pathfinder-monster-core:missing',traits:[]} as unknown as EnemyStatblock]).size,0);

// The whole catalog places: each passive ability is owned by the creature the
// bestiary instantiates, unless a compiled entry already plays it.
const parents=[...new Set(actionCatalog.records.filter(r=>r.actionType==='passive').map(r=>r.parentId))].filter(playable);
let owned=0;
for(const id of parents)owned+=creatureRuleRecords(place(id)).length;
assert.ok(owned>=600,'owned passive abilities: '+owned);

// Fast healing without a condition; conditions nobody states stay silent.
assert.equal(ownedFastHealing(of('Fast Healing 20','FastHealing').actor)?.amount,20);
const redcap=actionCatalog.records.find(r=>r.rules.some(x=>JSON.stringify(x).includes('lost-red-cap')&&x.key==='FastHealing'))!;
assert.equal(ownedFastHealing(place(redcap.parentId))?.amount,10);
assert.equal(ownedFastHealing(of('Filth Wallow').actor),undefined);
const healer=of('Fast Healing 20','FastHealing').actor;
assert.equal(ownedFastHealing({...healer,currentHp:0}),undefined);

// Perception DC against Deception only.
const misled=of('Easily Misled').actor;
assert.equal(resolveCombatPerceptionDC(misled,undefined,[],'deception').dc,resolveCombatPerceptionDC(misled).dc-4);
assert.equal(resolveCombatPerceptionDC(misled,undefined,[],'stealth').dc,resolveCombatPerceptionDC(misled).dc);
// Degrees of success, both ways.
const pirate=of('Bravery').actor;
assert.equal(ownedCheckDegree(pirate,{kind:'save',statistic:'will',effectTraits:['fear']},'success').degree,'criticalSuccess');
assert.equal(ownedCheckDegree(pirate,{kind:'save',statistic:'will',effectTraits:['mental']},'success').degree,'success');
const double=of('Saving throws against Light effects').actor;
assert.equal(ownedCheckDegree(double,{kind:'save',statistic:'reflex',effectTraits:['light']},'criticalSuccess').degree,'failure');
assert.ok(ownedCriticalOn19(of('Vicious Criticals').actor,double.weapons[0]));
assert.ok(!ownedCriticalOn19(pirate,pirate.weapons[0]));
// Text that asks for more than the Foundry predicate: illusion spells only.
const tikbalang=of('Believe the Lie').actor,illusion=(spell:boolean|undefined)=>ownedCheckModifiers(tikbalang,{kind:'save',statistic:'will',effectTraits:['illusion'],magical:true,spell});
assert.deepEqual(illusion(true).map(m=>m.value),[-2]);
assert.deepEqual(illusion(undefined),[]);
assert.equal(resolveEffectSave(tikbalang,'will',['illusion']).total,resolveEffectSave(tikbalang,'will',[]).total);

// A state of the creature's own Hit Points.
const dragon=of('Abandon Armor').actor,low={...dragon,currentHp:Math.floor(dragon.maxHp/2)-1};
assert.equal(movementAllowanceFt(low,[low],'stride')-movementAllowanceFt(dragon,[dragon],'stride'),10);
const hurt=(who:Combatant,amount:number,extra:object={},isCrit=false)=>{
 const after=applyCombatDamage([who],{targetId:who.id,rawDamage:amount,damageType:'slashing',isCrit,extra:{damageSource:{materials:[]},...extra}},undefined,()=>1);
 return {lost:who.currentHp-after.state[0].currentHp,actor:after.state[0]};
};
const resisted=(actionCatalog.records.find(r=>r.parentId===dragon.monsterSaveRoot!.parentId&&r.name==='Abandon Armor')!.rules.filter(x=>x.key==='Resistance') as {value:number}[]).map(x=>x.value);
assert.equal(hurt(dragon,40).lost,40-resisted[0]);
assert.equal(hurt(low,40).lost,40-(resisted[1]??0));

// Construct armor: Hardness until it breaks, then the lower Armor Class.
for(const row of actionCatalog.records.filter(r=>r.name.startsWith('Construct Armor')&&playable(r.parentId))){
 const whole=place(row.parentId),drop=(row.rules.find(x=>x.key==='FlatModifier') as {value:number}).value,hardness=Number(/\d+/.exec(row.name)![0]),ac=(who:Combatant)=>getEffectiveAC(who,null,[who],geometry.tileMap).ac;
 const scratch=hurt(whole,hardness+1);
 assert.equal(scratch.lost,1,row.id);
 assert.equal(ac(scratch.actor),ac(whole),row.id);
 assert.equal(hurt(whole,hardness).lost,0);
 const critical=hurt(whole,hardness+1,{strike:true},true);
 assert.equal(critical.lost,1);
 assert.equal(ac(critical.actor),ac(whole)+drop,row.id+' breaks on a critical hit');
 assert.equal(hurt(critical.actor,2).lost,2,row.id+' has no Hardness left');
 const half=hurt(whole,hardness+Math.floor(whole.maxHp/2)+1);
 assert.equal(ac(half.actor),ac(whole)+drop,row.id+' breaks below half');
}
console.log('Creature rules: '+owned+' passive abilities of '+parents.length+' published creatures run in the shared reader passed');
