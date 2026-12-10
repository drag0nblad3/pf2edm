import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deriveAreaProgram,discoverAreaPrograms} from '../scripts/primitive-area-source-family.mjs';
import autoPrograms from '../src/data/compendium/primitive-spell-auto-actions.json';
import reviewedPrograms from '../src/data/compendium/primitive-spell-actions.json';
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
  for(const id of request.targetIds){const sick:Combatant['conditions'][number] | undefined=result.snapshot.state.find(c=>c.id===id)?.conditions.find(c=>c.name==='Sickened');assert.equal(sick?.value,1);assert.equal(sick?.spellDC,30);}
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

 // Every newly discovered source must exercise the normal acquired-cast
 // path. This scales with the generated catalog, not a spell-name test list.
 for(const row of autoPrograms.records.filter(r=>r.target==='area')){
  const {name,cantrip,focus}=row,rank=Math.max(1,row.baseRank),level=rank*2-1;
  const tradition=(focus?'focus':row.traditions[0]) as import('../src/types/pf2e').SpellEntry['tradition'];
  const casterTradition=(focus?'primal':tradition) as typeof directCaster.tradition;
  const spell=resolvePrimitiveSpell(name,cantrip?0:rank,tradition,level,focus);
  const caster:Combatant={...spellHero,level,heroPoints:0,saves:{fortitude:0,reflex:0,will:0},currentHp:500,maxHp:500,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:casterTradition,spellDC:30,slotsMax:cantrip||focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]}]};
  const policy='areaRecipients' in row?row.areaRecipients:undefined;
  const foe={...saveEnemy,x:caster.x+1,y:caster.y,currentHp:500,maxHp:500,tempHp:0,saves:{fortitude:0,reflex:0,will:0},conditions:[],immunities:[],resistances:[],weaknesses:[],...(policy==='undead'?{traits:['undead']}: {})};
  const excluded={...foe,id:'filtered-area-excluded',x:caster.x+2,side:policy==='enemy'?'pc' as const:'enemy' as const,traits:[]};
  const initial=initialCombatantSnapshot(policy?[caster,foe,excluded]:[caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
  assert.ok(option,name);
  const cost=row.cost as 1|2|3;
  const profile=primitiveSpellRow(option.spell,caster,cost);assert.ok(profile?.area,name);
  const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:cost};
  const request=compiledAreaSpellRequest('automatic-area:'+name,selection,profile.area.type==='emanation'?undefined:{x:foe.x,y:foe.y},initial.state,option.spell,spellGeometry)!;
  assert.ok(request?.targetIds.includes(foe.id),name);
  if(policy){
   assert.ok(profile.nativeOnly,name);
   assert.ok(!request.targetIds.includes(excluded.id),name);
   assert.equal(previewCompiledEffectSpell(initial,{...request,targetIds:[...request.targetIds,excluded.id]},spellGeometry).allowed,false,name);
  }
  const availability=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(availability.allowed,name+': '+JSON.stringify(availability));
  const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
  assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
  if(result.status!=='completed')throw Error('Missing automatically compiled spell receipt');
  const after=result.snapshot.state.find(c=>c.id===foe.id)!;
  const damage=option.spell.damageFormula?.match(/^(\d+)d\d+$/);assert.ok(damage,name);
  assert.equal(after.currentHp,500-2*Number(damage[1]),name);
  if(policy)assert.equal(result.snapshot.state.find(c=>c.id===excluded.id)?.currentHp,500,name);
  for(const expected of option.spell.saveOutcomes?.criticalFailure.conditions??[]){
   const rider=after.conditions.find(c=>c.name===expected.name);assert.ok(rider,name);
   if(expected.durationRounds!==undefined){
    assert.equal(rider.durationRounds,expected.durationRounds,name);
    assert.equal(rider.expiresOnId,expected.expiresOn==='target'?foe.id:caster.id,name);
    assert.equal(rider.expiresAt,expected.expiresAt,name);
   }
  }
  const persistent=option.spell.saveOutcomes?.criticalFailure.persistent??[];
  for(const expected of persistent){
   const rider=after.conditions.find(c=>c.name==='Persistent Damage'&&c.damageType?.toLowerCase()===expected.type.toLowerCase());
   assert.ok(rider,name+' persistent damage grant');
   assert.equal(rider.sourceId,caster.id,name);
  }
  if(focus)assert.equal(result.snapshot.state[0].focusPointsCurrent,0,name);
  else if(!cantrip)assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1,name);
  assert.equal(result.snapshot.state[0].actionsRemaining,3-cost,name);
 }
 // Source parity fixtures also check the specific riders from the pinned text.
 {
  const timber=resolvePrimitiveSpell('Timber',0,'primal',1);
  const arrow=resolvePrimitiveSpell('Arrow Salvo',6,'primal',11);
  assert.deepEqual(timber.saveOutcomes?.criticalFailure.conditions,[{name:'Dazzled',durationRounds:1,expiresOn:'target',expiresAt:'end'}]);
  assert.deepEqual(arrow.saveOutcomes?.criticalFailure.conditions,[{name:'Prone'}]);
  for(const rank of [1,3,10]){
   const caustic=resolvePrimitiveSpell('Caustic Blast',0,'arcane',rank*2-1);
   assert.deepEqual(caustic.saveOutcomes?.criticalFailure.persistent,[{formula:String(1+Math.floor((rank-1)/2)),type:'acid'}]);
   assert.equal(caustic.saveOutcomes?.failure.persistent,undefined);
  }
 }

 // Test source discovery without maintaining a per-content activation list.
 {
  const byId=new Map<string,any>(readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const row=JSON.parse(line);return [row.id,row];}));
  const dni=JSON.parse(readFileSync(new URL('../src/data/compendium/content-dni.json',import.meta.url),'utf8'));
  const integrability=JSON.parse(readFileSync(new URL('../src/data/compendium/integrability-scan.json',import.meta.url),'utf8'));
  const discovered=discoverAreaPrograms(byId,dni,integrability);
  for(const row of autoPrograms.records.filter(r=>r.target==='area')){
   const source=byId.get(row.sourceId);assert.ok(source,row.name);
   assert.ok(!reviewedPrograms.records.some(r=>r.sourceId===row.sourceId));
   assert.equal(discovered.find(r=>r.sourceId===row.sourceId)?.status,'family-complete');
   // Source identity/name must not be a selector in the family compiler.
   assert.deepEqual(deriveAreaProgram({...source,id:'fixture:renamed',name:'Another spell'}),deriveAreaProgram(source));
   const unexpected=structuredClone(source);
   unexpected.system.description.value=unexpected.system.description.value.replace('</p>',' The target also becomes slowed.</p>');
   assert.equal(deriveAreaProgram(unexpected).ok,false,'Untranslated rider must block the entire composition');
   const excluded=discoverAreaPrograms(new Map([[source.id,source]]),{entries:[{id:source.id,status:'DNI'}]},{rows:[]});
   assert.equal(excluded[0].status,'dni');
   const strong=discoverAreaPrograms(new Map([[source.id,source]]),{entries:[]},{rows:[{id:source.id,status:'needs-ruling'}]});
   assert.equal(strong[0].status,'blocked');
  }
 }

 // Fixed persistent area damage follows each recipient's save, not the
 // shared damage die or a second persistent roll at casting time.
 for(const rank of [5,6,10]){
  const spell=resolvePrimitiveSpell('Calcium Rain',rank,'arcane',rank*2-1);
  assert.equal(spell.manualOnly,false);
  assert.deepEqual(spell.saveOutcomes?.success.persistent,[{formula:String(Math.floor(rank/2)),type:'bleed'}]);
  assert.deepEqual(spell.saveOutcomes?.failure.persistent,[{formula:String(rank),type:'bleed'}]);
  assert.deepEqual(spell.saveOutcomes?.criticalFailure.persistent,[{formula:String(rank*2),type:'bleed'}]);
  assert.equal(spell.saveOutcomes?.criticalSuccess.persistent,undefined);
 }
