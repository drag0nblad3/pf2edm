import type {Combatant} from '../../../types/pf2e';
import type {RandomSource,ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {CHAMPION_REACTIONS,championHitTargetEligible,ironCommandEligible,championAllyResistance,championSelfishResistance,redemptionDecision,
 championReprisalDice,viciousVengeanceBonus,ironCommandDecision,recordChampionSelfReaction,recordOngoingSelfishness,grandeurReveal,type ChampionCause} from '../progression/champion';
import {canOfferReaction,championReactionInRange,weaponReady} from '../../playerRules';
import {cannotAct} from '../combat/conditionState';
import {checkCreatureLine} from '../combat/visibility';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {resolveCombatDamageMitigation,applyCombatDamage} from './combatDamage';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {dieRollerFromRandom} from '../resolution/checks';
import type {StrikeGeometry} from './atomicStrike';
import type {PendingStrikeDamage} from './strikeDamageCompletion';
import {strikeDamageInput} from './strikeDamageInput';
import {oathReactionResistance,recordOathReaction} from '../combat/championOaths';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {reactionStepPlans} from './publishedScuttle';
import {projectGroundMove} from './groundMovement';
import {settleLiberatingFollowup} from './liberatingStep';

/** Champion's reaction (Retributive Strike, Glimpse of Redemption, Liberating
 * Step, Flash of Grandeur, Iron Command, Selfish Shield, Destructive
 * Vengeance) in the native Strike damage windows. Offered after Intercept
 * windows and before Shield Block, once the enemy's Strike would damage the
 * champion's ally (or the champion, for the self causes). */
export const CHAMPION_WINDOW='champion-reaction';
export const CHAMPION_REACTION='reaction:champions-reaction';
export const CHAMPION_REACTION_CHANGE='strike.champion-reaction';
const causeOf=(c:Combatant)=>{const k=c.championCause;return k&&Object.hasOwn(CHAMPION_REACTIONS,k)?k as ChampionCause:undefined;};
export function championResistance(c:Combatant,cause:ChampionCause,foe:Combatant){
 const base=cause==='desecration'?championSelfishResistance(c.level):cause==='obedience'||cause==='iniquity'?0:championAllyResistance(c.level);
 return base&&base+oathReactionResistance(c,foe);
}
/** Champion feats that change the reaction (Player Core 2). */
export const ownsNimbleReprisal=(c:Combatant)=>acquiredClassFeat(c,'champion','nimble reprisal',1);
export const ownsWeightOfGuilt=(c:Combatant)=>acquiredClassFeat(c,'champion','weight of guilt',1);
export const ownsIronRepercussions=(c:Combatant)=>acquiredClassFeat(c,'champion','iron repercussions',1);
const meleeWeapons=(c:Combatant)=>c.weapons.filter(w=>!w.isRanged&&weaponReady(c,w));
const inMeleeReach=(c:Combatant,foe:Combatant)=>meleeWeapons(c).some(w=>withinCreatureReach(c,foe,meleeReachFt(c,w)));
/** Nimble Reprisal: Step so a foe within 5 feet beyond reach is in reach. */
function nimbleReprisalSteps(state:readonly Combatant[],c:Combatant,foe:Combatant,geometry:StrikeGeometry){
 if(!ownsNimbleReprisal(c)||inMeleeReach(c,foe)||!meleeWeapons(c).some(w=>withinCreatureReach(c,foe,meleeReachFt(c,w)+5)))return [];
 return reactionStepPlans(state,c,{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry}).filter(p=>inMeleeReach({...c,x:p.x,y:p.y,zFt:p.zFt},foe));
}
/** The option a reaction choice selects, carried in its bound id. */
export type ChampionVariant={kind:'base'}|{kind:'stupefied'}|{kind:'persistent'}|{kind:'retreat'}|{kind:'step';x:number;y:number};
export function championChoiceVariant(choice:Pick<ReactionChoice,'id'>):ChampionVariant{
 const id=JSON.parse(choice.id) as unknown[];
 if(id[3]==='stupefied'||id[3]==='persistent'||id[3]==='retreat')return {kind:id[3]};
 if(id[3]==='step'&&typeof id[4]==='number'&&typeof id[5]==='number')return {kind:'step',x:id[4],y:id[5]};
 return {kind:'base'};
}
function championVariants(state:readonly Combatant[],c:Combatant,cause:ChampionCause,foe:Combatant,geometry:StrikeGeometry):unknown[][]{
 if(cause==='redemption'&&ownsWeightOfGuilt(c))return [[],['stupefied']];
 if(cause==='obedience'&&ownsIronRepercussions(c))return [[],['persistent']];
 // Liberating Step: the ally always gets the free Escape; the safe Step is opted into.
 if(cause==='liberation')return [[],['retreat']];
 if(cause==='justice')return [[],...nimbleReprisalSteps(state,c,foe,geometry).map(p=>['step',p.x,p.y])];
 return [[]];
}
export function championStrikeCandidates(state:readonly Combatant[],trigger:RuleEvent,geometry:StrikeGeometry):ReactionChoice[]{
 const t=state.find(c=>c.id===trigger.targetIds[0]),foe=state.find(c=>c.id===trigger.actorId);
 if(!t||!foe||t.side==='enemy'||t.defeated||foe.side!=='enemy'||Number(trigger.data.amount)<=0)return [];
 return state.flatMap(c=>{
  const cause=causeOf(c);
  if(c.side!=='pc'||!cause||!canOfferReaction(c)||cannotAct(c)||!championHitTargetEligible(c,t.id)||cause==='obedience'&&!ironCommandEligible(foe))return [];
  if(!championReactionInRange(creatureDistanceFt(c,t),creatureDistanceFt(c,foe),checkCreatureLine(c,t,geometry.tileMap).blocked,checkCreatureLine(c,foe,geometry.tileMap).blocked))return [];
  return championVariants(state,c,cause,foe,geometry).map(v=>({id:JSON.stringify([trigger.id,c.id,'champion',...v]),eventId:trigger.id,reactorId:c.id,actionId:CHAMPION_REACTION}));
 });
}
/** The reaction receipt: every random roll and the foe's choice is fixed here. */
/** Trigger data for the window: the raw Strike damage packets it would deal. */
export function championTriggerData(plan:PendingStrikeDamage,amount:number){
 return {window:CHAMPION_WINDOW,amount,packets:JSON.parse(JSON.stringify(plan.packets)),damageType:plan.damageType,critical:plan.critical,...(plan.damageSource?{damageSource:JSON.parse(JSON.stringify(plan.damageSource))}:{})};
}
export function championReactionChange(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent,geometry:StrikeGeometry,random:RandomSource):StateChange{
 const plan={targetId:trigger.targetIds[0],damageType:String(trigger.data.damageType),packets:trigger.data.packets,persistent:[],critical:trigger.data.critical===true,attackerId:trigger.actorId,turnOwnerId:geometry.turnOwnerId??trigger.actorId,damageSource:trigger.data.damageSource} as unknown as PendingStrikeDamage;
 const c=state.find(a=>a.id===choice.reactorId)!,foe=state.find(a=>a.id===trigger.actorId)!,t=state.find(a=>a.id===trigger.targetIds[0])!;
 const cause=causeOf(c)!,roll=dieRollerFromRandom(random),dice=championReprisalDice(c.level);
 const res=championResistance(c,cause,foe);
 const protectedDamage=resolveCombatDamageMitigation(state,t,{...strikeDamageInput(plan,geometry.nowSeconds,geometry.tileMap),extra:{...strikeDamageInput(plan,geometry.nowSeconds,geometry.tileMap).extra,reactionResistance:res}}).total;
 const data:Record<string,import('../core/contracts').Json>={cause,foeId:foe.id,targetId:t.id,resistance:res,ownTurn:geometry.turnOwnerId===c.id};
 if(cause==='redemption')data.decision=redemptionDecision(!!foe.traits?.some(x=>x.toLowerCase()==='mindless'),protectedDamage);
 if(cause==='obedience'){
  data.decision=ironCommandDecision(foe,dice);
  // Iron Repercussions: chosen before the foe decides; same dice, persistent.
  if(championChoiceVariant(choice).kind==='persistent')data.persistentDice=dice;
  else if(data.decision==='refuse')data.counter=Array.from({length:dice},()=>roll(6)).reduce((n,x)=>n+x,0);
 }
 if(cause==='iniquity'){
  data.increase=Array.from({length:dice},()=>roll(6)).reduce((n,x)=>n+x,0);
  data.counter=Array.from({length:dice},()=>roll(6)).reduce((n,x)=>n+x,0)+viciousVengeanceBonus(c);
 }
 const variant=championChoiceVariant(choice);
 if(variant.kind==='stupefied')data.condition='Stupefied';
 if(variant.kind==='step')data.step={x:variant.x,y:variant.y};
 if(cause==='liberation'){data.escapeNatural=roll(20);data.retreat=variant.kind==='retreat';}
 return {id:choice.id+':champion',type:CHAMPION_REACTION_CHANGE,entityId:c.id,source:{id:CHAMPION_REACTION,kind:'class',name:CHAMPION_REACTIONS[cause]},data};
}
export function applyChampionReactionChange(state:readonly Combatant[],change:StateChange,geometry?:StrikeGeometry):Combatant[]{
 const d=change.data,foeId=String(d.foeId),cause=d.cause as ChampionCause;
 const c=state.find(a=>a.id===change.entityId);
 if(!c||!c.reactionAvailable||!Object.hasOwn(CHAMPION_REACTIONS,cause))throw Error('Champion reaction unavailable');
 const ownTurn=d.ownTurn===true;
 const foe=state.find(a=>a.id===foeId);
 let next=state.map(a=>a.id===c.id?{...recordOngoingSelfishness(recordChampionSelfReaction(foe?recordOathReaction(a,foe,ownTurn):a,foeId,ownTurn),foeId,geometry?.turnOwnerId),reactionAvailable:false}:
  a.id!==foeId?a:cause==='grandeur'?grandeurReveal(a,c,ownTurn):cause==='obedience'&&d.decision==='kneel'?applyCombatConditionGrants(a,[{name:'Prone'}]):
  cause==='obedience'&&d.decision==='refuse'&&typeof d.persistentDice==='number'?applyCombatConditionGrants(a,[{name:'Persistent Damage',damageType:'mental',damageFormula:d.persistentDice+'d6',sourceId:CHAMPION_REACTION}]):
  cause==='redemption'&&d.decision==='refuse'?applyCombatConditionGrants(a,[{name:d.condition==='Stupefied'?'Stupefied':'Enfeebled',value:2,durationRounds:geometry?.turnOwnerId===a.id?2:1,expiresOnId:a.id,expiresAt:'end'}]):a);
 const step=d.step as {x?:unknown;y?:unknown}|undefined;
 if(step){
  const foe=next.find(a=>a.id===foeId),self=next.find(a=>a.id===c.id);
  if(!geometry||!foe||!self||cause!=='justice')throw Error('Invalid Nimble Reprisal Step');
  const plan=nimbleReprisalSteps(next,self,foe,geometry).find(p=>p.x===step.x&&p.y===step.y);
  if(!plan)throw Error('Nimble Reprisal Step destination unavailable');
  next=projectGroundMove(next,c.id,plan,{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry});
 }
 if(cause==='liberation'){
  if(!geometry||typeof d.escapeNatural!=='number')throw Error('Invalid Liberating Step receipt');
  next=settleLiberatingFollowup(next,String(d.targetId),foeId,geometry.turnOwnerId,d.escapeNatural,geometry.encounter,geometry.tileMap,d.retreat===true,acquiredClassFeat(c,'champion','unimpeded step',1));
 }
 const counter=Number(d.counter??0);
 if(counter>0&&geometry)next=applyCombatDamage(next,{targetId:foeId,rawDamage:counter,damageType:cause==='obedience'?'mental':'spirit',isCrit:false,
  extra:{attackerId:c.id,nowSeconds:geometry.nowSeconds,damageSource:{magical:true,ghostTouch:false,materials:[]}}},geometry.turnOwnerId??c.id,()=>{throw Error('Champion reprisal damage rolls no dice');}).state;
 return next;
}
/** How the triggering Strike damage changes after the reaction. */
export function championDamageAdjustment(change:StateChange):{prevent?:true;reactionResistance?:number;reactionDamageIncrease?:number}{
 const d=change.data,cause=d.cause as ChampionCause;
 if(cause==='redemption'&&d.decision==='repent')return {prevent:true};
 if(cause==='obedience')return {};
 if(cause==='iniquity')return {reactionDamageIncrease:Number(d.increase)};
 return {reactionResistance:Number(d.resistance)};
}
/** Retributive Strike: melee weapons with the foe in reach; with Nimble
 * Reprisal, ranged weapons when the foe is out of reach (range is checked by
 * the Strike's own admission; the aura was checked by the offer). */
export function retributiveStrikeWeapons(state:readonly Combatant[],change:StateChange){
 if(change.data.cause!=='justice')return [];
 const c=state.find(a=>a.id===change.entityId),foe=state.find(a=>a.id===change.data.foeId);
 if(!c||!foe||foe.defeated||foe.currentHp<=0)return [];
 const melee=meleeWeapons(c).filter(w=>withinCreatureReach(c,foe,meleeReachFt(c,w)));
 return melee.length||!ownsNimbleReprisal(c)?melee:c.weapons.filter(w=>w.isRanged&&weaponReady(c,w));
}
