import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {compiledDamageDefenses} from '../src/lib/rules/effects/compiledDamageDefenses';
import {tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {settlePersistentRecovery} from '../src/lib/rules/integration/persistentDamage';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {combatTerrainRoster,temporaryTerrainMovementKeys,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {compiledMultiAreaSpellRequest,compiledAreaSpellRequest,compiledEffectSpellRequest} from '../src/lib/rules/integration/atomicSpellEffect';
import {dispatchCombatAction,moveRequest,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
// Shared area programs derive all recipients, including allies, from geometry.
for(const [name,rank,tradition,focus,dice] of [['Animal Allies',1,'primal',false,3],['Powerful Inhalation',3,'focus',true,5],['Powerful Inhalation',4,'focus',true,7],['Acidic Burst',1,'arcane',false,2],['Lightning Bolt',3,'arcane',false,4],['Pulverizing Cascade',3,'focus',true,5],['Animated Assault',2,'arcane',false,2],['Incendiary Ashes',3,'focus',true,4],['Incendiary Ashes',4,'focus',true,6],['Breathe Fire',1,'arcane',false,2],['Fireball',3,'arcane',false,6],['Firework Blast',3,'arcane',false,4],['Firework Blast',4,'arcane',false,6],['Vomit Swarm',2,'arcane',false,2],['Vomit Swarm',3,'arcane',false,3],["Eagle's Cry",3,'arcane',false,4],["Eagle's Cry",5,'arcane',false,7],['Arrow Salvo',6,'arcane',false,8]] as const){
 const spell=resolvePrimitiveSpell(name,rank,tradition,2*rank-1,focus);
 // Natural 1 on an otherwise critical success is success, exercising the
 // recipient-next-start clock without changing the shared damage roll.
 const recipientStart=name==='Incendiary Ashes'&&rank===4,saveBonus=recipientStart?39:0;
 const caster={...spellHero,level:2*rank-1,heroPoints:0,traits:['humanoid'],saves:{fortitude:saveBonus,reflex:0,will:0},currentHp:500,maxHp:500,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:focus?'primal' as const:tradition,spellDC:30,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]}]};
 const foe={...saveEnemy,traits:['humanoid'],saves:{...saveEnemy.saves,fortitude:saveBonus},currentHp:500,maxHp:500,tempHp:0,immunities:[],resistances:[],weaknesses:[]},ally={...foe,id:'area-ally',side:'pc' as const,x:1,y:1};
 const initial=initialCombatantSnapshot([caster,foe,ally]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 const profile=primitiveSpellRow(option.spell,caster,2);assert.ok(profile?.area,name);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
 const request=compiledAreaSpellRequest('shared-area:'+name,selection,profile.area.type==='emanation'?undefined:{x:foe.x,y:foe.y},initial.state,option.spell,spellGeometry)!;
 assert.ok(request?.targetIds.includes(foe.id),name);
 // Trait-sensitive saves require actual recipient traits, not an assumption
 // that missing traits imply a non-elemental creature.
 if(name==='Powerful Inhalation'){
  const missingTraits=initialCombatantSnapshot(initial.state.map(c=>c.id===foe.id?{...c,traits:undefined}:c));
  assert.equal(previewCompiledEffectSpell(missingTraits,request,spellGeometry).allowed,false);
 }
 const availability=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(availability.allowed,name+': '+JSON.stringify(availability));
 let rolls=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{rolls++;return .01;}});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 // A failed save against Firework Blast calls for a second one.
 assert.equal(rolls,dice+request.targetIds.length*(name==='Firework Blast'?2:1),name);
 for(const before of initial.state)assert.equal(result.snapshot.state.find(c=>c.id===before.id)?.currentHp,before.currentHp-(request.targetIds.includes(before.id)?recipientStart?Math.floor(dice/2):2*dice:0),name);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.receipts.at(-1)?.changes.filter(c=>c.type==='primitive.shared-amount-roll').length,1);
 if(name==='Incendiary Ashes')for(const id of request.targetIds){
  const target:Combatant=result.snapshot.state.find((c:Combatant)=>c.id===id)!;
  assert.deepEqual(compiledDamageDefenses(target.compiledEffects,id).weaknesses,[{type:'fire',value:rank}]);
  let expired:Combatant=target;
  if(recipientStart){
   if(id!==caster.id){expired=tickLiveCompiledEffects(expired,[caster.id],'start');assert.deepEqual(compiledDamageDefenses(expired.compiledEffects,id).weaknesses,[{type:'fire',value:rank}]);}
   expired=tickLiveCompiledEffects(expired,[id],'start');
  }else for(let turn=0;turn<10;turn++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
  assert.deepEqual(compiledDamageDefenses(expired.compiledEffects,id).weaknesses,[]);
 }
 if(name==='Vomit Swarm'){
  assert.equal(option.spell.saveOutcomes?.failure.conditions[0]?.name,'Sickened');
  assert.deepEqual(option.spell.saveOutcomes?.success.conditions,[]);
  for(const id of request.targetIds){const sick:Combatant['conditions'][number] | undefined=result.snapshot.state.find(c=>c.id===id)?.conditions.find(c=>c.name==='Sickened');assert.equal(sick?.value,1);assert.equal(sick?.spellDC,30);assert.deepEqual(sick?.counteractTarget,{kind:'spell',rank,dc:30});}
 }
 if(name==="Eagle's Cry"){
  assert.equal(option.spell.saveOutcomes?.success.conditions[0]?.value,1);
  for(const id of request.targetIds){const hit:Combatant=result.snapshot.state.find((c:Combatant)=>c.id===id)!;assert.equal(hit.conditions.find(c=>c.name==='Frightened')?.value,2);assert.ok(hit.conditions.some(c=>c.name==='Fleeing'&&c.durationRounds===1));}
 }
 if(name==='Arrow Salvo')for(const id of request.targetIds)assert.ok(result.snapshot.state.find(c=>c.id===id)?.conditions.some(c=>c.name==='Prone'));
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

// Fixed ground areas are action-scoped: an empty battlefield location is legal,
 // the spell is paid once, and no fabricated creature recipient enters the receipt.
{
 const spell=resolvePrimitiveSpell('Mud Pit',1,'arcane',1);
 const caster={...spellHero,heroPoints:0,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const initial=initialCombatantSnapshot([caster]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);
 const profile=primitiveSpellRow(option.spell,caster,3);assert.ok(profile?.areaTerrain);
 const aim={x:saveEnemy.x,y:saveEnemy.y};
 const request=compiledAreaSpellRequest('mud-pit:empty',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:3},aim,initial.state,option.spell,spellGeometry)!;
 assert.ok(request);assert.deepEqual(request.targetIds,[]);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 assert.equal(previewCompiledEffectSpell(initial,{...request,targetIds:[caster.id]},spellGeometry).allowed,false);
 assert.equal(previewCompiledEffectSpell(initial,{...request,choices:{...request.choices,areaAim:{x:-1,y:0}}},spellGeometry).allowed,false);
 const cast=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 assert.equal(cast.snapshot.state[0].actionsRemaining,0);
 assert.equal(cast.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 const zones=combatTerrainRoster(cast.snapshot.state,spellGeometry.encounter);
 assert.equal(zones.length,1);assert.equal(zones[0].difficult,true);assert.equal(zones[0].duration.remaining,10);
 assert.ok(temporaryTerrainMovementKeys(cast.snapshot.state,spellGeometry.encounter,spellGeometry.tileMap)?.has(aim.x+','+aim.y));
 validateCombatTerrainHistory(cast.snapshot.state,cast.snapshot.receipts,spellGeometry.encounter);
}

// Grease: creatures in the area save (Reflex or Acrobatics) or fall prone;
// moving onto the surface later requires Balance with the mover's failure choice.
{
 const spell=resolvePrimitiveSpell('Grease',1,'arcane',1);
 const caster={...spellHero,x:0,y:0,zFt:0,heroPoints:0,spellcasters:[{...directCaster,spellDC:15,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:3,y:3,zFt:0,currentHp:100,maxHp:100,tempHp:0,skills:{},conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name==='Grease')!;
 assert.ok(option);assert.ok(!option.spell.manualOnly);
 const profile=primitiveSpellRow(option.spell,caster,2);assert.ok(profile?.areaTerrain);
 const request=compiledAreaSpellRequest('grease',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},{x:3,y:3},initial.state,option.spell,geometry)!;
 assert.ok(request?.targetIds.includes(foe.id));
 const cast=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>.01});
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 assert.ok(cast.snapshot.state.find(c=>c.id===foe.id)?.conditions.some(c=>c.name==='Prone'));
 const zones=combatTerrainRoster(cast.snapshot.state,geometry.encounter);
 assert.equal(zones.length,1);assert.equal(zones[0].difficult,false);assert.deepEqual(zones[0].balance,{statistic:'reflex',alternativeSkill:'acrobatics'});
 assert.equal(zones[0].saveDC,15);assert.equal(zones[0].cells.length,4);
 const lx=Math.min(...zones[0].cells.map(c=>c.x)),ly=Math.min(...zones[0].cells.map(c=>c.y));
 // A walker two squares west of the grease Strides east across both grease squares.
 const walker={...saveEnemy,skills:{},id:'grease-walker',name:'Walker',side:'pc' as const,x:lx-2,y:ly,zFt:0,speedFt:25,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false};
 const placed=initialCombatantSnapshot([...cast.snapshot.state.filter(c=>c.id!==foe.id),walker]);
 const g={...geometry,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:walker.id}};
 const route=[0,1,2,3,4].map(i=>(lx-2+i)+','+ly);
 const move=(id:string,roll:number,balanceFailure?:'stop'|'fall')=>{
  const r=moveRequest(id,walker.id,'stride',lx+2,ly,route);
  const out=dispatchCombatAction(placed,balanceFailure?{...r,choices:{...r.choices,balanceFailure}}:r,0,g,{next:()=>roll}).snapshot;
  return {mover:out.state.find(c=>c.id===walker.id)!,check:out.receipts.at(-1)!.events.find(e=>e.type==='check.degree'&&e.data.label==='Balance')};
 };
 const crit=move('grease-crit',.99);// natural 20
 assert.equal(crit.check?.data.degree,'criticalSuccess');assert.equal(crit.mover.x,lx+2);
 const ok=move('grease-success',.8);// natural 17 vs DC 15: grease squares cost double, Speed runs out on the far grease square
 assert.equal(ok.check?.data.degree,'success');assert.equal(ok.mover.x,lx+1);
 const stop=move('grease-stop',.5);// natural 11: failure, default choice remains stationary before the grease
 assert.equal(stop.check?.data.degree,'failure');assert.equal(stop.mover.x,lx-1);
 assert.ok(!stop.mover.conditions.some(c=>c.name==='Prone'));assert.equal(stop.mover.actionsRemaining,2);
 const fall=move('grease-fall',.5,'fall');
 assert.equal(fall.check?.data.failureChoice,'fall');assert.equal(fall.mover.x,lx-1);
 assert.ok(fall.mover.conditions.some(c=>c.name==='Prone'));assert.equal(fall.mover.actionsRemaining,0);
 const bad=move('grease-critfail',0);// natural 1: falls whatever the choice
 assert.equal(bad.check?.data.degree,'criticalFailure');assert.ok(bad.mover.conditions.some(c=>c.name==='Prone'));assert.equal(bad.mover.actionsRemaining,0);
 const invalid=moveRequest('grease-invalid',walker.id,'stride',lx+2,ly,route);
 const refused=previewBasicAction(placed,{...invalid,choices:{...invalid.choices,balanceFailure:'dance'}},g);
 assert.ok(refused.route!=='resolver'||!refused.result.allowed);
}

