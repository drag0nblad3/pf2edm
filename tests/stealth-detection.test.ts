import assert from 'node:assert/strict';
import { createBoardSecretChecks } from '../src/lib/rules/integration/boardSecretChecks';
import { detectionFor, hideOutcome, seekOutcome, setDetectionFor } from '../src/lib/rules/combat/stealthDetection';
import type { Combatant } from '../src/types/pf2e';

// Pure outcomes (Player Core Hide and Seek).
assert.equal(hideOutcome('observed', 'success'), 'hidden');
assert.equal(hideOutcome('observed', 'failure'), 'observed');
assert.equal(seekOutcome('undetected', 'success'), 'hidden');
assert.equal(seekOutcome('hidden', 'success'), 'observed');
assert.equal(seekOutcome('undetected', 'criticalSuccess'), 'observed');
assert.equal(seekOutcome('hidden', 'failure'), 'hidden');
// Changing one observer keeps unscoped detection for the others.
const scoped = setDetectionFor([{ name: 'Hidden' }], 'a', 'observed', ['a', 'b']);
assert.equal(detectionFor(scoped, 'a'), 'observed');
assert.equal(detectionFor(scoped, 'b'), 'hidden');

const base = { conditions: [], defeated: false, skills: {}, weapons: [], zFt: 0, size: 'Medium' } as unknown as Combatant;
const rogue = { ...base, id: 'rogue', name: 'Rogue', side: 'pc', x: 0, y: 0, skills: { stealth: 100 }, perception: 5 } as Combatant;
const covered = { ...base, id: 'covered', name: 'Covered', side: 'enemy', x: 3, y: 0, perception: 0 } as Combatant;
const open = { ...base, id: 'open', name: 'Open', side: 'enemy', x: 0, y: 3, perception: 0, skills: { stealth: 0 } } as Combatant;

function run(kind: 'hide' | 'seek', state: Combatant[], active: Combatant, shelter: (a: Combatant, o: Combatant) => boolean,useAssurance=false) {
  const stealthShelterFrom = (a: Combatant, o: Combatant) => ({ cover: shelter(a, o) ? 2 : 0, concealed: false });
  let combatants = state, spent = 0;
  const logs: string[] = [];
  createBoardSecretChecks({ activeCombatant: active, activeActionsRemaining: 3, recallModalTargetId: null, combatants, tileMap: new Map(),
    setRecallModalTargetId: () => {}, spendActions: (_id, n) => { spent += n; }, setCombatants: (u) => { combatants = u(combatants); },
    showResultBanner: () => {}, pushLog: (e) => { logs.push(e.action); }, pendingHeroReroll: null, selectedTarget: null,
    stealthShelterFrom }).handleSecretCombatCheck(kind,useAssurance);
  return { combatants, spent, logs };
}

// Hide only against observers you have cover or concealment from.
const hid = run('hide', [rogue, covered, open], rogue, (_a, o) => o.id === 'covered');
const after = hid.combatants.find((c) => c.id === 'rogue')!;
assert.equal(hid.spent, 1);
assert.equal(detectionFor(after.conditions, 'covered'), 'hidden');
assert.equal(detectionFor(after.conditions, 'open'), 'observed', 'no cover from this observer: still seen');
const blocked = run('hide', [rogue, covered], rogue, () => false);
assert.equal(blocked.spent, 0, 'Hide without cover or concealment is not attempted');

// Fixed Stealth uses the shared proficiency result rather than a natural die
// or the circumstance bonus for cover. It still requires actual shelter.
const assuredRogue={...rogue,level:3,skillRanks:{stealth:2 as const},feats:[{name:'Assurance (Stealth)'}]} as Combatant;
const highPerc={...covered,perception:6},lowPerc={...open,perception:4};
const fixedHide=run('hide',[assuredRogue,highPerc,lowPerc],assuredRogue,()=>true,true);
assert.equal(fixedHide.spent,1);
assert.equal(detectionFor(fixedHide.combatants[0].conditions,highPerc.id),'observed');
assert.equal(detectionFor(fixedHide.combatants[0].conditions,lowPerc.id),'hidden');
assert.equal(run('hide',[rogue,covered],rogue,()=>true,true).spent,0);
assert.equal(run('hide',[assuredRogue,covered],assuredRogue,()=>false,true).spent,0);

