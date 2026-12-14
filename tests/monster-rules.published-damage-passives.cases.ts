import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {hasReviewedOrcFerocity} from '../src/lib/rules/imports/monsterSaveModifiers';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {getConditionValue} from '../src/lib/rules/combat/conditionState';
import {aquaticPredatorDamage} from '../src/lib/rules/integration/publishedDamagePassives';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';

const instantiate=(id:string)=>{
 const enc={id:'damage-passives',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[instantiateCreature({compendiumId:id,id:'probe',spawnX:1,spawnY:1})],terrainTiles:[],pcSpawns:[],flagEffects:[]} as unknown as CombatEncounterData;
 const a={...initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!,x:1,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true};
 return {enc,a};
};
for(const id of [
 'pathfinder-monster-core-2:DMoeZLBSXHO4nibR','pathfinder-monster-core:YReM6QbqwUz3UTP7',
 'pathfinder-monster-core:V90OYOMyyPLPJuod','pathfinder-monster-core-2:3orVmNKI1518s4m7',
 'pathfinder-monster-core:IyhbcdTVmkV4pSju','pathfinder-monster-core:WlbwkGQPAenbSUKJ',
 'pathfinder-monster-core-2:Y3wRpLSDZsYcigjX','pathfinder-monster-core:PLZk6zY5iwccPTPS',
 'pathfinder-monster-core:v4KP0HYaygoFOIlo','pathfinder-monster-core:oZVeE7D70bHOrs1d',
 'pathfinder-monster-core-2:gUF7bigH5jyJM8AG','pathfinder-monster-core:loYbh3SealeYmxai',
 'pathfinder-monster-core-2:5oHZRcwDl7jhLOT5','pathfinder-monster-core-2:RA2dkQJANNFjgdSt',
 'pathfinder-monster-core:6mdq7UV9gFXAEOpJ',
]){
 const {a}=instantiate(id);
 const actor={...a,currentHp:2,tempHp:0};
 assert.equal(hasReviewedOrcFerocity(actor),true,id);
 assert.equal(hasReviewedOrcFerocity({...actor,monsterSaveRoot:undefined}),false);
 assert.equal(hasReviewedOrcFerocity({...actor,abilities:actor.abilities?.filter(v=>v.name!=='Ferocity')}),false);
 const damage=(t:Combatant,amount=2)=>applyCombatDamage([t],{targetId:t.id,rawDamage:amount,damageType:'bludgeoning'},'other',()=>{throw Error('Unexpected damage die');}).state[0];
 const saved=damage(actor);
 assert.equal(saved.currentHp,1,id);
 assert.equal(getConditionValue(saved,'Wounded'),1);
 assert.equal(saved.reactionAvailable,false);
 assert.equal(saved.actionsRemaining,3);
 assert.equal(damage(saved,1).currentHp,0);
 assert.equal(damage({...actor,conditions:[{name:'Wounded',value:3}]}).currentHp,0);
}
const {enc,a}=instantiate('pathfinder-monster-core:jTszZSs0K6vOqidM');
const target={id:'predator-prey',name:'Prey',side:'pc',x:2,y:1,zFt:0,size:'Small',level:7,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],actionsRemaining:3,attacksThisTurn:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:0,reflex:0,will:0},skills:{},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
const w=a.weapons.find(v=>v.name==='Trident')!;
const wet=buildTileMap([{x:1,y:1,terrain:'water',elevationFt:0}]),dry=buildTileMap([]),shallow=buildTileMap([{x:1,y:1,terrain:'water',shallowWater:true,elevationFt:0}]);
assert.equal(aquaticPredatorDamage(a,w,wet),'2d8');
assert.equal(aquaticPredatorDamage(a,w,shallow),undefined);
assert.equal(aquaticPredatorDamage(a,w,dry),undefined);
assert.equal(aquaticPredatorDamage({...a,monsterSaveRoot:undefined},w,wet),undefined);
assert.equal(aquaticPredatorDamage({...a,conditions:[{name:'Flying'}]},w,wet),undefined);
for(const crit of [false,true]){
 const plan=(tiles:typeof wet)=>planStrikeDamage(a,target,w,[a,target],1,crit,false,false,{tileMap:tiles},()=>1);
 assert.equal(plan(wet).baseDmg-plan(dry).baseDmg,crit?4:2);
}
const strike=(tileMap:typeof wet)=>{
 const strike={encounter:enc,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,defensiveWindows:true,outcomeWindows:true};
 const snap=initialCombatantSnapshot([a,target]);
 const result=dispatchCombatAction(snap,strikeRequest('aquatic-predator',a.id,target.id,w.id),0,{encounter:enc,tileMap,strike},{next:()=>0.999999});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 return result.snapshot.state.find(c=>c.id===target.id)!.currentHp;
};
assert.equal(strike(dry)-strike(wet),32);
console.log('Published Ferocity cohort and campaign Aquatic Predator: shared damage and reaction settlement passed.');
