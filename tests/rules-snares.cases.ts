import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import {person} from '../scripts/fuzz-reaction-entries';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {ordinaryAthleticsRequest} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {enemyEscapeRequest} from '../src/lib/rules/integration/enemyEscape';
import {compiledSnareStock} from '../src/lib/rules/effects/compiledSnares';
import {validateCombatTerrainHistory,terrainConcealmentZones} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {computeSquareLightLevel,getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {combatConditionCandidates} from '../src/lib/rules/integration/combatConditionModifiers';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {applySprungSnare,expireSnares,setSnareIssue,setSnareRequest,validateSnareHistory,type PlacedSnare} from '../src/lib/rules/integration/snares';

const SPIKE='equipment:3V2U720YhW2nyGVx',HOBBLING='equipment:0lhh2l4kh3QrwYH9',HOOK='equipment:j9G3tnrKQ1N1dLzN',SPITTER='equipment:1Cj3rG1ugNPcWaPA';
const encounter={id:'yard',name:'Yard',gridWidth:12,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
const board=(turnOwnerId:string)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,nowSeconds:0},movementConsequences:{turnOwnerId,encounterLevel:1}}) as unknown as GroundGeometry;
const at=(sourceId:string,dc:number,x=5,y=4):PlacedSnare=>({id:'placed',sourceId,encounterId:'yard',x,y,elevationFt:0,dc});
const crafter=(over:Partial<Combatant>={})=>person({id:'crafter',side:'pc',x:3,y:4,feats:[{level:1,name:'Quick Snares'}],skills:{athletics:20},...over} as Partial<Combatant>);
const foe=(over:Partial<Combatant>={})=>person({id:'foe',side:'enemy',x:4,y:4,saves:{fortitude:-20,reflex:-20,will:-20},...over});
const done=(r:ReturnType<typeof dispatchCombatAction>)=>{assert.ok(r.route.route==='resolver'&&['completed','disrupted'].includes(r.route.result.status),JSON.stringify(r.route.route==='resolver'&&r.route.result.status==='rejected'?r.route.result.issues:r.route).slice(0,400));return r.snapshot;};
const of=(s:{state:readonly Combatant[]},id:string)=>s.state.find(c=>c.id===id)!;

