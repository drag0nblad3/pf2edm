import {availableCastCosts,resolveCastVariant,validateCastVariants} from '../src/lib/rules/integration/spellCastVariants';
import {settleRadialForcedMovement} from '../src/lib/rules/combat/legacyBoardMovement';
import {validateExplicitSaveOutcomes} from '../src/lib/rules/integration/spellSaveOutcomes';
import type {Combatant,GridTile} from '../src/types/pf2e';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {lookupCompendiumSpell,spellFromCompendium} from '../src/lib/pf2eRulesCompendium';
import {heightenSpell} from '../src/lib/spellcasting';
import {rollSpellDamagePackets} from '../src/lib/spellEffects';
import {resolveSpellSaveOutcome,validateSpellSaveOutcomes} from '../src/lib/rules/integration/spellSaveOutcomes';
import catalog from '../src/data/compendium/runtime-spell-save-rules.json';
import manifest from '../data/pf2e-source/manifest.json';
import type {SpellEntry} from '../src/types/pf2e';

const archive=new Map(readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const x=JSON.parse(line);return [x.id,x] as const;}));
assert.equal(catalog.revision,manifest.revision);
assert.equal(catalog.records.length,33);
assert.equal(new Set(catalog.records.map(r=>r.id)).size,33);
const context={casterId:'caster',targetId:'target',casterLevel:20};
const degrees=['criticalSuccess','success','failure','criticalFailure'] as const;
for(const source of catalog.records){
 const archived=archive.get(source.id);
 assert.ok(archived);
 assert.equal(archived.file,source.file);
 assert.equal(archived.name,source.name);
 assert.deepEqual(archived.publication,source.publication);
 assert.equal(archived.system.level.value,Math.max(1,source.baseRank));
 assert.equal(archived.system.defense.save.statistic,source.saveType);
 assert.equal(Boolean(archived.system.defense.save.basic),Boolean('basic' in source && source.basic));
 for(let rank=Math.max(1,source.baseRank);rank<=10;rank++){
  const sp=resolveSpellEntry(source.name,source.baseRank,'arcane',rank*2,source.focus);
  const cast=source.focus||source.baseRank===0?sp:heightenSpell(sp,rank);
  assert.equal(cast.rank,source.baseRank===0?0:rank,source.name);
  assert.equal(cast.manualOnly,false,source.name);
  assert.equal(cast.sourceBook,source.publication.title);
  assert.equal(cast.saveType,source.saveType);
  assert.equal(cast.rangeFt,source.rangeFt);
  assert.equal(validateSpellSaveOutcomes(cast,rank*2),undefined);
  const packets=rollSpellDamagePackets(cast,()=>8);
  for(const [i,d] of degrees.entries()){
   const result=resolveSpellSaveOutcome(cast,d,packets,context);
   assert.equal(result.explicit,true);
   assert.deepEqual(result.packets.map(p=>p.amount),i===0?[]:packets.map(()=>[0,4,8,16][i]));
  }
 }
}
const ignite=(rank:number)=>heightenSpell(resolveSpellEntry('Ignite Fireworks',2,'arcane',3),rank);
for(const [rank,count] of [[2,1],[3,1],[4,2],[5,2],[6,3],[10,5]]){
 const sp=ignite(rank);
 assert.deepEqual(sp.damageComponents,[{formula:count+'d8',type:'fire'},{formula:count+'d8',type:'sonic'}]);
 for(const [degree,duration] of [['success',1],['failure',3],['criticalFailure',10]] as const){
  const result=resolveSpellSaveOutcome(sp,degree,[],context);
  assert.deepEqual(result.conditions,[{name:'Dazzled',durationRounds:duration,expiresOnId:'caster',expiresAt:'start'}]);
  assert.deepEqual(result.persistent,degree==='criticalFailure'?[{formula:count+'d4',type:'fire'}]:[]);
 }
}
const spray=resolveSpellEntry('Spray of Stars',1,'focus',7,true);
assert.equal(spray.damageFormula,'5d4');
assert.equal(spray.areaRadiusFt,15);
assert.equal(spray.targetType,'aoeCone');
assert.deepEqual(resolveSpellSaveOutcome(spray,'criticalFailure',[],context).persistent,[]);
const sand=heightenSpell(resolveSpellEntry('Glass Sand',3,'arcane',5),6);
assert.equal(sand.damageFormula,'10d6');
assert.equal(sand.areaRadiusFt,60);
assert.deepEqual(resolveSpellSaveOutcome(sand,'failure',[],context).persistent,[{formula:'1',type:'bleed'}]);
assert.deepEqual(resolveSpellSaveOutcome(sand,'failure',[],{...context,spellDC:28}).persistent,[{formula:'1',type:'bleed',counteractTarget:{kind:'spell',rank:6,dc:28}}]);
assert.deepEqual(resolveSpellSaveOutcome(sand,'criticalFailure',[],context).persistent,[{formula:'2',type:'bleed'}]);
const despair=heightenSpell(resolveSpellEntry('Agonizing Despair',3,'occult',5),5);
assert.equal(despair.damageFormula,'8d6');
for(const [i,d] of degrees.entries()){
 const result=resolveSpellSaveOutcome(despair,d,[],context);
 assert.deepEqual(result.conditions,i===0?[]:[{name:'Frightened',value:i}]);
}
const base=ignite(2);
base.saveOutcomes!.criticalFailure.conditions[0].durationRounds=99;
assert.equal(ignite(2).saveOutcomes!.criticalFailure.conditions[0].durationRounds,10);
const hit=lookupCompendiumSpell('Ignite Fireworks')!;
const meta:Pick<SpellEntry,'id'|'name'|'rank'|'tradition'|'isFocus'|'isCantrip'|'isInnate'>={id:'custom',name:hit.n,rank:2,tradition:'arcane',isFocus:false};
for(const changed of [{...hit,src:'Different source'},{...hit,rm:0},{...hit,a:'3'},{...hit,ar:{t:'burst',v:20}}]){
 const rejected=spellFromCompendium(changed,meta,2);
 assert.equal(rejected.saveOutcomes,undefined);
 assert.equal(rejected.manualOnly,true);
}
assert.equal(spellFromCompendium(hit,{...meta,name:'Ignite Fireworks (custom)'},2).saveOutcomes,undefined);
assert.equal(resolveSpellEntry('Befuddle',1,'arcane',1).manualOnly,false);
assert.ok(resolveSpellEntry('Fireball',3,'arcane',5).saveOutcomes);
console.log('Published spell outcome catalog: exact source identity, all ranks, all degrees, packet types, duration clocks, persistent riders, refresh isolation and rejection passed.');

