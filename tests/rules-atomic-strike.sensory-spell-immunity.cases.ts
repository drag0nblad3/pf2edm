import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {isImmuneToSpell} from '../src/lib/rules/integration/spellImmunity';
import {tickCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';

for(const [name,condition,rank,failureRounds] of [['Blindness','Blinded',3,10],['Deafness','Deafened',2,100]] as const){
 const spell=resolveSpellEntry(name,rank,'arcane',rank*2-1);
 const caster:Combatant={...spellHero,x:0,y:0,level:rank*2-1,heroPoints:0,spellcasters:[{...directCaster,spellDC:17,slotsMax:{[rank]:2},slotsUsed:{},spells:[spell]}]};
 const foe:Combatant={...saveEnemy,x:2,y:0,currentHp:100,maxHp:100,saves:{fortitude:7,reflex:7,will:7},conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:10,gridHeight:10,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,foe]);
 const option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly,name);
 assert.equal(option.spell.saveImmunity?.scope,'all-casters');
 for(const [natural,degree] of [[1,'criticalFailure'],[5,'failure'],[10,'success'],[20,'criticalSuccess']] as const){
  const request=compiledEffectSpellRequest('sensory:'+name+':'+degree,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},foe.id);
  const preview=previewCompiledEffectSpell(initial,request,geometry);assert.ok(preview.allowed,JSON.stringify(preview));
  let rolls=0;const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>{rolls++;return (natural-.5)/20;}});
  assert.equal(result.status,'completed',JSON.stringify(result));
  if(result.status!=='completed')throw Error('No sensory cast receipt');
  assert.equal(rolls,1);
  const recipient:Combatant=result.snapshot.state.find(a=>a.id===foe.id)!;
  const origin:Combatant=result.snapshot.state.find(a=>a.id===caster.id)!;
  assert.equal(origin.actionsRemaining,1);assert.equal(origin.spellcasters?.[0].slotsUsed[rank],1);
  assert.equal(recipient.currentHp,100);
  const grant=recipient.conditions.find(c=>c.name===condition);
  if(degree==='criticalSuccess')assert.equal(grant,undefined);
  else {assert.ok(grant);assert.equal(grant.durationRounds,degree==='criticalFailure'?undefined:degree==='failure'?failureRounds:1);
   if(degree==='success'&&name==='Blindness')assert.equal(grant.expiresOnId,foe.id);}
  assert.ok(isImmuneToSpell(recipient,option.spell,'another-caster',geometry.encounter.id),'All casters are blocked');
  let expired=recipient;for(let i=0;i<10;i++)expired=tickCombatOwnedEffects(expired,[caster.id],'start');
  assert.equal(isImmuneToSpell(expired,option.spell,caster.id,geometry.encounter.id),false);
  const restored={...origin,actionsRemaining:3},second=initialCombatantSnapshot([restored,recipient]);
  const repeat=compiledEffectSpellRequest(request.id+':repeat',{actorId:caster.id,optionKey:option.key,rank,actionCost:2},foe.id);
  const repeated=executeCompiledEffectSpell(second,repeat,0,geometry,{next:()=>{throw Error('Immune target must not roll');}});
  assert.equal(repeated.status,'completed',JSON.stringify(repeated));
  const after:Combatant=repeated.snapshot.state.find(a=>a.id===foe.id)!;
  assert.deepEqual(after.sourceScopedEffects,recipient.sourceScopedEffects,'No immunity refresh');
 }
}
