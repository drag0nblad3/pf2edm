import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {NO_SCAR,settleInitiativeSpark,empoweredBodyIkon,exemplarSparkRequest,exemplarEpithetTargets} from '../src/lib/rules/integration/exemplarSpark';
import {ownedTranscendenceEpithet} from '../src/lib/rules/imports/exemplarEpithet';
import {advanceScopedEffects} from '../src/lib/rules/effects/sourceScopedEffects';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
const actor={id:'exemplar',side:'pc',className:'Exemplar',level:3,conditions:[],currentHp:5,maxHp:30,tempHp:0,defeated:false,actionsRemaining:3} as unknown as Combatant;
const scar='class-features:9mYcuun58wYNL1Ci',gaze='class-features:hfn5w8ZuI22vfimn';
const weapon:WeaponAttack={id:'sword',name:'Sword',group:'sword',attackBonus:7,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',traits:[],isRanged:false,reachFt:5,reload:0,propertyRunes:[]};

// The Proud uses the actual roll target for both signs of its status modifier.
import {PROUD,PROUD_EFFECT} from '../src/lib/rules/imports/exemplarEpithet';
import {targetScopedRollModifiers,proudCheckpointIssue,applyTargetScopedDamageModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
import {getEffectiveAttackBonus,resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
{
 const encounter={id:'proud',gridWidth:8,gridHeight:8,ambientLight:'bright'} as import('../src/types/pf2e').CombatEncounterData;
 const tileMap=new Map(),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:2,turnOwnerId:actor.id,nowSeconds:100};
 const geometry={encounter,tileMap,strike};
 const draft=createRecommendedDraft('Exemplar',3);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='rootEpithet'?{...c,value:'The Proud'}:c)});
 const fixture:Combatant={...actor,name:'Exemplar',feats:sheet.feats,x:0,y:0,zFt:0,vision:'normal',weapons:[weapon],attacksThisTurn:0,heroPoints:0,speedFt:25,reactionAvailable:true,initiative:20,ac:18,saves:{fortitude:8,reflex:6,will:6},skills:{athletics:8} as Combatant['skills'],traits:[],immunities:[],languages:['Common'],perception:5};
 const owner=settleInitiativeSpark(fixture,encounter.id,scar)!;
 const foe:Combatant={...fixture,id:'foe',name:'Foe',side:'enemy',className:'Fighter',feats:[],x:1};
 const ally:Combatant={...fixture,id:'ally',name:'Ally',className:'Fighter',feats:[],x:2};
 assert.equal(ownedTranscendenceEpithet(owner),PROUD);
 const request=exemplarSparkRequest('proud',owner.id,NO_SCAR,gaze,undefined,foe.id);
 const result=dispatchCombatAction(initialCombatantSnapshot([owner,foe,ally]),request,0,geometry,{next:()=>0.5}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 const [next,marked]=result.state;
 assert.equal(next.actionsRemaining,2);
 assert.equal(empoweredBodyIkon(next),gaze);
 assert.equal(marked.sourceScopedEffects?.filter(e=>e.sourceId===PROUD_EFFECT).length,1);
 for(const [target,delta] of [[next,1],[ally,-1]] as const){
  assert.equal(getEffectiveAttackBonus(marked,weapon,target).bonus-getEffectiveAttackBonus(foe,weapon,target).bonus,delta);
  assert.equal(resolveTargetedCombatSkillCheck(marked,'athletics',target,'trip').total-resolveTargetedCombatSkillCheck(foe,'athletics',target,'trip').total,delta);
  assert.equal(planStrikeDamage(marked,target,weapon,result.state,2,false,false,false,undefined,()=>4).baseDmg-planStrikeDamage(foe,target,weapon,[next,foe,ally],2,false,false,false,undefined,()=>4).baseDmg,delta);
 }
 assert.deepEqual(targetScopedRollModifiers(marked,'attack'),[]);
 assert.equal(proudCheckpointIssue(result.state,marked),undefined);
 assert.equal(proudCheckpointIssue([{...next,feats:[]},marked,ally],marked),'Invalid Proud epithet effect');
 assert.equal(proudCheckpointIssue(result.state,{...marked,side:'pc'}),'Invalid Proud epithet effect');
 const packets=[{type:'fire',amount:8}];
 assert.deepEqual(applyTargetScopedDamageModifiers(packets,marked,next.id),[{type:'fire',amount:9}]);
 assert.deepEqual(applyTargetScopedDamageModifiers(packets,marked,ally.id),[{type:'fire',amount:7}]);
 assert.deepEqual(applyTargetScopedDamageModifiers(packets,marked,next.id,2),packets);
 assert.deepEqual(applyTargetScopedDamageModifiers(packets,marked,ally.id,2),[{type:'fire',amount:7}]);
 assert.deepEqual(applyTargetScopedDamageModifiers([{type:'fire',amount:1}],marked,ally.id),[{type:'fire',amount:1}]);
 const mixed=[...packets,{type:'cold',amount:2}];
 assert.deepEqual(applyTargetScopedDamageModifiers(mixed,marked,next.id),mixed);
 const expired={...marked,sourceScopedEffects:advanceScopedEffects(marked.sourceScopedEffects??[],{kind:'turn',actorId:owner.id,boundary:'start'}).active};
 assert.deepEqual(targetScopedRollModifiers(expired,'attack',next.id),[]);
 assert.deepEqual(exemplarEpithetTargets([owner,{...foe,languages:['Draconic']}],owner,strike),[]);
}

// The Deft's skill training is acquired already; retain its real source floor.
import {classSkillRankFloors} from '../src/lib/classSkillFloors';
{
 const draft=createRecommendedDraft('Exemplar',3);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='rootEpithet'?{...c,value:'The Deft'}:c)});
 assert.equal(classSkillRankFloors('Exemplar',3,sheet.feats).thievery,2);
 assert.ok(sheet.skills.thievery.profRank>=2);
 assert.equal(classSkillRankFloors('Exemplar',3,[]).thievery,undefined);
}
