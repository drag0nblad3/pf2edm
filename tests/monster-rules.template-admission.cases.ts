import assert from 'node:assert/strict';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import {bindPublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';

import {instantiateCreature} from '../src/lib/bestiary';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {exactPublishedRangedPlacement} from '../src/lib/rules/integration/strikeTraitAdmission';
import {PUBLISHED_MONSTER_SAVE_PREFIX} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {rollFormula} from '../src/lib/pf2eRules';

const templateFixture=(root:string,template:'none'|'elite'|'weak',selected=false)=>{
 const placed=instantiateCreature({compendiumId:root,id:'template-owner',spawnX:1,spawnY:2,template:selected?'none':template});
 const enc={...defenseEncounter('Guard'),gridWidth:16,gridHeight:16,enemies:[placed],...(selected?{creatureTemplates:{[placed.id]:template}}:{})};
 const actor=initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!;
 const g={encounter:enc,tileMap:buildTileMap([]),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true};
 return {enc,actor,g};
};
{
 const elite=templateFixture('pathfinder-npc-core:bMKM6SKTBN8M4I8K','elite');
 const crossbow=elite.actor.weapons.find(w=>w.name.toLowerCase()==='hand crossbow')!;
 assert.ok(crossbow);
 assert.ok(exactPublishedRangedPlacement(elite.actor,crossbow,elite.enc));
 assert.deepEqual(strikeGreenlightIssues(elite.actor,crossbow.id,elite.enc),[]);
 assert.equal(exactPublishedRangedPlacement(elite.actor,{...crossbow,attackBonus:crossbow.attackBonus+1},elite.enc),false);
 const speaker='pathfinder-monster-core:NAKHn3jzuaZTerir';
 const base=templateFixture(speaker,'none'),scaled=templateFixture(speaker,'elite');
 const cry=scaled.actor.abilities!.find(a=>a.name==='Painful Cry')!;
 assert.ok(cry);
 const id=PUBLISHED_MONSTER_SAVE_PREFIX+speaker+'/'+cry.ruleSlug;
 const old=bindPublishedMonsterSave(base.actor,id,base.g)!;
 const next=bindPublishedMonsterSave(scaled.actor,id,scaled.g)!;
 assert.ok(old&&next&&old.damage.length>1);
 assert.equal(next.dc,old.dc+2);
 assert.deepEqual(next.damage.slice(1),old.damage.slice(1));
 const total=(d:typeof old)=>d.damage.reduce((s,p)=>s+rollFormula(p.formula,sides=>Math.floor(sides/2)+1).total,0);
 assert.equal(total(next)-total(old),old.frequency==='unlimited'?2:4);
 assert.deepEqual(abilityGreenlightIssues(scaled.actor,cry,scaled.enc),[]);
}
console.log('Elite published ranged Strike and mixed-type save ability retain native execution.');

import {ignoresMonsterTerrain} from '../src/lib/rules/integration/monsterTerrain';
import {hasReviewedRuggedTravel} from '../src/lib/rules/integration/ruggedTravel';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';

for(const root of [
 'pathfinder-npc-core:XfK0MATlH2WDNhAA', // Tripkee Scout
 'pathfinder-npc-core:FYB0XBshilW7Bszx', // Tripkee Camoufleur
 'pathfinder-monster-core:aYDbWuOj66nve8r4', // Jungle Drake
 'pathfinder-npc-core:bQsdRYWGcUvXdp5G', // Tripkee Fiend-Keeper
 'pathfinder-monster-core:wdHIc6Tg1OBMGaK5',
 'pathfinder-monster-core:5lbXQ6MSn4AndglU',
 'pathfinder-monster-core:7jwIapHl80UbnIWr',
 'pathfinder-monster-core:ioi5L2CAM6q9aWKJ',
 'pathfinder-monster-core:6uiRT0sNk6TMQ309',
 'pathfinder-monster-core:DZoKH4IXR4zeNxoa',
]){
 const {actor}=templateFixture(root,'none');
 assert.ok(actor.monsterSaveRoot,root);
 const foliage={x:2,y:2,terrain:'difficult' as const,ancestryTerrainCause:'foliage' as const};
 assert.equal(ignoresMonsterTerrain(actor,foliage),true,root);
 assert.equal(ignoresMonsterTerrain(actor,{...foliage,ancestryTerrainCause:undefined}),false);
 assert.equal(ignoresMonsterTerrain(actor,{...foliage,terrain:'greater_difficult'}),false);
 assert.equal(ignoresMonsterTerrain({...actor,monsterSaveRoot:undefined},foliage),false);
 assert.equal(ignoresMonsterTerrain({...actor,abilities:actor.abilities?.filter(a=>a.name!=='Forest Passage')},foliage),false);
}
for(const root of [
 'pathfinder-npc-core:AhyWwDKH1gIVSfys',
 'pathfinder-monster-core:qOAuCiPgsjpjDgA1',
 'pathfinder-monster-core:yogotW0edcHEPeuR',
 'pathfinder-monster-core:SipdgBCL7XuuEjn6',
 'pathfinder-npc-core:w7mf2yC3rE3CjGD5',
]){
 const {actor,enc}=templateFixture(root,'none');
 const a={...actor,x:0,y:0,zFt:0,actionsRemaining:3};
 const fight={...enc,gridWidth:6,gridHeight:1};
 const tiles=buildTileMap([{x:1,y:0,terrain:'difficult'},{x:2,y:0,terrain:'difficult'}]);
 assert.ok(hasReviewedRuggedTravel(a),root);
 assert.equal(hasReviewedRuggedTravel({...a,monsterSaveRoot:undefined}),false);
 const cells=computeReachableCells(a,fight,tiles,[a],'stride');
 assert.equal(cells.get('1,0')?.cost,5,root);
 assert.equal(cells.get('2,0')?.cost,15,root);
 const step=planGroundMovement([a],a.id,'step',1,0,{encounter:fight,tileMap:tiles});
 assert.equal(step.route,'resolver',root);
 if(step.route==='resolver')assert.equal(step.cost,5);
}
{
 const {actor,enc}=templateFixture('pathfinder-npc-core:XfK0MATlH2WDNhAA','none');
 const a={...actor,x:0,y:0,zFt:0,actionsRemaining:3};
 const fight={...enc,gridWidth:6,gridHeight:1};
 const tiles=buildTileMap([{x:1,y:0,terrain:'difficult',ancestryTerrainCause:'foliage'},{x:2,y:0,terrain:'difficult'}]);
 const cells=computeReachableCells(a,fight,tiles,[a],'stride');
 assert.equal(cells.get('1,0')?.cost,5);
 assert.equal(cells.get('2,0')?.cost,15);
}
console.log('Published Forest Passage and Rugged Travel cohorts: source ownership, ordinary foliage and native per-action terrain costs.');

import {publishedTerrainAdvantageOffGuard} from '../src/lib/rules/integration/publishedTerrainAdvantage';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';

for(const root of [
 'pathfinder-monster-core:V8w4iOwUMPqYnqVE',
 'pathfinder-monster-core:WZRHV2WU0SkpbtJI',
 'pathfinder-npc-core:3Hv0EXBkCOcSOTfp',
]){
 const {actor}=templateFixture(root,'none');
 const a={...actor,x:1,y:1,zFt:0,conditions:[]};
 const target={...templateFixture('pathfinder-npc-core:bMKM6SKTBN8M4I8K','none').actor,
  id:'terrain-target',side:'pc' as const,traits:['humanoid','human'],x:2,y:1,zFt:0,conditions:[],monsterSaveRoot:undefined};
 const difficult=buildTileMap([{x:2,y:1,terrain:'difficult'}]);
 const plain=buildTileMap([]);
 const shallow=buildTileMap([{x:2,y:1,terrain:'water',shallowWater:true}]);
 assert.ok(a.monsterSaveRoot,root);
 assert.equal(publishedTerrainAdvantageOffGuard(a,target,difficult),true,root);
 assert.equal(publishedTerrainAdvantageOffGuard(a,target,plain),false,root);
 assert.equal(publishedTerrainAdvantageOffGuard(a,target,shallow),true,root);
 assert.equal(publishedTerrainAdvantageOffGuard(a,{...target,alternateSpeeds:{swim:15}},shallow),false);
 assert.equal(publishedTerrainAdvantageOffGuard(a,{...target,traits:['humanoid','lizardfolk']},difficult),false);
 assert.equal(publishedTerrainAdvantageOffGuard(a,{...target,playerAncestry:'Lizardfolk'},difficult),false);
 const control={...a,abilities:a.abilities?.filter(v=>v.name!=='Terrain Advantage')};
 assert.equal(publishedTerrainAdvantageOffGuard(control,target,difficult),false);
 assert.equal(publishedTerrainAdvantageOffGuard({...a,monsterSaveRoot:undefined},target,difficult),false);
 const ac=(attacker:typeof a,recipient:import('../src/types/pf2e').Combatant)=>getEffectiveAC(recipient,attacker,[attacker,recipient],difficult,{ranged:false});
 assert.equal(ac(a,target).isOffGuard,true);
 assert.equal(ac(control,target).isOffGuard,false);
 assert.equal(ac(a,target).ac,ac(control,target).ac-2);
 const already={...target,conditions:[{name:'Off-Guard' as const}]};
 assert.equal(ac(a,already).ac,ac(a,target).ac);
}
console.log('Published Terrain Advantage: source ownership, attacker-local AC, terrain, water, Swim Speed and ancestry exclusion.');

import {bindStrikeSave,STRIKE_SAVE_PREFIX} from '../src/lib/rules/integration/strikeSaveActivity';
import {FILTH_WAVE_ACTION,bindPublishedPenaltySave} from '../src/lib/rules/integration/publishedPenaltySave';
{
 const root='pathfinder-npc-core:liMzj39g48s8ZtIf';
 const id=STRIKE_SAVE_PREFIX+JSON.stringify([root,'concussive-shot']);
 for(const template of ['none','weak','elite'] as const)for(const selected of [false,true]){
  const {actor,g}=templateFixture(root,template,selected);
  const bound=bindStrikeSave(actor,id,g);
  assert.ok(bound,template+' '+selected+' sniper');
  const delta=template==='elite'?2:template==='weak'?-2:0;
  assert.equal(bound.dc,21+delta);
  assert.equal(bound.weapon.attackBonus,templateFixture(root,'none').actor.weapons.find(w=>w.id===bound.weapon.id)!.attackBonus+delta);
  assert.equal(bindStrikeSave({...actor,level:actor.level+1},id,g),undefined);
  assert.equal(bindStrikeSave({...actor,abilities:actor.abilities?.filter(v=>v.name!=='Concussive Shot')},id,g),undefined);
 }
 for(const template of ['none','weak','elite'] as const)for(const selected of [false,true]){
  const {actor,g}=templateFixture('pathfinder-monster-core:9InGpxq5xbbHaL9f',template,selected);
  const bound=bindPublishedPenaltySave(actor,FILTH_WAVE_ACTION,g);
  assert.ok(bound,template+' '+selected+' ooze');
  const delta=template==='elite'?2:template==='weak'?-2:0;
  assert.equal(bound.dc,17+delta);
  assert.equal(bound.damage[0].formula,delta>0?'1d4+4':delta<0?'1d4-4':'1d4');
  assert.deepEqual(bound.timedPenalty,bindPublishedPenaltySave(templateFixture('pathfinder-monster-core:9InGpxq5xbbHaL9f','none').actor,FILTH_WAVE_ACTION,templateFixture('pathfinder-monster-core:9InGpxq5xbbHaL9f','none').g)?.timedPenalty);
  assert.equal(bindPublishedPenaltySave({...actor,level:actor.level+1},FILTH_WAVE_ACTION,g),undefined);
  assert.equal(bindPublishedPenaltySave({...actor,abilities:[]},FILTH_WAVE_ACTION,g),undefined);
 }
}
console.log('Campaign ooze and sniper: baked and selected template admission and exact source rejection.');

import {creatureTemplateAdjustment,templateSaveProfile,templateStrike} from '../src/lib/rules/core/creatureTemplate';
import {applySubtierTemplate,projectEnemyTemplate} from '../src/lib/pf2eRules';
import {bindPublishedStrikeSeries} from '../src/lib/rules/integration/publishedStrikeSeries';
{
 const base=[{formula:'2d6+1',type:'fire'},{formula:'1d4',type:'sonic'}];
 assert.deepEqual(templateSaveProfile('elite',17,base,{kind:'recharge'}),{dc:19,damage:[{formula:'2d6+1+4',type:'fire'},base[1]]});
 assert.deepEqual(templateSaveProfile('weak',17,base),{dc:15,damage:[{formula:'2d6+1-2',type:'fire'},base[1]]});
 assert.deepEqual(base,[{formula:'2d6+1',type:'fire'},{formula:'1d4',type:'sonic'}]);
 assert.deepEqual(creatureTemplateAdjustment('weak',1),{template:'weak',level:-1,delta:-2,hpDelta:-10});
 assert.deepEqual(creatureTemplateAdjustment('elite',0),{template:'elite',level:2,delta:2,hpDelta:10});
 assert.deepEqual(templateStrike({attackBonus:7,damageBonus:3},'elite'),{attackBonus:9,damageBonus:5});
 const ooze=templateFixture('pathfinder-monster-core:9InGpxq5xbbHaL9f','none');
 for(const template of ['weak','elite'] as const){
  const actor=initializeCombatants([],ooze.enc,[],template).find(c=>c.side==='enemy')!;
  const g={...ooze.g,turnOwnerId:actor.id};
  assert.equal(actor.effectiveCreatureTemplate,template);
  assert.equal(projectEnemyTemplate(actor,ooze.enc,ooze.actor.level)?.template,template);
  assert.equal(bindPublishedPenaltySave(actor,FILTH_WAVE_ACTION,g)?.dc,template==='elite'?19:15);
  const baked=applySubtierTemplate(ooze.enc.enemies[0],template);
  assert.equal(applySubtierTemplate(baked,template),baked,'Never apply an already baked template twice');
  assert.equal(projectEnemyTemplate({...actor,effectiveCreatureTemplate:template==='elite'?'weak':'elite'},ooze.enc,ooze.actor.level),undefined);
  const sniper=templateFixture('pathfinder-npc-core:liMzj39g48s8ZtIf','none');
  const live=initializeCombatants([],sniper.enc,[],template).find(c=>c.side==='enemy')!;
  const id=STRIKE_SAVE_PREFIX+JSON.stringify(['pathfinder-npc-core:liMzj39g48s8ZtIf','concussive-shot']);
  assert.equal(bindStrikeSave(live,id,{...sniper.g,turnOwnerId:live.id})?.dc,template==='elite'?23:19);
  const drake=templateFixture('pathfinder-monster-core:nMC9d7ORMz3cdaHa','none');
  const dragon=initializeCombatants([],drake.enc,[],template).find(c=>c.side==='enemy')!;
  assert.ok(bindPublishedStrikeSeries(dragon,{...drake.g,turnOwnerId:dragon.id}),'Shared multi-Strike activity inherits template');
 }
}
console.log('Universal creature template projection: typed damage, HP/level, once-only application, session subtier and native activity binding.');

import {bindAuthoredEnemyHealing,authoredEnemyHealingId} from '../src/lib/rules/integration/authoredEnemyHealing';
import {authoredMonsterSaveId} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
{
 const original=templateFixture('pathfinder-npc-core:bMKM6SKTBN8M4I8K','none');
 const enemy={...original.enc.enemies[0],compendiumId:undefined,abilities:[
  {name:'Test healing',description:'Heals an ally',type:'heal' as const,actions:1 as const,rangeFt:30,damageFormula:'2d6',healingTarget:{kind:'other-ally' as const,magical:false}},
  {name:'Test burst',description:'A limited burst',type:'aoe' as const,actions:2 as const,rangeFt:30,areaShape:'burst' as const,areaRadiusFt:10,damageFormula:'2d6',damageType:'fire' as const,saveType:'reflex' as const,dc:18,frequency:{kind:'scope' as const,scope:'encounter' as const,limit:1}},
 ]};
 const encounter={...original.enc,enemies:[enemy]};
 for(const template of ['none','weak','elite'] as const){
  const actor=initializeCombatants([],encounter,[],template).find(c=>c.side==='enemy')!;
  const g={...original.g,encounter,turnOwnerId:actor.id};
  assert.equal(bindAuthoredEnemyHealing(actor,authoredEnemyHealingId(enemy.id,0),g)?.formula,'2d6','Healing is not damage');
  const save=bindPublishedMonsterSave(actor,authoredMonsterSaveId(enemy.id,1),g);
  const delta=template==='elite'?2:template==='weak'?-2:0;
  assert.equal(save?.dc,18+delta);
  assert.equal(save?.damage[0].formula,template==='elite'?'2d6+4':template==='weak'?'2d6-4':'2d6');
 }
}

import {bindAllyReactionStrike,ALLY_REACTION_STRIKE_PREFIX} from '../src/lib/rules/integration/allyReactionStrike';
import {scuttleChoices,scuttleChange,applyScuttleChange} from '../src/lib/rules/integration/publishedScuttle';
import {reviewedGrabWeapon} from '../src/lib/rules/integration/monsterGrab';
import {reviewedGuardCrossbow} from '../src/lib/rules/integration/guardWeapons';
import {ownedNaturalMagicStrike} from '../src/lib/rules/integration/publishedNaturalMagic';
import {reviewedSedacthyJaws} from '../src/lib/rules/integration/sedacthy';
import type {RuleEvent} from '../src/lib/rules/core/contracts';
for(const template of ['weak','elite'] as const){
 const opposite=template==='weak'?'elite':'weak';
 for(const selected of [false,true]){
  const scout=templateFixture('pathfinder-monster-core:qRUezfNovWdrZtdt',template,selected);
  const action=ALLY_REACTION_STRIKE_PREFIX+JSON.stringify(['pathfinder-monster-core:qRUezfNovWdrZtdt','shared-feast']);
  assert.ok(bindAllyReactionStrike(scout.actor,action,scout.g));
  assert.equal(bindAllyReactionStrike({...scout.actor,effectiveCreatureTemplate:opposite},action,scout.g),undefined);
  const jaw=scout.actor.weapons.find(w=>w.name==='Jaws')!;
  assert.ok(reviewedSedacthyJaws(scout.actor,jaw));
  assert.equal(reviewedSedacthyJaws({...scout.actor,effectiveCreatureTemplate:opposite},jaw),false);
  const guard=templateFixture('pathfinder-npc-core:Aktz95gNNzfAiTzk',template,selected).actor;
  assert.ok(reviewedGuardCrossbow(guard));
  assert.equal(reviewedGuardCrossbow({...guard,effectiveCreatureTemplate:opposite}),undefined);
  const eel=templateFixture('pathfinder-monster-core:WamGnH8v0QHz8NFr',template,selected).actor;
  const eelJaw=eel.weapons.find(w=>w.attackEffects?.includes('grab'))!;
  assert.ok(reviewedGrabWeapon(eel,eelJaw));
  assert.equal(reviewedGrabWeapon({...eel,effectiveCreatureTemplate:opposite},eelJaw),false);
  const draxie=templateFixture('pathfinder-monster-core:UuQHd4v6gG8ONdCt',template,selected).actor;
  const spark=draxie.weapons.find(w=>w.name==='Euphoric Spark')!;
  assert.ok(ownedNaturalMagicStrike(draxie,spark));
  assert.equal(ownedNaturalMagicStrike({...draxie,effectiveCreatureTemplate:opposite},spark),false);
 }
 // Session subtier, not a baked placement or explicit selection. A reactive
 // Step retains its fixed 5-foot distance and spends exactly one reaction.
 const goblin=templateFixture('pathfinder-monster-core:fLLKuOXwPq1Iq0U4','none');
 const ally={...goblin.enc.enemies[0],id:'scuttle-mover',spawnX:2,spawnY:2};
 const encounter={...goblin.enc,enemies:[goblin.enc.enemies[0],ally]};
 const state=initializeCombatants([],encounter,[],template);
 const reactor=state.find(a=>a.sourceEnemyId===goblin.enc.enemies[0].id)!;
 const mover=state.find(a=>a.sourceEnemyId===ally.id)!;
 const g={encounter,tileMap:buildTileMap([])};
 const instance={id:'scuttle-move',rootId:'scuttle-move',actionId:'basic:stride',actorId:mover.id,mode:'ordinary' as const};
 const event:RuleEvent={id:'scuttle-completed',type:'movement.completed',transactionId:instance.rootId,actorId:mover.id,actionId:instance.actionId,targetIds:[],instance,data:{movementCompleted:true}};
 const choices=scuttleChoices(state,event,g).filter(c=>c.reactorId===reactor.id);
 assert.ok(choices.length,template+' Scuttle');
 const after=applyScuttleChange(state,scuttleChange(state,choices[0],event,g),g).find(a=>a.id===reactor.id)!;
 assert.equal(after.reactionAvailable,false);
 assert.ok(after.x!==reactor.x||after.y!==reactor.y);
 assert.equal(scuttleChoices(state.map(a=>a.id===reactor.id?{...a,effectiveCreatureTemplate:opposite}:a),event,g).some(c=>c.reactorId===reactor.id),false);
}
console.log('Shared creature template reaction/weapon admission: Shared Feast, Scuttle, Grab, guard reload, natural magic and persistent-damage Strikes.');

import {templateDamageFormula,templateDamagePackets,templateSpellDamage,templateMaximumHp} from '../src/lib/rules/core/creatureTemplate';
{
 // Alternative representations of one damage roll, never two applications.
 const base={damageFormula:'2d6+1',damageComponents:[{formula:'1d4',type:'bleed',category:'persistent'},{formula:'2d6+1',type:'fire'},{formula:'1d4',type:'sonic'}],healFormula:'2d8',rank:2};
 const elite=templateSpellDamage(base,'elite',true);
 assert.equal(elite.damageFormula,'2d6+5');
 assert.equal(elite.damageComponents[1].formula,'2d6+1+4');
 assert.equal(elite.damageComponents[0].formula,'1d4');
 assert.equal(elite.damageComponents[2].formula,'1d4');
 assert.equal(elite.healFormula,'2d8');
 assert.equal(elite.rank,2);
 assert.equal(base.damageComponents[1].formula,'2d6+1');
 assert.equal(templateDamageFormula('weak','3',true,true),'1');
 assert.equal(templateDamageFormula('elite','2d6+1d4+1',true,true),'2d6+1d4+1+4');
 assert.equal(templateDamageFormula('elite','2d6*2'),'2d6*2');
 assert.deepEqual(templateDamagePackets('elite',[{formula:'1d4',category:'persistent'}]),[{formula:'1d4',category:'persistent'}]);
 assert.deepEqual(templateSpellDamage({damageFormula:'1d4',damageComponents:[{formula:'1d4',category:'persistent'}]},'elite'),{damageFormula:'1d4',damageComponents:[{formula:'1d4',category:'persistent'}]});
 assert.equal(templateMaximumHp('weak',0,7),4);
 const original=templateFixture('pathfinder-monster-core:9InGpxq5xbbHaL9f','none').enc.enemies[0];
 const authored={...original,abilities:[
  {name:'Mixed burst',type:'aoe' as const,actions:2 as const,description:'A damaging burst',damageFormula:'2d6+1d4+1',frequency:{kind:'scope' as const,scope:'encounter' as const,limit:1}},
  {name:'Flat burst',type:'aoe' as const,actions:1 as const,description:'A damaging burst',damageFormula:'3'},
  {name:'Heal',type:'heal' as const,actions:1 as const,description:'A healing ability',damageFormula:'3'}
 ]};
 const adjusted=applySubtierTemplate(authored,'weak');
 assert.equal(adjusted.abilities[0].damageFormula,'2d6+1d4+1-4');
 assert.equal(adjusted.abilities[1].damageFormula,'1');
 assert.equal(adjusted.abilities[2].damageFormula,'3');
 assert.equal(applySubtierTemplate(adjusted,'weak'),adjusted);
}

import {boneArmorTemplate,planBoneArmor,boneArmorPlanCurrent} from '../src/lib/rules/integration/ruggedTravel';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {guardTarget} from './monster-rules.guard-watcher-and-stalker.cases';
for(const template of ['weak','elite'] as const)for(const selected of [false,true]){
 const {actor,g}=templateFixture('pathfinder-npc-core:8IVbWVMYUhBE4Yyc',template,selected);
 const a={...actor,x:1,y:1,zFt:0,currentHp:actor.maxHp,reactionAvailable:true,conditions:[]};
 const delta=template==='elite'?2:-2,dc=16+delta;
 const t={...guardTarget,id:'template-bone-target',side:'pc' as const,x:2,y:1,zFt:0,currentHp:100,maxHp:100,tempHp:0,defeated:false,conditions:[],saves:{fortitude:0,reflex:dc-15,will:0},immunities:[],resistances:[],weaknesses:[]};
 assert.equal(boneArmorTemplate(a),delta);
 const plan=planBoneArmor(a,[a,t],g.tileMap);
 assert.ok(plan);
 const bad={...a,effectiveCreatureTemplate:template==='weak'?'elite' as const:'weak' as const};
 assert.equal(boneArmorTemplate(bad),undefined);
 assert.equal(boneArmorPlanCurrent(bad,[bad,t],plan),false);
 const result=applyCombatDamage([a,t],{targetId:a.id,rawDamage:1,damageType:'bludgeoning',extra:{attackerId:t.id,boneArmor:plan}},t.id,sides=>sides===4?4:10);
 assert.equal(result.boneArmor?.hits[0]?.degree,'failure');
 assert.equal(result.boneArmor?.hits[0]?.amount,8+delta);
 assert.equal(result.state.find(c=>c.id===a.id)?.reactionAvailable,false);
}

import {enemyUnlistedSkillBase} from '../src/lib/rules/combat/actorAttributes';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
for(const template of ['none','weak','elite'] as const)for(const selected of [false,true]){
 const {actor}=templateFixture('pathfinder-npc-core:Aktz95gNNzfAiTzk',template,selected);
 const delta=template==='elite'?2:template==='weak'?-2:0;
 assert.equal(actor.skills.acrobatics,undefined);
 assert.ok(Number.isSafeInteger(actor.enemyAttributes?.dex));
 const expected=actor.enemyAttributes!.dex!+delta;
 assert.equal(enemyUnlistedSkillBase(actor,'acrobatics'),expected);
 assert.equal(resolveCombatSkillCheck(actor,'acrobatics').base,expected);
 assert.equal(resolveCombatSkillCheck(actor,'athletics').base,7+delta);
 assert.equal(enemyUnlistedSkillBase(actor,'athletics'),undefined);
 assert.equal(enemyUnlistedSkillBase({...actor,skills:{...actor.skills,athletics:undefined}},'athletics'),undefined,'A missing printed skill is not an untrained skill');
 assert.equal(enemyUnlistedSkillBase({...actor,enemyAttributes:{...actor.enemyAttributes,dex:actor.enemyAttributes!.dex!+1}},'acrobatics'),undefined,'Published attribute authority');
 assert.equal(enemyUnlistedSkillBase({...actor,side:'pc'},'acrobatics'),undefined);
 const ooze=templateFixture('pathfinder-monster-core:9InGpxq5xbbHaL9f',template,selected).actor;
 assert.equal(ooze.skills.athletics,undefined);
 assert.ok(Number.isSafeInteger(ooze.enemyAttributes?.str));
 assert.equal(resolveCombatSkillCheck(ooze,'athletics').base,ooze.enemyAttributes!.str!+delta);
 assert.equal(resolveCombatSkillCheck(ooze,'stealth').base,1+delta);
}

import {reviewedScavengerDagger,reviewedOrcJavelin} from '../src/lib/rules/integration/dockhandBottle';
import {reviewedStandaloneProfile,standaloneThrownRecords} from '../src/lib/rules/integration/standaloneThrownProfiles';
import {reviewedKroothTail} from '../src/lib/rules/integration/krooth';
for(const template of ['weak','elite'] as const){
 const opposite=template==='weak'?'elite':'weak';
 for(const [root,review] of [
  ['pathfinder-npc-core:8IVbWVMYUhBE4Yyc',reviewedScavengerDagger],
  ['pathfinder-monster-core:YReM6QbqwUz3UTP7',reviewedOrcJavelin],
  [standaloneThrownRecords[0].parentId,reviewedStandaloneProfile],
 ] as const){
  const {actor}=templateFixture(root,template,true);
  assert.ok(review(actor),root+' '+template);
  assert.equal(review({...actor,effectiveCreatureTemplate:opposite}),undefined);
 }
 const {actor}=templateFixture('pathfinder-monster-core:f15mNNhOT3aq66VQ',template,true);
 const tail=actor.weapons.find(w=>w.name==='Tail')!;
 assert.ok(reviewedKroothTail(actor,tail));
 assert.equal(reviewedKroothTail({...actor,effectiveCreatureTemplate:opposite},tail),false);
}

import {ordinaryDemoralizeEligible,resolveDemoralizeCheck} from '../src/lib/rules/integration/combatDemoralize';
for(const template of ['none','weak','elite'] as const){
 const {actor,enc}=templateFixture('pathfinder-monster-core:iIJPJcDT8wlJ8z5M',template,true);
 const delta=template==='elite'?2:template==='weak'?-2:0;
 const target={...guardTarget,conditions:[],immunities:[],defeated:false};
 assert.equal(actor.skills.intimidation,undefined);
 assert.equal(enemyUnlistedSkillBase(actor,'intimidation'),actor.enemyAttributes!.cha!+delta);
 assert.ok(ordinaryDemoralizeEligible(actor,target));
 assert.equal(resolveDemoralizeCheck([actor,target],actor,target,()=>10).total,10+resolveCombatSkillCheck(actor,'intimidation',[{source:'No shared language',type:'circumstance',value:-4}],'rolled-skill').total);
 assert.equal(ordinaryDemoralizeEligible({...actor,enemyAttributes:undefined},target),false);
 const mitflit=templateFixture('pathfinder-monster-core:kkAllKGsVCZVGFpf',template,true);
 for(const name of ['Self-Loathing','Vengeful Anger']){
  const ability=mitflit.actor.abilities!.find(a=>a.name===name)!;
  assert.ok(ability);
  assert.deepEqual(abilityGreenlightIssues(mitflit.actor,ability,mitflit.enc),[name==='Self-Loathing'?'Noncombat social action settlement not verified':'Combat damage trigger verified; narrative torment trigger remains unsupported']);
 }
}

for(const template of ['none','weak','elite'] as const){
 const enc={...defenseEncounter('Guard'),gridWidth:16,gridHeight:16,enemies:[
  instantiateCreature({compendiumId:'pathfinder-npc-core:XrXTfNGxEWLE9Qqb',id:'command-bosun',spawnX:1,spawnY:1,template}),
  instantiateCreature({compendiumId:'pathfinder-npc-core:Aktz95gNNzfAiTzk',id:'command-ally',spawnX:2,spawnY:1}),
 ]};
 const actor=initializeCombatants([],enc,[]).find(c=>c.sourceEnemyId==='command-bosun')!;
 const ability=actor.abilities!.find(a=>a.name==="Bosun's Command")!;
 assert.ok(ability);
 assert.deepEqual(abilityGreenlightIssues(actor,ability,enc),['Audibility across obstruction remains unsupported']);
}

import {ownsSedacthyExploitWeakness} from '../src/lib/rules/integration/sedacthy';
for(const template of ['none','weak','elite'] as const){
 const {actor,enc}=templateFixture('pathfinder-monster-core:NAKHn3jzuaZTerir',template,true);
 const ability=actor.abilities!.find(a=>a.name==='Exploit Weakness')!;
 assert.ok(ability);
 assert.ok(ownsSedacthyExploitWeakness(actor));
 assert.equal(ownsSedacthyExploitWeakness({...actor,abilities:[...actor.abilities!,{...ability,name:'Duplicate rider',ruleSlug:'exploit-weakness'}]}),false);
 assert.equal(ownsSedacthyExploitWeakness({...actor,abilities:actor.abilities!.map(a=>a===ability?{...a,ruleSlug:'other'}:a)}),false);
 assert.deepEqual(abilityGreenlightIssues(actor,ability,enc),[]);
}
