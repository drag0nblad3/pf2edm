// Spells whose area stays, the way the board has them: drawn by name, offered to
// Sustain once a round, met by a push as well as a walk, and restored exactly.
import assert from 'node:assert/strict';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildBoardEffectAreas} from '../src/lib/rules/integration/boardEffectPreview';
import {settleForcedTerrainContacts} from '../src/lib/rules/integration/forcedTerrainContacts';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {getConditionValue} from '../src/lib/rules/combat/conditionState';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {terrainConcealmentZones,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {sustainableTerrain,sustainTerrainRequest,type SustainChoice} from '../src/lib/rules/integration/terrainSustain';
import {aimAreaAbility,type AreaAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {person} from '../scripts/fuzz-reaction-entries';
import {presentSpellReceipt} from '../src/components/presentSpellReceipt';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';

export function spellAreaBoardCases(){
 const encounter={id:'areas',name:'Areas',gridWidth:40,gridHeight:20,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'caster',defensiveWindows:true,outcomeWindows:true,nowSeconds:600};
 const cast=(name:string,rank:number,tradition:'arcane'|'primal'|'divine'|'focus',foe:Partial<Combatant>={},choice?:string)=>{
  const focus=tradition==='focus',spell=resolveSpellEntry(name,rank,tradition,rank*2-1,focus)!;
  assert.equal(spell.manualOnly,false,name);
  const caster=person({id:'caster',name:'Kyra',side:'pc',level:rank*2-1,x:2,y:10,actionsRemaining:3,freeHands:2,focusPointsCurrent:focus?1:0,focusPointsMax:focus?1:0,focusSpells:focus?[spell]:[],
   spellcasters:[{name:'Test',tradition:focus?'arcane':tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:30,slotsMax:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]} as unknown as SpellcasterProfile]} as Partial<Combatant>);
  const people=[caster,person({id:'foe',name:'Foe',side:'enemy',level:1,x:20,y:10,currentHp:500,maxHp:500,saves:{fortitude:0,reflex:0,will:0},...foe} as Partial<Combatant>)],option=buildCastOptions(caster).find(o=>o.spell.name===name)!,start=initialCombatantSnapshot(people);
  const request=compiledAreaSpellRequest('cast',{actorId:'caster',optionKey:option.key,rank,actionCost:Number(spell.actions) as 2,...(choice?{programChoice:choice}:{})},{x:14,y:10},people,option.spell,strike as never)!;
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
 // The map aims a move the way the Sustain settles it: the spot, who is caught, and why a spot won't do.
 const ready=(state:readonly Combatant[])=>state.map(c=>c.temporaryTerrain?.[0].sustain?{...c,actionsRemaining:3,temporaryTerrain:c.temporaryTerrain.map(z=>({...z,sustain:{remainingEnds:1 as const,spent:false}}))}:c);
 const aimed=(state:readonly Combatant[],at:{x:number;y:number}|undefined,asks?:true)=>aimAreaAbility(state,state[0],{kind:'moved-area',grantId:state[0].temporaryTerrain![0].id,...(asks?{asks}:{})} as AreaAbility,{aim:at},strike as never)!;
 const sustain=(state:readonly Combatant[],choice:SustainChoice)=>dispatchCombatAction(initialCombatantSnapshot(state as Combatant[]),sustainTerrainRequest('move','caster',state[0].temporaryTerrain![0].id,choice),0,{encounter,tileMap,nowSeconds:600,strike} as never,{next:()=>.4} as never);
 const choir=ready(cast('Phantom Orchestra',6,'arcane',{x:30}).state as Combatant[]);
 assert.equal(aimed(choir,undefined).issue,'Tap a square to aim');
 assert.match(aimed(choir,{x:39,y:10}).issue!,/within 120 ft of you/);
 const struck=aimed(choir,{x:25,y:10});
 assert.deepEqual(struck.targetIds,[]);assert.equal(struck.cells!.size,12);
 assert.deepEqual(aimed(choir,{x:26,y:10}).targetIds,[]);
 const near=ready(cast('Phantom Orchestra',6,'arcane',{x:25}).state as Combatant[]),caught=aimed(near,{x:25,y:10});
 assert.equal(caught.label,'Move Phantom Orchestra');assert.deepEqual(caught.targetIds,['foe']);assert.deepEqual(caught.sustain?.choice,{to:{x:25,y:10},asks:true});
 const played=sustain(near,caught.sustain!.choice).snapshot.state as Combatant[];
 assert.ok(played[1].currentHp<500);assert.deepEqual(played[0].temporaryTerrain![0].place,{x:25,y:10});assert.deepEqual(sustainableTerrain(played,encounter,'caster'),[]);
 // Freezing Rain freezes only when its caster wants it to, and drifts 20 feet at most.
 const rain=ready(cast('Freezing Rain',5,'primal').state as Combatant[]);
 assert.equal(aimed(rain,{x:19,y:10}).issue,'It can move up to 20 ft');
 assert.deepEqual(aimed(rain,{x:18,y:10}).targetIds,[]);assert.deepEqual(aimed(rain,{x:18,y:10},true).targetIds,['foe']);
 assert.equal((sustain(rain,aimed(rain,{x:18,y:10}).sustain!.choice).snapshot.state as Combatant[])[1].currentHp,500);
 assert.ok((sustain(rain,aimed(rain,{x:18,y:10},true).sustain!.choice).snapshot.state as Combatant[])[1].currentHp<500);
 // Circle of Weakness is Sustained where it is, already in the round it is cast, once; the weakness chosen is the one it makes.
 const ring=cast('Circle of Weakness',5,'focus',{x:14} as never,'cold'),circled=ring.state as Combatant[],asked=sustain(circled,{});
 assert.deepEqual(draws(circled),['Circle of Weakness · Sustain']);assert.equal(sustainableTerrain(circled,encounter,'caster').length,1);
 assert.deepEqual([...new Set(circled[1].compiledEffects!.damageDefenses!.map(m=>m.member.damageType))],['cold']);
 const twice=asked.snapshot.state as Combatant[];
 assert.ok(twice[1].compiledEffects!.damageDefenses!.length>circled[1].compiledEffects!.damageDefenses!.length);assert.deepEqual(sustainableTerrain(twice,encounter,'caster'),[]);
 validateCombatTerrainHistory(circled,ring.receipts,encounter);
 assert.throws(()=>validateCombatTerrainHistory(circled.map(c=>c.temporaryTerrain?{...c,temporaryTerrain:c.temporaryTerrain.map(z=>({...z,contact:{...z.contact!,choice:'fire'}}))}:c),ring.receipts,encounter));
 // Fiendish Rift waits for the next round. Its hold is the spell's: the caster may walk off, and the held creature may not.
 const rift=cast('Fiendish Rift',7,'divine',{x:14,traits:['humanoid','holy']} as never).state as Combatant[];
 assert.deepEqual(sustainableTerrain(rift,encounter,'caster'),[]);assert.equal(rift[1].conditions.map(c=>c.name).join(),'Restrained');
 assert.equal(rift[1].conditions[0].spellDC,30);
 // Frozen Fog keeps going by itself; it can already drift in the round it is cast, and a saved fight holds that move.
 const fogged=cast('Frozen Fog',6,'primal'),fog=fogged.state as Combatant[],drift=aimed(fog,{x:16,y:10});
 assert.deepEqual(drift.sustain?.choice,{to:{x:16,y:10}});
 const moved=dispatchCombatAction(fogged,sustainTerrainRequest('drift','caster',fog[0].temporaryTerrain![0].id,drift.sustain!.choice),fogged.revision,{encounter,tileMap,nowSeconds:600,strike} as never,{next:()=>.4} as never).snapshot;
 const now=moved.state as Combatant[];
 assert.deepEqual(now[0].temporaryTerrain![0].place,{x:16,y:10,used:true});assert.equal(aimed(now,{x:16,y:10}),undefined);
 validateCombatTerrainHistory(now,moved.receipts,encounter);
 assert.throws(()=>validateCombatTerrainHistory(fog,moved.receipts,encounter));
 assert.throws(()=>validateCombatTerrainHistory(now.map(c=>c.temporaryTerrain?{...c,temporaryTerrain:c.temporaryTerrain.map(z=>({...z,place:{x:17,y:10,used:true as const}}))}:c),moved.receipts,encounter));
 // The log names what a cast left on someone, held by the ground or not.
 const gripped=cast('Grasping Earth',4,'primal',{x:14}),lines:string[]=[],ignore=()=>{};
 presentSpellReceipt(gripped.receipts.at(-1)!,(gripped.state as Combatant[])[0],gripped.state as Combatant[],{pushLog:e=>lines.push(e.detail??''),spawnFloat:ignore,spawnVfx:ignore,spawnSaveOverlay:ignore,spawnDefenseOverlay:ignore,spawnImmunityOverlay:ignore,focusActionAndReturn:ignore,showResultBanner:ignore});
 assert.match(lines[0],/^Foe: .*(Grabbed|Restrained)$/);
}
