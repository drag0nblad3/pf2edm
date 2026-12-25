// Spells that leave an affliction, played over several turns: the cast's own
// save starts it, and the turn boundary, Retch and the campaign's clock go on.
import assert from 'node:assert/strict';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {persistentAfflictionIssue} from '../src/lib/rules/integration/afflictionConditions';
import {settleRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
import {reconcileConditionDependencies} from '../src/lib/rules/integration/conditionDependencies';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';
import {person} from '../scripts/fuzz-reaction-entries';

const encounter={id:'pox',name:'Pox',gridWidth:40,gridHeight:20,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,start=36000;
const die=(face:number,sides=20)=>({next:()=>(face-.5)/sides});
function table(name:string,rank:number,foe:Partial<Combatant>={}):Combatant[]{
 const spell=resolveSpellEntry(name,rank,'arcane',rank*2)!;
 assert.equal(spell.manualOnly,false,name);
 return [person({id:'caster',side:'pc',level:rank*2,x:5,y:5,actionsRemaining:3,freeHands:2,initiative:20,currentHp:500,maxHp:500,spellcasters:[{name:'Wizard',tradition:'arcane',castingType:'spontaneous',ability:'int',attackBonus:15,spellDC:25,slotsMax:{[rank]:4},slotsUsed:{},spells:[spell]} as unknown as SpellcasterProfile]}),
  person({id:'foe',name:'foe',side:'enemy',level:1,x:6,y:5,actionsRemaining:3,initiative:10,currentHp:500,maxHp:500,saves:{fortitude:0,reflex:0,will:0},...foe})];
}
function cast(state:readonly Combatant[],name:string,face:number,round=1){
 const me=state[0],option=buildCastOptions(me).find(o=>o.spell.name===name)!,spell=option.spell,selection={actorId:me.id,optionKey:option.key,rank:option.defaultRank??spell.rank,actionCost:2 as const},shot=initialCombatantSnapshot([...state]);
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round,turnOwnerId:me.id,nowSeconds:start+(round-1)*6,defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry,id='cast-'+name+round;
 const request=spell.targetType==='aoeBurst'?compiledAreaSpellRequest(id,selection,{x:16,y:5},state,spell,g):compiledEffectSpellRequest(id,selection,['foe']);
 const result=executeCompiledEffectSpell(shot,request!,shot.revision,g,die(face),spell);
 assert.equal(result.status,'completed',name+JSON.stringify('issues' in result?result.issues:''));
 return result.snapshot.state as Combatant[];
}
/** The turn passes from one to the other; a round is both. */
function endTurn(state:readonly Combatant[],actorId:string,round:number,face:number){
 const shot=initialCombatantSnapshot([...state]),result=executeEndTurn(shot,endTurnRequest('end-'+actorId+round,actorId),{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],turnOwnerId:actorId,round,encounterStartSeconds:start,encounterId:encounter.id} as never,shot.revision,die(face));
 assert.equal(result.status,'completed',JSON.stringify('issues' in result?result.issues:''));
 return {state:result.snapshot.state as Combatant[],events:result.status==='completed'?result.receipt.events:[]};
}
const foeOf=(state:readonly Combatant[])=>state.find(c=>c.id==='foe')!,stage=(c:Combatant)=>c.conditions.find(x=>x.affliction)?.affliction!.occurrence.lifecycle.stage;
const worst=(c:Combatant,name:string)=>Math.max(0,...c.conditions.filter(x=>x.name===name).map(x=>x.value??1));
function round(state:readonly Combatant[],n:number,face:number){const mine=endTurn(state,'caster',n,face),theirs=endTurn(mine.state,'foe',n,face);return {state:theirs.state,events:[...mine.events,...theirs.events]};}

export function spellAfflictionCases(){
 // Goblin Pox goes through its stages in the fight. Only its last one can't be retched away.
 let state=cast(table('Goblin Pox',1),'Goblin Pox',10);
 assert.deepEqual([stage(foeOf(state)),worst(foeOf(state),'Sickened'),worst(foeOf(state),'Slowed')],[2,1,1]);
 assert.equal(worst({...foeOf(state),conditions:settleRetch(foeOf(state),20)!.conditions},'Sickened'),0);
 const worse=round(state,1,10);state=worse.state;
 assert.deepEqual([stage(foeOf(state)),worst(foeOf(state),'Slowed')],[3,0]);
 assert.ok(worse.events.some(e=>e.data.label==='Disease save'));
 const held=settleRetch(foeOf(state),20)!;
 assert.deepEqual([held.remaining,persistentAfflictionIssue(held.conditions,'foe')],[1,undefined]);
 assert.equal(settleRetch({...foeOf(state),conditions:held.conditions},20),null);
 // The last stage lasts a day, so the next round asks for nothing, and a second case of it changes nothing.
 state=round(state,2,1).state;
 assert.equal(stage(foeOf(state)),3);
 const twice=cast(state.map((c,i)=>i?c:{...c,actionsRemaining:3}),'Goblin Pox',10,3);
 assert.deepEqual(foeOf(twice).conditions,foeOf(state).conditions);
 // It is a saved encounter's record like any other.
 assert.equal(persistentAfflictionIssue(JSON.parse(JSON.stringify(foeOf(state).conditions)),'foe'),undefined);

 // Goblins don't catch it, and neither does a goblin character's own kind.
 for(const kin of [{traits:['goblin','humanoid']},{side:'enemy' as const,playerAncestry:'Goblin',playerHeritage:'Charhide Goblin'}])assert.equal(foeOf(cast(table('Goblin Pox',1,kin),'Goblin Pox',10)).conditions.length,0);

 // Blister Pox: sickened can't end while the bleeding goes on.
 state=cast(table('Blister Bomb',3,{x:16}),'Blister Bomb',2);
 const sore=foeOf(state),once=settleRetch(sore,20)!,retched=settleRetch({...sore,conditions:once.conditions},20)!;
 assert.deepEqual([stage(sore),worst(sore,'Sickened'),sore.conditions.find(c=>c.name==='Persistent Damage')?.damageFormula],[2,2,'1d6']);
 assert.deepEqual([once.remaining,retched.remaining,settleRetch({...sore,conditions:retched.conditions},20)],[1,1,null]);
 const stopped=reconcileConditionDependencies(retched.conditions.filter(c=>c.name!=='Persistent Damage'));
 assert.equal(worst({...sore,conditions:stopped},'Sickened'),0);
 assert.equal(persistentAfflictionIssue(stopped,'foe'),undefined);
 // A worse stage's bleeding takes over the milder one's.
 state=round(state,1,6).state;
 assert.equal(stage(foeOf(state)),4);
 assert.deepEqual(foeOf(state).conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageFormula),['2d6']);
 // A critical success keeps it away for a week, and no longer.
 const safe=cast(table('Blister Bomb',3,{x:16,saves:{fortitude:40,reflex:0,will:0}}),'Blister Bomb',10).map((c,i)=>i?{...c,saves:{fortitude:-20,reflex:0,will:0}}:{...c,actionsRemaining:3});
 assert.equal(stage(foeOf(cast(safe,'Blister Bomb',10,2))),undefined);
 assert.equal(stage(foeOf(cast(safe,'Blister Bomb',10,2+604800/6))),2);

 // Blinding Poison: four rounds at most. The last stage's blindness goes on for a minute.
 state=cast(table('Blinding Bottle',5,{x:16,level:12}),'Blinding Bottle',10);
 // Its spell doesn't have the incapacitation trait, but the poison's later saves do.
 assert.equal(stage(foeOf(state)),2);
 for(const n of [1,2,3,4]){
  const before=foeOf(state).currentHp;state=round(state,n,10).state;
  const now=foeOf(state);
  if(n<4){assert.equal(stage(now),Math.min(4,2+n));assert.ok(now.currentHp<before);assert.equal(worst(now,'Blinded'),1);}
  else assert.deepEqual([stage(now),now.conditions.some(c=>c.name==='Blinded'&&!c.afflictionGrant&&c.durationRounds!>0)],[undefined,true]);
 }
 // Spider Sting's own damage comes with every result; only a success ends there.
 for(const [face,lost,at] of [[20,1,undefined],[1,2,2]] as const){
  const stung=foeOf(cast(table('Spider Sting',1,{saves:{fortitude:face===20?40:0,reflex:0,will:0}}),'Spider Sting',face));
  assert.equal(stage(stung),at);assert.ok(500-stung.currentHp>=lost);
 }
 console.log('Spells with afflictions: passed');
}