// Seek changes only the seeker's view.
const seeker = { ...rogue, id: 'seeker', name: 'Seeker', perception: 100, skills: {} } as Combatant;
const lurker = { ...open, conditions: [{ name: 'Hidden' }] } as Combatant;
const ally = { ...rogue, id: 'ally', name: 'Ally' } as Combatant;
const sought = run('seek', [seeker, ally, lurker], seeker, () => true).combatants.find((c) => c.id === 'open')!;
assert.equal(detectionFor(sought.conditions, 'seeker'), 'observed');
assert.equal(detectionFor(sought.conditions, 'ally'), 'hidden');
console.log('Observer-relative Hide and Seek passed');

// Sneak and moving while hidden, through the real movement handler.
import { executeBoardMovement } from '../src/lib/rules/integration/boardMovementActions';
import { sneakOutcome } from '../src/lib/rules/combat/stealthDetection';
assert.equal(sneakOutcome('hidden', 'success', true), 'undetected');
assert.equal(sneakOutcome('undetected', 'failure', true), 'hidden');
assert.equal(sneakOutcome('hidden', 'criticalFailure', true), 'observed');
assert.equal(sneakOutcome('hidden', 'success', false), 'observed');
assert.equal(sneakOutcome('observed', 'success', true), 'observed');

