import assert from 'node:assert/strict';
import {timedConsumableGrant,reviewedTimedDoseExpiresWithin} from '../src/lib/rules/integration/timedConsumableEffects';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {hero,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {reviewedRecoveryLock,activeReviewedMutagens} from '../src/lib/rules/integration/reviewedMutagenLifecycle';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {combatVitality} from '../src/lib/rules/integration/dyingState';
import {settledEncounterVitality,sessionVitality,settleTreatmentVitality,settleNightlyVitality} from '../src/lib/rules/integration/sessionVitality';
import {healHp} from '../src/lib/rules/effects/vitality';
import {getEffectiveAttackBonus,resolveEffectSave,resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {resolveSpellAttackModifier} from '../src/lib/rules/integration/spellChecks';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {probePartyConsumables} from '../src/lib/rules/integration/partyConsumableGreenlight';
import {grantCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
for(const [id,bonus,speed,seconds] of [
 ['5MKBwpE401uz4kNN',1,5,60],['n52BSbZsnx4Vmt2p',2,10,600],
 ['eQDTsetadI8u8Kc0',3,15,3600],['4GXzTN6iSDGfYEAi',4,20,3600]
] as const){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source.t.includes('mutagen'));
 const dose:ConsumableItem={id:'quicksilver-dose',name:source.n,equipmentSourceId:source.id,category:'elixir',quantity:1,usedThisSession:0};
 const weapon={...hero.weapons[0],attackAttribute:'dex' as const,potency:2,attackBonus:12};
 const owner:Combatant={...hero,level:5,currentHp:50,maxHp:50,tempHp:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],weapons:[weapon],skills:{acrobatics:7,stealth:7,thievery:7,athletics:7},saves:{fortitude:8,reflex:8,will:8},feats:[],className:undefined,consumables:[dose],heldWeaponHands:{},heldItemHands:{'held-dose':1},carriedItems:[{id:'held-dose',name:dose.name,hands:1,drawAllowed:true,consumableId:dose.id}],freeHands:1,speedFt:25};
 const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120};
 const activate=(a:Combatant,request:string)=>{
  const r=routeNativeHealingConsumable(initialCombatantSnapshot([a]),request,a.id,dose.id,g,{next:()=>{throw Error('Unexpected Quicksilver roll');}});
  if(r.kind!=='native'||r.result.status!=='completed')throw Error('Quicksilver activation failed: '+id);
  return r.result.snapshot.state[0];
 };
 const after=activate(owner,'quicksilver:'+id),effect=activeReviewedMutagens(after.conditions)[0];
 assert.equal(after.currentHp,40);
 assert.equal(after.maxHp,50);
 assert.equal(effect.unrecoverableHp,10);
 assert.equal(reviewedRecoveryLock(after.conditions),10);
 assert.equal(combatVitality(after).maxHp,50);
 assert.equal(effect.expiresAtSeconds,120+seconds);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(movementAllowanceFt(after,[after],'stride'),25+speed);
 for(const skill of ['acrobatics','stealth','thievery'] as const)assert.equal(resolveCombatSkillCheck(after,skill).total,resolveCombatSkillCheck(owner,skill).total+bonus);
 assert.equal(resolveCombatSkillCheck(after,'athletics').total,resolveCombatSkillCheck(owner,'athletics').total);
 assert.equal(resolveEffectSave(after,'reflex').total,resolveEffectSave(owner,'reflex').total+bonus);
 assert.equal(resolveEffectSave(after,'fortitude').total,resolveEffectSave(owner,'fortitude').total-2);
 assert.equal(resolveEffectSave(after,'will').total,resolveEffectSave(owner,'will').total);
 assert.equal(getEffectiveAttackBonus(after,weapon,null,0).bonus,getEffectiveAttackBonus(owner,weapon,null,0).bonus+Math.max(0,bonus-2));
 const strWeapon={...weapon,attackAttribute:'str' as const};
 assert.equal(getEffectiveAttackBonus(after,strWeapon,null,0).bonus,getEffectiveAttackBonus(owner,strWeapon,null,0).bonus);
 assert.equal(resolveSpellAttackModifier(after,10,{onOwnTurn:true,attribute:'dex'}).total,resolveSpellAttackModifier(owner,10,{onOwnTurn:true,attribute:'dex'}).total+bonus);
 assert.equal(applyCombatHealing([after],owner.id,99).restored,0);
 const hit=applyCombatDamage([after],{targetId:owner.id,rawDamage:8,damageType:'fire'},owner.id,()=>10).state[0];
 assert.equal(hit.currentHp,32);
 assert.equal(applyCombatHealing([hit],owner.id,99).state[0].currentHp,40);
 const carried=settledEncounterVitality(hit);
 assert.equal(reviewedRecoveryLock(carried.conditions),10);
 assert.equal(sessionVitality(owner,carried.hp,carried.conditions).maxHp,50);
 assert.equal(healHp(sessionVitality(owner,carried.hp,carried.conditions),99).hp,40);
 assert.equal(settleTreatmentVitality(owner,carried.hp,carried.conditions,99,0,true).hp,40);
 const rested=settleNightlyVitality(owner,carried.hp,carried.conditions,99);
 assert.equal(rested.hp,50);
 assert.equal(reviewedRecoveryLock(rested.conditions),0);
 const expired=advanceCombatOwnedEffects(after,{kind:'time',nowSeconds:120+seconds});
 assert.equal(reviewedRecoveryLock(expired.conditions),0);
 assert.equal(expired.currentHp,40);
 assert.equal(applyCombatHealing([expired],owner.id,99).state[0].currentHp,50);
 assert.equal(movementAllowanceFt(expired,[expired],'stride'),25);
 const shielded=activate(grantCombatTemporaryHp(owner,4,'prior-pool'),'quicksilver-shielded:'+id);
 assert.equal(shielded.tempHp,0);
 assert.equal(shielded.currentHp,44);
 assert.equal(reviewedRecoveryLock(shielded.conditions),6);
 assert.equal(applyCombatHealing([shielded],owner.id,99).restored,0);
 assert.equal(reviewedRecoveryLock([{...effect,sourceId:'equipment:unreviewed'}]),0);
 assert.equal(probePartyConsumables({...owner,sourceCharacterId:'quicksilver-probe'},g.encounter)[0].activationVerified,true);
}
console.log('Four Quicksilver tiers: actual damage, non-recoverable loss, temp HP, source expiry, combat/session healing and typed attack stacking');

