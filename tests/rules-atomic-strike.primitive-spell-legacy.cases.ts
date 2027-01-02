import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import './rules-atomic-strike.primitive-spell-canker.cases';

// Reviewed legacy-only roots: exact OGL provenance, no remaster-name fallback.
// All five use the ordinary primitive transaction, with rank-specific damage.
for(const [name,base,tradition] of [['Agonizing Despair',3,'occult'],['Acid Arrow',2,'arcane'],['Admonishing Ray',1,'arcane'],['Inkshot',1,'occult']] as const){
 for(const rank of [base,base+2]){
  const spell=resolvePrimitiveSpell(name,rank,tradition,2*rank-1);
  const caster={...spellHero,level:2*rank-1,heroPoints:0,spellcasters:[{...directCaster,tradition,spellDC:25,attackBonus:25,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
  const target={...saveEnemy,ac:20,currentHp:300,maxHp:300,tempHp:0,conditions:[],traits:[],resistances:[],weaknesses:[],immunities:[]};
  const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
  assert.ok(option?.usable,name);
  const profile=primitiveSpellRow(option.spell,caster,2);
  assert.ok(profile?.nativeOnly,name);
  assert.equal(primitiveSpellRow({...option.spell,sourceBook:'Pathfinder Player Core'},caster,2),undefined);
  const request=compiledEffectSpellRequest('legacy:'+name+':'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
  const geometry={...spellGeometry,lightSources:[]};
  assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed,name);
  const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>name==='Agonizing Despair'?.01:.99});
  assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
  assert.equal(result.snapshot.state[0].actionsRemaining,1);
  assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
  const after=result.snapshot.state[1];
  assert.ok(after.currentHp<300);
  if(name==='Agonizing Despair')assert.equal(after.conditions.find(c=>c.name==='Frightened')?.value,3);
  if(name==='Acid Arrow')assert.ok(after.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType?.toLowerCase()==='acid'));
  if(name==='Inkshot')assert.equal(after.conditions.find(c=>c.name==='Dazzled')?.durationRounds,10);
 }
}

// Exact legacy creature-only basic save, and independent condition fanout.
import boltGravityCatalog from '../src/data/compendium/primitive-spell-actions.json';
import {primitiveRankTargetMaximum} from '../src/lib/rules/core/primitiveSpellProgramChoice.mjs';
{
 const row=boltGravityCatalog.records.find(r=>r.sourceId==='spells:PVXqMko4yGgw90uo')!;
 assert.deepEqual([3,4,5,6,7,8,9,10].map(rank=>primitiveRankTargetMaximum(row,rank)),[1,1,2,2,3,3,4,4]);
 const spell=resolvePrimitiveSpell("Heart's Desire",5,'focus',9,true);
 assert.deepEqual(spell.targetCount,{min:1,max:2});
}

{
 const rows=boltGravityCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>;targetHeightening?:{rank:number;max:number};manualFollowups?:string[]}[];
 const bolt=rows.find(r=>r.sourceId==='spells:zK0e9d9DSnxC4eAD')!;
 assert.equal(bolt.profiles['2'][1].input.formula,'4d12');
 assert.equal(bolt.profiles['4'][1].input.formula,'6d12');
 assert.equal(bolt.profiles['2'][0].input.statistic,'reflex');
 assert.equal(bolt.profiles['2'][1].input.multiplierBinding,'basic-save-degree');
 assert.ok(bolt.manualFollowups?.length);
 const gravity=rows.find(r=>r.sourceId==='spells:gC3oEJ4WByq1LRO8')!;
 assert.deepEqual(gravity.targetHeightening,{rank:4,max:5});
 assert.deepEqual(gravity.profiles['2'][1].input.then.map((s:any)=>s.input.name),['Prone','Encumbered']);
 assert.deepEqual(gravity.profiles['2'][3].input.then.map((s:any)=>s.input.name),['Encumbered']);
 assert.equal(gravity.profiles['2'][3].input.then[0].input.duration.value,1);
 assert.ok(gravity.manualFollowups?.length);
}

