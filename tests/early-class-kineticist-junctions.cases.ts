import {setJunctionSuppression,junctionSuppressed,kineticistJunctionResistances} from '../src/lib/rules/integration/kineticistJunctions';
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {availableBlastJunction,blastJunctionDie,settleBlastJunction,earthJunctionAC,junctionCheckpointIssue,IMPULSE_JUNCTION} from '../src/lib/rules/integration/kineticistJunctions';
import {advanceCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
import {advanceScopedEffects} from '../src/lib/rules/effects/sourceScopedEffects';
import {roundUseIssue} from '../src/lib/rules/integration/abilityResources';
import {getEffectiveAC,initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
const encounter:CombatEncounterData={id:'gate',title:'Gate',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const clock={encounterId:encounter.id,round:1};
for(const element of ['fire','earth','wood'] as const){
 const gate=element[0].toUpperCase()+element.slice(1)+' Gate';
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:gate});
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true};
 const type=element==='fire'?'fire':'bludgeoning';
 assert.equal(availableBlastJunction(actor,element,type,1,clock),undefined);
 assert.equal(availableBlastJunction({...actor,kineticAuraActive:false},element,type,2,clock),undefined);
 assert.equal(availableBlastJunction({...actor,playerSubclass:'Dual Gate (Earth, Fire)'},element,type,2,clock),undefined);
 assert.equal(availableBlastJunction({...actor,className:'Fighter'},element,type,2,clock),undefined);
 const junction=availableBlastJunction(actor,element,type,2,clock);
 assert.equal(junction,element);
 const settled=settleBlastJunction(actor,junction,clock);
 assert.ok(roundUseIssue(settled,IMPULSE_JUNCTION,clock));
 assert.equal(availableBlastJunction(settled,element,type,2,clock),undefined);
 assert.equal(availableBlastJunction(settled,element,type,2,{...clock,round:2}),element);
 assert.equal(junctionCheckpointIssue(settled),undefined);
 if(element==='fire'){
   assert.equal(blastJunctionDie(6,junction),8);
   assert.equal(blastJunctionDie(6,undefined),6);
   assert.equal(availableBlastJunction(actor,element,'cold',2,clock),undefined);
 }
 if(element==='earth'){
   assert.equal(earthJunctionAC(settled)[0]?.value,1);
   assert.equal(getEffectiveAC(settled,null,[settled],new Map()).ac,getEffectiveAC(actor,null,[actor],new Map()).ac+1);
   const expired={...settled,sourceScopedEffects:advanceScopedEffects(settled.sourceScopedEffects??[],{kind:'turn',actorId:actor.id,boundary:'start'}).active};
   assert.equal(earthJunctionAC(expired).length,0);
 }
 if(element==='wood'){
   assert.equal(settled.tempHp,actor.level);
   assert.equal(advanceCombatTemporaryHp(settled,new Set([actor.id]),'start').tempHp,0);
   const larger={...actor,tempHp:8,temporaryHpSource:'existing'};
   const kept=settleBlastJunction(larger,junction,clock);
   assert.equal(kept.tempHp,8);
   assert.equal(kept.temporaryHpSource,'existing');
 }
}

// First threshold may grant an impulse junction to a dual gate, but only
// when the actual acquired parent choice and child agree.
import {kineticistThresholdOptions,settleKineticistFork,THRESHOLD_PARENT} from '../src/lib/campaigns/kineticistThresholdAdvancement';
{
 const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Dual Gate (Earth, Fire)'});
 const staged={...before,level:5};
 const choice=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: Earth impulse — '));
 assert.ok(choice);
 const settled=settleKineticistFork(before,staged,choice)!;
 assert.ok(settled);
 const parent={...settled.children[0],id:'threshold-parent',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:choice};
 const pc={...settled.character,feats:[...settled.character.feats,parent,...settled.children]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true};
 assert.equal(availableBlastJunction(actor,'earth','bludgeoning',2,clock),'earth');
 assert.equal(availableBlastJunction(actor,'fire','fire',2,clock),undefined);
 assert.equal(availableBlastJunction({...actor,feats:actor.feats?.filter(f=>f.publishedFeatSourceId!==THRESHOLD_PARENT)},'earth','bludgeoning',2,clock),undefined);
 const active=settleBlastJunction(actor,'earth',clock);
 assert.equal(earthJunctionAC(active)[0]?.value,1);
 assert.equal(junctionCheckpointIssue(active),undefined);
}

// A creature's actual elemental trait can grant resistance to a different
// damage type. The normal IWR stack still selects the strongest resistance.
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamageMitigation';
{
 const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Dual Gate (Earth, Fire)'});
 const choice=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: Earth resistance — '));
 assert.ok(choice);
 const settled=settleKineticistFork(before,{...before,level:5},choice)!;
 assert.ok(settled);
 const parent={...settled.children[0],id:'threshold-resistance-parent',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:choice};
 const pc={...settled.character,feats:[...settled.character.feats,parent,...settled.children]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,resistances:[],weaknesses:[],immunities:[]};
 const foe={...actor,id:'earth-foe',side:'enemy' as const,traits:['earth']};
 const ordinary={...foe,traits:[]};
 const damage={targetId:actor.id,rawDamage:12,damageType:'slashing',extra:{attackerId:foe.id,strike:true}};
 assert.equal(resolveCombatDamageMitigation([actor,foe],actor,damage).total,7);
 assert.equal(resolveCombatDamageMitigation([actor,ordinary],actor,damage).total,12);
 assert.equal(resolveCombatDamageMitigation([actor,foe],{...actor,kineticAuraActive:false},damage).total,12);
 assert.equal(resolveCombatDamageMitigation([actor,foe],{...actor,resistances:[{type:'slashing',value:7}]},damage).total,5);
 assert.equal(resolveCombatDamageMitigation([actor,foe],actor,{...damage,damageType:'poison'}).total,7);
 assert.equal(resolveCombatDamageMitigation([actor,foe],actor,{...damage,extra:{falling:true,attackerId:foe.id}}).total,12);
 const effect={...damage,extra:{attackerId:ordinary.id,damageSource:{directEffectTraits:['earth']}}};
 assert.equal(resolveCombatDamageMitigation([actor,ordinary],actor,effect).total,7);
 assert.equal(resolveCombatDamageMitigation([actor,ordinary],actor,{...effect,extra:{...effect.extra,persistentOrigin:{sourceId:ordinary.id,applicationId:'direct-save'}}}).total,7);
 assert.equal(resolveCombatDamageMitigation([actor,ordinary],actor,{...effect,extra:{...effect.extra,falling:true}}).total,12);
 assert.equal(resolveCombatDamageMitigation([actor,ordinary],{...actor,kineticAuraActive:false},effect).total,12);
 assert.equal(resolveCombatDamageMitigation([actor,ordinary],actor,{...effect,extra:{attackerId:ordinary.id,damageSource:{directEffectTraits:['fire']}}}).total,12);
 assert.equal(resolveCombatDamageMitigation([actor,foe],actor,{...damage,extra:{attackerId:foe.id,persistentOrigin:{sourceId:foe.id,applicationId:'ongoing'}}}).total,12);

}

import {EXTRACT_ELEMENT,ownsExtractElement,canExtractElement,extractedElementActive,extractedImpulseDefense,extractedBlastDamageSource,reconcileExtractElement,extractElementCheckpointIssue} from '../src/lib/rules/integration/kineticistExtractElement';
import {aimAreaAbility,drawFlight,routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {resolveDamagePackets} from '../src/lib/damagePackets';
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:'Fire Gate'});
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,x:1,y:1,actionsRemaining:3,heroPoints:0};
 const foe={...actor,id:'fire-foe',side:'enemy' as const,x:3,y:1,traits:['fire'],level:3,currentHp:50,maxHp:50,heroPoints:0,conditions:[],reactionAvailable:false,saves:{fortitude:-10,reflex:0,will:0},resistances:[],weaknesses:[],immunities:['fire']};
 assert.ok(ownsExtractElement(actor));assert.ok(canExtractElement(actor,foe));
 assert.equal(canExtractElement({...actor,feats:actor.feats?.filter(f=>f.publishedFeatSourceId!==EXTRACT_ELEMENT)},foe),false);
 assert.equal(canExtractElement(actor,{...foe,traits:[]}),false);
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const result=routePlayerSaveAbility(initialCombatantSnapshot([actor,foe]),'extract-test',actor.id,{kind:'extract',targetId:foe.id},g,{next:()=>0.5});
 assert.equal(result.kind,'native');
 if(result.kind!=='native')throw Error('Extract Element unavailable');
 assert.equal(result.result.status,'completed');
 const state=result.result.snapshot.state,marked=state.find(c=>c.id===actor.id)!,victim=state.find(c=>c.id===foe.id)!;
 assert.equal(marked.actionsRemaining,2);assert.ok(victim.currentHp<50);
 assert.equal(extractElementCheckpointIssue(state,marked),undefined);
 assert.ok(extractedElementActive(marked,foe.id));assert.equal(canExtractElement(marked,victim),false);
 assert.equal(extractedImpulseDefense(marked,victim)[0]?.value,-1);
 const source=extractedBlastDamageSource(marked,victim,'fire');assert.ok(source);
 assert.equal(resolveDamagePackets(victim,[{type:'fire',amount:12}],undefined,source).total,9);
 assert.equal(resolveDamagePackets({...victim,immunities:[],resistances:[{type:'fire',value:8}]},[{type:'fire',amount:12}],undefined,source).total,12);
 assert.equal(resolveDamagePackets(victim,[{type:'fire',amount:12}]).total,0);
 assert.equal(extractedElementActive(reconcileExtractElement({...marked,kineticAuraActive:false}),foe.id),false);
 let scoped=marked.sourceScopedEffects??[];
 for(let i=0;i<50;i++)scoped=advanceScopedEffects(scoped,{kind:'turn',actorId:actor.id,boundary:'start'}).active;
 assert.equal(scoped.some(e=>e.sourceId===EXTRACT_ELEMENT),false);
}

import {fireCriticalBlastPersistent} from '../src/lib/rules/integration/kineticistJunctions';
import {routeNativeBlast} from '../src/lib/rules/integration/nativeElementalBlast';
{
 const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Fire Gate'});
 const choice=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: Fire critical — '));assert.ok(choice);
 const settled=settleKineticistFork(before,{...before,level:5},choice)!;assert.ok(settled);
 const parent={...settled.children[0],id:'threshold-fire-critical',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:choice};
 const pc={...settled.character,feats:[...settled.character.feats,parent,...settled.children]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:1,y:1};
 assert.deepEqual(fireCriticalBlastPersistent(actor,'fire','criticalSuccess'),{formula:'1d6',type:'fire'});
 assert.equal(fireCriticalBlastPersistent(actor,'fire','success'),undefined);
 assert.equal(fireCriticalBlastPersistent(actor,'earth','criticalSuccess'),undefined);
 assert.equal(fireCriticalBlastPersistent({...actor,feats:actor.feats?.filter(f=>f.publishedFeatSourceId!==THRESHOLD_PARENT)},'fire','criticalSuccess'),undefined);
 assert.equal(fireCriticalBlastPersistent({...actor,className:'Fighter'},'fire','criticalSuccess'),undefined);
 const foe={...actor,id:'fire-critical-target',side:'enemy' as const,x:2,y:1,ac:5,currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false};
 const skipped=routeNativeBlast(initialCombatantSnapshot([actor,foe]),'fire-crit-skip',actor.id,foe.id,{element:'fire',damageType:'fire',mode:'melee',cost:1,channel:false,criticalJunction:'skip'},{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id},{next:()=>0.99});
 assert.equal(skipped.kind,'native');if(skipped.kind==='native'){assert.equal(skipped.result.status,'completed');assert.ok(!skipped.result.snapshot.state.find(c=>c.id===foe.id)?.conditions.some(k=>k.name==='Persistent Damage'));}
 const result=routeNativeBlast(initialCombatantSnapshot([actor,foe]),'fire-crit-test',actor.id,foe.id,{element:'fire',damageType:'fire',mode:'melee',cost:1,channel:false},{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id},{next:()=>0.99});
 assert.equal(result.kind,'native');
 if(result.kind==='native'){
  assert.equal(result.result.status,'completed');
  const victim=result.result.snapshot.state.find(c=>c.id===foe.id)!;
  assert.ok(victim.conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='fire'&&k.damageFormula==='1d6'&&k.sourceId===actor.id));
  assert.equal(result.result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
 }
}

import {metalJunctionDamage,metalJunctionTypes,METAL_JUNCTION} from '../src/lib/rules/integration/kineticistJunctions';
import {metalContactPlan} from '../src/lib/rules/integration/metalJunctionContact';
import {strikeRequest,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:'Metal Gate'});
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,x:1,y:1,actionsRemaining:3,heroPoints:0,ac:10,currentHp:50,maxHp:50};
 for(const type of metalJunctionTypes){
  assert.equal(availableBlastJunction(actor,'metal','piercing',1,clock,type),undefined);
  assert.equal(availableBlastJunction(actor,'metal','piercing',2,clock,type),'metal');
  const active=settleBlastJunction(actor,'metal',clock,type);
  assert.deepEqual(metalJunctionDamage(active),{type,amount:1});
  assert.deepEqual(metalJunctionDamage({...active,level:8}),{type,amount:4});
  assert.equal(junctionCheckpointIssue(active),undefined);
  assert.equal(availableBlastJunction(active,'metal','piercing',2,clock,type),undefined);
  const expired={...active,sourceScopedEffects:advanceScopedEffects(active.sourceScopedEffects??[],{kind:'turn',actorId:active.id,boundary:'start'}).active};
  assert.equal(metalJunctionDamage(expired),undefined);
  assert.equal(metalJunctionDamage({...active,className:'Fighter'}),undefined);
  assert.ok(junctionCheckpointIssue({...active,sourceScopedEffects:active.sourceScopedEffects?.map(e=>e.sourceId===METAL_JUNCTION?{...e,option:'fire'}:e)}));
 }
 assert.equal(availableBlastJunction(actor,'metal','piercing',2,clock),undefined);
 assert.equal(availableBlastJunction({...actor,playerSubclass:'Dual Gate (Metal, Fire)'},'metal','piercing',2,clock,'acid'),undefined);
 const w={...actor.weapons[0],id:'contact',name:'Claw',attackBonus:30,damageDice:1,damageDie:4,damageBonus:0,damageType:'slashing',traits:['Unarmed'],isRanged:false,reachFt:5,reload:0,loaded:true,propertyRunes:[]};
 const foe={...actor,id:'metal-foe',side:'enemy' as const,x:2,y:1,actionsRemaining:3,conditions:[],weapons:[w],currentHp:50,maxHp:50,reactionAvailable:false,immunities:[],weaknesses:[],resistances:[]};
 const tileMap=new Map(),blastG={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const blast=routeNativeBlast(initialCombatantSnapshot([actor,foe]),'metal-blast',actor.id,foe.id,{element:'metal',damageType:'piercing',mode:'melee',cost:2,channel:false,metalType:'acid'},blastG,{next:()=>0.5});
 assert.equal(blast.kind,'native');
 if(blast.kind==='native'){
  assert.equal(blast.result.status,'completed');
  assert.deepEqual(metalJunctionDamage(blast.result.snapshot.state.find(c=>c.id===actor.id)!),{type:'acid',amount:1});
 }
 const active=settleBlastJunction(actor,'metal',clock,'acid');
 const g={encounter,tileMap,strike:{...blastG,turnOwnerId:foe.id}};
 const h={...foe,weaponAttemptsThisTurn:[{id:'contact-test:strike.attempt',turnId:JSON.stringify([1,foe.id]),weaponId:w.id,targetId:actor.id,outcome:'success' as const}]};
 assert.deepEqual(metalContactPlan([active,h],'contact-test',h.id,active.id,w.id,0,g.strike),{type:'acid',amount:1});
 const reach={...h,weapons:[{...w,traits:['Reach'],reachFt:10}]};
 assert.equal(metalContactPlan([active,reach],'contact-test',h.id,active.id,w.id,5,g.strike),undefined);
 const ordinary={...h,weapons:[{...w,traits:[],group:'sword' as const}]};
 assert.equal(metalContactPlan([active,ordinary],'contact-test',h.id,active.id,w.id,0,g.strike),undefined);
 assert.deepEqual(metalContactPlan([active,ordinary],'contact-test',h.id,active.id,w.id,3,g.strike),{type:'acid',amount:1});
 const attack=dispatchCombatAction(initialCombatantSnapshot([active,foe]),strikeRequest('metal-retaliation',foe.id,active.id,w.id),0,g,new SeededRandom(42));
 assert.ok(attack.route.route==='resolver'&&attack.route.result.status==='completed',JSON.stringify(attack.route));
 assert.equal(attack.snapshot.state.find(c=>c.id===foe.id)?.currentHp,49);
}

