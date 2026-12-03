import { combatActionRestrictions, combatConditionOptions, projectCombatConditions } from '../src/lib/rules/integration/combatConditionProjection';
import { canOfferReaction } from '../src/lib/playerRules';
import { planGroundMovement } from '../src/lib/rules/integration/groundMovement';
import { computeReachableCells, buildTileMap } from '../src/lib/combatEngine';
import type { CombatEncounterData, GridTile } from '../src/types/pf2e';
import { reactiveStrikeCandidates } from '../src/lib/rules/integration/legacyReactiveStrike';
import { playerActionPayment, playerTurnActions } from '../src/lib/playerRules';
import type { WeaponAttack } from '../src/types/pf2e';
import assert from 'node:assert/strict';
import type { Combatant } from '../src/types/pf2e';
import { initialCombatantSnapshot, updateLegacyCombatants, previewBasicAction, executeBasicAction, shieldRequest, standRequest, moveRequest } from '../src/lib/rules/integration/basicCombatActions';
import { tickConditionDurations } from '../src/lib/combatEngine';
import { computeMAP, evaluateDegreeOfSuccess } from '../src/lib/pf2eRules';
const base = { id:'hero', name:'Hero', side:'pc', actionsRemaining:3, reactionAvailable:true, conditions:[],
  shieldHeld:true, shield:{name:'Steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},
  quickTemperAvailable:true, quickenedAction:true } as unknown as Combatant;
const request=shieldRequest('tx','hero');
const initial=initialCombatantSnapshot([base]);
const preview=previewBasicAction(initial,request);
assert.equal(preview.route,'resolver');
assert.ok(preview.route==='resolver' && preview.result.allowed);
assert.equal(initial.state[0].actionsRemaining,3);
const done=executeBasicAction(initial,request,0);
assert.equal(done.revision,1);
assert.equal(done.state[0].actionsRemaining,2);
assert.equal(done.state[0].quickenedAction,true);
assert.equal(done.state[0].quickTemperAvailable,false);
assert.equal(done.state[0].reactionAvailable,true);
assert.equal(done.receipts.length,1);
assert.ok(done.receipts[0].changes.some(c=>c.type==='shield.raise'));
assert.deepEqual(done.state[0].conditions,[{name:'Shield Raised',durationRounds:1,expiresOnId:'hero',expiresAt:'start',value:undefined}]);
assert.equal(executeBasicAction(done,request,0),done);
assert.equal(executeBasicAction(done,shieldRequest('duplicate','hero'),1),done);
const unrelated=tickConditionDurations(done.state,['enemy'],'start');
assert.equal(unrelated.combatants[0].conditions.length,1);
const expired=updateLegacyCombatants(done,s=>tickConditionDurations(s,['hero'],'start').combatants);
assert.equal(expired.state[0].conditions.length,0);
assert.equal(expired.revision,2);
assert.equal(executeBasicAction(expired,shieldRequest('stale','hero'),1),expired);
const roundtrip=JSON.parse(JSON.stringify(expired));
assert.equal(executeBasicAction(roundtrip,request,0),roundtrip);
for (const patch of [
  {actionsRemaining:0}, {shieldHeld:false}, {shield:undefined},
  {shield:{...base.shield!,currentHp:10}}, {conditions:[{name:'Unconscious'}]},
]) {
  const state=initialCombatantSnapshot([{...base,...patch} as Combatant]);
  const p=previewBasicAction(state,request);
  assert.ok(p.route==='resolver'&&!p.result.allowed);
  assert.equal(executeBasicAction(state,request,0),state);
}
const tandem=initialCombatantSnapshot([{...base,actionsRemaining:0,tandemBonusAction:true}]);
const tandemDone=executeBasicAction(tandem,request,0);
assert.equal(tandemDone.revision,1);
assert.equal(tandemDone.state[0].tandemBonusAction,false);
assert.equal(tandemDone.state[0].quickenedAction,true);
const enemy=initialCombatantSnapshot([{...base,side:'enemy'}]);
assert.equal(executeBasicAction(enemy,request,0).state[0].actionsRemaining,2);
const eidolon=initialCombatantSnapshot([{...base,actionsRemaining:0,companionKind:'eidolon',masterCombatantId:'master'}, {...base,id:'master'}]);
const shared=executeBasicAction(eidolon,request,0);
assert.equal(shared.state[1].actionsRemaining,2);
assert.equal(shared.state[0].conditions.length,1);
assert.equal(shared.state[1].conditions.length,0);
// Live legacy callers must use canonical trait and numerical semantics.
assert.equal(computeMAP(1,['Agile']),-4);
assert.equal(computeMAP(1,['not-agile']),-5);
assert.equal(computeMAP(2,['agile'],true),-4);
assert.equal(computeMAP(2,[],true),-6);
assert.equal(evaluateDegreeOfSuccess(20,5,15),'failure');
assert.equal(evaluateDegreeOfSuccess(1,25,15),'success');
console.log('Production basic-action pilot checks passed.');

// Standing is a Move action, not eligible for a Strike/Stride-only extra action.
const prone=initialCombatantSnapshot([{...base,conditions:[{name:'Prone'}],actionsRemaining:1}]);
const stand=standRequest('stand-tx','hero');
const stood=executeBasicAction(prone,stand,0);
assert.equal(stood.revision,1);
assert.equal(stood.state[0].actionsRemaining,0);
assert.equal(stood.state[0].quickenedAction,true);
assert.equal(stood.state[0].conditions.length,0);
assert.equal(executeBasicAction(stood,stand,0),stood);
for(const name of ['Grabbed','Restrained','Immobilized','Stunned','Unconscious'] as const){
 const blocked=initialCombatantSnapshot([{...base,conditions:[{name:'Prone'},{name}]}]);
 const p=previewBasicAction(blocked,stand);
 assert.ok(p.route==='resolver'&&!p.result.allowed,name);
 assert.equal(executeBasicAction(blocked,stand,0),blocked);
}
const enemyProne=initialCombatantSnapshot([{...prone.state[0],side:'enemy'}]);
assert.equal(executeBasicAction(enemyProne,stand,0).state[0].conditions.length,0);

const short={id:'short',isRanged:false,reachFt:5,attackBonus:10} as WeaponAttack;
const long={id:'long',isRanged:false,reachFt:10,attackBonus:8} as WeaponAttack;
const subject={...base,x:0,y:0,zFt:0};
const foe={...base,id:'enemy',side:'enemy' as const,x:2,y:0,zFt:0,hasReactiveStrike:true,weapons:[short,long]};
const ally={...foe,id:'ally',side:'ally' as const};
const reactors=reactiveStrikeCandidates(subject,subject,[subject,foe,ally],'stationary',()=>true);
assert.equal(reactors.length,1);
assert.equal(reactors[0].weapon.id,'long');
assert.equal(reactiveStrikeCandidates(subject,subject,[foe],'stationary',()=>false).length,0);
assert.equal(reactiveStrikeCandidates(subject,subject,[{...foe,reactionAvailable:false}],'manipulate',()=>true).length,0);
assert.deepEqual(playerActionPayment(0,true,true,1,'stride'),{regularCost:0,useQuickened:true,useTandem:false});
assert.deepEqual(playerActionPayment(0,true,true,1,'ordinary'),{regularCost:0,useQuickened:false,useTandem:true});
assert.equal(playerActionPayment(0,true,true,2,'stride'),null);
assert.deepEqual(playerTurnActions(1,2,true),{regular:2,quickened:false});
console.log('Stand, shared resources and reaction eligibility checks passed.');

const mover={...base,x:0,y:0,zFt:0,speedFt:25,conditions:[{name:'Taking Cover' as const}]};
const geometry={encounter:{gridWidth:8,gridHeight:8} as CombatEncounterData,tileMap:buildTileMap([])};
const movement=initialCombatantSnapshot([mover]);
const step=moveRequest('step','hero','step',1,0);
const stepped=executeBasicAction(movement,step,0,geometry);
assert.equal(stepped.revision,1);
assert.equal(stepped.state[0].x,1);
assert.equal(stepped.state[0].actionsRemaining,2);
assert.equal(stepped.state[0].quickenedAction,true);
assert.equal(stepped.state[0].conditions.length,0);
assert.equal(stepped.receipts[0].events.filter(e=>e.type==='movement.leave').length,1);
assert.equal(executeBasicAction(stepped,step,0,geometry),stepped);
const stride=moveRequest('stride','hero','stride',3,0);
const strode=executeBasicAction(movement,stride,0,geometry);
assert.equal(strode.state[0].x,3);
assert.equal(strode.state[0].actionsRemaining,3);
assert.equal(strode.state[0].quickenedAction,false);
assert.equal(strode.receipts[0].events.filter(e=>e.type==='movement.leave').length,3);
assert.equal(executeBasicAction(movement,moveRequest('far','hero','stride',7,7),0,geometry),movement);
assert.equal(executeBasicAction(movement,step,0),movement);
const nearFoe={...foe,x:1,y:1};
const threatened=initialCombatantSnapshot([mover,nearFoe]);
assert.equal(planGroundMovement(threatened.state,'hero','stride',3,0,geometry).route,'legacy');
assert.equal(executeBasicAction(threatened,stride,0,geometry),threatened);
assert.equal(planGroundMovement(threatened.state,'hero','step',1,0,geometry).route,'resolver');
const hazardGeometry={...geometry,tileMap:buildTileMap([{x:1,y:0,terrain:'hazard'} as GridTile])};
assert.equal(planGroundMovement(movement.state,'hero','step',1,0,hazardGeometry).route,'legacy');
const ledgeGeometry={...geometry,tileMap:buildTileMap([{x:0,y:0,elevationFt:10} as GridTile])};
assert.equal(planGroundMovement(movement.state,'hero','step',1,0,ledgeGeometry).route,'rejected');
const corridor={encounter:{gridWidth:4,gridHeight:1} as CombatEncounterData,tileMap:ledgeGeometry.tileMap};
const route=computeReachableCells({...mover,zFt:10},corridor.encounter,corridor.tileMap,[mover],'stride').get('3,0');
assert.deepEqual(route?.path,['0,0','1,0','2,0','3,0']);
assert.equal(route?.dropFt,10);
console.log('Ground movement integration passed.');

const scoped={...base,conditions:[{name:'Grabbed' as const,sourceId:'grappler'},{name:'Off-Guard' as const,vsId:'observer'}]};
assert.equal(projectCombatConditions(scoped)[0].sourceId,'grappler');
assert.deepEqual(combatConditionOptions(scoped),['self:condition:grabbed','self:condition:immobilized','self:condition:off-guard']);
const observerOnly={...base,conditions:[{name:'Off-Guard' as const,vsId:'observer'}]};
assert.deepEqual(combatConditionOptions(observerOnly),[]);
assert.deepEqual(combatConditionOptions(observerOnly,'observer'),['self:condition:off-guard']);
assert.deepEqual(combatConditionOptions(observerOnly,'other'),[]);
assert.ok(combatActionRestrictions(scoped,{id:'stride',traits:['move']}).some(r=>r.condition==='immobilized'));
assert.equal(combatActionRestrictions(scoped,{id:'strike',traits:['attack']}).length,0);
const restrained={...foe,conditions:[{name:'Restrained' as const}]};
assert.ok(combatActionRestrictions(restrained,{id:'strike',traits:['attack']}).some(r=>r.condition==='restrained'));
assert.equal(combatActionRestrictions(restrained,{id:'escape',traits:['attack']}).length,0);
assert.equal(reactiveStrikeCandidates(subject,subject,[restrained],'departure',()=>true).length,0);
assert.equal(reactiveStrikeCandidates(subject,subject,[{...foe,conditions:[{name:'Grabbed'}]}],'departure',()=>true).length,1);
assert.equal(canOfferReaction({...base,conditions:[{name:'Petrified'}]}),false);
for(const name of ['Grabbed','Restrained','Immobilized','Prone','Stunned','Petrified'] as const){
 const blocked=initialCombatantSnapshot([{...mover,conditions:[{name}]}]);
 assert.equal(planGroundMovement(blocked.state,'hero','stride',1,0,geometry).route,'rejected',name);
 assert.equal(executeBasicAction(blocked,step,0,geometry),blocked,name);
}
console.log('Shared inherited condition restrictions, scoped options and reaction eligibility passed.');