// Source-reviewed condition and attack profiles; partial clauses are explicit.
import {validSpellOutcomeCondition} from '../src/lib/rules/integration/spellSaveOutcomes';
{
 const rows=boltGravityCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>;targetHeightening?:{rank:number;max:number};manualFollowups?:string[]}[];
 const paralyze=rows.find(r=>r.sourceId==='spells:DCQHaLrYXMI37dvW')!;
 assert.deepEqual(paralyze.targetHeightening,{rank:7,max:10});
 assert.equal(paralyze.profiles['3'][1].input.then[0].input.duration.value,4);
 assert.equal(paralyze.profiles['3'][2].input.then[0].input.duration.value,1);
 assert.equal(paralyze.profiles['3'][3].input.then[0].input.name,'Stunned');
 assert.ok(validSpellOutcomeCondition({name:'Paralyzed',durationRounds:4,expiresOn:'caster',expiresAt:'start'}));
 const chatter=rows.find(r=>r.sourceId==='spells:JHntYF0SbaWKq7wR')!;
 assert.deepEqual(chatter.targetHeightening,{rank:7,max:5});
 assert.deepEqual(chatter.profiles['3'].slice(1).map((s:any)=>s.input.then[0].input.duration.value),[10,3,1]);
 const stone=rows.find(r=>r.sourceId==='spells:pRKaEXnjGJXbPHPC')!;
 const branches=stone.profiles['3'][1].input.branches;
 assert.deepEqual(branches.failure,[]);
 assert.equal(branches.success[0].input.packets[0].formula,'4d6');
 assert.equal(branches.criticalSuccess[0].input.multiplier,2);
 assert.equal(paralyze.manualFollowups,undefined);
 for(const row of [chatter,stone])assert.ok(row.manualFollowups?.length);
}

// Source-reviewed rank 1–3 follow-up; ordinary programs only, incomplete riders explicit.
{
 const rows=boltGravityCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>;baseRank:number;rangeText?:string;manualFollowups?:string[]}[];
 const nightmare=rows.find(r=>r.sourceId==='spells:DU5daB09xwfE1y38')!;
 assert.deepEqual(nightmare.profiles['1'].slice(1).map((s:any)=>s.input.then[0].input.value),[3,2,1]);
 assert.equal(nightmare.profiles['1'][0].input.statistic,'will');
 for(const [id,rank,formula,mode] of [
  ['spells:sUr5KCpeE6AXfvPp','3','4d6','melee'],
  ['spells:0qDJm5z3QVtkb3aD','3','6d6','ranged'],
  ['spells:NWIDE4XKtL3Nb4pO','4','4d12','ranged'],
  ['spells:Y89dDWlECxG2vIeH','5','5d10','melee'],
 ] as const){
  const row=rows.find(r=>r.sourceId===id)!;
  const p=row.profiles[rank] as any;
  const [check,branch]=Array.isArray(p)?p:p.alternatives['no-push'];
  assert.equal(check.input.rangeMode,mode);
  assert.deepEqual(branch.input.branches.failure,[]);
  assert.equal(branch.input.branches.success.find((s:any)=>s.primitive==='damage.combat-application').input.packets[0].formula,formula);
  assert.equal(branch.input.branches.criticalSuccess.find((s:any)=>s.primitive==='damage.combat-application').input.multiplier,2);
  if(mode==='melee')assert.equal(row.rangeText,'touch');
  if(id!=='spells:NWIDE4XKtL3Nb4pO'&&id!=='spells:0qDJm5z3QVtkb3aD')assert.ok(row.manualFollowups?.length);
 }
 assert.equal(nightmare.manualFollowups,undefined);
}