import { initialCombatantSnapshot, moveRequest, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { buildTileMap } from '../src/lib/combatEngine';
import { movementAllowanceFt,computeReachableCells } from '../src/lib/rules/combat/reachability';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import type { CombatEncounterData } from '../src/types/pf2e';

function move(mode: 'sneak' | 'stride' | 'step', mover: Combatant, others: Combatant[],assured=false,destination=1) {
  const complete=(actor:Combatant):Combatant=>({...actor,level:actor.level??1,ac:15,initiative:20,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:false,heroPoints:0,vision:'normal',saves:{fortitude:0,reflex:0,will:0}});
  let snapshot=initialCombatantSnapshot([mover,...others].map(complete));
  const actor=snapshot.state[0];
  const encounter={id:'stealth-regression',gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
  const tileMap=buildTileMap([{x:destination+1,y:0,terrain:'cover'}]);
  const path=Array.from({length:destination+1},(_,i)=>i+',0');
  const geometry={encounter,tileMap,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:actor.id},strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
  const forbid=()=>{throw Error('Native movement entered legacy fallback');};
  let draws=0;
  executeBoardMovement({ activeCombatant: actor, moveMode: mode, assuranceChoice:assured?{actorId:actor.id,mode:'sneak'}:undefined, canPay: () => true, pushLog: forbid, setMoveMode: () => {},
    reachableCells: new Map([[destination+',0', { cost: destination*5, path }]]), chargeDraft: null, boardStrikeGeometry: () => geometry,
    storedCombatants: snapshot.state, setChargeDraft: forbid, reloadMoveChoice: null, dispatchBoardTransaction: forbid, pilotSequence: { current: 0 },
    tileMap, dispatchGroundMove: (unit,requested,x,y,path,assured) => {
      const result=dispatchCombatAction(snapshot,moveRequest('stealth:'+mode,unit.id,requested,x,y,path,assured),snapshot.revision,geometry,{next:()=>{draws++;return 0.5;}});
      assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
      snapshot=result.snapshot;return true;
    }, combatants: snapshot.state, setCombatants: forbid, spendActions: forbid,
    applyDamageToCombatant: forbid, triggerUnitSlide: forbid, encounterLevel: 1, triggerReactiveStrikes: forbid }, destination, 0);
  assert.equal(snapshot.state[0].x,destination);
  assert.equal(snapshot.state[0].actionsRemaining,2);
  return { actor: snapshot.state[0], events:snapshot.receipts[0].events, draws };
}
const sneaker = { ...rogue, conditions: [{ name: 'Hidden' }], speedFt: 25 } as Combatant;
const watcher = { ...covered, id: 'w', perception: 0 } as Combatant, exposed = { ...open, id: 'x', x:1, perception: 0 } as Combatant;
const snuck = move('sneak', sneaker, [watcher, exposed]);
assert.equal(detectionFor(snuck.actor.conditions, 'w'), 'undetected', 'success behind cover: undetected');
assert.equal(detectionFor(snuck.actor.conditions, 'x'), 'observed', 'no cover at the end: observed');
assert.equal(snuck.events.filter(e=>e.data.kind==='movement-secret').length,1);
assert.equal(snuck.draws,1,'One secret roll across all observers');
assert.equal(detectionFor(move('stride', sneaker, [watcher]).actor.conditions, 'w'), 'observed', 'Stride reveals you');
assert.equal(detectionFor(move('step', sneaker, [watcher]).actor.conditions, 'w'), 'hidden', 'Step keeps you hidden');
const fixedSneaker={...sneaker,skills:{stealth:100},skillRanks:{stealth:2 as const},feats:[{name:'Assurance (Stealth)'}]} as Combatant;
const strongWatcher={...watcher,perception:4}; // DC 14 beats level-1 fixed 13, even with cover.
const assuredSneak=move('sneak',fixedSneaker,[strongWatcher,exposed],true);
assert.equal(assuredSneak.draws,0,'Assurance never draws a secret die');
assert.equal(detectionFor(assuredSneak.actor.conditions,strongWatcher.id),'hidden');
assert.equal(detectionFor(assuredSneak.actor.conditions,exposed.id),'observed');
assert.equal(detectionFor(move('sneak',fixedSneaker,[watcher],true).actor.conditions,watcher.id),'undetected');
console.log('Sneak and movement detection passed through native transactions');

const swift={...sneaker,level:7,skillRanks:{stealth:6 as const},feats:[classifyImportedFeat('Swift Sneak','Skill',7)]};
const normal={...swift,feats:[]};
assert.equal(movementAllowanceFt(swift,[swift],'sneak'),25);
assert.equal(movementAllowanceFt(normal,[normal],'sneak'),10);
assert.equal(movementAllowanceFt({...swift,skillRanks:{stealth:4}},[swift],'sneak'),10);
const swiftMap={id:'swift-map',gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
assert.ok(computeReachableCells(swift,swiftMap,buildTileMap([]),[swift],'sneak').has('5,0'));
assert.equal(computeReachableCells(normal,swiftMap,buildTileMap([]),[normal],'sneak').has('5,0'),false);
const swiftWatcher={...watcher,x:7};
const swiftMoved=move('sneak',swift,[swiftWatcher],false,5);
assert.equal(detectionFor(swiftMoved.actor.conditions,swiftWatcher.id),'undetected');
assert.equal(swiftMoved.draws,1);

import {timedConsumableGrant} from '../src/lib/rules/integration/timedConsumableEffects';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
const mist=timedConsumableGrant({id:'mistform',name:'Mistform Elixir',category:'elixir',equipmentSourceId:'equipment:GyO89RBVjAKFxsFm',quantity:1,usedThisSession:0},undefined,rogue.id)!;
assert.ok(mist);
const mistRogue={...rogue,conditions:[mist]};
const mistWatcher={...watcher,vision:'normal' as const};
const mistEncounter={id:'mist-shelter',gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
const mistShelter=(a:Combatant,o:Combatant)=>getTargetVisibilityState(o,a,mistEncounter,new Map(),[],[],false,true).state!=='observed';
assert.equal(run('hide',[mistRogue,mistWatcher],mistRogue,mistShelter).spent,0);
const mistSneaker={...sneaker,conditions:[...sneaker.conditions,mist]};
const mistMoved=move('sneak',mistSneaker,[watcher,exposed]);
assert.equal(detectionFor(mistMoved.actor.conditions,watcher.id),'undetected','actual cover still qualifies');
assert.equal(detectionFor(mistMoved.actor.conditions,exposed.id),'observed','Mistform alone is not Sneak shelter');

// Campaign Sewer Ooze: precise nonvisual detection from pinned source,
// never an inferred visual mode or a free removal of observer-specific stealth.
import {publishedMotionSenseRange} from '../src/lib/rules/integration/publishedSenseSource';
const oozeRoot='pathfinder-monster-core:9InGpxq5xbbHaL9f';
const ooze={...watcher,id:'cistern-ooze',x:0,y:0,vision:'normal' as const,sourceEnemyId:'cistern',monsterSaveRoot:{parentId:oozeRoot,actorId:'cistern-ooze',placementId:'cistern',revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'}} as Combatant;
const darkCistern={...mistEncounter,gridWidth:20,gridHeight:20,ambientLight:'dark' as const};
const nearby={...rogue,x:2,y:0};
const sense=(a:Combatant,t:Combatant,tiles=buildTileMap([]),enc:CombatEncounterData=darkCistern)=>getTargetVisibilityState(a,t,enc,tiles,[],[]);
assert.equal(publishedMotionSenseRange(ooze),60);
assert.equal(sense(ooze,nearby).state,'observed');
assert.equal(sense({...ooze,conditions:[{name:'Blinded'}]},nearby).state,'observed');
assert.equal(sense({...ooze,conditions:[{name:'Dazzled'}]},nearby).state,'observed');
assert.equal(sense(ooze,{...nearby,conditions:[{name:'Hidden',vsId:ooze.id}]}).state,'hidden');
assert.equal(sense(ooze,{...nearby,conditions:[{name:'Concealed'}]}).state,'concealed');
assert.equal(sense(ooze,{...nearby,x:12}).state,'observed');
assert.equal(sense(ooze,{...nearby,x:13},buildTileMap([]),mistEncounter).state,'hidden');
assert.equal(sense(ooze,nearby,buildTileMap([{x:1,y:0,terrain:'wall'}])).state,'hidden');
assert.equal(sense({...ooze,monsterSaveRoot:undefined},nearby).state,'hidden');
assert.equal(sense({...ooze,sourceEnemyId:'other'},nearby).state,'hidden');

import {impreciseArchetypeSense,spellsenseDetects} from '../src/lib/rules/combat/visibility';
import {applyPostSpawnExploration} from '../src/lib/rules/combat/encounterEnemies';
import {getRecallSkillOptions} from '../src/lib/rules/combat/recallKnowledge';
// Startup detection is keyed by authored placement, not by runtime actor id.
const ambushPlacement:CombatEncounterData['enemies'][number]={id:'ambush-placement',name:'Open',level:1,traits:[],maxHp:20,ac:15,speedFt:25,perception:0,saves:{fortitude:0,reflex:0,will:0},skills:{stealth:0},weapons:[],abilities:[],recallKnowledgeDC:15,recallKnowledgeSkills:[],tactics:'brute',spawnX:0,spawnY:3,tokenColor:'red'};
{
 const trained=(root:string,child:string):Combatant=>({...rogue,level:4,vision:'normal',currentHp:20,
   feats:[classifyImportedFeat(root,'Archetype',2),classifyImportedFeat(child,'Archetype',4)]});
 const host=trained('Ostilli Host Dedication','Tactile Magic Feedback');
 const dragon=trained('Dragon Disciple Dedication','Draconic Scent (Dragon Disciple)');
 const scout=trained('Pathfinder Agent Dedication','Observant Explorer');
 const caster:Combatant={...open,sourceEnemyId:ambushPlacement.id,x:12,y:0,hasPublishedSpells:true,recallKnowledgeSkills:['arcana'],initiative:30};
 const tiles=new Map();
 assert.equal(impreciseArchetypeSense(host,caster,tiles),'spellsense');
 assert.equal(impreciseArchetypeSense(host,{...caster,x:13},tiles),undefined);
 assert.equal(impreciseArchetypeSense(host,{...caster,hasPublishedSpells:undefined},tiles),undefined);
 assert.equal(impreciseArchetypeSense(dragon,{...caster,x:6},tiles),'scent');
 assert.equal(impreciseArchetypeSense(dragon,{...caster,x:7},tiles),undefined);
 assert.equal(impreciseArchetypeSense(dragon,{...caster,x:6,traits:['undead']},tiles),undefined);
 assert.equal(spellsenseDetects(host,caster,buildTileMap([{x:2,y:0,terrain:'wall'}])),false);
 const unseen:Combatant={...caster,conditions:[{name:'Undetected',vsId:host.id}]};
 const recall=(target:Combatant)=>getRecallSkillOptions(host,target,0,[host,target],tiles).find(s=>s.id==='skill:arcana')!.modifier;
 assert.equal(recall(caster)-recall(unseen),2);
 const encounter={isAmbush:true,enemies:[ambushPlacement],terrainTiles:[],ambientLight:'bright',gridWidth:20,gridHeight:10} as unknown as CombatEncounterData;
 const other={...rogue,id:'other'};
 const ambush=(observer:Combatant,x:number,n:number)=>applyPostSpawnExploration([observer,other,{...caster,x}],[],encounter,[],[],{next:()=>n})[2];
 const spotted=ambush(scout,2,0.95);
 assert.equal(detectionFor(spotted.conditions,scout.id),'observed');
 assert.equal(detectionFor(spotted.conditions,other.id),'undetected');
 assert.equal(detectionFor(ambush(scout,2,0).conditions,scout.id),'undetected');
 assert.equal(detectionFor(ambush(scout,5,0.95).conditions,scout.id),'undetected');
 const blind={...scout,conditions:[{name:'Blinded' as const}],feats:[...scout.feats!,...dragon.feats!]};
 assert.equal(detectionFor(ambush(blind,2,0.95).conditions,blind.id),'hidden');
 // Search checks once across nearby targets. No global reveal, extra feat roll or false all-clear.
 const searcher={...scout,sourceCharacterId:'searcher'};
 const searchParty=[{id:'searcher',explorationActivity:'Search'}] as unknown as Parameters<typeof applyPostSpawnExploration>[1];
 for(const [die,expected] of [[0,'undetected'],[0.45,'hidden'],[0.95,'observed']] as const){
   let rolls=0;
   const log:Parameters<typeof applyPostSpawnExploration>[4]=[];
   const sweep=applyPostSpawnExploration([searcher,other,{...caster,x:2},{...caster,id:'second',x:3},{...caster,id:'far',x:5}],searchParty,encounter,[],log,{next:()=>{rolls++;return die;}});
   assert.equal(rolls,1);
   for(const target of sweep.slice(2,4)){
     assert.equal(detectionFor(target.conditions,searcher.id),expected);
     assert.equal(detectionFor(target.conditions,other.id),'undetected');
   }
   assert.equal(detectionFor(sweep[4].conditions,searcher.id),'undetected');
   if(!die)assert.equal(log.length,0);
 }
 // Entreat with Forebears is target-trait scoped, even on a free Perception
 // check. Do not label that check as a paid Seek or grant Seek-only bonuses.
 const feat={...classifyImportedFeat('Entreat with Forebears','Class',2),publishedFeatSourceId:'feats:EaIczkGVI5DUo3c9'};
 const sorcerer:Combatant={...scout,className:'Sorcerer',playerSubclass:'Fey Bloodline',feats:[...scout.feats!,feat]};
 const check=(observer:Combatant,traits:string[])=>applyPostSpawnExploration([observer,other,{...caster,x:2,traits}],[],encounter,[],[],{next:()=>.15})[2];
 assert.equal(detectionFor(check(sorcerer,['fey']).conditions,sorcerer.id),'hidden');
 assert.equal(detectionFor(check(sorcerer,['humanoid']).conditions,sorcerer.id),'undetected');
 assert.equal(detectionFor(check({...sorcerer,feats:scout.feats},['fey']).conditions,sorcerer.id),'undetected');
}

// Startup detection must use the same passive DC as native Hide/Sneak.
// Frightened reduces DCs; a check-only sensory penalty does not.
{
 const encounter={...mistEncounter,enemies:[ambushPlacement],terrainTiles:[],isAmbush:false};
 const scout={...rogue,conditions:[]};
 const enemy={...open,perception:5,conditions:[]};
 const frightened={...enemy,id:'frightened-watcher',conditions:[{name:'Frightened' as const,value:1}]};
 const result=applyPostSpawnExploration([scout,enemy,frightened],[],encounter,[{combatantId:scout.id,pcName:scout.name,stealthTotal:14}],[]);
 assert.equal(detectionFor(result[0].conditions,enemy.id),'observed');
 assert.equal(detectionFor(result[0].conditions,frightened.id),'undetected');
 const ambusher={...enemy,sourceEnemyId:ambushPlacement.id,initiative:14};
 const plain={...scout,perception:5};
 const afraid={...plain,id:'afraid-pc',conditions:[{name:'Frightened' as const,value:1}]};
 const ambush=applyPostSpawnExploration([plain,afraid,ambusher],[],{...encounter,isAmbush:true},[],[]);
 assert.equal(detectionFor(ambush[2].conditions,plain.id),'observed');
 assert.equal(detectionFor(ambush[2].conditions,afraid.id),'undetected');
}


// One armed Guidance bonus is shared across the actual observer checks and
// consumed once after a rolled Hide/Sneak; Assurance preserves it.
{
 const guidance=[{name:'Guidance' as const},{name:'Guidance Armed' as const}];
 const guided={...sneaker,conditions:[...sneaker.conditions,...guidance]};
 const result=move('sneak',guided,[watcher,exposed]);
 assert.equal(result.draws,1);
 const totals=(m:ReturnType<typeof move>)=>(m.events.find(e=>e.data.kind==='movement-secret')!.data.rows as unknown as {total:number}[]).map(row=>row.total);
 assert.deepEqual(totals(result),totals(snuck).map(n=>n+1));
 assert.equal(result.actor.conditions.some(c=>c.name==='Guidance'),false);
 const fixed=move('sneak',{...fixedSneaker,conditions:[...fixedSneaker.conditions,...guidance]},[watcher],true);
 assert.equal(fixed.draws,0);
 assert.ok(fixed.actor.conditions.some(c=>c.name==='Guidance Armed'));
 const hide=run('hide',[{...rogue,conditions:guidance},covered,open],{...rogue,conditions:guidance},()=>true);
 assert.equal(hide.combatants[0].conditions.some(c=>c.name==='Guidance'),false);
 const blocked=run('hide',[{...rogue,conditions:guidance},covered],{...rogue,conditions:guidance},()=>false);
 assert.ok(blocked.combatants[0].conditions.some(c=>c.name==='Guidance Armed'));
 const assured=run('hide',[{...assuredRogue,conditions:guidance},covered],{...assuredRogue,conditions:guidance},()=>true,true);
 assert.ok(assured.combatants[0].conditions.some(c=>c.name==='Guidance Armed'));
}