/** Nightly rest is a proven eight-hour interval, even without a precise clock.
 * Do not perpetuate short timed bonuses, or truncate a 24-hour absolute grant. */
{
 const make=(id:string,now:number|undefined=120)=>{
  const source=lookupEquipment('equipment:'+id)!;
  const item:ConsumableItem={id:'rest-dose:'+id,name:source.n,equipmentSourceId:source.id,category:'elixir',quantity:1,usedThisSession:0};
  const grant=timedConsumableGrant(item,now,hero.id);
  assert.ok(grant);
  return grant;
 };
 const short=['5ftFTiKY0BMvhzL9','FZ6SMwiei6NnEp3e','cqTCg6C0lvYUKQmx','xE0EdDrf734l2fQH','mj9i9GeQTADByNPZ','TMtQnY6yvIRCpK9v','1kNp6yOS0aZPBPzZ','ktjFOp3U0wQD9t0Z','mHTOxBHwCnChS12G'].map(id=>make(id));
 const long=make('UqinuuCWePTYGhVO');
 const forged={...short[0],sourceId:'equipment:unknown'};
 const partialLong={...make('UqinuuCWePTYGhVO',NaN),durationRounds:120};
 assert.ok(short.every(c=>reviewedTimedDoseExpiresWithin(c,28800)));
 assert.equal(reviewedTimedDoseExpiresWithin(long,28800),false);
 assert.equal(reviewedTimedDoseExpiresWithin(forged,28800),false);
 assert.equal(reviewedTimedDoseExpiresWithin(partialLong,28800),true);
 assert.equal(reviewedTimedDoseExpiresWithin(short[0],-1),false);
 const pc={maxHp:50,level:5};
 const rest=settleNightlyVitality(pc,40,[...short,long,forged,partialLong],10);
 assert.deepEqual(rest.conditions,[long,forged]);
 assert.equal(rest.hp,50);
}
