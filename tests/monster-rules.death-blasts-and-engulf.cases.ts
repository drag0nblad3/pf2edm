import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {encounterOutcome} from '../src/lib/rules/combat/encounterOutcome';
import {containedById} from '../src/lib/rules/effects/internalContainment';
import {submergedWaterFootprint} from '../src/lib/rules/combat/waterMovement';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {deathBlastRequest,pendingDeathBlast} from '../src/lib/rules/integration/deathBlast';
import {chooseNativeEnemyActivity} from '../src/lib/rules/integration/nativeDamageRequest';
import {grantTurnReactions} from '../src/lib/rules/integration/extraReactions';
import {loadEncounterCheckpoint,saveEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {person} from '../scripts/fuzz-reaction-entries';

const chimera='pathfinder-monster-core:bVn0EUj4xrOWjtna',zombie='pathfinder-monster-core-2:ekC1VHJtexh3AgVv',herexen='pathfinder-monster-core:ZlAzJNsHYz1ZtMVK',brimorak='pathfinder-monster-core:6UrgCT8MwC8CeGbu',
 tar='pathfinder-monster-core:EWYXtfIQYhUbWK4R',cat='pathfinder-monster-core-2:Of7WVNrWgvkwctfE',denizen='pathfinder-monster-core-2:RLpV0XLGZJWjtEYT';
function board(compendiumId:string){
 const encounter={id:'foundry',title:'Foundry',gridWidth:30,gridHeight:30,ambientLight:'bright',terrainTiles:[],pcSpawns:[],flagEffects:[],enemies:[instantiateCreature({compendiumId,id:'beast',spawnX:10,spawnY:10})]} as unknown as CombatEncounterData;
 const tileMap=buildTileMap([]),me={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,x:10,y:10,zFt:0,actionsRemaining:3} as Combatant;
 const foe=(id:string,x:number,y:number,over:Partial<Combatant>={}):Combatant=>person({id,name:id,side:'pc',x,y,zFt:0,ac:5,currentHp:900,maxHp:900,conditions:[],reactionAvailable:false,immunities:[],resistances:[],weaknesses:[],aquaticBreathing:'air',size:'Medium',level:9,...over} as Partial<Combatant>);
 const strike=(over:object={})=>({encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:me.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true,...over}) as never;
 const geometry=(over:object={})=>({encounter,tileMap,strike:strike(over)}) as never;
 const decide=(people:readonly Combatant[],self=me)=>decideEnemyAction(self,[self,...people],encounter,tileMap,1,[],[],geometry(),()=>.5);
 return {encounter,tileMap,me,foe,strike,geometry,decide};
}
const roundTrip=(b:ReturnType<typeof board>,snapshot:{receipts:readonly unknown[]})=>{
 const roots=new Map([[b.me.id,b.me.monsterSaveRoot!]]),store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}};
 const value={version:1,identity:'foundry',snapshot,ownerId:b.me.id,round:1,sequence:3,presentedReceipts:snapshot.receipts.length,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'} as never;
 saveEncounterCheckpoint(storage as never,'k',value,roots,undefined,undefined,undefined,undefined,undefined,b.encounter);
 return loadEncounterCheckpoint(storage as never,'k','foundry',roots,undefined,undefined,undefined,undefined,undefined,b.encounter).status;
};