// A creature pushed into a snare springs it, square by square, and the push is replayed from its receipt.
{
 const shove=(snares:PlacedSnare[],roll=.9)=>done(dispatchCombatAction(initialCombatantSnapshot([crafter({snares}),foe()]),ordinaryAthleticsRequest('push','crafter','foe','shove'),0,board('crafter'),{next:()=>roll}));
 const pushed=shove([at(SPIKE,17)]),plain=shove([]);
 assert.equal(of(pushed,'foe').x,of(plain,'foe').x);
 assert.ok(of(pushed,'foe').x>=5);
 assert.ok(of(pushed,'foe').currentHp<999,'the spikes hurt it');
 assert.equal(of(pushed,'crafter').snares,undefined,'and are used up');
 assert.equal(of(plain,'foe').currentHp,999);
 assert.ok(pushed.receipts.at(-1)!.events.some(e=>e.type==='check.degree'&&e.targetIds.includes('foe')&&e.data.dc===17));
 assert.equal(of(shove([at(SPIKE,17,5,5)]),'foe').currentHp,999,'a snare beside the path stays put');
}
// The hobbled creature moves slower until it Escapes, and so does one held by a hook.
for(const [source,dc,held] of [[HOBBLING,20,false],[HOOK,29,true]] as const){
 const walked=done(dispatchCombatAction(initialCombatantSnapshot([crafter({x:9,snares:[at(source,dc)]}),foe()]),moveRequest('walk','foe','stride',5,4),0,board('foe'),{next:()=>.3}));
 const caught=of(walked,'foe'),cells=(c:Combatant)=>computeReachableCells({...c,actionsRemaining:3},encounter,tileMap,[...walked.state],'stride').size;
 const bound=caught.conditions.find(c=>c.escapeBound)!;
 assert.equal(bound.name,held?'Immobilized':'Escape-bound Speed Penalty');
 assert.equal(bound.speedPenaltyType,held?undefined:'status');
 assert.ok(held?cells(caught)===0:cells(caught)<cells(foe({x:5}))&&cells(caught)>0,source);
 const free=done(dispatchCombatAction(initialCombatantSnapshot([crafter({x:9}),{...caught,actionsRemaining:3,skills:{athletics:40}} as Combatant]),enemyEscapeRequest('escape','foe'),0,board('foe'),{next:()=>.95}));
 assert.ok(!of(free,'foe').conditions.some(c=>c.escapeBound),'escaped '+source);
}
// The side that set a snare walks around it unless the player picks or draws that square.
{
 const cells=(side:Combatant['side'],source:string,path?:readonly string[])=>{const walker=person({id:'walker',side,x:4,y:4,speedFt:10});return computeReachableCells(walker,encounter,tileMap,[crafter({x:0,y:0,snares:[at(source,17)]}),walker],'stride',undefined,false,path);};
 assert.ok(!cells('pc',SPIKE).get('6,4'),'10 feet straight ahead runs through it');
 assert.ok(cells('pc',SPIKE).get('5,4'),'the square itself can still be chosen');
 assert.ok(cells('pc',SPIKE,['4,4','5,4','6,4']).get('6,4'),'and a drawn route crosses it');
 assert.ok(cells('enemy',SPIKE).get('6,4'),'an enemy does not know');
 assert.ok(!cells('pc',SPITTER).get('6,3'),'a snare that reacts to neighbors is given room');
}
// What setting one needs, and what a saved fight may hold.
{
 const stock=compiledSnareStock(lookupEquipment(SPIKE),'spikes',2)!,g=board('crafter').strike!,issue=(over:Partial<Combatant>,x=3,y=5)=>setSnareIssue([crafter({consumables:[stock],...over}),foe()],'crafter','spikes',x,y,g);
 assert.equal(issue({}),undefined);
 assert.match(issue({feats:[]})!,/1 minute/);
 assert.match(issue({},4,4)!,/occupied/);
 assert.match(issue({},6,6)!,/next to you/);
 assert.match(issue({snares:[at(SPIKE,17,3,5)]})!,/already a snare/);
 assert.match(issue({mountedOnId:'horse'})!,/acting character/);
 const actor=crafter({consumables:[stock]}),set=done(dispatchCombatAction(initialCombatantSnapshot([actor,foe()]),setSnareRequest('set',actor,'spikes',3,5),0,board('crafter'),{next:()=>.5}));
 validateSnareHistory(set.state,set.receipts);
 const forged=(snares:PlacedSnare[])=>()=>validateSnareHistory(set.state.map(c=>c.id==='crafter'?{...c,snares}:c),set.receipts),real=of(set,'crafter').snares![0];
 assert.throws(forged([{...real,dc:50}]),/never set/);
 assert.throws(forged([real,{...real,id:'second'}]),/never set/);
 assert.throws(()=>validateSnareHistory(set.state.map(c=>({...c,snares:c.id==='foe'?[real]:undefined})),set.receipts),/never set/);
 // The recorded result has to follow from the recorded dice.
 const walked=done(dispatchCombatAction(set,moveRequest('walk','foe','stride',3,5),set.revision,board('foe'),{next:()=>.3})),change=walked.receipts.at(-1)!.changes.find(c=>c.type==='snare.sprung')!;
 validateSnareHistory(walked.state,walked.receipts);
 const before=set.state.map(c=>c.id==='foe'?{...c,x:3,y:5}:c),replay=(data:object)=>applySprungSnare(before,{...change,data:{...change.data,...data}},board('foe').strike!);
 assert.equal(of({state:replay({})},'foe').currentHp,of(walked,'foe').currentHp);
 assert.throws(()=>replay({hits:[]}),/differs/);
 assert.throws(()=>replay({dice:[]}),/die/);
 assert.throws(()=>replay({from:{x:3,y:5,zFt:0}}),/Unbound/);
}

