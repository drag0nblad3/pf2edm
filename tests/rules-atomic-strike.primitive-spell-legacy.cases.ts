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
