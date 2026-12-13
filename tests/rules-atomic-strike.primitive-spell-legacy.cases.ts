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
 for(const row of [paralyze,chatter,stone])assert.ok(row.manualFollowups?.length);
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
 assert.ok(nightmare.manualFollowups?.length);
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
  for(const id of [holy,winter,words,zenith])assert.ok(row(id).manualFollowups?.length);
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

import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {nativePrimitiveLodgedProjectile,NATIVE_LODGED_PROJECTILE_CHANGE} from '../src/lib/rules/integration/nativePrimitiveLodgedProjectile';
import {WINTER_BOLT_SOURCE} from '../src/lib/rules/integration/lodgedProjectile';
import type {ActionDefinition} from '../src/lib/rules/core/contracts';
{
 const action:Omit<ActionDefinition,'effects'|'automation'>={id:'bolt',source:{id:WINTER_BOLT_SOURCE,kind:'spell',name:'Winter Bolt'},traits:{},target:{kind:'creature',min:1,max:1},costs:[]};
 const review={sourceId:WINTER_BOLT_SOURCE,sourceFingerprint:'0'.repeat(64),fullActionReview:'approved' as const,steps:[],action};
 const op={id:'bolt-hit',type:'condition.lodged-projectile',scope:'target' as const,requirements:[],data:{recipient:'recipient',degree:'criticalSuccess',trigger:'recipient-next-turn-end',removal:'paid-interact'},when:{effectId:'attack',outcomes:['criticalSuccess']}};
 const binding=nativePrimitiveLodgedProjectile(()=>undefined,()=>true).contract;
 assert.deepEqual(binding.bind(op,review,{castRank:3}),{ok:true,data:{recipient:'recipient',degree:'criticalSuccess',castRank:3}});
 assert.equal(binding.bind({...op,when:undefined},review,{castRank:3}).ok,false);
 assert.equal(binding.bind({...op,when:{effectId:'attack',outcomes:['success']}},review,{castRank:3}).ok,false);
 assert.equal(binding.bind(op,review,{castRank:0}).ok,false);
 assert.equal(binding.bind(op,{...review,sourceId:'other'},{castRank:3}).ok,false);
}
// Exercise acquired focus casting, exact action and focus payment, and the
// ordinary turn transaction's shared explosion on both sides of the board.
for(const rank of [1,3])for(const [natural,hit,critical] of [[1,false,false],[4,false,false],[12,true,false],[20,true,true]] as const){
 const spell=resolvePrimitiveSpell('Winter Bolt',1,'focus',2*rank-1,true);
 const caster={...spellHero,level:2*rank-1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine' as const,attackBonus:7,spells:[]}]};
 const target={...saveEnemy,x:3,y:0,ac:15,currentHp:100,maxHp:100,tempHp:0,conditions:[],traits:[],resistances:[],weaknesses:[],immunities:[]};
 const neighbor={...target,id:'bolt-adjacent-ally',side:'pc' as const,x:4,initiative:5};
 const distant={...target,id:'bolt-distant',x:7,initiative:1};
 const initial=initialCombatantSnapshot([caster,target,neighbor,distant]),option=buildCastOptions(caster).find(o=>o.spell.name==='Winter Bolt')!;
 assert.ok(option?.usable);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('winter-bolt:'+rank+':'+natural,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
 const geometry={...spellGeometry,lightSources:[]};
 assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed);
 let draws=0;
 const cast=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>draws++===0?(natural-.5)/20:.01});
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 assert.equal(cast.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(cast.snapshot.state[0].actionsRemaining,1);
 assert.equal(cast.snapshot.state[0].attacksThisTurn,1);
 const after=cast.snapshot.state.find(a=>a.id===target.id)!;
 assert.equal(after.currentHp,100-(hit?rank:0));
 assert.equal(after.conditions.some(c=>c.name==='Lodged Projectile'),hit);
 assert.equal(cast.snapshot.receipts.at(-1)?.changes.some(c=>c.type===NATIVE_LODGED_PROJECTILE_CHANGE),hit);
 if(!hit)continue;
 const grant=after.conditions.find(c=>c.name==='Lodged Projectile')!;
 assert.deepEqual(grant.lodgedProjectile,{sourceId:WINTER_BOLT_SOURCE,castRank:rank,critical,remainingInteracts:critical?2:1});
 const g={turnOwnerId:target.id,round:1,sizeGeometry:{encounter:geometry.encounter,tileMap:geometry.tileMap},auraGeometry:{encounter:geometry.encounter,lightSources:[],darknessZones:[]}};
 const end=endTurnRequest('winter-bolt-end:'+rank+':'+natural,target.id);
 const burst=executeEndTurn(cast.snapshot,end,g,cast.snapshot.revision,{next:()=>.01});
 assert.equal(burst.status,'completed',JSON.stringify(burst));
 const amount=rank*(critical?2:1);
 assert.equal(burst.snapshot.state.find(a=>a.id===target.id)?.currentHp,100-rank-amount);
 assert.equal(burst.snapshot.state.find(a=>a.id===neighbor.id)?.currentHp,100-amount);
 assert.equal(burst.snapshot.state.find(a=>a.id===distant.id)?.currentHp,100);
 assert.equal(burst.snapshot.state.find(a=>a.id===target.id)?.conditions.some(c=>c.name==='Lodged Projectile'),false);
 assert.equal(executeEndTurn(burst.snapshot,end,g,cast.snapshot.revision,{next:()=>{throw Error('Duplicate burst roll');}}).status,'replayed');
}
