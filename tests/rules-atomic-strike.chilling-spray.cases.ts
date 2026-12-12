import assert from 'node:assert/strict';
import programs from '../src/data/compendium/primitive-spell-actions.json';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
const row=programs.records.find(r=>r.name==='Chilling Spray');assert.ok(row);
for(let rank=1;rank<=10;rank++){
 const steps=(row.profiles as Record<string,unknown>)[String(rank)] as any[];
 assert.equal(steps[0].input.formula,2*rank+'d4');
 assert.equal(steps[1].input.statistic,'reflex');assert.equal(steps[1].input.basic,false);
 const branches=steps[2].input.branches;
 for(const [degree,multiplier,penalty] of [['criticalFailure',2,-10],['failure',1,-5],['success',.5,0],['criticalSuccess',0,0]] as const){
  const leaves=branches[degree];assert.equal(leaves.find((x:any)=>x.primitive==='damage.combat-application')?.input.multiplier??0,multiplier);
  const modifier=leaves.find((x:any)=>x.primitive==='effect.check-modifier');assert.equal(modifier?.input.value??0,penalty);
  if(modifier)assert.deepEqual(modifier.input.duration,{value:2,unit:'round'});
 }
 const compiled=compilePrimitiveSteps(steps);assert.equal(compiled.status,'compiled-unbound');assert.equal(compiled.issues.length,0);
 const modifiers=compiled.operations.filter((o:any)=>o.type==='modifier.timed');assert.equal(modifiers.length,2);
 for(const mod of modifiers){assert.deepEqual(mod.data.selectors,['all-speeds']);assert.equal(mod.data.rounds,2);}
}

import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {liveCompiledModifiers,tickCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';

for(const rank of [1,3]){
 const spell=resolveSpellEntry('Chilling Spray',rank,'arcane',rank*2-1);
 const caster={...spellHero,x:0,y:0,level:rank*2-1,heroPoints:0,conditions:[],spellcasters:[{...directCaster,tradition:'arcane' as const,spellDC:17,slotsMax:{[rank]:2},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:2,y:0,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:7,reflex:7,will:7},conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:10,gridHeight:10,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name==='Chilling Spray')!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const selection={actorId:caster.id,optionKey:option.key,rank,actionCost:2 as const};
 for(const [natural,multiplier,penalty] of [[1,2,-10],[5,1,-5],[10,.5,0],[20,0,0]] as const){
  const request=compiledAreaSpellRequest('chilling-spray:'+rank+':'+natural,selection,{x:foe.x,y:foe.y},initial.state,option.spell,geometry)!;
  assert.ok(request);assert.deepEqual(request.targetIds,[foe.id]);
  const preview=previewCompiledEffectSpell(initial,request,geometry);assert.ok(preview.allowed,JSON.stringify(preview));
  let rolls=0;
  const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>(++rolls<=2*rank ? .01 : (natural-.5)/20)});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing spell receipt');
  assert.equal(rolls,2*rank+1);const origin=result.snapshot.state.find(a=>a.id===caster.id)!;
  const target=result.snapshot.state.find(a=>a.id===foe.id)!;
  assert.equal(origin.actionsRemaining,1);assert.equal(origin.spellcasters?.[0].slotsUsed[rank],1);
  assert.equal(target.currentHp,100-Math.floor(2*rank*multiplier));
  const values=(actor:typeof target)=>liveCompiledModifiers(actor,'all-speeds').map(m=>m.value);
  assert.deepEqual(values(target),penalty?[penalty]:[]);
  const once=tickCombatOwnedEffects(target,[caster.id],'start');assert.deepEqual(values(once),penalty?[penalty]:[]);
  const twice=tickCombatOwnedEffects(once,[caster.id],'start');assert.deepEqual(values(twice),[]);
 }
}

import {applyLiveCompiledEffect,validateLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import type {CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';

// Two independently paid area casts can overlap. The stronger status
// penalty wins until its own caster's clock expires, even if the other
// cast has refreshed a weaker penalty in the meantime.
{
 const origin={...spellHero,id:'penalty-origin',conditions:[],compiledEffects:undefined};
 const other={...origin,id:'penalty-other'};
 const recipient={...saveEnemy,id:'penalty-recipient',conditions:[],compiledEffects:undefined};
 const definition=(value:number):CompiledEffectDefinition=>({
  source:{id:row.sourceId,kind:'spell',name:row.name,origin:row.sourceId},
  duration:{kind:'origin-start-or-elapsed',rounds:2,seconds:12},
  members:[{id:row.sourceId+'/rule:speed',kind:'modifier',selectors:['all-speeds'],type:'status',value,predicate:{all:[]},requiresEffectTraits:false}]
 });
 const first=applyLiveCompiledEffect([origin,other,recipient],definition(-10),{id:'first',originId:origin.id,recipientId:recipient.id,encounterId:'penalty-encounter',turnOwnerId:origin.id,independentPenalty:true});
 const once=first.map(a=>tickCombatOwnedEffects(a,[origin.id],'start'));
 const both=applyLiveCompiledEffect(once,definition(-5),{id:'second',originId:other.id,recipientId:recipient.id,encounterId:'penalty-encounter',turnOwnerId:other.id,independentPenalty:true});
 const target=both.find(a=>a.id===recipient.id)!;
 const total=(a:typeof target)=>stackModifiers(liveCompiledModifiers(a,'all-speeds')).total;
 assert.equal(total(target),-10);
 assert.equal(target.compiledEffects?.groups.length,2);
 assert.equal(validateLiveCompiledEffects(target.compiledEffects!,target.id,new Set(both.map(a=>a.id))),undefined);
 assert.throws(()=>applyLiveCompiledEffect(both,definition(-5),{id:'second',originId:other.id,recipientId:recipient.id,encounterId:'penalty-encounter',turnOwnerId:other.id,independentPenalty:true}),/Duplicate/);
 const afterStrong=tickCombatOwnedEffects(target,[origin.id],'start');
 assert.equal(total(afterStrong),-5);
 const afterWeak=tickCombatOwnedEffects(tickCombatOwnedEffects(afterStrong,[other.id],'start'),[other.id],'start');
 assert.equal(total(afterWeak),0);
 const sameCaster=applyLiveCompiledEffect(once,definition(-5),{id:'third',originId:origin.id,recipientId:recipient.id,encounterId:'penalty-encounter',turnOwnerId:origin.id,independentPenalty:true}).find(a=>a.id===recipient.id)!;
 assert.equal(total(sameCaster),-10);
 assert.equal(total(tickCombatOwnedEffects(sameCaster,[origin.id],'start')),-5);
}
