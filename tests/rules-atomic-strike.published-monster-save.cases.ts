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
 // Area abilities carry no explicit target IDs in the request; the native
 // resolved area roster is the authority for hostile-action expiry.
 const wardedActor:typeof actor={...actor,conditions:[...actor.conditions,{name:'Sanctuary',sourceId:actor.id,applicationId:'monster-save-ward:'+slug,durationRounds:10,expiresOnId:actor.id,expiresAt:'start',attackWard:{save:'will',dc:17,rank:1,traits:[],casterId:actor.id,casterLevel:actor.level,barred:[]}}]};
 const warded=initialCombatantSnapshot([wardedActor,recipient]);
 const wardRequest=choosePublishedMonsterSave(warded,actor.id,'warded-breath:'+slug,g);
 assert.ok(wardRequest);
 const wardResult=routeNativeDamageRequest(warded,wardRequest,g,{next:()=>.2});
 assert.ok(wardResult?.route.kind==='native'&&wardResult.route.result.status==='completed',JSON.stringify(wardResult));
 assert.ok(!wardResult.route.result.snapshot.state[0].conditions.some(c=>c.attackWard));
 assert.ok(wardResult.route.result.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='strike.hostile-condition-expiry'));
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
 // Bound by placement root + authored name; mechanics come from the pinned
 // item, so edited prose still binds while edited action cost or traits do not.
 const reworded=(a:typeof actor)=>({...a,abilities:a.abilities!.map(x=>x.ruleSlug===slug?{...x,description:'reworded'}:x)});
 assert.ok(bindPublishedMonsterSave(reworded(actor),id,{...g,encounter:{...encounter,enemies:[reworded(placement as never) as never]}}));
 const forged={...actor,abilities:actor.abilities!.map(a=>a.ruleSlug===slug?{...a,actions:1 as const}:a)};
 assert.equal(bindPublishedMonsterSave(forged,id,g),undefined);
 assert.equal(bindPublishedMonsterSave({...actor,abilities:actor.abilities!.map(a=>a.ruleSlug===slug?{...a,traits:['fire']}:a)},id,g),undefined);
 assert.equal(bindPublishedMonsterSave({...actor,id:'wrong-placement'},id,g),undefined);
 assert.equal(bindPublishedMonsterSave({...actor,abilities:[...actor.abilities!,definition.nativeAbility]},id,g),undefined);
 assert.equal(bindPublishedMonsterSave({...actor,level:2},id,g),undefined);
 const customEncounter={...encounter,enemies:[{...placement,compendiumId:undefined}]};
 assert.equal(bindPublishedMonsterSave(actor,id,{...g,encounter:customEncounter}),undefined);
 const heroPoint=initialCombatantSnapshot([actor,{...recipient,heroPoints:1}]);
 assert.equal(choosePublishedMonsterSave(heroPoint,actor.id,'requires-save-choice',g),undefined);
 const fortuneGround={...ground,strike:{...g,outcomeWindows:true,defensiveWindows:true}};
 const fortuneRequest=choosePublishedMonsterSave(heroPoint,actor.id,'save-fortune:'+slug,fortuneGround.strike);
 assert.ok(fortuneRequest);
 const firstSave=routeNativeDamageRequest(heroPoint,fortuneRequest,fortuneGround.strike,{next:()=>.2});
 assert.ok(firstSave?.route.kind==='native'&&firstSave.route.result.status==='pending',JSON.stringify(firstSave));
 const fortunePending=firstSave.route.result.snapshot;
 assert.deepEqual(fortunePending.state,heroPoint.state);
 const fortunePrompt=pendingCombatPrompt(fortunePending)!;
 assert.equal(fortunePrompt.reactorId,recipient.id);
 assert.equal(fortunePrompt.choices[0].actionId,'fortune:hero-point');
 assert.equal(fortunePrompt.roll?.natural,5);
 const reroll=combatPromptDecision(fortunePrompt,fortunePrompt.choices[0].id);
 const keep=combatPromptDecision(fortunePrompt,null);
 const improved=routeNativeDamageRequest(fortunePending,fortuneRequest,fortuneGround.strike,{next:()=>.99},reroll);
 const kept=routeNativeDamageRequest(fortunePending,fortuneRequest,fortuneGround.strike,{next:()=>.2},keep);
 assert.ok(improved?.route.kind==='native'&&improved.route.result.status==='completed',JSON.stringify(improved));
 assert.ok(kept?.route.kind==='native'&&kept.route.result.status==='completed',JSON.stringify(kept));
 const improvedState=improved.route.result.snapshot,keptState=kept.route.result.snapshot;
 assert.equal(improvedState.state[0].actionsRemaining,1);
 assert.equal(improvedState.state[1].heroPoints,0);
 assert.equal(improvedState.state[1].currentHp,100);
 assert.equal(keptState.state[1].heroPoints,1);
 assert.ok(keptState.state[1].currentHp<100);
 assert.equal(improvedState.state[1].reactionAvailable,false);
 assert.equal(replayRegenerationCheckpoint(encounter.id,heroPoint.state,[grant],{},improvedState,actor.id,1,fortuneGround).committed.get(recipient.id)?.suppressions.length??0,0);
 const goodFirst=routeNativeDamageRequest(heroPoint,{...fortuneRequest,id:'worse-reroll:'+slug},fortuneGround.strike,{next:()=>.99});
 assert.ok(goodFirst?.route.kind==='native'&&goodFirst.route.result.status==='pending');
 const goodPending=goodFirst.route.result.snapshot,goodPrompt=pendingCombatPrompt(goodPending)!;
 const worse=routeNativeDamageRequest(goodPending,{...fortuneRequest,id:'worse-reroll:'+slug},fortuneGround.strike,{next:()=>.2},combatPromptDecision(goodPrompt,goodPrompt.choices[0].id));
 assert.ok(worse?.route.kind==='native'&&worse.route.result.status==='completed');
 assert.equal(worse.route.result.snapshot.state[1].heroPoints,0);
 assert.ok(worse.route.result.snapshot.state[1].currentHp<100);

 const badRequest={...request,choices:{...request.choices,dc:99}};
 assert.equal(routeNativeDamageRequest(initial,badRequest,g,{next:()=>{throw Error('Forged input must not roll');}})?.route.kind,'unsupported');
}
console.log('Published Earth and Water Scamp save abilities: exact placement/source, recharge, ordinary debit, independent replay and suppression passed.');
 // Attack-only aura markers neither invalidate a non-Manipulate breath
 // nor change its save, damage, recharge or action debit.
 {
  const placement=instantiateCreature({compendiumId:'pathfinder-monster-core:Fn5ZKPwiaXm242Np',id:'aura-save-scamp',spawnX:1,spawnY:1});
  const encounter={...geometry.encounter,id:'aura-enemy-save',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
  const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
  const recipient={...hero,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false,conditions:[]};
  const g={...geometry.strike,encounter,turnOwnerId:actor.id};
  const cast=(conditions:typeof hero.conditions)=>{
   const initial=initialCombatantSnapshot([actor,{...recipient,conditions}]);
   const request=choosePublishedMonsterSave(initial,actor.id,'aura-breath',g);
   assert.ok(request);
   const result=routeNativeDamageRequest(initial,request,g,{next:()=>.5});
   assert.ok(result?.route.kind==='native'&&result.route.result.status==='completed',JSON.stringify(result));
   return result.route.result;
  };
  const plain=cast([]);
  for(const name of ['Bless Aura','Bane Aura'] as const){
   const marker={name,sourceId:recipient.id,durationRounds:5,auraRadiusFt:15,affectedIds:[actor.id]};
   const affected=cast([marker]);
   assert.equal(affected.snapshot.state[1].currentHp,plain.snapshot.state[1].currentHp);
   assert.deepEqual(affected.receipt.events.filter(e=>e.type==='check.degree').map(e=>e.data),plain.receipt.events.filter(e=>e.type==='check.degree').map(e=>e.data));
   assert.deepEqual(affected.snapshot.state[0].abilityResources,plain.snapshot.state[0].abilityResources);
   assert.equal(affected.snapshot.state[0].actionsRemaining,1);
   assert.ok(affected.snapshot.state[1].conditions.some(c=>c.name===name));
  }
 }

 // The ordinary native save receipt also owns underwater breath loss.
 {
  const placement=instantiateCreature({compendiumId:'pathfinder-monster-core:Fn5ZKPwiaXm242Np',id:'submerged-save-scamp',spawnX:1,spawnY:1});
  const encounter={...geometry.encounter,id:'submerged-enemy-save',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
  const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
  const recipient={...hero,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false,conditions:[],aquaticBreathing:'air' as const,playerAttributes:{str:0,dex:0,con:2,int:0,wis:0,cha:0}};
  const g={...geometry.strike,encounter,turnOwnerId:actor.id,tileMap:new Map([['2,1',{x:2,y:1,terrain:'water' as const}]])};
  const start=initialCombatantSnapshot([actor,recipient]),request=choosePublishedMonsterSave(start,actor.id,'submerged-critical-save',g);
  assert.ok(request);
  const hit=routeNativeDamageRequest(start,request,g,{next:()=>0});
  assert.ok(hit?.route.kind==='native'&&hit.route.result.status==='completed',JSON.stringify(hit));
  assert.equal(hit.route.result.receipt.events.find(e=>e.type==='check.degree')?.data.degree,'criticalFailure');
  assert.equal(hit.route.result.snapshot.state.find(c=>c.id===recipient.id)?.aquaticBreath?.remaining,6);
  const dry={...g,tileMap:new Map()};
  const dryHit=routeNativeDamageRequest(start,request,dry,{next:()=>0});
  assert.ok(dryHit?.route.kind==='native'&&dryHit.route.result.status==='completed');
  assert.equal(dryHit.route.result.snapshot.state.find(c=>c.id===recipient.id)?.aquaticBreath,undefined);
 }


// The existing Area Armor spatial feat contributes to the native monster
// save, not just player spells. Use the actual Water Scamp cone.
{
 const placement=instantiateCreature({compendiumId:'pathfinder-monster-core:Fn5ZKPwiaXm242Np',id:'area-armor-scamp',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'area-armor-enemy-save',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
 const recipient={...hero,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false,conditions:[]};
 const guardian={...recipient,id:'guardian-area-armor',x:2,y:2,className:'Guardian',level:4,wornArmorCategory:'medium' as const,feats:[{id:'feats:hzJl9iJzKvPcvZcI',name:'Area Armor',level:4,category:'Class' as const,actions:'passive' as const,summary:'Area Armor',ruleStatus:'automated' as const}]};
 const g={...geometry.strike,encounter,turnOwnerId:actor.id};
 const cast=(hasFeat:boolean)=>{
  const start=initialCombatantSnapshot([actor,recipient,{...guardian,feats:hasFeat?guardian.feats:[]}]);
  const request=choosePublishedMonsterSave(start,actor.id,'area-armor-save',g);
  assert.ok(request);
  const routed=routeNativeDamageRequest(start,request,g,{next:()=>.75});
  assert.ok(routed?.route.kind==='native'&&routed.route.result.status==='completed',JSON.stringify(routed));
  return routed.route.result;
 };
 const plain=cast(false),protectedResult=cast(true);
 const degree=(result:typeof plain)=>result.receipt.events.find(e=>e.type==='check.degree'&&e.targetIds.includes(recipient.id))?.data.degree;
 assert.equal(degree(plain),'failure');
 assert.equal(degree(protectedResult),'success');
 assert.ok(protectedResult.snapshot.state.find(c=>c.id===recipient.id)!.currentHp>plain.snapshot.state.find(c=>c.id===recipient.id)!.currentHp);
 assert.equal(protectedResult.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,1);
}


import {rollFormula} from '../src/lib/pf2eRules';
{
 const parentId='pathfinder-monster-core:4n0nhynklrs2iHUJ',id='monster-save:'+parentId+'/scree-breath';
 for(const template of ['weak','elite'] as const){
  const placed=instantiateCreature({compendiumId:parentId,id:'template-scamp',spawnX:1,spawnY:1,template});
  const encounter={...geometry.encounter,id:'template-save-'+template,enemies:[placed],terrainTiles:[],pcSpawns:[],flagEffects:[]};
  const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
  const recipient={...hero,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false,conditions:[]};
  const g={...geometry.strike,encounter,turnOwnerId:actor.id,tileMap:new Map()};
  const d=bindPublishedMonsterSave(actor,id,g);assert.ok(d,template+' source binding');
  const sign=template==='elite'?1:-1;
  assert.equal(d.dc,17+2*sign);
  assert.equal(rollFormula(d.damage[0].formula,()=>4).total,8+4*sign);
  // Against one foe the weak breath does less than two Strikes, so the choice is not asked for here.
  const start=initialCombatantSnapshot([actor,recipient]),request=publishedMonsterSaveCandidates(start,actor.id,'template-cast-'+template,g).next().value;
  assert.ok(request);assert.equal(request.actionId,id);
  const result=routeNativeDamageRequest(start,request,g,{next:()=>0.5});
  assert.ok(result?.route.kind==='native'&&result.route.result.status==='completed',JSON.stringify(result));
  assert.equal(result.route.result.snapshot.state[0].actionsRemaining,1);
  const degree=result.route.result.receipt.events.find(e=>e.type==='check.degree')?.data.degree as keyof typeof d.outcomes;
  assert.ok(d.outcomes[degree]);assert.equal(100-result.route.result.snapshot.state[1].currentHp,Math.floor((8+4*sign)*d.outcomes[degree].damageMultiplier));
  assert.equal(bindPublishedMonsterSave({...actor,level:actor.level+1},id,g),undefined);
  // Explicit encounter template uses the same acquisition projection.
  const unscaled=instantiateCreature({compendiumId:parentId,id:placed.id,spawnX:1,spawnY:1});
  assert.equal(bindPublishedMonsterSave(actor,id,{...g,encounter:{...encounter,enemies:[unscaled],creatureTemplates:{[placed.id]:template}}})?.dc,d.dc);
 }
}
console.log('Weak/Elite published saves share source DC, limited-use damage adjustment, cost, targeting and outcome settlement.');

import {enemySaveCantripId} from '../src/lib/rules/integration/publishedEnemySaveSpells';
import {publishedMonsterSaveCandidates} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
{
 // Actual pinned Merfolk Wavecaller has one unambiguous primal casting
 // entry (DC 18), both cantrips and no ranked slot debit for either.
 const placement=instantiateCreature({compendiumId:'pathfinder-monster-core:IxezJU9rIKKyd3LY',id:'wavecaller-fixture',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'wavecaller-cantrips',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
 const one={...hero,x:3,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false};
 const two={...one,id:'second-recipient',x:3,y:2};
 const g={...geometry.strike,encounter,turnOwnerId:actor.id};
 const initial=initialCombatantSnapshot([actor,one,two]);
 for(const name of ['Electric Arc','Frostbite']){
  const id=enemySaveCantripId(placement.id,name);
  const bound=bindPublishedMonsterSave(actor,id,g);
  assert.ok(bound,name+' exact source binding');
  assert.equal(bound.dc,18);
  const request=[...publishedMonsterSaveCandidates(initial,actor.id,'wavecaller:'+name,g)].find(r=>r.actionId===id);
  assert.ok(request,name+' legal AI cast');
  assert.equal(request.targetIds.length,name==='Electric Arc'?2:1);
  const routed=routeNativeDamageRequest(initial,request,g,{next:()=>0.5});
  assert.ok(routed?.route.kind==='native'&&routed.route.result.status==='completed',JSON.stringify(routed));
  const result=routed.route.result;
  assert.equal(result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,1);
  assert.equal(result.snapshot.state.find(c=>c.id===actor.id)?.attacksThisTurn,0);
  assert.equal(result.snapshot.state.find(c=>c.id===actor.id)?.abilityResources,undefined);
  for(const recipient of request.targetIds)assert.ok(result.snapshot.state.find(c=>c.id===recipient)!.currentHp<100);
  assert.equal(bindPublishedMonsterSave({...actor,abilities:actor.abilities?.map(a=>a.name===name?{...a,dc:99}:a)},id,g),undefined);
 }
}
// Independent companion ownership must not suppress the existing enemy save route.
{
 const placement=instantiateCreature({compendiumId:'pathfinder-monster-core:IxezJU9rIKKyd3LY',id:'wavecaller-companion',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'wavecaller-companion-saves',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[],ambientLight:'bright' as const};
 const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
 const owner={...hero,x:3,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false,conditions:[]};
 const animal={...owner,id:'independent-animal',x:3,y:2,masterCombatantId:owner.id,companionKind:'animal_companion' as const};
 const g={...geometry.strike,encounter,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true};
 const initial=initialCombatantSnapshot([actor,owner,animal]);
 const cast=(name:string)=>[...publishedMonsterSaveCandidates(initial,actor.id,'companion-'+name,g)].find(r=>r.actionId===enemySaveCantripId(placement.id,name));
 const frostbite=cast('Frostbite');
 assert.ok(frostbite);assert.deepEqual(frostbite.targetIds,[owner.id]);
 const result=routeNativeDamageRequest(initial,frostbite,g,{next:()=>.5});
 assert.ok(result?.route.kind==='native'&&result.route.result.status==='completed',JSON.stringify(result));
 assert.ok(result.route.result.snapshot.state.find(a=>a.id===owner.id)!.currentHp<100);
 assert.equal(result.route.result.snapshot.state.find(a=>a.id===animal.id)!.currentHp,100);
 const arc=cast('Electric Arc');assert.ok(arc);assert.equal(arc.targetIds.length,2);
 const both=routeNativeDamageRequest(initial,arc,g,{next:()=>.5});
 assert.ok(both?.route.kind==='native'&&both.route.result.status==='completed',JSON.stringify(both));
 for(const id of [owner.id,animal.id])assert.ok(both.route.result.snapshot.state.find(a=>a.id===id)!.currentHp<100);
 assert.equal(both.route.result.snapshot.state.find(a=>a.id===actor.id)?.actionsRemaining,1);
 const linked=initialCombatantSnapshot([actor,owner,{...animal,companionKind:'eidolon' as const}]);
 assert.equal([...publishedMonsterSaveCandidates(linked,actor.id,'shared-pool',g)].some(r=>r.actionId===enemySaveCantripId(placement.id,'Frostbite')),false);
}
// A party's Runic Weapon changes its weapon projection, not an enemy's
// save DC, damage roll, targeting or the defender's save.
{
 const placement=instantiateCreature({compendiumId:'pathfinder-monster-core:IxezJU9rIKKyd3LY',id:'wavecaller-runic',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'wavecaller-runic-save',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[],ambientLight:'bright' as const};
 const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
 const recipient={...hero,x:3,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false,conditions:[]};
 const runic={...recipient,conditions:[{name:'Runic Weapon' as const,value:1,weaponId:recipient.weapons[0]?.id,durationRounds:5}]};
 const g={...geometry.strike,encounter,turnOwnerId:actor.id};
 const cast=(target:typeof hero)=>{
  const initial=initialCombatantSnapshot([actor,target]);
  const request=[...publishedMonsterSaveCandidates(initial,actor.id,'runic-save',g)].find(r=>r.actionId===enemySaveCantripId(placement.id,'Frostbite'));
  assert.ok(request);
  const result=routeNativeDamageRequest(initial,request,g,{next:()=>.5});
  assert.ok(result?.route.kind==='native'&&result.route.result.status==='completed',JSON.stringify(result));
  return result.route.result.snapshot.state;
 };
 const ordinary=cast({...runic,conditions:[]});
 const enchanted=cast(runic);
 assert.equal(enchanted.find(c=>c.id===recipient.id)?.currentHp,ordinary.find(c=>c.id===recipient.id)?.currentHp);
 assert.equal(enchanted.find(c=>c.id===actor.id)?.actionsRemaining,1);
 assert.ok(enchanted.find(c=>c.id===recipient.id)?.conditions.some(c=>c.name==='Runic Weapon'));
 // No actual reaction threat: attack-only auras cannot suppress the
 // Wavecaller's native Manipulate cantrip or alter its save outcome.
 for(const name of ['Bless Aura','Bane Aura'] as const){
  const marker={name,sourceId:recipient.id,durationRounds:5,auraRadiusFt:15,affectedIds:[actor.id]};
  const target={...recipient,conditions:[marker]};
  const affected=cast(target);
  assert.equal(affected.find(c=>c.id===recipient.id)?.currentHp,ordinary.find(c=>c.id===recipient.id)?.currentHp);
  assert.equal(affected.find(c=>c.id===actor.id)?.actionsRemaining,1);
  assert.ok(affected.find(c=>c.id===recipient.id)?.conditions.some(c=>c.name===name));
  // A real adjacent threat must not be silently suppressed to admit a cast.
  const threat={...target,x:2,y:1,hasReactiveStrike:true,reactionAvailable:true};
  const guarded=initialCombatantSnapshot([actor,threat]);
  const defensive={...g,defensiveWindows:true};
  const provoking=[...publishedMonsterSaveCandidates(guarded,actor.id,'aura-threat',defensive)].find(r=>r.actionId===enemySaveCantripId(placement.id,'Frostbite'));
  assert.ok(provoking);
  const offered=routeNativeDamageRequest(guarded,provoking,defensive,{next:()=>.5});
  assert.ok(offered?.route.kind==='native'&&offered.route.result.snapshot.pending?.choices.some(c=>c.reactorId===threat.id),JSON.stringify(offered?.route));
 }
}
// The enemy native chooser uses active hostile creatures, not only PCs.
// A merged familiar cannot be directly targeted even by a forged request.
{
 const placement=instantiateCreature({compendiumId:'pathfinder-monster-core:IxezJU9rIKKyd3LY',id:'wavecaller-hostiles',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'wavecaller-hostile-targets',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[],ambientLight:'bright' as const};
 const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
 const ally={...hero,id:'active-allied-npc',side:'ally' as const,x:3,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false,conditions:[]};
 const merged={...ally,id:'merged-familiar',side:'pc' as const,x:2,y:1,mergedFamiliar:true};
 const down={...ally,id:'dying-pc',side:'pc' as const,x:2,y:2,currentHp:0,conditions:[{name:'Dying' as const,value:1}]};
 const g={...geometry.strike,encounter,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true};
 const initial=initialCombatantSnapshot([actor,merged,down,ally]);
 for(const name of ['Frostbite','Electric Arc']){
  const actionId=enemySaveCantripId(placement.id,name);
  const request=[...publishedMonsterSaveCandidates(initial,actor.id,'hostile-'+name,g)].find(r=>r.actionId===actionId);
  assert.ok(request,name+' active allied NPC candidate');
  assert.deepEqual(request.targetIds,[ally.id]);
  const routed=routeNativeDamageRequest(initial,request,g,{next:()=>.5});
  assert.ok(routed?.route.kind==='native'&&routed.route.result.status==='completed',JSON.stringify(routed));
  assert.ok(routed.route.result.snapshot.state.find(a=>a.id===ally.id)!.currentHp<100);
  assert.equal(routed.route.result.snapshot.state.find(a=>a.id===merged.id)!.currentHp,100);
  assert.equal(routed.route.result.snapshot.state.find(a=>a.id===down.id)!.currentHp,0);
  const invalid=routeNativeDamageRequest(initial,{...request,id:'invalid-'+name,targetIds:[merged.id]},g,{next:()=>{throw Error('Merged familiar must not roll');}});
  assert.equal(invalid?.route.kind,'unsupported');
 }
}
console.log('Published enemy save cantrips reuse native single and multiple recipient settlement.');

import {chooseAllyReactionStrike} from '../src/lib/rules/integration/allyReactionStrike';
import {sedacthyScoutRoot,sedacthyMarauderRoot,reviewedSedacthyJaws,SEDACTHY_MARAUDER_JAWS} from '../src/lib/rules/integration/sedacthy';
for(const scout of [sedacthyScoutRoot,sedacthyMarauderRoot])for(const template of ['none','weak','elite'] as const){
 const speaker='pathfinder-monster-core:NAKHn3jzuaZTerir';
 const encounter={...geometry.encounter,id:'allied-strike',enemies:[instantiateCreature({compendiumId:scout,id:'scout',spawnX:1,spawnY:1,template}),instantiateCreature({compendiumId:speaker,id:'speaker',spawnX:2,spawnY:2})],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const [actor,ally]=initializeCombatants([],encounter,[]).filter(c=>c.side==='enemy').sort((a,b)=>a.sourceEnemyId==='scout'?-1:b.sourceEnemyId==='scout'?1:0).map(c=>({...c,actionsRemaining:3,reactionAvailable:true,attacksThisTurn:0,conditions:[]}));
 const prey={...hero,x:2,y:1,currentHp:999,maxHp:999,ac:10,conditions:[],heroPoints:0,reactionAvailable:false};
 const g={...geometry.strike,encounter,turnOwnerId:actor.id,tileMap:new Map()};
 if(scout===sedacthyMarauderRoot){
  const jaws=actor.weapons.find(w=>w.id===SEDACTHY_MARAUDER_JAWS);
  assert.ok(jaws&&reviewedSedacthyJaws(actor,jaws));
  assert.equal(jaws.attackBonus,14+(template==='elite'?2:template==='weak'?-2:0));
  assert.deepEqual(jaws.damageComponents,[{formula:'1d4+8',type:'piercing'},{formula:'1d4',type:'bleed',category:'persistent'}]);
  assert.equal(reviewedSedacthyJaws({...actor,monsterSaveRoot:undefined},jaws),false);
 }
 const snapshot=initialCombatantSnapshot([actor,ally,prey]),request=chooseAllyReactionStrike(snapshot,actor.id,'ally-reaction',g);
 assert.ok(request,'Shared Feast native candidate');
 const npcPrey={...prey,side:'ally' as const};
 assert.ok(chooseAllyReactionStrike(initialCombatantSnapshot([actor,ally,npcPrey]),actor.id,'allied-npc-reaction',g));
 const hit=routeNativeDamageRequest(snapshot,request,g,{next:()=>0.99999});
 assert.ok(hit?.route.kind==='native'&&hit.route.result.status==='completed',JSON.stringify(hit));
 const after=hit.route.result.snapshot.state;
 assert.equal(after[0].actionsRemaining,1);assert.equal(after[0].attacksThisTurn,1);
 assert.equal(after[1].actionsRemaining,3);assert.equal(after[1].attacksThisTurn,0);assert.equal(after[1].reactionAvailable,false);
 assert.equal(hit.route.result.receipt.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack').length,2);
 const miss=routeNativeDamageRequest(snapshot,request,g,{next:()=>0});
 assert.ok(miss?.route.kind==='native'&&miss.route.result.status==='completed');
 assert.equal(miss.route.result.snapshot.state[1].reactionAvailable,true);
 assert.equal(miss.route.result.receipt.events.filter(e=>e.type==='check.after'&&e.data.kind==='attack').length,1);
}
console.log('Shared Feast: ordinary two-action activity, first hit gates allied reaction Strike, no allied actions or MAP spent.');

import {bindStrikeSave,chooseStrikeSave} from '../src/lib/rules/integration/strikeSaveActivity';
{
 const placement=instantiateCreature({compendiumId:'pathfinder-npc-core:liMzj39g48s8ZtIf',id:'strike-save-sniper',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'strike-save-composition',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[],ambientLight:'bright' as const};
 const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const recipient={...hero,x:3,y:1,zFt:0,ac:20,currentHp:999,maxHp:999,heroPoints:0,reactionAvailable:false,conditions:[],immunities:[],saves:{fortitude:0,reflex:0,will:0}};
 const g={...geometry.strike,encounter,tileMap:new Map(),turnOwnerId:actor.id,lightSources:[],darknessZones:[],defensiveWindows:true,outcomeWindows:true};
 const initial=initialCombatantSnapshot([actor,recipient]);
 const request=chooseStrikeSave(initial,actor.id,'strike-save-hit',g);
 assert.ok(request,'Published Concussive Shot candidate');
 assert.ok(chooseStrikeSave(initialCombatantSnapshot([actor,{...recipient,side:'ally' as const}]),actor.id,'strike-save-npc',g));
 assert.equal(bindStrikeSave(actor,request.actionId,g)?.dc,21);
 const roll=(()=>{let i=0;return {next:()=>i++===0?.9999:0};})();
 const routed=routeNativeDamageRequest(initial,request,g,roll);
 assert.ok(routed?.route.kind==='native'&&routed.route.result.status==='completed',JSON.stringify(routed));
 const result=routed.route.result;
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 assert.ok(result.snapshot.state[0].weapons.find(w=>w.name==='Arquebus')?.loaded===false);
 assert.ok(result.snapshot.state[1].currentHp<999);
 assert.equal(result.snapshot.state[1].conditions.find(c=>c.name==='Stunned')?.value,2);
 assert.ok(result.receipt.events.some(e=>e.type==='effect.outcome'&&e.data.outcome==='hit'));
 const miss=routeNativeDamageRequest(initial,{...request,id:'strike-save-miss'},g,{next:()=>0});
 assert.ok(miss?.route.kind==='native'&&miss.route.result.status==='completed');
 assert.ok(!miss.route.result.snapshot.state[1].conditions.some(c=>c.name==='Stunned'));
 assert.ok(!miss.route.result.receipt.events.some(e=>e.type==='check.degree'&&e.actionId===request.actionId));
 const heroStart=initialCombatantSnapshot([actor,{...recipient,heroPoints:1}]);
 const heroRequest={...request,id:'strike-save-hero'};
 const offered=routeNativeDamageRequest(heroStart,heroRequest,g,(()=>{let i=0;return {next:()=>i++===0?.9999:0};})());
 assert.ok(offered?.route.kind==='native'&&offered.route.result.status==='pending',JSON.stringify(offered));
 const prompt=pendingCombatPrompt(offered.route.result.snapshot)!;
 const accepted=routeNativeDamageRequest(offered.route.result.snapshot,heroRequest,g,{next:()=>.9999},combatPromptDecision(prompt,prompt.choices[0].id));
 assert.ok(accepted?.route.kind==='native'&&accepted.route.result.status==='completed',JSON.stringify(accepted));
 assert.equal(accepted.route.result.snapshot.state[1].heroPoints,0);
 assert.ok(!accepted.route.result.snapshot.state[1].conditions.some(c=>c.name==='Stunned'));
 assert.equal(bindStrikeSave({...actor,abilities:actor.abilities!.filter(a=>a.name!=='Concussive Shot')},request.actionId,g),undefined);
}
console.log('Published Strike followed by save: exact source, one action debit, one MAP advance, hit gate, reload, and Hero Point response.');

import {chooseEnemyModifier} from '../src/lib/rules/integration/enemyModifierActivity';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {statusBonus} from '../src/lib/combatEngine';
{
 const captain='pathfinder-npc-core:bMKM6SKTBN8M4I8K',pirate='pathfinder-npc-core:55Hb1FTqRGtoGuJt';
 const encounter={...geometry.encounter,id:'allied-modifiers',enemies:[instantiateCreature({compendiumId:captain,id:'captain',spawnX:1,spawnY:1}),instantiateCreature({compendiumId:pirate,id:'pirate',spawnX:2,spawnY:2})],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const [actor,ally]=initializeCombatants([],encounter,[]).filter(c=>c.side==='enemy').sort((a,b)=>a.sourceEnemyId==='captain'?-1:b.sourceEnemyId==='captain'?1:0).map(c=>({...c,actionsRemaining:3,attacksThisTurn:0,conditions:[]}));
 const g={...geometry.strike,encounter,turnOwnerId:actor.id,tileMap:new Map()};
 const initial=initialCombatantSnapshot([actor,ally]),request=chooseEnemyModifier(initial,actor.id,'timed-modifier',g);
 assert.ok(request,'Published No Quarter native candidate');assert.deepEqual(request.targetIds,[ally.id]);
 const result=routeNativeDamageRequest(initial,request,g,{next:()=>0.5});
 assert.ok(result?.route.kind==='native'&&result.route.result.status==='completed',JSON.stringify(result));
 const after=result.route.result.snapshot.state;
 assert.equal(after[0].actionsRemaining,2);assert.equal(after[1].actionsRemaining,3);
 assert.equal(liveCompiledModifiers(after[1],'attack')[0]?.value,1);
 assert.equal(statusBonus(after[1],'damage'),1);
 const next=tickLiveCompiledEffects(after[1],[actor.id],'end');
 assert.equal(statusBonus(next,'damage'),1);
 assert.equal(statusBonus(tickLiveCompiledEffects(next,[actor.id],'end'),'damage'),0);
}
console.log('No Quarter: one action, allied status modifiers and shared origin-next-turn expiry.');

// A nearby source-owned Resonance aura also contributes to the existing
// shared save-damage roll before degree scaling, not the save DC.
{
 const scamp=instantiateCreature({compendiumId:'pathfinder-monster-core:4n0nhynklrs2iHUJ',id:'scamp-resonance',spawnX:2,spawnY:2});
 const wisp=instantiateCreature({compendiumId:'pathfinder-monster-core-2:5YmEdbkqk1IYWL7B',id:'wisp-resonance',spawnX:1,spawnY:2});
 const encounter={...geometry.encounter,id:'resonance-save',enemies:[scamp,wisp],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const enemies=initializeCombatants([],encounter,[]),actor={...enemies.find(c=>c.sourceEnemyId===scamp.id)!,actionsRemaining:3,attacksThisTurn:0};
 const aura=enemies.find(c=>c.sourceEnemyId===wisp.id)!;
 const recipient={...hero,x:3,y:2,zFt:0,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false};
 const g={...geometry.strike,encounter,tileMap:new Map(),turnOwnerId:actor.id,regeneration:undefined};
 const initial=initialCombatantSnapshot([actor,aura,recipient]);
 const request=choosePublishedMonsterSave(initial,actor.id,'resonance-breath',g);
 assert.ok(request);assert.equal(request.actionId,'monster-save:pathfinder-monster-core:4n0nhynklrs2iHUJ/scree-breath');
 const baseAmount=(active:boolean)=>{
  const start=initialCombatantSnapshot([actor,active?aura:{...aura,monsterSaveRoot:undefined},recipient]);
  const routed=routeNativeDamageRequest(start,request,g,{next:()=>.2});
  assert.ok(routed?.route.kind==='native'&&routed.route.result.status==='completed',JSON.stringify(routed));
  const outcome=routed.route.result.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='ability.save-outcome'&&c.entityId===recipient.id);
  assert.ok(outcome);const packets=outcome.data.basePackets as unknown as {amount:number}[];
  return packets[0].amount;
 };
 assert.equal(baseAmount(true)-baseAmount(false),1);
}

// The actual Chronicler's save cantrip uses the same breath-turn
// expenditure as a player cast, without changing MAP or rolling twice.
import {creatureAquaticPhysiology} from '../src/lib/rules/combat/aquaticPhysiology';
import {reconcileAquaticBreath,settleAquaticBreathTurn} from '../src/lib/rules/integration/aquaticBreath';
{
 const placement=instantiateCreature({compendiumId:'pathfinder-npc-core:qtD7Xa8Mgl0Y63os',id:'breath-chronicler',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'enemy-cast-breath',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[],ambientLight:'bright' as const};
 const raw={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
 assert.equal(creatureAquaticPhysiology(raw),'air');
 const water=new Map([['1,1',{x:1,y:1,terrain:'water' as const}]]);
 const actor=reconcileAquaticBreath({...raw,aquaticBreathing:'air'},water);
 assert.ok(actor.aquaticBreath&&actor.aquaticBreath.remaining>=2);
 const recipient={...hero,x:3,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false};
 const g={...geometry.strike,encounter,turnOwnerId:actor.id,tileMap:water};
 const start=initialCombatantSnapshot([actor,recipient]);
 const id=enemySaveCantripId(placement.id,'Frostbite');
 const request=[...publishedMonsterSaveCandidates(start,actor.id,'enemy-cast-breath',g)].find(r=>r.actionId===id);
 assert.ok(request,'published Chronicler save cantrip');
 const routed=routeNativeDamageRequest(start,request,g,{next:()=>.5});
 assert.ok(routed?.route.kind==='native'&&routed.route.result.status==='completed',JSON.stringify(routed));
 const paid=routed.route.result.snapshot.state.find(c=>c.id===actor.id)!;
 assert.equal(paid.aquaticCastThisTurn,true);
 assert.equal(paid.actionsRemaining,1);
 assert.equal(paid.attacksThisTurn,0);
 assert.equal(paid.aquaticBreath?.remaining,actor.aquaticBreath.remaining);
 const never=()=>{throw Error('Holding breath must not roll');};
 const castEnd=settleAquaticBreathTurn(paid,water,never).actor;
 const idleEnd=settleAquaticBreathTurn(actor,water,never).actor;
 assert.equal(castEnd.aquaticBreath?.remaining,actor.aquaticBreath.remaining-2);
 assert.equal(idleEnd.aquaticBreath?.remaining,actor.aquaticBreath.remaining-1);
 assert.equal(settleAquaticBreathTurn(paid,new Map(),never).actor.aquaticBreath,undefined);
}