{ // The last enemy falls, and the fight still waits for its blast.
 const b=board(zombie),near=b.foe('near',12,10,{saves:{fortitude:0,reflex:0,will:0}}),far=b.foe('far',25,25),people=[{...b.me,currentHp:1},near,far];
 const killed=dispatchCombatAction(initialCombatantSnapshot([people[0],{...near,x:11,actionsRemaining:3,weapons:[{...b.me.weapons[0],id:'axe',name:'Axe',attackBonus:60,attackEffects:[],damageType:'slashing',damageComponents:undefined}]},far] as Combatant[]),strikeRequest('fell','near',b.me.id,'axe'),0,b.geometry({turnOwnerId:'near'}),{next:()=>.5});
 const state=killed.snapshot.state;
 assert.equal(state[0].defeated,true);
 assert.equal(encounterOutcome(state,b.encounter,[]),'victory');
 assert.equal(pendingDeathBlast(state,b)?.id,b.me.id);
 const run=dispatchCombatAction(killed.snapshot,deathBlastRequest('blast',b.me.id),killed.snapshot.revision,b.geometry({turnOwnerId:'near'}),{next:()=>.5}),after=run.snapshot.state;
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed');
 // Two d10s of each kind, both at 6, doubled or whole by the save.
 assert.ok([24,48].includes(900-after[1].currentHp)&&after[2].currentHp===900,String(900-after[1].currentHp));
 assert.equal(pendingDeathBlast(after,b),undefined);
 assert.equal(roundTrip(b,run.snapshot),'loaded');
 assert.equal(roundTrip(b,killed.snapshot),'loaded');
}
{ // Final Blasphemy: harm for the living, healing for its own undead, nothing for a construct.
 const b=board(herexen),dead={...b.me,currentHp:0,defeated:true},ally=b.foe('ally',11,11,{side:'enemy',traits:['undead'],currentHp:100}),golem=b.foe('golem',9,10,{side:'enemy',traits:['construct']}),hero=b.foe('hero',12,10,{saves:{fortitude:0,reflex:0,will:0}});
 const run=dispatchCombatAction(initialCombatantSnapshot([dead,ally,golem,hero]),deathBlastRequest('blast',dead.id),0,b.geometry({turnOwnerId:'hero'}),{next:()=>.5}),hp=(id:string)=>run.snapshot.state.find(c=>c.id===id)!.currentHp;
 assert.deepEqual([hp('ally'),hp('golem'),hp('hero')<900],[120,900,true]);
 // A living enemy, or one only knocked out, does nothing.
 for(const state of [{...b.me},{...dead,conditions:[{name:'Unconscious' as const}]}])assert.equal(pendingDeathBlast([state as Combatant],b),undefined);
}
{ // Boiling Blood answers a cut, not a blow, and not from two squares away.
 const b=board(brimorak),cut=(type:string,x:number)=>{
  const hero=b.foe('hero',x,10,{actionsRemaining:3,saves:{fortitude:0,reflex:0,will:0},weapons:[{...b.me.weapons[0],id:'blade',name:'Blade',attackBonus:b.me.ac,attackEffects:[],damageType:type,damageComponents:undefined,traits:['reach'],reachFt:10,isRanged:false}] as never});
  const r=dispatchCombatAction(initialCombatantSnapshot([{...b.me,currentHp:300,maxHp:300},hero]),strikeRequest('cut','hero',b.me.id,'blade'),0,b.geometry({turnOwnerId:'hero'}),{next:()=>.5});
  return 900-r.snapshot.state.find(c=>c.id==='hero')!.currentHp;
 };
 assert.ok(cut('slashing',11)>0);
 assert.deepEqual([cut('bludgeoning',11),cut('slashing',12)],[0,0]);
}
{ // The chimera breathes at once, and has three reactions with three heads.
 const b=board(chimera),foes=[b.foe('a',14,10,{ac:27}),b.foe('b',16,10,{ac:27})],breath=chooseNativeEnemyActivity(initialCombatantSnapshot([b.me,...foes]),b.me.id,'breath',b.strike());
 assert.ok(breath?.actionId.endsWith('/dragon-breath'),String(breath?.actionId));
 const ready=grantTurnReactions({...b.me,sourceScopedEffects:[]},'foundry');
 assert.equal(ready.sourceScopedEffects?.length,3);
 assert.equal(roundTrip(b,initialCombatantSnapshot([ready,...foes])),'loaded');
}
{ // The living tar crosses the floor, takes its prey in, and the fight goes on until it is out.
 const b=board(tar),prey=b.foe('prey',19,10,{saves:{fortitude:0,reflex:-5,will:0}}),decision=b.decide([prey]);
 assert.equal(decision.type,'engulf');
 const run=dispatchCombatAction(initialCombatantSnapshot([b.me,prey]),nativeEnemyDecisionRequest('engulf',b.me,decision)!,0,b.geometry(),{next:()=>.5}),caught=run.snapshot.state.find(c=>c.id==='prey')!;
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route).slice(0,300));
 assert.equal(containedById(caught),b.me.id);
 assert.deepEqual([900-caught.currentHp,caught.conditions.map(c=>c.name).sort()],[16,['Grabbed','Slowed']]);
 // Inside another creature it is in no square, so in no water that would dampen the acid.
 assert.equal(submergedWaterFootprint(caught,b.tileMap),false);
 assert.equal(roundTrip(b,run.snapshot),'loaded');
 // Full: it fights whoever else comes near instead.
 assert.notEqual(b.decide([caught,b.foe('next',15,10)],{...run.snapshot.state[0],actionsRemaining:3}).type,'engulf');
}
{ // Pounce: one action to get there and bite.
 const b=board(cat),decision=b.decide([b.foe('prey',15,10)]);
 assert.equal(decision.type,'authored-charge');
 const run=dispatchCombatAction(initialCombatantSnapshot([b.me,b.foe('prey',15,10)]),nativeEnemyDecisionRequest('pounce',b.me,decision)!,0,b.geometry(),{next:()=>.5});
 assert.deepEqual([run.snapshot.state[0].actionsRemaining,run.snapshot.state[0].attacksThisTurn],[2,1]);
}
{ // Denizen of Leng: resistance 10 to a critical hit and to nothing else.
 const b=board(denizen),lost=(bonus:number)=>{
  const hero=b.foe('hero',11,10,{actionsRemaining:3,weapons:[{...b.me.weapons[0],id:'fist',name:'Fist',attackBonus:b.me.ac-10+bonus,attackEffects:[],damageDice:1,damageDie:4,damageBonus:20,damageType:'bludgeoning',damageComponents:undefined,traits:[],isRanged:false,reachFt:5}] as never});
  const run=dispatchCombatAction(initialCombatantSnapshot([{...b.me,currentHp:300,maxHp:300,resistances:[],immunities:[],weaknesses:[]},hero]),strikeRequest('hit','hero',b.me.id,'fist'),0,b.geometry({turnOwnerId:'hero'}),{next:()=>.5});
  return 300-run.snapshot.state[0].currentHp;
 };
 assert.equal(lost(12),2*lost(0)-10);
}
console.log('Death blasts, Engulf, Pounce, Boiling Blood, the chimera and resistance to critical hits passed.');
