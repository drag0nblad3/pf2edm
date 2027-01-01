// Spells the generator reads whole from their own text (scripts/primitive-spell-own-text.mjs), cast and played.
import assert from 'node:assert/strict';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatSnapshots';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {escapeChoices} from '../src/lib/rules/integration/conditionRecoveryActions';
import {damageTimberTree,timberTreeCheckpointIssue,timberTrees,validateTimberTreeHistory} from '../src/lib/rules/integration/timberSentinelStock';
import {validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {routeAnimatedTreeStrike} from '../src/lib/rules/integration/animatedTreeStrike';
import {routeTimberStrike} from '../src/lib/rules/integration/nativeTimberStrike';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {computeReachableCells} from '../src/lib/combatEngine';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import {person} from '../scripts/fuzz-reaction-entries';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';

export function ownTextSpellCases(){
 const encounter={id:'own',name:'Own',gridWidth:24,gridHeight:20,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const g={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'caster',defensiveWindows:true,outcomeWindows:true,nowSeconds:600} as never;
 const caster=(name:string,rank:number,over:Partial<Combatant>={})=>{
  const spell=resolveSpellEntry(name,rank,'primal',rank*2-1)!;
  assert.equal(spell.manualOnly,false,name);
  return person({id:'caster',name:'Druid',side:'pc',level:rank*2-1,x:2,y:10,actionsRemaining:3,freeHands:2,heroPoints:0,
   spellcasters:[{name:'Test',tradition:'primal',castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:{[rank]:2},slotsUsed:{},spells:[spell]} as unknown as SpellcasterProfile],...over} as Partial<Combatant>);
 };
 const other=(id:string,x:number,y:number,over:Partial<Combatant>={})=>person({id,name:id,side:'enemy',level:1,x,y,currentHp:100,maxHp:100,ac:20,saves:{fortitude:0,reflex:0,will:0},conditions:[],...over} as Partial<Combatant>);
 const play=(people:Combatant[],rank:number,to:{aim?:{x:number;y:number};ids?:string[]},cost:1|2|3,die:number,choice?:string)=>{
  const me=people[0],option=buildCastOptions(me)[0],selection={actorId:me.id,optionKey:option.key,rank,actionCost:cost,...(choice?{programChoice:choice}:{})},start=initialCombatantSnapshot(people);
  const request=to.aim?compiledAreaSpellRequest('cast',selection,to.aim,people,option.spell,g):compiledEffectSpellRequest('cast',selection,to.ids!);
  return request&&executeCompiledEffectSpell(start,request,start.revision,g,{next:()=>(die-.5)/20});
 };
 const of=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id)!;
 const done=(r:ReturnType<typeof play>)=>{assert.equal(r?.status,'completed',JSON.stringify(r&&'issues' in r?r.issues:r?.status));return r!.snapshot;};

 // Flourishing Flora: the plant picks the damage and what a critical failure adds.
 {
  const cast=(choice:string|undefined,die:number,rank=1,foe:Partial<Combatant>={})=>play([caster('Flourishing Flora',rank),other('foe',6,10,foe)],rank,{aim:{x:6,y:10}},2,die,choice);
  const names=(choice:string,rank=1)=>of(done(cast(choice,1,rank)).state,'foe').conditions.map(c=>[c.name,c.value??c.damageFormula,c.durationRounds]);
  assert.deepEqual(names('cacti',3),[['Persistent Damage','3',undefined]]);
  assert.deepEqual(names('flowers'),[['Dazzled',undefined,2]]);
  assert.deepEqual(names('fruits'),[['Clumsy',1,2]]);
  assert.deepEqual(names('roots').map(n=>n[0]),['Prone']);
  assert.deepEqual(of(done(cast('roots',12)).state,'foe').conditions,[],'an ordinary failure only hurts');
  const lost=(choice:string,immune:string)=>100-of(done(cast(choice,12,1,{immunities:[immune]})).state,'foe').currentHp;
  assert.ok(lost('cacti','poison')>0&&lost('flowers','piercing')>0&&lost('fruits','piercing')>0);
  assert.deepEqual([lost('flowers','poison'),lost('cacti','piercing'),lost('roots','bludgeoning')],[0,0,0]);
  assert.notEqual(cast(undefined,12)?.status,'completed','the plant has to be chosen');
 }
 // Splinter Volley and Blazing Bolt: every attack of the cast has the penalty the cast began with.
 for(const [name,cost,count,formula] of [['Splinter Volley',3,2,'4d6'],['Blazing Bolt',3,3,'4d6'],['Splinter Volley',2,1,'4d6'],['Blazing Bolt',1,1,'2d6']] as const){
  const foes=[other('a',6,8),other('b',6,10),other('c',6,12)].slice(0,count);
  for(const before of [0,1]){
   const end=done(play([caster(name,2,{attacksThisTurn:before}),...foes],2,{ids:foes.map(f=>f.id)},cost,14)),totals=end.receipts[0].changes.filter(c=>c.type==='primitive.native-spell-attack').map(c=>c.data.total);
   assert.deepEqual(totals,foes.map(()=>24-5*before),name+' after '+before);
   assert.equal(of(end.state,'caster').attacksThisTurn,before+count);
   const dice=Number(formula[0]);
   for(const f of foes)assert.equal(100-of(end.state,f.id).currentHp,before?0:dice*Math.ceil(.675*6),name);
  }
  // Two targets are two, not one.
  if(count>1)assert.notEqual(play([caster(name,2),...foes],2,{ids:[foes[0].id]},cost,14)?.status,'completed');
 }
 const bled=of(done(play([caster('Splinter Volley',4),other('a',6,10)],4,{ids:['a']},2,20)).state,'a');
 assert.deepEqual(bled.conditions.map(c=>[c.name,c.damageFormula,c.damageType]),[['Persistent Damage','2','bleed']]);
 // Protector Tree: takes a Strike's damage for the ally beside it, and is saved with the fight.
 {
  const people=[caster('Protector Tree',2),other('friend',6,10,{side:'pc'}),other('foe',7,11)],end=done(play(people,2,{aim:{x:5,y:10}},2,10)),[grown]=timberTrees(end.state);
  assert.deepEqual([grown.tree.x,grown.tree.y,grown.tree.hp,grown.ordinary],[5,10,20,false]);
  assert.equal(timberTreeCheckpointIssue(of(end.state,'caster')),undefined);
  validateTimberTreeHistory(end.state,end.receipts);
  assert.throws(()=>validateTimberTreeHistory(end.state,[]));
  const strike=(state:Combatant[],amount:number)=>applyCombatDamage(state,{targetId:'friend',rawDamage:amount,damageType:'slashing',extra:{attackerId:'foe',strike:true,auraTileMap:tileMap,nowSeconds:600}},'foe',()=>1);
  const first=strike(end.state as Combatant[],12),second=strike(first.state,12);
  assert.deepEqual([100-of(first.state,'friend').currentHp,timberTrees(first.state)[0].tree.hp],[0,8]);
  assert.deepEqual([100-of(second.state,'friend').currentHp,timberTrees(second.state).length],[4,0]);
  validateTimberTreeHistory(first.state,end.receipts);
  assert.notEqual(play(people,2,{aim:{x:6,y:10}},2,10)?.status,'completed','the square is taken');
 }
 // Avenging Wildwood: a tree that Strikes with the cast, then with each Sustain, and holds its square.
 {
  const people=[caster('Avenging Wildwood',4),other('foe',8,10),other('far',10,10),other('friend',5,9,{side:'pc'})],end=done(play(people,4,{aim:{x:6,y:10}},3,10)),[grown]=timberTrees(end.state),id=grown.tree.id;
  assert.deepEqual([grown.tree.hp,grown.tree.strike?.dc,grown.tree.strike?.formula,of(end.state,'caster').actionsRemaining],[30,20,'3d8',0]);
  assert.equal(timberTreeCheckpointIssue(of(end.state,'caster')),undefined);
  validateTimberTreeHistory(end.state,end.receipts);
  const at=(round:number)=>({...(g as object),round}) as never,hit=(from:RuleSnapshot<Combatant[]>,to:string,die:number,round=1,type='piercing',key='s'+round)=>routeAnimatedTreeStrike(from,key,'caster',{treeId:id,targetId:to,damageType:type},at(round),{next:()=>(die-.5)/20});
  const struck=(...args:Parameters<typeof hit>)=>{const r=hit(...args);assert.equal(r.kind,'native',JSON.stringify(r));assert.equal(r.kind==='native'&&r.result.status,'completed');return r.kind==='native'?r.result.snapshot:args[0];};
  const lost=(s:RuleSnapshot<Combatant[]>,who='foe')=>100-of(s.state,who).currentHp;
  const first=struck(end,'foe',11);
  assert.deepEqual([lost(first),of(first.state,'caster').attacksThisTurn],[15,of(end.state,'caster').attacksThisTurn],'11 + 10 hits AC 20 for 3d8, apart from the caster\'s own attacks');
  assert.equal(lost(struck(end,'foe',8)),0);
  assert.equal(lost(struck(end,'foe',20)),48);
  for(const refused of [hit(end,'far',11),hit(end,'friend',11),hit(end,'foe',11,1,'fire'),hit(first,'foe',11,1,'slashing','twice')])assert.equal(refused.kind,'unsupported');
  // The recorded request plays again to the same end.
  const replay=routeNativeDamageRequest(end,first.receipts.at(-1)!.request,at(1),{next:()=>10.5/20})!.route;
  assert.ok(replay?.kind==='native'&&lost(replay.result.snapshot)===15);
  const endTurn=(from:RuleSnapshot<Combatant[]>,round:number)=>{const r=executeEndTurn(from,endTurnRequest('t'+round,'caster'),{turnOwnerId:'caster',round,encounterId:'own',encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,from.revision,{next:()=>0});assert.equal(r.status,'completed',JSON.stringify('issues' in r?r.issues:r));return updateLegacyCombatants(r.snapshot,s=>s.map(c=>c.id==='caster'?{...c,actionsRemaining:3}:c));};
  const next=endTurn(first,1),kept=struck(next,'foe',11,2);
  assert.deepEqual([lost(kept),of(kept.state,'caster').actionsRemaining],[30,2]);
  assert.equal(hit(kept,'foe',11,2,'slashing','again').kind,'unsupported','one Sustain a turn');
  assert.equal(timberTrees(endTurn(kept,2).state)[0].ordinary,false);
  assert.deepEqual(timberTrees(endTurn(next,2).state).map(t=>[t.ordinary,t.tree.strike]),[[true,undefined]],'not Sustained: an ordinary tree in the soil');
  // It guards nobody, keeps enemies out of its square, and falls with the spell.
  const bitten=applyCombatDamage(end.state as Combatant[],{targetId:'friend',rawDamage:9,damageType:'slashing',extra:{attackerId:'foe',strike:true,auraTileMap:tileMap,nowSeconds:600}},'foe',()=>1).state;
  assert.equal(100-of(bitten,'friend').currentHp,9);
  const cells=(who:string)=>computeReachableCells({...of(end.state,who),speedFt:30},encounter,tileMap,end.state as Combatant[],'stride');
  assert.deepEqual([cells('foe').has('6,10'),cells('friend').has('6,10'),cells('friend').has('7,10')],[false,false,true]);
  const felled=updateLegacyCombatants(end,s=>damageTimberTree(s,id,30));
  assert.deepEqual([timberTrees(felled.state).length,of(felled.state,'caster').conditions.length],[0,0]);
  assert.equal(hit(felled,'foe',11).kind,'unsupported');
  const claw={id:'claw',name:'Claw',attackBonus:12,damageDice:1,damageDie:6,damageBonus:3,damageType:'slashing',traits:['unarmed'],isRanged:false,reachFt:5,reload:0,loaded:true,propertyRunes:[],attackEffects:[],damageComponents:[]} as never,brute=end.state.map(c=>c.id==='foe'?{...c,x:7,weapons:[claw],actionsRemaining:3}:c),theirs={...(g as object),turnOwnerId:'foe'} as never;
  const chop=routeTimberStrike(initialCombatantSnapshot(brute),'chop','foe',{kind:'timber-strike',treeId:id,weaponId:'claw'},theirs,{next:()=>7.5/20});
  assert.ok(chop.kind==='native'&&timberTrees(chop.result.snapshot.state)[0].tree.hp<30,'8 + 12 hits its AC of 20');
  const missed=routeTimberStrike(initialCombatantSnapshot(brute),'chop','foe',{kind:'timber-strike',treeId:id,weaponId:'claw'},theirs,{next:()=>6.5/20});
  assert.ok(missed.kind==='native'&&timberTrees(missed.result.snapshot.state)[0].tree.hp===30);
 }
 // Tacky Pine Sap: slow ground until the first fire, which everyone on it carries away.
 {
  const people=[caster('Tacky Pine Sap',2),other('foe',6,10),other('beside',5,9),other('away',9,10)],end=done(play(people,2,{aim:{x:6,y:10}},2,10)),state=end.state as Combatant[],zone=of(state,'caster').temporaryTerrain![0];
  assert.deepEqual([zone.cells.length,zone.difficult],[4,true]);
  validateCombatTerrainHistory(state,end.receipts,encounter);
  const hit=(id:string,type:string)=>applyCombatDamage(state,{targetId:id,rawDamage:3,damageType:type},'caster',()=>1).state,fires=(s:readonly Combatant[])=>s.filter(c=>c.conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='fire'&&k.damageFormula==='1d6')).map(c=>c.id);
  assert.deepEqual([fires(hit('foe','cold')),of(hit('foe','cold'),'caster').temporaryTerrain!.length],[[],1]);
  assert.deepEqual([fires(hit('away','fire')),of(hit('away','fire'),'caster').temporaryTerrain!.length],[[],1]);
  assert.deepEqual([fires(hit('foe','fire')),of(hit('foe','fire'),'caster').temporaryTerrain?.length??0],[['foe','beside'],0]);
  validateCombatTerrainHistory(hit('foe','fire'),end.receipts,encounter);
 }
 // Entangling Flora: what it does at the start of a turn there ends with an Escape.
 {
  const people=[caster('Entangling Flora',2),other('foe',8,10)],end=done(play(people,2,{aim:{x:8,y:10}},2,10));
  assert.deepEqual(of(end.state,'foe').conditions,[],'the cast itself holds nobody');
  const turn=executeEndTurn(initialCombatantSnapshot(end.state as Combatant[]),endTurnRequest('end','caster'),{turnOwnerId:'caster',round:1,encounterId:'own',encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,0,{next:()=>0});
  assert.equal(turn.status,'completed');
  const foe=of(turn.snapshot.state,'foe');
  assert.deepEqual(foe.conditions.map(c=>[c.name,c.conditionSpeedPenaltyFt,c.spellDC]),[['Immobilized',undefined,20],['Escape-bound Speed Penalty',-10,20]]);
  assert.deepEqual(escapeChoices(foe,turn.snapshot.state,()=>99).map(c=>c.dc),[20],'one Escape ends both');
  // The slower Speed lasts as long as it stays there, and ends however it leaves; coming back is no trap.
  const held=turn.snapshot,slowed=(c:Combatant)=>c.conditions.some(k=>k.endsOutsideArea),put=(from:typeof held,x:number)=>updateLegacyCombatants(from,s=>s.map(c=>c.id==='foe'?{...c,x}:c));
  const area=new Set(of(held.state,'caster').temporaryTerrain![0].cells.map(c=>c.x+','+c.y));
  assert.ok(area.has('9,10')&&!area.has('16,10'));
  assert.equal(slowed(of(put(held,9).state,'foe')),true,'moving within the area changes nothing');
  assert.deepEqual(of(put(held,16).state,'foe').conditions.map(c=>c.name),['Immobilized'],'only the slower Speed ends');
  assert.equal(slowed(of(put(put(held,16),9).state,'foe')),false);
  assert.equal(slowed(of(updateLegacyCombatants(held,s=>s.map(c=>c.id==='caster'?{...c,temporaryTerrain:undefined}:c)).state,'foe')),false,'the area is gone');
  // Later saves do not stack it, and a success does not end it.
  const endTurn=(from:typeof held,who:string,round:number,die:number)=>{const r=executeEndTurn(from,endTurnRequest('end-'+who+round,who),{turnOwnerId:who,round,encounterId:'own',encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,from.revision,{next:()=>(die-.5)/20});assert.equal(r.status,'completed',JSON.stringify(r).slice(0,300));return r.snapshot;};
  const again=(from:typeof held,die:number)=>endTurn(endTurn(from,'foe',1,10),'caster',2,die);
  for(const die of [1,20])assert.equal(of(again(held,die).state,'foe').conditions.filter(k=>k.endsOutsideArea).length,1);
  assert.deepEqual(of(again(held,20).state,'foe').conditions.map(k=>k.name),['Escape-bound Speed Penalty']);
 }
 // Skyglass Prison: how long and how tightly the cage holds; every hold can be Escaped.
 {
  const cast=(die:number,save=0)=>of(done(play([caster('Skyglass Prison',3),other('foe',6,10,{saves:{fortitude:save,reflex:0,will:0}})],3,{ids:['foe']},2,die)).state,'foe'),held=(die:number,save=0)=>cast(die,save).conditions.map(c=>[c.name,c.durationRounds,c.spellDC]);
  assert.deepEqual([held(1),held(14)],[[['Restrained',10,20]],[['Immobilized',10,20]]]);
  assert.deepEqual(held(12,10),[['Immobilized',1,20]]);
  assert.ok(escapeChoices(cast(14),[caster('Skyglass Prison',3),cast(14)],()=>20).length);
 }
 // Spells read by the compiler: pulled and off-guard, a count that widens the area, a raised bonus.
 {
  const hook=(die:number,save=0)=>of(done(play([caster('Retrieving Hook',2),other('foe',5,10,{saves:{fortitude:save,reflex:0,will:0}})],2,{ids:['foe']},1,die)).state,'foe');
  assert.deepEqual([hook(12,10).x,hook(1).x,hook(1).conditions.map(c=>c.name)],[4,3,['Off-Guard']]);
  const moth=of(done(play([caster("Bone Moth's Kiss",3),other('foe',5,10)],3,{ids:['foe']},2,14)).state,'foe');
  assert.ok(moth.conditions.length,'the disease has a first stage');
  const merged=done(play([caster('Metal Merged',1)],1,{ids:['caster']},2,10)).state;
  assert.ok(of(merged,'caster').compiledEffects?.groups.length);
  const awake=done(play([caster('Rude Awakening',1),other('ally',5,10,{side:'pc'})],1,{ids:['ally']},2,10)).state;
  assert.ok(of(awake,'ally').compiledEffects?.groups.length);
 }
 console.log('Spells read from their own text play.');
}
