import type {DamageSacrifice} from './protectorsSacrifice';
import {applyWeaponStuck,planWeaponStuck} from './stuckWeapon';
import {settleContainmentDamageRupture} from './internalContainment';
import {corrosiveCriticalShieldDamage,shockArcTargets} from './propertyRuneRiders';
import {prepareAutomaticShieldBlock} from './automaticShieldBlock';
import {strikeDamageInput} from './strikeDamageInput';
import {settleInnerFireStrike} from './innerFireContact';
import {settleTigerPush} from './tigerSlashPush';
import {settleMetalContact} from './metalJunctionContact';
import {applySubmergedAirLoss} from './aquaticBreath';
import type {Combatant,DamagePacket,DamageComponent,ConditionInstance} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,Json,StateChange,RuleEvent} from '../core/contracts';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import type {BoneArmorPlan} from './ruggedTravel';
import type {StrikeSplashFollowup} from './strikeSplashSettlement';
import {settleCriticalFollowup,settleHitSaveRider,type CriticalFollowup} from './criticalSpecializationFollowups';
import {settlePressMove,type PressMovePlan} from './strikePressMovement';
import {settleStrikeAffliction,type StrikeAfflictionPlan} from './strikeAffliction';
import {settleStrikeAmmunition,type StrikeAmmunitionPlan} from './strikeAmmunition';
import {settleStrikeSaveRider,type StrikeSaveRiderPlan} from './strikeSaveRider';
import {crashHitChange} from './exemplarCrash';
import {applyCombatDamage,type RegenerationDamageAuthority} from './combatDamage';
import {directRegenerationDamageAuthority} from './nativeRegenerationAuthority';
import {classOrSpellDC,resolveRolledEffectSave} from '../combat/statistics';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {dieRollerFromRandom} from '../resolution/checks';
import {mitigationEventFields} from '../combat/attackVfx';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {applyStrikeChange,shockArcDamageInput,STRIKE_FELLS} from './strikeChanges';
import {isAirborne} from '../combat/groundContact';
import {settleContactSave,settleCriticalRecoil,settleCriticalVulnerability} from './criticalRecoil';
import {settleStrikeContactRetaliation} from './strikeContactRetaliation';
import type {StrikeGeometry} from './atomicStrike';
import {strikeVariant} from './strikeVariants';
import {strikeSource,STRIKE} from './atomicStrike';
import {ancestryHitConditions,hungryGoblinHp,HUNGRY_GOBLIN} from '../../ancestryCombatPassives';

const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
function event(instance:ActionInstance,phase:RuleEvent['type'],targetId:string,data:RuleEvent['data']):RuleEvent{
 return {id:instance.id+':'+phase,type:phase,transactionId:instance.rootId,actorId:instance.actorId,actionId:STRIKE,targetIds:[targetId],instance,data};
}
/** What one hit does besides its damage, under the id of the Strike that hit. */
export type HitRiders=Pick<PendingStrikeDamage,'strikeId'|'critical'|'criticalEquipmentWeaponId'|'shockArcDamage'|'shockArcTargetIds'|'damageSource'|'criticalFollowup'|'saveRider'|'affliction'|'ammunition'>;
export const hitRiders=({strikeId,critical,criticalEquipmentWeaponId,shockArcDamage,shockArcTargetIds,damageSource,criticalFollowup,saveRider,affliction,ammunition}:PendingStrikeDamage):HitRiders=>
 Object.fromEntries(Object.entries({strikeId,critical,criticalEquipmentWeaponId,shockArcDamage,shockArcTargetIds,damageSource,criticalFollowup,saveRider,affliction,ammunition}).filter(([,v])=>v!==undefined)) as unknown as HitRiders;
