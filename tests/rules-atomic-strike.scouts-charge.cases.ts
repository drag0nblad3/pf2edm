import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {planScoutsCharge,scoutsChargeRequest} from '../src/lib/rules/integration/scoutsCharge';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {hero,enemy,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {equipmentGeometry} from './rules-atomic-strike.outcome-and-paired-actions.cases';

{
 const root=classifyImportedFeat('Scout Dedication','Archetype',2),feat=classifyImportedFeat("Scout's Charge",'Archetype',4);
 const scout:Combatant={...hero,level:4,feats:[root,feat],skills:{...hero.skills,stealth:10,deception:10} as Combatant['skills'],skillRanks:{...hero.skillRanks,stealth:2,deception:2},actionsRemaining:3,attacksThisTurn:1};
 const foe={...enemy,x:3,y:0,perception:5};
 for(const skill of ['stealth','deception'] as const){
  const s={actorId:scout.id,targetId:foe.id,weaponId:sword.id,x:2,y:0,skill};
  assert.ok(planScoutsCharge([scout,foe],s,equipmentGeometry).ok);
  assert.ok(!planScoutsCharge([{...scout,feats:[feat]},foe],s,equipmentGeometry).ok);
  assert.ok(!planScoutsCharge([{...scout,flourishUsed:true},foe],s,equipmentGeometry).ok);
  assert.ok(!planScoutsCharge([scout,foe],{...s,x:1},equipmentGeometry).ok);
  assert.ok(!planScoutsCharge([{...scout,skillRanks:{...scout.skillRanks,[skill]:0}},foe],s,equipmentGeometry).ok);
  const req=scoutsChargeRequest('scout-charge-'+skill,s);
  const done=dispatchCombatAction(initialCombatantSnapshot([scout,foe]),req,0,equipmentGeometry,new SeededRandom(42)).snapshot;
  assert.equal(done.receipts[0]?.status,'completed');
  assert.equal(done.state[0].actionsRemaining,1);
  assert.equal(done.state[0].x,2);
  assert.equal(done.state[0].flourishUsed,true);
  assert.equal(done.state[0].attacksThisTurn,2);
  assert.ok(done.receipts[0].events.some(e=>e.type==='check.after'&&e.data.skill===skill&&e.instance?.mode==='subordinate'));
 }
}