import {airJunctionPlan,waterJunctionPaths} from '../src/lib/rules/integration/kineticistMovementJunctions';
import {blastElements} from '../src/lib/playerRules';
import type {GridTile} from '../src/types/pf2e';
for(const element of ['air','water'] as const){
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:element==='air'?'Air Gate':'Water Gate'});
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,x:1,y:1,zFt:0,actionsRemaining:3,heroPoints:0,speedFt:25};
 const target={...actor,id:'junction-foe',side:'enemy' as const,x:3,y:1,ac:5,currentHp:100,maxHp:100,conditions:[],reactionAvailable:false,immunities:[],weaknesses:[],resistances:[]};
 const state=[actor,target],tileMap=new Map<string,GridTile>();
 const g={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const type=blastElements[element].types[0];
 assert.equal(availableBlastJunction(actor,element,type,2,clock,undefined,element),element);
 assert.equal(availableBlastJunction(actor,element,type,1,clock,undefined,element),undefined);
 assert.equal(availableBlastJunction(actor,element,type,2,clock),undefined);
 if(element==='air'){
  const before={kind:'air' as const,timing:'before' as const,mode:'step' as const,destination:{x:2,y:1}};
  const after={kind:'air' as const,timing:'after' as const,mode:'stride' as const,destination:{x:1,y:3}};
  assert.ok(airJunctionPlan(state,actor,before,g));
  assert.equal(airJunctionPlan(state,actor,{...after,destination:{x:1,y:4}},g),undefined);
  // Foes on the way answer the Stride; it goes on, and the blast with it, unless the mover goes down.
  const lurker=(id:string,x:number,y:number)=>({...target,id,x,y,name:id,reactionAvailable:true,hasReactiveStrike:true,sourceCharacterId:undefined,heldWeaponHands:undefined,attacksThisTurn:0,weapons:[{id:'claw',name:'Claw',attackBonus:10,damageDice:1,damageDie:6,damageBonus:1,damageType:'slashing',traits:[],isRanged:false,reachFt:5,reload:0,propertyRunes:[],weaponCategory:'unarmed',group:'brawling'}]}) as unknown as typeof target;
  for(const hp of [200,1])for(const timing of ['before','after'] as const){
   const passing=routeNativeBlast(initialCombatantSnapshot([{...actor,ac:12,currentHp:hp,maxHp:200},target,lurker('near',0,1),lurker('far',0,3)]),'air-past-'+timing+hp,actor.id,target.id,{element,damageType:type,mode:'ranged',cost:2,channel:false,movementJunction:{...after,timing}},g,{next:()=>.6});
   if(passing.kind!=='native')throw Error(passing.reason);
   assert.equal(passing.result.status,'completed');
   const [mover,,near,far]=passing.result.snapshot.state;
   assert.deepEqual([mover.x,mover.y,mover.currentHp<hp,near.reactionAvailable,far.reactionAvailable,mover.actionsRemaining<3],hp>1?[1,3,true,false,false,true]:[1,1,true,false,true,true],timing+hp);
   assert.ok(passing.result.snapshot.receipts[0].events.some(e=>String(e.data.detail).startsWith('near answers')));
  }
  for(const choice of [before,after]){
   const result=routeNativeBlast(initialCombatantSnapshot(state),'air-'+choice.timing,actor.id,target.id,{element,damageType:type,mode:choice.timing==='before'?'melee':'ranged',cost:2,channel:false,movementJunction:choice},g,{next:()=>0.5});
   if(result.kind!=='native')throw Error(result.reason);
   assert.equal(result.result.status,'completed');
   const moved=result.result.snapshot.state.find(x=>x.id===actor.id)!;
   assert.equal(moved.x,choice.destination.x);assert.equal(moved.y,choice.destination.y);
   assert.equal(moved.actionsRemaining,1);assert.equal(moved.attacksThisTurn,1);
   assert.ok(roundUseIssue(moved,IMPULSE_JUNCTION,clock));
  }
 }else{
  assert.ok(waterJunctionPaths(state,target,g).has('4,1'));
  assert.equal(waterJunctionPaths(state,target,g).has('5,1'),false);
  const wet=new Map<string,GridTile>([['3,1',{x:3,y:1,terrain:'water',elevationFt:0} as GridTile],['4,1',{x:4,y:1,terrain:'water',elevationFt:0} as GridTile],['5,1',{x:5,y:1,terrain:'water',elevationFt:0} as GridTile]]);
  assert.ok(waterJunctionPaths(state,target,{...g,tileMap:wet}).has('5,1'));
  const wall=new Map<string,GridTile>([['4,1',{x:4,y:1,terrain:'wall',elevationFt:0} as GridTile]]);
  assert.equal(waterJunctionPaths(state,target,{...g,tileMap:wall}).has('4,1'),false);
  for(const hit of [true,false]){
   const foe={...target,ac:hit?5:100};
   const result=routeNativeBlast(initialCombatantSnapshot([actor,foe]),'water-'+hit,actor.id,foe.id,{element,damageType:type,mode:'ranged',cost:2,channel:false,movementJunction:{kind:'water',destination:{x:4,y:1}}},g,{next:()=>0.5});
   if(result.kind!=='native')throw Error(result.reason);
   assert.equal(result.result.status,'completed');
   const moved=result.result.snapshot.state.find(x=>x.id===foe.id)!;
   const owner=result.result.snapshot.state.find(x=>x.id===actor.id)!;
   assert.equal(moved.x,hit?4:3);assert.equal(owner.actionsRemaining,1);
   assert.equal(!!roundUseIssue(owner,IMPULSE_JUNCTION,clock),hit);
  }
 }
}

import {criticalBlastPersistent,earthCriticalBlastCondition,ownsCriticalBlastJunction} from '../src/lib/rules/integration/kineticistJunctions';
for(const element of ['earth','metal'] as const){
 const label=element[0].toUpperCase()+element.slice(1);
 const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:label+' Gate'});
 const choice=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: '+label+' critical — '));assert.ok(choice);
 const settled=settleKineticistFork(before,{...before,level:5},choice)!;assert.ok(settled);
 const parent={...settled.children[0],id:'threshold-'+element+'-critical',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:choice};
 const pc={...settled.character,feats:[...settled.character.feats,parent,...settled.children]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:1,y:1,zFt:0};
 assert.equal(ownsCriticalBlastJunction(actor,element),true);
 assert.equal(ownsCriticalBlastJunction({...actor,feats:[]},element),false);
 const foe={...actor,id:element+'-critical-target',side:'enemy' as const,x:2,y:1,ac:5,currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,traits:[]};
 const tileMap=new Map();
 if(element==='earth'){
  assert.deepEqual(earthCriticalBlastCondition(actor,element,'criticalSuccess',foe,tileMap),{name:'Prone'});
  assert.equal(earthCriticalBlastCondition(actor,element,'success',foe,tileMap),undefined);
  assert.equal(earthCriticalBlastCondition(actor,element,'criticalSuccess',{...foe,zFt:5},tileMap),undefined);
  const airborne={...foe,zFt:15,conditions:[{name:'Flying' as const}]};
  const geo={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
  for(const [criticalJunction,expected] of [['skip',15],['descend-5',10],['descend-10',5],['descend-20',0]] as const){
   const result=routeNativeBlast(initialCombatantSnapshot([actor,airborne]),'earth-descent-'+criticalJunction,actor.id,airborne.id,{element:'earth',damageType:'piercing',mode:'ranged',cost:1,channel:false,criticalJunction},geo,{next:()=>0.99});
   assert.equal(result.kind,'native');if(result.kind!=='native')throw Error('Earth descent unavailable');
   assert.equal(result.result.status,'completed');
   const victim=result.result.snapshot.state.find(c=>c.id===airborne.id)!;
   assert.equal(victim.zFt,expected);
   assert.equal(victim.x,airborne.x);assert.equal(victim.y,airborne.y);
   assert.ok(!victim.conditions.some(k=>k.name==='Prone'));
   assert.equal(result.result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
  }
  const blocked={...airborne,conditions:[{name:'Immobilized' as const}]};
  assert.equal(routeNativeBlast(initialCombatantSnapshot([actor,blocked]),'earth-descent-blocked',actor.id,blocked.id,{element:'earth',damageType:'piercing',mode:'ranged',cost:1,channel:false,criticalJunction:'descend-10'},geo,{next:()=>0.99}).kind,'unsupported');
 }else{
  assert.deepEqual(criticalBlastPersistent(actor,element,'criticalSuccess',foe),{formula:'1d6',type:'bleed'});
  assert.deepEqual(criticalBlastPersistent(actor,element,'criticalSuccess',{traits:['metal']}),{formula:'1d6',type:'untyped'});
  assert.equal(criticalBlastPersistent(actor,element,'success',foe),undefined);
 }
 for(const target of element==='earth'?[foe]:[foe,{...foe,traits:['metal']}]){
  const skipped=routeNativeBlast(initialCombatantSnapshot([actor,target]),'critical-skip-'+element,actor.id,target.id,{element,damageType:'piercing',mode:'melee',cost:1,channel:false,criticalJunction:'skip'},{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id},{next:()=>0.99});
  assert.equal(skipped.kind,'native');if(skipped.kind==='native'){assert.equal(skipped.result.status,'completed');assert.ok(!skipped.result.snapshot.state.find(c=>c.id===target.id)?.conditions.some(k=>k.name==='Prone'||k.name==='Persistent Damage'));}
  const result=routeNativeBlast(initialCombatantSnapshot([actor,target]),'critical-'+element,actor.id,target.id,{element,damageType:'piercing',mode:'melee',cost:1,channel:false},{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id},{next:()=>0.99});
  assert.equal(result.kind,'native');
  if(result.kind==='native'){
   assert.equal(result.result.status,'completed');
   const victim=result.result.snapshot.state.find(c=>c.id===target.id)!;
   assert.ok(victim.conditions.some(k=>element==='earth'?k.name==='Prone':k.name==='Persistent Damage'&&k.damageType===(target.traits.includes('metal')?'untyped':'bleed')));
   assert.equal(result.result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
  }
 }
}

import {woodCriticalBlastCondition,waterCriticalBlastSplash} from '../src/lib/rules/integration/kineticistJunctions';
import {conditionInteractChoices,conditionInteractRequest} from '../src/lib/rules/integration/conditionInteractRecovery';
for(const element of ['air','water','wood'] as const){
 const label=element[0].toUpperCase()+element.slice(1);
 const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:label+' Gate'});
 const choice=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: '+label+' critical — '));assert.ok(choice);
 const settled=settleKineticistFork(before,{...before,level:5},choice)!;assert.ok(settled);
 const parent={...settled.children[0],id:'threshold-'+element+'-critical',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:choice};
 const pc={...settled.character,feats:[...settled.character.feats,parent,...settled.children]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:1,y:1,zFt:0};
 assert.equal(ownsCriticalBlastJunction(actor,element),true);
 const target={...actor,id:element+'-crit-target',side:'enemy' as const,x:3,y:1,ac:5,currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,traits:[]};
 const neighbor={...target,id:element+'-splash-neighbor',x:3,y:2};
 const far={...target,id:element+'-far',x:7,y:6};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const type=element==='air'?'electricity':'bludgeoning';
 const requestId='critical-junction:'+element;
 const initial=initialCombatantSnapshot([actor,target,neighbor,far]);
 const result=routeNativeBlast(initial,requestId,actor.id,target.id,{element,damageType:type,mode:'ranged',cost:1,channel:false},g,{next:()=>0.99});
 assert.equal(result.kind,'native');if(result.kind!=='native')throw Error('Blast unavailable');
 assert.equal(result.result.status,'completed');
 const state=result.result.snapshot.state,victim=state.find(c=>c.id===target.id)!;
 assert.equal(state.find(c=>c.id===actor.id)?.actionsRemaining,2);
 assert.equal(state.find(c=>c.id===far.id)?.currentHp,100);
 const skipped=routeNativeBlast(initial,requestId+':skip',actor.id,target.id,{element,damageType:type,mode:'ranged',cost:1,channel:false,criticalJunction:'skip'},g,{next:()=>0.99});
 assert.equal(skipped.kind,'native');if(skipped.kind!=='native')throw Error('Suppressed Blast unavailable');
 assert.equal(skipped.result.status,'completed');
 const skippedTarget=skipped.result.snapshot.state.find(c=>c.id===target.id)!;
 assert.equal(skippedTarget.x,target.x);
 assert.ok(!skippedTarget.conditions.some(k=>k.name==='Immobilized'));
 assert.equal(skipped.result.snapshot.state.find(c=>c.id===neighbor.id)?.currentHp,100);
 assert.equal(skipped.result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
 if(element==='air'){
  const short=routeNativeBlast(initial,requestId+':short',actor.id,target.id,{element,damageType:type,mode:'ranged',cost:1,channel:false,criticalJunction:'push-5'},g,{next:()=>0.99});
  assert.equal(short.kind,'native');if(short.kind==='native')assert.equal(short.result.snapshot.state.find(c=>c.id===target.id)?.x,4);
 }else{
  const forged=routeNativeBlast(initial,requestId+':forged',actor.id,target.id,{element,damageType:type,mode:'ranged',cost:1,channel:false,criticalJunction:'push-5'},g,{next:()=>0.99});assert.equal(forged.kind,'unsupported');
 }
 if(element==='air'){
  assert.equal(victim.x,5);assert.equal(victim.y,1);
 }else if(element==='water'){
  assert.equal(waterCriticalBlastSplash(actor,element,'criticalSuccess',2),4);
  assert.equal(waterCriticalBlastSplash(actor,element,'success',2),0);
  assert.equal(victim.currentHp,64); // 2d8 max, doubled, plus 4 splash
  assert.equal(state.find(c=>c.id===neighbor.id)?.currentHp,96);
 }else{
  assert.equal(woodCriticalBlastCondition(actor,element,'criticalSuccess',{...target,traits:['incorporeal']},g.tileMap,requestId),undefined);
  assert.equal(woodCriticalBlastCondition(actor,element,'success',target,g.tileMap,requestId),undefined);
  const root=conditionInteractChoices(victim).find(k=>k.name==='Immobilized');assert.ok(root);
  assert.equal(root.spellDC,10);
  const ready=initialCombatantSnapshot(state.map(c=>c.id===victim.id?{...c,actionsRemaining:3,skills:{...c.skills,athletics:0}}:c));
  const recovery=conditionInteractRequest('root-removal',victim.id,root.applicationId!);
  const recoveryGeometry={encounter,tileMap:g.tileMap,strike:{...g,turnOwnerId:victim.id}};
  const failed=dispatchCombatAction(ready,recovery,0,recoveryGeometry,{next:()=>0.01});
  assert.equal(failed.snapshot.state.find(c=>c.id===victim.id)?.actionsRemaining,2);
  assert.ok(conditionInteractChoices(failed.snapshot.state.find(c=>c.id===victim.id)!).some(k=>k.applicationId===root.applicationId));
  const success=dispatchCombatAction(ready,recovery,0,recoveryGeometry,{next:()=>0.99});
  assert.equal(success.snapshot.state.find(c=>c.id===victim.id)?.actionsRemaining,2);
  assert.ok(!success.snapshot.state.find(c=>c.id===victim.id)?.conditions.some(k=>k.applicationId===root.applicationId));
 }
}

import {grantKineticAuraTurnStart,kineticAirAuraSpeedModifiers} from '../src/lib/rules/integration/kineticistAuraJunctions';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
for(const element of ['air','wood'] as const){
 const label=element[0].toUpperCase()+element.slice(1);
 const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:label+' Gate'});
 const choice=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: '+label+' aura — '));assert.ok(choice);
 const settled=settleKineticistFork(before,{...before,level:5},choice)!;assert.ok(settled);
 const parent={...settled.children[0],id:'threshold-'+element+'-aura',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:choice};
 const actor={...initializeCombatants([{...settled.character,feats:[...settled.character.feats,parent,...settled.children]}],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,x:1,y:1,zFt:0,tempHp:0};
 const ally={...actor,id:'aura-ally-'+element,feats:[],className:'Fighter',kineticAuraActive:false,x:3,y:1};
 const far={...ally,id:'aura-far-'+element,x:6,y:1};
 const enemy={...ally,id:'aura-enemy-'+element,side:'enemy' as const,x:2,y:2};
 const state=[actor,ally,far,enemy];
 const tileMap=new Map();
 const granted=grantKineticAuraTurnStart(state,[ally.id,far.id,enemy.id,actor.id],tileMap);
 const recipient=granted.find(c=>c.id===ally.id)!;
 const self=granted.find(c=>c.id===actor.id)!;
 if(element==='air'){
  assert.equal(kineticAirAuraSpeedModifiers(recipient)[0]?.value,10);
  assert.equal(kineticAirAuraSpeedModifiers(self)[0]?.value,10);
  assert.equal(movementAllowanceFt(recipient,granted,'stride'),movementAllowanceFt(ally,state,'stride')+10);
  const outside={...recipient,x:7,y:7};
  assert.equal(kineticAirAuraSpeedModifiers(outside)[0]?.value,10);
  assert.equal(kineticAirAuraSpeedModifiers({...recipient,sourceScopedEffects:advanceScopedEffects(recipient.sourceScopedEffects??[],{kind:'turn',actorId:ally.id,boundary:'end'}).active}).length,0);
 }else{
  assert.equal(recipient.tempHp,1);assert.equal(self.tempHp,0);
  assert.equal(advanceCombatTemporaryHp(recipient,new Set([ally.id]),'start').tempHp,0);
  const high=grantKineticAuraTurnStart([{...actor,level:15},ally],[ally.id],tileMap).find(c=>c.id===ally.id)!;
  assert.equal(high.tempHp,3);
  const stronger=grantKineticAuraTurnStart([actor,{...ally,tempHp:5,temporaryHpSource:'other'}],[ally.id],tileMap).find(c=>c.id===ally.id)!;
  assert.equal(stronger.tempHp,5);assert.equal(stronger.temporaryHpSource,'other');
 }
 for(const id of [far.id,enemy.id]){
  const other=granted.find(c=>c.id===id)!;assert.equal(other.tempHp,0);assert.equal(kineticAirAuraSpeedModifiers(other).length,0);
 }
 const inactive=grantKineticAuraTurnStart([{...actor,kineticAuraActive:false},ally],[ally.id],tileMap)[1];
 assert.equal(inactive.tempHp,0);assert.equal(kineticAirAuraSpeedModifiers(inactive).length,0);
 const declined=setJunctionSuppression(actor,element,'aura',true);
 assert.equal(declined.kineticAuraActive,true);
 assert.equal(junctionSuppressed(declined,element,'aura'),true);
 assert.equal(junctionCheckpointIssue(declined),undefined);
 const noGrant=grantKineticAuraTurnStart([declined,ally],[ally.id],tileMap)[1];
 assert.equal(noGrant.tempHp,0);assert.equal(kineticAirAuraSpeedModifiers(noGrant).length,0);
 if(element==='air'){
  assert.equal(kineticAirAuraSpeedModifiers(actor)[0]?.value,10);
  assert.equal(kineticAirAuraSpeedModifiers(declined).length,0);
  assert.equal(kineticAirAuraSpeedModifiers(recipient)[0]?.value,10);
 }
 const enabled=setJunctionSuppression(declined,element,'aura',false);
 assert.equal(junctionSuppressed(enabled,element,'aura'),false);
 const boundary=settleTurnBoundary(state,actor.id,1,new Set([actor.id]),{sizeGeometry:{encounter,tileMap}});
 const live=boundary.state.find(c=>c.id===ally.id)!;
 if(element==='air')assert.equal(kineticAirAuraSpeedModifiers(live)[0]?.value,10);
 else assert.equal(live.tempHp,1);
}


