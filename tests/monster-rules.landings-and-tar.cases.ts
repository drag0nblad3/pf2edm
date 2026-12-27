import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {loadEncounterCheckpoint,saveEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {planPullFree} from '../src/lib/rules/integration/stuckWeapon';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {buildCastOptions} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {person} from '../scripts/fuzz-reaction-entries';

const cat='pathfinder-monster-core-2:Of7WVNrWgvkwctfE',tar='pathfinder-monster-core:EWYXtfIQYhUbWK4R',axiomite='pathfinder-monster-core:7v1gykqjBO1YHDfu',dragon='pathfinder-monster-core:CXoAvRxBt3bJ5IZQ';
function board(compendiumId:string,tiles:object[]=[]){
 const encounter={id:'foundry',title:'Foundry',gridWidth:30,gridHeight:30,ambientLight:'bright',terrainTiles:tiles,pcSpawns:[],flagEffects:[],enemies:[instantiateCreature({compendiumId,id:'beast',spawnX:10,spawnY:10})]} as unknown as CombatEncounterData;
 const tileMap=buildTileMap(tiles as never),me={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,x:10,y:10,zFt:0,actionsRemaining:3} as Combatant;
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


const play=(b:ReturnType<typeof board>,people:readonly Combatant[],decision:ReturnType<typeof decideEnemyAction>,random=.5)=>{
 const run=dispatchCombatAction(initialCombatantSnapshot([...people]),nativeEnemyDecisionRequest('play-'+decision.type,people[0],decision)!,0,b.geometry(),{next:()=>random});
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route).slice(0,400));
 return run.snapshot;
};
{ // Dweomer Leap: only at a foe no Stride reaches, and it costs a translocate.
 const b=board(cat),far=b.foe('far',25,10),decision=b.decide([far]);
 assert.equal(decision.type,'landing');
 const done=play(b,[b.me,far],decision);
 assert.equal(done.state[0].actionsRemaining,1);
 assert.ok(done.state[1].currentHp<900);
 assert.equal(roundTrip(b,done),'loaded');
 assert.notEqual(b.decide([b.foe('near',13,10)]).type,'landing');
}
{ // It is free beside somebody who cast a spell since its last turn, even with no spell left running, and only until its turn ends.
 const b=board(cat),spell=resolveSpellEntry('Fear',1,'occult',9,false),mage={...b.foe('mage',15,10,{traits:['humanoid'],focusSpells:[]}),actionsRemaining:3,spellcasters:[{name:'Mage',tradition:'occult',castingType:'spontaneous',ability:'cha',attackBonus:18,spellDC:20,slotsMax:{1:2},slotsUsed:{},spells:[spell]}]} as unknown as Combatant,option=buildCastOptions(mage).find(o=>o.spell.name==='Fear')!;
 const cast=executeCompiledEffectSpell(initialCombatantSnapshot([{...b.me,reactionAvailable:false},mage]),compiledEffectSpellRequest('fear',{actorId:'mage',optionKey:option.key,rank:1,actionCost:2},b.me.id),0,b.strike({turnOwnerId:'mage'}),{next:()=>.6});
 assert.equal(cast.status,'completed',JSON.stringify('issues' in cast?cast.issues:''));
 assert.deepEqual(cast.snapshot.state[1].castSinceTurnOf,[b.me.id]);
 assert.equal(roundTrip(b,cast.snapshot),'loaded');
 const me={...cast.snapshot.state[0],actionsRemaining:3},away={...cast.snapshot.state[1],x:25,y:10},leap=(mage:Combatant)=>play(b,[me,mage],b.decide([mage],me)).state;
 const free=leap(away),paid=leap({...away,castSinceTurnOf:undefined});
 assert.deepEqual([free,paid].map(s=>Object.keys(s[0].abilityResources??{}).length>Object.keys(me.abilityResources??{}).length),[false,true]);
 const over=settleTurnBoundary(free,b.me.id,1,new Set([b.me.id]),{}).state;
 assert.equal(over.find(c=>c.id==='mage')!.castSinceTurnOf,undefined);
 // Nobody keeps count without a dweomercat in the fight.
 const plain=board(tar);
 assert.equal(executeCompiledEffectSpell(initialCombatantSnapshot([plain.me,mage]),compiledEffectSpellRequest('fear',{actorId:'mage',optionKey:option.key,rank:1,actionCost:2},plain.me.id),0,plain.strike({turnOwnerId:'mage'}),{next:()=>.6}).snapshot.state.some(c=>c.castSinceTurnOf),false);
}
{ // Burrowing Pounce: it dives with its last action, then bursts out for all three.
 const b=board(dragon),prey=b.foe('prey',19,10),dive=b.decide([prey],{...b.me,actionsRemaining:1});
 assert.deepEqual([dive.type,dive.burrowSurface],['burrow',false]);
 const under=play(b,[{...b.me,actionsRemaining:1},prey],dive).state,ready={...under[0],actionsRemaining:3,attacksThisTurn:0},decision=b.decide([under[1]],ready);
 assert.equal(decision.type,'landing');
 const done=play(b,[ready,under[1]],decision,.99);
 assert.deepEqual([done.state[0].burrowDepthFt,done.state[0].actionsRemaining,done.state[1].conditions.map(c=>c.name).join()],[undefined,0,'Prone']);
 assert.equal(roundTrip(b,done),'loaded');
}
{ // Engulf: two at once, both held and hurt, and saved with the fight.
 const b=board(tar),saves={fortitude:0,reflex:-20,will:0},prey=[b.foe('a',13,10,{saves}),b.foe('b',13,11,{saves})],decision=b.decide(prey);
 assert.equal(decision.type,'engulf');
 const done=play(b,[b.me,...prey],decision);
 assert.deepEqual(done.state.slice(1).map(c=>c.conditions.map(k=>k.name).sort().join()),['Grabbed,Slowed','Grabbed,Slowed']);
 assert.equal(roundTrip(b,done),'loaded');
}
{ // Adhesive Mass: the sword sticks, and one Athletics check frees it.
 const b=board(tar),blade={...b.me.weapons[0],id:'sword',name:'Longsword',isRanged:false,weaponCategory:'martial',traits:[],attackEffects:[],propertyRunes:[],damageType:'bludgeoning',damageDice:1,damageDie:8,damageBonus:4,damageComponents:[{formula:'1d8+4',type:'bludgeoning'}],reachFt:5,attackBonus:30},hero=b.foe('hero',13,10,{weapons:[blade],actionsRemaining:3,skills:{athletics:12}} as unknown as Partial<Combatant>);
 const run=dispatchCombatAction(initialCombatantSnapshot([{...b.me,reactionAvailable:false},hero]),strikeRequest('hit','hero',b.me.id,'sword'),0,b.geometry({turnOwnerId:'hero'}),{next:()=>.5});
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route).slice(0,400));
 assert.deepEqual(run.snapshot.state[1].conditions.map(c=>[c.name,c.stuckWeaponId,c.spellDC]),[['Stuck Weapon','sword',23]]);
 assert.equal(roundTrip(b,run.snapshot),'loaded');
 // A second attack this turn: 12 - 5 against DC 23.
 assert.deepEqual([15,16].map(n=>planPullFree(run.snapshot.state,'hero','hero',n)!.freed),[false,true]);
 // It holds on after the ooze has fallen, and can still be pulled free.
 const dead=applyCombatDamage(run.snapshot.state,{targetId:b.me.id,rawDamage:9999,damageType:'force',extra:{attackerId:'hero'}},'hero',()=>1).state;
 assert.equal(planPullFree(dead,'hero','hero',19)?.freed,true);
}
{ // Crystalline Dust Form: over ground it cannot cross on foot, then itself again beside its foe.
 const b=board(axiomite),prey=b.foe('prey',11,10);
 assert.notEqual(b.decide([b.foe('far',20,10)]).type,'dust-form');
 // A ditch across the whole map, too steep to step into.
 for(const [terrain,elevationFt] of [['water',-10],['open',-20],['open',20]] as const){
  const tiles=Array.from({length:30},(_,y)=>[11,12]).flatMap((xs,y)=>xs.map(x=>({x,y,terrain,elevationFt}))),c=board(axiomite,tiles);
const over=c.foe('far',19,10),first=c.decide([over]);
  assert.equal(first.type,'dust-form',terrain+elevationFt);
  const cloud=play(c,[c.me,over],first).state,next=c.decide([cloud[1]],cloud[0]);
  assert.ok(next.type==='fly'&&next.destX!>12,JSON.stringify(next).slice(0,200));
 }
 const dust=play(b,[b.me,prey],{type:'dust-form'} as never);
 assert.equal(roundTrip(b,dust),'loaded');
 assert.equal(b.decide([prey],dust.state[0]).type,'dust-form');
 const back=play(b,dust.state,{type:'dust-form'} as never);
 assert.deepEqual([back.state[0].conditions,back.state[0].actionsRemaining],[[],1]);
}
console.log('Dweomer Leap, Burrowing Pounce, Engulf of two, Adhesive Mass and Crystalline Dust Form passed.');
