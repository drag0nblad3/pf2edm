// Spells whose area stays, the way the board has them: drawn by name, offered to
// Sustain once a round, met by a push as well as a walk, and restored exactly.
import assert from 'node:assert/strict';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildBoardEffectAreas} from '../src/lib/rules/integration/boardEffectPreview';
import {settleForcedTerrainContacts} from '../src/lib/rules/integration/forcedTerrainContacts';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {getConditionValue} from '../src/lib/rules/combat/conditionState';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {terrainConcealmentZones,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {sustainableTerrain} from '../src/lib/rules/integration/terrainSustain';
import {person} from '../scripts/fuzz-reaction-entries';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';

export function spellAreaBoardCases(){
 const encounter={id:'areas',name:'Areas',gridWidth:40,gridHeight:20,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'caster',defensiveWindows:true,outcomeWindows:true,nowSeconds:600};
 const cast=(name:string,rank:number,tradition:'arcane'|'primal'|'focus',foe:Partial<Combatant>={})=>{
  const focus=tradition==='focus',spell=resolveSpellEntry(name,rank,tradition,rank*2-1,focus)!;
  assert.equal(spell.manualOnly,false,name);
  const caster=person({id:'caster',name:'Kyra',side:'pc',level:rank*2-1,x:2,y:10,actionsRemaining:3,freeHands:2,focusPointsCurrent:focus?1:0,focusPointsMax:focus?1:0,focusSpells:focus?[spell]:[],
   spellcasters:[{name:'Test',tradition:focus?'arcane':tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:30,slotsMax:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]} as unknown as SpellcasterProfile]} as Partial<Combatant>);
  const people=[caster,person({id:'foe',name:'Foe',side:'enemy',level:1,x:20,y:10,currentHp:500,maxHp:500,saves:{fortitude:0,reflex:0,will:0},...foe} as Partial<Combatant>)],option=buildCastOptions(caster).find(o=>o.spell.name===name)!,start=initialCombatantSnapshot(people);
  const request=compiledAreaSpellRequest('cast',{actorId:'caster',optionKey:option.key,rank,actionCost:Number(spell.actions) as 2},{x:14,y:10},people,option.spell,strike as never)!;
  const done=executeCompiledEffectSpell(start,request,start.revision,strike as never,{next:()=>.4},option.spell);
  assert.equal(done.status,'completed',name+JSON.stringify(done));
  return done.snapshot;
 };
 const draws=(state:readonly Combatant[])=>buildBoardEffectAreas(state,encounter,tileMap,terrainConcealmentZones(state)).map(a=>a.label);
 // Each area is drawn once, under its spell's name.
 for(const [name,rank,tradition,label] of [['Acid Storm',5,'arcane','Acid Storm'],['Rust Cloud',4,'arcane','Rust Cloud'],['Mist',2,'primal','Mist'],['Mud Pit',1,'arcane','Mud Pit'],['Conjured Clockwork',4,'focus','Conjured Clockwork · Sustain']] as const)
  assert.deepEqual(draws(cast(name,rank,tradition).state as Combatant[]),[label]);
 // A second Sustain in the round it was cast adds nothing, so it isn't offered.
 const clockwork=cast('Conjured Clockwork',4,'focus').state as Combatant[];
 assert.deepEqual(sustainableTerrain(clockwork,encounter,'caster'),[]);
 const next=clockwork.map(c=>c.temporaryTerrain?{...c,temporaryTerrain:c.temporaryTerrain.map(z=>({...z,sustain:{remainingEnds:1 as const,spent:false}}))}:c);
 assert.equal(sustainableTerrain(next,encounter,'caster').length,1);
 // A push into the area is entering it; a push past its edge is not, nor into one met only as a turn starts.
 const push=(name:string,rank:number,tradition:'arcane'|'primal',to:number[])=>settleForcedTerrainContacts(cast(name,rank,tradition).state as Combatant[],'foe',to.map((x,i)=>({x,y:10,zFt:0,cost:5*(i+1)})) as never,{encounter,tileMap,turnOwnerId:'caster',nowSeconds:600},sides=>Math.ceil(sides/2));
 const pushed=push('Petal Storm',4,'primal',[19,18,17,16]);
 assert.equal(pushed.hits.length,1);assert.equal(pushed.hits[0].check?.dc,30);assert.ok(pushed.state.find(c=>c.id==='foe')!.currentHp<500);
 assert.equal(push('Petal Storm',4,'primal',[19]).hits.length,0);
 assert.equal(push('Acid Storm',5,'arcane',[19,18,17,16]).hits.length,0);
 // A storm rains on those who fly through it, too: its hail as it is cast, its sleet as their turn ends.
 const later=(state:Combatant[],turns:number)=>{
  for(let i=0;i<turns;i++){
   const owner=state[i%2].id,done=executeEndTurn(initialCombatantSnapshot(state),endTurnRequest('end-'+i,owner),{turnOwnerId:owner,round:1+Math.floor(i/2),encounterId:encounter.id,encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,0,{next:()=>.4});
   assert.equal(done.status,'completed',JSON.stringify(done));state=done.snapshot.state as Combatant[];
  }
  return state;
 };
 const flier=later(cast('Ice Storm',8,'primal',{x:15,conditions:[{name:'Flying'}] as never}).state as Combatant[],1),hailed=flier[1].currentHp;
 assert.ok(hailed<500);assert.equal(later([flier[1],flier[0]],1)[0].currentHp,hailed-4);
 // What the fog leaves is held once for each turn, and only the worst counts.
 const chilled=later(cast('Frozen Fog',6,'primal',{x:15,saves:{fortitude:15,reflex:0,will:0}} as never).state as Combatant[],5)[1];
 assert.equal(chilled.compiledEffects!.modifiers.length,3);
 assert.equal(movementAllowanceFt(chilled,[chilled],'stride',undefined,5,600),chilled.speedFt-10);
 assert.equal(getConditionValue(chilled,'Clumsy'),1);
 // A saved fight restores the area only as it was cast.
 const saved=cast('Petal Storm',4,'primal'),state=saved.state as Combatant[];
 validateCombatTerrainHistory(state,saved.receipts,encounter);
 const altered=(edit:object)=>state.map(c=>c.temporaryTerrain?{...c,temporaryTerrain:c.temporaryTerrain.map(z=>({...z,...edit}))}:c);
 for(const edit of [{saveDC:40},{contact:{entry:'spells:ZW8ovbu1etdfMre3',rank:5}},{contact:{entry:state[0].temporaryTerrain![0].contact!.entry,rank:10}}])assert.throws(()=>validateCombatTerrainHistory(altered(edit),saved.receipts,encounter));
 assert.throws(()=>validateCombatTerrainHistory(state,[],encounter));
}