import {blastDamageTypes} from '../src/lib/playerRules';
import {classifyImportedFeat as versatileFeatRecord} from '../src/lib/pf2eCompendium';
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',1),subclassName:'Fire Gate'});
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:1,y:1};
 const base={...actor,feats:actor.feats?.filter(f=>f.name!=='Versatile Blasts')};
 const feat=versatileFeatRecord('Versatile Blasts','Class',1);
 const owned={...base,feats:[...(base.feats??[]),feat]};
 assert.equal(feat.publishedFeatSourceId,'feats:DSN8HoWGaf42eyxY');
 assert.deepEqual(blastDamageTypes(base,'fire'),['fire']);
 for(const [element,type] of [['air','cold'],['earth','poison'],['fire','cold'],['metal','electricity'],['water','acid'],['wood','poison']] as const)
  assert.ok(blastDamageTypes(owned,element).includes(type));
 assert.deepEqual(blastDamageTypes({...owned,className:'Fighter'},'fire'),['fire']);
 const foe={...base,id:'versatile-target',side:'enemy' as const,x:2,y:1,ac:5,currentHp:100,maxHp:100,tempHp:0,conditions:[],resistances:[],weaknesses:[],immunities:['fire'],reactionAvailable:false};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const cast=(a:typeof base,element:'fire'|'earth',damageType:string)=>routeNativeBlast(initialCombatantSnapshot([a,foe]),'versatile-test',a.id,foe.id,{element,damageType,mode:'melee',cost:1,channel:false},g,{next:()=>0.99});
 const result=cast(owned,'fire','cold');
 assert.equal(result.kind,'native');
 if(result.kind==='native'){
  assert.equal(result.result.status,'completed');
  assert.ok(result.result.snapshot.state.find(c=>c.id===foe.id)!.currentHp<100);
  assert.equal(result.result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
 }
 for(const rejected of [cast(base,'fire','cold'),cast(owned,'earth','poison')])
  assert.ok(rejected.kind!=='native'||rejected.result.status!=='completed');
}

import {earthAuraDifficultStep,kineticAuraDamageDefenses} from '../src/lib/rules/integration/kineticistAuraJunctions';
import {movementTraversalProfile,movementTraversalStep} from '../src/lib/rules/combat/movementTraversal';
for(const element of ['earth','fire','water'] as const){
 const label=element[0].toUpperCase()+element.slice(1);
 const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:label+' Gate'});
 const choice=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: '+label+' aura — '));assert.ok(choice);
 const settled=settleKineticistFork(before,{...before,level:5},choice)!;assert.ok(settled);
 const parent={...settled.children[0],id:'threshold-'+element+'-aura',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:choice};
 const actor={...initializeCombatants([{...settled.character,feats:[...settled.character.feats,parent,...settled.children]}],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:2,y:2,zFt:0,tempHp:0};
 const foe={...actor,id:'aura-foe-'+element,side:'enemy' as const,className:'Fighter',feats:[],kineticAuraActive:false,x:3,y:2,ac:5,currentHp:100,maxHp:100,conditions:[],traits:[],resistances:[],weaknesses:[],immunities:[],reactionAvailable:false};
 const far={...foe,id:'aura-far-'+element,x:6,y:2};
 const tiles=new Map<string,GridTile>();
 const state=[actor,foe,far];
 if(element==='earth'){
  const from={x:3,y:2},away={x:4,y:2},toward={x:2,y:2};
  assert.equal(earthAuraDifficultStep(foe,from,away,state,tiles),true);
  assert.equal(earthAuraDifficultStep(foe,from,toward,state,tiles),false);
  assert.equal(earthAuraDifficultStep(foe,away,{x:5,y:2},state,tiles),false);
  assert.equal(earthAuraDifficultStep(foe,from,away,[{...actor,kineticAuraActive:false},foe],tiles),false);
  assert.equal(earthAuraDifficultStep({...foe,side:'pc'},from,away,state,tiles),false);
  const profile=movementTraversalProfile(foe,'stride',state,encounter,tiles);
  assert.equal(movementTraversalStep(foe,from,away,tiles,profile,0,false)?.cost,10);
  assert.equal(movementTraversalStep(foe,away,from,tiles,profile,0,false)?.cost,5);
  assert.equal(movementTraversalStep(foe,from,away,tiles,movementTraversalProfile(foe,'step',state,encounter,tiles),0,false),undefined);
 }else{
  const source={magical:true,ghostTouch:false,directEffectTraits:['fire','impulse']};
  const input={targetId:foe.id,rawDamage:10,damageType:'fire',extra:{auraTileMap:tiles,attackerId:actor.id,damageSource:source}};
  const expected=element==='fire'?12:8;
  assert.equal(resolveCombatDamageMitigation(state,foe,input).total,expected);
  assert.equal(resolveCombatDamageMitigation([{...actor,kineticAuraActive:false},foe,far],foe,input).total,10);
  assert.equal(resolveCombatDamageMitigation(state,far,{...input,targetId:far.id}).total,10);
  if(element==='fire'){
   assert.equal(resolveCombatDamageMitigation(state,foe,{...input,extra:{...input.extra,damageSource:{...source,directEffectTraits:['fire','spell']}}}).total,10);
   assert.equal(resolveCombatDamageMitigation(state,foe,{...input,extra:{...input.extra,attackerId:far.id}}).total,10);
   const stronger={...foe,weaknesses:[{type:'fire',value:5}]};
   assert.equal(resolveCombatDamageMitigation([actor,stronger,far],stronger,input).total,15);
   const g={encounter,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
   const result=routeNativeBlast(initialCombatantSnapshot(state),'fire-aura-blast',actor.id,foe.id,{element:'fire',damageType:'fire',mode:'ranged',cost:1,channel:false},g,{next:()=>0.99});
   assert.equal(result.kind,'native');if(result.kind==='native'){assert.equal(result.result.status,'completed');assert.equal(result.result.snapshot.state.find(c=>c.id===foe.id)?.currentHp,74);}
  }else{
   const stronger={...foe,resistances:[{type:'fire',value:5}]};
   assert.equal(resolveCombatDamageMitigation([actor,stronger,far],stronger,input).total,5);
   assert.equal(kineticAuraDamageDefenses(state,actor,undefined,undefined,tiles,false).resistances[0]?.value,2);
   assert.equal(kineticAuraDamageDefenses(state,{...foe,side:'pc'},undefined,undefined,tiles,false).resistances[0]?.value,2);
  }
 }
}

import {metalAuraACModifiers,metalAuraAttackModifiers,metalAuraWeapon} from '../src/lib/rules/integration/kineticistAuraJunctions';
import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
{
 const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Metal Gate'});
 const choice=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: Metal aura — '));assert.ok(choice);
 const settled=settleKineticistFork(before,{...before,level:5},choice)!;assert.ok(settled);
 const parent={...settled.children[0],id:'threshold-metal-aura',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:choice};
 const actor={...initializeCombatants([{...settled.character,feats:[...settled.character.feats,parent,...settled.children]}],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,x:2,y:2,zFt:0,conditions:[]};
 const foe={...actor,id:'metal-foe',side:'enemy' as const,className:'Fighter',feats:[],kineticAuraActive:false,x:3,y:2,traits:['metal'],conditions:[]};
 const tiles=new Map<string,GridTile>(),state=[actor,foe];
 const weapon={...actor.weapons[0],id:'metal-test',name:'Metal weapon',weaponCategory:undefined,traits:['metal'],damageSourceInventory:undefined,equipmentSourceId:undefined,isRanged:false};
 const wooden={...weapon,traits:[]};
 assert.equal(metalAuraWeapon(weapon),true);
 assert.equal(metalAuraWeapon(wooden),false);
 assert.equal(metalAuraWeapon({...weapon,traits:['metal','unarmed']}),false);
 assert.equal(metalAuraACModifiers(foe,state,tiles)[0]?.value,-1);
 assert.equal(metalAuraAttackModifiers(foe,weapon,state,tiles)[0]?.value,-1);
 assert.equal(metalAuraAttackModifiers(foe,wooden,state,tiles).length,0);
 assert.equal(metalAuraACModifiers({...foe,traits:[],armorCheck:undefined},state,tiles).length,0);
 assert.equal(metalAuraACModifiers({...foe,x:7},state,tiles).length,0);
 assert.equal(metalAuraACModifiers({...foe,side:'pc'},state,tiles).length,0);
 assert.equal(metalAuraACModifiers(foe,[{...actor,kineticAuraActive:false},foe],tiles).length,0);
 const inactive=[{...actor,kineticAuraActive:false},foe];
 assert.equal(getEffectiveAC(foe,actor,state,tiles).ac,getEffectiveAC(foe,actor,inactive,tiles).ac-1);
 assert.equal(getEffectiveAttackBonus(foe,weapon,actor,0,{tileMap:tiles,combatants:state}).bonus,getEffectiveAttackBonus(foe,weapon,actor,0,{tileMap:tiles,combatants:inactive}).bonus-1);
 const frightened={...foe,conditions:[{name:'Frightened' as const,value:2}]};
 assert.equal(getEffectiveAC(frightened,actor,[actor,frightened],tiles).ac,getEffectiveAC(frightened,actor,[...inactive.slice(0,1),frightened],tiles).ac);
}

import {skillJunctions,kineticistSkillJunctionModifiers} from '../src/lib/rules/integration/kineticistSkillJunctions';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
for(const element of ['air','earth','fire','metal','water','wood'] as const){
 const label=element[0].toUpperCase()+element.slice(1),row=skillJunctions[element];
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:label+' Gate'});
 const before={...base,feats:base.feats.filter(f=>f.name.toLowerCase()!==row.feat.toLowerCase()),skills:{...base.skills,[row.skill]:{profRank:0 as const,modifier:0}}};
 const option=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: '+label+' skill — ')&&x.endsWith(' — train '+row.skill));assert.ok(option);
 const staged={...before,level:5};
 const result=settleKineticistFork(before,staged,option);assert.ok(result);
 assert.equal(result.character.skills[row.skill].profRank,2);
 assert.equal(result.character.skills[row.skill].modifier,7);
 assert.equal(result.children.find(c=>c.category==='Skill')?.name,row.feat);
 if(row.extra)assert.equal(result.children.find(c=>c.category==='Skill')?.extra,row.extra);
 const parent={...result.children[0],id:'threshold-'+element+'-skill',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:option};
 const actor={...initializeCombatants([{...result.character,feats:[...result.character.feats,parent,...result.children]}],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,conditions:[]};
 assert.equal(kineticistSkillJunctionModifiers(actor,row.skill)[0]?.value,1);
 assert.equal(kineticistSkillJunctionModifiers({...actor,level:10},row.skill)[0]?.value,2);
 assert.equal(kineticistSkillJunctionModifiers({...actor,level:17},row.skill)[0]?.value,3);
 assert.equal(kineticistSkillJunctionModifiers({...actor,kineticAuraActive:false},row.skill).length,0);
 const declined=setJunctionSuppression(actor,element,'skill',true);
 assert.equal(kineticistSkillJunctionModifiers(declined,row.skill).length,0);
 assert.equal(junctionCheckpointIssue(declined),undefined);
 assert.equal(declined.kineticAuraActive,true);
 assert.equal(kineticistSkillJunctionModifiers(setJunctionSuppression(declined,element,'skill',false),row.skill)[0]?.value,1);
 assert.equal(kineticistSkillJunctionModifiers({...actor,feats:actor.feats?.filter(f=>f.publishedFeatSourceId!==THRESHOLD_PARENT)},row.skill).length,0);
 assert.equal(resolveCombatSkillCheck(actor,row.skill).total,resolveCombatSkillCheck({...actor,kineticAuraActive:false},row.skill).total+1);
 const trained={...before,skills:{...before.skills,[row.skill]:{profRank:2 as const,modifier:6}}};
 const alternate=kineticistThresholdOptions(trained).find(x=>x.startsWith('Expand: '+label+' skill — '));assert.ok(alternate);
 const replacement=alternate.split(' — train ')[1] as keyof typeof trained.skills;
 assert.notEqual(replacement,row.skill);
 const replaced=settleKineticistFork(trained,{...trained,level:5},alternate);assert.ok(replaced);
 assert.equal(replaced.character.skills[replacement].profRank,2);
 assert.equal(replaced.character.skills[row.skill].profRank,2);
}

{
 const before=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Fire Gate'});
 const choice=kineticistThresholdOptions(before).find(x=>x.startsWith('Expand: Fire resistance — '));assert.ok(choice);
 const settled=settleKineticistFork(before,{...before,level:5},choice)!;assert.ok(settled);
 const parent={...settled.children[0],id:'threshold-fire-resistance',name:"Gate's Threshold",publishedFeatSourceId:THRESHOLD_PARENT,extra:choice};
 const actor={...initializeCombatants([{...settled.character,feats:[...settled.character.feats,parent,...settled.children]}],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,conditions:[]};
 assert.equal(kineticistJunctionResistances(actor).find(r=>r.type==='fire')?.value,5);
 const declined=setJunctionSuppression(actor,'fire','resistance',true);
 assert.equal(kineticistJunctionResistances(declined).length,0);
 assert.equal(junctionCheckpointIssue(declined),undefined);
 assert.equal(declined.kineticAuraActive,true);
 assert.equal(kineticistJunctionResistances(setJunctionSuppression(declined,'fire','resistance',false)).length,2);
 assert.equal(setJunctionSuppression(actor,'air','aura',true),actor);
}

for(const element of ['air','earth','fire','metal','water','wood'] as const){
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:element[0].toUpperCase()+element.slice(1)+' Gate'});
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,conditions:[]};
 const type=element==='air'?'electricity':element==='fire'?'fire':element==='metal'?'piercing':'bludgeoning';
 const metal=element==='metal'?'acid' as const:undefined;
 const movement=element==='air'||element==='water'?element:undefined;
 assert.equal(availableBlastJunction(actor,element,type,2,clock,metal,movement),element);
 const declined=setJunctionSuppression(actor,element,'impulse',true);
 assert.equal(junctionSuppressed(declined,element,'impulse'),true);
 assert.equal(declined.kineticAuraActive,true);
 assert.equal(declined.actionsRemaining,3);
 assert.equal(junctionCheckpointIssue(declined),undefined);
 assert.equal(availableBlastJunction(declined,element,type,2,clock,metal,movement),undefined);
 assert.equal(roundUseIssue(declined,IMPULSE_JUNCTION,clock),undefined);
 assert.throws(()=>settleBlastJunction(declined,element,clock,metal));
 const enabled=setJunctionSuppression(declined,element,'impulse',false);
 assert.equal(availableBlastJunction(enabled,element,type,2,clock,metal,movement),element);
 const used=settleBlastJunction(enabled,element,clock,metal);
 const after=setJunctionSuppression(used,element,'impulse',true);
 assert.equal(junctionCheckpointIssue(after),undefined);
 assert.equal(after.tempHp,used.tempHp);
 assert.deepEqual(earthJunctionAC(after),earthJunctionAC(used));
 assert.deepEqual(metalJunctionDamage(after),metalJunctionDamage(used));
 assert.ok(roundUseIssue(after,IMPULSE_JUNCTION,clock));
 assert.equal(availableBlastJunction(setJunctionSuppression(after,element,'impulse',false),element,type,2,clock,metal,movement),undefined);
}

