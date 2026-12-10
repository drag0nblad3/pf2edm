import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deriveSaveRider} from '../scripts/primitive-save-rider-family.mjs';
import autoPrograms from '../src/data/compendium/primitive-spell-auto-actions.json';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
const roots=new Map<string,any>(readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(l=>{const r=JSON.parse(l);return [r.id,r];}));
for(const row of autoPrograms.records.filter(r=>deriveSaveRider(roots.get(r.sourceId)).ok)){
 const root=roots.get(row.sourceId),derived=deriveSaveRider(root);
 assert.deepEqual(deriveSaveRider({...root,id:'fixture:renamed',name:'Renamed'}),derived);
 const extra=structuredClone(root);extra.system.description.value=extra.system.description.value.replace('</p>',' The target also drops its weapon.</p>');
 assert.equal(deriveSaveRider(extra).ok,false);
 const rank=row.baseRank,level=rank*2-1,spell=resolveSpellEntry(row.name,rank,'divine',level,false);
 const caster={...spellHero,level,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:30,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,currentHp:500,maxHp:500,tempHp:0,voidHealing:false,conditions:[],immunities:[],resistances:[],weaknesses:[],traits:[],saves:{fortitude:0,reflex:0,will:0}};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===row.name)!;
 assert.ok(option,row.name);assert.equal(option.spell.manualOnly,false,row.name);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly,row.name);
 const selection={actorId:caster.id,optionKey:option.key,rank,actionCost:2 as const};
 const request=compiledEffectSpellRequest('generated-save-rider:'+row.sourceId,selection,foe.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed,row.name);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',row.name+': '+JSON.stringify(result));
 const after=result.snapshot.state.find(a=>a.id===foe.id)!;
 assert.ok(after.currentHp<500,row.name);
 assert.equal(result.snapshot.state[0].actionsRemaining,1,row.name);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1,row.name);
 const expected=option.spell.saveOutcomes!.criticalFailure.conditions;
 assert.equal(expected.length,2,row.name);
 for(const c of expected)assert.ok(after.conditions.some(a=>a.name===c.name&&(c.value===undefined||c.value===a.value)),row.name+': '+c.name);
 if(row.targetText==='1 living creature'){
  const undead=initialCombatantSnapshot([caster,{...foe,traits:['undead'],voidHealing:true}]);
  assert.equal(previewCompiledEffectSpell(undead,request,spellGeometry).allowed,false,row.name);
 }
}