// Wave 04: reconcile previously audited Player Core entries with the new outcome engine.
for(const [name,rank,condition] of [['Enfeeble',1,'Enfeebled'],['Stupefy',2,'Stupefied']] as const){
 for(let castRank=rank;castRank<=10;castRank++){
  const spell=heightenSpell(resolveSpellEntry(name,rank,'arcane',rank*2),castRank);
  assert.equal(spell.manualOnly,false);
  assert.equal(spell.damageFormula,undefined);
  assert.deepEqual(rollSpellDamagePackets(spell,()=>{throw Error('Condition-only spell must not roll damage');}),[]);
  for(const [i,d] of degrees.entries()){
   const result=resolveSpellSaveOutcome(spell,d,[],context);
   assert.equal(result.explicit,true);
   assert.deepEqual(result.packets,[]);
   assert.deepEqual(result.conditions,i===0?[]:[{name:condition,value:i,durationRounds:i===1?1:10,expiresOnId:'caster',expiresAt:'start'}]);
  }
 }
}
for(let rank=2;rank<=10;rank++){
 const spell=heightenSpell(resolveSpellEntry('Noise Blast',2,'arcane',3),rank);
 assert.equal(spell.damageFormula,rank+'d10'); // 2d10 at rank 2, +1d10/rank
 assert.equal(spell.areaRadiusFt,10);
 assert.equal(spell.rangeFt,30);
 assert.equal(spell.targetType,'aoeBurst');
 assert.equal(spell.manualOnly,false);
 assert.deepEqual(resolveSpellSaveOutcome(spell,'success',[],context).conditions,[]);
 assert.deepEqual(resolveSpellSaveOutcome(spell,'failure',[],context).conditions,[{name:'Deafened',durationRounds:1,expiresOnId:'caster',expiresAt:'start'}]);
 assert.deepEqual(resolveSpellSaveOutcome(spell,'criticalFailure',[],context).conditions,[{name:'Deafened',durationRounds:10,expiresOnId:'caster',expiresAt:'start'},{name:'Stunned',value:1}]);
}
const legacySound=resolveSpellEntry('Sound Burst',2,'arcane',3);
assert.equal(legacySound.saveOutcomes,undefined);
assert.equal(legacySound.ruleStatus,'automated');
console.log('Player Core spell migration: condition-only spells, no damage roll, audited Noise Blast scaling, legacy alias preserved.');

 // Low-rank wave 01: exact Chilling Spray scaling and caster-owned duration.
 for (let rank=1;rank<=10;rank++) {
   const spell=heightenSpell(resolveSpellEntry('Chilling Spray',1,'arcane',1),rank);
   assert.equal(spell.damageFormula,`${2*rank}d4`);
   assert.equal(spell.targetType,'aoeCone');
   assert.equal(spell.areaRadiusFt,15);
   assert.equal(spell.rangeFt,15);
   assert.equal(spell.manualOnly,false);
   for (const [degree,value] of [['criticalSuccess',0],['success',0],['failure',5],['criticalFailure',10]] as const) {
     const outcome=resolveSpellSaveOutcome(spell,degree,[],context);
     assert.equal(outcome.explicit,true);
     assert.deepEqual(outcome.conditions,value?[{name:'Chilling Spray',value,durationRounds:2,expiresOnId:'caster',expiresAt:'start'}]:[]);
   }
 }
 const chillingHit=lookupCompendiumSpell('Chilling Spray')!;
 const chillingBase:Pick<SpellEntry,'id'|'name'|'rank'|'tradition'|'isFocus'|'isCantrip'|'isInnate'>={id:'chilling',name:'Chilling Spray',rank:1,tradition:'arcane'};
 assert.equal(spellFromCompendium({...chillingHit,src:'Different source'},chillingBase,1).saveOutcomes,undefined);
 assert.equal(spellFromCompendium({...chillingHit,ar:{t:'cone',v:30}},chillingBase,1).saveOutcomes,undefined);

 // Basic saves now use the same explicit resolver, including cantrip auto-heightening.
 const simpleContext={casterId:'caster',targetId:'target',casterLevel:3};
 const resolve=(name:string,baseRank:number,focus=false)=>resolveSpellEntry(name,baseRank,'arcane',3,focus);
 const riders=(name:string,baseRank:number,degree:typeof degrees[number],focus=false)=>
   resolveSpellSaveOutcome(resolve(name,baseRank,focus),degree,[],simpleContext).conditions;
 assert.deepEqual(riders('Daze',0,'criticalFailure'),[{name:'Stunned',value:1}]);
 assert.deepEqual(riders('Frostbite',0,'criticalFailure'),[{name:'Frostbite Weakness',value:2,durationRounds:1,expiresOnId:'caster',expiresAt:'start'}]);
 assert.deepEqual(riders('Timber',0,'criticalFailure'),[{name:'Dazzled',durationRounds:1,expiresOnId:'target',expiresAt:'end'}]);
 assert.deepEqual(riders('Haunting Hymn',0,'criticalFailure'),[{name:'Deafened',durationRounds:10,expiresOnId:'caster',expiresAt:'start'}]);
 for(const d of ['failure','criticalFailure'] as const){
   assert.deepEqual(riders('Updraft',1,d,true),[{name:'Prone'}]);
   assert.deepEqual(riders('Tempest Surge',1,d,true),[{name:'Clumsy',value:2,durationRounds:1,expiresOnId:'caster',expiresAt:'start'}]);
 }
 assert.equal(resolve('Animal Allies',1).targetType,'emanation');
 assert.equal(resolve('Animal Allies',1).areaRadiusFt,5);
 assert.equal(resolve('Electric Arc',0).targetType,'multiEnemy');
 assert.equal(resolve('Electric Arc',0).damageFormula,'3d4');
 assert.equal(resolve('Timber',0).targetType,'aoeLine');
 assert.equal(resolve('Haunting Hymn',0).targetType,'aoeCone');
 assert.equal(resolve('Updraft',1,true).damageFormula,'4d6');
 assert.equal(resolve('Tempest Surge',1,true).damageFormula,'2d12');
 const timber=lookupCompendiumSpell('Timber')!;
 const timberBase:Pick<SpellEntry,'id'|'name'|'rank'|'tradition'|'isFocus'|'isCantrip'|'isInnate'>={id:'timber',name:'Timber',rank:0,tradition:'primal',isCantrip:true};
 assert.equal(spellFromCompendium({...timber,b:0},timberBase,2).saveOutcomes,undefined);
 assert.equal(spellFromCompendium(timber,{...timberBase,isCantrip:false},2).saveOutcomes,undefined);

 // Wave 03: shared basic saves for three area spells and exact persistent acid.
 for(let rank=1;rank<=10;rank++){
   const acid=heightenSpell(resolveSpellEntry('Acidic Burst',1,'arcane',1),rank);
   const fire=heightenSpell(resolveSpellEntry('Breathe Fire',1,'arcane',1),rank);
   const caustic=resolveSpellEntry('Caustic Blast',0,'arcane',rank*2);
   assert.equal(acid.damageFormula,`${2*rank}d6`);
   assert.equal(acid.targetType,'emanation');
   assert.equal(acid.areaRadiusFt,5);
   assert.equal(fire.damageFormula,`${2*rank}d6`);
   assert.equal(fire.targetType,'aoeCone');
   assert.equal(fire.areaRadiusFt,15);
   assert.equal(caustic.damageFormula,`${Math.ceil(rank/2)}d8`);
   assert.equal(caustic.targetType,'aoeBurst');
   assert.equal(caustic.areaRadiusFt,5);
   for(const degree of degrees)assert.deepEqual(resolveSpellSaveOutcome(caustic,degree,[],{...context,casterLevel:rank*2}).persistent,degree==='criticalFailure'?[{formula:String(Math.ceil(rank/2)),type:'acid'}]:[]);
 }

 // Quick-win wave: exact published damage, four-degree riders and heightened targets.
 for(let rank=3;rank<=10;rank++){
   const gravity=heightenSpell(resolveSpellEntry('Gravity Wave',3,'arcane',5),rank);
   assert.equal(gravity.manualOnly,false);
   assert.equal(gravity.damageFormula,`${2*rank}d4`);
   assert.equal(gravity.targetType,'aoeCone');
   assert.equal(gravity.areaRadiusFt,30);
   assert.equal(gravity.rangeFt,30);
   for(const degree of degrees)assert.deepEqual(
     resolveSpellSaveOutcome(gravity,degree,[],{...context,casterLevel:rank*2}).conditions,
     degree==='failure'||degree==='criticalFailure'?[{name:'Prone'}]:[]);
   const cascade=resolveSpellEntry('Pulverizing Cascade',3,'focus',rank*2,true);
   assert.equal(cascade.rank,rank);
   assert.equal(cascade.isFocus,true);
   assert.equal(cascade.damageFormula,`${5+2*(rank-3)}d6`);
   assert.equal(cascade.targetType,'aoeBurst');
   assert.equal(cascade.areaRadiusFt,10);
   assert.equal(cascade.rangeFt,120);
   assert.equal(cascade.manualOnly,false);
   assert.equal(validateSpellSaveOutcomes(cascade,rank*2),undefined);
 }
 const fearBase=resolveSpellEntry('Fear',1,'occult',1);
 for(let rank=1;rank<=10;rank++){
   const fear=heightenSpell(fearBase,rank);
   assert.equal(fear.targetType,rank>=3?'multiEnemy':'singleEnemy');
   assert.deepEqual(fear.targetCount,rank>=3?{min:1,max:5}:undefined);
   for(const [i,degree] of degrees.entries())assert.deepEqual(
     resolveSpellSaveOutcome(fear,degree,[],{...context,casterLevel:rank*2}).conditions,
     i===0?[]:i===3?[{name:'Frightened',value:3},{name:'Fleeing',durationRounds:1,expiresOnId:'caster',expiresAt:'start'}]:[{name:'Frightened',value:i}]);
 }
 const slowBase=resolveSpellEntry('Slow',3,'arcane',5);
 for(let rank=3;rank<=10;rank++){
   const slow=heightenSpell(slowBase,rank);
   assert.equal(slow.targetType,rank>=6?'multiEnemy':'singleEnemy');
   assert.deepEqual(slow.targetCount,rank>=6?{min:1,max:10}:undefined);
   for(const [i,degree] of degrees.entries())assert.deepEqual(
     resolveSpellSaveOutcome(slow,degree,[],{...context,casterLevel:rank*2}).conditions,
     i===0?[]:[{name:'Slowed',value:i===3?2:1,durationRounds:i===1?1:10,expiresOnId:'caster',expiresAt:'start'}]);
 }
 const gravityHit=lookupCompendiumSpell('Gravity Wave')!;
 const gravityBase:Pick<SpellEntry,'id'|'name'|'rank'|'tradition'|'isFocus'|'isCantrip'|'isInnate'>={id:'gravity',name:'Gravity Wave',rank:3,tradition:'arcane'};
 for(const altered of [{...gravityHit,src:'Other source'},{...gravityHit,ar:{t:'cone',v:15}},{...gravityHit,b:1}]){
   assert.equal(spellFromCompendium(altered,gravityBase,3).saveOutcomes,undefined);
 }
 console.log('Quick-win spell wave: damage scaling, source gating, exact conditions and heightened target counts passed.');

 // Shared Sickened recovery: no spell-name or focus requirement.
 for(let rank=1;rank<=10;rank++){
   const ash=resolveSpellEntry('Ashen Wind',1,'focus',rank*2,true);
   assert.equal(ash.manualOnly,false);
   assert.equal(ash.targetType,'aoeBurst');
   assert.equal(ash.rangeFt,120);
   for(const [i,degree] of degrees.entries()){
     const result=resolveSpellSaveOutcome(ash,degree,[],{...context,casterLevel:rank*2,spellDC:23});
     assert.deepEqual(result.conditions,i<2?[]:[{name:'Sickened',value:i-1,spellDC:23,counteractTarget:{kind:'spell',rank,dc:23}}]);
     assert.deepEqual(result.packets,[]);
   }
 }
 for(let rank=2;rank<=10;rank++){
   const vomit=heightenSpell(resolveSpellEntry('Vomit Swarm',2,'arcane',3),rank);
   assert.equal(vomit.manualOnly,false);
   assert.equal(vomit.damageFormula,rank+'d8');
   assert.equal(vomit.targetType,'aoeCone');
   for(const [i,degree] of degrees.entries()){
     const result=resolveSpellSaveOutcome(vomit,degree,[],{...context,spellDC:19});
     assert.deepEqual(result.conditions,i<2?[]:[{name:'Sickened',value:1,spellDC:19,counteractTarget:{kind:'spell',rank,dc:19}}]);
   }
   assert.deepEqual(resolveSpellSaveOutcome(vomit,'failure',[],context).conditions,[{name:'Sickened',value:1}]);
 }

 // Fixed persistent damage is scaled once at compile time and then ticks normally.
 for(let rank=2;rank<=10;rank++){
   const bone=heightenSpell(resolveSpellEntry('Bone Spray',2,'arcane',3),rank);
   assert.equal(bone.damageFormula,rank+'d10');
   assert.equal(bone.targetType,'aoeCone');
   assert.equal(bone.areaRadiusFt,15);
   for(const [i,d] of degrees.entries()){
     const out=resolveSpellSaveOutcome(bone,d,[],context);
     assert.deepEqual(out.persistent,i?[{type:'bleed',formula:String(Math.max(1,Math.floor((rank-1)*[0,.5,1,2][i])))}]:[]);
   }
   const feral=heightenSpell(resolveSpellEntry('Feral Shades',2,'arcane',3),rank);
   assert.deepEqual(feral.damageComponents,[{formula:rank+'d4',type:'slashing'},{formula:rank+'d4',type:'void'}]);
   assert.deepEqual(feral.saveModifiers,[{type:'status',value:-2,whenAny:['self:condition:prone','self:persistent-damage:bleed']}]);
 }
 for(let rank=1;rank<=10;rank++){
   const blast=resolveSpellEntry('Unraveling Blast',1,'focus',rank*2,true);
   assert.equal(blast.damageFormula,(3*rank-1)+'d4');
   assert.deepEqual(resolveSpellSaveOutcome(blast,'failure',[],context).conditions,[{name:'Off-Guard',durationRounds:1,expiresOnId:'target',expiresAt:'start'}]);
   assert.deepEqual(resolveSpellSaveOutcome(blast,'criticalFailure',[],context).conditions,[{name:'Stunned',value:1},{name:'Off-Guard',durationRounds:1,expiresOnId:'caster',expiresAt:'start'}]);
 }

 // Fixed radial push outcomes, including condition-only Pushing Gust.
 for(let rank=1;rank<=10;rank++){
   const rubble=heightenSpell(resolveSpellEntry('Pummeling Rubble',1,'arcane',1),rank);
   const gale=resolveSpellEntry('Gale Blast',0,'primal',rank*2);
   const gust=resolveSpellEntry('Pushing Gust',1,'focus',rank*2,true);
   assert.equal(rubble.damageFormula,(2*rank)+'d4');
   assert.equal(gale.damageFormula,rank+'d6');
   assert.equal(gale.targetType,'emanation');
   assert.equal(gust.damageFormula,undefined);
   for(const [i,d] of degrees.entries()){
     for(const spell of [rubble,gale]){
       const out=resolveSpellSaveOutcome(spell,d,[],{...context,casterLevel:rank*2});
       assert.deepEqual(out.forcedMovement,i<2?undefined:{direction:'away',feet:i===2?5:10});
     }
     const out=resolveSpellSaveOutcome(gust,d,[],{...context,casterLevel:rank*2});
     assert.deepEqual(out.forcedMovement,i===0?undefined:{direction:'away',feet:i===1?5:10});
     assert.deepEqual(out.conditions,i===3?[{name:'Prone'}]:[]);
   }
 }

 // Shared placement: no action debit or reaction; respect blockers and footprint.
 {
   const caster={id:'caster',x:1,y:2,zFt:0,size:'Medium',side:'pc',conditions:[],actionsRemaining:3} as unknown as Combatant;
   const target={id:'target',x:2,y:2,zFt:0,size:'Medium',side:'enemy',conditions:[{name:'Taking Cover'}],actionsRemaining:2,diagonalStepsThisTurn:1} as unknown as Combatant;
   const grid={gridWidth:8,gridHeight:8};
   const push={direction:'away' as const,feet:10};
   const empty=new Map<string,GridTile>();
   const moved=settleRadialForcedMovement([caster,target],caster.id,target.id,push,grid,empty);
   assert.equal(moved.status,'moved');
   assert.equal(moved.distanceFt,10);
   assert.equal(moved.state[1].x,4);
   assert.equal(moved.state[1].actionsRemaining,2);
   assert.equal(moved.state[1].diagonalStepsThisTurn,1);
   assert.equal(moved.state[1].conditions.some(c=>c.name==='Taking Cover'),false);
   const wall=new Map<string,GridTile>([['4,2',{x:4,y:2,terrain:'wall'} as GridTile]]);
   assert.equal(settleRadialForcedMovement([caster,target],caster.id,target.id,push,grid,wall).state[1].x,3);
   const occupied={...target,id:'other',x:3,conditions:[]};
   assert.equal(settleRadialForcedMovement([caster,target,occupied],caster.id,target.id,push,grid,empty).status,'blocked');
   const hazard=new Map<string,GridTile>([['3,2',{x:3,y:2,terrain:'hazard'} as GridTile]]);
   assert.equal(settleRadialForcedMovement([caster,target],caster.id,target.id,push,grid,hazard).status,'manual');
   const intoHazard=settleRadialForcedMovement([caster,target],caster.id,target.id,push,grid,hazard,{stopAtGroundConsequence:true});
   assert.equal(intoHazard.status,'moved');assert.equal(intoHazard.state[1].x,3);assert.equal(intoHazard.distanceFt,5);
   const drop=new Map<string,GridTile>([['3,2',{x:3,y:2,terrain:'open',elevationFt:-10}]]);
   const intoDrop=settleRadialForcedMovement([caster,target],caster.id,target.id,push,grid,drop,{stopAtGroundConsequence:true});
   assert.equal(intoDrop.status,'moved');assert.equal(intoDrop.state[1].zFt,-10);
   const ledge=new Map<string,GridTile>([['3,2',{x:3,y:2,terrain:'open',elevationFt:5} as GridTile]]);
   assert.equal(settleRadialForcedMovement([caster,target],caster.id,target.id,push,grid,ledge).status,'manual');
   const held={...target,conditions:[{name:'Grabbed' as const}]};
   assert.equal(settleRadialForcedMovement([caster,held],caster.id,target.id,push,grid,empty).status,'manual');
   const knownHeld={...target,conditions:[{name:'Grabbed' as const,sourceId:caster.id,holdingReachFt:5,spellDC:18}]};
   assert.equal(settleRadialForcedMovement([caster,knownHeld],caster.id,target.id,push,grid,empty).status,'manual');
   assert.equal(settleRadialForcedMovement([caster,knownHeld],caster.id,target.id,push,grid,empty,{forceCheck:{total:17,natural:10}}).status,'blocked');
   assert.equal(settleRadialForcedMovement([caster,knownHeld],caster.id,target.id,push,grid,empty,{forceCheck:{total:18,natural:1}}).status,'blocked');
   const released=settleRadialForcedMovement([caster,knownHeld],caster.id,target.id,push,grid,empty,{forceCheck:{total:18,natural:10}});
   assert.equal(released.status,'moved');
   assert.equal(released.state[1].conditions.some(c=>c.name==='Grabbed'),false);
   const secondHolder={...caster,id:'holder',x:2,y:3};
   const multipleHolds={...knownHeld,conditions:[...knownHeld.conditions,{name:'Restrained' as const,sourceId:secondHolder.id,holdingReachFt:5,spellDC:22}]};
   assert.equal(settleRadialForcedMovement([caster,multipleHolds,secondHolder],caster.id,target.id,push,grid,empty,{forceCheck:{total:18,natural:10}}).status,'blocked');

   const large={...target,size:'Large' as const};
   const largeWall=new Map<string,GridTile>([['4,3',{x:4,y:3,terrain:'wall'} as GridTile]]);
   assert.equal(settleRadialForcedMovement([caster,large],caster.id,target.id,push,grid,largeWall).status,'blocked');
   const sp=resolveSpellEntry('Pummeling Rubble',1,'arcane',1);
   assert.ok(validateExplicitSaveOutcomes(sp.saveOutcomes,1)); // non-spell consumers fail closed
   assert.equal(validateSpellSaveOutcomes(sp,1),undefined);
   assert.ok(validateSpellSaveOutcomes({...sp,saveOutcomes:{...sp.saveOutcomes!,failure:{...sp.saveOutcomes!.failure,forcedMovement:{direction:'away',feet:7}}}},1));
 }

 // Complete reviewed variable-action profiles: source, rank, cost, traits,
 // save outcome and geometry must agree before payment.
 assert.equal(catalog.variantRecords.length,3);
 assert.equal(new Set([...catalog.records,...catalog.variantRecords].map(r=>r.id)).size,36);
 for(const source of catalog.variantRecords){
   const raw=archive.get(source.id);
   assert.ok(raw);
   assert.equal(raw.file,source.file);
   assert.equal(raw.name,source.name);
   assert.deepEqual(raw.publication,source.publication);
   assert.equal(raw.system.time.value,source.root.actions);
   assert.deepEqual(raw.system.traits.value,source.root.traits);
   assert.equal(raw.system.defense.save.statistic,source.saveType);
   assert.equal(raw.system.defense.save.basic,source.basic);
   for(let rank=1;rank<=10;rank++){
     const spell=heightenSpell(resolveSpellEntry(source.name,source.baseRank,'arcane',1),rank);
     assert.equal(spell.manualOnly,false,source.name);
     assert.equal(spell.publishedSpellSourceId,source.id);
     assert.deepEqual(availableCastCosts(spell,rank*2),[1,2,3]);
     assert.equal(validateCastVariants(spell,rank*2),undefined);
     for(const actions of [1,2,3] as const){
       const variant=resolveCastVariant(spell,actions,rank*2);
       assert.ok(variant.ok);
       assert.equal(variant.spell.actions,actions);
       assert.equal(variant.spell.castVariants,undefined);
       const expected=source.rankProfiles.find(r=>r.rank===rank)!.variants.find(v=>v.actions===actions)!;
       assert.deepEqual(variant.spell.traits,expected.traits);
       assert.equal(variant.spell.targetType,expected.targetType);
       assert.equal(variant.spell.rangeFt,expected.rangeFt);
       assert.deepEqual(variant.spell.saveOutcomes,expected.saveOutcomes);
       assert.equal(validateSpellSaveOutcomes(variant.spell,rank*2),undefined);
       for(const d of degrees)resolveSpellSaveOutcome(variant.spell,d,[],{...context,casterLevel:rank*2});
     }
   }
 }
 {
   const get=(name:string,rank:number,cost:1|2|3)=>{
     const sp=heightenSpell(resolveSpellEntry(name,1,'arcane',1),rank);
     const selected=resolveCastVariant(sp,cost,rank*2);
     assert.ok(selected.ok);
     return selected.spell;
   };
   for(let rank=1;rank<=10;rank++){
     const one=get('Concordant Choir',rank,1),two=get('Concordant Choir',rank,2),three=get('Concordant Choir',rank,3);
     assert.equal(one.damageFormula,rank+'d4');
     assert.equal(two.damageFormula,(rank*2)+'d4');
     assert.equal(three.damageFormula,(rank*2)+'d4');
     assert.equal(one.traits?.includes('manipulate'),false);
     assert.equal(two.traits?.includes('manipulate'),true);
     assert.equal(three.areaRadiusFt,30);
     const ram=get('Kinetic Ram',rank,2);
     assert.equal(ram.damageFormula,'1d6');
     assert.equal(resolveSpellSaveOutcome(ram,'failure',[{amount:6,type:'bludgeoning'}],context).packets.length,0);
     const crit=resolveSpellSaveOutcome(ram,'criticalFailure',[{amount:6,type:'bludgeoning'}],context);
     assert.equal(crit.packets[0].amount,6);
     assert.deepEqual(crit.forcedMovement,{direction:'away',feet:40});
     assert.deepEqual(crit.conditions,[{name:'Prone'}]);
     const pull=get('Gravitational Pull',rank,3);
     assert.deepEqual(pull.targetCount,{min:1,max:5});
     assert.deepEqual(resolveSpellSaveOutcome(pull,'failure',[],context).forcedMovement,{direction:'toward',feet:10});
     assert.deepEqual(resolveSpellSaveOutcome(get('Gravitational Pull',rank,2),'failure',[],context).forcedMovement,{direction:'toward',feet:20});
   }
   const hit=lookupCompendiumSpell('Concordant Choir')!;
   const meta:Pick<SpellEntry,'id'|'name'|'rank'|'tradition'|'isFocus'|'isCantrip'|'isInnate'>={id:'choir',name:hit.n,rank:1,tradition:'divine'};
   for(const wrong of [{...hit,src:'Other source'},{...hit,rng:'60 feet'},{...hit,a:'2'},{...hit,t:['concentrate','fire']}]){
     const spell=spellFromCompendium(wrong,meta,1);
     assert.equal(spell.rankProfiles,undefined);
   }
   const choir=resolveSpellEntry('Concordant Choir',1,'divine',1);
   const bad=structuredClone(choir);
   bad.castVariants!.variants[0].traits=['concentrate','fire'];
   assert.ok(validateCastVariants(bad,1));
   const caster={id:'caster',x:1,y:2,zFt:0,size:'Medium',side:'pc',conditions:[],weapons:[]} as unknown as Combatant;
   const target={id:'target',x:5,y:2,zFt:0,size:'Medium',side:'enemy',conditions:[],weapons:[]} as unknown as Combatant;
   const pulled=settleRadialForcedMovement([caster,target],caster.id,target.id,{direction:'toward',feet:20},{gridWidth:8,gridHeight:8},new Map());
   assert.equal(pulled.status,'moved');
   assert.equal(pulled.state[1].x,2);
   assert.equal(pulled.distanceFt,15);
 }
