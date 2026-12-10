
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deriveLinkedModifier,linkedModifierIndex} from '../scripts/primitive-linked-modifier-family.mjs';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import autoPrograms from '../src/data/compendium/primitive-spell-auto-actions.json';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import type {SpellEntry} from '../src/types/pf2e';
const read=(path:string)=>new Map<string,any>(readFileSync(new URL(path,import.meta.url),'utf8').trim().split('\n').map(line=>{const row=JSON.parse(line);return [row.id,row];}));
const roots=read('../data/pf2e-source/spells-001.jsonl'),effects=read('../data/pf2e-source/spell-effects-001.jsonl'),index=linkedModifierIndex(effects);
for(const row of autoPrograms.records){
 if(!('linkedBuff' in row)||!row.linkedBuff)continue;
 const source=roots.get(row.sourceId),translated=deriveLinkedModifier(source,index);
 assert.equal(translated.ok,true,row.name);
 const unexpected=structuredClone(source);
 unexpected.system.description.value=unexpected.system.description.value.replace('</p>',' The target also becomes slowed.</p>');
 assert.equal(deriveLinkedModifier(unexpected,index).ok,false,'A new source clause blocks the whole program');
 for(const dependency of row.dependencies){
  const effect=structuredClone(effects.get(dependency.id));effect.system.rules[0].value=999;
  const changed=new Map(effects);changed.set(effect.id,effect);
  assert.equal(deriveLinkedModifier(source,linkedModifierIndex(changed)).ok,false,'Linked mechanical mismatch blocks activation');
  const altered=structuredClone(effects.get(dependency.id));altered.system.duration.value++;
  changed.set(altered.id,altered);
  assert.equal(deriveLinkedModifier(source,linkedModifierIndex(changed)).ok,false,'Linked duration mismatch blocks activation');
 }
 for(const rank of Object.keys(row.profiles).map(Number)){
  const steps=(row.profiles as Record<string,unknown>)[String(rank)];
  const compiled=compilePrimitiveSteps(steps);
  assert.equal(compiled.status,'compiled-unbound',row.name);
  const operation=compiled.operations[0];
  assert.equal(operation.type,'modifier.timed');
  const tradition=row.traditions[0] as SpellEntry['tradition'];
  const spell=resolveSpellEntry(row.name,rank,tradition,rank*2-1);
  assert.equal(spell.manualOnly,false);
  const grant=spell.compiledEffect?.members[0];
  assert.ok(grant&&grant.kind==='modifier',row.name);
  if(grant.kind!=='modifier')throw Error('Expected generated modifier');
  assert.deepEqual(grant.selectors,operation.data.selectors);
  assert.equal(grant.value,operation.data.value);
  const duration=spell.compiledEffect?.duration;
  assert.ok(duration?.kind==='origin-start-or-elapsed');
  assert.equal(duration.rounds,operation.data.rounds);
  assert.equal(duration.seconds,Number(operation.data.rounds)*6);
 }
 const rank=row.baseRank,tradition=row.traditions[0] as typeof directCaster.tradition;
 const spell=resolveSpellEntry(row.name,rank,tradition,rank*2-1);
 const caster={...spellHero,level:rank*2-1,spellcasters:[{...directCaster,tradition,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const ally={...saveEnemy,id:'linked-modifier-ally',side:'pc' as const};
 const target=row.target==='self'?caster:ally;
 const initial=initialCombatantSnapshot([caster,ally]),option=buildCastOptions(caster).find(x=>x.spell.name===row.name)!;
 assert.ok(option,row.name);
 const request=compiledEffectSpellRequest('generated-modifier:'+row.sourceId,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);
 assert.ok(preview.allowed,row.name+': '+JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Modifier cast should not roll');}});
 assert.equal(result.status,'completed',row.name);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1,row.name);
 assert.equal(result.snapshot.state[0].actionsRemaining,1,row.name);
 assert.ok(result.snapshot.state.find(a=>a.id===target.id)?.compiledEffects?.groups.some(g=>g.sourceId===row.sourceId),row.name);
}
