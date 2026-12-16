import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {bindPublishedMonsterSave,publishedMonsterSaveCandidates} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {enemySaveCantripId} from '../src/lib/rules/integration/publishedEnemySaveSpells';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

{
 // Monster cantrips heighten to half level rounded up (level 9 -> rank 5).
 // Admitted ranks follow the pinned Foundry heightening: Daze +1d6 per two
 // ranks, Frostbite +1d4 and +1 weakness per rank.
 const placement=instantiateCreature({compendiumId:'pathfinder-monster-core-2:wHtddmyDuL1l2E6I',id:'clockwork-mage-fixture',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'heightened-cantrips',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
 const g={...geometry.strike,encounter,turnOwnerId:actor.id};
 assert.equal(actor.level,9);
 const daze=bindPublishedMonsterSave(actor,enemySaveCantripId(placement.id,'Daze'),g);
 assert.deepEqual(daze?.damage,[{formula:'3d6',type:'mental'}]);
 const frost=bindPublishedMonsterSave(actor,enemySaveCantripId(placement.id,'Frostbite'),g);
 assert.deepEqual(frost?.damage,[{formula:'6d4',type:'cold'}]);
 assert.equal(frost?.outcomes.criticalFailure.conditions[0]?.value,5);
 // Daze is nonlethal: dropping a PC to 0 HP knocks it out without dying.
 const pc={...hero,x:3,y:1,currentHp:1,maxHp:30,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false};
 const snap=initialCombatantSnapshot([actor,pc]);
 const request=[...publishedMonsterSaveCandidates(snap,actor.id,'daze-ko',g)].find(r=>r.actionId===daze!.id);
 assert.ok(request,'Daze legal AI cast');
 const routed=routeNativeDamageRequest(snap,request,g,{next:()=>0});
 assert.ok(routed?.route.kind==='native'&&routed.route.result.status==='completed',JSON.stringify(routed));
 const after=routed.route.result.snapshot.state.find(c=>c.id===pc.id)!;
 assert.equal(after.currentHp,0);
 assert.ok(after.conditions.some(c=>c.name==='Unconscious'),JSON.stringify(after.conditions));
 assert.ok(!after.conditions.some(c=>c.name==='Dying'),JSON.stringify(after.conditions));
}
{
 // An enemy casting a Manipulate cantrip next to a Reactive Strike hero opens
 // the shared casting window: declined, Daze resolves; a critical hit disrupts it.
 const placement=instantiateCreature({compendiumId:'pathfinder-monster-core-2:wHtddmyDuL1l2E6I',id:'clockwork-mage-window',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'cantrip-window',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const actor={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
 const g={...geometry.strike,encounter,turnOwnerId:actor.id,defensiveWindows:true};
 const daze=bindPublishedMonsterSave(actor,enemySaveCantripId(placement.id,'Daze'),g)!;
 const pc={...hero,x:2,y:1,level:9,currentHp:60,maxHp:60,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,hasReactiveStrike:true,reactionAvailable:true,weapons:hero.weapons.map(w=>({...w,attackBonus:40}))};
 const run=(accept:boolean)=>{
  let snap=initialCombatantSnapshot([actor,pc]);
  const request=[...publishedMonsterSaveCandidates(snap,actor.id,'daze-window',g)].find(r=>r.actionId===daze.id);
  assert.ok(request,'Daze stays a legal AI cast beside a Reactive Strike threat');
  let routed=routeNativeDamageRequest(snap,request,g,{next:()=>0.99})?.route;
  let offered=false;
  for(let n=0;routed?.kind==='native'&&routed.result.snapshot.pending&&n<12;n++){
   const p=routed.result.snapshot.pending!,choice=p.choices.find(c=>c.reactorId===pc.id&&c.actionId==='reaction:reactive-strike');
   if(choice)offered=true;
   snap=routed.result.snapshot;
   routed=routeNativeDamageRequest(snap,request,g,{next:()=>0.99},{id:request.id+':d:'+n,transactionId:request.id,windowId:p.windowId,choiceId:accept&&choice?choice.id:null})?.route;
  }
  assert.ok(routed?.kind==='native'&&!routed.result.snapshot.pending,JSON.stringify(routed).slice(0,400));
  return {offered,status:routed.result.status,mage:routed.result.snapshot.state.find(c=>c.id===actor.id)!,hero:routed.result.snapshot.state.find(c=>c.id===pc.id)!};
 };
 const declined=run(false);
 assert.ok(declined.offered&&declined.status==='completed'&&declined.hero.currentHp<pc.currentHp&&declined.mage.currentHp===actor.currentHp,JSON.stringify(declined).slice(0,300));
 const taken=run(true);
 assert.ok(taken.offered&&taken.status==='disrupted'&&taken.hero.currentHp===pc.currentHp&&taken.mage.currentHp<actor.currentHp&&!taken.hero.reactionAvailable,JSON.stringify(taken).slice(0,300));
}
console.log('Published enemy save cantrips bind at heightened monster ranks.');

{
 const placement=instantiateCreature({compendiumId:'pathfinder-npc-core:SK7BA4K7ALWtfNBe',id:'tide-arcanist',spawnX:1,spawnY:1,template:'weak'});
 const encounter={...geometry.encounter,id:'campaign-test',terrainTiles:[],pcSpawns:[],flagEffects:[],enemies:[placement]};
 const actor=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const g={...geometry.strike,encounter,turnOwnerId:actor.id};
 const key=enemySaveCantripId(placement.id,'Frostbite');
 const cast=bindPublishedMonsterSave(actor,key,g);
 assert.equal(cast?.dc,18);
 assert.deepEqual(cast?.damage,[{formula:'4d4-2',type:'cold'}]);
 assert.equal(cast?.outcomes.criticalFailure.conditions[0]?.value,3);
 const altered=structuredClone(actor);
 altered.abilities!.find(a=>a.name==='Frostbite')!.dc=20;
 assert.equal(bindPublishedMonsterSave(altered,key,g),undefined);
}

{
 // The same spawn projection is authoritative for displayed spell packets
 // and the native cast. The binder does not scale damage a second time.
 const placement=instantiateCreature({compendiumId:'pathfinder-monster-core-2:wHtddmyDuL1l2E6I',id:'template-cantrip-packets',spawnX:1,spawnY:1});
 const encounter={...geometry.encounter,id:'template-cantrip-packets',enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const key=enemySaveCantripId(placement.id,'Frostbite');
 for(const template of ['weak','elite'] as const){
  const actor=initializeCombatants([],encounter,[],template).find(c=>c.side==='enemy')!;
  const g={...geometry.strike,encounter,turnOwnerId:actor.id};
  const cast=bindPublishedMonsterSave(actor,key,g);
  const spell=actor.abilities!.find(a=>a.name==='Frostbite')!.spell!;
  const formula=template==='elite'?'6d4+2':'6d4-2';
  assert.equal(spell.damageFormula,formula);
  assert.deepEqual(cast?.damage,[{formula,type:'cold'}]);
  if(spell.damageComponents?.length)assert.equal(spell.damageComponents[0].formula,formula);
  assert.equal(cast?.outcomes.criticalFailure.conditions[0]?.value,5);
 }
}
