import { reactiveStrikeCandidates } from './legacyReactiveStrike';
import { checkLineAndCover } from '../../combatEngine';
import type { Combatant, WeaponAttack, DamagePacket, DamageComponent } from '../../../types/pf2e';
import type { ActionInstance, Json, RuleEvent, RuleSource, StateChange, RandomSource } from '../core/contracts';
import { getEffectiveAC,getEffectiveAttackBonus,getTargetVisibilityState,hasCondition,cannotAct,removeCondition,unseenStateFor,statusBonus,isShieldBroken } from '../../combatEngine';
import { canOfferReaction,consumeGuidance,guidanceBonus,devisedForTarget,investigatorWeapon,stratagemAttributeDelta } from '../../playerRules';
import { validateStrike,rollStrikeCheck } from './strikeCheck';
import { planStrikeDamage } from './strikeDamage';
import { applyCombatDamage } from './combatDamage';
import { groupDamage } from '../../damagePackets';
import { mergeBound,deduceBaseTargetFromRoll,updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { dieRollerFromRandom,resolveFlatCheck } from '../resolution/checks';
import { planCombatActionDebit,applyCombatActionDebit } from './combatActionDebit';

export const STRIKE='basic:strike';
export const strikeSource:RuleSource={id:STRIKE,kind:'basic',name:'Strike'};
export interface StrikeGeometry {
 encounter:Parameters<typeof getTargetVisibilityState>[2];
 tileMap:Parameters<typeof getTargetVisibilityState>[3];
 lightSources:Parameters<typeof getTargetVisibilityState>[4];
 darknessZones:Parameters<typeof getTargetVisibilityState>[5];
 round:number;turnOwnerId:string; defensiveWindows?:boolean;
}
export type StrikeMode='ordinary'|'reaction';
/** Explicit pilot capability gate. Unhandled choice windows, traits, and
 * critical specializations cannot silently disappear. This is not the
 * live-board ownership switch. */
export function strikePilotIssues(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,geometry:StrikeGeometry,mode:StrikeMode,cost:number):string[]{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(w=>w.id===weaponId);
 if(!a||!t||!w||a.id===t.id||t.defeated||(a.side==='enemy')===(t.side==='enemy'))return ['Invalid hostile target or weapon'];
 const legality=validateStrike(a,t,w,state,geometry.tileMap,cost,mode==='ordinary');
 if(!legality.allowed)return [legality.reason];
 if(mode==='ordinary'&&geometry.turnOwnerId!==(a.companionKind==='eidolon'?a.masterCombatantId:a.id))return ['Not the acting turn'];
 if(mode==='reaction'&&(!canOfferReaction(a)||cannotAct(a)))return ['Reaction unavailable'];
 if(w.attackEffects?.length||a.hasCritSpecialization)return ['On-hit or critical specialization not migrated'];
 if(mode==='reaction'&&w.isRanged)return ['Reactive Strike requires melee'];
 if(w.isRanged&&reactiveStrikeCandidates(a,a,state,'ranged',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,geometry.tileMap).blocked).length)return ['Ranged attack reaction window not migrated'];
 if(w.traits.some(v=>! /^(agile|finesse|unarmed|forceful|backstabber|reach(?: \d+)?|deadly d\d+|fatal d\d+|versatile [bps]|trip|shove|disarm|grapple|sweep|volley \d+|thrown(?: \d+)?|range(?: increment)? \d+|reload \d+)$/i.test(v.trim())))return ['Unsupported weapon trait'];
 if(a.conditions.some(c=>['Confused','Fleeing','Hidden','Undetected'].includes(c.name)))return ['Forced action or hidden actor not migrated'];
 if(a.heroPoints>0&&a.side==='pc'&&devisedForTarget(a,t.id)===undefined&&!hasCondition(a,'Sure Strike'))return ['Hero Point decision window not migrated'];
 if(state.some(c=>c.preparedAidForId===a.id&&canOfferReaction(c)))return ['Aid window not migrated'];
 if(t.side==='pc'&&canOfferReaction(t)){
   if(hasCondition(t,'Magic Shield'))return ['Magic Shield window not migrated'];
   if((t.hasNimbleDodge||t.hasShieldBlock)&&(!geometry.defensiveWindows||mode==='reaction'))return ['Nested or disabled defensive reaction window'];
   // The first Shield Block slice is intentionally restricted to a single
   // physical damage type without IWR or extra packets.
   if(t.hasShieldBlock&&geometry.defensiveWindows&&(
      (t.weaknesses?.length??0)>0||(t.resistances?.length??0)>0||(t.immunities?.length??0)>0||t.hasPrecisionImmunity||t.voidHealing||
      t.conditions.some(c=>['Frostbite Weakness','Reinforced'].includes(c.name))||a.exploitedVulnerability||
      w.propertyRunes.some(r=>!!r.damageFormula)||(w.damageComponents?.length??0)>1||
      !['bludgeoning','piercing','slashing'].includes(w.damageType.toLowerCase())||hasCondition(a,'Raging')))
      return ['Complex Shield Block damage not migrated'];
 }
 if(t.side==='pc'&&state.some(c=>c.side==='pc'&&c.id!==t.id&&c.hasChampionsReaction&&canOfferReaction(c)))return ['Champion reaction window not migrated'];
 if(state.some(c=>c.masterCombatantId===a.id&&c.supportBenefitActive))return ['Companion support effects not migrated'];
 return [];
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
export function strikeEvent(instance:ActionInstance,phase:RuleEvent['type'],targetId:string,data:RuleEvent['data']):RuleEvent{
 return {id:instance.id+':'+phase,type:phase,transactionId:instance.rootId,actorId:instance.actorId,actionId:STRIKE,targetIds:[targetId],instance,data};
}
/** Apply deterministic deltas emitted by the planner. No live dice or UI
 * calls here. Damage reuses the same post-reaction state transition. */
export function applyStrikeChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 if(change.type==='strike.debit'){
   const debit=planCombatActionDebit(state,change.entityId,Number(d.cost),Number(d.map),d.kind==='strike'?'strike':'ordinary');
   if(!debit)throw Error('Strike debit unavailable');
   return applyCombatActionDebit(state,debit);
 }
 if(change.type==='strike.shield-block'){
   const t=state.find(c=>c.id===change.entityId);
   if(!t?.shield||!canOfferReaction(t)||t.shieldHeld===false||!hasCondition(t,'Shield Raised')||isShieldBroken(t.shield))throw Error('Shield Block unavailable');
   const hp=Number(d.hp);
   if(!Number.isSafeInteger(hp)||hp<0||hp>t.shield.currentHp)throw Error('Invalid shield damage');
   return state.map(c=>c.id===t.id?{...c,reactionAvailable:false,shield:{...t.shield!,currentHp:hp}}:c);
 }
 if(change.type==='strike.reaction'){
   const a=state.find(c=>c.id===change.entityId);
   if(!a||!canOfferReaction(a)||cannotAct(a))throw Error('Reaction unavailable');
   return state.map(c=>c.id===a.id?{...c,reactionAvailable:false}:c);
 }
 if(change.type==='strike.consume'){
   return state.map(c=>c.id===change.entityId?{...c,
     conditions:removeCondition(removeCondition(c.conditions,'Sure Strike'),'Aided').filter(k=>k.name!=='Hidden'&&k.name!=='Undetected'),
     devisedRoll:d.devised===true?null:c.devisedRoll,devisedTargetId:d.devised===true?undefined:c.devisedTargetId,aidBonus:undefined,
     weapons:d.unload===true?c.weapons.map(w=>w.id===d.weaponId?{...w,loaded:false}:w):c.weapons,
   }:c);
 }
 if(change.type==='strike.check'){
   let next=state.map(c=>{
     if(c.id===change.entityId)return {...c,conditions:removeCondition(c.side==='pc'?consumeGuidance(c.conditions):c.conditions,'Taking Cover'),
       targetsAttackedThisTurn:d.ordinary===true?[...new Set([...(c.targetsAttackedThisTurn??[]),String(d.targetId)])]:c.targetsAttackedThisTurn,
       ...(c.side==='enemy'&&d.ordinary===true?{lastStrikeHit:d.hit===true?{targetId:String(d.targetId),weaponId:String(d.weaponId)}:undefined}:{})};
     if(c.id===d.targetId&&d.ranged!==true)return {...c,conditions:c.conditions.filter(k=>!(k.consumeOnAttack&&k.vsId===change.entityId))};
     return c;
   });
   const attacker=next.find(c=>c.id===change.entityId),target=next.find(c=>c.id===d.targetId);
   if(attacker?.side==='enemy')next=updateCombatantsWithEnemyIntel(next,attacker.id,intel=>({...intel,observedWeapons:[...new Set([...intel.observedWeapons,String(d.weaponName)])]}));
   if(target?.side==='enemy'){
     const incoming=deduceBaseTargetFromRoll(Number(d.nat),Number(d.total),d.degree as Parameters<typeof deduceBaseTargetFromRoll>[2],Number(d.ac)-target.ac);
     next=updateCombatantsWithEnemyIntel(next,target.id,intel=>({...intel,baseAc:mergeBound(intel.baseAc,incoming)}));
   }
   return next;
 }
 if(change.type==='strike.hunter')return state.map(c=>c.id===change.entityId?{...c,hunterHitRound:Number(d.round),hunterHits:Number(d.hits)}:c);
 if(change.type==='strike.damage'){
   const tape=[...(d.recoveryDice as readonly number[])];
   const result=applyCombatDamage([...state],{targetId:change.entityId,rawDamage:Number(d.amount),damageType:String(d.damageType),isCrit:d.critical===true,
     extra:{packets:d.packets as unknown as DamagePacket[],persistent:d.persistent as unknown as DamageComponent[],attackerId:String(d.attackerId),physicalAttack:true}},
     String(d.turnOwnerId),sides=>{const n=tape.shift();if(n===undefined||n<1||n>sides)throw Error('Invalid recovery die');return n;});
   if(tape.length)throw Error('Unused recovery die');
   return result.state;
 }
 throw Error('Unknown Strike change '+change.type);
}
/** Trusted effect execution after ordinary action cost was paid; a reaction
 * uses the identical calculation, with its own debit and no MAP. */