// A mixed zone has one placement, one shared damage roll and geometry-owned
// recipient checks. Empty casts still leave the terrain, without fake targets.
for(const rank of [3,4])for(const occupied of [false,true]){
 const spell=resolvePrimitiveSpell('Cave Fangs',rank,'arcane',2*rank-1);
 const caster={...spellHero,x:0,y:0,zFt:0,level:2*rank-1,heroPoints:0,currentHp:100,maxHp:100,spellcasters:[{...directCaster,spellDC:30,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:6,y:6,zFt:0,currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const ally={...foe,id:'cave-fangs-ally',x:7,side:'pc' as const};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:10,gridHeight:10,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot(occupied?[caster,foe,ally]:[caster]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);const profile=primitiveSpellRow(option.spell,caster,2);assert.ok(profile?.areaTerrain&&!profile.terrainOnly);
 const aim={x:6,y:6},request=compiledAreaSpellRequest('cave-fangs:'+rank+':'+occupied,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},aim,initial.state,option.spell,geometry)!;
 assert.ok(request);assert.deepEqual(request.targetIds,occupied?[foe.id,ally.id]:[]);
 assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed);
 assert.equal(previewCompiledEffectSpell(initial,{...request,targetIds:occupied?[]:[caster.id]},geometry).allowed,false);
 const cast=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>.01});
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 assert.equal(cast.snapshot.state.find(a=>a.id===caster.id)?.actionsRemaining,1);
 assert.equal(cast.snapshot.state.find(a=>a.id===caster.id)?.spellcasters?.[0].slotsUsed[rank],1);
 for(const id of request.targetIds)assert.equal(cast.snapshot.state.find(a=>a.id===id)?.currentHp,100-2*(2*rank));
 const zones=combatTerrainRoster(cast.snapshot.state,geometry.encounter);assert.equal(zones.length,1);assert.equal(zones[0].duration.remaining,10);
 assert.ok(temporaryTerrainMovementKeys(cast.snapshot.state,geometry.encounter,geometry.tileMap)?.has('6,6'));
 validateCombatTerrainHistory(cast.snapshot.state,cast.snapshot.receipts,geometry.encounter);
}

// Source-reviewed low-rank area compositions: check heightening, each degree's
// projected riders and a real paid native cast, not merely a catalog flag.
for(const [name,tradition,focus,rank,dice,rider,rounds,persistent] of [
 ['Spray of Stars','divine',true,1,2,'Dazzled',10,undefined],
 ['Spray of Stars','divine',true,3,4,'Dazzled',10,undefined],
 ['Haunting Hymn','divine',false,1,1,'Deafened',10,undefined],
 ['Haunting Hymn','divine',false,3,2,'Deafened',10,undefined],
 ['Caustic Blast','arcane',false,1,1,undefined,undefined,'1'],
 ['Caustic Blast','arcane',false,2,1,undefined,undefined,'1'],
 ['Caustic Blast','arcane',false,3,2,undefined,undefined,'2'],
 ['Timber','arcane',false,1,2,'Dazzled',1,undefined],
 ['Timber','arcane',false,3,4,'Dazzled',1,undefined],
] as const){
 const level=rank*2-1;
 const spell=resolvePrimitiveSpell(name,focus?rank:0,focus?'focus':tradition,level,focus);
 const caster={...spellHero,level,heroPoints:0,reactionAvailable:false,saves:{fortitude:0,reflex:0,will:0},focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition,spellDC:30,slotsMax:{},slotsUsed:{},spells:focus?[]:[spell]}]};
 const foe={...saveEnemy,x:name==='Caustic Blast'?3:1,currentHp:100,maxHp:100,tempHp:0,conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const profile=primitiveSpellRow(option.spell,caster,2);assert.ok(profile?.area,name);assert.equal(profile.rank,rank);
 const projected=option.spell.saveOutcomes;assert.ok(projected,name);
 assert.deepEqual(projected.criticalSuccess.conditions,[],name);
 if(name==='Spray of Stars'){
  assert.equal(projected.success.conditions[0]?.durationRounds,1);
  assert.equal(projected.failure.conditions[0]?.durationRounds,3);
 }else{
  assert.deepEqual(projected.success.conditions,[]);
  assert.deepEqual(projected.failure.conditions,[]);
 }
 if(persistent){
  assert.deepEqual(projected.criticalFailure.persistent,[{type:'acid',formula:persistent}]);
  assert.equal(projected.failure.persistent,undefined);
 }
 const request=compiledAreaSpellRequest('ready-area:'+name+':'+rank,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},{x:foe.x,y:foe.y},initial.state,option.spell,spellGeometry)!;
 assert.ok(request?.targetIds.includes(foe.id),name);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,name+': '+JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 const after=result.snapshot.state.find(c=>c.id===foe.id)!;
 assert.equal(after.currentHp,100-2*dice,name);
 if(rider&&name!=='Timber')assert.equal(after.conditions.find(c=>c.name===rider)?.durationRounds,rounds,name);
 if(name==='Timber'){
  assert.ok(after.conditions.some(c=>c.name==='Dazzled'&&c.expiresOnId===foe.id&&c.expiresAt==='end'));
  assert.equal(projected.criticalFailure.conditions[0]?.expiresOn,'target');assert.equal(projected.criticalFailure.conditions[0]?.expiresAt,'end');
  const castEnd=tickConditionDurations(result.snapshot.state,[caster.id],'end').combatants;
  assert.ok(castEnd.find(c=>c.id===foe.id)?.conditions.some(c=>c.name==='Dazzled'));
  const targetStart=tickConditionDurations(castEnd,[foe.id],'start').combatants;
  assert.ok(targetStart.find(c=>c.id===foe.id)?.conditions.some(c=>c.name==='Dazzled'));
  const targetEnd=tickConditionDurations(targetStart,[foe.id],'end').combatants;
  assert.equal(targetEnd.find(c=>c.id===foe.id)?.conditions.some(c=>c.name==='Dazzled'),false);
 }
 if(persistent)assert.deepEqual(after.conditions.filter(c=>c.name==='Persistent Damage').map(c=>[c.damageType,c.damageFormula]),[['acid',persistent]],name);
 const paid=result.snapshot.state.find(c=>c.id===caster.id)!;
 assert.equal(paid.actionsRemaining,1,name);
 assert.equal(paid.focusPointsCurrent,focus?0:1,name);
 assert.deepEqual(paid.spellcasters?.[0].slotsUsed,{},name);
}

// Auditory immunity prevents the entire Haunting Hymn outcome, not just its
// Deafened rider. The caster still pays for the legal cast.
{
 const spell=resolvePrimitiveSpell('Haunting Hymn',0,'divine',1);
 const caster={...spellHero,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:30,slotsMax:{},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,currentHp:100,maxHp:100,tempHp:0,conditions:[{name:'Deafened' as const}],immunities:[],resistances:[],weaknesses:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const request=compiledAreaSpellRequest('haunting-hymn:auditory-immunity',{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},{x:foe.x,y:foe.y},initial.state,option.spell,spellGeometry)!;
 assert.ok(request?.targetIds.includes(foe.id));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state.find(c=>c.id===foe.id)?.currentHp,100);
 assert.equal(result.snapshot.state.find(c=>c.id===caster.id)?.actionsRemaining,1);
}

