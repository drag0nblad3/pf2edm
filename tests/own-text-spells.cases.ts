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
import {timberTreeCheckpointIssue,timberTrees,validateTimberTreeHistory} from '../src/lib/rules/integration/timberSentinelStock';
import {validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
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
 console.log('Spells read from their own text play.');
}
