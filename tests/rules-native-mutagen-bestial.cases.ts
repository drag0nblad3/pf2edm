import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem,WeaponAttack} from '../src/types/pf2e';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {getEffectiveAttackBonus,resolveCombatSkillCheck,resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {getClassWeaponRank,getWeaponSpecializationBonus} from '../src/lib/pf2eClassProgression';
import {canApplyBestialMutagen,reconcileMutagenWeapons,verifiedMutagenWeapon} from '../src/lib/rules/integration/mutagenWeapons';
import {dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {weaponReady} from '../src/lib/playerEquipmentRules';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
for(const [id,level,bonus,seconds,dice,clawDie,jawsDie] of [
 ['IQK9N2mEOyAj3iWU',1,1,60,1,4,6],['VISk5uLPVIvNWovB',3,2,600,2,6,8],
 ['gDheph8YteBtnyKp',11,3,3600,3,8,10],['nS75vsM3x5jxlUqn',17,4,3600,4,8,10]
] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const item:ConsumableItem={id:'bestial-dose',name:source.n,equipmentSourceId:source.id,category:'elixir',quantity:1,usedThisSession:0};
 const rank=getClassWeaponRank('Fighter',level,'unarmed','brawling',undefined),spec=getWeaponSpecializationBonus('Fighter',level,rank),potency=2,str=3;
 const fist:WeaponAttack={id:'ordinary-unarmed',name:'Ordinary fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',attackBonus:str+level+rank+potency,potency,striking:3,damageDice:4,damageDie:4,damageBonus:str+spec,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:['unarmed','agile','finesse']};
 const owner:Combatant={...hero,level,className:'Fighter',size:'Medium',playerAttributes:{str,dex:2,con:1,int:0,wis:0,cha:0},skills:{athletics:6,acrobatics:6,stealth:6},saves:{fortitude:5,reflex:5,will:5},feats:[],conditions:[],weapons:[fist],consumables:[item],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
 const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120};
 assert.equal(canApplyBestialMutagen(owner),true);
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'bestial:'+id,owner.id,item.id,g,{next:()=>{throw Error('Uncontested mutagen rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Bestial activation failed: '+id);
 const after=result.result.snapshot.state[0],claw=after.weapons[1],jaws=after.weapons[2];
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.weapons.length,3);
 assert.equal(claw.damageDice,dice);assert.equal(jaws.damageDice,dice);
 assert.equal(claw.damageDie,clawDie);assert.equal(jaws.damageDie,jawsDie);
 assert.equal(claw.striking,0);assert.equal(jaws.striking,0);
 assert.equal(weaponReady(after,claw),true);
 assert.equal(getEffectiveAttackBonus(after,fist,null,0).bonus,getEffectiveAttackBonus(owner,fist,null,0).bonus+Math.max(0,bonus-potency));
 assert.equal(getEffectiveAttackBonus(after,jaws,null,0).bonus,str+level+rank+Math.max(bonus,potency));
 assert.equal(resolveCombatSkillCheck(after,'athletics').total,resolveCombatSkillCheck(owner,'athletics').total+bonus);
 for(const sk of ['acrobatics','stealth'] as const)assert.equal(resolveCombatSkillCheck(after,sk).total,resolveCombatSkillCheck(owner,sk).total-2);
 assert.equal(resolveEffectSave(after,'reflex').total,resolveEffectSave(owner,'reflex').total-2);
 const unit=rank>=8?4:rank>=6?3:rank>=4?2:0;
 assert.equal(jaws.damageBonus,str+(bonus===4?Math.max(spec,spec>0?2*unit:unit):spec));
 const strike=planStrikeDamage(after,enemy,jaws,[after,enemy],1,false,false,false,undefined,()=>1);
 assert.equal(strike.baseDmg,dice+jaws.damageBonus);
 assert.equal(reconcileMutagenWeapons(after),after);
 assert.equal(verifiedMutagenWeapon(after,jaws),true);
 assert.equal(verifiedMutagenWeapon(after,{...jaws,damageBonus:jaws.damageBonus+100}),false);
 const foe:Combatant={...enemy,x:after.x+1,y:after.y,zFt:after.zFt,size:'Medium',currentHp:100,maxHp:100,ac:str+level+rank+Math.max(bonus,potency)+10,reactionAvailable:false,hasCritSpecialization:false};
 const snapshot=initialCombatantSnapshot([after,foe]);
 const hit=dispatchCombatAction(snapshot,strikeRequest('bestial-strike:'+id,after.id,foe.id,jaws.id),snapshot.revision,{...defensiveGeometry,strike:g},{next:()=>0.5});
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
 assert.equal(hit.snapshot.state.find(c=>c.id===after.id)?.actionsRemaining,1);
 assert.ok(hit.snapshot.state.find(c=>c.id===foe.id)!.currentHp<100);
 const expired=advanceCombatOwnedEffects(after,{kind:'time',nowSeconds:120+seconds});
 assert.deepEqual(expired.weapons,[fist]);
 assert.equal(weaponReady(expired,jaws),false);
 assert.equal(resolveEffectSave(expired,'reflex').total,resolveEffectSave(owner,'reflex').total);
 assert.equal(canApplyBestialMutagen({...owner,weapons:[{...fist,potency:undefined}]}),false);
}
console.log('Bestial: four source tiers, fixed claw/jaws, typed unarmed bonus, specialization, drawbacks, expiry and unverified-source rejection');