import primitiveSpellData from '../src/data/compendium/primitive-spell-actions.json';
import {liveCompiledModifiers as readPrimitiveModifiers} from '../src/lib/rules/integration/liveCompiledEffects';

 // Source-pinned cold attacks: independent degree branches and ordinary timed
 // status modifier receipt, including effective-rank heightening for cantrips.
 for(const [name,cantrip] of [['Snowball',false],['Ray of Frost',true]] as const){
  for(const rank of [1,3]){
   const spell=resolvePrimitiveSpell(name,cantrip?0:rank,'arcane',2*rank-1);
   const caster={...spellHero,level:2*rank-1,heroPoints:0,spellcasters:[{...directCaster,tradition:'arcane' as const,attackBonus:10,slotsMax:cantrip?{}:{[rank]:1},slotsUsed:{},spells:[spell]}]};
   const row=primitiveSpellData.records.find(r=>r.name===name)!;
   const steps=(row.profiles as Record<string,unknown>)[String(rank)] as {input?:{branches?:Record<string,{primitive:string;input:{value?:number;packets?:{formula:string}[]}}[]>}}[];
   assert.equal(steps[1].input?.branches?.criticalSuccess[1].input.value,-10);
   assert.equal(steps[1].input?.branches?.success[1]?.input.value,cantrip?undefined:-5);
   assert.equal(steps[1].input?.branches?.success[0].input.packets?.[0].formula,(2+(rank-1)*(cantrip?1:2))+'d4');
   for(const [natural,penalty] of [[1,0],[10,cantrip?0:-5],[20,-10]] as const){
    const target={...saveEnemy,ac:20,currentHp:300,maxHp:300,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[]};
    const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
    assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly,name);
    const request=compiledEffectSpellRequest('cold-speed:'+name+':'+rank+':'+natural,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
    const preview=previewCompiledEffectSpell(initial,request,spellGeometry);
    assert.ok(preview.allowed,name+': '+JSON.stringify(preview));
    const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>(natural-.5)/20});
    assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
    assert.equal(result.snapshot.state[0].actionsRemaining,1);
    if(!cantrip)assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
    assert.equal(result.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='primitive.native-timed-modifier'),penalty!==0);
    assert.equal(readPrimitiveModifiers(result.snapshot.state[1],'all-speeds',[]).some(m=>m.value===penalty&&m.applicable!==false),penalty!==0);
   }
  }
 }

import {adjacentTerrainCells,bindTemporaryTerrain,planTemporaryTerrainDamage} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
{
 const row=(boltGravityCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>;manualFollowups?:string[]}[]).find(r=>r.sourceId==='spells:NWIDE4XKtL3Nb4pO')!;
 const zone=(rank:string,degree:string)=>row.profiles[rank][1].input.branches[degree][0].input;
 const policy=zone('4','success');
 assert.deepEqual(policy.damage,{formula:'2d4',type:'acid',trigger:'enter-area-or-start-turn'});
 assert.deepEqual(zone('4','criticalSuccess'),policy);
 assert.deepEqual(row.profiles['4'][1].input.branches.failure,[]);
 assert.equal(row.manualFollowups,undefined);
 const board={id:'acid-zone-test',gridWidth:8,gridHeight:8};
 const tiles=new Map();
 const target={...saveEnemy,x:3,y:3,zFt:0,size:'Medium' as const};
 const cells=adjacentTerrainCells(target,board,tiles);
 assert.equal(cells.length,9);
 const grant=bindTemporaryTerrain(policy,{id:'acid-zone',sourceId:row.sourceId},board,tiles,cells,{originId:'caster',recipientId:target.id,clock:{kind:'combat',encounterId:board.id,turnOwnerId:'caster',phase:'during-turn',turnCapOnly:true}});
 const outside={...target,x:1,y:3},inside={...target,x:2,y:3};
 const entry=planTemporaryTerrainDamage([grant],board,tiles,{kind:'movement-entry',previous:outside,actor:inside});
 assert.equal(entry.length,1);
 assert.equal(entry[0].formula,'2d4');
 assert.equal(planTemporaryTerrainDamage([grant],board,tiles,{kind:'movement-entry',previous:inside,actor:target}).length,0);
 assert.equal(planTemporaryTerrainDamage([grant],board,tiles,{kind:'turn-start',actor:inside}).length,1);
 assert.equal(planTemporaryTerrainDamage([grant],board,tiles,{kind:'turn-end',actor:inside}).length,0);
 assert.equal(planTemporaryTerrainDamage([grant],board,tiles,{kind:'turn-start',actor:outside}).length,0);
}

