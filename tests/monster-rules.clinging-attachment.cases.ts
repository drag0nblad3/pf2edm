import assert from 'node:assert/strict';
import type {GridTile} from '../src/types/pf2e';
import {defenseActor,defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {applyStrikeFollowup} from '../src/lib/rules/integration/strikeFollowup';
import {monsterGrabDefinition,reconcileReviewedMonsterHolds,holdModifiersCheckpointIssue} from '../src/lib/rules/integration/monsterGrab';
import {STRIKE_FOLLOWUP} from '../src/lib/rules/integration/strikeFollowupDefinitions';
import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
import {clingingFollowers,clingingSpeedModifiers,clingingStepFits} from '../src/lib/rules/integration/clingingAttachment';
import {applyLegacyMovementPlacement} from '../src/lib/rules/combat/legacyBoardMovement';
import {isOffGuardAgainst} from '../src/lib/rules/combat/defensiveGeometry';
import {computeReachableCells,movementAllowanceFt} from '../src/lib/rules/combat/reachability';

const a={...defenseActor('Grindylow'),x:1,y:1,zFt:0,size:'Small' as const};
const target={...defenseActor('Guard'),id:'clinging-target',side:'pc' as const,x:2,y:1,zFt:0,size:'Medium' as const};
const weapon=a.weapons.find(w=>w.id==='Pb3h2ToW8cyiBXN7')!;
const receipt={id:'clinging-grab',type:STRIKE_FOLLOWUP,entityId:a.id,source:monsterGrabDefinition.source,data:{targetId:target.id,weaponId:weapon.id,degree:'success',renew:false,amount:0,recoveryDice:[]}};
const grabbed=applyStrikeFollowup([{...a,lastStrikeHit:{targetId:target.id,weaponId:weapon.id}},target],receipt);
const [holder,t]=grabbed;
assert.equal(t.conditions.find(c=>c.name==='Grabbed')?.attachment,'clinging-suckers');
assert.equal(holdModifiersCheckpointIssue(grabbed),undefined);
assert.equal(combatActionRestrictions(t,{id:'stride',traits:['move']}).length,0);
assert.ok(isOffGuardAgainst(t,holder,grabbed,true).offGuard);
assert.ok(isOffGuardAgainst(holder,t,grabbed,true).offGuard);
assert.equal(clingingSpeedModifiers(t,grabbed)[0]?.value,-5);
assert.equal(movementAllowanceFt(t,grabbed,'stride'),movementAllowanceFt(target,[a,target],'stride')-5);
const map=defenseEncounter('Grindylow'),tiles=new Map();
assert.ok(clingingStepFits(t,t,{x:3,y:1,zFt:0},grabbed,map,tiles));
assert.ok(computeReachableCells(t,map,tiles,grabbed).has('3,1'));
const moved=reconcileReviewedMonsterHolds(grabbed,applyLegacyMovementPlacement(grabbed,t,3,1,0,undefined,{encounter:map,tileMap:tiles}));
assert.equal(moved[0].x,2);
assert.equal(moved[1].x,3);
assert.equal(clingingFollowers(moved[1],moved).length,1);
const escaped=moved.map(c=>c.id===target.id?{...c,conditions:c.conditions.filter(k=>k.name!=='Grabbed')}:c);
assert.equal(clingingFollowers(escaped[1],escaped).length,0);
assert.equal(clingingSpeedModifiers(escaped[1],escaped).length,0);
const sameSize=applyStrikeFollowup([{...a,lastStrikeHit:{targetId:target.id,weaponId:weapon.id}},{...target,size:'Small'}],receipt);
assert.equal(sameSize[1].conditions.find(c=>c.name==='Grabbed')?.attachment,undefined);
assert.ok(combatActionRestrictions(sameSize[1],{id:'stride',traits:['move']}).length);

 // The follower occupies (2,1) after this step, while the carrier enters
 // an ordinary square (3,1). A carried token spends no movement budget.
 for(const terrain of ['difficult','greater_difficult'] as const){
  const rough=new Map<string,GridTile>([['2,1',{x:2,y:1,terrain,elevationFt:0}]]);
  assert.ok(clingingStepFits(t,t,{x:3,y:1,zFt:0},grabbed,map,rough),terrain);
  assert.equal(computeReachableCells(t,map,rough,grabbed).get('3,1')?.cost,5,terrain+' must not charge the carrier for the follower');
  const translated=reconcileReviewedMonsterHolds(grabbed,applyLegacyMovementPlacement(grabbed,t,3,1,0,undefined,{encounter:map,tileMap:rough}));
  assert.equal(translated[0].x,2);
  assert.equal(translated[0].actionsRemaining,holder.actionsRemaining);
  assert.equal(translated[1].x,3);
  assert.equal(clingingFollowers(translated[1],translated).length,1);
 }
 for(const terrain of ['wall','hazard','water'] as const){
  const blocked=new Map<string,GridTile>([['2,1',{x:2,y:1,terrain,elevationFt:0}]]);
  assert.equal(clingingStepFits(t,t,{x:3,y:1,zFt:0},grabbed,map,blocked),false,terrain);
 }
 const raised=new Map<string,GridTile>([['2,1',{x:2,y:1,terrain:'difficult',elevationFt:5}]]);
 assert.equal(clingingStepFits(t,t,{x:3,y:1,zFt:0},grabbed,map,raised),false);
 const occupied={...target,id:'attachment-blocker',x:2,y:1};
 assert.equal(clingingStepFits(t,t,{x:3,y:1,zFt:0},[...grabbed,occupied],map,tiles),false);

console.log('Grindylow clinging attachment: acquired hold, movement, speed and off-guard passed.');