// Glass Sand rolls shared damage once, but each recipient gets the correct
// independently saved flat bleed rider. Heightening increases only slashing.
for(const rank of [3,5]){
 const spell=resolvePrimitiveSpell('Glass Sand',rank,'arcane',2*rank-1);
 const caster={...spellHero,level:2*rank-1,heroPoints:0,spellcasters:[{...directCaster,spellDC:25,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const profile=primitiveSpellRow(option.spell,caster,2);
 assert.ok(profile?.nativeOnly&&profile.shared&&profile.area?.type==='cone');
 assert.equal(option.spell.saveOutcomes?.failure.persistent?.[0]?.formula,'1');
 assert.equal(option.spell.saveOutcomes?.criticalFailure.persistent?.[0]?.formula,'2');
 assert.equal(option.spell.saveOutcomes?.success.persistent,undefined);
 const request=compiledAreaSpellRequest('glass-sand:'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},{x:foe.x,y:foe.y},initial.state,option.spell,spellGeometry)!;
 assert.ok(request?.targetIds.includes(foe.id));
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
 const after=result.snapshot.state.find(c=>c.id===foe.id)!;
 assert.equal(after.currentHp,100-2*(4+2*(rank-3)));
 assert.ok(after.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType?.toLowerCase()==='bleed'));
 assert.equal(result.snapshot.receipts.at(-1)?.changes.filter(c=>c.type==='primitive.shared-amount-roll').length,1);
}

// A living-only area is not dependent on a persistent rider. Both damage
// types must route through the native predicate, never the ungated fallback.
for(const [name,rank,tradition,dice] of [['Noxious Metals',3,'arcane',4],['Sudden Blight',2,'primal',2]] as const){
 const spell=resolvePrimitiveSpell(name,rank,tradition,2*rank-1);
 const caster={...spellHero,x:0,y:0,zFt:0,level:2*rank-1,heroPoints:0,currentHp:100,maxHp:100,spellcasters:[{...directCaster,tradition,spellDC:30,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const living={...saveEnemy,x:6,y:6,zFt:0,currentHp:100,maxHp:100,tempHp:0,traits:['humanoid'],conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const undead={...living,id:'living-area-undead',x:7,traits:['undead','mindless'],voidHealing:true};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:10,gridHeight:10,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,living,undead]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const profile=primitiveSpellRow(option.spell,caster,2);assert.ok(profile?.nativeOnly&&profile.shared&&profile.area?.type==='burst',name);
 const request=compiledAreaSpellRequest('living-area:'+name,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},{x:living.x,y:living.y},initial.state,option.spell,geometry)!;
 assert.deepEqual([...request.targetIds].sort(),[living.id,undead.id].sort(),name);
 const availability=previewCompiledEffectSpell(initial,request,geometry);assert.ok(availability.allowed,name+': '+JSON.stringify(availability));
 const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>.01});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 assert.equal(result.snapshot.state.find(c=>c.id===living.id)?.currentHp,100-2*dice,name);
 assert.equal(result.snapshot.state.find(c=>c.id===undead.id)?.currentHp,100,name);
 assert.deepEqual(result.snapshot.state.find(c=>c.id===undead.id)?.conditions,[],name);
 assert.equal(result.snapshot.state[0].actionsRemaining,1,name);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1,name);
}

// The area damage reaches all eligible recipients; only a matching trait
// creates the persistent grant (and any condition dependent on that grant).
for(const [name,rank,matchingTrait,damage,diceFormula] of [['Spray of Salt',2,'water',10,'4d4'],['Noxious Metals',3,'plant',8,'1d8']] as const){
 const spell=resolvePrimitiveSpell(name,rank,'arcane',2*rank-1);
 const caster={...spellHero,x:0,y:0,zFt:0,level:2*rank-1,heroPoints:0,traits:['human'],saves:{fortitude:0,reflex:0,will:0},currentHp:100,maxHp:100,spellcasters:[{...directCaster,spellDC:30,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const matching={...saveEnemy,x:2,y:0,zFt:0,traits:[matchingTrait],currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const ordinary={...matching,id:'trait-area-ordinary',x:1,traits:['humanoid']};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:10,gridHeight:10,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,matching,ordinary]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const profile=primitiveSpellRow(option.spell,caster,2);assert.ok(profile?.nativeOnly&&profile.shared,name);
 assert.equal(option.spell.saveOutcomes?.criticalFailure.persistent,undefined,name);
 const request=compiledAreaSpellRequest('trait-area:'+name,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},{x:matching.x,y:matching.y},initial.state,option.spell,geometry)!;
 assert.deepEqual([...request.targetIds].sort(),(name==='Noxious Metals'?[caster.id,matching.id,ordinary.id]:[matching.id,ordinary.id]).sort(),name);
 const unknown=initialCombatantSnapshot([caster,matching,{...ordinary,traits:undefined}]);
 assert.equal(previewCompiledEffectSpell(unknown,request,geometry).allowed,false,name+' unknown recipient traits');
 const availability=previewCompiledEffectSpell(initial,request,geometry);assert.ok(availability.allowed,name+': '+JSON.stringify(availability));
 const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>.01});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing trait area receipt');
 const hit=result.snapshot.state.find(c=>c.id===matching.id)!,other=result.snapshot.state.find(c=>c.id===ordinary.id)!;
 assert.equal(hit.currentHp,100-damage,name);assert.equal(other.currentHp,100-damage,name);
 assert.equal(result.snapshot.state.find(c=>c.id===caster.id)?.currentHp,name==='Noxious Metals'?100-damage:100,name+' caster inclusion');
 const persistent=hit.conditions.find(c=>c.name==='Persistent Damage');
 assert.ok(persistent,name);assert.equal(persistent.damageFormula,diceFormula,name);
 assert.equal(other.conditions.some(c=>c.name==='Persistent Damage'||c.name==='Sickened'),false,name);
 if(name==='Noxious Metals'){
  const linked=hit.conditions.find(c=>c.name==='Sickened');assert.equal(linked?.value,3);
  assert.equal(linked?.expiresWithCondition?.applicationId,persistent.applicationId);
  assert.equal(settlePersistentRecovery(hit,[persistent],()=>20).actor.conditions.some(c=>c.name==='Sickened'),false);
 }
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1,name);
 assert.equal(result.snapshot.receipts.at(-1)?.changes.filter(c=>c.type==='primitive.shared-amount-roll').length,1,name);
}

// A physiology-gated area uses the authoritative breathing fact, not a
// creature's name or the presence of a Swim Speed. No save for nonbreathers.
{
 const spell=resolvePrimitiveSpell('Fungal Exhalation',3,'focus',5,true);
 const caster={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'primal' as const,spellDC:30,slotsMax:{},slotsUsed:{},spells:[]}]};
 const breathing={...saveEnemy,x:2,y:0,zFt:0,aquaticBreathing:'water' as const,traits:['aquatic'],currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const exempt={...breathing,id:'fungal-exempt',x:1,aquaticBreathing:'none' as const,traits:['construct']};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:10,gridHeight:10,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,breathing,exempt]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??3,actionCost:2 as const};
 const request=compiledAreaSpellRequest('breathing-gate',selection,{x:2,y:0},initial.state,option.spell,geometry)!;
 assert.deepEqual([...request.targetIds].sort(),[breathing.id,exempt.id].sort());
 const availability=previewCompiledEffectSpell(initial,request,geometry);assert.ok(availability.allowed,JSON.stringify(availability));
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>{draws++;return .01;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing breathing area receipt');
 assert.equal(draws,7);
 const hit=result.snapshot.state.find(c=>c.id===breathing.id)!,spared=result.snapshot.state.find(c=>c.id===exempt.id)!;
 assert.equal(hit.currentHp,88);assert.equal(hit.conditions.find(c=>c.name==='Sickened')?.value,2);
 assert.equal(spared.currentHp,100);assert.deepEqual(spared.conditions,[]);
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
 const unknown=initialCombatantSnapshot([caster,{...breathing,aquaticBreathing:undefined,recallCreatureId:undefined,traits:['beast']},exempt]);
 assert.equal(previewCompiledEffectSpell(unknown,request,geometry).allowed,false);
}

// Persistent bleed and a fixed ground zone share the same paid cast;
// the zone still exists when the area contains no creatures.
for(const occupied of [true,false]){
 const rank=3,spell=resolvePrimitiveSpell('Iron Rain',rank,'arcane',5);
 const caster={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:6,y:6,zFt:0,currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot(occupied?[caster,foe]:[caster]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.areaTerrain);
 const request=compiledAreaSpellRequest('iron-rain:'+occupied,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},{x:6,y:6},initial.state,option.spell,geometry)!;
 assert.deepEqual(request.targetIds,occupied?[foe.id]:[]);
 const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing Iron Rain receipt');
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
 const zones=combatTerrainRoster(result.snapshot.state,geometry.encounter);
 assert.equal(zones.length,1);assert.equal(zones[0].difficult,true);assert.equal(zones[0].duration.remaining,10);
 if(occupied){const hit=result.snapshot.state.find(c=>c.id===foe.id)!;assert.equal(hit.currentHp,88);assert.equal(hit.conditions.find(c=>c.name==='Persistent Damage'&&c.damageType==='bleed')?.damageFormula,'6');}
}

