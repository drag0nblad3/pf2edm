import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {planPersistentDamageBatch,settlePersistentRecovery} from '../src/lib/rules/integration/persistentDamage';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

// Actual acquired rank-two Sticky Fire: normal attack, one payment, and a
// source-owned dependent condition removed by ordinary persistent recovery.
{
 const spell=resolveSpellEntry('Sticky Fire',2,'arcane',3);
 const caster={...spellHero,level:3,heroPoints:0,spellcasters:[{...directCaster,slotsMax:{2:1},slotsUsed:{},spells:[spell]}]};
 const unrelated={name:'Enfeebled' as const,value:2,sourceId:'other',applicationId:'other-application'};
 const target={...saveEnemy,currentHp:100,maxHp:100,conditions:[unrelated],resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==='Sticky Fire')!;
 assert.ok(option);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('native-sticky-fire',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2},target.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);
 assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.95});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing Sticky Fire receipt');
 const [after,foe]=result.snapshot.state;
 assert.equal(after.actionsRemaining,1);assert.equal(after.attacksThisTurn,1);
 assert.equal(after.spellcasters?.[0].slotsUsed[2],1);
 assert.ok(foe.currentHp<100);
 const fire=foe.conditions.find(c=>c.name==='Persistent Damage'&&c.damageType?.toLowerCase()==='fire');
 assert.ok(fire);assert.equal(fire.sourceId,caster.id);
 const linked=foe.conditions.find(c=>c.name==='Enfeebled'&&c.sourceId===caster.id);
 assert.ok(linked);assert.equal(linked.value,1);
 assert.deepEqual(linked.expiresWithCondition,{name:'Persistent Damage',sourceId:caster.id,applicationId:fire.applicationId,damageType:'fire'});
 const recovered=settlePersistentRecovery(foe,[fire],()=>20).actor;
 assert.deepEqual(recovered.conditions.filter(c=>c.name==='Enfeebled'),[unrelated]);
 const miss=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(miss.status,'completed',JSON.stringify(miss));
 if(miss.status!=='completed')throw Error('Missing Sticky Fire miss receipt');
 assert.equal(miss.snapshot.state[1].currentHp,100);
 assert.deepEqual(miss.snapshot.state[1].conditions,[unrelated]);
 assert.equal(miss.snapshot.state[0].spellcasters?.[0].slotsUsed[2],1);
}

