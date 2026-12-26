import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {terrainConcealmentZones} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {loadEncounterCheckpoint,saveEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {Combatant,CombatEncounterData,DarknessZone} from '../src/types/pf2e';
import {buildCastOptions} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {person} from '../scripts/fuzz-reaction-entries';

const brimorak='pathfinder-monster-core:6UrgCT8MwC8CeGbu',strider='pathfinder-monster-core-2:qdelXqVZKfk1MlAB',cat='pathfinder-monster-core-2:Of7WVNrWgvkwctfE';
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


{ // Burning Rush: to a foe that one Stride cannot reach, past another, and saved with the fight.
 const b=board(strider),weak={fortitude:-20,reflex:-20,will:-20},far=b.foe('far',25,10,{saves:weak}),passed=b.foe('passed',15,11,{saves:weak}),decision=b.decide([far,passed].slice(0,1));
 assert.equal(decision.type,'rush');
 assert.deepEqual([decision.destY,Math.abs(decision.destX!-25)<=1],[10,true]);
 const run=dispatchCombatAction(initialCombatantSnapshot([b.me,far,passed]),nativeEnemyDecisionRequest('rush',b.me,decision)!,0,b.geometry(),{next:()=>.5}),after=run.snapshot.state;
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route).slice(0,300));
 assert.deepEqual(after.slice(1).map(c=>[c.conditions.map(k=>k.name).join(),c.currentHp]),[['Prone',900],['Prone',900]]);
 assert.equal(after[0].actionsRemaining,1);
 assert.equal(roundTrip(b,run.snapshot),'loaded');
 // In reach of a Stride it walks and has two actions left to Strike.
 assert.notEqual(b.decide([b.foe('near',16,10)]).type,'rush');
}
{ // Fume: the brimorak sees through its own smoke, and its prey sickens as it begins a turn there.
 const b=board(brimorak),saves={fortitude:5,reflex:0,will:0},prey=[b.foe('a',11,10,{saves}),b.foe('b',12,11,{saves})],decision=b.decide(prey);
 assert.equal(decision.type,'creature-cloud');
 const run=dispatchCombatAction(initialCombatantSnapshot([b.me,...prey]),nativeEnemyDecisionRequest('fume',b.me,decision)!,0,b.geometry(),{next:()=>.5}),state=run.snapshot.state;
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route).slice(0,300));
 assert.equal(roundTrip(b,run.snapshot),'loaded');
 const zones=terrainConcealmentZones(state) as DarknessZone[],see=(x:Combatant,y:Combatant)=>getTargetVisibilityState(x,y,b.encounter,b.tileMap,[],zones).state;
 assert.deepEqual([see(state[0],state[1]),see(state[1],state[0])],['observed','concealed']);
 const end=executeEndTurn(run.snapshot,endTurnRequest('end',b.me.id),{turnOwnerId:b.me.id,nextActorId:'a',round:1,encounterId:'foundry',encounterStartSeconds:0,sizeGeometry:{encounter:b.encounter,tileMap:b.tileMap},auraGeometry:{encounter:b.encounter,lightSources:[],darknessZones:[]}} as never,run.snapshot.revision,{next:()=>.5});
 assert.equal(end.status,'completed');
 assert.deepEqual(end.snapshot.state.find(c=>c.id==='a')!.conditions.map(c=>c.name+(c.value??'')),['Sickened1']);
 // Not a second cloud while the first minute lasts.
 assert.notEqual(b.decide([state[1],state[2]],{...state[0],actionsRemaining:3}).type,'creature-cloud');
 // One foe alone is not worth it.
 assert.notEqual(b.decide(prey.slice(0,1)).type,'creature-cloud');
}
{ // Alter Dweomer: the second use ends the first, and the fight can be saved with either.
 const b=board(cat),fear=(kind:'occult'|'primal'|'divine',people:readonly Combatant[],revision=0)=>{
  const spell=resolveSpellEntry('Fear',1,kind,9,false),caster={...people.find(c=>c.id==='mage')!,actionsRemaining:3,spellcasters:[{name:'Mage',tradition:kind,castingType:'spontaneous',ability:'cha',attackBonus:18,spellDC:20,slotsMax:{1:2},slotsUsed:{},spells:[spell]}]} as unknown as Combatant,option=buildCastOptions(caster).find(o=>o.spell.name==='Fear')!;
  const run=executeCompiledEffectSpell(initialCombatantSnapshot(people.map(c=>c.id==='mage'?caster:c)),compiledEffectSpellRequest('fear-'+kind,{actorId:'mage',optionKey:option.key,rank:1,actionCost:2},b.me.id),revision,b.strike({turnOwnerId:'mage'}),{next:()=>.6});
  assert.equal(run.status,'completed',JSON.stringify('issues' in run?run.issues:''));
  return run;
 };
 const first=fear('divine',[{...b.me,reactionAvailable:true},b.foe('mage',13,10,{traits:['humanoid'],focusSpells:[]})]),me=first.snapshot.state[0];
 assert.deepEqual([me.reactionAvailable,me.compiledEffects?.groups.length],[false,1]);
 assert.equal(roundTrip(b,first.snapshot),'loaded');
 const second=fear('primal',[{...me,reactionAvailable:true},first.snapshot.state[1]]),now=second.snapshot.state[0];
 assert.deepEqual([now.tempHp,now.compiledEffects],[10,undefined]);
}
{ // Stone Curse: the stygira's only Strike slows whoever it wounds, for the rest of the fight.
 const b=board('pathfinder-monster-core-2:7kiT6lveGXWzNo23'),scratch=(fortitude:number,ac=5)=>{
  const run=dispatchCombatAction(initialCombatantSnapshot([b.me,b.foe('prey',11,10,{ac,saves:{fortitude,reflex:0,will:0}})]),strikeRequest('scratch',b.me.id,'prey',b.me.weapons[0].id),0,b.geometry(),{next:()=>.5});
  assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route).slice(0,300));
  assert.equal(roundTrip(b,run.snapshot),'loaded');
  return run.snapshot.state[1].conditions.map(c=>c.name+(c.value??'')+(c.durationRounds??'')).join();
 };
 // A roll of 11 against DC 25.
 assert.deepEqual([scratch(14),scratch(13),scratch(4),scratch(4,60)],['','Slowed1','Slowed2','']);
}
console.log('Burning Rush, Fume, Smoke Vision, Alter Dweomer and Stone Curse passed.');
