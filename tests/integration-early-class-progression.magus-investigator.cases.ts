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

import {recordWeaponAttempt,weaponTurnId} from '../src/lib/rules/integration/weaponHistory';
import {twofoldTineIntensified} from '../src/lib/rules/integration/magusTwofoldTine';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
{
 const left={...sword,id:'left',handsRequired:1 as const,attackHands:1 as const};
 const right={...sword,id:'right',handsRequired:1 as const,attackHands:1 as const};
 const spare={...sword,id:'spare',handsRequired:1 as const,attackHands:1 as const};
 const magus:Combatant={...hero,className:'Magus',playerSubclass:'Twofold Tine',stanceState:classStanceState('Arcane Cascade'),
  weapons:[left,right,spare],heldWeaponHands:{left:1,right:1},shieldHeld:false,freeHands:0};
 const target={...enemy,maxHp:200,currentHp:200};
 const turnId=weaponTurnId(magus,magus.id,1)!;
 const attempt={id:'first',turnId,weaponId:left.id,targetId:enemy.id,outcome:'failure' as const};
 const history=recordWeaponAttempt(magus,attempt);
 assert.equal(history[0].twofoldTineWeaponId,right.id);
 const after={...magus,weaponAttemptsThisTurn:history};
 const damage=(actor:Combatant,w:typeof left,turn:string|undefined,crit=false)=>planStrikeDamage(actor,target,w,[actor,target],1,crit,false,false,{weaponHistoryTurnId:turn},()=>1).extraPackets.filter(p=>p.type==='force').reduce((n,p)=>n+p.amount,0);
 assert.equal(damage(magus,right,turnId),1);
 assert.equal(damage(after,left,turnId),1);
 assert.equal(damage(after,right,turnId),2);
 assert.equal(damage(after,right,turnId,true),4);
 assert.equal(damage({...after,level:7},right,turnId),4);
 assert.equal(damage({...after,level:15},right,turnId),6);
 assert.equal(damage(after,right,weaponTurnId(magus,magus.id,2)),1);
 assert.equal(damage(after,right,undefined),1);
 assert.equal(damage({...after,stanceState:undefined},right,turnId),0);
 assert.equal(damage({...after,playerSubclass:'Starlit Span'},right,turnId),1);
 assert.equal(damage({...after,heldWeaponHands:{left:1,spare:1}},spare,turnId),1);
 const replacement={...after,heldWeaponHands:{left:1,spare:1}};
 assert.equal(recordWeaponAttempt(replacement,{...attempt,outcome:'success'})[0].twofoldTineWeaponId,right.id);
 assert.equal(recordWeaponAttempt({...magus,stanceState:undefined},attempt)[0].twofoldTineWeaponId,undefined);
 assert.equal(recordWeaponAttempt({...magus,heldWeaponHands:{left:2}},attempt)[0].twofoldTineWeaponId,undefined);
 assert.equal(recordWeaponAttempt({...magus,weapons:[left,{...right,isRanged:true}]},attempt)[0].twofoldTineWeaponId,undefined);
 assert.equal(recordWeaponAttempt({...magus,heldWeaponHands:{left:1}}, {...attempt,twofoldTineWeaponId:right.id})[0].twofoldTineWeaponId,undefined);
 assert.equal(twofoldTineIntensified(JSON.parse(JSON.stringify(after)),right,turnId),true);
 const first=dispatchCombatAction(initialCombatantSnapshot([magus,target]),strikeRequest('twofold:first',magus.id,target.id,left.id),0,geometry,new SeededRandom(42));
 assert.ok(first.route.route==='resolver'&&first.route.result.status==='completed',JSON.stringify(first.route));
 const owner=first.snapshot.state.find(a=>a.id===magus.id)!;
 assert.equal(owner.weaponAttemptsThisTurn?.[0]?.twofoldTineWeaponId,right.id);
 assert.equal(twofoldTineIntensified(owner,right,turnId),true);
 const second=dispatchCombatAction(first.snapshot,strikeRequest('twofold:second',magus.id,target.id,right.id),first.snapshot.revision,geometry,new SeededRandom(42));
 assert.ok(second.route.route==='resolver'&&second.route.result.status==='completed',JSON.stringify(second.route));
 assert.equal(second.snapshot.state.find(a=>a.id===magus.id)?.weaponAttemptsThisTurn?.[1]?.twofoldTineWeaponId,left.id);
}
