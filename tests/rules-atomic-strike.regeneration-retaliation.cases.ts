import {avengingBiteWeapon} from '../src/lib/rules/integration/retaliatoryStrike';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import assert from 'node:assert/strict';
import type {Combatant,SpellEntry} from '../src/types/pf2e';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest,pairedActivityRequest,suddenChargeRequest} from '../src/lib/rules/integration/basicCombatActions';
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


// A source-owned Warg can react between the two actual checks of a
// paired activity, not to the parent damage aggregate. Accepting the
// retaliation must not discard the first child's collected damage.
{
 const root='pathfinder-monster-core:x7Aa4Tvr9eBaHryF';
 const placed=instantiateCreature({compendiumId:root,id:'avenger',spawnX:0,spawnY:1});
 const scene={...encounter,id:'avenging-paired',enemies:[placed]};
 const warg:Combatant={...initializeCombatants([],scene,[]).find(c=>c.side==='enemy')!,reactionAvailable:true,actionsRemaining:0,attacksThisTurn:2};
 const actor:Combatant={...dual,ac:10,currentHp:100,maxHp:100,attacksThisTurn:0,saves:{fortitude:0,reflex:0,will:0},conditions:[],reactionAvailable:false};
 const ally:Combatant={...enemy,x:1,y:0,ac:15,currentHp:100,maxHp:100,reactionAvailable:false,saves:{fortitude:0,reflex:0,will:0},resistances:[{type:'slashing',value:5}]};
 const g={...geometry,encounter:scene,strike:{...geometry.strike,encounter:scene,defensiveWindows:true,outcomeWindows:true}};
 const request=pairedActivityRequest('avenging-double','double-slice',actor.id,ally.id,[firstWeapon.id,secondWeapon.id]);
 const rng={next:()=>.5};
 const initial=initialCombatantSnapshot([actor,ally,warg]);
 const control=dispatchCombatAction(initialCombatantSnapshot([actor,ally,{...warg,reactionAvailable:false}]),request,0,g,rng);
 assert.ok(control.route.route==='resolver'&&control.route.result.status==='completed',JSON.stringify(control.route));
 const first=dispatchCombatAction(initial,request,0,g,rng);
 const pending=first.snapshot.pending;
 const choice=pending?.choices.find(c=>c.actionId==='reaction:avenging-bite');
 const jaws=avengingBiteWeapon(warg);
 assert.ok(jaws,JSON.stringify({root,warg:warg.monsterSaveRoot,ability:warg.abilities?.find(a=>a.name==='Avenging Bite')}));
 assert.deepEqual(strikePilotIssues(initial.state,warg.id,actor.id,jaws.id,g.strike,'reaction',0),[],root);
 assert.ok(pending&&choice,JSON.stringify({root,status:first.route.route==='resolver'&&first.route.result.status,events:first.snapshot.receipts.at(-1)?.events.filter(e=>e.type==='check.after').map(e=>({id:e.id,data:e.data}))}));
 const restored=JSON.parse(JSON.stringify(first.snapshot)) as typeof first.snapshot;
 const result=resumeCombatAction(restored,{id:'avenging-accept',transactionId:pending.request.id,windowId:pending.windowId,choiceId:choice.id},restored.revision,g,rng);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,2);
 assert.ok(result.snapshot.state[0].currentHp<actor.currentHp,'reaction damage');
 assert.equal(result.snapshot.state[1].currentHp,control.snapshot.state[1].currentHp,'both child damage packets survive the reaction');
 assert.equal(result.snapshot.state[2].reactionAvailable,false);
 assert.equal(result.snapshot.state[2].actionsRemaining,0);
 assert.equal(result.snapshot.state[2].attacksThisTurn,2);
 const events=result.snapshot.receipts.at(-1)!.events;
 assert.equal(events.filter(e=>e.actorId===actor.id&&e.type==='check.before'&&e.data.kind==='attack').length,2);
 assert.equal(events.filter(e=>e.actorId===actor.id&&e.type==='damage.after').length,1);
 assert.equal(events.filter(e=>e.actorId===warg.id&&e.type==='damage.after').length,1);
 assert.deepEqual(dispatchCombatAction(result.snapshot,request,0,g,rng).snapshot,result.snapshot);
}
// The independent child of a two-Stride charge also triggers on a miss,
// even though there is no damage plan to carry.
{
 const placed=instantiateCreature({compendiumId:'pathfinder-monster-core:x7Aa4Tvr9eBaHryF',id:'avenger-charge',spawnX:6,spawnY:1});
 const scene={...encounter,id:'avenging-charge',enemies:[placed]};
 const warg:Combatant={...initializeCombatants([],scene,[]).find(c=>c.side==='enemy')!,reactionAvailable:true,actionsRemaining:0,attacksThisTurn:2};
 const actor:Combatant={...hero,ac:10,currentHp:100,maxHp:100,feats:[{id:'sudden-charge',name:'Sudden Charge'}] as Combatant['feats'],saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false};
 const ally:Combatant={...enemy,x:7,y:0,ac:100,currentHp:100,maxHp:100,reactionAvailable:false};
 const g={...geometry,encounter:scene,strike:{...geometry.strike,encounter:scene,defensiveWindows:true,outcomeWindows:true}};
 const request=suddenChargeRequest('avenging-charge',{actorId:actor.id,first:{x:3,y:0},second:{x:6,y:0},strike:{targetId:ally.id,weaponId:sword.id}});
 const rng={next:()=>.5};
 const run=dispatchCombatAction(initialCombatantSnapshot([actor,ally,warg]),request,0,g,rng);
 const p=run.snapshot.pending,choice=p?.choices.find(c=>c.actionId==='reaction:avenging-bite');
 assert.ok(p&&choice,JSON.stringify({status:run.route.route==='resolver'&&run.route.result.status}));
 const end=resumeCombatAction(run.snapshot,{id:'charge-bite',transactionId:p.request.id,windowId:p.windowId,choiceId:choice.id},run.snapshot.revision,g,rng);
 assert.ok(end.route.route==='resolver'&&end.route.result.status==='completed');
 assert.equal(end.snapshot.state[0].x,6);
 assert.equal(end.snapshot.state[0].actionsRemaining,1);
 assert.equal(end.snapshot.state[0].attacksThisTurn,1);
 assert.ok(end.snapshot.state[0].currentHp<actor.currentHp);
 assert.equal(end.snapshot.state[1].currentHp,ally.currentHp);
 assert.equal(end.snapshot.state[2].reactionAvailable,false);
}
console.log('Source-owned Warg Avenging Bite interrupts paired and sequential native Strike activities without losing damage, payment or replay.');