import {applyCombatDamage as settleMarkedDamage} from '../src/lib/rules/integration/combatDamage';
import {advanceScopedEffects as advanceHealingMarks} from '../src/lib/rules/effects/sourceScopedEffects';
// Draw Blood installs its mark only after a hit, then heals its original
// caster when a different source deals bleed damage to the marked target.
for(const [rank,natural] of [[2,.99],[3,.99],[3,.01]] as const){
 const spell=resolvePrimitiveSpell('Draw Blood',rank,'primal',rank*2-1);
 const caster={...spellHero,level:rank*2-1,currentHp:10,maxHp:50,heroPoints:0,spellcasters:[{...directCaster,tradition:'primal' as const,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,currentHp:100,maxHp:100,traits:['humanoid'],conditions:[],resistances:[],immunities:[],weaknesses:[]};
 const other={...foe,id:'other-bleeding-target',x:2};
 const initial=initialCombatantSnapshot([caster,foe,other]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);
 const request=compiledEffectSpellRequest('draw-blood:'+rank+':'+natural,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},foe.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
 let first=true;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{if(first){first=false;return natural;}return .01;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Draw Blood cast not completed');
 const state=result.snapshot.state,owner=state.find(c=>c.id===caster.id)!;
 assert.equal(owner.currentHp,10);
 assert.equal(owner.spellcasters?.[0].slotsUsed[rank],1);
 if(natural===.01){assert.equal(owner.sourceScopedEffects?.length??0,0);continue;}
 assert.equal(owner.sourceScopedEffects?.length,1);
 const damage=(s:Combatant[],targetId:string,type:string)=>settleMarkedDamage(s,{targetId,rawDamage:1,damageType:type,extra:{attackerId:other.id}},foe.id,()=>{throw Error('Unexpected die');}).state;
 assert.equal(damage([...state],other.id,'bleed').find(c=>c.id===caster.id)?.currentHp,10);
 assert.equal(damage([...state],foe.id,'piercing').find(c=>c.id===caster.id)?.currentHp,10);
 const healed=damage([...state],foe.id,'bleed');
 assert.equal(healed.find(c=>c.id===caster.id)?.currentHp,10+rank);
 const immune=state.map(c=>c.id===foe.id?{...c,immunities:['bleed']}:c);
 assert.equal(damage(immune,foe.id,'bleed').find(c=>c.id===caster.id)?.currentHp,10);
 let marks=owner.sourceScopedEffects!;
 for(let i=0;i<10;i++)marks=advanceHealingMarks(marks,{kind:'turn',actorId:owner.id,boundary:'start'}).active;
 assert.equal(marks.length,0);
 const expired=state.map(c=>c.id===owner.id?{...c,sourceScopedEffects:marks}:c);
 assert.equal(damage(expired,foe.id,'bleed').find(c=>c.id===caster.id)?.currentHp,10);
}

// Low-coverage divine/occult touch displacement, with an open straight lane.
for(const [natural,feet] of [[.01,30],[.51,15],[.76,5],[.99,0]] as const){
 const spell=resolvePrimitiveSpell('Begone',3,'divine',5);
 const caster={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:15,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,zFt:0,saves:{fortitude:0,reflex:0,will:0},currentHp:100,maxHp:100,tempHp:0,conditions:[],immunities:[]};
 const g={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);
 const request=compiledEffectSpellRequest('begone:'+natural,{actorId:caster.id,optionKey:option.key,rank:3,actionCost:1},foe.id);
 const result=executeCompiledEffectSpell(initial,request,0,g,{next:()=>natural});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Begone did not complete');
 assert.equal(result.snapshot.state.find(c=>c.id===foe.id)?.x,1+feet/5);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
}
// Monk's fixed self-healing alternative consumes its normal focus/action
// debit, not a free healing shortcut. The affliction alternative is manual.
for(const rank of [2,3]){
 const spell=resolvePrimitiveSpell('Harmonize Self',rank,'focus',rank*2-1,true);
 const caster={...spellHero,level:rank*2-1,traits:['humanoid'],currentHp:10,maxHp:50,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,slotsMax:{},slotsUsed:{},spells:[]}]};
 const initial=initialCombatantSnapshot([caster]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.equal(option.spell.targetType,'self');assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);
 const request=compiledEffectSpellRequest('harmonize:'+rank,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??rank,actionCost:1},caster.id);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Unexpected healing die');}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Harmonize Self did not complete');
 assert.equal(result.snapshot.state[0].currentHp,10+8*(rank-1));
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
}

// Two rank-one focus roots: explicit damage degrees and paid focus casts.
// Unimplemented healing/escape riders remain recorded in manualFollowups.
for(const [name,rank,cost,dice,natural,mult] of [
 ['Touch of Undeath',1,1,1,.01,2],['Touch of Undeath',2,1,2,.76,.5],
 ['Crushing Ground',1,2,2,.51,1],['Crushing Ground',2,2,4,.01,2],
 ['Crushing Ground',1,2,2,.99,0],
] as const){
 const spell=resolvePrimitiveSpell(name,rank,'focus',rank*2-1,true);
 const caster={...spellHero,x:0,y:0,zFt:0,level:rank*2-1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'primal' as const,spellDC:15,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:1,y:0,zFt:0,traits:['humanoid'],saves:{fortitude:0,reflex:0,will:0},currentHp:100,maxHp:100,tempHp:0,conditions:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,cost)?.nativeOnly);
 const request=compiledEffectSpellRequest(name+':'+rank+':'+natural,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??rank,actionCost:cost},foe.id);
 let first=true;
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{if(first){first=false;return natural;}return .01;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error(name+' did not complete');
 const paid=result.snapshot.state[0],target=result.snapshot.state.find(c=>c.id===foe.id)!;
 assert.equal(target.currentHp,100-Math.floor(dice*mult));
 assert.equal(paid.focusPointsCurrent,0);assert.equal(paid.actionsRemaining,3-cost);
 if(name==='Crushing Ground')assert.equal(target.conditions.some(c=>c.name==='Off-Guard'),mult>=1);
}

// Low-rank direct-save breadth. Exercise actual resource debit, initial
// effects, critical success and heightening, not merely catalog presence.
// Source review records explicitly retain all unbound secondary clauses.
for(const [name,rank,tradition,focus,cost,dice,die] of [
 ['Frog Tongue',2,'primal',false,2,2,8],
 ['Frog Tongue',3,'primal',false,2,4,8],
 ['Draw Ire',1,'occult',false,2,1,10],
 ['Draw Ire',3,'occult',false,2,3,10],
 ['Frozen Lungs',2,'arcane',false,2,2,8],
 ['Frozen Lungs',4,'arcane',false,2,4,8],
 ['All-Encompassing Hunger',1,'focus',true,1,1,6],
 ['All-Encompassing Hunger',3,'focus',true,1,3,6],
 ["Heart's Desire",3,'focus',true,2,0,0],
 ['Coral Scourge',3,'primal',false,2,0,0],
 ['Blistering Invective',2,'occult',false,2,0,0],
] as const){
 const spell=resolvePrimitiveSpell(name,rank,tradition,rank*2-1,focus);
 const caster={...spellHero,x:0,y:0,zFt:0,level:rank*2-1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:tradition==='focus'?'occult' as const:tradition,spellDC:15,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,zFt:0,level:1,traits:['humanoid'],currentHp:100,maxHp:100,tempHp:0,conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);assert.ok(primitiveSpellRow(option.spell,caster,cost),name);
 for(const natural of [.01,.99]){
  const request=compiledEffectSpellRequest('direct-breadth:'+name+':'+rank+':'+natural,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??rank,actionCost:cost},foe.id);
  const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,name+': '+JSON.stringify(preview));
  let first=true;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{if(first){first=false;return natural;}return .01;}});
  assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
  if(result.status!=='completed')throw Error(name+' did not complete');
  const paid=result.snapshot.state[0],target=result.snapshot.state.find(c=>c.id===foe.id)!;
  assert.equal(paid.actionsRemaining,3-cost,name);
  if(focus)assert.equal(paid.focusPointsCurrent,0,name);else assert.equal(paid.spellcasters?.[0].slotsUsed[rank],1,name);
  assert.equal(target.currentHp,100-(natural===.01?2*dice:0),name+' d'+die);
  if(natural===.99){assert.deepEqual(target.conditions,[],name);continue;}
  if(name==="Heart's Desire")assert.equal(target.conditions.find(c=>c.name==='Stupefied')?.value,2);
  if(name==='Coral Scourge')assert.equal(target.conditions.find(c=>c.name==='Clumsy')?.value,2);
  if(name==='Blistering Invective'){
   assert.equal(target.conditions.find(c=>c.name==='Frightened')?.value,2);
   assert.equal(target.conditions.find(c=>c.name==='Persistent Damage'&&c.damageType==='fire')?.damageFormula,'4d6');
  }
 }
}

// Low-rank focus condition grant; sustain renewal remains an explicit blocker.
for(const [natural,encumbered,prone] of [[.01,true,true],[.51,true,false],[.76,true,false],[.99,false,false]] as const){
 const spell=resolvePrimitiveSpell('Unexpected Windfall',1,'focus',1,true);
 const caster={...spellHero,x:0,y:0,zFt:0,level:1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'arcane' as const,spellDC:15,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:1,y:0,zFt:0,traits:['humanoid'],saves:{fortitude:0,reflex:0,will:0},conditions:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const request=compiledEffectSpellRequest('windfall:'+natural,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??1,actionCost:2},foe.id);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>natural});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Windfall cast failed');
 const target=result.snapshot.state.find(c=>c.id===foe.id)!;
 assert.equal(target.conditions.some(c=>c.name==='Encumbered'),encumbered);assert.equal(target.conditions.some(c=>c.name==='Prone'),prone);
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);assert.equal(result.snapshot.state[0].actionsRemaining,1);
}
// A normal success becomes a failure for reviewed recipient traits; two matching traits still shift only once.
for(const [name,rank,focus,traits,dice,worse] of [['Gritty Wheeze',1,false,['water','plant'],2,true],['Gritty Wheeze',2,false,['humanoid'],4,false],['Powerful Inhalation',3,true,['air','elemental'],5,true],['Powerful Inhalation',3,true,['air','humanoid'],5,false]] as const){
 const spell=resolvePrimitiveSpell(name,rank,focus?'focus':'arcane',rank*2-1,focus);
 const caster={...spellHero,x:0,y:0,zFt:0,level:rank*2-1,heroPoints:0,traits:['humanoid'],focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:'arcane' as const,spellDC:15,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,zFt:0,traits:[...traits],saves:{fortitude:0,reflex:0,will:0},currentHp:100,maxHp:100,tempHp:0,conditions:[],immunities:[],resistances:[],weaknesses:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 const request=compiledAreaSpellRequest('trait-save:'+name+':'+traits.join('-'),{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??rank,actionCost:2},focus?undefined:{x:1,y:0},initial.state,option.spell,spellGeometry)!;
 assert.ok(request.targetIds.includes(foe.id));let rolls=0;
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>++rolls<=dice ? .01 : .76});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Trait save cast failed');
 const target=result.snapshot.state.find(c=>c.id===foe.id)!;assert.equal(target.currentHp,100-Math.floor(dice*(worse?1:.5)));
 if(!focus)assert.equal(target.conditions.some(c=>c.name==='Dazzled'),worse);
}


 // A compiled spell save must use the same elapsed clock as a compiled
 // spell attack, including when the defender is not the casting actor.
