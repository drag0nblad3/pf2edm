import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {bindPublishedMonsterSave,choosePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {replayRegenerationCheckpoint} from '../src/lib/rules/integration/regenerationCheckpointReplay';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

for(const [parentId,slug,type] of [
 ['pathfinder-monster-core:4n0nhynklrs2iHUJ','scree-breath','bludgeoning'],
 ['pathfinder-monster-core:Fn5ZKPwiaXm242Np','acid-breath','acid'],
] as const){
 const placement=instantiateCreature({compendiumId:parentId,id:'scamp',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'published-save:'+slug,enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
 const recipient={...hero,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false};
 const grant={recipientId:recipient.id,sourceId:'fixture:monster-save',amount:5,deactivationTypes:[type],activation:'active' as const};
 const authority={encounterId:encounter.id,grants:[grant],recipientTurnIndices:new Map([[recipient.id,0]])};
 const ground={...geometry,encounter,strike:{...geometry.strike,encounter,turnOwnerId:actor.id,regeneration:authority}};
 const g=ground.strike,initial=initialCombatantSnapshot([actor,recipient]);
 const id='monster-save:'+parentId+'/'+slug;
 const definition=bindPublishedMonsterSave(actor,id,g);
 assert.ok(definition,slug+' source binding');
 assert.equal(definition.damage[0].type,type);
 assert.equal(definition.dc,17);
 const request=choosePublishedMonsterSave(initial,actor.id,'breath:'+slug,g);
 assert.ok(request,slug+' legal AI aim');
 assert.equal(request.actionId,id);
 assert.deepEqual(request.targetIds,[]);
 const routed=routeNativeDamageRequest(initial,request,g,{next:()=>.2});
 assert.ok(routed?.route.kind==='native'&&routed.route.result.status==='completed',JSON.stringify(routed));
 const result=routed.route.result;
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,0);
 assert.ok(result.snapshot.state[1].currentHp<100);
 assert.equal(result.snapshot.state[0].abilityResources?.entries[0].key,id);
 assert.equal(result.snapshot.state[0].abilityResources?.entries[0].readyRound,2);
 assert.equal(replayRegenerationCheckpoint(encounter.id,initial.state,[grant],{},result.snapshot,actor.id,1,ground).committed.get(recipient.id)?.suppressions[0].throughTurnEnd,1);
 const replenished=initialCombatantSnapshot(result.snapshot.state.map(a=>a.id===actor.id?{...a,actionsRemaining:3}:a));
 assert.equal(choosePublishedMonsterSave(replenished,actor.id,'recharge-too-early',g),undefined);
 assert.ok(choosePublishedMonsterSave(replenished,actor.id,'recharge-ready',{...g,round:2}));
 // Actual published ability uses the same native defensive prompt and replay.
 const protectedGround={...ground,strike:{...g,defensiveWindows:true}};
 const shielded=initialCombatantSnapshot([actor,{...recipient,reactionAvailable:true,conditions:[{name:'Magic Shield',value:5}]}]);
 const shieldRequest=choosePublishedMonsterSave(shielded,actor.id,'protected:'+slug,protectedGround.strike);
 assert.ok(shieldRequest);
 const offered=routeNativeDamageRequest(shielded,shieldRequest,protectedGround.strike,{next:()=>.2});
 assert.ok(offered?.route.kind==='native'&&offered.route.result.status==='pending',JSON.stringify(offered));
 const pending=offered.route.result.snapshot;
 assert.deepEqual(pending.state,shielded.state);
 const prompt=pendingCombatPrompt(pending)!;
 assert.equal(prompt.choices[0].actionId,'reaction:magic-shield-block');
 const accept=combatPromptDecision(prompt,prompt.choices[0].id),decline=combatPromptDecision(prompt,null);
 const blocked=routeNativeDamageRequest(pending,shieldRequest,protectedGround.strike,{next:()=>.2},accept);
 const ordinary=routeNativeDamageRequest(pending,shieldRequest,protectedGround.strike,{next:()=>.2},decline);
 assert.ok(blocked?.route.kind==='native'&&blocked.route.result.status==='completed',JSON.stringify(blocked));
 assert.ok(ordinary?.route.kind==='native'&&ordinary.route.result.status==='completed',JSON.stringify(ordinary));
 const settled=blocked.route.result.snapshot,unprotected=ordinary.route.result.snapshot;
 assert.equal(settled.state[0].actionsRemaining,1);
 assert.equal(settled.state[1].currentHp,unprotected.state[1].currentHp+5);
 assert.equal(settled.state[1].reactionAvailable,false);
 assert.equal(unprotected.state[1].reactionAvailable,true);
 assert.equal(replayRegenerationCheckpoint(encounter.id,shielded.state,[grant],{},settled,actor.id,1,protectedGround).committed.get(recipient.id)?.suppressions[0].throughTurnEnd,1);
 const forged={...actor,abilities:actor.abilities!.map(a=>a.ruleSlug===slug?{...a,description:'forged'}:a)};
 assert.equal(bindPublishedMonsterSave(forged,id,g),undefined);
 assert.equal(bindPublishedMonsterSave({...actor,id:'wrong-placement'},id,g),undefined);
 assert.equal(bindPublishedMonsterSave({...actor,abilities:[...actor.abilities!,definition.nativeAbility]},id,g),undefined);
 assert.equal(bindPublishedMonsterSave({...actor,level:2},id,g),undefined);
 const customEncounter={...encounter,enemies:[{...placement,compendiumId:undefined}]};
 assert.equal(bindPublishedMonsterSave(actor,id,{...g,encounter:customEncounter}),undefined);
 const heroPoint=initialCombatantSnapshot([actor,{...recipient,heroPoints:1}]);
 assert.equal(choosePublishedMonsterSave(heroPoint,actor.id,'requires-save-choice',g),undefined);
 const badRequest={...request,choices:{...request.choices,dc:99}};
 assert.equal(routeNativeDamageRequest(initial,badRequest,g,{next:()=>{throw Error('Forged input must not roll');}})?.route.kind,'unsupported');
}
console.log('Published Earth and Water Scamp save abilities: exact placement/source, recharge, ordinary debit, independent replay and suppression passed.');