// The same response is offered only after a native spell attack's actual
// completed check and damage. Check both a hit and a miss, including JSON
// checkpoint resume, with no second spell/MAP debit.
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {compiledEffectSpellRequest,executeCompiledEffectSpell,resumeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
for(const ac of [10,100]){
 const placed=instantiateCreature({compendiumId:'pathfinder-monster-core:x7Aa4Tvr9eBaHryF',id:'avenger-spell',spawnX:0,spawnY:1});
 const scene={...encounter,id:'avenging-spell',enemies:[placed]};
 const warg:Combatant={...initializeCombatants([],scene,[]).find(c=>c.side==='enemy')!,reactionAvailable:true,actionsRemaining:0,attacksThisTurn:2};
 const spell=resolveSpellEntry('Ignition',0,'arcane',1);
 const caster:Combatant={...spellHero,ac:10,currentHp:100,maxHp:100,conditions:[],saves:{fortitude:0,reflex:0,will:0},spellcasters:[{...directCaster,spells:[spell]}],reactionAvailable:false};
 const ally:Combatant={...enemy,x:1,y:0,ac,currentHp:100,maxHp:100,reactionAvailable:false,saves:{fortitude:0,reflex:0,will:0}};
 const option=buildCastOptions(caster).find(o=>o.usable&&o.spell.name==='Ignition')!;
 assert.ok(option);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const,programChoice:'melee'};
 const g={...geometry.strike,encounter:scene,defensiveWindows:true,outcomeWindows:true};
 const request=compiledEffectSpellRequest('avenging-ignition-'+ac,selection,ally.id);
 const rng={next:()=>.5};
 const control=executeCompiledEffectSpell(initialCombatantSnapshot([caster,ally,{...warg,reactionAvailable:false}]),request,0,g,rng);
 assert.equal(control.status,'completed',JSON.stringify(control).slice(0,600));
 const first=executeCompiledEffectSpell(initialCombatantSnapshot([caster,ally,warg]),request,0,g,rng);
 assert.equal(first.status,'pending',JSON.stringify(first).slice(0,600));
 if(first.status!=='pending')throw Error('Missing spell attack reaction');
 const choice=first.pending.choices.find(c=>c.actionId==='reaction:avenging-bite');
 assert.ok(choice);
 const restored=JSON.parse(JSON.stringify(first.snapshot)) as typeof first.snapshot;
 const result=resumeCompiledEffectSpell(restored,{id:'spell-bite',transactionId:first.pending.request.id,windowId:first.pending.windowId,choiceId:choice.id},restored.revision,g,rng);
 assert.equal(result.status,'completed',JSON.stringify(result).slice(0,600));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 assert.ok(result.snapshot.state[0].currentHp<caster.currentHp);
 assert.equal(result.snapshot.state[1].currentHp,control.snapshot.state[1].currentHp);
 assert.equal(result.snapshot.state[2].reactionAvailable,false);
 assert.equal(result.snapshot.state[2].attacksThisTurn,2);
 const events=result.snapshot.receipts.at(-1)!.events;
 assert.equal(events.filter(e=>e.actorId===caster.id&&e.type==='check.after'&&e.data.kind==='attack').length,1);
 assert.equal(events.filter(e=>e.actorId===warg.id&&e.type==='damage.after').length,1);
}
console.log('Native completed Ignition hit and miss both provoke Avenging Bite; spell outcomes, one MAP, and restored reaction settlement preserved.');
