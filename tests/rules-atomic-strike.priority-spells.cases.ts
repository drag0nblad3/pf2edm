import assert from 'node:assert/strict';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {planCastExecution} from '../src/lib/rules/integration/spellCastResources';
import {checkState} from '../src/lib/rules/integration/encounterCheckpointState';
import {liveQuickenedActions} from '../src/lib/rules/combat/conditionState';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {sustainableTerrain,sustainTerrainRequest} from '../src/lib/rules/integration/terrainSustain';
import {creatureSourceFacts} from '../src/data/compendium/creature-facts';
import type {Combatant} from '../src/types/pf2e';

/** The highest rated spells of docs/SPELL_PRIORITY.md. */
const foe:Combatant={...saveEnemy,currentHp:300,maxHp:300,tempHp:0,resistances:[],weaknesses:[],immunities:[],conditions:[],traits:['humanoid']};
type Tradition='arcane'|'divine'|'primal'|'occult';
function caster(name:string,rank:number,tradition:Tradition='arcane'):Combatant{
 const spell=resolveSpellEntry(name,rank,tradition,rank*2-1);
 assert.equal(spell.manualOnly,false,name);
 return {...spellHero,level:rank*2-1,tempHp:0,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
}
/** Every die shows the same. `at` names creatures, or the square an area is laid on. */
function cast(me:Combatant,others:Combatant[],at:string[]|{x:number;y:number},die:number,actions:1|2|3=2){
 const state=[me,...others],option=buildCastOptions(me)[0],rank=option.spell.rank,choice={actorId:me.id,optionKey:option.key,rank,actionCost:actions},plan=planCastExecution(me,choice);
 if(!plan.ok)throw Error(plan.reason);
 const request=Array.isArray(at)?compiledEffectSpellRequest('priority',choice,at):compiledAreaSpellRequest('priority',choice,at,state,plan.spell,spellGeometry);
 assert.ok(request);
 const result=executeCompiledEffectSpell(initialCombatantSnapshot(state),request,0,spellGeometry,{next:()=>die});
 if(result.status==='completed')checkState(result.snapshot.state as Combatant[]);
 return {status:result.status,state:result.snapshot.state as Combatant[],events:result.status==='completed'?result.receipt.events:[]};
}
{
 // Force Rain: one square, a burst, or shards that home in and ask for no save.
 const me=caster('Force Rain',4),near={...foe,x:me.x+4,y:me.y},beside={...foe,id:'beside',x:me.x+5,y:me.y},aim={x:near.x,y:near.y},hp=(r:ReturnType<typeof cast>)=>r.state.slice(1).map(c=>300-c.currentHp);
 const low={...near,saves:{fortitude:0,reflex:-5,will:0}};
 // Every die shows 1 and the save fails critically: 4d6, then 8d6, doubled.
 assert.deepEqual(hp(cast(me,[low,beside],aim,0,1)),[8,0],'one square alone');
 assert.equal(hp(cast(me,[low,beside],aim,0,2))[0],16);
 assert.ok(hp(cast(me,[low,beside],aim,0,2))[1]>0,'the burst takes in both');
 const shards=cast(me,[{...near,saves:{fortitude:0,reflex:90,will:0}},beside],aim,0.99,3);
 assert.deepEqual(hp(shards),[20,20],'20 whatever the save would have been');
 assert.ok(!shards.events.some(e=>e.type==='check.degree'),'and nobody rolls one');
 assert.equal(shards.state[0].actionsRemaining,0);
 assert.deepEqual(hp(cast(caster('Force Rain',6),[near,beside],aim,0,3)),[30,30],'5 more for each rank');
 assert.deepEqual(hp(cast(me,[{...near,resistances:[{type:'force',value:5}]},beside],aim,0,3)),[15,20]);
}
{
 // Haste: one ally, or six from rank 7, with an extra action each round only to Strike or Stride.
 const allies=Array.from({length:7},(_,i):Combatant=>({...spellHero,id:'ally-'+i,sourceCharacterId:'ally-'+i,x:spellHero.x+1+i%3,y:spellHero.y+1+Math.floor(i/3),conditions:[],spellcasters:[]})),ids=allies.map(a=>a.id);
 const one=cast(caster('Haste',3),allies,ids.slice(0,1),.5);
 assert.equal(one.status,'completed');assert.deepEqual([...liveQuickenedActions(one.state[1].conditions)??[]].sort(),['stride','strike']);
 assert.equal(one.state[1].conditions.find(c=>c.name==='Quickened')?.durationRounds,10);
 assert.notEqual(cast(caster('Haste',3),allies,ids.slice(0,2),.5).status,'completed','one creature below rank 7');
 const many=cast(caster('Haste',7),allies,ids.slice(0,6),.5);
 assert.equal(many.state.filter(c=>c.conditions.some(k=>k.name==='Quickened')).length,6);
 assert.notEqual(cast(caster('Haste',7),allies,ids,.5).status,'completed','seven are too many');
}
{
 // Vision of Death: whom it takes to 0 Hit Points is killed outright, not dying.
 const me=caster('Vision of Death',4,'occult'),hero:Combatant={...foe,x:me.x+1,y:me.y,currentHp:5,saves:{fortitude:0,reflex:0,will:-5}};
 const dead=cast(me,[hero],[hero.id],0).state[1];
 assert.equal(dead.currentHp,0);assert.equal(dead.defeated,true);assert.ok(!dead.conditions.some(c=>c.name==='Dying'));
 const left=cast(me,[{...hero,currentHp:300}],[hero.id],0).state[1];
 assert.equal(left.conditions.find(c=>c.name==='Frightened')?.value,4);assert.ok(left.conditions.some(c=>c.name==='Fleeing'));
}
{
 // Floating Flame: burns the square it appears in, then whoever it passes, each creature once in a round.
 const me={...caster('Floating Flame',2),x:0,y:0},at=(id:string,x:number,y:number):Combatant=>({...foe,id,x,y,zFt:0});
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:20,gridHeight:20},tileMap:new Map(),nowSeconds:0};
 const people=[me,at('first',4,4),at('between',5,4),at('end',6,4),at('beside',5,6)],option=buildCastOptions(me)[0];
 const request=compiledAreaSpellRequest('flame',{actorId:me.id,optionKey:option.key,rank:2,actionCost:2},{x:4,y:4},people,option.spell,geometry)!;
 const thrown=executeCompiledEffectSpell(initialCombatantSnapshot(people),request,0,geometry,{next:()=>0});
 assert.equal(thrown.status,'completed',JSON.stringify(thrown));
 const lost=(state:readonly Combatant[])=>state.slice(1).map(c=>300-c.currentHp);
 // 3d6 on ones, doubled by the critical failure.
 assert.deepEqual(lost(thrown.snapshot.state),[6,0,0,0],'only the square it appears in');
 const zone=sustainableTerrain(thrown.snapshot.state,geometry.encounter,me.id)[0];
 type Shot=typeof thrown.snapshot;
 const sustain=(snap:Shot,to:{x:number;y:number},round=1,tileMap:Map<string,any>=geometry.tileMap)=>{
  const fresh={...snap,state:snap.state.map(c=>c.id===me.id?{...c,actionsRemaining:3}:c)} as Shot;
  const ground={encounter:geometry.encounter,tileMap,nowSeconds:6*(round-1),strike:{...geometry,tileMap,turnOwnerId:me.id,round,nowSeconds:6*(round-1)}} as never;
  return dispatchCombatAction(fresh,sustainTerrainRequest('fly-'+snap.revision+'-'+to.x+'-'+to.y,me.id,zone.id,{to,asks:true}),fresh.revision,ground,{next:()=>0});
 };
 const done=(r:ReturnType<typeof sustain>)=>r.route.route==='resolver'&&r.route.result.status==='completed';
 const flown=sustain(thrown.snapshot as Shot,{x:6,y:4});
 assert.ok(done(flown),JSON.stringify(flown.route));
 assert.deepEqual(lost(flown.snapshot.state),[6,6,6,0],'whoever it passes burns; whom the cast burned is spared this round');
 const back=sustain(flown.snapshot as Shot,{x:4,y:4});
 assert.ok(done(back),'it flies again in the same round');assert.deepEqual(lost(back.snapshot.state),[6,6,6,0],'but burns nobody twice');
 const later=sustain(flown.snapshot as Shot,{x:4,y:4},2);
 assert.deepEqual(lost(later.snapshot.state),[12,12,12,0],'in the next round it burns them again');
 assert.ok(!done(sustain(thrown.snapshot as Shot,{x:7,y:4})),'no further than 10 feet');
 assert.ok(!done(sustain(thrown.snapshot as Shot,{x:6,y:4},1,new Map([3,4,5].map(y=>['5,'+y,{x:5,y,terrain:'wall'}] as const)))),'not through a wall');
}
{
 // Thunderstrike: whoever wears metal or is made of it saves at -1, and is Clumsy if it gets through.
 const me=caster('Thunderstrike',1),near={...foe,x:me.x+4,y:me.y},clumsy=(c:Combatant,die:number)=>{const [,hit]=cast(me,[c],[c.id],die).state;return [300-hit.currentHp>0,hit.conditions.find(k=>k.name==='Clumsy')?.value??0];};
 const plated=Object.keys(creatureSourceFacts).find(id=>creatureSourceFacts[id].metal)!;
 assert.deepEqual(clumsy(near,0),[true,0]);
 for(const metal of [{traits:['metal']},{recallCreatureId:plated}])assert.deepEqual(clumsy({...near,...metal},0),[true,1],JSON.stringify(metal));
 assert.deepEqual(clumsy({...near,traits:['metal'],immunities:['electricity','sonic']},0),[false,0],'not damaged, not Clumsy');
 assert.deepEqual(clumsy({...near,traits:['metal'],immunities:['electricity']},0.5),[true,1]);
 // A roll that just makes the DC of 20 fails by one in metal.
 const dc=me.spellcasters![0].spellDC,even={...near,saves:{fortitude:0,reflex:dc-11,will:0}};
 const degree=(c:Combatant)=>cast(me,[c],[c.id],.5).events.find(e=>e.type==='check.degree')?.data.degree;
 assert.equal(degree(even),'success');assert.equal(degree({...even,traits:['metal']}),'failure');
}
