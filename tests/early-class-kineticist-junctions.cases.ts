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
}
