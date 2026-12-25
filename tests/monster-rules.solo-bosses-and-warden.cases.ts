import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {byWorthInReach} from '../src/lib/rules/combat/enemyTurnPlanner';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
import {chooseNativeEnemyActivity,routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {dispatchCombatAction,immediateNativeFollowupHit,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {monsterHold} from '../src/lib/rules/integration/monsterGrab';
import {loadEncounterCheckpoint,saveEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {guardTarget} from './monster-rules.guard-watcher-and-stalker.cases';

/** One placed creature, as the campaign places it, and people around it. */
function board(compendiumId:string,template?:'elite'){
 const encounter={id:'boss',title:'Boss',gridWidth:30,gridHeight:30,ambientLight:'bright',terrainTiles:[],pcSpawns:[],flagEffects:[],
  enemies:[instantiateCreature({compendiumId,id:'boss',spawnX:10,spawnY:10,...(template?{template}:{})} as never)]} as unknown as CombatEncounterData;
 const tileMap=buildTileMap([]),me={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,x:10,y:10,zFt:0,actionsRemaining:3} as Combatant;
 const foe=(id:string,x:number,y:number,ac=5):Combatant=>({...guardTarget,id,name:id,side:'pc',x,y,zFt:0,ac,currentHp:900,maxHp:900,conditions:[],reactionAvailable:false,immunities:[],resistances:[],weaknesses:[]});
 const strike=(over:object={})=>({encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:me.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true,...over});
 return {encounter,tileMap,me,foe,strike};
}
const middling={next:()=>.6};
function decide(b:ReturnType<typeof board>,snapshot:ReturnType<typeof initialCombatantSnapshot>){
 const actor=snapshot.state.find(c=>c.id===b.me.id)!,geometry={encounter:b.encounter,tileMap:b.tileMap,strike:b.strike({immediateFollowupHit:immediateNativeFollowupHit(snapshot)})};
 const decision=decideEnemyAction(actor,snapshot.state,b.encounter,b.tileMap,1,[],[],geometry as never,()=>.5);
 const request=nativeEnemyDecisionRequest('decide:'+snapshot.revision,actor,decision);
 return {decision,run:()=>dispatchCombatAction(snapshot,request!,snapshot.revision,geometry as never,middling)};
}
const completed=(r:ReturnType<typeof dispatchCombatAction>)=>r.route.route==='resolver'&&r.route.result.status==='completed';

{ // The golem's only attack settles, and a holy spell makes it stronger until its next turn ends.
 const b=board('pathfinder-monster-core-2:HZHEXtTSAxAC01N4'),target=b.foe('target',13,10),fist=b.me.weapons.find(w=>w.name==='Fist')!;
 const hit=(from:ReturnType<typeof initialCombatantSnapshot>)=>{
  const before=from.state.find(c=>c.id==='target')!.currentHp,r=dispatchCombatAction(from,strikeRequest('fist:'+from.revision,b.me.id,'target',fist.id),from.revision,{encounter:b.encounter,tileMap:b.tileMap,strike:b.strike()} as never,middling);
  assert.ok(completed(r),'the Fist settles');
  return before-r.snapshot.state.find(c=>c.id==='target')!.currentHp;
 };
 const start=initialCombatantSnapshot([b.me,target]),plain=hit(start);
 assert.ok(plain>0);
 const cast=chooseNativeEnemyActivity(start,b.me.id,'cast',b.strike() as never);
 assert.ok(cast,'it chooses a spell first');
 const route=routeNativeDamageRequest(start,cast,b.strike() as never,middling)!.route;
 assert.ok(route.kind==='native'&&route.result.status==='completed');
 const after=route.result.snapshot,held=after.state.find(c=>c.id===b.me.id)!.conditions.filter(c=>c.name==='Empowered Strikes');
 assert.deepEqual(held.map(c=>[c.durationRounds,c.expiresAt,c.expiresOnId]),[[2,'end',b.me.id]]);
 assert.equal(hit(after)-plain>0,true,'its Fist deals more after a holy spell');
}
{ // An elite krooth bites, and leaves its tooth in what it bit.
 const b=board('pathfinder-monster-core:f15mNNhOT3aq66VQ','elite');
 assert.equal(b.me.level,9);
 let snapshot=initialCombatantSnapshot([b.me,b.foe('prey',13,10)]);
 const bite=decide(b,snapshot);
 assert.equal(bite.decision.weapon?.name,'Jaws');
 const bitten=bite.run();assert.ok(completed(bitten));snapshot=bitten.snapshot;
 const tooth=decide(b,snapshot);
 assert.equal(tooth.decision.type,'poison-tooth');
 const lodged=tooth.run();assert.ok(completed(lodged));
 assert.ok(['Embedded Tooth','Drained'].every(n=>lodged.snapshot.state.find(c=>c.id==='prey')!.conditions.some(c=>c.name===n)));
 // Reach decides only which attacks can be made at all.
 const [tail,jaws]=['Tail','Jaws'].map(n=>b.me.weapons.find(w=>w.name===n)!);
 assert.deepEqual(byWorthInReach([tail,jaws]).map(w=>w.name),['Jaws','Tail']);
 const far=decide(b,initialCombatantSnapshot([b.me,b.foe('prey',14,10)]));
 assert.equal(far.decision.weapon?.name,'Tail');
}
{ // The warden walks up, bashes and pushes; it does not use it on someone it can already reach.
 const b=board('pathfinder-monster-core:0rm0UDbXvwg4sSxQ'),snapshot=initialCombatantSnapshot([b.me,b.foe('target',16,10)]),push=decide(b,snapshot);
 assert.equal(push.decision.type,'authored-charge');
 const r=push.run();assert.ok(completed(r));
 const [warden,target]=[b.me.id,'target'].map(id=>r.snapshot.state.find(c=>c.id===id)!);
 assert.deepEqual([warden.actionsRemaining,warden.attacksThisTurn,target.x-16],[1,1,2]);
 assert.ok(target.currentHp<900);
 assert.notEqual(decide(b,initialCombatantSnapshot([b.me,b.foe('target',13,10)])).decision.type,'authored-charge');
}
{ // A flytrap's free grab answers the last hit of Hungry Flurry.
 const b=board('pathfinder-monster-core:vRAdYovWcy2euwuL'),flurry=decide(b,initialCombatantSnapshot([b.me,b.foe('one',12,10),b.foe('two',12,11)]));
 assert.equal(flurry.decision.type,'strike-series');
 const r=flurry.run();assert.ok(completed(r));
 const grab=decide(b,r.snapshot);
 assert.equal(grab.decision.type,'improved-grab');
 const held=grab.run();assert.ok(completed(held),'the grab is not refused');
 // Nothing is offered once the hit is no longer the latest thing that happened.
 assert.equal(immediateNativeFollowupHit(held.snapshot),undefined);
}
{ // Alone in reach, a target takes the whole attack; a failure still hurts, and only a hit can grab.
 const id='pathfinder-monster-core:vRAdYovWcy2euwuL',b=board(id),start=(ac:number)=>initialCombatantSnapshot([b.me,b.foe('one',12,10,ac)]);
 const hit=decide(b,start(5));
 assert.equal(hit.decision.type,'focused-strike');
 const landed=hit.run();assert.ok(completed(landed));
 assert.equal(decide(b,landed.snapshot).decision.type,'improved-grab');
 const leaf=b.me.weapons[0],failed=decide(b,start(13+leaf.attackBonus+1)).run();
 assert.ok(completed(failed));
 assert.ok(failed.snapshot.state.find(c=>c.id==='one')!.currentHp<900);
 assert.equal(immediateNativeFollowupHit(failed.snapshot),undefined);
 // What it already holds is swallowed first, for bludgeoning and acid damage.
 const air={...b.foe('one',12,10),aquaticBreathing:'air',size:'Medium',saves:{fortitude:-20,reflex:-20,will:0},conditions:[monsterHold(b.me,leaf,'Grabbed')]} as Combatant,held=initialCombatantSnapshot([b.me,air]),swallow=decide(b,held);
 assert.equal(swallow.decision.type,'swallow-whole');
 const inside=swallow.run();assert.ok(completed(inside));
 assert.deepEqual(inside.snapshot.state.find(c=>c.id==='one')!.conditions.find(c=>c.internalContainment)?.internalContainment?.damage,{dice:1,die:8,bonus:1,type:'bludgeoning',also:{dice:1,die:6,type:'acid'}});
}
{ // A string slime cut in two leaves two that fight on, and the fight can be saved.
 const b=board('pathfinder-monster-core:r3EXyntNIazKf2gP'),blade={...b.me.weapons[0],id:'blade',name:'Blade',attackBonus:40,damageType:'slashing',damageComponents:undefined,attackEffects:[],traits:['unarmed']};
 const cutter={...b.foe('cutter',12,10),weapons:[blade],actionsRemaining:3} as Combatant,geometry={encounter:b.encounter,tileMap:b.tileMap,strike:b.strike({turnOwnerId:'cutter'})} as never;
 let snapshot=initialCombatantSnapshot([b.me,cutter]);
 for(const n of [2,3]){
  const cut=dispatchCombatAction(snapshot,strikeRequest('cut:'+n,'cutter',b.me.id,'blade'),snapshot.revision,geometry,middling);
  assert.ok(completed(cut));snapshot=cut.snapshot;
  assert.equal(snapshot.state.filter(c=>c.side==='enemy').length,n);
 }
 const slimes=snapshot.state.filter(c=>c.side==='enemy');
 assert.ok(slimes.reduce((n,c)=>n+c.currentHp,0)<=b.me.maxHp);
 assert.equal(new Set(slimes.map(c=>c.x+','+c.y)).size,3);
 const roots=new Map([[b.me.id,b.me.monsterSaveRoot!]]),store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}};
 const value={version:1,identity:'split',snapshot,ownerId:'cutter',round:1,sequence:3,presentedReceipts:snapshot.receipts.length,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'} as never;
 const load=()=>loadEncounterCheckpoint(storage as never,'k','split',roots,undefined,undefined,undefined,undefined,undefined,b.encounter);
 saveEncounterCheckpoint(storage as never,'k',value,roots,undefined,undefined,undefined,undefined,undefined,b.encounter);
 assert.equal(load().status,'loaded');
 // A half that claims to be something else is refused.
 store.set('k',store.get('k')!.replace('"splitFrom":"boss"','"splitFrom":"other"'));
 assert.notEqual(load().status,'loaded');
}
console.log('Solo bosses and the outer ring: Consecrated Fists, elite Poison Tooth, Shield Push, and a free grab after several Strikes, Focused Assault, Swallow Whole and Split.');
