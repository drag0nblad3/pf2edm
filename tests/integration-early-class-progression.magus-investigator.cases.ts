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
