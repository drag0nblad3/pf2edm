import {submergedWaterFootprint} from '../combat/waterMovement';
import type {Combatant,DamagePacket,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {hasStrikeSplash,ownedStrikeSplash,strikeSplashAdmissionIssue} from './strikeSplashSource';
import {splashRecipients} from '../combat/splashTargets';
import {weaponParrySplashImmune} from '../traits/weaponParry';
import {groupDamage} from '../../damagePackets';
import {alchemicalBombDamageSource} from './strikeDamageSource';
import {applyCombatDamage,resolveCombatDamageMitigation} from './combatDamage';
import {dieRollerFromRandom} from '../resolution/checks';
import {damageReactionCandidate} from './damageReactionEligibility';
import {mayChooseSurvival,survivalReactionEligible} from '../effects/survivalReaction';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';
import {canOfferReaction} from '../../playerRules';
import {championHitTargetEligible} from '../progression/champion';
import {reconcileReachBoundConditions} from '../combat/conditionState';

const source={id:'basic:strike',kind:'basic' as const,name:'Strike'};
export const STRIKE_SPLASH='strike.splash';
export type StrikeSplashFollowup={weaponId:string;primaryId:string;recipientIds:string[]};
const hit=(degree:DegreeOfSuccess)=>degree==='success'||degree==='criticalSuccess';
/** Splash of alchemical ammunition is no more magical than a bomb's. */
const splashSource=(actor:Combatant,w:WeaponAttack)=>({...((actor.side==='pc'?{magical:false,ghostTouch:false}:alchemicalBombDamageSource(actor,w))??{}),splashDamage:true as const});
function binding(actor:Combatant,w:WeaponAttack,g:StrikeGeometry){
 const b=ownedStrikeSplash(actor,w,g.encounter);
 if('issue' in b)throw Error(b.issue);
 // Ammunition splash is read from its own piece; the weapon keeps its traits.
 const issue=actor.side==='pc'?undefined:strikeSplashAdmissionIssue(w,b.packets);
 if(issue)throw Error(issue);
 return groupDamage(b.packets);
}
/** Do not bypass the Strike reaction driver for an eligible defender. This
 * first slice deliberately gates linked HP, contextual effects and damage
 * responses until the driver can suspend independently for each recipient. */
export function strikeSplashContextIssue(state:readonly Combatant[],a:Combatant,t:Combatant,w:WeaponAttack,g:StrikeGeometry,mode:string,actionId:string):string|undefined{
 if(!hasStrikeSplash(w))return;
 if(mode!=='ordinary'||actionId!==source.id||g.turnOwnerId!==a.id||g.reviewedAuras||g.reviewedStrikeRiders||g.regeneration?.grants.length||state.some(c=>c.companionKind==='eidolon'))
  return 'Splash requires an ordinary unlinked Strike';
 const recipients=splashRecipients(state,t,'success',false,g.tileMap).filter(v=>!weaponParrySplashImmune(v)||v.id===t.id);
 const packets=binding(a,w,g);
 if(splashRecipients(state,t,'failure',false,g.tileMap).filter(v=>!weaponParrySplashImmune(v)).some(v=>splashMitigation(state,a,w,v,packets,g).conditionalReview))return 'Splash recipient conditional damage defense requires source context';
 if(recipients.some(v=>!g.defensiveWindows&&damageReactionCandidate(state,v.id,false)||!g.defensiveWindows&&(mayChooseSurvival(v)||canOfferReaction(v)&&v.id===t.id&&ownsAncestryFeat(v,'kobold','Cringe'))||
  state.some(c=>c.side==='pc'&&championHitTargetEligible(c,v.id)&&canOfferReaction(c))))return 'Splash recipient damage reaction not migrated';
}
/** Primary damage is added to its single typed hit batch after critical
 * multiplication; misses instead produce a splash-only batch at the target. */
export function strikeSplashProjection(state:readonly Combatant[],a:Combatant,t:Combatant,w:WeaponAttack,degree:DegreeOfSuccess,g:StrikeGeometry){
 if(!hasStrikeSplash(w))return undefined;
 const packets=binding(a,w,g),ids=splashRecipients(state,t,degree,false,g.tileMap).filter(v=>!weaponParrySplashImmune(v)).map(v=>v.id);
 return {primary:hit(degree)&&!weaponParrySplashImmune(t)?packets.map(p=>({...p,tags:[...p.tags??[],'splash-damage']})):[],recipients:ids.filter(id=>!hit(degree)||id!==t.id)};
}
/** A secondary splash shares typed damage, not direct Strike hit context.
 * Do not silently use the unconditional IWR fallback for a reviewed source
 * whose exception/doubling facts cannot be established. */
function splashMitigation(state:readonly Combatant[],actor:Combatant,weapon:WeaponAttack,victim:Combatant,packets:DamagePacket[],g:StrikeGeometry){
 const projection=resolveCombatDamageMitigation(state,victim,{targetId:victim.id,rawDamage:packets.reduce((n,p)=>n+p.amount,0),damageType:packets[0].type,isCrit:false,extra:{nowSeconds:g.nowSeconds,aquaticResistance:submergedWaterFootprint(victim,g.tileMap),packets,attackerId:actor.id,criticalAttack:false,damageSource:splashSource(actor,weapon)}});
 return {total:projection.total,conditionalReview:'conditionalReview' in projection&&!!projection.conditionalReview};
}
/** Exact post-IWR damage for the recipient's lethality response. */
export function splashFerocityAmount(state:readonly Combatant[],actor:Combatant,weapon:WeaponAttack,victim:Combatant,g:StrikeGeometry):number|undefined{
 if(weaponParrySplashImmune(victim))return undefined;
 const projection=splashMitigation(state,actor,weapon,victim,binding(actor,weapon,g),g);
 if(projection.conditionalReview)throw Error('Splash recipient conditional damage defense requires source context');
 return survivalReactionEligible(victim,projection.total,false)?projection.total:undefined;
}
function receiptPackets(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):DamagePacket[]{
 const d=change.data,actor=state.find(c=>c.id===d.actorId),target=state.find(c=>c.id===d.primaryId),victim=state.find(c=>c.id===change.entityId);
 const weapon=actor?.weapons.find(w=>w.id===d.weaponId);
 if(!actor||!target||!victim||!weapon||actor.id!==g.turnOwnerId||d.turnOwnerId!==g.turnOwnerId||change.source.id!==source.id||
  typeof d.attemptId!=='string'||!d.attemptId.endsWith(':strike.attempt')||change.id!==d.attemptId.replace(/:strike\.attempt$/,':strike.splash:')+victim.id)throw Error('Invalid splash receipt identity');
 const attempt=actor.weaponAttemptsThisTurn?.find(v=>v.id===d.attemptId);
 if(!attempt||attempt.turnId!==JSON.stringify([g.round,actor.id])||attempt.weaponId!==weapon.id||attempt.targetId!==target.id||attempt.outcome==='criticalFailure'||
  (hit(attempt.outcome)&&target.id===victim.id))throw Error('Invalid splash attempt');
 const origin={...target,defeated:false}; // A primary hit can have defeated its original target.
 if(!splashRecipients(state,origin,attempt.outcome,false,g.tileMap).some(v=>v.id===victim.id)||victim.defeated)throw Error('Invalid splash recipient');
 const packets=binding(actor,weapon,g);
 if(JSON.stringify(d.packets)!==JSON.stringify(packets))throw Error('Splash receipt does not match its owned source');
 return packets;
}
function applyPackets(state:readonly Combatant[],change:StateChange,g:StrikeGeometry,roll:(sides:number)=>number){
 const packets=receiptPackets(state,change,g),amount=packets.reduce((n,p)=>n+p.amount,0);
 const resistance=change.data.phaseFamiliarResistance;
 const victim=state.find(c=>c.id===change.entityId)!;
 const actor=state.find(c=>c.id===change.data.actorId)!;
 const weapon=actor.weapons.find(w=>w.id===change.data.weaponId)!;
 if(weaponParrySplashImmune(victim))throw Error('Splash recipient is immune');
 if(splashMitigation(state,actor,weapon,victim,packets,g).conditionalReview)throw Error('Splash recipient conditional damage defense requires source context');
 const ferocity=change.data.orcFerocity;
 if(ferocity!==undefined&&ferocity!==true&&typeof ferocity!=='string'||ferocity!==victim.orcFerocityChoice)throw Error('Invalid splash Ferocity choice');
 if(resistance!==undefined){
  const victim=state.find(c=>c.id===change.entityId),caster=state.find(c=>c.id===victim?.masterCombatantId);
  if(!caster||victim?.companionKind!=='familiar'||caster.reactionAvailable||!caster.hexCastThisTurn||!caster.focusSpells?.some(v=>v.name.toLowerCase()==='phase familiar'&&v.isFocus&&v.actions==='reaction')||
   resistance!==0&&resistance!==5+2*(Math.max(1,Math.ceil(caster.level/2))-1))throw Error('Invalid splash familiar protection');
 }
 // Not a direct hit: no crit multiplier, hit riders, Strike-only precision,
 // retaliation or critical effects. IWR and HP settlement remain shared.
 return applyCombatDamage([...state],{targetId:change.entityId,rawDamage:amount,damageType:packets[0].type,isCrit:false,extra:{nowSeconds:g.nowSeconds,aquaticResistance:submergedWaterFootprint(victim,g.tileMap),packets,attackerId:String(change.data.actorId),criticalAttack:false,damageSource:splashSource(actor,weapon),...(ferocity!==undefined?{orcFerocity:ferocity}:{}),...(typeof resistance==='number'?{phaseFamiliarResistance:resistance}:{})}},g.turnOwnerId,roll);
}
export function applyStrikeSplashChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry){
 if(g.regeneration?.grants.length||!Array.isArray(change.data.recoveryDice))throw Error('Splash receipt requires supported vitality authority');
 const tape=[...change.data.recoveryDice as readonly number[]];
 const result=applyPackets(state,change,g,sides=>{const n=tape.shift();if(!Number.isSafeInteger(n)||n!<1||n!>sides)throw Error('Invalid splash recovery die');return n!;});
 if(tape.length)throw Error('Unused splash recovery dice');
 return reconcileReachBoundConditions(result.state);
}
export function settleStrikeSplash(state:readonly Combatant[],instance:ActionInstance,a:Combatant,t:Combatant,w:WeaponAttack,recipients:readonly string[],g:StrikeGeometry,random:RandomSource,phaseFamiliarResistance?:number){
 if(phaseFamiliarResistance!==undefined&&recipients.length!==1)throw Error('Familiar protection is recipient-local');
 const packets=binding(a,w,g),changes:StateChange[]=[],events:RuleEvent[]=[],roll=dieRollerFromRandom(random);
 let working=[...state];
 for(const id of recipients){
  const victim=working.find(c=>c.id===id);
  if(!victim||victim.defeated||weaponParrySplashImmune(victim))continue;
  const recoveryDice:number[]=[];
  const change:StateChange={id:instance.id+':strike.splash:'+id,type:STRIKE_SPLASH,entityId:id,source,data:{actorId:a.id,primaryId:t.id,weaponId:w.id,attemptId:instance.id+':strike.attempt',turnOwnerId:g.turnOwnerId,packets:JSON.parse(JSON.stringify(packets)),recoveryDice,...(phaseFamiliarResistance===undefined?{}:{phaseFamiliarResistance}),...(victim.orcFerocityChoice!==undefined?{orcFerocity:victim.orcFerocityChoice}:{})}};
  const result=applyPackets(working,change,g,sides=>{const n=roll(sides);recoveryDice.push(n);return n;});
  working=reconcileReachBoundConditions(result.state);
  changes.push(change);
  events.push({id:change.id+':after',type:'damage.after',transactionId:instance.rootId,actorId:a.id,actionId:source.id,targetIds:[id],instance,data:{amount:result.damage,hpLost:result.hpDamage,splash:true,damageType:packets[0].type,packets:JSON.parse(JSON.stringify(packets))}});
 }
 return {state:working,changes,events};
}