export interface PendingStrikeDamage { /** A melee Strike of someone who can swing on into another enemy. */cleaves?:true; /** The Strike of an activity whose damage is combined. */strikeId?:string; /** Hits combined into this damage: their riders settle one by one, in order, after it. */eachHit?:readonly HitRiders[]; sacrificeOffered?:true; /** Damage of this type heals the attacker. */drains?:string; strikeWeaponId?:string; criticalEquipmentWeaponId?:string; shockArcDamage?:number; shockArcTargetIds?:readonly string[]; tigerPushWeaponId?:string; aquaticResistance?:boolean; lifelinkOwnerId?:string; saveRider?:StrikeSaveRiderPlan; ammunition?:StrikeAmmunitionPlan; crashStrike?:{weaponId:string;targetId:string}; targetId:string; damageType:string; packets:DamagePacket[]; persistent:DamageComponent[]; critical:boolean; attackerId:string; turnOwnerId:string; blockHardness?:number; magicShieldHardness?:number; phaseFamiliarResistance?:number; reactionResistance?:number;reactionResistances?:readonly import('./combatDamageInput').ReactionResistance[];/** Spells cast as a reaction to this hit were asked about. */reactionSpellsOffered?:true; reactionDamageIncrease?:number; criticalAttack?:boolean; nonlethal?:boolean; orcFerocity?:true|string; damageSource?:DamageSourceContext; boneArmor?:BoneArmorPlan; splashFollowup?:StrikeSplashFollowup; criticalFollowup?:CriticalFollowup; pressMove?:PressMovePlan; affliction?:StrikeAfflictionPlan; sacrifice?:DamageSacrifice }
export function finishStrikeDamage(state:readonly Combatant[],instance:ActionInstance,plan:PendingStrikeDamage,random:RandomSource,regeneration?:RegenerationDamageAuthority,geometry?:StrikeGeometry){
 const amount=plan.packets.reduce((n,p)=>n+p.amount,0),recoveryDice:number[]=[];
 const roll=dieRollerFromRandom(random);
 const hits:readonly HitRiders[]=plan.eachHit??[plan],struck=(hit:HitRiders):ActionInstance=>hit.strikeId?{...instance,id:hit.strikeId}:instance;
 const input=strikeDamageInput(plan,geometry?.nowSeconds,geometry?.tileMap);
 const authority=directRegenerationDamageAuthority(regeneration,plan.targetId,!!plan.boneArmor);
 const interception=prepareAutomaticShieldBlock(state,input,geometry);
 const settledDamage=applyCombatDamage(interception.state,interception.input,plan.turnOwnerId,sides=>{const n=roll(sides);recoveryDice.push(n);return n;},authority);
 const metalWeapon=geometry&&instance.mode==='ordinary'&&instance.actionId===STRIKE&&!plan.lifelinkOwnerId&&!plan.sacrifice&&!plan.splashFollowup&&plan.crashStrike?.targetId===plan.targetId?plan.crashStrike.weaponId:undefined;
 const metalDice:number[]=[];
 const metal=metalWeapon&&geometry?settleMetalContact(state,settledDamage,instance.id,plan.attackerId,plan.targetId,metalWeapon,geometry,sides=>{const n=roll(sides);metalDice.push(n);return n;}):undefined;
 const afterContact=settleContainmentDamageRupture(state,metal?.result.state??settledDamage.state,plan.attackerId,plan.targetId,settledDamage,geometry);
 const preview={...settledDamage,state:(plan.criticalAttack??plan.critical)&&plan.aquaticResistance===true?afterContact.map(a=>a.id===plan.targetId?applySubmergedAirLoss(a,true,instance.id+':strike.damage','critical-hit'):a):afterContact};
 const change:StateChange={id:instance.id+':strike.damage',type:'strike.damage',entityId:plan.targetId,source:strikeSource,data:{...(plan.cleaves?{cleaves:true}:{}),...(plan.lifelinkOwnerId?{lifelinkOwnerId:plan.lifelinkOwnerId}:{}),amount,...(interception.applied?{automaticShieldBlock:true}:{}),damageType:plan.damageType,critical:plan.critical,criticalAttack:plan.criticalAttack??plan.critical,packets:json(plan.packets),persistent:json(plan.persistent),attackerId:plan.attackerId,turnOwnerId:plan.turnOwnerId,...(plan.strikeWeaponId?{strikeWeaponId:plan.strikeWeaponId}:{}),recoveryDice,...(metal?{metalContactWeaponId:metalWeapon!,metalDice}:{}),...(plan.aquaticResistance===true?{aquaticResistance:true}:{}),...(authority?{regenerationBound:true}:{}),...(plan.boneArmor===undefined?{}:{boneArmor:json(plan.boneArmor)}),...(plan.nonlethal===true?{nonlethal:true}:{}),...(plan.orcFerocity?{orcFerocity:plan.orcFerocity}:{}),...(plan.damageSource===undefined?{}:{damageSource:json(plan.damageSource)}),...(plan.blockHardness===undefined?{}:{blockHardness:plan.blockHardness}),...(plan.magicShieldHardness===undefined?{}:{magicShieldHardness:plan.magicShieldHardness}),...(plan.phaseFamiliarResistance===undefined?{}:{phaseFamiliarResistance:plan.phaseFamiliarResistance}),...(plan.reactionResistance===undefined?{}:{reactionResistance:plan.reactionResistance}),...(plan.reactionResistances?.length?{reactionResistances:json(plan.reactionResistances)}:{}),...(plan.reactionDamageIncrease===undefined?{}:{reactionDamageIncrease:plan.reactionDamageIncrease}),...(plan.sacrifice?{sacrifice:json(plan.sacrifice)}:{})}};
 const recipient=plan.lifelinkOwnerId??plan.targetId;
 const before=state.find(c=>c.id===recipient)?.currentHp??0,after=preview.state.find(c=>c.id===recipient)?.currentHp??0;
 const events=[event(instance,'damage.after',recipient,{amount:preview.damage,hpLost:Math.max(0,before-after),...mitigationEventFields(preview.mitigation)})];
 if(metal)events.push({...event(instance,'damage.after',plan.attackerId,{amount:metal.result.damage,hpLost:metal.result.hpDamage,damageType:metal.effect.type}),id:instance.id+':metal-junction:damage.after',actorId:plan.targetId,actionId:'class-features:21JjdNW0RQ2LfaH3'});
 if(plan.sacrifice&&!plan.sacrifice.prevented){
   const casterId=plan.sacrifice.casterId;
   events.push({...event(instance,'damage.after',casterId,{amount:plan.sacrifice.amount,hpLost:Math.max(0,(state.find(c=>c.id===casterId)?.currentHp??0)-(preview.state.find(c=>c.id===casterId)?.currentHp??0))}),id:instance.id+':sacrifice:damage.after',actorId:casterId,actionId:'spells:rQYob0QMJ0I1U2sU'});
 }
 for(const h of preview.boneArmor?.hits??[]){
   const react=(phase:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({...event(instance,phase,h.targetId,data),id:instance.id+':bone-armor:'+phase+':'+h.targetId,actorId:plan.targetId,actionId:'creature:bone-armor'});
   events.push(react('check.degree',{degree:h.degree,saveType:'reflex'}),react('damage.after',{amount:h.amount,hpLost:h.hpLost}));
 }
 // Only a direct, ordinary Strike carries the hit-history authority used by this port.
 const complete=(changes:StateChange[],events:RuleEvent[],settled:Combatant[])=>{
   for(const hit of hits){
    const strike=struck(hit);
    if(hit.critical&&hit.criticalEquipmentWeaponId){
      const attacker=state.find(c=>c.id===plan.attackerId),w=attacker?.weapons.find(w=>w.id===hit.criticalEquipmentWeaponId);
      const before=state.find(c=>c.id===plan.targetId),after=settled.find(c=>c.id===plan.targetId);
      const damage=attacker&&w&&before&&after?corrosiveCriticalShieldDamage(attacker,w,before,after,roll):undefined;
      if(damage){
        const delta:StateChange={id:strike.id+':corrosive:shield',type:'strike.shield',entityId:plan.targetId,source:strikeSource,data:{...damage,attackerId:plan.attackerId,weaponId:hit.criticalEquipmentWeaponId}};
        settled=applyStrikeChange(settled,delta,undefined,undefined,geometry);
        changes=[...changes,delta];
      }
    }
    if(hit.critical&&hit.shockArcDamage&&hit.shockArcDamage>0){
      const primaryTarget=settled.find(c=>c.id===plan.targetId)??state.find(c=>c.id===plan.targetId);
      const attacker=settled.find(c=>c.id===plan.attackerId)??state.find(c=>c.id===plan.attackerId);
      if(primaryTarget&&attacker){
        const arcIgnores=(hit.damageSource?.resistanceIgnores??[]).filter(i=>i.defenseType==='electricity');
        const arcTargets=shockArcTargets(settled,attacker,primaryTarget,hit.shockArcTargetIds);
        for(const [idx,arcTarget] of arcTargets.entries()){
          const hpBefore=arcTarget.currentHp;
          const arcDice:number[]=[];
          const arc=applyCombatDamage(settled,shockArcDamageInput(arcTarget.id,hit.shockArcDamage,plan.attackerId,arcIgnores),plan.turnOwnerId,sides=>{const n=roll(sides);arcDice.push(n);return n;},directRegenerationDamageAuthority(regeneration,arcTarget.id,false));
          const delta:StateChange={id:strike.id+':shock:arc:'+idx,type:'strike.shock-arc',entityId:arcTarget.id,source:strikeSource,data:{amount:hit.shockArcDamage,attackerId:plan.attackerId,turnOwnerId:plan.turnOwnerId,recoveryDice:arcDice,...(arcIgnores.length?{resistanceIgnores:arcIgnores.map(i=>({...i}))}:{})}};
          settled=arc.state;
          const hpAfter=settled.find(c=>c.id===arcTarget.id)?.currentHp??hpBefore;
          changes=[...changes,delta];
          events=[...events,{...event(strike,'damage.after',arcTarget.id,{amount:hit.shockArcDamage,hpLost:Math.max(0,hpBefore-hpAfter),damageType:'electricity'}),id:delta.id,actionId:'property-rune:shock'}];
        }
      }
    }
   }
   if(plan.tigerPushWeaponId&&geometry){const pushed=settleTigerPush(settled,instance,plan.targetId,plan.tigerPushWeaponId,geometry);changes=[...changes,...pushed.changes];events=[...events,...pushed.events];settled=pushed.state;}
   for(const hit of hits)if(hit.criticalFollowup&&geometry){const follow=settleCriticalFollowup(settled,struck(hit),plan.targetId,hit.criticalFollowup,geometry,random);changes=[...changes,...follow.changes];events=[...events,...follow.events];settled=follow.state;}
   if(plan.pressMove&&geometry){const moved=settlePressMove(settled,instance,plan.targetId,plan.pressMove,geometry,random);changes=[...changes,...moved.changes];events=[...events,...moved.events];settled=moved.state;}
   if(instance.mode==='ordinary'&&instance.actionId===STRIKE&&plan.crashStrike?.targetId===plan.targetId&&geometry){
     const inner=settleInnerFireStrike(settled,instance,plan.targetId,plan.crashStrike.weaponId,geometry,random);
     changes=[...changes,...inner.changes];events=[...events,...inner.events];settled=inner.state;
   }
   const stuck=plan.crashStrike?.targetId===plan.targetId?planWeaponStuck(settled,instance,plan.targetId,plan.crashStrike.weaponId):undefined;
   if(stuck){changes=[...changes,stuck];settled=applyWeaponStuck(settled,stuck);}
   if(preview.damage>0&&plan.crashStrike?.targetId===plan.targetId){
     const recoil=settleCriticalRecoil(settled,instance,plan.targetId,plan.crashStrike.weaponId,plan.packets.filter(p=>p.amount>0).map(p=>p.type),plan.critical===true,plan.turnOwnerId,random);
     changes=[...changes,...recoil.changes];events=[...events,...recoil.events];settled=recoil.state;
     const vuln=settleCriticalVulnerability(settled,instance,plan.targetId,plan.critical===true);
     changes=[...changes,...vuln.changes];events=[...events,...vuln.events];settled=vuln.state;
     const contactSave=settleContactSave(settled,instance,plan.targetId,plan.crashStrike.weaponId,random);
     changes=[...changes,...contactSave.changes];events=[...events,...contactSave.events];settled=contactSave.state;
   }
   const contact=instance.mode==='ordinary'&&instance.actionId===STRIKE&&plan.crashStrike?.targetId===plan.targetId&&geometry?
      settleStrikeContactRetaliation(settled,instance,plan.targetId,plan.crashStrike.weaponId,geometry,random):undefined;
   return contact?{changes:[...changes,...contact.changes],events:[...events,...contact.events],state:contact.state,trace:[]}:{changes,events,state:settled,trace:[]};
 };
 const defender=preview.state.find(c=>c.id===plan.targetId);
 const variant=strikeVariant(instance.actionId),emotional=!!variant?.traits.includes('emotion')&&!!defender?.immunities?.some(i=>i.trim().toLowerCase()==='emotion');
 const hurt=preview.damage>0&&defender&&!defender.defeated&&!emotional&&!explicitEffectTraitImmunities(defender,variant?.traits,'limited').length?defender:undefined;
 const striker=preview.state.find(c=>c.id===plan.attackerId),struckWith=striker?.weapons.find(w=>w.id===striker.weaponAttemptsThisTurn?.find(h=>h.id===instance.id+':strike.attempt')?.weaponId);
 const riders=[...hurt?variant?.onDamage?.(striker!,plan.critical===true,struckWith,hurt)??[]:[]];
 if(hurt&&variant?.saveOnDamage){
   const attacker=preview.state.find(c=>c.id===plan.attackerId)!,{save,...outcomes}=variant.saveOnDamage,natural=roll(20),dc=classOrSpellDC(attacker);
   const check=resolveRolledEffectSave(hurt,save,natural,dc,variant.traits,ancestryRecallSaveModifiers(hurt,attacker),attacker.traits,{magical:variant.traits.some(t=>['magical','arcane','divine','occult','primal'].includes(t)),effectClock:{nowSeconds:geometry?.nowSeconds}});
   events.push({...event(instance,'check.degree',plan.targetId,{natural,dc,total:check.rollTotal,degree:check.degree,saveType:save,label:variant.source.name}),id:instance.id+':variant:save',actorId:plan.targetId,actionId:instance.actionId});
   if(check.degree==='failure'||check.degree==='criticalFailure')riders.push({...outcomes[check.degree],sourceId:attacker.id});
 }
 const riderChanges:StateChange[]=[];
 let ridden=preview.state;
 for(const [index,condition] of riders.filter(c=>!explicitConditionImmunity(hurt!,c)).entries()){
   const rider:StateChange={id:instance.id+':variant:damage-condition:'+index,type:'strike.condition',entityId:plan.targetId,source:variant!.source,data:{condition:json(condition)}};
   ridden=applyStrikeChange(ridden,rider,undefined,undefined,geometry);riderChanges.push(rider);
   events.push({...event(instance,'condition.apply',plan.targetId,{condition:condition.name,value:condition.value??1}),id:rider.id,actionId:instance.actionId});
 }
 if(hurt&&variant?.fellsFt&&geometry&&isAirborne(hurt)){
   const fall:StateChange={id:instance.id+':variant:fells',type:STRIKE_FELLS,entityId:plan.targetId,source:variant.source,data:{attackerId:plan.attackerId,critical:plan.critical===true}};
   ridden=applyStrikeChange(ridden,fall,undefined,undefined,geometry);riderChanges.push(fall);
   events.push({...event(instance,'check.after',plan.targetId,{kind:'class-feat',label:variant.source.name,detail:hurt.name+' is brought down from the air without falling damage'+(plan.critical?' and cannot leave the ground.':'.')}),id:fall.id,actionId:instance.actionId});
 }
 const crash=crashHitChange(state,input,plan.crashStrike?.targetId===plan.targetId?plan.crashStrike.weaponId:undefined,preview.mitigation?.total,instance.id);
 const changes:StateChange[]=[change,...riderChanges,...(crash?[crash]:[])];
 let settled=crash?applyStrikeChange(ridden,crash):ridden;
 if(geometry){const rider=settleHitSaveRider(settled,instance,plan.targetId,geometry,random,preview.damage>0);if(rider){settled=rider.state;changes.push(rider.change);events.push(rider.event);}}
 const attackerBefore=state.find(c=>c.id===plan.attackerId);
 const hitWeaponId=plan.crashStrike?.targetId===plan.targetId?plan.crashStrike.weaponId:undefined;
 const hitWeapon=hitWeaponId?attackerBefore?.weapons.find(w=>w.id===hitWeaponId):undefined;
 const dealtSlashOrPierce=preview.damage>0&&plan.packets.some(p=>p.amount>0&&(p.type==='slashing'||p.type==='piercing'));
 if(defender&&attackerBefore&&preview.damage>0)for(const [index,gift] of ancestryHitConditions(attackerBefore,state.find(c=>c.id===plan.targetId)??defender,{critical:plan.critical===true,weapon:hitWeapon,slashOrPierce:dealtSlashOrPierce}).entries()){
  const who=gift.on==='attacker'?plan.attackerId:plan.targetId,holder=settled.find(c=>c.id===who);
  if(!holder||holder.defeated||explicitConditionImmunity(holder,gift.condition))continue;
  const given:StateChange={id:instance.id+':ancestry:condition:'+index,type:'strike.condition',entityId:who,source:gift.source,data:{condition:json(gift.condition)}};
  settled=applyStrikeChange(settled,given,undefined,undefined,geometry);changes.push(given);
  events.push({...event(instance,'condition.apply',who,{condition:gift.condition.name,value:gift.condition.value??1}),id:given.id,actionId:gift.source.id});
 }
 const bleeds=(c?:Combatant)=>!!c?.conditions.some(k=>k.name==='Persistent Damage'&&k.damageType?.toLowerCase()==='bleed');
 const fed=attackerBefore&&bleeds(settled.find(c=>c.id===plan.targetId))&&!bleeds(state.find(c=>c.id===plan.targetId))?hungryGoblinHp(attackerBefore,hitWeapon):0;
 if(fed){
  const meal:StateChange={id:instance.id+':ancestry:temporary-hp',type:'strike.minute-temporary-hp',entityId:plan.attackerId,source:HUNGRY_GOBLIN,data:{amount:fed}};
  settled=applyStrikeChange(settled,meal,undefined,undefined,geometry);changes.push(meal);
  events.push({...event(instance,'check.after',plan.attackerId,{kind:'class-feat',label:HUNGRY_GOBLIN.name,detail:'Gains '+fed+' temporary Hit Points for 1 minute.'}),id:meal.id,actionId:HUNGRY_GOBLIN.id});
 }
 for(const hit of hits){
  const strike=struck(hit);
  if(hit.ammunition&&geometry){
   const vitality=!!preview.mitigation?.mitigatedPackets?.some(p=>p.type==='vitality'&&p.amount>0);
   const shot=settleStrikeAmmunition(settled,strike,hit.ammunition,{vitality,damage:preview.damage>0},geometry,random);
   changes.push(...shot.changes);events.push(...shot.events);settled=shot.state;
  }
  const rider=hit.saveRider?settleStrikeSaveRider(settled,strike,plan.targetId,hit.saveRider,random,plan.turnOwnerId,preview.damage,geometry?.encounter.id):
   hit.affliction?settleStrikeAffliction(settled,strike,plan.targetId,hit.affliction,random,preview.damage):undefined;
  if(rider){changes.push(...rider.changes);events.push(...rider.events);settled=rider.state;}
 }
 if(plan.drains){
  const drained=Math.min(preview.damage,(preview.mitigation?.mitigatedPackets??[]).reduce((n,p)=>p.type===plan.drains?n+p.amount:n,0)),before=settled.find(c=>c.id===plan.attackerId)?.currentHp??0;
  if(drained>0){
   const heal:StateChange={id:instance.id+':drain-heal',type:'strike.drain-heal',entityId:plan.attackerId,source:variant!.source,data:{amount:drained}};
   settled=applyStrikeChange(settled,heal,undefined,undefined,geometry);changes.push(heal);
   events.push({...event(instance,'check.after',plan.attackerId,{kind:'class-feat',label:variant!.source.name,detail:'Regains '+((settled.find(c=>c.id===plan.attackerId)?.currentHp??0)-before)+' Hit Points.'}),id:heal.id,actionId:instance.actionId});
  }
 }
 return complete(changes,events,settled);
}