import {resolveExplicitSaveOutcome} from '../src/lib/rules/integration/spellSaveOutcomes';
// Acquired Blood Runs Cold at rank two. Four actual defender outcomes,
// deferred damage only, and two distinct Slowed lifetimes.
{
 const spell=resolveSpellEntry('Blood Runs Cold',2,'arcane',3);
 const caster={...spellHero,level:3,heroPoints:0,spellcasters:[{...directCaster,slotsMax:{2:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,currentHp:100,maxHp:100,tempHp:5,conditions:[],resistances:[],weaknesses:[],immunities:[],saves:{fortitude:0,reflex:0,will:0}};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 assert.ok(option.spell.saveOutcomes);
 assert.throws(()=>resolveExplicitSaveOutcome(option.spell.saveOutcomes,'success',[],{originId:caster.id,targetId:target.id,rank:2}),/native primitive composition/);
 for(const [natural,degree,formula,half,slowed] of [[2,'criticalFailure','2d6',false,true],[10,'failure','1d6',false,true],[18,'success','1d6',true,false],[20,'criticalSuccess',null,false,false]] as const){
  const request=compiledEffectSpellRequest('native-blood-runs-cold:'+degree,{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2},target.id);
  const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
  let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{draws++;assert.equal(draws,1,'persistent damage rolled during casting');return (natural-.5)/20;}});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing cast receipt');
  const [after,foe]=result.snapshot.state;
  assert.equal(draws,1);assert.equal(after.actionsRemaining,1);assert.equal(after.spellcasters?.[0].slotsUsed[2],1);
  assert.equal(foe.currentHp,100);assert.equal(foe.tempHp,5);
  assert.equal(result.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.degree')?.data.degree,degree);
  const cold=foe.conditions.find(c=>c.name==='Persistent Damage'),slow=foe.conditions.find(c=>c.name==='Slowed');
  assert.equal(cold?.damageFormula,formula??undefined);assert.equal(cold?.persistentMultiplier,half ? .5 : undefined);assert.equal(!!slow,slowed);
  if(cold){
   assert.equal(planPersistentDamageBatch(foe.conditions,()=>5)[0].rawDamage,half?2:degree==='criticalFailure'?10:5);
   const recovered=settlePersistentRecovery(foe,[cold],()=>20).actor;
   assert.equal(recovered.conditions.some(c=>c.name==='Slowed'),degree==='failure');
  }
  if(degree==='criticalFailure'){assert.equal(slow?.expiresWithCondition?.applicationId,cold?.applicationId);assert.equal(slow?.durationRounds,undefined);}
  if(degree==='failure'){assert.equal(slow?.durationRounds,1);assert.equal(slow?.expiresOnId,caster.id);}
 }
}

import {settleRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
// Phantom Pain uses the same native condition/damage operations, with the
// condition as the owner rather than the dependent. No doubled damage on a
// critical failure; only the Sickened value changes.
{
 const spell=resolveSpellEntry('Phantom Pain',1,'occult',1);
 const caster={...spellHero,level:1,heroPoints:0,spellcasters:[{...directCaster,tradition:'occult' as const,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],saves:{fortitude:0,reflex:0,will:0}};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 assert.equal(option.spell.saveOutcomes?.failure.persistentRequiresCondition,'Sickened');
 assert.throws(()=>resolveExplicitSaveOutcome(option.spell.saveOutcomes,'success',[],{originId:caster.id,targetId:target.id,rank:1}),/native primitive composition/);
 for(const [natural,degree,sickened] of [[2,'criticalFailure',2],[10,'failure',1],[18,'success',0],[20,'criticalSuccess',0]] as const){
  const request=compiledEffectSpellRequest('native-phantom-pain:'+degree,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},target.id);
  const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
  let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>draws++===0?(natural-.5)/20:.5});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing cast receipt');
  const [after,foe]=result.snapshot.state;
  assert.equal(draws,degree==='criticalSuccess'?1:3);
  assert.equal(after.actionsRemaining,1);assert.equal(after.spellcasters?.[0].slotsUsed[1],1);
  assert.equal(foe.currentHp,degree==='criticalSuccess'?100:94);
  assert.equal(result.receipt.events.find(e=>e.type==='check.degree')?.data.degree,degree);
  const sick=foe.conditions.find(c=>c.name==='Sickened'),pain=foe.conditions.find(c=>c.name==='Persistent Damage');
  assert.equal(sick?.value??0,sickened);assert.equal(!!pain,!!sickened);
  if(sick&&pain){
   assert.equal(sick.spellDC,17);assert.equal(sick.durationRounds,10);
   assert.equal(pain.damageFormula,'1d4');
   assert.deepEqual(pain.expiresWithCondition,{name:'Sickened',sourceId:caster.id,applicationId:sick.applicationId});
   assert.equal(planPersistentDamageBatch(foe.conditions,()=>3)[0].rawDamage,3);
   const recovered=settleRetch({...foe,saves:{...foe.saves,fortitude:30}},20);
   assert.ok(recovered);assert.equal(recovered.remaining,0);assert.ok(!recovered.conditions.some(c=>c.name==='Persistent Damage'));
   const expired=tickConditionDurations([after,{...foe,conditions:foe.conditions.map(c=>c===sick?{...c,durationRounds:1}:c)}],[caster.id],'start').combatants[1];
   assert.ok(!expired.conditions.some(c=>c.name==='Sickened'||c.name==='Persistent Damage'));
  }
 }
}