import {activateCompiledEffect as activateAreaDefense,emptyCompiledEffects as emptyAreaEffects,type CompiledEffectDefinition as AreaDefenseDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 const spell=resolvePrimitiveSpell('Breathe Fire',1,'arcane',1,false);
 const caster={...spellHero,level:1,heroPoints:0,traits:['humanoid'],currentHp:100,maxHp:100,spellcasters:[{...directCaster,spellDC:30,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,traits:['humanoid'],saves:{...saveEnemy.saves,reflex:18},currentHp:100,maxHp:100,tempHp:0,immunities:[],resistances:[],weaknesses:[]};
 const def:AreaDefenseDefinition={source:{id:'spell-effects:area-save-clock-fixture',kind:'spell',name:'Timed Reflex defense',origin:'fixture:clock'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'modifier',id:'spell-effects:area-save-clock-fixture/rule:0',selectors:['reflex'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const protectedTarget={...target,compiledEffects:activateAreaDefense(emptyAreaEffects(),def,{id:'area-save-clock-defense',originId:target.id,recipientId:target.id,clock:{kind:'elapsed',nowSeconds:100}})};
 const initial=initialCombatantSnapshot([caster,protectedTarget]);
 const option=buildCastOptions(caster).find(o=>o.spell.name==='Breathe Fire')!;
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
 for(const [nowSeconds,degree] of [[159,'success'],[160,'failure'],[undefined,'failure']] as const){
  const g={...spellGeometry,nowSeconds};
  const req=compiledAreaSpellRequest('area-save-clock',selection,{x:target.x,y:target.y},initial.state,option.spell,g)!;
  assert.ok(req?.targetIds.includes(target.id));
  const result=executeCompiledEffectSpell(initial,req,0,g,{next:()=>.51});
  assert.equal(result.status,'completed',JSON.stringify(result));
  if(result.status!=='completed')throw Error('Expected compiled area save');
  assert.equal(result.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.degree'&&e.targetIds.includes(target.id))?.data.degree,degree);
 }
}

// Independently aimed bursts use the same source-owned geometry and retain
// each group's own cover/area; overlap requires explicit authority.
import {planAtomicSaveAreaGroups} from '../src/lib/rules/integration/atomicSpellTargetPlan';
{
 const spell={...resolvePrimitiveSpell('Fireball',3,'arcane',5),areaRadiusFt:5};
 const actor={...spellHero,x:0,y:0},a={...saveEnemy,x:2,y:2},b={...saveEnemy,id:'second-burst',x:6,y:6};
 const state=[actor,a,b],groups=[{key:'first',spell},{key:'second',spell}];
 const encounter={...spellGeometry.encounter,gridWidth:10,gridHeight:10};
 const choices=[{key:'first',aim:{x:2,y:2}},{key:'second',aim:{x:6,y:6}}];
 const result=planAtomicSaveAreaGroups(state,actor.id,groups,choices,'disjoint',encounter,spellGeometry.tileMap);
 assert.ok(result.ok,JSON.stringify(result));
 assert.deepEqual(result.recipientGroups,{first:[a.id],second:[b.id]});
 assert.deepEqual(result.targetIds,[a.id,b.id]);
 const overlapping=[choices[0],{key:'second',aim:{x:2,y:2}}];
 assert.equal(planAtomicSaveAreaGroups(state,actor.id,groups,overlapping,'disjoint',encounter,spellGeometry.tileMap).ok,false);
 const allowed=planAtomicSaveAreaGroups(state,actor.id,groups,overlapping,'allow',encounter,spellGeometry.tileMap);
 assert.ok(allowed.ok);assert.deepEqual(allowed.recipientGroups,{first:[a.id],second:[a.id]});assert.deepEqual(allowed.targetIds,[a.id]);
 assert.equal(planAtomicSaveAreaGroups(state,actor.id,groups,[choices[0],{key:'second',aim:{x:99,y:99}}],'allow',encounter,spellGeometry.tileMap).ok,false);
}

// Pinned group metadata is the only way to authorize multiple independent
// areas; partial drafting uses the identical planner without issuing a cast.
import {parseReviewedMultiAreaLayout,planReviewedMultiAreaCast} from '../src/lib/rules/integration/atomicSpellTargetPlan';
{
 const layout=parseReviewedMultiAreaLayout({keys:['first','second'],overlap:'disjoint'})!;
 assert.ok(layout);
 assert.equal(parseReviewedMultiAreaLayout({keys:['first','first'],overlap:'disjoint'}),undefined);
 assert.equal(parseReviewedMultiAreaLayout({keys:['first','second'],overlap:'allow'}),undefined);
 const spell={...resolvePrimitiveSpell('Fireball',3,'arcane',5),areaRadiusFt:5};
 const actor={...spellHero,x:0,y:0},a={...saveEnemy,x:2,y:2},b={...saveEnemy,id:'other-area',x:6,y:6};
 const state=[actor,a,b],encounter={...spellGeometry.encounter,gridWidth:10,gridHeight:10};
 const one=[{x:2,y:2}],two=[...one,{x:6,y:6}];
 assert.equal(planReviewedMultiAreaCast(state,actor.id,spell,layout,one,encounter,spellGeometry.tileMap).ok,false);
 assert.equal(planReviewedMultiAreaCast(state,actor.id,spell,layout,one,encounter,spellGeometry.tileMap,true).ok,true);
 const optional=parseReviewedMultiAreaLayout({keys:['first','second'],overlap:'disjoint',minimum:1})!;
 assert.ok(optional);assert.equal(planReviewedMultiAreaCast(state,actor.id,spell,optional,one,encounter,spellGeometry.tileMap).ok,true);
 assert.equal(planReviewedMultiAreaCast(state,actor.id,spell,optional,[],encounter,spellGeometry.tileMap).ok,false);
 assert.equal(planReviewedMultiAreaCast(state,actor.id,spell,optional,[...one,...one],encounter,spellGeometry.tileMap).ok,false);
 assert.equal(parseReviewedMultiAreaLayout({keys:['first','second'],overlap:'disjoint',minimum:3}),undefined);
 const complete=planReviewedMultiAreaCast(state,actor.id,spell,layout,two,encounter,spellGeometry.tileMap);
 assert.ok(complete.ok);assert.deepEqual(complete.recipientGroups,{first:[a.id],second:[b.id]});
 assert.equal(planReviewedMultiAreaCast(state,actor.id,spell,layout,[...one,...one],encounter,spellGeometry.tileMap).ok,false);
}
// Acid Grip: basic Reflex with degree riders. A critical failure doubles the
// initial damage, adds persistent acid carrying a -10 status penalty to every
// Speed for as long as it lasts, and pushes 20 feet in the declared direction.
{
 const spell=resolvePrimitiveSpell('Acid Grip',2,'arcane',3);
 const caster={...spellHero,level:3,heroPoints:0,traits:['humanoid'],currentHp:500,maxHp:500,spellcasters:[{...directCaster,slotsMax:{2:1},spells:[spell]}]} as Combatant;
 const foe={...saveEnemy,x:3,y:3,traits:['humanoid'],currentHp:500,maxHp:500,tempHp:0,immunities:[],resistances:[],weaknesses:[],speedFt:25} as Combatant;
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name==='Acid Grip')!;
 assert.ok(option,'Acid Grip cast option');
 const base={actorId:caster.id,optionKey:option.key,rank:2,actionCost:2 as const};
 // The direction is a required cast choice; an unlowered program never binds.
 assert.equal(primitiveSpellRow(option.spell,caster,2),undefined);
 assert.ok(primitiveSpellRow(option.spell,caster,2,'push-e'));
 const request=compiledEffectSpellRequest('acid-grip',{...base,programChoice:'push-e'},foe.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const after=result.snapshot.state.find(c=>c.id===foe.id)!;
 assert.equal(after.currentHp,500-2*2,'2d8 doubled at minimum rolls');
 assert.deepEqual([after.x,after.y],[7,3],'pushed 20 feet east');
 const acid=after.conditions.find(c=>c.name==='Persistent Damage'&&c.damageType==='acid');
 assert.ok(acid,'persistent acid');assert.equal(acid.damageFormula,'1d6');assert.equal(acid.conditionSpeedPenaltyFt,-10);
 assert.equal(movementAllowanceFt(after,result.snapshot.state,'stride'),15);
 assert.equal(movementAllowanceFt({...after,conditions:after.conditions.filter(c=>c!==acid)},result.snapshot.state,'stride'),25);
 // "No push" removes the movement leaf; the damage and persistent rider remain.
 const still=executeCompiledEffectSpell(initial,compiledEffectSpellRequest('acid-grip-still',{...base,programChoice:'no-push'},foe.id),0,spellGeometry,{next:()=>.01});
 assert.equal(still.status,'completed');assert.deepEqual([still.snapshot.state[1].x,still.snapshot.state[1].y],[3,3]);
}
// "Up to": a declared cap shortens the push the save allows.
{
 const spell=resolvePrimitiveSpell('Acid Grip',2,'arcane',3);
 const caster={...spellHero,level:3,heroPoints:0,traits:['humanoid'],currentHp:500,maxHp:500,spellcasters:[{...directCaster,slotsMax:{2:1},spells:[spell]}]} as Combatant;
 const foe={...saveEnemy,x:3,y:3,traits:['humanoid'],currentHp:500,maxHp:500,tempHp:0,immunities:[],resistances:[],weaknesses:[],speedFt:25} as Combatant;
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name==='Acid Grip')!;
 const result=executeCompiledEffectSpell(initial,compiledEffectSpellRequest('acid-grip-short',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2,programChoice:'push-n-5'},foe.id),0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed');assert.deepEqual([result.snapshot.state[1].x,result.snapshot.state[1].y],[3,2]);
}
console.log('Acid Grip: native persistent acid Speed penalty and caster-chosen push direction and distance.');

// Animated Assault: the cast leaves a sustained zone. The first Sustain each
// round re-runs the basic Reflex save in the original area with one shared
// roll; an unsustained zone ends at the end of the caster's next turn.
import {sustainTerrainRequest,sustainableTerrain} from '../src/lib/rules/integration/terrainSustain';
import {executeEndTurn,endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import {resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {sharedCurrentHp} from '../src/lib/rules/integration/dyingState';
{
 const spell=resolvePrimitiveSpell('Animated Assault',2,'arcane',3);
 const caster={...spellHero,x:0,y:0,zFt:0,level:3,heroPoints:0,currentHp:500,maxHp:500,spellcasters:[{...directCaster,spellDC:30,slotsMax:{2:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:6,y:6,zFt:0,currentHp:500,maxHp:500,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const ground={encounter:geometry.encounter,tileMap:geometry.tileMap,strike:{...geometry,turnOwnerId:caster.id}};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name==='Animated Assault')!;
 const request=compiledAreaSpellRequest('assault',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2},{x:6,y:6},initial.state,option.spell,geometry)!;
 const cast=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>.01});
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 const hp=cast.snapshot.state.find(c=>c.id===foe.id)!.currentHp;assert.ok(hp<500);
 const [zone]=sustainableTerrain(cast.snapshot.state,geometry.encounter,caster.id);
 assert.deepEqual(zone.sustain,{remainingEnds:2,spent:true});assert.equal(zone.damage?.formula,'1d10');assert.equal(zone.damage?.trigger,'sustain');
 // Sustaining on the casting turn renews only; this round's repeat was the cast.
 const same=dispatchCombatAction(cast.snapshot,sustainTerrainRequest('sustain-1',caster.id,zone.id),cast.snapshot.revision,ground,{next:()=>.01});
 assert.equal(same.route.route,'resolver');assert.equal(same.route.result.status,'completed',JSON.stringify(same.route.result));
 assert.equal(same.snapshot.state.find(c=>c.id===foe.id)!.currentHp,hp);assert.equal(same.snapshot.state.find(c=>c.id===caster.id)!.actionsRemaining,0);
 validateCombatTerrainHistory(same.snapshot.state,same.snapshot.receipts,geometry.encounter);
 const turn=(snap:typeof same.snapshot,owner:string,round:number,id:string)=>{
  const out=executeEndTurn(snap,endTurnRequest(id,owner),{turnOwnerId:owner,round,encounterId:geometry.encounter.id,encounterStartSeconds:0,sizeGeometry:{encounter:geometry.encounter,tileMap:geometry.tileMap},auraGeometry:{encounter:geometry.encounter,lightSources:[],darknessZones:[]}},snap.revision,{next:()=>.5});
  assert.equal(out.status,'completed',JSON.stringify(out));return out.snapshot;
 };
 const next=turn(turn(same.snapshot,caster.id,1,'end-1'),foe.id,1,'end-2');
 assert.deepEqual(sustainableTerrain(next.state,geometry.encounter,caster.id)[0].sustain,{remainingEnds:1,spent:false});
 validateCombatTerrainHistory(next.state,next.receipts,geometry.encounter);
 // Next round: the first Sustain repeats the area damage (1d10 rolls 1; natural 1 critically fails).
 const repeat=dispatchCombatAction(next,sustainTerrainRequest('sustain-2',caster.id,zone.id),next.revision,ground,{next:()=>.01});
 assert.ok(repeat.route.route==='resolver'&&repeat.route.result.status==='completed',JSON.stringify(repeat.route));
 const events=repeat.route.route==='resolver'&&repeat.route.result.status==='completed'?repeat.snapshot.receipts.at(-1)!.events:[];
 assert.equal(events.find(e=>e.type==='check.degree')?.data.degree,'criticalFailure');
 assert.equal(repeat.snapshot.state.find(c=>c.id===foe.id)!.currentHp,hp-2);
 validateCombatTerrainHistory(repeat.snapshot.state,repeat.snapshot.receipts,geometry.encounter);
 const again=dispatchCombatAction(repeat.snapshot,sustainTerrainRequest('sustain-3',caster.id,zone.id),repeat.snapshot.revision,ground,{next:()=>.01});
 assert.equal(again.snapshot.state.find(c=>c.id===foe.id)!.currentHp,hp-2,'only the first Sustain each round repeats');
 // A creature with a save response (a Hero Point reroll) opens the ordinary
 // window on the board instead of refusing the Sustain.
 const hero={...foe,id:'assault-hero',name:'Hero',side:'pc' as const,heroPoints:1,x:6,y:5};
 const heroSnap=initialCombatantSnapshot([...next.state,hero]);
 const unauthorized=dispatchCombatAction(heroSnap,sustainTerrainRequest('sustain-h0',caster.id,zone.id),heroSnap.revision,ground,{next:()=>.01}).route;
 assert.ok(unauthorized.route==='resolver'&&unauthorized.result.status==='rejected','no window authority, no silent skip');
 const board={...ground,strike:{...ground.strike,defensiveWindows:true,outcomeWindows:true}};
 const asked=dispatchCombatAction(heroSnap,sustainTerrainRequest('sustain-h',caster.id,zone.id),heroSnap.revision,board,{next:()=>.01});
 assert.ok(asked.route.route==='resolver'&&asked.route.result.status==='pending',JSON.stringify(asked.route));
 const pending=asked.snapshot.pending!;
 assert.ok(pending.choices?.some(c=>c.reactorId===hero.id));
 // Decline the reroll (null choice); the save and shared damage then settle.
 const done=resumeCombatAction(asked.snapshot,{id:'decline-hero',transactionId:pending.request.id,windowId:pending.windowId!,choiceId:null},asked.snapshot.revision,board,{next:()=>.01});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.ok(done.snapshot.state.find(c=>c.id===hero.id)!.currentHp<hero.currentHp&&done.snapshot.state.find(c=>c.id===foe.id)!.currentHp<hp);
 assert.deepEqual(Object.keys(done.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='terrain.sustain')!.data).sort(),['decisions','grantId','tape']);
 // A summoner and eidolon in the area share Hit Points: the repeat damages the pool once.
 const summoner={...foe,id:'assault-summoner',name:'Summoner',side:'pc' as const,heroPoints:0,x:5,y:5};
 const eidolon={...summoner,id:'assault-eidolon',name:'Eidolon',companionKind:'eidolon' as const,masterCombatantId:summoner.id,x:5,y:6};
 const pairSnap=initialCombatantSnapshot([...next.state,summoner,eidolon]);
 const pair=dispatchCombatAction(pairSnap,sustainTerrainRequest('sustain-pair',caster.id,zone.id),pairSnap.revision,ground,{next:()=>.01});
 assert.ok(pair.route.route==='resolver'&&pair.route.result.status==='completed',JSON.stringify(pair.route));
 const pool=(st:readonly Combatant[])=>sharedCurrentHp(st.find(c=>c.id===summoner.id)!,st.find(c=>c.id===eidolon.id));
 assert.equal(pool(pairSnap.state)-pool(pair.snapshot.state),2,'shared pool takes the greater result once, not twice');
 // Without a Sustain this turn, the zone ends at the end of the caster's turn.
 const lapsed=turn(next,caster.id,2,'end-3');
 assert.equal(sustainableTerrain(lapsed.state,geometry.encounter,caster.id).length,0);
 validateCombatTerrainHistory(lapsed.state,lapsed.receipts,geometry.encounter);
}
console.log('Animated Assault: native Sustain repeats the area save once per round through reaction windows; unsustained zone lapses.');
{
 const spell=resolvePrimitiveSpell('Fireball',3,'arcane',5);
 const caster={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,currentHp:500,maxHp:500,spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const base={...saveEnemy,currentHp:500,maxHp:500,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,heroPoints:0};
 const summoner={...base,id:'fb-summoner',name:'Summoner',side:'pc' as const,x:5,y:5},eidolon={...summoner,id:'fb-eidolon',name:'Eidolon',companionKind:'eidolon' as const,masterCombatantId:summoner.id,x:5,y:6};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,{...base,x:6,y:6},summoner,eidolon]),option=buildCastOptions(caster).find(o=>o.spell.name==='Fireball')!;
 const request=compiledAreaSpellRequest('fb-pair',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},{x:6,y:6},initial.state,option.spell,geometry)!;
 assert.ok(request.targetIds.includes(summoner.id)&&request.targetIds.includes(eidolon.id));
 const cast=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>.01});
 assert.equal(cast.status,'completed',JSON.stringify(cast.status==='rejected'?cast.issues:cast.status));
 const pool=(st:readonly Combatant[])=>sharedCurrentHp(st.find(c=>c.id===summoner.id)!,st.find(c=>c.id===eidolon.id));
 // 6d6 all ones = 6, natural 1 critical failure doubles: 12, applied once.
 assert.equal(pool(initial.state)-pool(cast.snapshot.state),12);
 assert.equal(cast.snapshot.state.find(c=>c.id===base.id)!.currentHp,488);
}
console.log('Fireball: summoner and eidolon in the area each save; shared Hit Points take the greater result once.');
// A recipient with a save response (Hero Point reroll) opens the save window on the board.
import {resumeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
{
 const spell=resolvePrimitiveSpell('Fireball',3,'arcane',5);
 const caster={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,currentHp:500,maxHp:500,spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const hero={...saveEnemy,id:'fb-hero',name:'Hero',side:'pc' as const,x:6,y:6,currentHp:500,maxHp:500,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,heroPoints:1};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,hero]),option=buildCastOptions(caster).find(o=>o.spell.name==='Fireball')!;
 const request=compiledAreaSpellRequest('fb-hero-cast',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},{x:6,y:6},initial.state,option.spell,geometry)!;
 assert.equal(previewCompiledEffectSpell(initial,request,geometry).allowed,false,'no windows: still refused');
 const board={...geometry,outcomeWindows:true,defensiveWindows:true};
 const asked=executeCompiledEffectSpell(initial,request,0,board,{next:()=>.01});
 assert.equal(asked.status,'pending',JSON.stringify(asked.status==='rejected'?asked.issues:asked.status));
 const pending=asked.snapshot.pending!;
 const heroChoice=pending.choices.find(c=>c.reactorId===hero.id)!;assert.ok(heroChoice);
 // Spend the Hero Point: reroll (0.99 = natural 20) and keep the new result.
 const done=resumeCompiledEffectSpell(asked.snapshot,{id:'fb-hero-reroll',transactionId:pending.request.id,windowId:pending.windowId!,choiceId:heroChoice.id},asked.snapshot.revision,board,{next:()=>.99});
 assert.equal(done.status,'completed',JSON.stringify(done.status==='rejected'?done.issues:done.status));
 const after=done.snapshot.state.find(c=>c.id===hero.id)!;
 assert.equal(after.heroPoints,0);
 // Natural 20 against DC 30 with +0 totals 20 (critical failure), improved one step to failure: full, not double, damage.
 assert.equal(done.snapshot.receipts.at(-1)!.events.filter(e=>e.type==='check.degree'&&e.targetIds.includes(hero.id)).at(-1)?.data.degree,'failure');
 assert.ok(after.currentHp<500&&after.currentHp>=500-18);
}
console.log('Fireball: a Hero Point save reroll opens the ordinary save window and replays.');
// A recipient's before-damage reaction (Magic Shield block) opens the damage window on the board.
{
 const spell=resolvePrimitiveSpell('Fireball',3,'arcane',5);
 const caster={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,currentHp:500,maxHp:500,spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const ward={...saveEnemy,id:'fb-ward',name:'Warded',side:'pc' as const,x:6,y:6,currentHp:500,maxHp:500,tempHp:0,resistances:[],weaknesses:[],immunities:[],reactionAvailable:true,heroPoints:0,conditions:[{name:'Magic Shield' as const,value:5}]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,ward]),option=buildCastOptions(caster).find(o=>o.spell.name==='Fireball')!;
 const request=compiledAreaSpellRequest('fb-ward-cast',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},{x:6,y:6},initial.state,option.spell,geometry)!;
 const board={...geometry,outcomeWindows:true,defensiveWindows:true};
 const asked=executeCompiledEffectSpell(initial,request,0,board,{next:()=>.5});
 assert.equal(asked.status,'pending',JSON.stringify(asked.status==='rejected'?asked.issues:asked.status));
 const pending=asked.snapshot.pending!,block=pending.choices.find(c=>c.reactorId===ward.id)!;assert.ok(block);
 const done=resumeCompiledEffectSpell(asked.snapshot,{id:'fb-ward-block',transactionId:pending.request.id,windowId:pending.windowId!,choiceId:block.id},asked.snapshot.revision,board,{next:()=>.5});
 assert.equal(done.status,'completed',JSON.stringify(done.status==='rejected'?done.issues:done.status));
 const declined=resumeCompiledEffectSpell(asked.snapshot,{id:'fb-ward-decline',transactionId:pending.request.id,windowId:pending.windowId!,choiceId:null},asked.snapshot.revision,board,{next:()=>.5});
 assert.equal(declined.status,'completed');
 const hp=(r:typeof done)=>r.snapshot.state.find(c=>c.id===ward.id)!.currentHp;
 assert.ok(hp(done)>hp(declined),'the block prevents some damage');
 assert.equal(done.snapshot.state.find(c=>c.id===ward.id)!.reactionAvailable,false);
}
console.log('Fireball: a Magic Shield block opens the ordinary damage window and replays.');
// Regeneration: spell damage of a deactivating type suppresses it; other damage cannot kill.
{
 const spell=resolvePrimitiveSpell('Fireball',3,'arcane',5);
 const caster={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,currentHp:500,maxHp:500,spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const troll={...saveEnemy,id:'fb-regen',name:'Regenerator',x:6,y:6,currentHp:5,maxHp:60,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,id:'fb-regen-encounter',gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,troll]),option=buildCastOptions(caster).find(o=>o.spell.name==='Fireball')!;
 const request=compiledAreaSpellRequest('fb-regen-cast',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},{x:6,y:6},initial.state,option.spell,geometry)!;
 const cast=(types:string[])=>{
  const regeneration={encounterId:geometry.encounter.id,grants:[{recipientId:troll.id,sourceId:'fixture:regeneration',amount:10,deactivationTypes:types,activation:'active' as const}],recipientTurnIndices:new Map([[troll.id,0]])};
  const g={...geometry,regeneration};
  const r=executeCompiledEffectSpell(initial,request,0,g,{next:()=>.01});
  assert.equal(r.status,'completed',JSON.stringify(r.status==='rejected'?r.issues:r.status));
  return r.snapshot.state.find(c=>c.id===troll.id)!;
 };
 const acidOnly=cast(['acid']),fire=cast(['fire']);
 assert.equal(acidOnly.defeated??false,false,'active regeneration keeps it from dying');
 assert.ok(fire.defeated||fire.conditions.some(c=>c.name==='Dying'),'fire turns regeneration off for the hit');
}
console.log('Fireball: regeneration counts spell damage types for deactivation and death.');
// Mounted: a rider casts while mounted, and a rider and mount in the area each save (rider at -2 Reflex).
import {joinPair} from '../src/lib/rules/combat/mountedPair';
{
 const spell=resolvePrimitiveSpell('Fireball',3,'arcane',5);
 const base={...saveEnemy,currentHp:500,maxHp:500,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,heroPoints:0};
 const rider0={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,currentHp:500,maxHp:500,size:'Medium' as const,saves:{fortitude:10,reflex:10,will:10},spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const horse0={...base,id:'fb-horse',name:'Horse',side:'pc' as const,size:'Large' as const,x:0,y:0,zFt:0,companionKind:'animal_companion' as const,masterCombatantId:rider0.id,isMount:true};
 const mounted=joinPair([rider0,horse0],rider0,horse0);
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:14,gridHeight:14,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([...mounted,{...base,x:8,y:8}]),caster=initial.state.find(c=>c.id===rider0.id)!;
 assert.equal(caster.mountedOnId,horse0.id);
 const option=buildCastOptions(caster).find(o=>o.spell.name==='Fireball')!;
 const request=compiledAreaSpellRequest('fb-rider-cast',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},{x:8,y:8},initial.state,option.spell,geometry)!;
 const cast=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>.01});
 assert.equal(cast.status,'completed',JSON.stringify(cast.status==='rejected'?cast.issues:cast.status));
 assert.ok(cast.snapshot.state.find(c=>c.id===base.id)!.currentHp<500);
 // Another caster's Fireball on the pair: both are recipients; the rider's save carries the Mounted penalty.
 const other={...spellHero,id:'fb-other',name:'Other',x:12,y:12,zFt:0,level:5,heroPoints:0,currentHp:500,maxHp:500,spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const start=initialCombatantSnapshot([...mounted,other]),otherOption=buildCastOptions(other).find(o=>o.spell.name==='Fireball')!;
 const hit=compiledAreaSpellRequest('fb-pair-mounted',{actorId:other.id,optionKey:otherOption.key,rank:3,actionCost:2},{x:1,y:1},start.state,otherOption.spell,{...geometry,turnOwnerId:other.id})!;
 assert.ok(hit.targetIds.includes(rider0.id)&&hit.targetIds.includes(horse0.id));
 const done=executeCompiledEffectSpell(start,hit,0,{...geometry,turnOwnerId:other.id},{next:()=>.5});
 assert.equal(done.status,'completed',JSON.stringify(done.status==='rejected'?done.issues:done.status));
 for(const id of [rider0.id,horse0.id])assert.ok(done.snapshot.state.find(c=>c.id===id)!.currentHp<500);
 const saves=done.snapshot.receipts.at(-1)!.events.filter(e=>e.type==='check.degree');
 // Natural 11 + Reflex 10 - 2 Mounted (circumstance) = 19.
 assert.equal(saves.find(e=>e.targetIds.includes(rider0.id))?.data.total,19);
}
console.log('Fireball: a mounted rider casts, and a rider and mount in the area are ordinary recipients.');
// A pushed rider leaves its mount: it starts from the mount's square nearest the push and moves unmounted.
{
 const spell=resolvePrimitiveSpell('Acid Grip',2,'arcane',3);
 const caster={...spellHero,level:3,heroPoints:0,traits:['humanoid'],currentHp:500,maxHp:500,spellcasters:[{...directCaster,slotsMax:{2:1},spells:[spell]}]} as Combatant;
 const rider0={...saveEnemy,x:1,y:3,size:'Medium',traits:['humanoid'],currentHp:500,maxHp:500,tempHp:0,immunities:[],resistances:[],weaknesses:[],speedFt:25,sourceEnemyId:'rider'} as Combatant;
 const mount0={...rider0,id:'acid-mount',name:'Warhorse',size:'Large',traits:['animal'],sourceEnemyId:'horse',masterCombatantId:rider0.id,isMount:true} as Combatant;
 const pair=joinPair([caster,rider0,mount0],rider0,mount0);
 const initial=initialCombatantSnapshot(pair),option=buildCastOptions(caster).find(o=>o.spell.name==='Acid Grip')!;
 assert.equal(initial.state.find(c=>c.id===rider0.id)!.mountedOnId,mount0.id);
 const result=executeCompiledEffectSpell(initial,compiledEffectSpellRequest('acid-grip-rider',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2,programChoice:'push-e'},rider0.id),0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result.status==='rejected'?result.issues:result.status));
 const rider=result.snapshot.state.find(c=>c.id===rider0.id)!,mount=result.snapshot.state.find(c=>c.id===mount0.id)!;
 assert.equal(rider.mountedOnId,undefined);assert.equal(mount.mountedRiderId,undefined);
 assert.deepEqual([rider.x,rider.y],[6,3],'from the east edge of the Large mount, 20 feet east');
 assert.deepEqual([mount.x,mount.y],[1,3],'the mount stays');
 // Pushing the mount carries its rider.
 const carried=executeCompiledEffectSpell(initial,compiledEffectSpellRequest('acid-grip-mount',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2,programChoice:'push-e'},mount0.id),0,spellGeometry,{next:()=>.01});
 assert.equal(carried.status,'completed',JSON.stringify(carried.status==='rejected'?carried.issues:carried.status));
 const r2=carried.snapshot.state.find(c=>c.id===rider0.id)!,m2=carried.snapshot.state.find(c=>c.id===mount0.id)!;
 assert.equal(r2.mountedOnId,mount0.id);assert.deepEqual([r2.x,r2.y,m2.x],[m2.x,m2.y,5]);
}
console.log('Acid Grip: a pushed rider is moved off its mount; a pushed mount carries its rider.');
// Orc Ferocity opens its window when spell damage would knock the orc out; accepting leaves it at 1 HP.
{
 const spell=resolvePrimitiveSpell('Fireball',3,'arcane',5);
 const caster={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,currentHp:500,maxHp:500,spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const orc={...saveEnemy,id:'comb-pc-fb-orc',name:'Orc',side:'pc' as const,sourceCharacterId:'fb-orc',playerAncestry:'Orc',playerHeritage:'Hold-Scarred Orc',x:6,y:6,currentHp:5,maxHp:40,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:true,heroPoints:0,
  feats:[{id:'fb-orc-ferocity',name:'Orc Ferocity',level:1,category:'Ancestry',slot:'ancestry-1',summary:'Survive lethal damage',ruleStatus:'automated'}]} as Combatant;
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,orc]),option=buildCastOptions(caster).find(o=>o.spell.name==='Fireball')!;
 const request=compiledAreaSpellRequest('fb-orc-cast',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},{x:6,y:6},initial.state,option.spell,geometry)!;
 assert.equal(previewCompiledEffectSpell(initial,request,geometry).allowed,false,'no windows: still refused');
 const board={...geometry,outcomeWindows:true,defensiveWindows:true};
 const asked=executeCompiledEffectSpell(initial,request,0,board,{next:()=>.5});
 assert.equal(asked.status,'pending',JSON.stringify(asked.status==='rejected'?asked.issues:asked.status));
 const pending=asked.snapshot.pending!,choice=pending.choices.find(c=>c.actionId==='reaction:orc-ferocity')!;assert.ok(choice,JSON.stringify(pending.choices));
 const kept=resumeCompiledEffectSpell(asked.snapshot,{id:'fb-orc-yes',transactionId:pending.request.id,windowId:pending.windowId!,choiceId:choice.id},asked.snapshot.revision,board,{next:()=>.5});
 assert.equal(kept.status,'completed',JSON.stringify(kept.status==='rejected'?kept.issues:kept.status));
 const up=kept.snapshot.state.find(c=>c.id===orc.id)!;
 assert.equal(up.currentHp,1);assert.equal(up.reactionAvailable,false);assert.ok(up.daily?.classFeatureDailyUses?.includes('feats:PlhPpdwIV0rIAJ8K/frequency'));
 assert.ok(!up.conditions.some(c=>c.name==='Dying'||c.name==='Unconscious'));
 const down=resumeCompiledEffectSpell(asked.snapshot,{id:'fb-orc-no',transactionId:pending.request.id,windowId:pending.windowId!,choiceId:null},asked.snapshot.revision,board,{next:()=>.5});
 assert.equal(down.status,'completed');
 assert.equal(down.snapshot.state.find(c=>c.id===orc.id)!.currentHp,0);
}
console.log('Fireball: Orc Ferocity opens the ordinary damage window; accepting leaves the orc at 1 HP.');

 // Initial damage programs use the same paid native save transaction.
 // Keep manual follow-ups visible; these are not complete sustained spells.