import {blazingWaveDefinition,BLAZING_WAVE} from '../src/lib/rules/integration/kineticistSaveImpulses';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Fire Gate'});
 const feat=versatileFeatRecord('Blazing Wave','Class',4);
 assert.ok(feat.publishedFeatSourceId);
 const pc={...base,feats:[...base.feats.filter(f=>f.publishedFeatSourceId!==feat.publishedFeatSourceId),feat]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:1,y:3,zFt:0,conditions:[]};
 const foe={...actor,id:'wave-foe',side:'enemy' as const,className:'Fighter',feats:[],kineticAuraActive:false,x:3,y:3,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:0,reflex:-20,will:0},resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,traits:[]};
 const ally={...foe,id:'wave-ally',side:'pc' as const,x:4,y:3};
 const outside={...foe,id:'wave-outside',x:0,y:3};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const def=blazingWaveDefinition(actor,clock);assert.ok(def);
 assert.equal(def.damage[0].formula,'4d8');
 assert.equal(blazingWaveDefinition({...actor,level:6},clock)?.damage[0].formula,'5d8');
 assert.equal(blazingWaveDefinition({...actor,kineticAuraActive:false},clock),undefined);
 assert.equal(blazingWaveDefinition({...actor,feats:[]},clock),undefined);
 assert.equal(blazingWaveDefinition({...actor,playerSubclass:'Earth Gate',playerSpecials:[]},clock),undefined);
 for(const declined of [false,true]){
  const owner=declined?setJunctionSuppression(actor,'fire','impulse',true):actor;
  const state=[owner,foe,ally,outside];
  const result=routePlayerSaveAbility(initialCombatantSnapshot(state),'blazing-wave-'+declined,owner.id,{kind:'blazing-wave',aim:{x:3,y:3}},g,{next:()=>0});
  if(result.kind!=='native')throw Error(result.reason);assert.equal(result.kind,'native');
  assert.equal(result.result.status,'completed');
  const after=result.result.snapshot.state.find(c=>c.id===owner.id)!;
  assert.equal(after.actionsRemaining,1);
  assert.equal(after.attacksThisTurn,owner.attacksThisTurn);
  assert.equal(after.kineticAuraActive,false);
  assert.equal(!!roundUseIssue(after,IMPULSE_JUNCTION,clock),!declined);
  assert.equal(result.result.snapshot.state.find(c=>c.id===outside.id)?.currentHp,100);
  for(const id of [foe.id,ally.id]){
   const target:import('../src/types/pf2e').Combatant=result.result.snapshot.state.find(c=>c.id===id)!;
   assert.equal(target.currentHp,92);
   assert.ok(target.conditions.some(k=>k.name==='Prone'));
  }
  const request={id:'blazing-wave-replay-'+declined,actorId:owner.id,actionId:BLAZING_WAVE,targetIds:[],choices:{aimX:3,aimY:3}};
  const replay=routeNativeDamageRequest(initialCombatantSnapshot(state),request,g,{next:()=>0});
  assert.equal(replay?.route.kind,'native');
  if(replay?.route.kind==='native')assert.equal(replay.route.result.status,'completed');
 }
}

import {saveImpulseDefinition,saveImpulseActionChoice} from '../src/lib/rules/integration/kineticistSaveImpulses';
for(const element of ['wood','metal'] as const){
 const name=element==='wood'?'Hail of Splinters':'Shard Strike';
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:element[0].toUpperCase()+element.slice(1)+' Gate'});
 const feat=versatileFeatRecord(name,'Class',1);
 assert.ok(feat.publishedFeatSourceId);
 const pc={...base,feats:[...base.feats.filter(f=>f.publishedFeatSourceId!==feat.publishedFeatSourceId),feat]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:1,y:3,zFt:0,conditions:[]};
 const foe={...actor,id:'impulse-foe-'+element,side:'enemy' as const,className:'Fighter',feats:[],kineticAuraActive:false,x:3,y:3,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:0,reflex:-20,will:0},resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,traits:[]};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const kinds=element==='wood'?['hail-of-splinters'] as const:['shard-strike-shards','shard-strike-spines'] as const;
 for(const kind of kinds){
  const choice={kind,aim:{x:3,y:3},...(element==='metal'?{metalType:'acid' as const}:{})};
  const def=saveImpulseDefinition(actor,clock,choice);assert.ok(def);
  assert.equal(def.damage[0].formula,element==='wood'?'2d4':'2d6');
  assert.equal(def.target.kind,'area');
  assert.deepEqual(saveImpulseActionChoice(def.id,choice.aim),choice);
  assert.equal(saveImpulseDefinition({...actor,feats:[]},clock,choice),undefined);
  if(kind==='hail-of-splinters'){
   assert.equal(def.outcomes.success.persistent?.[0].persistentMultiplier,0.5);
   assert.equal(def.outcomes.failure.persistent?.[0].formula,'2d4');
   assert.equal(def.outcomes.criticalFailure.persistent?.[0].formula,'4d4');
  }
  const result=routePlayerSaveAbility(initialCombatantSnapshot([actor,foe]),'impulse-'+kind,actor.id,choice,g,{next:()=>0});
  if(result.kind!=='native')throw Error(result.reason);
  assert.equal(result.result.status,'completed');
  const after:import('../src/types/pf2e').Combatant=result.result.snapshot.state.find(c=>c.id===actor.id)!;
  const target:import('../src/types/pf2e').Combatant=result.result.snapshot.state.find(c=>c.id===foe.id)!;
  assert.equal(after.actionsRemaining,1);assert.equal(after.kineticAuraActive,element==='metal');
  assert.equal(after.attacksThisTurn,actor.attacksThisTurn);
  assert.ok(roundUseIssue(after,IMPULSE_JUNCTION,clock));
  assert.equal(target.currentHp,96);
  if(element==='wood')assert.equal(after.tempHp,3);
  else assert.equal(metalJunctionDamage(after)?.type,'acid');
  if(kind==='shard-strike-spines')assert.ok(target.conditions.some(k=>k.name==='Clumsy'&&k.value===1));
  else assert.ok(target.conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='bleed'));
 }
}

import {advanceCombatTerrain,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
for(const element of ['earth','water'] as const){
 const feat=versatileFeatRecord(element==='earth'?'Tremor':'Tidal Hands','Class',1);assert.ok(feat.publishedFeatSourceId);
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:element[0].toUpperCase()+element.slice(1)+' Gate'});
 const pc={...base,feats:[...base.feats.filter(f=>f.publishedFeatSourceId!==feat.publishedFeatSourceId),feat]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:element==='earth'?1:3,y:3,zFt:0,conditions:[]};
 const foe={...actor,id:'tremor-tidal-foe',side:'enemy' as const,className:'Fighter',feats:[],kineticAuraActive:false,x:5,y:3,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:-20,reflex:-20,will:0},resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,traits:[]};
 const other={...foe,id:'other-wave-target',x:1,y:3};
 const tiles=new Map<string,import('../src/types/pf2e').GridTile>();
 if(element==='earth'){tiles.set('5,4',{x:5,y:4,terrain:'open',floorMaterial:'wood'});tiles.set('4,4',{x:4,y:4,terrain:'water'});}
 const g={encounter,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const kinds=element==='earth'?['tremor'] as const:['tidal-hands','tidal-hands-split'] as const;
 for(const kind of kinds){
  const choice={kind,aim:{x:5,y:3},...(kind==='tidal-hands-split'?{aim2:{x:1,y:3}}:{})};
  const def=saveImpulseDefinition(actor,clock,choice);assert.ok(def);
  assert.equal(def.damage[0].formula,'2d8');
  assert.equal(def.save,element==='earth'?'fortitude':'reflex');
  const state=element==='water'?[actor,foe,other]:[actor,foe];
  // Aimed on the map, two cones one after the other, it is the same use.
  if(kind==='tidal-hands-split'){
   const first=aimAreaAbility(state,actor,{kind},{aim:choice.aim},g)!;
   assert.ok(first.canFixFirst&&!first.choice&&first.cells?.size);
   assert.match(aimAreaAbility(state,actor,{kind},{first:choice.aim,aim:choice.aim},g)!.issue!,/overlap/);
   assert.deepEqual(aimAreaAbility(state,actor,{kind},{first:choice.aim,aim:{x:1,y:3}},g)!.choice,choice);
  }else assert.deepEqual(aimAreaAbility(state,actor,{kind},{aim:choice.aim},g)!.choice,choice);
  const result=routePlayerSaveAbility(initialCombatantSnapshot(state),'area-'+kind,actor.id,choice,g,{next:()=>0});
  if(result.kind!=='native')throw Error(result.reason);
  assert.equal(result.result.status,'completed');
  const after:import('../src/types/pf2e').Combatant=result.result.snapshot.state.find(c=>c.id===actor.id)!;
  const target:import('../src/types/pf2e').Combatant=result.result.snapshot.state.find(c=>c.id===foe.id)!;
  assert.equal(after.actionsRemaining,1);assert.equal(after.kineticAuraActive,false);
  assert.equal(target.currentHp,96);
  if(element==='earth'){
   assert.equal(earthJunctionAC(after)[0]?.value,1);
   assert.ok(target.conditions.some(k=>k.name==='Prone'));
   const grant=after.temporaryTerrain?.[0];assert.ok(grant);
   assert.ok(grant.cells.some(c=>c.x===5&&c.y===3));
   assert.ok(!grant.cells.some(c=>c.x===5&&c.y===4||c.x===4&&c.y===4));
   assert.equal(grant.duration.remaining,1);assert.equal(grant.duration.actorId,actor.id);
   const expired=advanceCombatTerrain(result.result.snapshot.state,encounter,[{kind:'turn',actorId:actor.id,boundary:'start'}]);
   assert.equal(expired.find(c=>c.id===actor.id)?.temporaryTerrain,undefined);
   validateCombatTerrainHistory(result.result.snapshot.state,result.result.snapshot.receipts,encounter);
  }else{
   assert.equal(target.x,6);
   const second=result.result.snapshot.state.find(c=>c.id===other.id)!;
   assert.equal(second.currentHp,kind==='tidal-hands-split'?96:100);
   assert.equal(second.x,kind==='tidal-hands-split'?0:1);
   if(kind==='tidal-hands-split')assert.equal(routePlayerSaveAbility(initialCombatantSnapshot(state),'overlapping-wave',actor.id,{...choice,aim2:choice.aim},g,{next:()=>0}).kind,'unsupported');
  }
 }
}

