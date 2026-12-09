import assert from 'node:assert/strict';
import {lookupCreature,instantiateCreature} from '../src/lib/bestiary.ts';
import {initializeCombatants,getEffectiveAttackBonus} from '../src/lib/combatEngine.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions.ts';
import {publishedRangedTraitAuthority,supportedStrikeTraits} from '../src/lib/rules/integration/strikeTraitAdmission.ts';
import {weaponConditionAttribute} from '../src/lib/rules/integration/combatConditionModifiers.ts';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage.ts';
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),name:'Ranged target',attachCompanion:false});
const roots=[
 ['pathfinder-monster-core:3t1z62LREP4nnIDr','5Qq44Y2MrPleByoB'],
 ['pathfinder-monster-core:ClAXGpqu4ZsYuNle','ZP1PiehJLtBoKijM'],
 ['pathfinder-monster-core:EDYKUdYmilw3rgJg','qGnxEwt7F2yY8OvT']
];
let tested=0;
for(const [id,weaponId] of roots){
 const source=lookupCreature(id);assert.ok(source);
 const enemy=instantiateCreature({compendiumId:id,id:'archer',spawnX:1,spawnY:1});
 const encounter={id:'ranged-trait-'+id,title:'Fixture',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:4,y:1}],ambientLight:'bright',enemies:[enemy]};
 const actors=initializeCombatants([sheet],encounter,[]);
 const origin=actors.find(a=>a.sourceEnemyId==='archer'),recipient=actors.find(a=>a.side==='pc'),weapon=origin.weapons.find(w=>w.id===weaponId);
 assert.ok(weapon);
 if(!weapon.isRanged||weapon.reload!==0||weapon.attackEffects?.length)continue;
 assert.equal(publishedRangedTraitAuthority(origin,weapon,encounter),true);
 assert.equal(supportedStrikeTraits(weapon.traits,false,true),true);
 assert.equal(publishedRangedTraitAuthority(origin,{...weapon,reload:1},encounter),false);
 assert.equal(publishedRangedTraitAuthority(origin,{...weapon,attackBonus:weapon.attackBonus+1},encounter),false);
 assert.equal(publishedRangedTraitAuthority(origin,{...weapon,damageBonus:weapon.damageBonus+1},encounter),false);
 assert.equal(publishedRangedTraitAuthority(origin,{...weapon,attackAttribute:'cha'},encounter),false);
 assert.equal(publishedRangedTraitAuthority(origin,{...weapon,loaded:false},encounter),false);
 assert.equal(publishedRangedTraitAuthority(origin,weapon,{...encounter,enemies:[{...enemy,compendiumId:undefined}]}),false);
 const attacker={...origin,actionsRemaining:3,attacksThisTurn:0};
 const target={...recipient,reactionAvailable:false,currentHp:100,maxHp:100};
 const before=initialCombatantSnapshot([attacker,target]),request=strikeRequest('fixture:'+weaponId,attacker.id,target.id,weapon.id);
 const tileMap=new Map(),geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:attacker.id}};
 const preview=previewBasicAction(before,request,geometry);
 assert.equal(preview.route,'resolver');assert.equal(preview.result.allowed,true,JSON.stringify(preview));
 const result=dispatchCombatAction(before,request,0,geometry,{next:()=>0.99});
 assert.equal(result.route.route,'resolver');assert.equal(result.route.result.status,'completed',JSON.stringify(result.route));
 const next=result.snapshot.state.find(a=>a.id===attacker.id);
 assert.equal(next.actionsRemaining,2);assert.equal(next.attacksThisTurn,1);assert.equal(next.weapons.find(w=>w.id===weapon.id).loaded,true);
 assert.deepEqual(dispatchCombatAction(result.snapshot,request,0,geometry,{next:()=>{throw Error('Unexpected replay RNG')}}).snapshot,result.snapshot);
 if(weapon.traits.includes('brutal')){
  assert.equal(weaponConditionAttribute(weapon),'str');
  const base=getEffectiveAttackBonus(attacker,weapon,target,0).bonus;
  assert.equal(getEffectiveAttackBonus({...attacker,conditions:[...attacker.conditions,{name:'Enfeebled',value:2}]},weapon,target,0).bonus,base-2);
  assert.equal(getEffectiveAttackBonus({...attacker,conditions:[...attacker.conditions,{name:'Clumsy',value:2}]},weapon,target,0).bonus,base);
 }
 if(weapon.traits.includes('propulsive')){
  const roll=()=>4;
  const base=planStrikeDamage(attacker,target,weapon,[attacker,target],1,false,false,false,undefined,roll).baseDmg;
  assert.equal(base,weapon.damageDice*4+weapon.damageBonus);
  const weak={...attacker,conditions:[...attacker.conditions,{name:'Enfeebled',value:2}]};
  assert.equal(planStrikeDamage(weak,target,weapon,[weak,target],1,false,false,false,undefined,roll).baseDmg,base-2);
 }
 tested++;
}
assert.ok(tested>=2,'Expected at least two exact published ranged cohorts');
assert.equal(weaponConditionAttribute({isRanged:true,traits:['brutal']}),'str');
assert.equal(weaponConditionAttribute({isRanged:true,traits:[]}),'dex');
assert.equal(supportedStrikeTraits(['reload-1'],false,true),false);
assert.equal(supportedStrikeTraits(['reload-2'],false,true),false);
assert.equal(supportedStrikeTraits(['reload-1'],false,true,undefined,1),true);
assert.equal(supportedStrikeTraits(['reload-2'],false,true,undefined,1),false);
assert.equal(supportedStrikeTraits(['reload-1'],false,false,undefined,1),false);
assert.equal(supportedStrikeTraits(['reload-1','reload-0'],false,true,undefined,1),false);
assert.equal(supportedStrikeTraits(['reload-0'],false,false),false);
console.log('Exact published ranged zero-reload/attribute trait cohorts use native dispatcher and retain fixed totals');
