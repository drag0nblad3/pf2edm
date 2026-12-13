import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classStanceState,arcaneCascadeStrikeDamage} from '../src/lib/earlyClassFeatures';
import {resolveRolledEffectSave,getEffectiveSave} from '../src/lib/rules/combat/statistics';
import {explorationSkillModifier,keenRecollectionProficiency} from '../src/lib/rules/exploration/untrainedImprovisation';
import {keenRecollectionBonus} from '../src/lib/rules/combat/recallKnowledge';
import {hero,blocker,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import type {Combatant} from '../src/types/pf2e';
{
 const actor:Combatant={...blocker,className:'Magus',playerSubclass:'Sparkling Targe',stanceState:classStanceState('Arcane Cascade'),saves:{fortitude:5,reflex:5,will:5}};
 const roll=(a:Combatant,magical:boolean,extra:Parameters<typeof resolveRolledEffectSave>[5]=[])=>resolveRolledEffectSave(a,'reflex',10,15,[],extra,undefined,{magical}).total;
 assert.equal(roll(actor,true),7);
 assert.equal(roll(actor,false),5);
 assert.equal(getEffectiveSave(actor,'reflex'),5);
 assert.equal(roll({...actor,stanceState:undefined},true),5);
 assert.equal(roll({...actor,shieldHeld:false},true),5);
 assert.equal(roll({...actor,shield:{...actor.shield!,currentHp:0}},true),5);
 assert.equal(roll({...actor,playerSubclass:'Laughing Shadow'},true),5);
 assert.equal(roll(actor,true,[{source:'cover',type:'circumstance',value:3}]),8);
 assert.equal(roll({...actor,shield:undefined,shieldHeld:false,conditions:[{name:'Magic Shield'}]},true),6);
 const shadow:Combatant={...hero,className:'Magus',playerSubclass:'Laughing Shadow',stanceState:classStanceState('Arcane Cascade'),heldWeaponHands:{[sword.id]:1},shieldHeld:false,freeHands:1};
 assert.equal(arcaneCascadeStrikeDamage(shadow,sword,true)?.amount,3);
 assert.equal(arcaneCascadeStrikeDamage({...shadow,heldItemHands:{potion:1}},sword,true)?.amount,1);
 assert.equal(arcaneCascadeStrikeDamage({...shadow,combatGrabHands:1},sword,true)?.amount,1);
}
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Investigator',3));
 const base={...pc,skills:{...pc.skills,arcana:{profRank:0 as const,modifier:pc.attributes.int}},feats:[]};
 assert.equal(keenRecollectionProficiency(base,'arcana',0,pc.attributes.int,pc.attributes),3);
 assert.equal(explorationSkillModifier(base,'arcana','recall-knowledge-ancient-history'),pc.attributes.int+3);
 assert.equal(explorationSkillModifier(base,'arcana','identify-magic'),pc.attributes.int);
 assert.equal(explorationSkillModifier({...base,level:2},'arcana','recall-knowledge'),pc.attributes.int);
 assert.equal(explorationSkillModifier({...base,className:'Rogue'},'arcana','recall-knowledge'),pc.attributes.int);
 assert.equal(keenRecollectionProficiency(base,'arcana',2,pc.attributes.int,pc.attributes),0);
 assert.equal(keenRecollectionProficiency(base,'arcana',0,pc.attributes.int+1,pc.attributes),0);
 const actor:Combatant={...hero,className:'Investigator',level:3,playerAttributes:pc.attributes,skillRanks:{arcana:0},skills:{...hero.skills,arcana:pc.attributes.int}};
 assert.equal(keenRecollectionBonus(actor,'arcana'),3);
}

import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamageMitigation';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
{
 const magus={...hero,className:'Magus',level:1,playerSubclass:'Inexorable Iron',stanceState:classStanceState('Arcane Cascade'),resistances:[],weaknesses:[],immunities:[]};
 const spell={targetId:magus.id,rawDamage:10,damageType:'fire',extra:{spell:true,attackerId:enemy.id}};
 assert.equal(resolveCombatDamageMitigation([magus,enemy],magus,spell).total,9);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],{...magus,resistances:[{type:'fire',value:3}]},spell).total,7);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],{...magus,resistances:[{type:'all',value:3}]},spell).total,7);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],magus,{...spell,extra:{attackerId:enemy.id}}).total,10);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],magus,{...spell,extra:{attackerId:enemy.id,damageSource:{directEffectTraits:['fire','impulse']}}}).total,9);
 assert.equal(resolveCombatDamageMitigation([magus,enemy],magus,{...spell,extra:{...spell.extra,packets:[{amount:5,type:'fire'},{amount:5,type:'fire'}]}}).total,9);
 const mixed={...spell,extra:{...spell.extra,packets:[{amount:5,type:'fire'},{amount:5,type:'cold'}]}};
 assert.equal(resolveCombatDamageMitigation([magus,enemy],{...magus,resistances:[{type:'fire',value:3}]},mixed).total,6);
 const target={...enemy,currentHp:40,maxHp:40};
 const damage=planStrikeDamage(magus,target,sword,[magus,target],1,false,false,false,undefined,()=>4);
 assert.equal(damage.cascadeOnly,true);
 assert.equal(damage.weaponComponentPackets,1);
 assert.deepEqual(damage.extraPackets,[{amount:1,type:'force'}]);
 assert.equal(strikeDamageSource(magus,sword,{mixed:damage.extraPackets.length>damage.weaponComponentPackets})?.magical,true);
 const lethalTarget={...enemy,ac:5,currentHp:1,maxHp:20};
 const weapon={...sword,traits:['Nonlethal']};
 const nonlethalMagus={...magus,weapons:[weapon]};
 const result=dispatchCombatAction(initialCombatantSnapshot([nonlethalMagus,lethalTarget]),strikeRequest('cascade-nonlethal',magus.id,lethalTarget.id,weapon.id),0,geometry,new SeededRandom(42));
 assert.equal(result.route.route,'resolver');
 assert.equal(result.snapshot.state.find(a=>a.id===lethalTarget.id)?.defeated,true);
 assert.ok(result.snapshot.state.find(a=>a.id===lethalTarget.id)?.conditions.some(k=>k.name==='Unconscious'));
}
