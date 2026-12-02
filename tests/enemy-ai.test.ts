import assert from 'node:assert/strict';
import { enemyAIProfile, chooseEnemyOption } from '../src/lib/enemyAI';
import { decideEnemyAction, buildTileMap } from '../src/lib/combatEngine';
import type { Combatant, CombatEncounterData, WeaponAttack } from '../src/types/pf2e';
const w={id:'jaw',name:'Jaw',isRanged:false,reachFt:5,reload:0,attackBonus:8,damageDice:1,damageDie:6,damageBonus:2,damageType:'piercing',traits:[],group:'other',propertyRunes:[]} as WeaponAttack;
const actor=(id:string,side:Combatant['side'],x:number,y:number,extra:Partial<Combatant>={}):Combatant=>({
  id,name:id,side,x,y,zFt:0,level:1,vision:'normal',maxHp:20,currentHp:20,ac:16,speedFt:25,perception:5,initiative:1,
  saves:{fortitude:5,reflex:5,will:5},skills:{},weapons:[w],actionsRemaining:3,attacksThisTurn:0,conditions:[],defeated:false,
  ...extra
} as Combatant);
const enc={id:'test',title:'test',subtitle:'',severity:'Moderate',xpReward:0,description:'',gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[],enemies:[]} as CombatEncounterData;
const map=buildTileMap([]);
const enemy=actor('enemy','enemy',4,4,{traits:['humanoid'],intelligenceMod:3});
const pc=actor('pc','pc',5,4);
const pick=(e:Combatant,all:Combatant[],m=map)=>decideEnemyAction(e,all,enc,m,()=>0);
assert.equal(enemyAIProfile({traits:['mindless'],intelligenceMod:6}).tactics,0);
assert.equal(enemyAIProfile({traits:['animal'],intelligenceMod:-4}).sentience,'instinctive');
assert.equal(enemyAIProfile({traits:['undead'],intelligenceMod:3}).sentience,'sapient');
assert.equal(enemyAIProfile({traits:['animal'],intelligenceMod:3}).sentience,'sapient');
assert.ok(enemyAIProfile({intelligenceMod:6}).tactics>enemyAIProfile({intelligenceMod:0}).tactics);
assert.ok(enemyAIProfile(enemy,'forgiving').tactics<enemyAIProfile(enemy,'challenging').tactics);
assert.equal(chooseEnemyOption([{value:'good',score:10},{value:'bad',score:-10}],4,()=>0.99),'good');
assert.equal(pick(enemy,[enemy,pc]).type,'strike');
assert.equal(pick({...enemy,actionsRemaining:0},[enemy,pc]).type,'end');
assert.equal(pick({...enemy,conditions:[{name:'Restrained'}]},[enemy,pc]).type,'escape');
assert.equal(pick({...enemy,conditions:[{name:'Restrained'}],escapeLockedThisTurn:true},[enemy,pc]).type,'end');
assert.equal(pick(enemy,[enemy,{...pc,conditions:[{name:'Undetected'}]}]).type,'seek');
assert.notEqual(pick(enemy,[enemy,{...pc,currentHp:0}]).type,'strike');
const far=actor('far','pc',8,4);
assert.equal(pick(enemy,[enemy,far]).type,'move');
const wall=buildTileMap([{x:5,y:4,terrain:'wall'}]);
assert.notEqual(pick({...enemy,weapons:[{...w,reachFt:15}]},[enemy,actor('p','pc',6,4)],wall).type,'strike');
const third={...enemy,actionsRemaining:1,attacksThisTurn:2};
assert.notEqual(pick(third,[third,pc]).type,'strike');
const mindless={...third,traits:['mindless']};
assert.equal(pick(mindless,[mindless,pc]).type,'strike');
const unloaded={...enemy,weapons:[{...w,isRanged:true,rangeIncrementFt:30,reload:1,loaded:false}]};
assert.equal(pick(unloaded,[unloaded,pc]).type,'reload');
const withArea={...enemy,actionsRemaining:2,abilities:[{name:'Burst',actions:2,type:'aoe',description:'test',areaShape:'emanation',areaRadiusFt:10}] } as Combatant;
assert.notEqual(pick({...withArea,enemyAbilitiesUsedThisTurn:[0]},[withArea,pc]).type,'ability');
assert.equal(pick({...enemy,conditions:[{name:'Fleeing'}]},[enemy,pc]).type,'move');
console.log('enemy AI cognition and combat legality tests passed');

const other=actor('other','pc',4,5);
const first=pick(enemy,[enemy,pc,other]);
const changed=pick(enemy,[enemy,{...pc,ac:100,currentHp:1,saves:{fortitude:99,reflex:99,will:99}},{...other,ac:1,currentHp:19}]);
assert.equal(first.targetId,changed.targetId,'PC secret defenses and exact HP cannot influence target selection');
assert.equal(pick(enemy,[enemy,{...pc,conditions:[{name:'Unconscious'}]}]).type,'end');
const abilityOnly={...withArea,weapons:[],speedFt:0};
assert.equal(pick(abilityOnly,[abilityOnly,pc]).type,'ability');
assert.notEqual(pick({...abilityOnly,actionsRemaining:1},[abilityOnly,pc]).type,'ability');
assert.equal(pick({...enemy,conditions:[{name:'Prone'}]},[enemy,pc]).type,'stand');
assert.equal(pick({...enemy,conditions:[{name:'Grabbed'}]},[enemy,far]).type,'escape');

assert.equal(enemyAIProfile({traits:['humanoid'],intelligenceMod:-4}).sentience,'sapient');
assert.equal(enemyAIProfile({traits:['construct'],intelligenceMod:2}).sentience,'sapient');