// Snares that do more than a save (2026-12-24).
const HAMPERING='equipment:Km4lSOsyrip5q6iD',SPINES='equipment:9Kk6P7idLGRhZJ2q',BITING='equipment:9EZb1hmSKOGrU4Cf',GRASPING='equipment:TFnr9Gq7VXPJu0GQ',DEADWEIGHT='equipment:craWRj7jI2mLs1Ok',CLOAK='equipment:zCQE3SMDejlGWZKw',STALKER='equipment:s9dtRS2SRTqzGdOF',CANISTER='equipment:kF761P3ibBIFmLm9',PUDDLE='equipment:T1iRa7JuHAKqQNjd';
const walkInto=(snare:PlacedSnare,over:Partial<Combatant>={},x=5,roll=.3,others:Combatant[]=[])=>done(dispatchCombatAction(initialCombatantSnapshot([crafter({x:0,y:0,snares:[snare]}),foe(over),...others]),moveRequest('walk','foe','stride',x,4),0,board('foe'),{next:()=>roll}));
{
 // Hampering ground costs a creature the square it entered and every one after it.
 const slow=walkInto({...at(HAMPERING,0),toward:[1,1]},{speedFt:20},8);
 assert.equal(of(slow,'foe').x,6,'20 feet: 10 into the snare, 10 to the next square, nothing left');
 assert.equal(of(walkInto({...at(HAMPERING,0),toward:[-1,1]},{speedFt:20},8),'foe').x,7,'ground behind it costs only the square it entered');
 validateCombatTerrainHistory(slow.state,slow.receipts,encounter);
 assert.throws(()=>validateCombatTerrainHistory(slow.state.map(c=>({...c,temporaryTerrain:c.temporaryTerrain?.map(z=>({...z,cells:z.cells.slice(1)}))})),slow.receipts,encounter));
 // The same ground laid by a push is known from the push's own receipt.
 const pushed=done(dispatchCombatAction(initialCombatantSnapshot([crafter({snares:[{...at(HAMPERING,0),toward:[1,1]}]}),foe()]),ordinaryAthleticsRequest('push','crafter','foe','shove'),0,board('crafter'),{next:()=>.9}));
 assert.equal(of(pushed,'crafter').temporaryTerrain?.length,1);
 validateCombatTerrainHistory(pushed.state,pushed.receipts,encounter);
}
{
 // Spines strike again when a creature ends its turn on them, and when another enters.
 const strong={saves:{fortitude:-20,reflex:-20,will:-20},currentHp:999,maxHp:999},first=walkInto(at(SPINES,31),strong),stays=of(first,'crafter').snares![0];
 assert.equal(stays.untilSeconds,60);
 const ended=executeEndTurn(first,endTurnRequest('end','foe'),{turnOwnerId:'foe',round:1,encounterStartSeconds:0,encounterId:'yard',auraGeometry:board('foe').strike!,sizeGeometry:{encounter,tileMap}} as unknown as Parameters<typeof executeEndTurn>[2],first.revision,{next:()=>.3});
 assert.equal(ended.status,'completed',JSON.stringify(ended).slice(0,600));
 assert.ok(ended.snapshot.receipts.at(-1)!.events.some(e=>e.data.label==='Bleeding Spines Snare'&&e.type==='check.degree'),'saves again at the end of its turn');
 assert.ok(of(ended.snapshot,'crafter').snares?.length,'and they stay for a minute');
 assert.ok(!expireSnares([...ended.snapshot.state],60).some(c=>c.snares));
}
{
 const bitten=of(walkInto(at(BITING,60)),'foe'),reach=(c:Combatant)=>computeReachableCells({...c,actionsRemaining:3},encounter,tileMap,[c],'stride').size;
 const healed=applyCombatHealing([bitten],'foe',1).state[0];
 assert.ok(reach(bitten)<reach(healed)&&!healed.conditions.some(c=>c.endsWhenHealed),'one Hit Point ends the limp');
 const free=(c:Combatant)=>done(dispatchCombatAction(initialCombatantSnapshot([crafter({x:9}),{...c,actionsRemaining:3,skills:{athletics:60}} as Combatant]),enemyEscapeRequest('escape','foe'),0,board('foe'),{next:()=>.95}));
 const held=of(walkInto(at(GRASPING,-4)),'foe');
 assert.deepEqual(held.conditions.filter(c=>c.escapeBound).map(c=>c.name).sort(),['Escape-bound Speed Penalty','Immobilized']);
 assert.ok(!of(free(held),'foe').conditions.some(c=>c.escapeBound),'one Escape ends both');
 const weighed=of(walkInto(at(DEADWEIGHT,60)),'foe'),attack=(c:Combatant)=>combatConditionCandidates(c,'attack-melee').reduce((n,m)=>n+m.value,0);
 assert.equal(attack(weighed),-2);
 assert.equal(attack(of(free(weighed),'foe')),0);
}
{
 // Darkness in one square, dim light around it, and nothing brighter where it was dark already.
 const dark=walkInto(at(CLOAK,0)),zones=terrainConcealmentZones(dark.state),light=(x:number,ambient='bright')=>computeSquareLightLevel(x,4,{...encounter,ambientLight:ambient} as CombatEncounterData,tileMap,[],zones);
 assert.deepEqual([light(5),light(6),light(7),light(6,'dark')],['dark','dim','bright','dark']);
 validateCombatTerrainHistory(dark.state,dark.receipts,encounter);
}
{
 const unseen={conditions:[{name:'Invisible' as const,value:1,sourceId:'spell',applicationId:'cast'}]},look=(c:Combatant)=>getTargetVisibilityState(person({id:'watcher',side:'pc',x:9,y:4}),c,encounter,tileMap,[],[]);
 assert.match(look(foe(unseen)).reason!,/Undetected/);
 assert.equal(look(of(walkInto(at(STALKER,12),unseen),'foe')).state,'concealed','caked in powder');
 assert.match(look(of(walkInto(at(STALKER,-10),{...unseen,saves:{fortitude:0,reflex:-15,will:0}}),'foe')).reason!,/is Hidden/);
}
{
 // Thrown caltrops wait for the next creature; a jet carries its victim into other snares.
 const thrown=walkInto({...at(CANISTER,0),toward:[1,0]}),lying=of(thrown,'crafter').snares!;
 assert.deepEqual(lying.map(s=>[s.x,s.y,s.dc]),[[6,4,14]]);
 const carried=done(dispatchCombatAction(initialCombatantSnapshot([crafter({x:0,y:0,snares:[{...at(PUDDLE,24),toward:[0,1]},{...at(SPIKE,17,5,5),id:'second'}]}),foe()]),moveRequest('walk','foe','stride',5,4),0,board('foe'),{next:()=>.3}));
 assert.ok(of(carried,'foe').y>4&&!of(carried,'crafter').snares,'the second snare goes off as well');
}