import {primitiveProgramChoices,selectPrimitiveSpellProgram} from '../src/lib/rules/core/primitiveSpellProgramChoice.mjs';
import {resolvePsiAcquisition} from '../src/lib/rules/spellcasting/psychicAcquisition';
import {psiBaseSpell} from '../src/lib/rules/spellcasting/psychicCantrips';
{
 const row=boltGravityCatalog.records.find(r=>r.sourceId==='spells:sUr5KCpeE6AXfvPp')!;
 assert.deepEqual(primitiveProgramChoices(row,1)?.map((x:any)=>x.key),['no-push','push']);
 assert.equal(selectPrimitiveSpellProgram(row,1,undefined),undefined);
 const ordinary=selectPrimitiveSpellProgram(row,1,'no-push') as any[];
 const pushed=selectPrimitiveSpellProgram(row,1,'push') as any[];
 assert.deepEqual(ordinary[1].input.branches.success,pushed[1].input.branches.success);
 assert.deepEqual(ordinary[1].input.branches.failure,pushed[1].input.branches.failure);
 assert.equal(pushed[1].input.branches.criticalSuccess.at(-1).input.feet,10);
 assert.equal(ordinary[1].input.branches.criticalSuccess.length,1);
 const acquired=resolvePsiAcquisition('Imaginary Weapon',1)!;
 assert.ok(acquired);
 const projected=psiBaseSpell(acquired,1);
 assert.equal(projected.manualOnly,false);
 assert.equal(projected.isSpellAttack,true);
 assert.equal(projected.rangeFt,5);
}