import {OVERFLOW_USE} from '../src/lib/rules/integration/kineticistJunctions';
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Fire Gate'});
 const feats=['Flying Flame','Blazing Wave'].map((name,i)=>versatileFeatRecord(name,'Class',i===0?1:4));
 const pc={...base,feats:[...base.feats.filter(f=>!feats.some(n=>n.publishedFeatSourceId===f.publishedFeatSourceId)),...feats]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:1,y:1,zFt:0,conditions:[]};
 const foe={...actor,id:'flame-foe',side:'enemy' as const,className:'Fighter',feats:[],kineticAuraActive:false,x:2,y:1,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:0,reflex:-20,will:0},resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,traits:[]};
 const second={...foe,id:'flame-second',x:3,y:2};
 const outside={...foe,id:'flame-outside',x:3,y:1};
 const g={encounter,tileMap:new Map<string,import('../src/types/pf2e').GridTile>(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const choice={kind:'flying-flame' as const,aim:{x:3,y:2},path:[{x:2,y:1},{x:2,y:2},{x:2,y:1},{x:2,y:2},{x:3,y:2}]};
 const state=[actor,foe,second,outside];
 // Drawn square by square; stepping back undoes, and squares apart are ignored.
 const draw=(...to:{x:number;y:number}[])=>to.reduce((path,p)=>drawFlight(actor,path,p),[] as readonly {x:number;y:number}[]);
 assert.deepEqual(draw({x:2,y:1},{x:2,y:2},{x:5,y:5},{x:3,y:2}),[{x:2,y:1},{x:2,y:2},{x:3,y:2}]);
 assert.deepEqual(draw({x:2,y:1},{x:2,y:2},{x:2,y:1}),[{x:2,y:1}]);assert.deepEqual(draw({x:2,y:1},{x:1,y:1}),[]);
 const flown=aimAreaAbility(state,actor,{kind:'flying-flame'},{path:draw({x:2,y:1},{x:2,y:2},{x:3,y:2})},g)!;
 assert.deepEqual([flown.targetIds,flown.actions,!!flown.choice],[[foe.id,second.id],2,true]);
 assert.match(aimAreaAbility(state,actor,{kind:'flying-flame'},{},g)!.issue!,/square by square/);
 const def=saveImpulseDefinition(actor,clock,choice);assert.ok(def);
 assert.equal(def.damage[0].formula,'2d8');assert.ok(def.traits.includes('concentrate'));assert.ok(!def.traits.includes('manipulate'));
 const result=routePlayerSaveAbility(initialCombatantSnapshot(state),'flying-flame-path',actor.id,choice,g,{next:()=>0});
 if(result.kind!=='native')throw Error(result.reason);
 assert.equal(result.result.status,'completed');
 const after:import('../src/types/pf2e').Combatant=result.result.snapshot.state.find(c=>c.id===actor.id)!;
 assert.equal(after.kineticAuraActive,true);assert.equal(after.actionsRemaining,1);
 assert.ok(roundUseIssue(after,IMPULSE_JUNCTION,clock));
 assert.equal(roundUseIssue(after,OVERFLOW_USE,clock),undefined);
 for(const id of [foe.id,second.id])assert.equal(result.result.snapshot.state.find(c=>c.id===id)?.currentHp,96);
 assert.equal(result.result.snapshot.state.find(c=>c.id===outside.id)?.currentHp,100);
 assert.equal(routePlayerSaveAbility(initialCombatantSnapshot(state),'invalid-flame-jump',actor.id,{...choice,path:[{x:3,y:2}]},g,{next:()=>0}).kind,'unsupported');
 const wall=new Map(g.tileMap);wall.set('2,2',{x:2,y:2,terrain:'wall'});
 assert.equal(routePlayerSaveAbility(initialCombatantSnapshot(state),'blocked-flame',actor.id,choice,{...g,tileMap:wall},{next:()=>0}).kind,'unsupported');
 const replay=routeNativeDamageRequest(initialCombatantSnapshot(state),{id:'flame-replay',actorId:actor.id,actionId:def.id,targetIds:[],choices:{aimX:3,aimY:2,path:choice.path}},g,{next:()=>0});
 assert.equal(replay?.route.kind,'native');
 if(replay?.route.kind==='native')assert.equal(replay.route.result.status,'completed');
 const wave=routePlayerSaveAbility(initialCombatantSnapshot(state),'overflow-once',actor.id,{kind:'blazing-wave',aim:{x:2,y:1}},g,{next:()=>0});
 if(wave.kind!=='native')throw Error(wave.reason);
 assert.equal(wave.result.status,'completed');
 const spent:import('../src/types/pf2e').Combatant=wave.result.snapshot.state.find(c=>c.id===actor.id)!;
 assert.ok(roundUseIssue(spent,OVERFLOW_USE,clock));
 const reactivated={...spent,kineticAuraActive:true,actionsRemaining:3};
 assert.equal(blazingWaveDefinition(reactivated,clock),undefined);
 assert.ok(blazingWaveDefinition(reactivated,{...clock,round:2}));
 assert.ok(saveImpulseDefinition(reactivated,clock,choice));
}

import {planTemporaryTerrainDamage,renewTerrainSustain,advanceTemporaryTerrain,temporaryDifficultTerrainCells} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
for(const kind of ['winters-clutch','scorching-column'] as const){
 const column=kind==='scorching-column',element=column?'Fire':'Water';
 const feat=versatileFeatRecord(column?'Scorching Column':"Winter's Clutch",'Class',1);assert.ok(feat.publishedFeatSourceId);
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:element+' Gate'});
 const pc={...base,feats:[...base.feats.filter(f=>f.publishedFeatSourceId!==feat.publishedFeatSourceId),feat]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:1,y:3,zFt:0,conditions:[]};
 const foe={...actor,id:'weather-foe-'+kind,side:'enemy' as const,className:'Fighter',feats:[],kineticAuraActive:false,x:5,y:3,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:0,reflex:-20,will:0},resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,traits:[]};
 const tiles=new Map<string,import('../src/types/pf2e').GridTile>();
 const g={encounter,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const choice={kind,aim:{x:5,y:3}};
 const def=saveImpulseDefinition(actor,clock,choice);assert.ok(def);
 assert.equal(def.damage[0].formula,column?'2d8':'3d4');
 assert.equal(def.actions,column?3:2);
 const result=routePlayerSaveAbility(initialCombatantSnapshot([actor,foe]),'terrain-'+kind,actor.id,choice,g,{next:()=>0});
 if(result.kind!=='native')throw Error(result.reason);
 assert.equal(result.result.status,'completed');
 const after:import('../src/types/pf2e').Combatant=result.result.snapshot.state.find(c=>c.id===actor.id)!;
 assert.equal(after.actionsRemaining,column?0:1);assert.equal(after.kineticAuraActive,!column);
 assert.equal(result.result.snapshot.state.find(c=>c.id===foe.id)?.currentHp,column?96:94);
 const grant=after.temporaryTerrain?.[0];assert.ok(grant);
 validateCombatTerrainHistory(result.result.snapshot.state,result.result.snapshot.receipts,encounter);
 if(column){
  assert.equal(grant.damage?.formula,'3');assert.equal(grant.heightFt,30);
  const before={...foe,x:3,y:3};
  for(const zFt of [0,15,30]){
   const contacts=planTemporaryTerrainDamage([grant],encounter,tiles,{kind:'movement-entry',actor:{...foe,zFt},previous:{...before,zFt}});
   assert.equal(contacts.length,zFt===30?0:1);
  }
  const end={kind:'turn' as const,actorId:actor.id,boundary:'end' as const};
  const once=advanceTemporaryTerrain([grant],encounter,end).active;
  assert.equal(once[0].sustain?.remainingEnds,1);
  assert.equal(advanceTemporaryTerrain(once,encounter,end).active.length,0);
  assert.equal(advanceTemporaryTerrain([renewTerrainSustain(once[0])],encounter,end).active.length,1);
  assert.equal(planTemporaryTerrainDamage([grant],encounter,tiles,{kind:'sustain',actor:foe}).length,0);
 }else{
  assert.equal(grant.snow,true);
  assert.ok(temporaryDifficultTerrainCells([grant],encounter,tiles).some(c=>c.x===5&&c.y===3));
  assert.equal(advanceTemporaryTerrain([grant],encounter,{kind:'turn',actorId:actor.id,boundary:'start'}).active.length,1);
 }
}

import {OCEANS_BALM,oceansBalmHealingImmune,oceansBalmResistances} from '../src/lib/rules/integration/kineticistHealingEffects';
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:'Water Gate'});
 const feat=versatileFeatRecord("Ocean's Balm",'Class',1);assert.ok(feat.publishedFeatSourceId);
 const pc={...base,feats:[...base.feats.filter(f=>f.publishedFeatSourceId!==feat.publishedFeatSourceId),feat]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,freeHands:1,x:1,y:1,zFt:0,conditions:[]};
 const target:import('../src/types/pf2e').Combatant={...actor,id:'balm-ally',className:'Fighter',feats:[],kineticAuraActive:false,x:2,y:1,maxHp:100,currentHp:30,tempHp:0,traits:[],conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'1d6'},{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d4'}],resistances:[],immunities:[]};
 const g={encounter,tileMap:new Map<string,import('../src/types/pf2e').GridTile>(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:120};
 const choice={kind:'oceans-balm' as const,targetId:target.id};
 const result=routePlayerSaveAbility(initialCombatantSnapshot([actor,target]),'balm-first',actor.id,choice,g,{next:()=>0.99});
 if(result.kind!=='native')throw Error(result.reason);
 assert.equal(result.result.status,'completed');
 const state=result.result.snapshot.state,after:import('../src/types/pf2e').Combatant=state.find(c=>c.id===target.id)!;
 assert.equal(after.currentHp,46);assert.ok(!after.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='fire'));
 assert.ok(after.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='bleed'));
 assert.ok(oceansBalmHealingImmune(after,120));assert.ok(!oceansBalmHealingImmune(after,720));
 assert.deepEqual(oceansBalmResistances(after,120),[{type:'fire',value:3}]);
 assert.equal(oceansBalmResistances(after,180).length,0);
 const caster=state.find(c=>c.id===actor.id)!;
 assert.equal(caster.actionsRemaining,2);assert.equal(caster.kineticAuraActive,true);
 const burning={...after,conditions:[...after.conditions,{name:'Persistent Damage' as const,damageType:'fire',damageFormula:'1d6'}]};
 const second=routePlayerSaveAbility(initialCombatantSnapshot([caster,burning]),'balm-second',actor.id,choice,{...g,nowSeconds:126},{next:()=>0.99});
 if(second.kind!=='native')throw Error(second.reason);
 assert.equal(second.result.status,'completed');
 const repeated:import('../src/types/pf2e').Combatant=second.result.snapshot.state.find(c=>c.id===target.id)!;
 assert.equal(repeated.currentHp,46);assert.ok(!repeated.conditions.some(c=>c.damageType==='fire'));
 assert.equal(oceansBalmResistances(repeated,182)[0]?.value,3);
 assert.equal(oceansBalmHealingImmune(repeated,720),false);
 assert.equal(routePlayerSaveAbility(initialCombatantSnapshot([actor,{...target,x:5,y:5}]),'balm-far',actor.id,choice,g,{next:()=>0}).kind,'unsupported');
 assert.equal(routePlayerSaveAbility(initialCombatantSnapshot([{...actor,feats:[]},target]),'balm-unowned',actor.id,choice,g,{next:()=>0}).kind,'unsupported');
 const replay=routeNativeDamageRequest(initialCombatantSnapshot([actor,target]),{id:'balm-replay',actorId:actor.id,actionId:OCEANS_BALM,targetIds:[target.id]},g,{next:()=>0.99});
 assert.equal(replay?.route.kind,'native');
 if(replay?.route.kind==='native')assert.equal(replay.route.result.status,'completed');
}

