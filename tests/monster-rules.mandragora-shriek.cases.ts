import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {S6_FOGFEN_AMBUSH_ENCOUNTER} from '../src/data/campaigns/starstone/sessionSixEncounters';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {bindPublishedMonsterSave,routePublishedMonsterSave,choosePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {reviewedSaveAbilityRequest,planReviewedSaveAbilityTargets} from '../src/lib/rules/integration/reviewedSaveAbility';
import {getConditionValue,reduceLiveCondition} from '../src/lib/rules/combat/conditionState';
const encounter={...S6_FOGFEN_AMBUSH_ENCOUNTER,gridWidth:16,gridHeight:16,terrainTiles:[]};
const [west,east]=initializeCombatants([],encounter,[]).filter(c=>c.sourceEnemyId?.startsWith('s6-marsh-mandragora'));
const actor={...west,x:4,y:4,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
const sameSpecies={...east,x:4,y:5,zFt:0,conditions:[]};
const geometry={encounter,tileMap:buildTileMap([]),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true,nowSeconds:100};
const id='monster-save:pathfinder-monster-core-2:V96EY8vLy7alnun9/piercing-shriek';
const definition=bindPublishedMonsterSave(actor,id,geometry);
assert.ok(definition);
assert.equal(definition.dc,23);
assert.equal(bindPublishedMonsterSave({...actor,abilities:[]},id,geometry),undefined);
for(const [degree,will,sickened,slowed] of [['criticalSuccess',22,0,0],['success',12,1,0],['failure',11,2,0],['criticalFailure',2,2,1]] as const){
 const victim={id:'shriek-victim',name:'Target',side:'pc',x:5,y:4,zFt:0,size:'Medium',level:4,actionsRemaining:3,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:10,reflex:10,will},skills:{},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
 const distant={...victim,id:'distant',x:13,y:13};
 const deaf={...victim,id:'deaf',x:5,y:5,conditions:[{name:'Deafened' as const}]};
 const snapshot=initialCombatantSnapshot([actor,sameSpecies,victim,distant,deaf]);
 const request=reviewedSaveAbilityRequest('shriek-'+degree,actor.id,id,{kind:'area'});
 const plan=planReviewedSaveAbilityTargets(snapshot.state,actor,definition,request,geometry);
 assert.ok(plan?.some(x=>x.id===victim.id));
 assert.ok(!plan?.some(x=>x.id===sameSpecies.id||x.id===actor.id||x.id===distant.id));
 const chosen=choosePublishedMonsterSave(snapshot,actor.id,'shriek-ai',geometry);
 assert.equal(chosen?.actionId,id);
 assert.equal(routePublishedMonsterSave(snapshot,request,{...geometry,nowSeconds:undefined},{next:()=>0.5}).kind,'unsupported');
 const routed=routePublishedMonsterSave(snapshot,request,geometry,{next:()=>0.5});
 assert.ok(routed.kind==='native'&&routed.result.status==='completed',JSON.stringify(routed));
 if(routed.kind!=='native'||routed.result.status!=='completed')throw Error('Shriek did not settle');
 const state=routed.result.snapshot.state;
 const target=state.find(c=>c.id===victim.id)!;
 const after=state.find(c=>c.id===actor.id)!;
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.attacksThisTurn,0);
 assert.equal(target.currentHp,100);
 assert.equal(getConditionValue(target,'Sickened'),sickened);
 assert.equal(getConditionValue(target,'Slowed'),slowed);
 assert.equal(getConditionValue(state.find(c=>c.id===sameSpecies.id)!,'Sickened'),0);
 assert.equal(getConditionValue(state.find(c=>c.id===deaf.id)!,'Sickened'),0);
 assert.equal(getConditionValue(state.find(c=>c.id===distant.id)!,'Sickened'),0);
 if(sickened)assert.equal(target.conditions.find(c=>c.name==='Sickened')?.spellDC,23);
 // The creature ability's effect counteracts at the creature's level and the ability's DC.
 if(sickened)assert.deepEqual(target.conditions.find(c=>c.name==='Sickened')?.counteractTarget,{kind:'nonspell',level:actor.level,dc:23});
 if(slowed){
  const reduced=reduceLiveCondition(target.conditions,'Slowed',1);
  assert.equal(getConditionValue({...target,conditions:reduced},'Slowed'),1);
  const recovered=reduceLiveCondition(reduced,'Sickened',2);
  assert.equal(getConditionValue({...target,conditions:recovered},'Slowed'),0);
 }
 const next={...routed.result.snapshot,state:state.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c)};
 const repeat=reviewedSaveAbilityRequest('shriek-repeat-'+degree,actor.id,id,{kind:'area'});
 assert.equal(routePublishedMonsterSave(next,repeat,{...geometry,round:2,nowSeconds:106},{next:()=>0.5}).kind,'unsupported');
}
console.log('Campaign Piercing Shriek: four degrees, exclusion, auditory immunity, daily debit and linked condition floor passed.');
