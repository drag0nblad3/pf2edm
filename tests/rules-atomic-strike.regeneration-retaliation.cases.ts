import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import assert from 'node:assert/strict';
import type {Combatant,SpellEntry} from '../src/types/pf2e';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest,pairedActivityRequest} from '../src/lib/rules/integration/basicCombatActions';
import {executeDirectSaveSpell,directSaveSpellRequest} from '../src/lib/rules/integration/atomicSpellSave';
import {buildCastOptions} from '../src/lib/spellcasting';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {planBoneArmor} from '../src/lib/rules/integration/ruggedTravel';
import {hero,sword,enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {dual,firstWeapon,secondWeapon} from './rules-atomic-strike.outcome-and-paired-actions.cases';
import {directSpell,directCaster,spellHero,spellSelection} from './rules-atomic-strike.spell-transactions.cases';

const placement=instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'regen-armor',spawnX:1,spawnY:0});
const encounter={...geometry.encounter,id:'regen-retaliation',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const armor:Combatant={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,currentHp:100,maxHp:100,reactionAvailable:true,saves:{fortitude:0,reflex:0,will:0}};
const other:Combatant={...enemy,id:'near-regen',x:1,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0}};
const grant=(recipientId:string)=>({recipientId,sourceId:'fixture:armor:'+recipientId,amount:5,deactivationTypes:['piercing'],activation:'active' as const});
const setup=(actor:Combatant,target=armor,extra:Combatant[]=[other])=>{
 const initial=initialCombatantSnapshot([actor,target,...extra]);
 const grants=[grant(actor.id),...extra.map(a=>grant(a.id))];
 const authority={encounterId:encounter.id,grants,recipientTurnIndices:new Map(grants.map(g=>[g.recipientId,g.recipientId===actor.id?1:0]))};
 const ground={...geometry,encounter,strike:{...geometry.strike,encounter,regeneration:authority}};
 const restore=(snapshot:typeof initial)=>replayRegenerationCheckpoint(encounter.id,initial.state,grants,{},JSON.parse(JSON.stringify(snapshot)),actor.id,1,ground);
 return {initial,authority,ground,restore};
};

// The directly struck creature has no regeneration. Both adjacent damage
// recipients do, at different recipient-turn indices. Suppression follows
// actual piercing damage, not the original bludgeoning attack packet.
{
 const actor:Combatant={...hero,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},weapons:[{...sword,damageType:'bludgeoning'}]};
 const f=setup(actor);
 assert.equal(planBoneArmor(armor,f.initial.state,f.ground.tileMap)?.targets.length,2);
 const result=dispatchCombatAction(f.initial,strikeRequest('regen-armor-strike',actor.id,armor.id,'sword'),0,f.ground,{next:()=>.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const receipt=result.snapshot.receipts[0];
 assert.equal(receipt.changes.find(c=>c.type==='strike.damage')?.data.regenerationBound,true);
 assert.equal(receipt.events.filter(e=>e.actionId==='creature:bone-armor'&&e.type==='damage.after').length,2);
 assert.equal(result.snapshot.state.find(c=>c.id===armor.id)?.reactionAvailable,false);
 const replay=f.restore(result.snapshot);
 assert.equal(replay.committed.get(actor.id)?.suppressions[0].throughTurnEnd,2);
 assert.equal(replay.committed.get(other.id)?.suppressions[0].throughTurnEnd,1);
 const tampered={...result.snapshot,receipts:[{...receipt,changes:receipt.changes.map(c=>c.type==='strike.damage'?{...c,data:{...c.data,regenerationBound:false}}:c)}]};
 assert.throws(()=>f.restore(tampered),/native receipt differs/);
}

// A combined attack with bludgeoning only in its second Strike still
// triggers exactly one retaliation, not one reaction per child.
{
 const actor:Combatant={...dual,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},weapons:[firstWeapon,{...secondWeapon,damageType:'bludgeoning'}]};
 const f=setup(actor);
 const done=dispatchCombatAction(f.initial,pairedActivityRequest('regen-armor-double','double-slice',actor.id,armor.id,['sword','other']),0,f.ground,{next:()=>.5});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const receipt=done.snapshot.receipts[0];
 assert.equal(receipt.changes.filter(c=>c.type==='strike.damage').length,1);
 assert.equal(receipt.events.filter(e=>e.actionId==='creature:bone-armor'&&e.type==='damage.after').length,2);
 assert.equal(f.restore(done.snapshot).committed.get(other.id)?.suppressions[0].throughTurnEnd,1);
}