import {produceStock,produceFull,produceResistance,EAT_PRODUCE} from '../src/lib/rules/integration/freshProduceStock';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:'Wood Gate'});
 const feat=versatileFeatRecord('Fresh Produce','Class',1);assert.ok(feat.publishedFeatSourceId);
 const pc={...base,feats:[...base.feats.filter(f=>f.publishedFeatSourceId!==feat.publishedFeatSourceId),feat]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2,x:1,y:1,zFt:0,conditions:[]};
 const g={encounter,tileMap:new Map<string,import('../src/types/pf2e').GridTile>(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:120};
 const recipient:import('../src/types/pf2e').Combatant={...actor,id:'produce-ally',className:'Fighter',feats:[],kineticAuraActive:false,x:2,y:1,maxHp:100,currentHp:30,tempHp:0,traits:[],resistances:[],immunities:[]};
 const state=[actor,recipient];
 const result=routePlayerSaveAbility(initialCombatantSnapshot(state),'produce-create',actor.id,{kind:'fresh-produce',targetId:recipient.id},g,{next:()=>0});
 if(result.kind!=='native')throw Error(result.reason);
 assert.equal(result.result.status,'completed');
 const created=result.result.snapshot.state,stock=produceStock(created);
 assert.equal(stock.length,1);assert.equal(stock[0].owner.id,recipient.id);
 const piece=stock[0].piece;
 assert.equal(stock[0].owner.currentHp,30);assert.equal(stock[0].owner.heldItemHands?.[piece.id],1);
 assert.equal(stock[0].owner.freeHands,1);
 assert.equal(created.find(c=>c.id===actor.id)?.actionsRemaining,2);
 const expired=advanceCombatOwnedEffects(stock[0].owner,{kind:'turn',actorId:actor.id,boundary:'start'});
 assert.equal(produceStock([expired]).length,0);assert.equal(expired.heldItemHands?.[piece.id],undefined);assert.equal(expired.freeHands,2);
 const eaterG={...g,turnOwnerId:recipient.id};
 const eaten=routePlayerSaveAbility(initialCombatantSnapshot(created),'produce-eat',recipient.id,{kind:'eat-produce',targetId:recipient.id,pieceId:piece.id},eaterG,{next:()=>0.99});
 if(eaten.kind!=='native')throw Error(eaten.reason);
 assert.equal(eaten.result.status,'completed');
 const fed:import('../src/types/pf2e').Combatant=eaten.result.snapshot.state.find(c=>c.id===recipient.id)!;
 assert.equal(fed.currentHp,44);assert.equal(fed.actionsRemaining,2);assert.equal(fed.freeHands,2);
 assert.equal(produceStock(eaten.result.snapshot.state).length,0);
 assert.ok(produceFull(fed,120));assert.equal(produceFull(fed,720),false);
 assert.deepEqual(produceResistance(fed,120),[{type:'void',value:4}]);assert.equal(produceResistance(fed,720).length,0);
 const replay=routeNativeDamageRequest(initialCombatantSnapshot(created),{id:'produce-replay',actorId:recipient.id,actionId:EAT_PRODUCE,targetIds:[recipient.id],choices:{pieceId:piece.id}},eaterG,{next:()=>0.99});
 assert.equal(replay?.route.kind,'native');
 if(replay?.route.kind==='native')assert.equal(replay.route.result.status,'completed');
 const noHands={...recipient,heldWeaponHands:{weapon:2 as const},freeHands:0};
 const dropped=routePlayerSaveAbility(initialCombatantSnapshot([actor,noHands]),'produce-ground',actor.id,{kind:'fresh-produce',targetId:recipient.id},g,{next:()=>0});
 if(dropped.kind!=='native')throw Error(dropped.reason);
 assert.equal(dropped.result.status,'completed');
 const ground=produceStock(dropped.result.snapshot.state)[0];
 assert.deepEqual(ground.piece.ground,{x:2,y:1,zFt:0});
 const picked=routePlayerSaveAbility(initialCombatantSnapshot(dropped.result.snapshot.state),'produce-pickup',actor.id,{kind:'pickup-produce',targetId:ground.owner.id,pieceId:ground.piece.id},g,{next:()=>0});
 if(picked.kind!=='native')throw Error(picked.reason);
 assert.equal(picked.result.status,'completed');
 assert.equal(produceStock(picked.result.snapshot.state)[0].owner.id,actor.id);
 assert.equal(produceStock(picked.result.snapshot.state)[0].piece.ground,undefined);
}

import {TIMBER_STRIKE,timberStrikeChoices} from '../src/lib/rules/integration/nativeTimberStrike';
import {TIMBER_SENTINEL,timberTrees,timberTreeCheckpointIssue,validateTimberTreeHistory} from '../src/lib/rules/integration/timberSentinelStock';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:'Wood Gate'});
 const feat=versatileFeatRecord('Timber Sentinel','Class',1);assert.ok(feat.publishedFeatSourceId);
 const pc={...base,feats:[...base.feats.filter(f=>f.publishedFeatSourceId!==feat.publishedFeatSourceId),feat]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2,x:1,y:1,zFt:0,conditions:[]};
 const ally:import('../src/types/pf2e').Combatant={...actor,id:'tree-ally',className:'Fighter',feats:[],kineticAuraActive:false,x:3,y:2,maxHp:100,currentHp:100,tempHp:0,traits:[],resistances:[],weaknesses:[],immunities:[]};
 const foe={...ally,id:'tree-foe',side:'enemy' as const,x:4,y:2};
 const g={encounter,tileMap:new Map<string,import('../src/types/pf2e').GridTile>(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:120};
 const choice={kind:'timber-sentinel' as const,aim:{x:3,y:1}};
 const start=[actor,ally,foe];
 const result=routePlayerSaveAbility(initialCombatantSnapshot(start),'tree-create',actor.id,choice,g,{next:()=>0});
 if(result.kind!=='native')throw Error(result.reason);
 assert.equal(result.result.status,'completed');
 const state=result.result.snapshot.state,trees=timberTrees(state);
 assert.equal(trees.length,1);assert.equal(trees[0].tree.hp,20);
 validateTimberTreeHistory(state,result.result.snapshot.receipts);
 assert.throws(()=>validateTimberTreeHistory(state,[]),/creation authority/);
 assert.equal(trees[0].owner.actionsRemaining,1);assert.equal(trees[0].owner.tempHp,3);
 const input={targetId:ally.id,rawDamage:12,damageType:'slashing',extra:{attackerId:foe.id,strike:true,physicalAttack:true,auraTileMap:g.tileMap,nowSeconds:120}};
 assert.equal(resolveCombatDamageMitigation(state,ally,input).total,0);
 const first=applyCombatDamage(state,input,foe.id,()=>10);
 assert.equal(first.damage,0);assert.equal(timberTrees(first.state)[0].tree.hp,8);
 assert.equal(first.state.find(c=>c.id===ally.id)?.currentHp,100);
 const second=applyCombatDamage(first.state,input,foe.id,()=>10);
 assert.equal(second.damage,4);assert.equal(second.state.find(c=>c.id===ally.id)?.currentHp,96);
 assert.equal(timberTrees(second.state).length,0);
 const spell=applyCombatDamage(state,{...input,extra:{...input.extra,strike:false,spell:true}},foe.id,()=>10);
 assert.equal(spell.damage,12);assert.equal(timberTrees(spell.state)[0].tree.hp,20);
 const far=state.map(c=>c.id===ally.id?{...c,x:6,y:6}:c);
 assert.equal(applyCombatDamage(far,input,foe.id,()=>10).damage,12);
 const claw:import('../src/types/pf2e').WeaponAttack={...actor.weapons[0],id:'tree-claw',name:'Claw',attackBonus:15,damageDice:1,damageDie:4,damageBonus:0,damageType:'slashing',traits:['unarmed'],isRanged:false,reachFt:5,reload:0,loaded:true,propertyRunes:[],attackEffects:[],damageComponents:[]};
 const striker={...foe,x:4,y:1,weapons:[claw],actionsRemaining:3,attacksThisTurn:0,hasCritSpecialization:false};
 const strikeState=state.map(c=>c.id===foe.id?striker:c),strikeG={...g,turnOwnerId:foe.id};
 const attackChoice={kind:'timber-strike' as const,treeId:trees[0].tree.id,weaponId:claw.id};
 assert.deepEqual(timberStrikeChoices(strikeState,striker,strikeG),[attackChoice]);
 const attacked=routePlayerSaveAbility(initialCombatantSnapshot(strikeState),'tree-attack',striker.id,attackChoice,strikeG,{next:()=>0.99});
 if(attacked.kind!=='native')throw Error(attacked.reason);
 assert.equal(attacked.result.status,'completed');
 assert.equal(timberTrees(attacked.result.snapshot.state)[0].tree.hp,12);
 const attackerAfter:import('../src/types/pf2e').Combatant=attacked.result.snapshot.state.find(c=>c.id===striker.id)!;
 assert.equal(attackerAfter.actionsRemaining,2);assert.equal(attackerAfter.attacksThisTurn,1);
 assert.equal(attackerAfter.weaponAttemptsThisTurn?.at(-1)?.outcome,'criticalSuccess');
 assert.equal(attacked.result.snapshot.state.find(c=>c.id===ally.id)?.currentHp,100);
 assert.equal(timberTreeCheckpointIssue(timberTrees(attacked.result.snapshot.state)[0].owner),undefined);
 const attackReplay=routeNativeDamageRequest(initialCombatantSnapshot(strikeState),{id:'tree-attack-replay',actorId:striker.id,actionId:TIMBER_STRIKE,targetIds:[],choices:{treeId:attackChoice.treeId,weaponId:claw.id}},strikeG,{next:()=>0.99});
 assert.equal(attackReplay?.route.kind,'native');
 if(attackReplay?.route.kind==='native')assert.equal(attackReplay.route.result.status,'completed');
 const missed=routePlayerSaveAbility(initialCombatantSnapshot(strikeState.map(c=>c.id===striker.id?{...c,weapons:[{...claw,attackBonus:0}]}:c)),'tree-miss',striker.id,attackChoice,strikeG,{next:()=>0});
 if(missed.kind!=='native')throw Error(missed.reason);
 assert.equal(missed.result.status,'completed');
 assert.equal(timberTrees(missed.result.snapshot.state)[0].tree.hp,20);
 assert.equal(missed.result.snapshot.state.find(c=>c.id===striker.id)?.attacksThisTurn,1);
 assert.equal(routePlayerSaveAbility(initialCombatantSnapshot(strikeState.map(c=>c.id===striker.id?{...c,x:6,y:6}:c)),'tree-attack-far',striker.id,attackChoice,strikeG,{next:()=>0.99}).kind,'unsupported');
 const expired=advanceCombatOwnedEffects(trees[0].owner,{kind:'time',nowSeconds:180});
 assert.equal(timberTrees([expired])[0].ordinary,true);
 const ready=state.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c);
 const replaced=routePlayerSaveAbility(initialCombatantSnapshot(ready),'tree-replace',actor.id,{...choice,aim:{x:2,y:2}},{...g,round:2,nowSeconds:126},{next:()=>0});
 if(replaced.kind!=='native')throw Error(replaced.reason);
 assert.equal(replaced.result.status,'completed');
 assert.equal(timberTrees(replaced.result.snapshot.state).filter(t=>!t.ordinary).length,1);
 assert.equal(timberTrees(replaced.result.snapshot.state).filter(t=>t.ordinary).length,1);
 assert.equal(routePlayerSaveAbility(initialCombatantSnapshot(start),'tree-occupied',actor.id,{...choice,aim:{x:ally.x,y:ally.y}},g,{next:()=>0}).kind,'unsupported');
 const replay=routeNativeDamageRequest(initialCombatantSnapshot(start),{id:'tree-replay',actorId:actor.id,actionId:TIMBER_SENTINEL,targetIds:[],choices:{aimX:3,aimY:1}},g,{next:()=>0});
 assert.equal(replay?.route.kind,'native');
 if(replay?.route.kind==='native')assert.equal(replay.route.result.status,'completed');
}

// Tumbling Lumber: a 10-foot-wide line that pushes whoever fails out of it. Hardwood Armor: created armor and shield.
{
 const lumber=versatileFeatRecord('Tumbling Lumber','Class',4),hardwood=versatileFeatRecord('Hardwood Armor','Class',1);
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),subclassName:'Wood Gate'});
 const pc={...base,feats:[...base.feats.filter(f=>![lumber,hardwood].some(x=>x.publishedFeatSourceId===f.publishedFeatSourceId)),lumber,hardwood]};
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,heroPoints:0,x:0,y:2,zFt:0,conditions:[]};
 const foe={...actor,id:'log-foe',side:'enemy' as const,className:'Fighter',feats:[],kineticAuraActive:false,x:2,y:2,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:0,reflex:0,will:0},resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,traits:[]};
 const second={...foe,id:'log-second-row',x:3,y:3},clear={...foe,id:'log-clear',x:3,y:1};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const aim={x:3,y:2},state=[actor,foe,second,clear];
 const right=aimAreaAbility(state,actor,{kind:'tumbling-lumber'},{aim},g)!,left=aimAreaAbility(state,actor,{kind:'tumbling-lumber-left'},{aim},g)!;
 assert.deepEqual([...right.targetIds].sort(),[foe.id,second.id].sort());
 assert.deepEqual([...left.targetIds].sort(),[foe.id,clear.id].sort());
 assert.ok([...right.cells!].every(k=>k.endsWith(',2')||k.endsWith(',3')));
 const play=(d20:number)=>{
  const result=routePlayerSaveAbility(initialCombatantSnapshot([actor,foe]),'logs-'+d20,actor.id,{kind:'tumbling-lumber',aim},g,{next:()=>(d20-0.5)/20});
  if(result.kind!=='native')throw Error(result.reason);
  assert.equal(result.result.status,'completed');
  return result.result.snapshot.state;
 };
 const dc=actor.classDC!,failed=play(dc-5),pushed=failed.find(c=>c.id===foe.id)!;
 assert.deepEqual([pushed.x,pushed.y],[2,1],'the shortest way out of the logs');
 assert.ok(pushed.currentHp<100&&!pushed.conditions.some(k=>k.name==='Prone'));
 // An ally's Bless or Runic Weapon does not stop an impulse.
 for(const aura of [{name:'Bless Aura' as const,durationRounds:10},{name:'Runic Weapon' as const,durationRounds:10}]){
  const helper={...actor,id:'log-helper',x:0,y:5,conditions:[aura]};
  const result=routePlayerSaveAbility(initialCombatantSnapshot([actor,foe,helper]),'logs-'+aura.name,actor.id,{kind:'tumbling-lumber',aim},g,{next:()=>0.5});
  assert.ok(result.kind==='native'&&result.result.status==='completed');
 }
 const crushed=play(1).find(c=>c.id===foe.id)!;
 assert.ok(crushed.conditions.some(k=>k.name==='Prone')&&crushed.x===2&&crushed.y===2);
 assert.equal(failed.find(c=>c.id===actor.id)!.actionsRemaining,1);
 assert.equal(saveImpulseDefinition({...actor,level:3},clock,{kind:'tumbling-lumber'}),undefined);

 const ground={encounter,tileMap:new Map(),strike:{...g,nowSeconds:1000}} as import('../src/lib/rules/integration/groundMovement').GroundGeometry;
 const act=(from:import('../src/types/pf2e').Combatant[],id:string,mode?:string)=>dispatchCombatAction(initialCombatantSnapshot(from),l4ClassFeatRequest('wear:'+id+mode,actor.id,id,[],mode?{mode}:undefined),0,ground,{next:()=>0.5}).snapshot;
 const empty={...actor,shield:undefined,shieldHeld:false,heldWeaponHands:{},heldItemHands:{},freeHands:2,hasShieldBlock:false};
 const worn=act([empty,foe],HARDWOOD_ARMOR,'shield');assert.equal(worn.receipts[0]?.status,'completed');
 const armored=worn.state.find(c=>c.id===actor.id)!,ac=(c:import('../src/types/pf2e').Combatant)=>getEffectiveAC(c,foe,[c,foe],new Map()).ac;
 const b=actor.armorClassBasis!;
 assert.equal(ac(armored)-ac(empty),3+Math.min(b.dexterity,2)-(b.armorItemBonus+Math.min(b.dexterity,b.dexterityCap))+Math.max(b.rank,b.unarmoredRank!)-b.rank);
 // One step of +3 levels: Hardness 4, 16 Hit Points, Broken Threshold 8.
 assert.deepEqual([armored.shield?.hardness,armored.shield?.maxHp,armored.shield?.brokenThreshold,armored.hasShieldBlock,armored.freeHands],[4,16,8,true,1]);
 assert.equal(freeForImpulses({...armored,freeHands:0}),true,'the shield hand counts as free for impulses');
 assert.equal(freeForImpulses({...empty,freeHands:0}),false);
 const broken=reconcileCreatedShield({...armored,shield:{...armored.shield!,currentHp:8}});
 assert.deepEqual([broken.shield,broken.hasShieldBlock,broken.freeHands],[undefined,false,2]);
 assert.equal(ac(broken),ac(armored),'the armor outlasts its shield');
 const bare=act([{...armored,actionsRemaining:3},foe],HARDWOOD_ARMOR+':dismiss').state.find(c=>c.id===actor.id)!;
 assert.deepEqual([ac(bare),bare.shield,bare.freeHands],[ac(empty),undefined,2]);
 assert.equal(act([{...empty,kineticAuraActive:false},foe],HARDWOOD_ARMOR,'armor').receipts.length,0);
}
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {HARDWOOD_ARMOR,freeForImpulses,reconcileCreatedShield} from '../src/lib/rules/effects/createdArmor';