for(const [name,rank,focus,dice,types] of [
 ['Thunderstrike',1,false,2,['electricity','sonic']],
 ['Thunderstrike',2,false,4,['electricity','sonic']],
 ['Interstellar Void',3,true,3,['cold']],
 ['Interstellar Void',4,true,4,['cold']],
 ['Lightning Lasso',3,false,2,['electricity']],
 ['Lightning Lasso',4,false,3,['electricity']]
] as const){
 const spell=resolvePrimitiveSpell(name,rank,focus?'focus':'arcane',rank*2-1,focus);
 const caster={...spellHero,x:0,y:0,zFt:0,level:rank*2-1,heroPoints:0,traits:['humanoid'],focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:focus?'divine' as const:'arcane' as const,spellDC:15,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,zFt:0,traits:['humanoid'],currentHp:100,maxHp:100,tempHp:0,conditions:[],immunities:[],resistances:[],weaknesses:[],saves:{fortitude:0,reflex:0,will:0}};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);assert.ok(primitiveSpellRow(option.spell,caster,2),name);
 assert.match(option.spell.description,/Manual adjudication:/,name);
 if(types.length>1)assert.deepEqual(option.spell.damageComponents?.map(c=>c.type),[...types],name);
 for(const [natural,multiplier] of [[.01,2],[.51,1],[.76,.5],[.99,0]] as const){
  const request=compiledEffectSpellRequest('initial-damage:'+name+':'+rank+':'+natural,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??rank,actionCost:2},foe.id);
  assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed,name);
  let rolls=0;
  const cast=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>++rolls===1?natural:.01});
  assert.equal(cast.status,'completed',name+': '+JSON.stringify(cast.status==='rejected'?cast.issues:cast.status));
  const target=cast.snapshot.state.find(c=>c.id===foe.id)!;
  const expected=multiplier===0?0:name==='Lightning Lasso'?dice:Math.floor(dice*multiplier);
  assert.equal(target.currentHp,100-expected,name);
  assert.equal(cast.snapshot.state[0].actionsRemaining,1,name);
  if(focus)assert.equal(cast.snapshot.state[0].focusPointsCurrent,0);
  else assert.equal(cast.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
 }
}

