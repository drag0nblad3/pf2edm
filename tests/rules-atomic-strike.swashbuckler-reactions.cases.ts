import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {hero,lowAttack,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {grantTemporaryPanache} from '../src/lib/rules/integration/swashbucklerReactions';

// Flashy Dodge: +2 circumstance AC against the triggering attack; a miss
// grants panache until the end of the swashbuckler's next turn.
{
 const swash={...hero,className:'Swashbuckler',ac:15,feats:[classifyImportedFeat('Flashy Dodge','Class',1)]} as Combatant;
 const run=(defender:Combatant,seed:number,accept:boolean)=>{
  const init=initialCombatantSnapshot([lowAttack,defender]);
  const request=strikeRequest('flashy-'+seed,'enemy','hero','sword');
  const pending=dispatchCombatAction(init,request,0,defensiveGeometry,new SeededRandom(seed===999?42:seed));
  assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
  const choice=pending.snapshot.pending!.choices.find(c=>c.actionId==='reaction:flashy-dodge');
  assert.ok(choice,'Flashy Dodge offered when targeted');
  const response={id:'flashy-response-'+seed,transactionId:request.id,windowId:pending.snapshot.pending!.windowId,choiceId:accept?choice!.id:null};
  const done=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),response,pending.snapshot.revision,defensiveGeometry,new SeededRandom(seed));
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
  return done.snapshot.state.find(c=>c.id==='hero')!;
 };
 const dodged=run(swash,999,true);
 assert.equal(dodged.currentHp,20,'the +2 AC turns the attack into a miss');
 assert.equal(dodged.reactionAvailable,false);
 const panache=dodged.conditions.find(c=>c.name==='Panache');
 assert.deepEqual(panache&&{rounds:panache.durationRounds,at:panache.expiresAt,on:panache.expiresOnId},{rounds:1,at:'end',on:'hero'},'panache lasts to the end of the next turn');
 const declined=run(swash,999,false);
 assert.ok(declined.currentHp<20,'without the reaction the same roll hits');
 assert.ok(!declined.conditions.some(c=>c.name==='Panache'));
 // Encumbered: the requirement fails, so no offer.
 const encumbered=dispatchCombatAction(initialCombatantSnapshot([lowAttack,{...swash,conditions:[{name:'Encumbered'}]} as Combatant]),strikeRequest('flashy-enc','enemy','hero','sword'),0,defensiveGeometry,new SeededRandom(42));
 assert.ok(!encumbered.snapshot.pending?.choices.some(c=>c.actionId==='reaction:flashy-dodge'));
 // A hit despite the dodge gives no panache.
 let hitSeed=-1;
 for(let seed=1;seed<200&&hitSeed<0;seed++){const after=run(swash,seed,true);if(after.currentHp<20){hitSeed=seed;assert.ok(!after.conditions.some(c=>c.name==='Panache'),'no panache on a hit');}}
 assert.ok(hitSeed>0,'found a hitting roll');
 // Permanent panache is never shortened; own-turn grants last two turn ends.
 const permanent={...swash,conditions:[{name:'Panache'}]} as Combatant;
 assert.equal(grantTemporaryPanache(permanent,'enemy'),permanent);
 assert.equal(grantTemporaryPanache(swash,'hero').conditions.find(c=>c.name==='Panache')?.durationRounds,2);
}
console.log('Flashy Dodge: +2 AC reaction, panache on a miss only, encumbrance requirement');