// The kineticist's choices named by a player: Fruit Leshy, Leshy Superstition, Hail of Splinters, Timber Sentinel,
// Hardwood Armor, Fresh Produce, Champion Dedication, Ravel of Thorns, Devout Magic.
{
 const {moveRequest}=await import('../src/lib/rules/integration/basicCombatActions');
 const {RAVEL_OF_THORNS,hasStanceTerrain}=await import('../src/lib/rules/integration/auraStanceTerrain');
 const {combatTerrainRoster}=await import('../src/lib/rules/integration/temporaryBattlefieldTerrain');
 const {settleForcedTerrainContacts}=await import('../src/lib/rules/integration/forcedTerrainContacts');
 const {buildBoardEffectAreas}=await import('../src/lib/rules/integration/boardEffectPreview');
 const {fruitChoices,produceChoices}=await import('../src/lib/rules/integration/nativeFreshProduce');
 const {hasRipeFruit,pickRipeFruit}=await import('../src/lib/ancestryDailyFruit');
 const {refreshDailyResources}=await import('../src/lib/dailyResources');
 const {buildCastOptions}=await import('../src/lib/spellcasting');
 const {createdDevotionOptions}=await import('../src/lib/archetypeLevelFourExistingGrants');
 const {planAutomaticPf2eLevelUp}=await import('../src/lib/campaigns/characterAdvancement');
 const {compiledEffectSpellRequest,executeCompiledEffectSpell}=await import('../src/lib/rules/integration/atomicSpellEffect');
 const {ancestryMagicSaveReactions}=await import('../src/lib/ancestryReactions');
 const {canEatFruit,ripeFruitOwner}=await import('../src/lib/campaigns/familiarRecoveryActions');
 type Actor=import('../src/types/pf2e').Combatant;
 const picks=['Leshy Superstition','Hail of Splinters','Timber Sentinel','Hardwood Armor','Fresh Produce','Ravel of Thorns'];
 const made=(o:object)=>buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',4),name:'Moss',subclassName:'Wood Gate',ancestryName:'Leshy',heritageName:'Fruit Leshy',ancestryFreeBoosts:['str'],backgroundFixedBoost:'str',backgroundFreeBoost:'cha',freeBoostsLvl1:['con','str','cha','dex'],
  selectedFeats:picks,freeArchetypeFeats:['Champion Dedication','Devout Magic'],...o});
 const sheet=made({}),names=sheet.feats.map(f=>f.name);
 for(const name of [...picks,'Champion Dedication',"Champion's Aura",'Devout Magic'])assert.ok(names.includes(name),name);
 // Devout Magic: the chosen devotion spell, its Focus Point, and Charisma for its DC.
 assert.deepEqual([sheet.focusSpells.map(s=>s.name),sheet.focusPointsMax],[['Lay on Hands'],1]);
 assert.ok(createdDevotionOptions(sheet).includes('Shields of the Spirit'));
 assert.deepEqual(made({dedicationChoices:{'Devout Magic':{option:'Shields of the Spirit'}}}).focusSpells.map(s=>s.name),['Shields of the Spirit']);
 assert.equal(made({freeArchetypeFeats:['Champion Dedication']}).focusSpells.length,0);
 assert.ok(planAutomaticPf2eLevelUp(sheet,undefined,true).ok,'its focus pool does not stop the next level');
 const field={...encounter,id:'ravel',gridWidth:12,gridHeight:12,terrainTiles:[]};
 const base={...initializeCombatants([sheet],field,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,reactionAvailable:true,heroPoints:0,heldWeaponHands:{},heldItemHands:{},freeHands:2,shieldHeld:false,x:5,y:5,zFt:0,conditions:[]} as Actor;
 const foe={...base,id:'thorn-foe',name:'Foe',side:'enemy' as const,sourceCharacterId:undefined,className:'Fighter',feats:[],focusSpells:[],spellcasters:[],playerAncestry:undefined,playerHeritage:undefined,kineticAuraActive:false,x:9,y:5,speedFt:25,currentHp:100,maxHp:100,tempHp:0,saves:{fortitude:0,reflex:0,will:0},resistances:[],weaknesses:[],immunities:[],reactionAvailable:false,traits:[]} as Actor;
 const ally={...foe,id:'fruit-ally',side:'pc' as const,x:5,y:6,currentHp:40} as Actor;
 const at=(turnOwnerId:string,tileMap=new Map<string,import('../src/types/pf2e').GridTile>())=>({encounter:field,tileMap,movementConsequences:{encounterLevel:4,hazardsDisabled:false,turnOwnerId},strike:{encounter:field,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,nowSeconds:1000}});
 // Ravel of Thorns: 2 damage in each square entered, doubled because the ground here is soil.
 const stone=new Map([...Array(144)].map((_,i)=>{const x=i%12,y=Math.floor(i/12);return [x+','+y,{x,y,terrain:'open' as const,floorMaterial:'stone' as const}];}));
 const ravel=(tiles?:typeof stone,from:Actor=base)=>dispatchCombatAction(initialCombatantSnapshot([from,foe]),l4ClassFeatRequest('ravel',from.id,RAVEL_OF_THORNS,[]),0,at(from.id,tiles),{next:()=>.5}).snapshot;
 assert.equal(ravel(undefined,{...base,kineticAuraActive:false}).receipts.length,0,'needs the kinetic aura');
 const grown=ravel(),ravelled=grown.state;
 assert.equal(grown.receipts.at(-1)?.status,'completed');assert.equal(ravelled.find(c=>c.id===base.id)!.actionsRemaining,2);
 assert.equal(combatTerrainRoster(ravelled,field)[0].damage?.formula,'4');
 assert.equal(combatTerrainRoster(ravel(stone).state,field)[0].damage?.formula,'2');
 assert.ok(buildBoardEffectAreas(ravelled,field,new Map(),[]).some(a=>a.label==='Ravel of Thorns'&&a.cells.includes('7,5')&&!a.cells.includes('8,5')));
 const walk=(state:readonly Actor[],id:string,to:number,path:string[],tiles?:typeof stone)=>{const s=dispatchCombatAction(initialCombatantSnapshot([...state].map(c=>c.id===id?{...c,actionsRemaining:3}:c)),moveRequest('walk'+to+path.length,id,'stride',to,5,path),0,at(id,tiles),{next:()=>.5}).snapshot;assert.equal(s.receipts.at(-1)?.status,'completed',id+' '+to);return s.state;};
 const near=walk(ravelled,foe.id,6,['9,5','8,5','7,5','6,5']);
 assert.equal(near.find(c=>c.id===foe.id)!.currentHp,92,'two squares of thorns');
 assert.equal(walk(ravel(stone).state,foe.id,6,['9,5','8,5','7,5','6,5'],stone).find(c=>c.id===foe.id)!.currentHp,96);
 assert.equal(settleForcedTerrainContacts(ravelled.map(c=>c.id===foe.id?{...c,x:8}:c),foe.id,[{x:7,y:5,zFt:0,cost:5}],{encounter:field,tileMap:new Map(),turnOwnerId:base.id},()=>1).state.find(c=>c.id===foe.id)!.currentHp,96,'pushed in');
 // Starting a turn in them: -10 feet until it leaves.
 const turn=(state:readonly Actor[],owner:string)=>settleTurnBoundary([...state],owner,1,new Set([owner]),{sizeGeometry:{encounter:field,tileMap:new Map()},auraGeometry:{encounter:field,lightSources:[],darknessZones:[]},encounterStartSeconds:1000}).state;
 const speed=(state:readonly Actor[])=>movementAllowanceFt(state.find(c=>c.id===foe.id)!,state,'stride');
 const caught=turn(near,base.id);
 assert.deepEqual([speed(near),speed(caught)],[25,15]);
 const out=walk(caught,foe.id,8,['6,5','7,5','8,5']);
 assert.equal(speed(out),25);assert.equal(speed(walk(out,foe.id,7,['8,5','7,5'])),25,'only from the start of a turn');
 // They go when their owner moves and grow again where its turn ends; without the aura there are none.
 const moved=walk(ravelled,base.id,3,['5,5','4,5','3,5']);
 assert.equal(hasStanceTerrain(moved.find(c=>c.id===base.id)!),false);
 assert.equal(moved.find(c=>c.id===base.id)!.currentHp,base.currentHp,'its own thorns never hurt it');
 const again=turn(moved,base.id),cells=combatTerrainRoster(again,field)[0].cells;
 assert.ok(cells.some(c=>c.x===1&&c.y===5)&&!cells.some(c=>c.x===6));
 assert.equal(combatTerrainRoster(again.map(c=>c.id===base.id?{...c,kineticAuraActive:false}:c),field).length,0);
 // The board's own end of turn: thorns grow where the kineticist stops, slow whoever starts in them, and are not stored as a zone.
 {
  const {endTurnRequest,executeEndTurn}=await import('../src/lib/rules/integration/nativeTurnBoundary');
  const state=walk(ravelled,base.id,6,['5,5','6,5']).map(c=>c.id===foe.id?{...c,x:8}:c),snapshot=initialCombatantSnapshot(state);
  const geometry={round:1,turnOwnerId:base.id,sizeGeometry:{encounter:field,tileMap:new Map()},auraGeometry:{encounter:field,lightSources:[],darknessZones:[]},encounterStartSeconds:1000};
  const ended=executeEndTurn(snapshot,endTurnRequest('thorn-end',base.id),geometry,snapshot.revision,{next:()=>.5});
  assert.equal(ended.status,'completed',JSON.stringify(ended));
  assert.equal(speed(ended.snapshot.state),15);assert.equal(ended.snapshot.state.some(c=>c.temporaryTerrain),false);
 }
 // Leshy Superstition, offered against magic only.
 assert.deepEqual(ancestryMagicSaveReactions(base,['primal'],true),['Leshy Superstition']);assert.deepEqual(ancestryMagicSaveReactions(base,['poison'],false),[]);
 // The fruit: an ally picks it, eats it, and it is gone until tomorrow.
 const act=(state:readonly Actor[],id:string,choice:Parameters<typeof routePlayerSaveAbility>[3],face=.99)=>{const r=routePlayerSaveAbility(initialCombatantSnapshot([...state]),'fruit-'+choice.kind+id,id,choice,at(id).strike,{next:()=>face});if(r.kind!=='native')throw Error(r.reason);assert.equal(r.result.status,'completed');return r.result.snapshot.state;};
 assert.equal(hasRipeFruit(base),true);assert.equal(hasRipeFruit({...base,playerHeritage:'Leaf Leshy'}),false);
 assert.deepEqual(fruitChoices([base,ally],{...ally,x:9},{tileMap:new Map()}),[],'out of reach');
 const held=act([base,ally],ally.id,fruitChoices([base,ally],ally,{tileMap:new Map()})[0]);
 assert.equal(hasRipeFruit(held.find(c=>c.id===base.id)!),false);
 const eater=held.find(c=>c.id===ally.id)!;assert.equal(eater.carriedItems?.at(-1)?.name,'Leshy Fruit');assert.equal(eater.actionsRemaining,2);
 const bite=produceChoices(held,eater,{tileMap:new Map(),nowSeconds:1000});assert.equal(bite.length,1);
 const ate=act(held,ally.id,bite[0]).find(c=>c.id===ally.id)!;
 assert.equal(ate.currentHp,56,'2d8 at 4th level');assert.equal(produceStock([ate]).length,0);assert.equal(produceFull(ate,1000),false);
 assert.equal(produceStock([advanceCombatOwnedEffects(eater,{kind:'time',nowSeconds:4600})]).length,0,'an hour');
 const spent=pickRipeFruit(sheet.daily,4);
 assert.equal(ripeFruitOwner([{...sheet,daily:spent}],{}),undefined);assert.equal(ripeFruitOwner([sheet],{})?.name,'Moss');
 assert.equal(refreshDailyResources(sheet,spent).archetypeItems?.find(i=>i.source==='Fruit Leshy')?.current,1);
 assert.deepEqual([canEatFruit(sheet,10),canEatFruit(sheet,sheet.maxHp),canEatFruit(sheet,0)],[true,false,false]);
 // Lay on Hands from Devout Magic heals an ally.
 const hands=buildCastOptions(base).find(o=>o.spell.name==='Lay on Hands')!;
 const healed=executeCompiledEffectSpell(initialCombatantSnapshot([base,ally]),compiledEffectSpellRequest('hands',{actorId:base.id,optionKey:hands.key,rank:hands.defaultRank??hands.spell.rank,actionCost:1},ally.id),0,at(base.id).strike,{next:()=>.5});
 assert.equal(healed.status,'completed',JSON.stringify(healed));assert.equal(healed.snapshot.state.find(c=>c.id===ally.id)!.currentHp,52);assert.equal(healed.snapshot.state.find(c=>c.id===base.id)!.focusPointsCurrent,0);
 // On this very sheet: splinters, tree, armor, produce.
 const hail=act([base,{...foe,x:7}],base.id,{kind:'hail-of-splinters',aim:{x:7,y:5}},0);
 assert.ok(hail.find(c=>c.id===foe.id)!.currentHp<100&&hail.find(c=>c.id===foe.id)!.conditions.some(k=>k.name==='Persistent Damage'));
 assert.equal(timberTrees(act([base,ally],base.id,{kind:'timber-sentinel',aim:{x:6,y:6}})).length,1);
 assert.equal(produceStock(act([base,ally],base.id,{kind:'fresh-produce',targetId:ally.id})).length,1);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([base,foe]),l4ClassFeatRequest('bark',base.id,HARDWOOD_ARMOR,[],{mode:'armor'}),0,at(base.id),{next:()=>.5}).snapshot.receipts.at(-1)?.status,'completed');
 console.log('A kineticist with the named choices plays each of them.');
 // More low-level options: Weapon Infusion, Safe Elements, Born to the Trees.
 {
  const {infusedBlast}=await import('../src/lib/rules/integration/weaponInfusion');
  const {derivedSpeedFraction}=await import("../src/lib/rules/combat/derivedSpeeds");
  const {horizontalLeapDistance}=await import('../src/lib/rules/combat/jumping');
  const more=made({selectedFeats:['Leshy Superstition','Hail of Splinters','Weapon Infusion','Safe Elements','Born to the Trees','Ravel of Thorns']});
  assert.ok(['Weapon Infusion','Safe Elements','Born to the Trees'].every(n=>more.feats.some(f=>f.name===n)),more.feats.map(f=>f.name).join());
  const kin={...base,feats:more.feats} as Actor,g=at(kin.id).strike;
  type Shape=NonNullable<Parameters<typeof routeNativeBlast>[4]['infusion']>;
  const blast=(state:readonly Actor[],id:string,target:Actor,mode:'melee'|'ranged',infusion:Shape|undefined,face=.6)=>routeNativeBlast(initialCombatantSnapshot([...state]),id,kin.id,target.id,{element:'wood',damageType:blastDamageTypes(kin,'wood')[0],mode,cost:1,channel:false,...(infusion?{infusion}:{})},g,{next:()=>face});
  const played=(...a:Parameters<typeof blast>)=>{const r=blast(...a);if(r.kind!=='native')throw Error(r.reason);return r.result.snapshot;};
  const total=(s:ReturnType<typeof played>)=>s.receipts.at(-1)!.events.find(e=>e.type==='check.degree')!.data.total as number;
  const near={...foe,x:6} as Actor,ten={...foe,x:7} as Actor,other={...foe,id:'other-foe',x:5,y:4} as Actor;
  // Reach, and no reach.
  assert.equal(blast([kin,ten],'short',ten,'melee',undefined).kind,'unsupported');
  assert.ok(played([kin,ten],'reach',ten,'melee',{shape:'reach'},.9).state.find(c=>c.id===foe.id)!.currentHp<100);
  // Agile halves less of the second attack; sweep and backswing look at the first.
  const once=(shape:Shape,face:number)=>played([{...kin,actionsRemaining:3},near,other],'first',near,'melee',shape,face).state as Actor[];
  const second=(shape:Shape,target:Actor,face=.05)=>total(played(once(shape,face),'second',target,'melee',shape));
  const plain=second({shape:'reach'},near);
  assert.deepEqual([second({shape:'agile'},near)-plain,second({shape:'sweep'},other)-plain,second({shape:'sweep'},near)-plain,second({shape:'backswing'},near)-plain,second({shape:'backswing'},near,.7)-plain],[1,1,0,1,0]);
  const lost=(shape:Shape)=>{const s=once(shape,.05),b=s.find(c=>c.id===near.id)!.currentHp;return b-played(s,'second',near,'melee',shape,.7).state.find(c=>c.id===near.id)!.currentHp;};
  assert.equal(lost({shape:'forceful'})-lost({shape:'reach'}),1,'one die, one more damage');
  // The three ranged forms, and the chosen damage type.
  const far={...foe,x:11} as Actor,str=kin.playerAttributes!.str;
  assert.deepEqual([infusedBlast(kin,{shape:'volley'},far.id,30,'t').attack,infusedBlast(kin,{shape:'volley'},far.id,35,'t').attack,infusedBlast(kin,{shape:'thrown'},far.id,45,'t').attack,infusedBlast(kin,{shape:'thrown'},far.id,20,'t').strength],[-2,0,-4,str]);
  const weak={...far,weaknesses:[{type:'slashing',value:7}]} as Actor,hp=(i:Shape)=>100-played([kin,weak],'type',weak,'ranged',i,.7).state.find(c=>c.id===weak.id)!.currentHp;
  assert.equal(hp({shape:'propulsive',damageType:'slashing'})-hp({shape:'propulsive',damageType:'piercing'}),7);
  assert.equal(blast([{...kin,feats:kin.feats!.filter(f=>f.name!=='Weapon Infusion')},near],'no',near,'melee',{shape:'agile'}).kind,'unsupported');
  assert.equal(blast([kin,near],'mixed',near,'melee',{shape:'thrown'}).kind,'unsupported');
  // A Reactive Striker answers a blast, infused or not; a critical hit disrupts it, and the actions are spent either way.
  {
   const guard={...near,heldWeaponHands:undefined,hasReactiveStrike:true,reactionAvailable:true,weapons:[{id:'axe',name:'Axe',attackBonus:10,damageDice:1,damageDie:6,damageBonus:2,damageType:'slashing',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[]}]} as unknown as Actor;
   const wood={element:'wood' as const,damageType:blastDamageTypes(kin,'wood')[0],mode:'ranged' as const,cost:2 as const,channel:false,infusion:{shape:'thrown' as const}},gw={...g,defensiveWindows:true,outcomeWindows:true};
   const answer=(accept:boolean,face:number)=>{
    const begun=routeNativeBlast(initialCombatantSnapshot([kin,guard]),'provoked',kin.id,guard.id,wood,gw,{next:()=>.6});if(begun.kind!=='native')throw Error(begun.reason);
    const pending=begun.result.snapshot.pending!;assert.equal(pending.choices[0].actionId,'reaction:reactive-strike');
    let done=routeNativeBlast(begun.result.snapshot,'provoked',kin.id,guard.id,wood,gw,{next:()=>face},{id:'d',transactionId:'provoked',windowId:pending.windowId,choiceId:accept?pending.choices[0].id:null});
    for(let n=0;done.kind==='native'&&done.result.snapshot.pending&&n<6;n++)done=routeNativeBlast(done.result.snapshot,'provoked',kin.id,guard.id,wood,gw,{next:()=>face},{id:'n'+n,transactionId:'provoked',windowId:done.result.snapshot.pending.windowId,choiceId:null});
    if(done.kind!=='native')throw Error(done.reason);const s=done.result.snapshot.state;
    return {status:done.result.snapshot.receipts.at(-1)!.status,kin:s.find(c=>c.id===kin.id)! as Actor,foe:s.find(c=>c.id===guard.id)! as Actor};
   };
   const let_be=answer(false,.7),hit=answer(true,.7),stopped=answer(true,.99);
   assert.deepEqual([let_be.status,let_be.kin.currentHp===kin.currentHp,let_be.foe.currentHp<100,let_be.foe.reactionAvailable],['completed',true,true,true]);
   assert.deepEqual([hit.status,hit.kin.currentHp<kin.currentHp,hit.foe.currentHp<100,hit.foe.reactionAvailable],['completed',true,true,false]);
   assert.deepEqual([stopped.status,stopped.foe.currentHp],['disrupted',100]);
   for(const r of [let_be,hit,stopped])assert.deepEqual([r.kin.actionsRemaining,r.kin.attacksThisTurn],[1,1]);
  }
  // Safe Elements: the thorns leave the named ally alone and still catch the foe.
  const grow=(answers:string[])=>dispatchCombatAction(initialCombatantSnapshot([kin,{...ally,y:8},foe]),l4ClassFeatRequest('safe',kin.id,RAVEL_OF_THORNS,[]),0,at(kin.id),{next:()=>.5}).snapshot;
  const asking=grow([]),window=asking.pending!;
  assert.ok(window,'asks who is spared');
  const {resumeCombatAction}=await import('../src/lib/rules/integration/basicCombatActions');
  const answered=(key:string)=>{const pick=window.choices.find(c=>c.id.includes(key)||JSON.stringify(c).includes('"'+key+'"'))!;assert.ok(pick,JSON.stringify(window.choices));return resumeCombatAction(asking,{id:'spare',transactionId:'safe',windowId:window.windowId,choiceId:pick.id},asking.revision,at(kin.id),{next:()=>.5}).snapshot.state as Actor[];};
  const path=['5,8','5,7','5,6'],hurt=(s:Actor[])=>40-walk(s,ally.id,5,path).find(c=>c.id===ally.id)!.currentHp;
  void hurt;
  const step=(s:Actor[])=>40-(dispatchCombatAction(initialCombatantSnapshot(s.map(c=>c.id===ally.id?{...c,actionsRemaining:3}:c)),moveRequest('safe-walk',ally.id,'stride',5,6,path),0,at(ally.id),{next:()=>.5}).snapshot.state.find(c=>c.id===ally.id)!.currentHp);
  assert.deepEqual([step(answered('allies')),step(answered('none'))],[0,8]);
  // Born to the Trees: a climb Speed, better jumps, on one creature at a time.
  const adapt=(s:readonly Actor[],id:string,target:string)=>{const r=dispatchCombatAction(initialCombatantSnapshot(s.map(c=>c.id===kin.id?{...c,actionsRemaining:3}:c)),l4ClassFeatRequest(id,kin.id,'feats:6dpBiQ9lhgrAQzCd',[target]),0,at(kin.id),{next:()=>.5}).snapshot;assert.equal(r.receipts.at(-1)?.status,'completed',JSON.stringify(r.receipts.at(-1)));return r.state as Actor[];};
  const of=(s:readonly Actor[],id:string)=>s.find(c=>c.id===id)!;
  const climber=adapt([kin,ally,foe],'tree',ally.id),jump=(c:Actor)=>resolveCombatSkillCheck(c,'athletics',[],'rolled-skill','long-jump').total;
  const climbs=(s:readonly Actor[],id:string)=>movementAllowanceFt(of(s,id),s,"climb"),plainClimb=climbs([kin,ally,foe],ally.id);
  assert.deepEqual([derivedSpeedFraction(ally,"climb"),derivedSpeedFraction(of(climber,ally.id),"climb"),climbs(climber,ally.id)],[undefined,1,25]);assert.ok(plainClimb<25);
  assert.equal(horizontalLeapDistance(of(climber,ally.id))-horizontalLeapDistance(ally),5);
  assert.deepEqual([jump(of(climber,ally.id))-jump(ally),resolveCombatSkillCheck(of(climber,ally.id),'acrobatics',[],'rolled-skill','balance').total-resolveCombatSkillCheck(ally,'acrobatics',[],'rolled-skill','balance').total,resolveCombatSkillCheck(of(climber,ally.id),'athletics',[],'rolled-skill','climb').total-resolveCombatSkillCheck(ally,'athletics',[],'rolled-skill','climb').total],[1,1,0]);
  const next=adapt(climber,'tree2',kin.id);
  assert.deepEqual([derivedSpeedFraction(of(next,ally.id),"climb"),derivedSpeedFraction(of(next,kin.id),"climb")],[undefined,1]);
  console.log('Weapon Infusion, Safe Elements and Born to the Trees play.');
  // Kinetic Activation: scrolls and wands of wood magic, and no others, with the impulse statistics.
  const {matchLootToConsumable}=await import('../src/data/outfitterCatalog');
  const {ensureCharacterInventory}=await import('../src/lib/inventoryState');
  const {equipmentRequest}=await import('../src/lib/rules/integration/basicCombatActions');
  const reader=(selectedFeats:string[])=>{
   const pc=made({selectedFeats}),stocked={...pc,inventory:undefined,consumables:['Oaken Resilience (Rank 2)','Fear (Rank 1)'].map((n,i)=>({...matchLootToConsumable('Scroll of '+n,'r')!,id:'s'+i}))};
   return {...initializeCombatants([{...stocked,inventory:ensureCharacterInventory(stocked)}],field,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,x:5,y:5,heldWeaponHands:{},shieldHeld:false,freeHands:2} as Actor;
  };
  const scrolls=(c:Actor)=>buildCastOptions(c).filter(o=>o.kind==='scroll');
  const adept=reader(['Leshy Superstition','Hail of Splinters','Kinetic Activation','Hardwood Armor','Ravel of Thorns']);
  assert.ok(adept.feats!.some(f=>f.name==='Kinetic Activation'));
  assert.deepEqual(scrolls(adept).map(o=>o.spell.name),['Oaken Resilience']);
  assert.equal(scrolls(reader(['Leshy Superstition','Hail of Splinters','Hardwood Armor','Ravel of Thorns'])).length,0);
  const activator=adept.spellcasters!.find(c=>c.name==='Kinetic Activation')!;
  assert.deepEqual([activator.spellDC,activator.attackBonus],[adept.classDC,adept.classDC!-10]);
  const inHand=dispatchCombatAction(initialCombatantSnapshot([adept,foe]),equipmentRequest('draw-scroll',adept.id,'basic:draw',{kind:'item',itemId:adept.carriedItems!.find(i=>i.name.includes('Oaken'))!.id}),0,at(adept.id),{next:()=>.5}).snapshot.state;
  const option=scrolls(of(inHand,adept.id) as Actor)[0];assert.ok(option.usable);
  const barked=executeCompiledEffectSpell(initialCombatantSnapshot([...inHand]),compiledEffectSpellRequest('oaken',{actorId:adept.id,optionKey:option.key,rank:2,actionCost:2},adept.id),0,at(adept.id).strike,{next:()=>.5});
  assert.equal(barked.status,'completed',JSON.stringify(barked).slice(0,600));
  assert.equal(barked.snapshot.state.find(c=>c.id===adept.id)!.consumables!.find(c=>c.id==='s0')!.usedThisSession,1);
  console.log('Kinetic Activation plays.');
 }
}