export interface DeferredStrikeDamage { targetId:string; damageType:string; critical:boolean; packets:DamagePacket[]; persistent:DamageComponent[] }
export function finishStrikeDamage(state:readonly Combatant[],instance:ActionInstance,damage:DeferredStrikeDamage,geometry:StrikeGeometry,random:RandomSource){
 const {targetId,damageType,critical,packets,persistent}=damage;
 const amount=packets.reduce((n,p)=>n+p.amount,0),recoveryDice:number[]=[];
 const target=state.find(c=>c.id===targetId);
 if(!target)throw Error('Missing damage target');
 const roll=dieRollerFromRandom(random);
 const preview=applyCombatDamage([...state],{targetId,rawDamage:amount,damageType,isCrit:critical,
   extra:{packets,persistent,attackerId:instance.actorId,physicalAttack:true}},geometry.turnOwnerId,sides=>{const n=roll(sides);recoveryDice.push(n);return n;});
 const change:StateChange={id:instance.id+':strike.damage',type:'strike.damage',entityId:targetId,source:strikeSource,
   data:{amount,damageType,critical,packets:json(packets),persistent:json(persistent),attackerId:instance.actorId,turnOwnerId:geometry.turnOwnerId,recoveryDice}};
 const event=strikeEvent(instance,'damage.after',targetId,{amount:preview.damage,hpLost:Math.max(0,target.currentHp-(preview.state.find(c=>c.id===targetId)?.currentHp??0))});
 return {status:'continue' as const,changes:[change],events:[event],trace:[],state:preview.state};
}
export function resolvePilotStrike(state:readonly Combatant[],instance:ActionInstance,targetId:string,weaponId:string,geometry:StrikeGeometry,random:RandomSource,options:{extraCircumstanceAC?:number;deferDamage?:boolean}={}):{
 status:'continue';changes:StateChange[];events:RuleEvent[];trace:[];state:Combatant[];deferred?:DeferredStrikeDamage;
}{
 const mode=instance.mode==='reaction'?'reaction':'ordinary';
 if(instance.mode==='subordinate')throw Error('Subordinate Strike not migrated');
 const issues=strikePilotIssues(state,instance.actorId,targetId,weaponId,geometry,mode,0);
 if(issues.length)throw Error(issues.join('; '));
 const attacker=state.find(c=>c.id===instance.actorId)!,target=state.find(c=>c.id===targetId)!,weapon=attacker.weapons.find(w=>w.id===weaponId)!;
 const roll=dieRollerFromRandom(random);
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 let working=[...state];
 const append=(type:string,entityId:string,data:StateChange['data'])=>{
   const change={id:instance.id+':'+type,type,entityId,source:strikeSource,data};
   working=applyStrikeChange(working,change);changes.push(change);
 };
 if(mode==='reaction')append('strike.reaction',attacker.id,{});
 else append('strike.debit',attacker.id,{cost:0,map:1,kind:'strike'});
 append('strike.consume',attacker.id,{devised:devisedForTarget(attacker,targetId)!==undefined,weaponId,unload:weapon.reload>0});
 const sure=hasCondition(attacker,'Sure Strike');
 const vis=getTargetVisibilityState(attacker,target,geometry.encounter,geometry.tileMap,geometry.lightSources,geometry.darknessZones);
 if(vis.flatCheckDC>0&&!sure){
   const flat=resolveFlatCheck(vis.flatCheckDC,roll);
   if(!flat.success){
     events.push(strikeEvent(instance,'check.after',targetId,{kind:'flat',natural:flat.natural,dc:flat.dc,success:false}));
     return {status:'continue' as const,changes,events,trace:[],state:working};
   }
 }
 const map=mode==='reaction'?0:attacker.attacksThisTurn;
 let bonus=getEffectiveAttackBonus(attacker,weapon,target,map,{ignoreCircumstancePenalties:sure}).bonus;
 const useInt=attacker.className?.toLowerCase()==='investigator'&&!!attacker.playerAttributes&&attacker.stratagemUseInt!==false&&devisedForTarget(attacker,targetId)!==undefined&&investigatorWeapon(weapon);
 if(useInt)bonus+=stratagemAttributeDelta(attacker,weapon);
 if(attacker.side==='pc')bonus+=guidanceBonus(attacker.conditions,statusBonus(attacker,'attack'));
 const traits=weapon.traits.map(t=>t.trim().toLowerCase());
 if(mode==='ordinary'&&traits.includes('sweep')&&(attacker.targetsAttackedThisTurn??[]).some(id=>id!==targetId))bonus++;
 const volley=traits.map(t=>/^volley\s+(\d+)$/.exec(t)).find(Boolean);
 const distance=validateStrike(attacker,target,weapon,state,geometry.tileMap,0,mode==='ordinary');
 if(volley&&!sure&&distance.allowed&&distance.distance<=Number(volley[1]))bonus-=2;
 const acInfo=getEffectiveAC(target,attacker,[...state],geometry.tileMap,{ranged:weapon.isRanged,extraCircumstanceAC:options.extraCircumstanceAC});
 const hidden=unseenStateFor(attacker,target)!==null;
 const ac=acInfo.ac-(hidden&&!acInfo.isOffGuard?2:0);
 events.push(strikeEvent(instance,'check.before',targetId,{kind:'attack',weaponId,map,bonus,ac}));
 const check=rollStrikeCheck(attacker,targetId,bonus,ac,roll);
 const hit=check.degree==='success'||check.degree==='criticalSuccess';
 append('strike.check',attacker.id,{targetId,weaponId,weaponName:weapon.name,nat:check.nat,total:check.total,degree:check.degree,ac,hit,ordinary:mode==='ordinary',ranged:weapon.isRanged});
 events.push(strikeEvent(instance,'check.after',targetId,{kind:'attack',weaponId,natural:check.nat,total:check.total,dc:ac,degree:check.degree}));
 if(hit){
   const critical=check.degree==='criticalSuccess';
   const damage=planStrikeDamage(attacker,target,weapon,state,geometry.round,critical,acInfo.isOffGuard||hidden,useInt,{mapOverride:map},roll);
   if(damage.hunterUpdate)append('strike.hunter',attacker.id,{round:damage.hunterUpdate.hunterHitRound,hits:damage.hunterUpdate.hunterHits});
   const primary=Math.max(1,damage.baseDmg+damage.runeBonus);
   const packets=groupDamage([{amount:primary,type:weapon.damageType,precision:Math.min(primary,damage.precisionDmg)},...damage.extraPackets]);
   const amount=packets.reduce((n,p)=>n+p.amount,0);
   const deferred:DeferredStrikeDamage={targetId,damageType:weapon.damageType,critical,packets,persistent:damage.persistentOnHit};
   events.push(strikeEvent(instance,'damage.before',targetId,{amount,packets:json(packets),critical}));
   if(options.deferDamage)return {status:'continue',changes,events,trace:[],state:working,deferred};
   const finished=finishStrikeDamage(working,instance,deferred,geometry,random);
   changes.push(...finished.changes);events.push(...finished.events);working=finished.state;
 }
 return {status:'continue' as const,changes,events,trace:[],state:working};
}
