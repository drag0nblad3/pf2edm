import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {compiledAreaSpellRequest,compiledEffectSpellRequest} from '../src/lib/rules/integration/atomicSpellEffect';
// Shared area programs derive all recipients, including allies, from geometry.
for(const [name,rank,tradition,focus,dice] of [['Animal Allies',1,'primal',false,3],['Acidic Burst',1,'arcane',false,2],['Lightning Bolt',3,'arcane',false,4],['Pulverizing Cascade',3,'focus',true,5],['Breathe Fire',1,'arcane',false,2],['Fireball',3,'arcane',false,6],['Vomit Swarm',2,'arcane',false,2],['Vomit Swarm',3,'arcane',false,3]] as const){
 const spell=resolvePrimitiveSpell(name,rank,tradition,2*rank-1,focus);
 const caster={...spellHero,level:2*rank-1,heroPoints:0,saves:{fortitude:0,reflex:0,will:0},currentHp:500,maxHp:500,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:focus?'primal' as const:tradition,spellDC:30,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]}]};
 const foe={...saveEnemy,currentHp:500,maxHp:500,tempHp:0,immunities:[],resistances:[],weaknesses:[]},ally={...foe,id:'area-ally',side:'pc' as const,x:1,y:1};
 const initial=initialCombatantSnapshot([caster,foe,ally]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 const profile=primitiveSpellRow(option.spell,caster,2);assert.ok(profile?.area,name);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
 const request=compiledAreaSpellRequest('shared-area:'+name,selection,profile.area.type==='emanation'?undefined:{x:foe.x,y:foe.y},initial.state,option.spell,spellGeometry)!;
 assert.ok(request?.targetIds.includes(foe.id),name);
 const availability=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(availability.allowed,name+': '+JSON.stringify(availability));
 let rolls=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{rolls++;return .01;}});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 assert.equal(rolls,dice+request.targetIds.length,name);
 for(const before of initial.state)assert.equal(result.snapshot.state.find(c=>c.id===before.id)?.currentHp,before.currentHp-(request.targetIds.includes(before.id)?2*dice:0),name);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.receipts.at(-1)?.changes.filter(c=>c.type==='primitive.shared-amount-roll').length,1);
 if(name==='Vomit Swarm'){
  assert.equal(option.spell.saveOutcomes?.failure.conditions[0]?.name,'Sickened');
  assert.deepEqual(option.spell.saveOutcomes?.success.conditions,[]);
  for(const id of request.targetIds){const sick:Combatant['conditions'][number] | undefined=result.snapshot.state.find(c=>c.id===id)?.conditions.find(c=>c.name==='Sickened');assert.equal(sick?.value,1);assert.equal(sick?.spellDC,30);assert.deepEqual(sick?.counteractTarget,{kind:'spell',rank,dc:30});}
 }
 if(request.targetIds.length>1)assert.equal(previewCompiledEffectSpell(initial,{...request,targetIds:request.targetIds.slice(1)},spellGeometry).allowed,false);
}

