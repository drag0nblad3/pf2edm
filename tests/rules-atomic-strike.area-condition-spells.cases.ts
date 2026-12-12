import type {Combatant} from '../src/types/pf2e';
import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';

// Ordinary acquired focus casts; one saving throw per recipient and no damage roll.
for(const [name,rank,level] of [['Ashen Wind',1,1],['Ashen Wind',3,5],['Horrific Visage',3,5],['Horrific Visage',5,9]] as const){
 const ash=name==='Ashen Wind',spell=resolveSpellEntry(name,rank,'focus',level,true);
 const caster={...spellHero,x:0,y:0,level,heroPoints:0,focusPointsCurrent:2,focusPointsMax:2,focusSpells:[spell],conditions:[],spellcasters:[{...directCaster,tradition:ash?'divine' as const:'occult' as const,spellDC:17,slotsMax:{},slotsUsed:{},spells:[]}]};
 const enemy={...saveEnemy,x:ash?5:2,y:0,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:7,reflex:7,will:7},conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const peer={...enemy,id:'area-condition-peer',x:enemy.x+1};
 const ally={...enemy,id:'area-condition-ally',side:'pc' as const,y:1};
 const outside={...enemy,id:'area-condition-outside',x:9,y:9};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,enemy,peer,ally,outside]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);assert.equal(option.spell.damageFormula,undefined);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
 const request=compiledAreaSpellRequest('area-condition:'+name+':'+rank,selection,ash?{x:enemy.x,y:enemy.y}:undefined,initial.state,option.spell,geometry)!;
 assert.ok(request);assert.deepEqual(request.targetIds,ash?[enemy.id,peer.id,ally.id]:[enemy.id,peer.id]);
 const forged={...request,targetIds:ash?request.targetIds.slice(1):[...request.targetIds,ally.id]};
 assert.equal(previewCompiledEffectSpell(initial,forged,geometry).allowed,false);
 const preview=previewCompiledEffectSpell(initial,request,geometry);assert.ok(preview.allowed,JSON.stringify(preview));
 for(const [natural,degree,index] of [[1,'criticalFailure',0],[5,'failure',1],[10,'success',2],[20,'criticalSuccess',3]] as const){
  let rolls=0;
  const result=executeCompiledEffectSpell(initial,{...request,id:request.id+':'+degree},0,geometry,{next:()=>{rolls++;return (natural-.5)/20;}});
  assert.equal(result.status,'completed',name+': '+JSON.stringify(result));if(result.status!=='completed')throw Error('Missing area condition receipt');
  const origin=result.snapshot.state.find(a=>a.id===caster.id)!;
  assert.equal(origin.actionsRemaining,1);assert.equal(origin.focusPointsCurrent,1);
  assert.equal(rolls,request.targetIds.length,'No damage or additional rolls');
  const expected=(ash||rank<5?[2,1,0,0]:[3,2,1,0])[index],condition=ash?'Sickened':'Frightened';
  for(const id of request.targetIds){
   const actor:Combatant=result.snapshot.state.find(a=>a.id===id)!;
   assert.equal(actor.currentHp,100);
   const applied=actor.conditions.find(c=>c.name===condition);
   assert.equal(applied?.value??0,expected,name+' '+degree);
   if(ash&&expected)assert.equal(applied?.spellDC,17);
   assert.equal(actor.conditions.some(c=>c.name==='Fleeing'),!ash&&rank>=5&&degree==='criticalFailure');
  }
  for(const id of [outside.id,...(!ash?[ally.id]:[])]){
   const actor:Combatant=result.snapshot.state.find(a=>a.id===id)!;
   assert.equal(actor.currentHp,100);assert.deepEqual(actor.conditions,[]);
  }
 }
}

import {hasDurationStun,recoverLiveActorTurn,tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {planCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {validSpellOutcomeCondition} from '../src/lib/rules/integration/spellSaveOutcomes';

// A timed stun is not Stunned 1. It prohibits actions until the source clock
// expires, without decrementing its duration when the target regains actions.
assert.equal(validSpellOutcomeCondition({name:'Stunned'}),false);
assert.equal(validSpellOutcomeCondition({name:'Stunned',durationRounds:1,expiresOn:'caster',expiresAt:'start'}),true);
for(const rank of [1,3]){
 const spell=resolveSpellEntry('Dizzying Colors',rank,'arcane',rank*2-1);
 const caster={...spellHero,x:0,y:0,level:rank*2-1,heroPoints:0,conditions:[],spellcasters:[{...directCaster,tradition:'arcane' as const,spellDC:17,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:2,y:0,level:1,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:7,reflex:7,will:7},conditions:[],traits:['humanoid'],immunities:[],resistances:[],weaknesses:[]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:10,gridHeight:10,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name==='Dizzying Colors')!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const selection={actorId:caster.id,optionKey:option.key,rank,actionCost:2 as const};
 const request=compiledAreaSpellRequest('dizzying:'+rank,selection,{x:foe.x,y:foe.y},initial.state,option.spell,geometry)!;
 assert.deepEqual(request.targetIds,[foe.id]);assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed);
 for(const [natural,degree] of [[1,'criticalFailure'],[5,'failure'],[10,'success'],[20,'criticalSuccess']] as const){
  let rolls=0;
  const result=executeCompiledEffectSpell(initial,{...request,id:request.id+':'+degree},0,geometry,{next:()=>{rolls++;return (natural-.5)/20;}});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('missing receipt');
  assert.equal(rolls,1);const target=result.snapshot.state.find(a=>a.id===foe.id)!;
  const paid=result.snapshot.state.find(a=>a.id===caster.id)!;
  assert.equal(paid.actionsRemaining,1);assert.equal(paid.spellcasters?.[0].slotsUsed[rank],1);assert.equal(target.currentHp,100);
  const stun=target.conditions.find(c=>c.name==='Stunned'),blind=target.conditions.find(c=>c.name==='Blinded'),dazzle=target.conditions.find(c=>c.name==='Dazzled');
  if(degree==='criticalFailure'){
   assert.ok(stun);assert.equal(stun.value,undefined);assert.equal(stun.durationRounds,1);assert.equal(stun.expiresOnId,caster.id);assert.equal(blind?.durationRounds,10);assert.equal(dazzle,undefined);
   assert.equal(hasDurationStun(target),true);assert.equal(planCombatActionDebit(result.snapshot.state,target.id,1),null);
   const refreshed=recoverLiveActorTurn(target);assert.equal(refreshed.actionsRemaining,0);assert.equal(refreshed.reactionAvailable,false);assert.equal(hasDurationStun(refreshed),true);
   const expired=tickConditionDurations([paid,refreshed],[caster.id],'start').combatants.find(a=>a.id===foe.id)!;
   assert.equal(hasDurationStun(expired),false);assert.equal(expired.conditions.find(c=>c.name==='Blinded')?.durationRounds,9);
   assert.equal(recoverLiveActorTurn(expired).actionsRemaining,3);
  }else if(degree==='failure'){
   assert.equal(stun?.value,1);assert.equal(blind?.durationRounds,1);assert.equal(dazzle?.durationRounds,10);
   assert.equal(recoverLiveActorTurn(target).actionsRemaining,2);
  }else if(degree==='success'){assert.equal(stun,undefined);assert.equal(blind,undefined);assert.equal(dazzle?.durationRounds,1);}
  else assert.deepEqual(target.conditions,[]);
 }
}