// Whirling Flames uses the same disjoint-area transaction at every heightening.
// One or several bursts are legal; a single focus point and two actions pay for all.
for(const [rank,maxBursts,dice] of [[3,2,5],[5,3,8],[7,4,11],[9,5,14]] as const){
 const spell=resolvePrimitiveSpell('Whirling Flames',rank,'focus',2*rank-1,true);
 const caster={...spellHero,x:0,y:0,level:2*rank-1,heroPoints:0,currentHp:500,maxHp:500,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:30,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:2,y:0,currentHp:500,maxHp:500,tempHp:0,immunities:[],resistances:[],weaknesses:[],conditions:[]};
 const second={...foe,id:'whirling-second',x:0,y:4};
 const initial=initialCombatantSnapshot([caster,foe,second]),option=buildCastOptions(caster).find(o=>o.spell.name==='Whirling Flames')!;
 assert.ok(option);
 const profile=primitiveSpellRow(option.spell,caster,2);
 assert.equal(profile?.multiArea?.keys.length,maxBursts);
 assert.equal(profile?.multiArea?.minimum,1);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:10,gridHeight:10}};
 const one=[{x:foe.x,y:foe.y}],two=[...one,{x:second.x,y:second.y}];
 assert.equal(compiledMultiAreaSpellRequest('whirling:overlap',selection,[...one,...one],initial.state,option.spell,geometry),undefined);
 for(const aims of [one,two]){
  const req=compiledMultiAreaSpellRequest('whirling:'+rank+':'+aims.length,selection,aims,initial.state,option.spell,geometry);
  assert.ok(req, 'Whirling Flames request');
  assert.ok(req.targetIds.includes(foe.id));
  assert.equal(req.targetIds.includes(second.id),aims.length===2);
  assert.ok(previewCompiledEffectSpell(initial,req,geometry).allowed);
  let rolls=0;const result=executeCompiledEffectSpell(initial,req,0,geometry,{next:()=>{rolls++;return .01;}});
  assert.equal(result.status,'completed',JSON.stringify(result));
  assert.equal(rolls,dice+req.targetIds.length);
  assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
  assert.equal(result.snapshot.state[0].actionsRemaining,1);
  assert.equal(result.snapshot.state[1].currentHp,500-2*dice);
  assert.equal(result.snapshot.state[2].currentHp,500-(aims.length===2?2*dice:0));
 }
}

