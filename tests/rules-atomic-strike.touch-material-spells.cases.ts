import assert from 'node:assert/strict';
import programs from '../src/data/compendium/primitive-spell-actions.json';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {buildCastOptions} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {spellHero,saveEnemy,directCaster,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

for(const name of ['Moonbeam','Widow’s Bite']){
 const row=programs.records.find(r=>r.name===name);assert.ok(row);
 for(let rank=row.baseRank;rank<=10;rank++){
  const steps=(row.profiles as Record<string,unknown>)[String(rank)] as any[];
  const compiled=compilePrimitiveSteps(steps);assert.equal(compiled.status,'compiled-unbound',JSON.stringify(compiled.issues));
  const branch=steps[1].input.branches;
  assert.deepEqual(branch.failure,[]);assert.deepEqual(branch.criticalFailure,[]);
  if(name==='Moonbeam'){
   assert.deepEqual(branch.success[0].input.materials,['silver']);
   assert.equal(branch.success[0].input.packets[0].formula,(rank+1)+'d6');
   assert.equal(branch.success[1].input.duration.value,1);
   assert.equal(branch.criticalSuccess[1].input.duration.value,10);
  }else{
   const n=Math.floor((rank-3)/2);assert.equal(steps[0].input.rangeMode,'melee');
   assert.equal(branch.success[0].input.packets[0].formula,(1+n)+'d4');
   assert.equal(branch.criticalSuccess[0].input.persistent[0].formula,2*(3+2*n)+'d4');
   assert.equal(branch.success[1].input.lifetimeBinding.damageType,'poison');
  }
 }
}
const materialTarget={...saveEnemy,conditions:[],weaknesses:[{type:'silver',value:5}],resistances:[],immunities:[]};
assert.equal(resolveDamagePackets(materialTarget,[{type:'fire',amount:2}],undefined,{magical:true,materials:['silver'],explicitMaterialDamage:true}).total,7);
assert.equal(resolveDamagePackets(materialTarget,[{type:'fire',amount:2}],undefined,{magical:true,materials:['silver']}).total,2);
assert.equal(resolveDamagePackets(materialTarget,[{type:'piercing',amount:2},{type:'fire',amount:2}],undefined,{magical:true,materials:['silver']}).total,9);
assert.equal(resolveDamagePackets({...materialTarget,weaknesses:[],resistances:[{type:'silver',value:1}]},[{type:'fire',amount:2}],undefined,{magical:true,materials:['silver'],explicitMaterialDamage:true}).total,1);

for(const [name,rank,focus] of [['Moonbeam',1,true],['Widow’s Bite',3,false],['Widow’s Bite',5,false]] as const){
 const level=rank*2-1,spell=resolveSpellEntry(name,rank,focus?'focus':'arcane',level,focus);
 assert.equal(spell.manualOnly,false,name);
 const caster={...spellHero,x:0,y:0,level,heroPoints:0,reactionAvailable:false,focusPointsCurrent:focus?1:0,focusPointsMax:focus?1:0,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:focus?'divine' as const:'arcane' as const,attackBonus:40,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]}]};
 const target={...materialTarget,x:1,y:0,currentHp:100,maxHp:100,tempHp:0,traits:['humanoid'],weaknesses:focus?[{type:'silver',value:5}]:[]};
 const g={...spellGeometry,encounter:{...spellGeometry.encounter,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;assert.ok(option,name);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly,name);
 const request=compiledEffectSpellRequest('material-touch:'+name+':'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,g).allowed,name);
 if(!focus)assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([caster,{...target,x:2}]),request,g).allowed,false);
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,g,{next:()=>++draws===1?.99:.01});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('missing cast receipt');
 const after=result.snapshot.state.find(a=>a.id===target.id)!,paid=result.snapshot.state.find(a=>a.id===caster.id)!;
 assert.equal(paid.actionsRemaining,1);assert.equal(paid.attacksThisTurn,(caster.attacksThisTurn??0)+1);
 if(focus){assert.equal(paid.focusPointsCurrent,0);assert.equal(after.currentHp,91);assert.ok(after.conditions.some(c=>c.name==='Dazzled'));}
 else {assert.equal(paid.spellcasters?.[0].slotsUsed[rank],1);assert.equal(after.currentHp,100-2*(1+Math.floor((rank-3)/2)));assert.ok(after.conditions.some(c=>c.name==='Enfeebled'&&c.value===1));assert.ok(after.conditions.some(c=>c.name==='Persistent Damage'));}
}
