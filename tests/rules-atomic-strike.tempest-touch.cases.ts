import assert from 'node:assert/strict';
import programs from '../src/data/compendium/primitive-spell-actions.json';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {liveCompiledModifiers,tickCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {spellHero,saveEnemy,directCaster,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

const row=programs.records.find(r=>r.name==='Tempest Touch');assert.ok(row);
for(let rank=1;rank<=10;rank++){
 const steps=(row.profiles as Record<string,unknown>)[String(rank)] as any[];
 const compiled=compilePrimitiveSteps(steps);assert.equal(compiled.status,'compiled-unbound',JSON.stringify(compiled.issues));
 for(const degree of ['criticalFailure','failure','success']){
  const [damage,modifier]=steps[1].input.branches[degree];
  assert.deepEqual(damage.input.packets,[{formula:rank+'d4',type:'bludgeoning'},{formula:rank+'d4',type:'cold'}]);
  assert.deepEqual(modifier.input.duration,{boundary:'end',owner:'origin',turn:'next'});
 }
}
for(const rank of [1,3]){
 const level=rank*2-1,spell=resolveSpellEntry('Tempest Touch',1,'focus',level,true);
 const caster={...spellHero,x:0,y:0,level,heroPoints:0,conditions:[],focusPointsCurrent:2,focusPointsMax:2,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:17,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:1,y:0,currentHp:100,maxHp:100,tempHp:0,traits:['humanoid'],saves:{fortitude:7,reflex:7,will:7},conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name==='Tempest Touch')!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);
 const selection={actorId:caster.id,optionKey:option.key,rank,actionCost:1 as const};
 for(const [natural,multiplier,penalty] of [[20,0,0],[10,.5,-5],[5,1,-10],[1,2,-10]] as const){
  const request=compiledEffectSpellRequest('tempest-touch:'+rank+':'+natural,selection,foe.id);
  assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed);
  let rolls=0;const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>++rolls===1?(natural-.5)/20:.01});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing cast receipt');
  const target=result.snapshot.state.find(a=>a.id===foe.id)!,paid=result.snapshot.state.find(a=>a.id===caster.id)!;
  assert.equal(paid.actionsRemaining,2);assert.equal(paid.focusPointsCurrent,1);
  assert.equal(target.currentHp,100-2*rank*multiplier);assert.equal(rolls,1+(multiplier?2*rank:0));
  const values=(a:typeof target)=>liveCompiledModifiers(a,'all-speeds').map(m=>m.value);
  assert.deepEqual(values(target),penalty?[penalty]:[]);
  const currentEnd=tickCombatOwnedEffects(target,[caster.id],'end');assert.deepEqual(values(currentEnd),penalty?[penalty]:[]);
  assert.deepEqual(values(tickCombatOwnedEffects(currentEnd,[caster.id],'end')),[]);
 }
}
