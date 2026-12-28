import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {beginCastRequest,CAST_WAITS} from '../src/lib/rules/integration/beginCast';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {executeReviewedAuraLifecycle} from '../src/lib/rules/integration/reviewedAuraTransactions';
import {executeReviewedPaidAuraCast} from '../src/lib/rules/integration/reviewedAuraCast';
import {settleReviewedAuraBoundary,reviewedAuraCheckClock} from '../src/lib/rules/integration/reviewedAuraBoundary';
import {paidAuraReview} from '../src/lib/rules/integration/compiledSpellAuras';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {projectBattlefieldTiles} from '../src/lib/rules/integration/battlefieldObjects';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {boardPaidAuraCensus,savedPaidAuraCensus,restoredBoardPaidAuras} from '../src/lib/rules/integration/boardPaidAuraCheckpoint';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {planCastExecution} from '../src/lib/rules/integration/spellCastResources';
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
// Beside a foe who can answer the casting, it begins first: the foe's answer is played, and then the spell goes ahead, or is lost with its slot.
{
 const near=[kyra,{...valeros,x:3,y:3},{...foe,x:0,y:1,hasReactiveStrike:true,reactionAvailable:true,heldWeaponHands:undefined,sourceCharacterId:undefined} as Combatant].map(c=>c.id===kyra.id?{...c,currentHp:300,maxHp:300,ac:20,heroPoints:0}:c);
 const paid=(snap:typeof snapshot,n:string)=>executeReviewedPaidAuraCast({snapshot:snap,authority:{groups:[],applications:[],nowSeconds:6}},snap.revision,'board:paid-aura:'+n,{actorId:kyra.id,optionKey:option.key,rank:1,actionCost:2},review,g(kyra.id,1,6),new SeededRandom(3));
 const early=paid(initialCombatantSnapshot(near),'early');assert.equal(early.status,'rejected');assert.ok(JSON.stringify(early).includes(CAST_WAITS));
 for(const [take,face,status] of [[false,.5,'completed'],[true,.5,'completed'],[true,.99,'disrupted']] as const){
  const rng={next:()=>face},begun=dispatchCombatAction(initialCombatantSnapshot(near),beginCastRequest('begin',kyra.id),0,g(kyra.id,1,6),rng),open=begun.snapshot.pending;
  assert.ok(open,JSON.stringify(begun.route).slice(0,400));
  let snap=resumeCombatAction(begun.snapshot,{id:'answer',transactionId:'begin',windowId:open.windowId,choiceId:take?open.choices[0].id:null},begun.snapshot.revision,g(kyra.id,1,6),rng).snapshot;
  for(let i=0;snap.pending&&i<8;i++)snap=resumeCombatAction(snap,{id:'pass'+i,transactionId:'begin',windowId:snap.pending.windowId,choiceId:null},snap.revision,g(kyra.id,1,6),rng).snapshot;
  const done=paid(snap,'after');
  const status2=done.status==='rejected'?done.status:done.value.snapshot.receipts.at(-1)?.status;
  assert.equal(status2,status,JSON.stringify(done).slice(0,300));
  if(done.status==='rejected')continue;
  const me=done.value.snapshot.state.find(c=>c.id===kyra.id)!;
  assert.deepEqual([me.actionsRemaining,me.currentHp<300,done.value.authority.groups.length],[1,take,status==='completed'?1:0]);
 }
}
const bonus=(id:string)=>stackModifiers(liveCompiledModifiers(snapshot.state.find(a=>a.id===id)!,'attack',undefined,reviewedAuraCheckClock(snapshot.state,arena,tileMap,authority))).total;
assert.equal(bonus(kyra.id),1);assert.equal(bonus(valeros.id),1);assert.equal(bonus(foe.id),0);
// The board checkpoint carries the aura: the census is rebuilt from the cast
// receipt at the trusted clock, and the restored authority matches.
const checkpoint={version:1,identity:'bless-board',snapshot,ownerId:kyra.id,round:1,sequence:1,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active',auraGroups:[...authority.groups]} as unknown as EncounterCheckpoint;
const raw=JSON.stringify(checkpoint);
assert.deepEqual(savedPaidAuraCensus(raw,6),boardPaidAuraCensus(snapshot,1,6));
decodeEncounterCheckpoint(raw,'bless-board',undefined,undefined,undefined,undefined,undefined,undefined,arena,undefined,undefined,savedPaidAuraCensus(raw,6));
assert.deepEqual(restoredBoardPaidAuras(snapshot,arena,1,6),authority);
assert.throws(()=>decodeEncounterCheckpoint(raw,'bless-board',undefined,undefined,undefined,undefined,undefined,undefined,arena,undefined,undefined,undefined),Error,'aura children need the census');
// Kyra's last action: a primitive spell (Guidance) still runs inside the aura.
const guidance=buildCastOptions(kyra).find(o=>o.usable&&o.spell.name==='Guidance')!;
const guidanceSelection={actorId:kyra.id,optionKey:guidance.key,rank:guidance.defaultRank??guidance.spell.rank,actionCost:1 as const};
const guidancePlan=planCastExecution(snapshot.state.find(a=>a.id===kyra.id)!,guidanceSelection);
assert.ok(guidancePlan.ok);
const guided=executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('board:spell-composition:2',guidanceSelection,valeros.id),snapshot.revision,g(kyra.id,1,6,{reviewedAuras:authority}).strike!,new SeededRandom(9),guidancePlan.spell);
assert.equal(guided.status,'completed',JSON.stringify(guided).slice(0,500));
assert.ok(guided.snapshot.state.find(a=>a.id===valeros.id)!.conditions.some(c=>c.name==='Guidance'));
assert.equal(stackModifiers(liveCompiledModifiers(guided.snapshot.state.find(a=>a.id===valeros.id)!,'attack',undefined,reviewedAuraCheckClock(guided.snapshot.state,arena,tileMap,authority))).total,1,'Bless membership kept');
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
// Round 2: the board advances the aura clock, then Kyra Sustains to grow it by 10 ft.
const round2=settleReviewedAuraBoundary(snapshot.state,arena,tileMap,authority,{kind:'time',nowSeconds:12});
snapshot={...snapshot,state:round2.actors.map(a=>a.id===kyra.id?{...a,actionsRemaining:3}:a)};authority=round2.authority;
const grown=executeReviewedAuraLifecycle({snapshot,authority},snapshot.revision,'board:aura-sustain:1',kyra.id,authority.groups[0].id,'sustain',g(kyra.id,2,12));
assert.equal(grown.status,'completed',JSON.stringify(grown).slice(0,300));
({snapshot,authority}=grown.value);
assert.equal(bonus(valeros.id),1,'25-ft aura reaches Valeros again');
assert.equal(snapshot.state.find(a=>a.id===kyra.id)!.actionsRemaining,2);
assert.equal(boardPaidAuraCensus(snapshot,2,12).active[0].growths.length,1);
assert.deepEqual(restoredBoardPaidAuras(snapshot,arena,2,12),authority,'restored after growth');
assert.equal(executeReviewedAuraLifecycle({snapshot,authority},snapshot.revision,'board:aura-sustain:2',kyra.id,authority.groups[0].id,'sustain',g(kyra.id,2,12)).status,'rejected','once per round');
// After 1 minute (round 11) the aura expires.
const expired=settleReviewedAuraBoundary(snapshot.state,arena,tileMap,authority,{kind:'time',nowSeconds:66});
assert.equal(expired.authority.applications.length,0);
assert.ok(expired.actors.every(a=>!a.compiledEffects?.groups.length));
console.log('Native Bless board flow: paid cast, windowed Strike reads the aura, Stride out removes it, Sustain growth, 1-minute expiry and checkpoint census passed');
