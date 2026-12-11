import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';

for(const [name,rank,dice] of [['Bone Spray',2,2],['Bone Spray',3,3],['Noise Blast',2,2],['Noise Blast',3,3],['Gravity Wave',3,6],['Gravity Wave',4,8]] as const){
 const level=rank*2-1,spell=resolveSpellEntry(name,rank,'arcane',level);
 const caster={...spellHero,x:0,y:0,level,heroPoints:0,saves:{fortitude:0,reflex:0,will:0},currentHp:100,maxHp:100,spellcasters:[{...directCaster,tradition:'arcane' as const,spellDC:30,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:3,y:0,currentHp:100,maxHp:100,tempHp:0,conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:10,gridHeight:10,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const profile=primitiveSpellRow(option.spell,caster,2);assert.ok(profile?.area,name);
 const outcomes=option.spell.saveOutcomes;assert.ok(outcomes,name);
 assert.deepEqual(outcomes.criticalSuccess.conditions,[],name);
 if(name==='Bone Spray'){
  assert.deepEqual(outcomes.failure.persistent,[{formula:String(rank-1),type:'bleed'}]);
  assert.deepEqual(outcomes.criticalFailure.persistent,[{formula:String(2*(rank-1)),type:'bleed'}]);
  if(rank===3)assert.deepEqual(outcomes.success.persistent,[{formula:'1',type:'bleed'}]);
 }else if(name==='Noise Blast'){
  assert.equal(outcomes.failure.conditions.find(c=>c.name==='Deafened')?.durationRounds,1);
  assert.equal(outcomes.criticalFailure.conditions.find(c=>c.name==='Deafened')?.durationRounds,10);
  assert.equal(outcomes.criticalFailure.conditions.find(c=>c.name==='Stunned')?.value,1);
 }else assert.equal(outcomes.failure.conditions[0]?.name,'Prone');
 const request=compiledAreaSpellRequest('low-rank-area:'+name+':'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},{x:foe.x,y:foe.y},initial.state,option.spell,geometry)!;
 assert.deepEqual(request.targetIds,[foe.id],name);
 const preview=previewCompiledEffectSpell(initial,request,geometry);assert.ok(preview.allowed,name+': '+JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>.01});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 const after=result.snapshot.state.find(c=>c.id===foe.id)!;
 assert.equal(after.currentHp,100-2*dice,name);
 if(name==='Bone Spray')assert.ok(after.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='bleed'&&c.damageFormula===String(2*(rank-1))));
 else if(name==='Noise Blast')assert.ok(after.conditions.some(c=>c.name==='Deafened')&&after.conditions.some(c=>c.name==='Stunned'));
 else assert.ok(after.conditions.some(c=>c.name==='Prone'));
 const origin=result.snapshot.state.find(c=>c.id===caster.id)!;
 assert.equal(origin.actionsRemaining,1,name);assert.equal(origin.spellcasters?.[0].slotsUsed[rank],1,name);
}
