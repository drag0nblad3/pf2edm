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