import {reviewedFlySpeed} from '../src/lib/rules/combat/reachability';
import {tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
{
 const spell=resolvePrimitiveSpell('Propelling Air Stream',1,'arcane',1);
 for(const roll of [.01,.99]){
  const caster={...spellHero,heroPoints:0,spellcasters:[{...directCaster,attackBonus:5,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
  const target={...saveEnemy,ac:20,currentHp:200,maxHp:200,tempHp:0,conditions:[],traits:[],resistances:[],weaknesses:[],immunities:[]};
  const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
  const request=compiledEffectSpellRequest('air-stream:'+roll,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},target.id);
  assert.equal(reviewedFlySpeed(caster),undefined);
  const result=executeCompiledEffectSpell(initial,request,0,{...spellGeometry,lightSources:[]},{next:()=>roll});
  assert.equal(result.status,'completed',JSON.stringify(result));
  const after=result.snapshot.state[0];
  assert.equal(after.actionsRemaining,1);
  assert.equal(after.spellcasters?.[0].slotsUsed[1],1);
  assert.equal(reviewedFlySpeed(after),15);
  assert.equal(reviewedFlySpeed(result.snapshot.state[1]),undefined);
  const first=tickLiveCompiledEffects(after,[caster.id],'end');
  assert.equal(reviewedFlySpeed(first),15);
  assert.equal(reviewedFlySpeed(tickLiveCompiledEffects(first,[target.id],'end')),15);
  assert.equal(reviewedFlySpeed(tickLiveCompiledEffects(first,[caster.id],'end')),undefined);
 }
}

 // Source-reviewed partial low-rank casts. Incomplete secondary mechanics are
 // surfaced explicitly rather than replacing the native initial effect.
 {
  const rows=boltGravityCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>;manualFollowups?:string[];conditionalDice?:boolean}[];
  const row=(id:string)=>rows.find(r=>r.sourceId===id)!;
  const packets=(id:string,rank:number,degree:string)=>row(id).profiles[String(rank)][1].input.branches[degree][0].input;
  const holy='spells:DyiD239dNS7RIxZE',winter='spells:DeNz6eAUlE0IE9U3',words='spells:yafsV0ni7rFgqJBj',zenith='spells:Yrek2Yd4k3DPC2zV';
  assert.equal(row(holy).conditionalDice,true);
  assert.deepEqual(packets(holy,3,'success').packets,[{formula:'5d6',type:'fire'},{formula:'5d6',type:'spirit',recipientTrait:'unholy'}]);
  assert.deepEqual(packets(holy,5,'criticalSuccess').packets,[{formula:'9d6',type:'fire'},{formula:'9d6',type:'spirit',recipientTrait:'unholy'}]);
  assert.equal(packets(holy,3,'criticalSuccess').multiplier,2);
  assert.equal(packets(winter,1,'criticalSuccess').multiplier,1);
  assert.deepEqual(packets(winter,3,'criticalSuccess').packets,[{formula:'3d8',type:'piercing'}]);
  assert.deepEqual(packets(words,3,'criticalSuccess').packets,[{formula:'6d6',type:'sonic'}]);
  assert.equal(packets(words,3,'criticalSuccess').multiplier,2);
  assert.equal(row(zenith).profiles['1'][0].input.statistic,'fortitude');
  assert.deepEqual(row(zenith).profiles['1'].slice(1).map(s=>[s.input.when.degree,s.input.then[0].input.name,s.input.then[0].input.duration.value]),[['criticalFailure','Blinded',1],['failure','Dazzled',1],['success','Dazzled',1]]);
  for(const id of [holy,winter,zenith])assert.ok(row(id).manualFollowups?.length);
 }
 // Conditional spirit packet uses exact unholy taxonomy, not alignment or
 // void healing. Verify actual acquired cast and action/slot settlement.
 for(const unholy of [false,true])for(const critical of [false,true]){
  const spell=resolvePrimitiveSpell('Holy Light',3,'divine',5);
  const caster={...spellHero,level:5,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,attackBonus:10,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
  const target={...saveEnemy,ac:20,currentHp:100,maxHp:100,tempHp:0,conditions:[],traits:unholy?['unholy']:[],resistances:[],weaknesses:[],immunities:[]};
  const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
  assert.ok(option?.usable);
  assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
  const request=compiledEffectSpellRequest('holy-light:'+unholy+':'+critical,{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},target.id);
  const geometry={...spellGeometry,lightSources:[]};
  assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed);
  let draws=0;
  const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>draws++===0?(critical?.99:.725):.01});
  assert.equal(result.status,'completed',JSON.stringify(result));
  assert.equal(result.snapshot.state[0].actionsRemaining,1);
  assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
  assert.equal(result.snapshot.state[1].currentHp,100-5*(unholy?2:1)*(critical?2:1));
 }

 // Native initial focus-spell damage; secondary impalement mechanics are
 // intentionally manual until their source-owned lifecycle is available.
 {
  const rows=boltGravityCatalog.records as unknown as {sourceId:string;focus:boolean;cost:number;profiles:Record<string,any[]>;manualFollowups?:string[]}[];
  for(const [id,rank,base,high] of [['spells:dQ7LrD2HxJoCzi2M',1,'1d8','10d8'],['spells:ECApRjIIxD0JogOa',3,'6d6','20d6']] as const){
   const row=rows.find(r=>r.sourceId===id)!;
   assert.equal(row.focus,true);
   assert.equal(row.cost,2);
   assert.ok(row.manualFollowups?.length);
   assert.equal(Object.keys(row.profiles).length,11-rank);
   const table=row.profiles[String(rank)][1].input.branches;
   assert.deepEqual(table.failure,[]);
   assert.deepEqual(table.criticalFailure,[]);
   assert.deepEqual(table.success[0].input.packets,[{formula:base,type:'piercing'}]);
   assert.equal(table.success[0].input.multiplier,1);
   assert.equal(table.criticalSuccess[0].input.multiplier,2);
   assert.deepEqual(row.profiles['10'][1].input.branches.success[0].input.packets,[{formula:high,type:'piercing'}]);
  }
 }

 // Barbed Spear attaches one exact additive grant on either hit degree.
 {
  const row=(boltGravityCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>}[]).find(r=>r.sourceId==='spells:dQ7LrD2HxJoCzi2M')!;
  for(const steps of Object.values(row.profiles)){
   const branches=steps[1].input.branches;
   for(const degree of ['success','criticalSuccess'])assert.deepEqual(branches[degree][1].input,{recipient:'recipient',conditionId:'conditions:i3OJZU2nk64Df3xm',name:'Clumsy',value:1,duration:{value:10,unit:'round'},interactRecovery:'self-athletics',conditionValueMode:'additive'});
   assert.deepEqual(branches.failure,[]);
   assert.deepEqual(branches.criticalFailure,[]);
  }
 }

 // Stone Lance: exact hit-gated source-owned impalement across all ranks.
 {
  const row=(boltGravityCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>}[]).find(r=>r.sourceId==='spells:ECApRjIIxD0JogOa')!;
  for(const steps of Object.values(row.profiles)){
   const branches=steps[1].input.branches;
   for(const degree of ['success','criticalSuccess'])assert.deepEqual(branches[degree][1],{primitive:'condition.impalement',input:{recipient:'recipient',degree,grounding:'board-at-hit',duration:{value:10,unit:'round'}}});
   assert.deepEqual(branches.failure,[]);
   assert.deepEqual(branches.criticalFailure,[]);
  }
 }

 // Winter Bolt: both hit degrees use full (not doubled) initial piercing,
 // and the exact degree is retained for the separately delayed cold burst.
 {
  const row=(boltGravityCatalog.records as unknown as {sourceId:string;profiles:Record<string,any[]>}[]).find(r=>r.sourceId==='spells:DeNz6eAUlE0IE9U3')!;
  assert.equal(Object.keys(row.profiles).length,10);
  for(const [rank,steps] of Object.entries(row.profiles)){
   const branches=steps[1].input.branches;
   for(const degree of ['success','criticalSuccess']){
    assert.equal(branches[degree][0].input.multiplier,1);
    assert.deepEqual(branches[degree][0].input.packets,[{formula:rank+'d8',type:'piercing'}]);
    assert.deepEqual(branches[degree][1],{primitive:'condition.lodged-projectile',input:{recipient:'recipient',degree,trigger:'recipient-next-turn-end',removal:'paid-interact'}});
   }
   assert.deepEqual(branches.failure,[]);
   assert.deepEqual(branches.criticalFailure,[]);
  }
 }

