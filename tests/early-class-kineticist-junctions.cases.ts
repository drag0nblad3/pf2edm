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
import {routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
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
 const result=routeNativeBlast(initialCombatantSnapshot([actor,foe]),'fire-crit-test',actor.id,foe.id,{element:'fire',damageType:'fire',mode:'melee',cost:1,channel:false},{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id},{next:()=>0.99});
 assert.equal(result.kind,'native');
 if(result.kind==='native'){
  assert.equal(result.result.status,'completed');
  const victim=result.result.snapshot.state.find(c=>c.id===foe.id)!;
  assert.ok(victim.conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='fire'&&k.damageFormula==='1d6'&&k.sourceId===actor.id));
  assert.equal(result.result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
 }
}
