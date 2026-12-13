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

import {searchEquipment} from '../src/lib/equipmentCompendium';
import {projectTwistingTreeStaff} from '../src/lib/rules/integration/magusTwistingTree';
import {liveWeaponTraitProfile} from '../src/lib/rules/integration/weaponHistory';
import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {wieldedParryWeapon,settleWeaponParry,weaponParryAC,reconcileWeaponParry} from '../src/lib/rules/traits/weaponParry';
import {ordinaryAthleticsAvailable} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
{
 const source=searchEquipment({type:'weapon',query:'staff'}).find(e=>e.rm&&e.baseItem==='staff'&&e.n==='Staff'&&e.category==='simple'&&e.usage==='held-in-one-hand');
 assert.ok(source);
 const staff={...sword,id:'staff',name:'Staff',equipmentSourceId:source.id,group:'club' as const,weaponCategory:'simple' as const,damageDie:4,damageType:'bludgeoning',traits:['Two-Hand d8'],reachFt:5,handsRequired:1 as const,attackHands:1 as const};
 const magus:Combatant={...hero,className:'Magus',playerSubclass:'Twisting Tree',weapons:[staff],heldWeaponHands:{staff:1},shieldHeld:false,freeHands:1,skills:{athletics:8} as Combatant['skills']};
 const two={...magus,heldWeaponHands:{staff:2},freeHands:0};
 const target={...enemy,x:2,y:0,saves:{fortitude:5,reflex:5,will:5},reactionAvailable:false};
 assert.equal(liveWeaponTraitProfile(magus,staff,target.id).normalDie,6);
 assert.equal(liveWeaponTraitProfile(magus,staff,target.id).agile,true);
 assert.equal(liveWeaponTraitProfile(two,staff,target.id).normalDie,8);
 assert.equal(liveWeaponTraitProfile(two,staff,target.id).agile,false);
 assert.equal(getEffectiveAttackBonus(magus,staff,null,1).bonus,getEffectiveAttackBonus(two,staff,null,1).bonus+1);
 assert.equal(meleeReachFt(magus,staff),5);
 assert.equal(meleeReachFt(two,staff),10);
 assert.equal(wieldedParryWeapon(magus,staff.id),undefined);
 assert.ok(wieldedParryWeapon(two,staff.id));
 const parried=settleWeaponParry(two,staff.id,{encounterId:'staff-test',turnOwnerId:two.id});
 assert.equal(weaponParryAC(parried)[0]?.value,1);
 const released=reconcileWeaponParry({...parried,heldWeaponHands:{staff:1},freeHands:1});
 assert.equal(weaponParryAC(released).length,0);
 assert.equal(ordinaryAthleticsAvailable([two,target],two.id,target.id,'trip',false,geometry.strike),true);
 assert.equal(ordinaryAthleticsAvailable([magus,target],magus.id,target.id,'trip',false,geometry.strike),false);
 for(const other of [{...magus,className:'Fighter'},{...magus,playerSubclass:'Laughing Shadow'},{...magus,heldWeaponHands:{staff:0}},{...magus,masterCombatantId:'other'}]){
  assert.equal(projectTwistingTreeStaff(other,staff),staff);
 }
 const forged={...staff,equipmentSourceId:undefined};
 assert.equal(projectTwistingTreeStaff(magus,forged),forged);
 assert.equal(staff.damageDie,4);
 assert.deepEqual(staff.traits,['Two-Hand d8']);
}