// Impulses with one target are picked on the map as spells are: every legal creature is offered, and
// nothing can be confirmed until one is chosen.
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',3),subclassName:'Wood Gate'});
 const actor={...initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!,kineticAuraActive:true,actionsRemaining:3,freeHands:1,x:1,y:1};
 const ally={...actor,id:'ally',x:2,y:1},near={...actor,id:'near',side:'enemy' as const,x:2,y:2,masterCombatantId:undefined},mid={...near,id:'mid',x:5,y:1},far={...near,id:'far',x:7,y:7};
 const state=[actor,ally,near,mid,far],g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id};
 const blast={element:'wood' as const,damageType:'vitality',mode:'melee' as const,cost:2 as const,channel:false},aim={x:2,y:2};
 const melee=aimAreaAbility(state,actor,{kind:'elemental-blast',blast},{},g)!;
 assert.deepEqual([melee.pickable,melee.issue,melee.blast,melee.actions],[['near'],'Choose a target',undefined,2]);
 assert.deepEqual(aimAreaAbility(state,actor,{kind:'elemental-blast',blast},{aim},g)!.blast,{choice:blast,targetId:'near'});
 assert.equal(aimAreaAbility(state,actor,{kind:'elemental-blast',blast},{aim:{x:7,y:7}},g)!.issue,'Choose an available target');
 assert.deepEqual(aimAreaAbility(state,actor,{kind:'elemental-blast',blast:{...blast,mode:'ranged'}},{},g)!.pickable,['near','mid']);
 const idle={...actor,kineticAuraActive:false};
 assert.equal(aimAreaAbility([idle,near],idle,{kind:'elemental-blast',blast},{aim},g)!.issue,'Channel Elements first');
 assert.ok(aimAreaAbility([idle,near],idle,{kind:'elemental-blast',blast:{...blast,cost:1,channel:true}},{aim},g)!.blast);
 // A dedication's Channel Elements includes no blast.
 const dabbler={...idle,className:'Fighter'};
 assert.equal(aimAreaAbility([dabbler,near],dabbler,{kind:'elemental-blast',blast:{...blast,cost:1,channel:true}},{aim},g)!.issue,'Channel Elements first');
 const food=aimAreaAbility(state,actor,{kind:'fresh-produce'},{aim:{x:2,y:1},targetId:'ally'},g)!;
 assert.deepEqual([food.pickable,food.choice],[[actor.id,'ally'],{kind:'fresh-produce',targetId:'ally'}]);
 // Two creatures in one square: the one that was tapped.
 const pet={...ally,id:'pet'};
 assert.deepEqual(aimAreaAbility([...state,pet],actor,{kind:'fresh-produce'},{aim:{x:2,y:1},targetId:'pet'},g)!.targetIds,['pet']);
 console.log('Impulses with one target are aimed like spells.');
}
