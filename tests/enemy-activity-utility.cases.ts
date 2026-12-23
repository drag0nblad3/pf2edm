import assert from 'node:assert/strict';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {choosePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {abilityEffect,effectWorth,saveOdds,strikesWorth,type Knowledge} from '../src/lib/rules/combat/activityUtility';
import {createEnemyBattleMemory} from '../src/lib/rules/combat/enemyBattleMemory';
import type {Combatant,EnemyAbility} from '../src/types/pf2e';

const scamp='pathfinder-monster-core:4n0nhynklrs2iHUJ',breath='monster-save:'+scamp+'/scree-breath';
const placed=instantiateCreature({compendiumId:scamp,id:'utility-scamp',spawnX:5,spawnY:5});
const encounter={...geometry.encounter,id:'utility',gridWidth:16,gridHeight:16,enemies:[placed],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0,conditions:[]} as Combatant;
const g={...geometry.strike,encounter,tileMap:new Map(),turnOwnerId:actor.id};
const pc=(id:string,x:number,y:number,extra:Partial<Combatant>={})=>({...hero,id,x,y,currentHp:100,maxHp:100,heroPoints:0,reactionAvailable:false,conditions:[],saves:{fortitude:0,reflex:0,will:0},...extra}) as Combatant;
const choose=(foes:Combatant[],self:Partial<Combatant>={},known?:Knowledge)=>choosePublishedMonsterSave(initialCombatantSnapshot([{...actor,...self} as Combatant,...foes]),actor.id,'utility',g,known);

// The breath goes where it catches the most foes, not at whoever is nearest.
const crowd=[pc('lone',4,5),pc('a',7,5),pc('b',8,5),pc('c',8,6)],aimed=choose(crowd);
assert.equal(aimed?.actionId,breath);
assert.ok((aimed!.choices!.aimX as number)>5,'aimed at the group');

// Hidden numbers never change the choice.
const secret=crowd.map(c=>c.id==='lone'?c:{...c,ac:40,currentHp:1,saves:{fortitude:30,reflex:30,will:30},resistances:[{type:'piercing',value:30}],immunities:['bludgeoning','piercing','slashing']} as Combatant);
assert.deepEqual(choose(secret)?.choices,aimed!.choices);

// What the creature has seen does: it stops breathing on foes who shrugged it off.
const memory=createEnemyBattleMemory([...crowd,actor]);
const seen=(response:'immune'|'weak')=>({memory:{...memory,byObserver:{[actor.id]:Object.fromEntries(crowd.map(c=>[c.id,{saveOutcomes:{},damageResponses:{bludgeoning:response,piercing:response,slashing:response}}]))}}}) as unknown as Knowledge;
assert.equal(choose(crowd,{},seen('immune')),undefined);
assert.equal(choose(crowd,{},seen('weak'))?.actionId,breath);

// A stronger claw makes Strikes the better use of the turn against one foe;
// with its best attacks spent, the breath is worth more than another swing.
const strong={weapons:actor.weapons.map(w=>({...w,damageComponents:[{formula:'1d6+13',type:'bludgeoning'}]}))},near=[pc('near',6,5)];
assert.equal(choose(near,strong),undefined);
assert.equal(choose(near,{...strong,actionsRemaining:2,attacksThisTurn:2})?.actionId,breath);
assert.equal(choose(near,{...strong,sentience:'mindless',traits:['mindless']})?.actionId,breath,'a mindless creature does not weigh it');

// The scale itself.
const ability=(damageFormula:string|undefined,condition?:EnemyAbility['conditionApplied']):EnemyAbility=>({name:'Test',description:'',actions:2,type:'aoe',saveType:'reflex',dc:17,damageType:'fire',...(damageFormula?{damageFormula}:{}),...(condition?{conditionApplied:condition}:{})});
const worth=(a:EnemyAbility,t=near[0])=>effectWorth(actor,t,abilityEffect(a)!);
assert.ok(worth(ability('4d6'))>worth(ability('2d6')));
assert.ok(worth(ability('2d6',{name:'Frightened',value:1}))>worth(ability('2d6')));
assert.equal(worth(ability(undefined,{name:'Frightened',value:1}),pc('scared',6,5,{conditions:[{name:'Frightened',value:2}]})),0,'nothing gained from a condition already worse');
assert.equal(abilityEffect({name:'Roar',description:'',actions:1,type:'manual'}),undefined);
const odds=saveOdds(11);
assert.ok(Math.abs(odds.failure-.45)<1e-9&&Math.abs(odds.criticalSuccess-.05)<1e-9&&Math.abs(Object.values(odds).reduce((a,b)=>a+b)-1)<1e-9);
assert.ok(strikesWorth(actor,near,3)>strikesWorth(actor,near,1));
assert.equal(strikesWorth(actor,[pc('far',5,15)],1),0,'out of reach with one action');
console.log('Enemy activities: aimed at the most foes, weighed against Strikes, from witnessed facts only.');