// The same nested operation works through the published save-spell binder.
// An immune nested recipient records no positive piercing suppression.
{
 const spell:SpellEntry={...directSpell,id:'test:regen-armor-bludgeoning',damageType:'bludgeoning',damageFormula:'1d4',saveOutcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}}};
 const actor:Combatant={...spellHero,currentHp:30,maxHp:30,saves:{fortitude:0,reflex:0,will:0},spellcasters:[{...directCaster,spells:[spell]}]};
 const f=setup(actor,{...armor,currentHp:20,maxHp:20},[{...other,immunities:['piercing']}]);
 const request=directSaveSpellRequest('regen-armor-spell',{...spellSelection,optionKey:buildCastOptions(actor)[0].key},armor.id);
 const cast=executeDirectSaveSpell(f.initial,request,0,f.ground.strike,{next:()=>0});
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 assert.equal(cast.snapshot.state[0].currentHp,26);
 assert.equal(cast.snapshot.state[2].currentHp,100);
 const replay=f.restore(cast.snapshot);
 assert.equal(replay.committed.get(actor.id)?.suppressions[0].throughTurnEnd,2);
 assert.deepEqual(replay.committed.get(other.id)?.suppressions,[]);
}
console.log('Regeneration nested retaliation, combined damage and immunity replay passed.');


// Non-damage vitality changes use the existing Drained/Doomed primitive.
// Drained can incapacitate an active recipient, but does not suppress it.
{
 const actor={...hero,currentHp:1,maxHp:100,level:1};
 const f=setup(actor);
 const context={originId:armor.id,targetId:actor.id,turnOwnerId:actor.id,fallbackDamageType:'void',criticalDamage:false,magical:true,regeneration:f.authority};
 const drained=settleSaveOutcome(f.initial.state,{packets:[],persistent:[],conditions:[{name:'Drained',value:1}]},context,()=>1);
 const down=drained.state[0];
 assert.equal(down.currentHp,0);
 assert.equal(down.defeated,false);
 assert.ok(down.conditions.some(c=>c.name==='Dying'));
 assert.equal(down.regenerationState,undefined);
 assert.equal(f.initial.state[0].currentHp,1);
 const doomed=settleSaveOutcome(drained.state,{packets:[],persistent:[],conditions:[{name:'Doomed',value:3}]},context,()=>1);
 assert.equal(doomed.state[0].defeated,false);
 assert.ok(!doomed.state[0].conditions.some(c=>c.name==='Dying'));
 const dead=settleSaveOutcome(doomed.state,{packets:[],persistent:[],conditions:[{name:'Doomed',value:4}]},context,()=>1);
 assert.equal(dead.state[0].defeated,true); // existing unconditional Doomed threshold
 const frightened=settleSaveOutcome(f.initial.state,{packets:[],persistent:[],conditions:[{name:'Frightened',value:1}]},context,()=>1);
 assert.ok(frightened.state[0].conditions.some(c=>c.name==='Frightened'));
 const enemyFixture=setup({...hero,currentHp:100,maxHp:100},armor,[{...other,currentHp:1,level:1}]);
 const victim=settleSaveOutcome(enemyFixture.initial.state,{packets:[],persistent:[],conditions:[{name:'Drained',value:1}]},{...context,targetId:other.id,regeneration:enemyFixture.authority},()=>1);
 assert.equal(victim.state[2].currentHp,0);
 assert.equal(victim.state[2].defeated,false);
 assert.equal(victim.state[2].regenerationState,undefined);
}
console.log('Regeneration non-damage Drained and Doomed vitality policy passed.');


// The actual save-spell transaction, not just a condition helper, can
// reconstruct an incapacitating Drained outcome without a damage packet.
{
 const condition={name:'Drained' as const,value:1};
 const spell:SpellEntry={...directSpell,id:'test:regen-drained',damageType:'void',damageFormula:'1d4',saveOutcomes:{
   criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},
   failure:{damageMultiplier:0,conditions:[condition]},criticalFailure:{damageMultiplier:0,conditions:[condition]}}};
 const actor:Combatant={...spellHero,currentHp:30,maxHp:30,spellcasters:[{...directCaster,spells:[spell]}]};
 const target={...other,currentHp:1,level:1};
 const f=setup(actor,armor,[target]);
 const request=directSaveSpellRequest('regen-drained-spell',{...spellSelection,optionKey:buildCastOptions(actor)[0].key},target.id);
 const cast=executeDirectSaveSpell(f.initial,request,0,f.ground.strike,{next:()=>0});
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 const down=cast.snapshot.state.find(a=>a.id===target.id)!;
 assert.equal(down.currentHp,0);
 assert.equal(down.defeated,false);
 assert.ok(down.conditions.some(c=>c.name==='Dying'));
 assert.equal(down.regenerationState,undefined);
 assert.equal(f.restore(cast.snapshot).committed.size,0);
 // A previously suppressed grant does not protect the same non-damage
 // knockout. The suppression itself is unchanged.
 const wounded={...target,currentHp:2};
 const suppressed=applyCombatDamage([actor,armor,wounded],{targetId:target.id,rawDamage:1,damageType:'piercing'},actor.id,()=>1,f.authority).state;
 const outcome=settleSaveOutcome(suppressed,{packets:[],persistent:[],conditions:[condition]},{originId:actor.id,targetId:target.id,turnOwnerId:actor.id,fallbackDamageType:'void',criticalDamage:false,magical:true,regeneration:f.authority},()=>1);
 const dead=outcome.state.find(a=>a.id===target.id)!;
 assert.equal(dead.defeated,true);
 assert.deepEqual(dead.regenerationState,suppressed[2].regenerationState);
}
console.log('Native save-spell non-damage vitality replay and suppressed defeat passed.');