// The compiled area spell's registered geometry, not the target count,
// activates the existing Guardian's circumstance contribution.
{
 const spell=resolvePrimitiveSpell('Fireball',3,'arcane',5);
 const caster={...spellHero,x:0,y:0,zFt:0,level:5,heroPoints:0,currentHp:500,maxHp:500,spellcasters:[{...directCaster,spellDC:30,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const ally:Combatant={...saveEnemy,id:'fb-area-ally',name:'Ally',side:'pc',x:5,y:5,currentHp:500,maxHp:500,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,heroPoints:0,saves:{fortitude:0,reflex:18,will:0}};
 const guard:Combatant={...ally,id:'fb-area-guardian',x:5,y:6,className:'Guardian',level:4,wornArmorCategory:'medium',feats:[{id:'feats:hzJl9iJzKvPcvZcI',publishedFeatSourceId:'feats:hzJl9iJzKvPcvZcI',name:'Area Armor',category:'Class',level:4,summary:'',ruleStatus:'automated'}]};
 const g={...spellGeometry,encounter:{...spellGeometry.encounter,gridWidth:12,gridHeight:12,ambientLight:'bright' as const},tileMap:new Map()};
 const option=buildCastOptions(caster).find(o=>o.spell.name==='Fireball')!;
 const run=(owner:Combatant,reflex:number)=>{
   const initial=initialCombatantSnapshot([caster,{...ally,saves:{...ally.saves!,reflex}},owner]);
   const request=compiledAreaSpellRequest('fb-area-armor',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},{x:6,y:6},initial.state,option.spell,g)!;
   const cast=executeCompiledEffectSpell(initial,request,0,g,{next:()=>.51});
   assert.equal(cast.status,'completed',JSON.stringify(cast.status==='rejected'?cast.issues:cast.status));
   return cast.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.degree'&&e.targetIds.includes(ally.id))?.data.degree;
 };
 assert.equal(run(guard,18),'success');
 assert.equal(run({...guard,feats:[]},18),'failure');
 assert.equal(run({...guard,x:7},18),'failure');
 const master:Combatant={...guard,level:15,armorClassBasis:{ownerId:guard.id,level:15,rank:6,dexterity:1,armorSource:'armor:fixture',armorItemBonus:4,potency:0,dexterityCap:1}};
 assert.equal(run(guard,17),'failure');
 assert.equal(run(master,17),'success');
 console.log('Area Armor applies to compiled Fireball including master armor proficiency');
}