// A lethal shared damage packet does not roll back the paid spell or other
// recipients merely because its following condition has no living recipient.
{
 const spell=resolvePrimitiveSpell('Vomit Swarm',2,'arcane',3);
 const caster={...spellHero,level:3,heroPoints:0,saves:{fortitude:0,reflex:0,will:0},spellcasters:[{...directCaster,spellDC:30,slotsMax:{2:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,currentHp:1,maxHp:100,tempHp:0,immunities:[],resistances:[],weaknesses:[],conditions:[]};
 const ally={...foe,id:'area-survivor',side:'pc' as const,x:1,y:1,currentHp:100};
 const initial=initialCombatantSnapshot([caster,foe,ally]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const request=compiledAreaSpellRequest('lethal-shared-condition',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2}, {x:foe.x,y:foe.y},initial.state,option.spell,spellGeometry)!;
 assert.ok(request?.targetIds.includes(foe.id));
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const killed=result.snapshot.state.find(a=>a.id===foe.id)!;
 assert.equal(killed.defeated,true);
 assert.equal(killed.conditions.some(c=>c.name==='Sickened'),false);
 assert.equal(result.snapshot.state.find(a=>a.id===caster.id)?.actionsRemaining,1);
 assert.equal(result.snapshot.state.find(a=>a.id===caster.id)?.spellcasters?.[0].slotsUsed[2],1);
 if(request.targetIds.includes(ally.id))assert.ok(result.snapshot.state.find(a=>a.id===ally.id)?.conditions.some(c=>c.name==='Sickened'));
}

 // Three independent source shapes use the same radial placement primitive.
 // Use a clear straight line with two legal squares beyond the target.
 for(const [name,rank,focus,damage] of [['Pushing Gust',1,true,0],['Gale Blast',0,false,2],['Pummeling Rubble',1,false,4]] as const){
  const spell=resolvePrimitiveSpell(name,rank,focus?'focus':'arcane',1,focus);
  const caster:Combatant={...spellHero,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:focus?'divine' as const:'arcane' as const,spellDC:30,slotsMax:focus||!rank?{}:{1:1},slotsUsed:{},spells:focus?[]:[spell]}]};
  const foe={...saveEnemy,x:1,y:0,currentHp:100,maxHp:100,tempHp:0,conditions:[],immunities:[],resistances:[],weaknesses:[]};
  const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
  assert.ok(option,name);const profile=primitiveSpellRow(option.spell,caster,2);
  assert.ok(profile?.nativeOnly,name+' requires displacement authority');
  assert.equal(option.spell.saveOutcomes?.criticalFailure.forcedMovement?.feet,10,name);
  const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
  const request=profile.area?compiledAreaSpellRequest('movement:'+name,selection,profile.area.type==='emanation'?undefined:{x:foe.x,y:foe.y},initial.state,option.spell,spellGeometry)!:compiledEffectSpellRequest('movement:'+name,selection,foe.id);
  assert.ok(request?.targetIds.includes(foe.id),name);
  const availability=previewCompiledEffectSpell(initial,request,spellGeometry);
  assert.ok(availability.allowed,name+': '+JSON.stringify(availability));
  const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
  assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
  const after=result.snapshot.state.find(a=>a.id===foe.id)!;
  assert.equal(after.x,3,name);assert.equal(after.y,0,name);
  assert.equal(after.currentHp,100-damage,name);
  assert.equal(after.actionsRemaining,foe.actionsRemaining,name);
  assert.equal(after.diagonalStepsThisTurn,foe.diagonalStepsThisTurn,name);
  assert.equal(result.snapshot.state.find(a=>a.id===caster.id)?.actionsRemaining,1,name);
  assert.equal(result.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='primitive.native-forced-movement')?.data.distanceFt,10,name);
  if(focus){assert.equal(result.snapshot.state.find(a=>a.id===caster.id)?.focusPointsCurrent,0);assert.ok(after.conditions.some(c=>c.name==='Prone'));}
 }

// Grim Tendrils: a living-only line with a non-basic shared void roll and a
// rank-scaled persistent bleed rider on each failing recipient. Undead in the
// line are not recipients of any effect. The scroll form spends the scroll.
{
 const spell=resolvePrimitiveSpell('Grim Tendrils',1,'arcane',1);
 assert.equal(spell.manualOnly,false);
 assert.deepEqual(spell.saveOutcomes?.failure.persistent,[{formula:'1',type:'bleed'}]);
 assert.deepEqual(spell.saveOutcomes?.criticalFailure.persistent,[{formula:'2',type:'bleed'}]);
 assert.equal(spell.saveOutcomes?.success.persistent,undefined);
 const caster={...spellHero,level:1,heroPoints:0,saves:{fortitude:0,reflex:0,will:0},currentHp:500,maxHp:500,spellcasters:[{...directCaster,tradition:'arcane' as const,spellDC:30,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const living={...saveEnemy,currentHp:100,maxHp:100,tempHp:0,immunities:[],resistances:[],weaknesses:[],conditions:[]};
 const undead={...living,id:'tendril-undead',x:living.x+1,traits:['undead','mindless'],voidHealing:true};
 const initial=initialCombatantSnapshot([caster,living,undead]),option=buildCastOptions(caster).find(o=>o.spell.name==='Grim Tendrils')!;
 const profile=primitiveSpellRow(option.spell,caster,2);assert.equal(profile?.area?.type,'line');
 const request=compiledAreaSpellRequest('grim-tendrils',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},{x:undead.x,y:undead.y},initial.state,option.spell,spellGeometry)!;
 assert.deepEqual([...request.targetIds].sort(),[living.id,undead.id].sort());
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const hit=result.snapshot.state.find(c=>c.id===living.id)!,spared=result.snapshot.state.find(c=>c.id===undead.id)!;
 // Critical failure: double the shared 2d4 (both dice 1) and double bleed.
 assert.equal(hit.currentHp,96);
 assert.deepEqual(hit.conditions.filter(c=>c.name==='Persistent Damage').map(c=>[c.damageType,c.damageFormula]),[['bleed','2']]);
 assert.equal(spared.currentHp,undead.currentHp);assert.deepEqual(spared.conditions,[]);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
}