import './rules-atomic-strike.winter-bolt.cases';

// Draw Ire: paid save spell grants a target-relative status penalty, not a global attack modifier.
import {targetScopedRollModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
import {validateLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import type {Combatant} from '../src/types/pf2e';
for(const [random,penalty,short] of [[.01,-2,false],[.21,-1,false],[.71,-1,true],[.99,0,false]] as const){
 const spell=resolvePrimitiveSpell('Draw Ire',1,'occult',1);
 const caster:Combatant={...spellHero,level:1,heroPoints:0,spellcasters:[{...directCaster,tradition:'occult',spellDC:20,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const target:Combatant={...saveEnemy,saves:{...saveEnemy.saves,will:10},currentHp:300,maxHp:300,tempHp:0,conditions:[],traits:[],resistances:[],weaknesses:[],immunities:[]};
 const ally:Combatant={...caster,id:'draw-ire-other',x:0,y:1};
 const initial=initialCombatantSnapshot([caster,target,ally]),option=buildCastOptions(caster).find(o=>o.spell.name==='Draw Ire')!;
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const req=compiledEffectSpellRequest('draw-ire:'+random,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},target.id);
 const result=executeCompiledEffectSpell(initial,req,0,{...spellGeometry,lightSources:[]},{next:()=>random});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const after:Combatant=result.snapshot.state.find((c:Combatant)=>c.id===target.id)!;
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 const total=(a:Combatant,id?:string)=>stackModifiers(targetScopedRollModifiers(a,'attack',id)).total;
 assert.equal(total(after,ally.id),penalty);
 assert.equal(total(after,caster.id),0);
 assert.equal(total(after),0);
 assert.equal(readPrimitiveModifiers(after,'attack').length,0);
 if(penalty){
  assert.equal(validateLiveCompiledEffects(after.compiledEffects!,after.id,new Set([caster.id,target.id,ally.id])),undefined);
  assert.equal(stackModifiers([...targetScopedRollModifiers(after,'attack',ally.id),{source:'existing',type:'status',value:-3}]).total,-3);
  let expired:Combatant=after;
  if(short){expired=tickLiveCompiledEffects(expired,[caster.id],'end');assert.equal(total(expired,ally.id),penalty);expired=tickLiveCompiledEffects(expired,[target.id],'end');}
  else{for(let i=0;i<9;i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');assert.equal(total(expired,ally.id),penalty);expired=tickLiveCompiledEffects(expired,[caster.id],'start');}
  assert.equal(total(expired,ally.id),0);
 }
}

// Overstuff: exact Sickened-owned land Speed penalty and successful-save automatic Retch.
import {conditionOwnedSpeedModifiers,validConditionRecoveryRiders} from '../src/lib/rules/integration/conditionDependencies';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {settleRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
for(const [random,value,automatic] of [[.01,2,false],[.21,1,false],[.71,1,true],[.99,0,false]] as const){
 const spell=resolvePrimitiveSpell('Overstuff',1,'focus',1,true);
 const caster:Combatant={...spellHero,level:1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine',spellDC:20,slotsMax:{},slotsUsed:{},spells:[]}]};
 const target:Combatant={...saveEnemy,saves:{...saveEnemy.saves,fortitude:10},speedFt:25,currentHp:100,maxHp:100,conditions:[],traits:['humanoid'],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==='Overstuff')!;
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('overstuff:'+random,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},target.id);
 const result=executeCompiledEffectSpell(initial,request,0,{...spellGeometry,lightSources:[]},{next:()=>random});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 const after:Combatant=result.snapshot.state.find((c:Combatant)=>c.id===target.id)!;
 const sick=after.conditions.find(c=>c.name==='Sickened');
 assert.equal(sick?.value??0,value);
 assert.equal(stackModifiers(conditionOwnedSpeedModifiers(after.conditions)).total,value?-10:0);
 if(sick){
  assert.equal(validConditionRecoveryRiders(sick),true);
  assert.equal(sick.automaticRetch===true,automatic);
  const clean={...after,conditions:after.conditions.filter(c=>c!==sick)};
  assert.equal(movementAllowanceFt(after,[caster,after],'stride'),movementAllowanceFt(clean,[caster,clean],'stride')-10);
  assert.equal(stackModifiers([...conditionOwnedSpeedModifiers(after.conditions),{source:'other',type:'status',value:-15}]).total,-15);
  const recovery=settleRetch(after,automatic?1:20)!;
  assert.ok(recovery);
  assert.equal(recovery.remaining,0);
  assert.equal(stackModifiers(conditionOwnedSpeedModifiers(recovery.conditions)).total,0);
 }
}

 // Finite properties use the same source-owned application and clock as modifiers.
import {hasLiveTimedProperty} from '../src/lib/rules/integration/liveCompiledEffects';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {combatReactionEligible} from '../src/lib/rules/integration/combatReactionDebit';
for(const [random,rounds] of [[.01,10],[.21,1],[.71,0],[.99,0]] as const){
 const spell=resolvePrimitiveSpell('Touch of Undeath',1,'focus',1,true);
 const caster:Combatant={...spellHero,level:1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine',spellDC:20,slotsMax:{},slotsUsed:{},spells:[]}]};
 const target:Combatant={...saveEnemy,x:caster.x+1,y:caster.y,saves:{...saveEnemy.saves,fortitude:10},currentHp:50,maxHp:100,tempHp:0,conditions:[],traits:['humanoid'],immunities:[],resistances:[],weaknesses:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const request=compiledEffectSpellRequest('touch-undeath:'+random,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:1},target.id);
 const result=executeCompiledEffectSpell(initial,request,0,{...spellGeometry,lightSources:[]},{next:()=>random});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 let after:Combatant=result.snapshot.state.find((c:Combatant)=>c.id===target.id)!;
 assert.equal(hasLiveTimedProperty(after,'vitality-healing-half'),rounds>0);
 assert.equal(applyCombatHealing([caster,after],after.id,9,{healingPolarity:'vitality'}).restored,rounds?4:9);
 assert.equal(applyCombatHealing([caster,after],after.id,9).restored,9);
 if(rounds){
  assert.equal(validateLiveCompiledEffects(after.compiledEffects!,after.id,new Set([caster.id,target.id])),undefined);
  for(let i=0;i<rounds-1;i++)after=tickLiveCompiledEffects(after,[caster.id],'start');
  assert.equal(hasLiveTimedProperty(after,'vitality-healing-half'),true);
  after=tickLiveCompiledEffects(after,[caster.id],'start');
  assert.equal(applyCombatHealing([caster,after],after.id,9,{healingPolarity:'vitality'}).restored,9);
 }
}
for(const [random,blocked] of [[.01,true],[.21,true],[.71,false],[.99,false]] as const){
 const spell=resolvePrimitiveSpell("Heart's Desire",3,'focus',5,true);
 const caster:Combatant={...spellHero,level:5,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,spellDC:20,slotsMax:{},slotsUsed:{},spells:[]}]};
 const target:Combatant={...saveEnemy,saves:{...saveEnemy.saves,will:10},currentHp:100,maxHp:100,conditions:[],traits:['humanoid'],immunities:[],reactionAvailable:false};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const request=compiledEffectSpellRequest('hearts-desire:'+random,{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},target.id);
 const result=executeCompiledEffectSpell(initial,request,0,{...spellGeometry,lightSources:[]},{next:()=>random});
 assert.equal(result.status,'completed',JSON.stringify(result));
 let after:Combatant={...result.snapshot.state.find((c:Combatant)=>c.id===target.id)!,reactionAvailable:true};
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(hasLiveTimedProperty(after,'reactions-prohibited'),blocked);
 assert.equal(combatReactionEligible(after),!blocked);
 if(blocked){
  assert.equal(validateLiveCompiledEffects(after.compiledEffects!,after.id,new Set([caster.id,target.id])),undefined);
  // Neither removing Stupefied nor having an extra reaction bypasses the effect.
  after={...after,conditions:[]};
  assert.equal(combatReactionEligible(after,undefined,true),false);
  for(let i=0;i<9;i++)after=tickLiveCompiledEffects(after,[caster.id],'start');
  assert.equal(combatReactionEligible(after),false);
  after=tickLiveCompiledEffects(after,[caster.id],'start');
  assert.equal(combatReactionEligible(after),true);
 }
}


// Ordinary hit damage for three low-rank source-reviewed attack spells.
// Secondary material/target and speed clauses remain explicitly partial.
for(const [name,rank,tradition,dice] of [
 ['Shocking Grasp',1,'arcane',2],['Shocking Grasp',3,'arcane',4],
 ['Purifying Icicle',1,'divine',3],['Purifying Icicle',2,'divine',5],
 ['Moonlight Ray',3,'divine',5],['Moonlight Ray',4,'divine',7],
] as const){
 const spell=resolvePrimitiveSpell(name,rank,tradition,rank*2-1);
 const caster={...spellHero,x:0,y:0,zFt:0,level:rank*2-1,heroPoints:0,spellcasters:[{...directCaster,tradition,attackBonus:25,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,zFt:0,ac:20,currentHp:100,maxHp:100,tempHp:0,traits:['humanoid'],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option?.usable,name);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly,name);
 for(const natural of [.01,.99]){
  const request=compiledEffectSpellRequest('ordinary-attack-breadth:'+name+':'+rank+':'+natural,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},foe.id);
  assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed,name);
  let first=true;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{if(first){first=false;return natural;}return .01;}});
  assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
  if(result.status!=='completed')throw Error(name+' did not complete');
  assert.equal(result.snapshot.state[0].actionsRemaining,1);
  assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
  assert.equal(result.snapshot.state[1].currentHp,100-(natural===.99?dice*2:0),name);
  if(name==='Purifying Icicle'){
   assert.equal(readPrimitiveModifiers(result.snapshot.state[1],'all-speeds',[]).some(m=>m.value===-10&&m.type==='circumstance'&&m.applicable!==false),natural===.99);
   const expired=tickLiveCompiledEffects(result.snapshot.state[1],[caster.id],'start');
   assert.equal(readPrimitiveModifiers(expired,'all-speeds',[]).some(m=>m.value===-10&&m.type==='circumstance'&&m.applicable!==false),false);
  }
 }
}

// Purifying Icicle: the extra vitality packet is gated by the actual undead trait.
for(const rank of [1,2]){
 const spell=resolvePrimitiveSpell('Purifying Icicle',rank,'divine',rank*2-1);
 const caster={...spellHero,x:0,y:0,zFt:0,level:rank*2-1,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,attackBonus:25,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,zFt:0,ac:20,currentHp:100,maxHp:100,tempHp:0,traits:['undead'],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name==='Purifying Icicle')!;
 const request=compiledEffectSpellRequest('icicle-undead:'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},foe.id);
 let first=true;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{if(first){first=false;return .99;}return .01;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Icicle undead cast failed');
 assert.equal(result.snapshot.state[1].currentHp,100-2*(2*rank+1+rank));
}
