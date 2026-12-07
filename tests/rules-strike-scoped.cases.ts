import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat,WeaponAttack,GridTile} from '../src/types/pf2e';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {collectStrikeDamageRiders} from '../src/lib/rules/imports/strikeDamageRiders';
import riderCatalog from '../src/data/compendium/runtime-strike-rider-rules.json';
const feat=(name:string,sourceBook?:string):ImportedFeat=>{
 const record=riderCatalog.records.find(r=>r.name===name);
 const level=Number(/\/level-(\d+)\//.exec(record?.file??'')?.[1]??1);
 return {id:name,name,level,category:'Class',summary:'',ruleStatus:'resolved',actions:'passive',
   ...(sourceBook?{sourceBook}:{}),...(!sourceBook&&record?{publishedFeatSourceId:record.id}:{})};
};
const weapon={id:'knife',name:'Knife',group:'knife',attackBonus:10,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as WeaponAttack;
const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:6,actionsRemaining:3,currentHp:40,maxHp:40,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false} as unknown as Combatant;
const target={...hero,id:'target',side:'enemy' as const,x:1};
const ally1={...hero,id:'ally1',x:1,y:1};
const ally2={...hero,id:'ally2',side:'ally' as const,x:2};
const tiles=new Map<string,GridTile>();
const die=(s:number)=>Math.min(s,4);
const plan=(a:Combatant,w=weapon,crit=false,offGuard=false,state:Combatant[]=[a,target],t=target)=>planStrikeDamage(a,t,w,state,1,crit,offGuard,false,{tileMap:tiles},die);
const pack={...hero,feats:[feat('Pack Attack'),feat('Pack Attack')]};
const packState=[pack,target,ally1,ally2];
const actualPackRider=collectStrikeDamageRiders(pack,target,weapon,packState,{critical:false,offGuard:false,tileMap:tiles}).riders[0];
assert.ok(actualPackRider);
const maxRoll=(s:number)=>s;
import {rollStrikeCheck} from '../src/lib/rules/integration/strikeCheck';
// Contributions affect this roll only, with ordinary typed stacking and natural degrees.
let scopedRolls=[19,4];
const scopedCheck=rollStrikeCheck(hero,target.id,weapon,10,20,()=>scopedRolls.shift()!,{
 misfortune:'fixture:misfortune',modifiers:[{source:'fixture:status',type:'status',value:2}],
 degreeAdjustments:[{source:'fixture:degree',from:'failure',shift:1}],
});
assert.equal(scopedCheck.nat,4);
assert.equal(scopedCheck.total,16);
assert.equal(scopedCheck.degree,'success');
assert.equal(scopedRolls.length,0);
assert.equal(rollStrikeCheck(hero,target.id,weapon,10,20,()=>4).degree,'failure');
let cancelledDraws=0;
const cancelledCheck=rollStrikeCheck(hero,target.id,weapon,10,20,()=>{cancelledDraws++;return 10},{fortune:'fixture:fortune',misfortune:'fixture:misfortune'});
assert.equal(cancelledCheck.fortuneCancelled,true);
assert.equal(cancelledDraws,1);
const substitutedCheck=rollStrikeCheck(hero,target.id,weapon,10,20,()=>{throw Error('unexpected die')},{substitution:{source:'fixture:substitution',value:20,effectType:'fortune'}});
assert.equal(substitutedCheck.degree,'criticalSuccess');

import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {normalizeTraits} from '../src/lib/rules/traits/traitRegistry';
const volleyBow={...weapon,isRanged:true,rangeIncrementFt:100,traits:['Volley 30 ft','Deadly d10']};
const volleyArcher={...hero,feats:[],weapons:[volleyBow]};
for(const spelling of ['Volley 30 ft','volley-30','Volley 30']){
 for(const [squares,expected] of [[5,-2],[6,-2],[7,0]]){
  const defender={...target,x:squares};
  const result=getEffectiveAttackBonus(volleyArcher,{...volleyBow,traits:[spelling]},defender,0);
  assert.equal(result.modifierTrace.find(t=>t.applied&&t.modifier.source==='Volley')?.modifier.value??0,expected);
 }
}
assert.equal(normalizeTraits(['Volley 30 ft','Volley 20 ft'],'weapon').conflicts.includes('volley'),true);
assert.equal(normalizeTraits(['Volley 30 ft garbage'],'weapon').inputs[0].status,'invalid-parameter');
assert.equal(normalizeTraits(['Volley 0 ft'],'weapon').inputs[0].status,'invalid-parameter');

import {supportedStrikeTraits} from '../src/lib/rules/integration/atomicStrike';
for(const traits of [['Deadly d10','Volley 30 ft'],['deadly-d10','fatal-d12'],['Two-Hand d10'],['Fatal Aim d12'],['versatile piercing'],['Versatile P']])assert.equal(supportedStrikeTraits(traits),true,traits.join(','));
for(const traits of [['Deadly d7'],['Fatal d12','Fatal d10'],['Two-Hand 2d10'],['Volley 0 ft'],['Scatter 10 ft'],['unknown-trait']])assert.equal(supportedStrikeTraits(traits),false,traits.join(','));

// Alternate statistics replace the base; situational candidates are stacked once.
const alternateActor={...hero,feats:[],conditions:[]};
const alternateOptions={baseStatistic:{sourceId:'fixture:alternate',total:14,attribute:'int' as const},extraModifiers:[{source:'fixture:status',type:'status' as const,value:2},{source:'fixture:weaker',type:'status' as const,value:1}],modifierAdjustments:[{id:'fixture:adjust',priority:0,target:{source:'fixture:status'},mode:'override' as const,value:3}]};
const alternateResult=getEffectiveAttackBonus(alternateActor,weapon,target,1,alternateOptions);
assert.equal(alternateResult.bonus,12); // 14 - 5 MAP + 3 status
assert.equal(alternateResult.baseStatisticSource,'fixture:alternate');
assert.equal(alternateResult.modifierAdjustmentTrace?.length,1);
assert.equal(getEffectiveAttackBonus(alternateActor,weapon,target,0).bonus,10);
assert.equal(weapon.attackBonus,10);
assert.throws(()=>getEffectiveAttackBonus(alternateActor,weapon,target,0,{...alternateOptions,attackAttributeOverride:'str'}));
assert.throws(()=>getEffectiveAttackBonus(alternateActor,weapon,target,0,{baseStatistic:{sourceId:'',total:14,attribute:'int'}}));

import {settlePendingStrikeRoll} from '../src/lib/rules/integration/atomicStrike';
const pendingRoll={natural:9,bonus:10,ac:20,degreeAdjustments:[{source:'fixture:degree',from:'failure' as const,shift:1 as const}]};
assert.equal(settlePendingStrikeRoll(pendingRoll).degree,'success');
assert.equal(settlePendingStrikeRoll({...pendingRoll,ac:30}).degree,'criticalFailure');
assert.equal(settlePendingStrikeRoll({...pendingRoll,natural:20}).degree,'criticalSuccess');
assert.equal(settlePendingStrikeRoll({...pendingRoll,degreeAdjustments:undefined}).degree,'failure');
assert.equal(settlePendingStrikeRoll(JSON.parse(JSON.stringify(pendingRoll))).degree,'success');

import {snapshotStrikeDamageContributions} from '../src/lib/rules/integration/atomicStrike';
const damageInput={diceOverrides:[{id:'fixture:deferred-faces',priority:0,mode:'faces' as const,value:12}],riderAlterations:[{id:'fixture:deferred-type',targetId:actualPackRider.id,priority:0,property:'damage-type' as const,mode:'override' as const,value:'fire'}]};
const capturedDamage=snapshotStrikeDamageContributions(damageInput)!;
damageInput.diceOverrides[0].value=4;
damageInput.riderAlterations[0].value='cold';
const restoredDamage=JSON.parse(JSON.stringify(capturedDamage));
const deferredDamage=planStrikeDamage(pack,target,weapon,packState,1,false,false,false,{tileMap:tiles,...restoredDamage},maxRoll);
assert.equal(deferredDamage.baseDmg,15);
assert.deepEqual(deferredDamage.extraPackets,[{type:'fire',amount:4,precision:4}]);
assert.deepEqual(deferredDamage.weaponDiceOverrideIds,['fixture:deferred-faces']);
assert.equal(plan(pack,weapon,false,false,packState).baseDmg,11);
assert.equal(snapshotStrikeDamageContributions(),undefined);

import {projectEphemeralModifiers,type EphemeralModifierOccurrence} from '../src/lib/rules/integration/ephemeralModifiers';
import type {RuleContext} from '../src/lib/rules/core/contracts';
const ephemeralSource={id:'fixture:ephemeral',kind:'feat' as const,name:'Fixture'};
const ephemeralContext:RuleContext={actorId:hero.id,targetIds:[target.id,'other'],source:ephemeralSource,actionId:'basic:strike',traits:{},options:['fixture:enabled'],facts:{},instance:{id:'child',rootId:'root',actionId:'basic:strike',actorId:hero.id,mode:'subordinate',parentId:'parent'},roll:{id:'attack-roll',kind:'attack',selector:'attack',subjectId:hero.id,opposingId:target.id}};
const ephemeralRow:EphemeralModifierOccurrence={id:'occurrence',rootId:'root',instanceId:'child',rollId:'attack-roll',originId:hero.id,targetId:target.id,recipient:'origin',modifier:{id:'modifier',source:ephemeralSource,selector:'attack',type:'status',value:2,predicate:{option:'fixture:enabled'}}};
assert.equal(projectEphemeralModifiers(ephemeralContext,[ephemeralRow]).modifiers[0].value,2);
assert.equal(projectEphemeralModifiers({...ephemeralContext,options:[]},[ephemeralRow]).modifiers.length,0);
assert.equal(projectEphemeralModifiers({...ephemeralContext,roll:{...ephemeralContext.roll!,opposingId:'other'}},[ephemeralRow]).modifiers.length,0);
assert.equal(projectEphemeralModifiers({...ephemeralContext,instance:{...ephemeralContext.instance!,id:'sibling'}},[ephemeralRow]).modifiers.length,0);
assert.equal(projectEphemeralModifiers({...ephemeralContext,roll:undefined},[ephemeralRow]).modifiers.length,0);
assert.throws(()=>projectEphemeralModifiers(ephemeralContext,[ephemeralRow,ephemeralRow]));
const ephemeralSave:RuleContext={...ephemeralContext,roll:{id:'save-roll',kind:'save',selector:'fortitude',subjectId:target.id,opposingId:hero.id}};
const targetEffect:EphemeralModifierOccurrence={...ephemeralRow,rollId:'save-roll',recipient:'target',modifier:{...ephemeralRow.modifier,selector:'fortitude',value:-2}};
assert.equal(projectEphemeralModifiers(ephemeralSave,[targetEffect]).modifiers[0].value,-2);
assert.equal(projectEphemeralModifiers(ephemeralSave,[{...targetEffect,recipient:'origin'}]).modifiers.length,0);
assert.equal(projectEphemeralModifiers(ephemeralContext,[targetEffect]).modifiers.length,0);

import {getEffectiveAC} from '../src/lib/rules/combat/statistics';
const defenseContext:RuleContext={...ephemeralContext,roll:{id:'defense-roll',kind:'attack',selector:'ac',subjectId:target.id,opposingId:hero.id}};
const defenseRow:EphemeralModifierOccurrence={...ephemeralRow,id:'defensive',rollId:'defense-roll',recipient:'target',modifier:{...ephemeralRow.modifier,selector:'ac',type:'circumstance',value:2}};
const defenseModifiers=projectEphemeralModifiers(defenseContext,[defenseRow]).modifiers;
assert.equal(defenseModifiers.length,1);
const defenseTarget={...target,ac:20,feats:[],conditions:[]};
const defenseAttacker={...hero,feats:[]};
const defenseState=[defenseAttacker,defenseTarget];
const baseDefense=getEffectiveAC(defenseTarget,defenseAttacker,defenseState,tiles,{ranged:true});
const scopedDefense=getEffectiveAC(defenseTarget,defenseAttacker,defenseState,tiles,{ranged:true,extraCircumstanceAC:1,extraModifiers:defenseModifiers});
assert.equal(scopedDefense.ac,baseDefense.ac+2);
assert.equal(scopedDefense.modifierTrace.find(t=>t.modifier.source==='Defensive reaction')?.applied,false);
assert.equal(getEffectiveAC(defenseTarget,defenseAttacker,defenseState,tiles,{ranged:true}).ac,baseDefense.ac);
assert.equal(projectEphemeralModifiers(ephemeralContext,[defenseRow]).modifiers.length,0);
assert.equal(defenseTarget.ac,20);
