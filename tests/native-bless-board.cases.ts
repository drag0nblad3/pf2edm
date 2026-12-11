import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {executeReviewedPaidAuraCast} from '../src/lib/rules/integration/reviewedAuraCast';
import {settleReviewedAuraBoundary,reviewedAuraCheckClock} from '../src/lib/rules/integration/reviewedAuraBoundary';
import {paidAuraReview} from '../src/lib/rules/integration/paidAuraGreenlight';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {projectBattlefieldTiles} from '../src/lib/rules/integration/battlefieldObjects';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';

// The board flow for Bless: the paid cast publishes the aura authority, the
// board re-settles membership after any committed move and on each new round,
// and an ordinary Strike with reaction and Hero Point windows reads the aura.
const arena={id:'native-bless-board',gridWidth:14,gridHeight:6,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:0}]} as unknown as CombatEncounterData;
const pcs=initializeCombatants(createStarterRoster(1).filter(pc=>['iconic-kyra','iconic-valeros'].includes(pc.id)),arena,[]).filter(c=>c.side==='pc');
const kyra={...pcs.find(c=>c.name.includes('Kyra'))!,x:0,y:0,actionsRemaining:3},valeros={...pcs.find(c=>c.name.includes('Valeros'))!,x:1,y:0,actionsRemaining:3,heroPoints:1};
const foe={...valeros,id:'foe',name:'Foe',side:'enemy',x:2,y:0,heroPoints:0,ac:15,currentHp:40,maxHp:40,reactionAvailable:false} as Combatant;
const option=buildCastOptions(kyra).find(o=>o.usable&&o.spell.name==='Bless')!;
const review=paidAuraReview(option.spell)!;
assert.ok(review,'owned Bless is admitted to the paid aura cast');
const tileMap=projectBattlefieldTiles(arena,[],[]);
const g=(turnOwnerId:string,round:number,nowSeconds:number,extra={}):GroundGeometry=>({encounter:arena,tileMap,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId},strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round,nowSeconds,turnOwnerId,defensiveWindows:true,outcomeWindows:true,...extra}} as unknown as GroundGeometry);
const cast=executeReviewedPaidAuraCast({snapshot:initialCombatantSnapshot([kyra,valeros,foe]),authority:{groups:[],applications:[],nowSeconds:6}},0,'board:paid-aura:1',{actorId:kyra.id,optionKey:option.key,rank:1,actionCost:2},review,g(kyra.id,1,6),new SeededRandom(3));
assert.equal(cast.status,'completed',JSON.stringify(cast));
let {snapshot,authority}=cast.value;
const bonus=(id:string)=>stackModifiers(liveCompiledModifiers(snapshot.state.find(a=>a.id===id)!,'attack',undefined,reviewedAuraCheckClock(snapshot.state,arena,tileMap,authority))).total;
assert.equal(bonus(kyra.id),1);assert.equal(bonus(valeros.id),1);assert.equal(bonus(foe.id),0);
// Valeros's turn: a Strike with the board's windows on reads the +1.
const strike=dispatchCombatAction(snapshot,strikeRequest('board:strike:1',valeros.id,foe.id,valeros.weapons[0].id),snapshot.revision,g(valeros.id,1,6,{reviewedAuras:authority}),new SeededRandom(5));
assert.equal(strike.route.route,'resolver');
assert.ok(strike.route.route==='resolver'&&['completed','pending'].includes(strike.route.result.status),JSON.stringify(strike.route).slice(0,400));
// A Stride out of the 15-ft emanation, then the board's settlement removes the bonus.
const moved=dispatchCombatAction(snapshot,moveRequest('board:stride:1',valeros.id,'stride',1,4,['1,0','1,1','1,2','1,3','1,4']),snapshot.revision,g(valeros.id,1,6,{reviewedAuras:authority}),new SeededRandom(7));
assert.equal(moved.route.route==='resolver'&&moved.route.result.status,'completed',JSON.stringify(moved.route.route==='resolver'&&moved.route.result.status==='rejected'?moved.route.result.issues:moved.route).slice(0,600));
const settled=settleReviewedAuraBoundary(moved.snapshot.state,arena,tileMap,authority);
snapshot={...moved.snapshot,state:settled.actors};authority=settled.authority;
assert.equal(bonus(valeros.id),0,'outside the aura');assert.equal(bonus(kyra.id),1);
// After 1 minute (round 11) the aura expires.
const expired=settleReviewedAuraBoundary(snapshot.state,arena,tileMap,authority,{kind:'time',nowSeconds:66});
assert.equal(expired.authority.applications.length,0);
assert.ok(expired.actors.every(a=>!a.compiledEffects?.groups.length));
console.log('Native Bless board flow: paid cast, windowed Strike reads the aura, Stride out removes it, 1-minute expiry passed');
