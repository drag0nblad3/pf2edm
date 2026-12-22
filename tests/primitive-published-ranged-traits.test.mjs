import assert from 'node:assert/strict';
import {lookupCreature,instantiateCreature} from '../src/lib/bestiary.ts';
import {initializeCombatants,getEffectiveAttackBonus} from '../src/lib/combatEngine.ts';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData.ts';
import {weaponHeld} from '../src/lib/playerEquipmentRules.ts';
import {initialCombatantSnapshot,previewBasicAction,strikeRequest,dispatchCombatAction,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions.ts';
import {publishedRangedTraitAuthority,supportedStrikeTraits} from '../src/lib/rules/integration/strikeTraitAdmission.ts';
import {weaponConditionAttribute} from '../src/lib/rules/integration/combatConditionModifiers.ts';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage.ts';
import {enemyReloadRequest} from '../src/lib/rules/integration/equipmentActions.ts';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyGreenlight.ts';
import {isPublishedReloadWeaponId} from '../src/lib/rules/integration/publishedReloadStock.ts';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies.ts';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign.ts';
import {INITIAL_SESSION_TWO} from '../src/data/sessionTwo.ts';
import {INITIAL_SESSION_THREE} from '../src/data/sessionThree.ts';
import {INITIAL_SESSION_FOUR} from '../src/data/sessionFour.ts';
import {INITIAL_SESSION_FIVE} from '../src/data/sessionFive.ts';
import {INITIAL_SESSION_SIX} from '../src/data/sessionSix.ts';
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
assert.equal(supportedStrikeTraits(['reload-2'],false,true,undefined,2),true);
assert.equal(supportedStrikeTraits(['reload-1'],false,false,undefined,1),false);
assert.equal(supportedStrikeTraits(['reload-1','reload-0'],false,true,undefined,1),false);
assert.equal(supportedStrikeTraits(['reload-0'],false,false),false);
console.log('Exact published ranged zero-reload/attribute trait cohorts use native dispatcher and retain fixed totals');

 // The four newly greenlit campaign occurrences must do more than fire once.
 // Exercise their real pinned placement and the same reload dispatch as enemy AI.
 const expectedNames=new Set(['Halfling Sling Staff','Hand Crossbow','Sling']);
 const verifiedNames=new Set();
 let reloadCycles=0;
 for(const session of [INITIAL_SESSION_ONE,INITIAL_SESSION_TWO,INITIAL_SESSION_THREE,INITIAL_SESSION_FOUR,INITIAL_SESSION_FIVE,INITIAL_SESSION_SIX]){
  for(const node of Object.values(session.nodes)){
   const encounter=node.type==='combat'?node.encounter:undefined;
   if(!encounter?.enemies.some(e=>e.weapons?.some(w=>expectedNames.has(w.name)&&w.reload===1)))continue;
   const spawned=[];
   spawnEncounterEnemies(spawned,encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
   for(const origin of spawned)for(const weapon of origin.weapons){
    if(!expectedNames.has(weapon.name)||weapon.reload!==1||isPublishedReloadWeaponId(weapon.id)||!publishedRangedTraitAuthority(origin,weapon,encounter))continue;
    const actor={...origin,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
    const target={id:'reload-probe',name:'Reload probe',side:'pc',x:2,y:0,zFt:0,level:actor.level,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:10+actor.level*2,speedFt:25,vision:'normal',initiative:1};
    const arena={...encounter,gridWidth:Math.max(encounter.gridWidth??0,8),gridHeight:Math.max(encounter.gridHeight??0,8),ambientLight:'bright'};
    const tileMap=new Map(),geometry={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
    let start=initialCombatantSnapshot([actor,target]);
    // A creature that keeps this weapon stowed draws it on an earlier turn.
    if(!weaponHeld(actor,weapon)){
     const early=dispatchCombatAction(start,strikeRequest('reload-cycle:undrawn',actor.id,target.id,weapon.id),0,geometry,{next:()=>0.01});
     assert.equal(early.route.result?.status,'rejected',weapon.name+' fired before it was drawn');
     // Reloading needs the other hand, so anything else held is put away first.
     const ready=(from,request)=>{
      const run=dispatchCombatAction(from,request,from.revision,geometry,{next:()=>0.01});
      assert.equal(run.route.result?.status,'completed',JSON.stringify(run.route));
      return initialCombatantSnapshot(run.snapshot.state.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c));
     };
     for(const id of Object.keys(actor.heldWeaponHands??{}))start=ready(start,equipmentRequest('reload-cycle:stow',actor.id,'basic:stow',{kind:'weapon',weaponId:id}));
     start=ready(start,equipmentRequest('reload-cycle:draw',actor.id,'basic:draw',{kind:'weapon',weaponId:weapon.id}));
    }
    const shot=dispatchCombatAction(start,strikeRequest('reload-cycle:first',actor.id,target.id,weapon.id),0,geometry,{next:()=>0.01});
    assert.equal(shot.route.route,'resolver',weapon.name);assert.equal(shot.route.result.status,'completed',JSON.stringify(shot.route));
    const after=shot.snapshot.state.find(a=>a.id===actor.id),unloaded=after.weapons.find(w=>w.id===weapon.id);
    assert.equal(unloaded.loaded,false);assert.equal(after.actionsRemaining,2);
    const reload=nativeEnemyDecisionRequest('reload-cycle:reload',after,{type:'reload',weapon:unloaded});
    assert.deepEqual(reload,enemyReloadRequest('reload-cycle:reload',after,unloaded));
    assert.equal(reload?.actionId,'basic:reload',weapon.name);
    assert.equal(previewBasicAction(shot.snapshot,reload,geometry).result?.allowed,true,weapon.name);
    const ready=dispatchCombatAction(shot.snapshot,reload,shot.snapshot.revision,geometry,{next:()=>0.01});
    assert.equal(ready.route.route,'resolver');assert.equal(ready.route.result.status,'completed',JSON.stringify(ready.route));
    const loaded=ready.snapshot.state.find(a=>a.id===actor.id);
    assert.equal(loaded.actionsRemaining,1);assert.equal(loaded.weapons.find(w=>w.id===weapon.id).loaded,true);
    const last=dispatchCombatAction(ready.snapshot,strikeRequest('reload-cycle:second',actor.id,target.id,weapon.id),ready.snapshot.revision,geometry,{next:()=>0.01});
    assert.equal(last.route.route,'resolver');assert.equal(last.route.result.status,'completed',JSON.stringify(last.route));
    const done=last.snapshot.state.find(a=>a.id===actor.id);
    assert.equal(done.actionsRemaining,0);assert.equal(done.attacksThisTurn,2);assert.equal(done.weapons.find(w=>w.id===weapon.id).loaded,false);
    assert.deepEqual(done.abilityResources,actor.abilityResources);
    for(const trait of ['repeating','capacity-3','double-barrel','thrown-20','reload-2']){
     assert.equal(enemyReloadRequest('invalid-mode',after,{...unloaded,traits:[...unloaded.traits,trait]}),undefined,trait);
    }
    assert.equal(enemyReloadRequest('player', {...after,side:'pc'},unloaded),undefined);
    reloadCycles++;verifiedNames.add(weapon.name);
   }
  }
 }
 assert.ok(reloadCycles>=4,'All four newly greenlit campaign occurrences must reload and fire again');
 assert.deepEqual([...verifiedNames].sort(),[...expectedNames].sort());
 console.log('CAMPAIGN_AMMO_FREE_RELOAD '+JSON.stringify({reloadCycles,weapons:[...verifiedNames]}));
