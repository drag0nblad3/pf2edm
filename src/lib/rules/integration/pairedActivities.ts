import {SPELL_SWIPE,EXPANSIVE_SPELLSTRIKE,DELIVERY_DEBIT,ownsSpellSwipe,ownsExpansiveSpellstrike,deliveredCast,deliveredAttackDamage,deliveryPlacement,deliveredAreaTargets,deliveredSaveIssue,planDeliveredSaveEffects,type DeliveryPlacement} from './weaponDeliveredSave';
import type {DeliveredSavePlan} from './atomicSpellSave';
import {spellAreaShape} from './spellTargeting';
import {IMPALING_FINISHER,finisherIssue,finisherPrecisionDice,finisherSpentChange,impalingFinisherSource,planFinisherAftermath} from './swashbucklerFinishers';
import {activityChildInvocation} from './activityChild';
import {ORDINARY_ATHLETICS,applyOrdinaryAthleticsChange,createOrdinaryAthleticsHandler,ordinaryAthleticsDefinitions} from './ordinaryAthleticsActions';
import {PAIRED_RIDER_OUTCOMES,pairedSaveRiderEffects,pairedSaveRiderOutcome,pairedSaveRiderPossible,dealtDamageTo} from './pairedSaveRiders';
import {creatureDistanceFt,occupiedSquareKeys,tileKey,isNear} from '../combat/gridGeometry';
import {openActionDecision,resolveActionDecision,type ActionDecision} from '../core/actionDecision';
import {stumblingFeintAvailable,settleMonkPrelude} from './monkSkillPrelude';
import {stunningBlowsAvailable} from './stunningBlows';
import {TRICKSTERBANE_COUNTERACT,tricksterbanePlan,tricksterbaneOutcome} from './tricksterbaneCounteract';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {SPINNING_STAFF_DEBIT,spinningStaffSource,spinningStaffCast,spinningStaffWeapon} from './magusSpinningStaff';
import {rollSpellDisruption,spellCastingIssue} from './spellDisruption';
import {INNER_UPHEAVAL_DEBIT,innerUpheavalSource,innerUpheavalCast,innerUpheavalChoice,innerUpheavalIssue,innerUpheavalContributions,type InnerUpheavalChoice} from './monkInnerUpheaval';
import {bindPublishedStrikeSeries,publishedStrikeSeriesIssues,publishedSeriesTargets} from './publishedStrikeSeries';
import {planBoneArmor} from './ruggedTravel';
import {pairedMeleeHands,pairedDoubleSliceHands,pairedShotHands,combinationWeapons} from './pairedHandOwnership';
import {hasActionGrant} from '../imports/actionGrants';
import {PAIRED_RECHARGE,pairedRechargeIssue,planPairedRecharge} from './pairedActivityRecharge';
import {reviewedBosunPike,bosunPikeShift,reviewedBosunFist,FORCED_STEP_EFFECT} from './bosunPike';
import {scopedModifierValue} from '../imports/scopedModifiers';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionInstance,EventResolution,Json,RandomSource,ReactionDecision,RuleEvent,RuleIssue,RuleTrace,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation,RegisteredEffectResolution} from '../core/effectRegistry';
import {applyChanges} from '../core/transactions';
import {buildBaselineActivityPlan} from '../resolution/activityPlans.mjs';
import {createActivity,startActivityStep,finishActivityStep,interruptActivity} from '../resolution/activities.mjs';
import {combineStrikePackets,weaponReady,monkFlurryWeaponEligible} from '../../playerRules';
import {cannotAct,hasCondition} from '../../combatEngine';
import {STRIKE,applyStrikeChange,strikePilotIssues,type PendingStrikeDamage,type StrikeGeometry} from './atomicStrike';
import {hitRiders} from './strikeDamageCompletion';
import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {createStrikeWindows,type StrikeWindowResult} from './strikeWindows';
import {isFlankedBy} from '../combat/defensiveGeometry';

export const pairedActivityIds=['overwhelming-combination','double-slice','flurry-of-blows','hunted-shot','twin-takedown','twin-feint','pike-and-strike','published-strike-series','published-flurry','spinning-staff','rebounding-toss','inner-upheaval','double-shot','triple-shot','quick-reversal','swipe','impaling-finisher','paired-shots','recharging-flurry','spell-swipe','expanded-spellstrike'] as const;
export type PairedActivityId=typeof pairedActivityIds[number];
export const pairedActionId=(id:PairedActivityId)=>'activity:'+id;
/** One weapon against two different enemies. */
export const twoTargetActivity=(id:PairedActivityId)=>id==='spell-swipe'||id==='double-shot'||id==='triple-shot'||id==='quick-reversal'||id==='swipe'||id==='impaling-finisher';
/** Recharging Flurry (magus L4, feats:8uyo7y5zqRUT1kbt): the second Strike may
 * go to another foe, with a smaller penalty if you haven't attacked it this turn. */
const freshTargetBonus=(actor:Combatant,id:PairedActivityId,index:number,targetId:string)=>
 id!=='recharging-flurry'||index!==1||actor.targetsAttackedThisTurn?.includes(targetId)||!actor.attacksThisTurn?0:actor.attacksThisTurn>1?2:1;
/** Each hit's damage is settled on its own. */
const deliveredActivity=(id:PairedActivityId)=>id==='spell-swipe'||id==='expanded-spellstrike';
const separateDamage=(id:PairedActivityId)=>deliveredActivity(id)||id==='inner-upheaval'||id==='pike-and-strike'||id==='twin-feint'||id==='spinning-staff'||id==='rebounding-toss'||id==='recharging-flurry'||twoTargetActivity(id);
/** One attack roll compared to both. */
const sharedAttack=(id:PairedActivityId)=>id==='swipe'||id==='impaling-finisher';
/** Triple Shot (feats:hkdP5tsTAoqJDR8v): Double Shot may take the same target twice, or a third Strike for one more action. */
const mayRepeat=(a:Combatant,id:PairedActivityId)=>(id==='double-shot'||id==='triple-shot')&&hasActionGrant(a,pairedActionId('triple-shot'));
const title=(id:PairedActivityId)=>id.split('-').map(p=>p[0].toUpperCase()+p.slice(1)).join(' ');
/** The one-action form is only for an activity that prints one action. */
const seriesCostIssues=(state:readonly Combatant[],s:{id:PairedActivityId;actorId:string},g:StrikeGeometry):string[]|undefined=>{
 const actor=state.find(c=>c.id===s.actorId),b=actor&&bindPublishedStrikeSeries(actor,g);
 return b&&(b.cost===1)!==(s.id==='published-flurry')?['This activity has another action cost']:undefined;
};
/** A creature's own Strikes in one activity: two actions, or one action once per turn. */
const isSeries=(id:PairedActivityId)=>id==='published-strike-series'||id==='published-flurry';
export const pairedActivityCost=(id:PairedActivityId)=>id==='spell-swipe'||id==='triple-shot'?3:id==='expanded-spellstrike'?2:id==='double-slice'||id==='rebounding-toss'||id==='double-shot'||id==='swipe'||id==='pike-and-strike'||id==='twin-feint'||id==='published-strike-series'||id==='paired-shots'||id==='recharging-flurry'?2:1;
export const pairedActivityFlourish=(id:PairedActivityId)=>!deliveredActivity(id)&&id!=='double-slice'&&id!=='inner-upheaval'&&id!=='pike-and-strike'&&id!=='twin-feint'&&!isSeries(id)&&id!=='spinning-staff'&&id!=='impaling-finisher'&&id!=='paired-shots'&&id!=='recharging-flurry';
export function pairedActivityDefinition(id:PairedActivityId):ActionDefinition{
 const actionId=pairedActionId(id),source=id==='spell-swipe'?{id:SPELL_SWIPE,kind:'feat' as const,name:'Spell Swipe'}:id==='expanded-spellstrike'?{id:EXPANSIVE_SPELLSTRIKE,kind:'feat' as const,name:'Expansive Spellstrike'}:id==='impaling-finisher'?impalingFinisherSource:id==='spinning-staff'?spinningStaffSource:id==='inner-upheaval'?innerUpheavalSource:{id:actionId,kind:id==='pike-and-strike'||isSeries(id)?'creature' as const:'feat' as const,name:title(id)};
 return {id:actionId,source,automation:'automated',traits:{action:id==='spinning-staff'?[{id:'concentrate'},{id:'focus'},{id:'magus'}]:id==='inner-upheaval'?[{id:'concentrate'},{id:'focus'},{id:'monk'}]:pairedActivityFlourish(id)?[{id:'flourish'}]:id==='impaling-finisher'?[{id:'finisher'}]:[]},
   costs:[{id:actionId+':cost',resource:'actions',amount:pairedActivityCost(id)}],target:{min:id==='triple-shot'||id==='double-shot'?1:id==='spinning-staff'||twoTargetActivity(id)?2:1,max:id==='triple-shot'?3:id==='spinning-staff'||id==='rebounding-toss'||id==='recharging-flurry'||twoTargetActivity(id)?2:isSeries(id)?4:1,kind:'creature'},
   effects:[{id:actionId+':resolve',type:'activity.paired-strikes',data:{activity:id}},...pairedSaveRiderEffects(id,actionId,actionId+':resolve')]};
}
const find=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
/** All choices are checked against the saved actor and exact feature grant.
 * This version covers same-target paired attacks; distinct-target Flurry
 * remains a separate selection variant, not silently redirected. */
export function pairedActivityIssues(state:readonly Combatant[],id:PairedActivityId,actorId:string,targetId:string,weaponIds:readonly string[],geometry:StrikeGeometry,secondTargetId=targetId):string[]{
 const a=find(state,actorId),t=find(state,targetId),other=find(state,secondTargetId);
 if(!other||other.side!=='enemy'&&secondTargetId!==targetId||other.defeated)return ['Both targets must be foes'];
 if(id==='pike-and-strike'){
   if(!a||!t||geometry.turnOwnerId!==a.id||cannotAct(a)||hasCondition(a,'Stunned')||(weaponIds.length!==1&&weaponIds.length!==2)||reviewedBosunPike(a)?.id!==weaponIds[0])return ['Exact Bosun pike activity unavailable'];
   if(weaponIds.length===1&&!bosunPikeShift(a,t,state,geometry.encounter,geometry.tileMap))return ['No supported reposition destination'];
   if(weaponIds.length===2&&reviewedBosunFist(a)?.id!==weaponIds[1])return ['Exact Bosun fist occurrence unavailable'];
   return weaponIds.flatMap(w=>strikePilotIssues(state,a.id,t.id,w,geometry,'subordinate',0,false,STRIKE,true));
 }
 if(!a||a.side!=='pc'||!t||t.side!=='enemy'||t.defeated||geometry.turnOwnerId!==a.id)return ['Requires an active PC and hostile target'];
 if(id==='inner-upheaval'){
   const w=a.weapons.find(x=>x.id===weaponIds[0]);
   if(weaponIds.length!==1||!w||!weaponReady(a,w)||a.finisherUsed||cannotAct(a))return ['Inner Upheaval requires one ready unarmed attack'];
   return strikePilotIssues(state,a.id,t.id,w.id,geometry,'subordinate',0,false,STRIKE,true);
 }
 if(id==='overwhelming-combination'){
   if(!combinationWeapons(a).some(pair=>pair.every((w,i)=>w.id===weaponIds[i])))return ['Requires Spirit Warrior, a held qualifying melee weapon and the owned fist'];
 }else if(!hasActionGrant(a,pairedActionId(id)))return ['Required feat or class feature unavailable'];
 const rechargeIssue=pairedRechargeIssue(a,pairedActionId(id),{encounterId:geometry.encounter.id,round:geometry.round});
 if(rechargeIssue)return [rechargeIssue];
 if(a.finisherUsed||cannotAct(a)||hasCondition(a,'Stunned'))return ['Actor cannot use this attack activity'];
 if(pairedActivityFlourish(id)&&a.flourishUsed)return ['Flourish already used'];
 if(weaponIds.length!==2)return ['Two Strike weapon selections required'];
 const first=a.weapons.find(w=>w.id===weaponIds[0]),second=a.weapons.find(w=>w.id===weaponIds[1]);
 if(!first||!second||!weaponReady(a,first)||!weaponReady(a,second))return ['Selected weapons not ready'];
 if(id==='double-slice'||id==='twin-takedown'||id==='twin-feint'||id==='recharging-flurry'){
   if(!(id==='double-slice'?pairedDoubleSliceHands(a,first,second):pairedMeleeHands(a,first,second)))return ['Requires distinct eligible weapons held in separate hands'];
 }
 if(id==='paired-shots'&&!pairedShotHands(a,first,second))return ['Paired Shots needs a loaded one-handed firearm or crossbow in each hand'];
 if(id==='flurry-of-blows'&&(!monkFlurryWeaponEligible(a,first)||!monkFlurryWeaponEligible(a,second)))return ['Flurry requires unarmed attacks or eligible Monastic Weaponry'];
 if(id==='hunted-shot'&&(!first.isRanged||first.reload!==0||first.id!==second.id))return ['Hunted Shot requires one reload-0 ranged weapon'];
 if((id==='hunted-shot'||id==='twin-takedown')&&a.huntedPreyId!==t.id)return ['Target must be hunted prey'];
 for(const [w,foe] of [[first,t],[second,other]] as const){
   const issues=strikePilotIssues(state,a.id,foe.id,w.id,geometry,'subordinate',0,false,STRIKE,true);
   if(issues.length)return issues;
 }
 return [];
}
/** Rebounding Toss (PC1 fighter L2, feats:5SBFayX7JqKYANwa): a ranged Strike
 * with a held thrown weapon; on a hit it rebounds for a second Strike against
 * a different enemy within 10 feet of the first target. Both count toward the
 * multiple attack penalty, which increases only after both. The rebound is
 * measured from the fighter like any ranged Strike (simplification). */
function reboundingIssues(state:readonly Combatant[],s:{actorId:string;targetIds:string[];weapons:string[]},g:StrikeGeometry):string[]{
 const a=find(state,s.actorId),targets=s.targetIds.map(id=>find(state,id)),w=a?.weapons.find(x=>x.id===s.weapons[0]);
 if(!a||a.side!=='pc'||a.id!==g.turnOwnerId||!hasActionGrant(a,pairedActionId('rebounding-toss'))||a.finisherUsed||a.flourishUsed||cannotAct(a)||hasCondition(a,'Stunned'))return ['Rebounding Toss requires the feat and an unused flourish on your turn'];
 if(!w||!w.isRanged||!w.traits.some(t=>/^thrown\b/i.test(t.trim()))||!weaponReady(a,w)||s.weapons.length!==s.targetIds.length||s.weapons.some(x=>x!==w.id))return ['Rebounding Toss requires one held thrown weapon for each Strike'];
 if(!targets.length||targets.length>2||targets.some(t=>!t||t.side==='pc'||t.defeated||t.mergedFamiliar)||new Set(s.targetIds).size!==s.targetIds.length)return ['Rebounding Toss requires one or two different enemies'];
 if(targets[1]&&!isNear(targets[0]!,targets[1],10))return ['The rebound target must be within 10 feet of the first target'];
 return s.targetIds.flatMap(t=>strikePilotIssues(state,a.id,t,w.id,g,'subordinate',0,false,STRIKE,true));
}
/** Two Strikes against two different enemies with one weapon: Double Shot
 * (PC1 fighter L4, feats:PwcmmJOLY8C9JHau: reload-0 ranged weapon, -2 on each,
 * MAP increases after both) and Quick Reversal (PC1 fighter L4,
 * feats:SnIx3FhBuuq6AZD0, press: two enemies flanking you, melee; the second
 * Strike uses the first's MAP and does not count toward it). */
const twoTargetLabel=title;
/** Impaling Finisher reaches the foe directly behind the first, in a straight line from your space. */
export function directlyBehind(a:Combatant,first:Combatant,second:Combatant):boolean{
 if(!isNear(a,first,5)||!isNear(first,second,5))return false;
 const near=new Set(occupiedSquareKeys(first)),far=new Set(occupiedSquareKeys(second));
 return occupiedSquareKeys(a).some(key=>{
  const [x,y]=key.split(',').map(Number);
  return [-1,0,1].some(dx=>[-1,0,1].some(dy=>{
   if(!dx&&!dy)return false;
   let n=1;
   while(near.has(tileKey(x+dx*n,y+dy*n)))n++;
   return n>1&&far.has(tileKey(x+dx*n,y+dy*n));
  }));
 });
}
/** The one attack also reaches the foe behind the first. */
const impalingReach=(state:readonly Combatant[],id:PairedActivityId,actorId:string,targetId:string,weaponId:string,index:number):Combatant[]=>{
 const target=find(state,targetId);
 return id!=='impaling-finisher'||index!==1||!target?[...state]:state.map(a=>a.id===actorId?{...a,weapons:a.weapons.map(w=>w.id===weaponId?{...w,reachFt:Math.max(w.reachFt??5,creatureDistanceFt(a,target))}:w)}:a);
};
function twoTargetIssues(state:readonly Combatant[],id:PairedActivityId,s:{actorId:string;targetIds:string[];weapons:string[]},g:StrikeGeometry):string[]{
 const a=find(state,s.actorId),targets=s.targetIds.map(t=>find(state,t)),w=a?.weapons.find(x=>x.id===s.weapons[0]);
 if(!a||a.side!=='pc'||a.id!==g.turnOwnerId||!hasActionGrant(a,pairedActionId(id))||a.finisherUsed||pairedActivityFlourish(id)&&a.flourishUsed||cannotAct(a)||hasCondition(a,'Stunned'))return [twoTargetLabel(id)+' requires the feat, on your turn, with no '+(id==='impaling-finisher'?'finisher':'flourish')+' used yet'];
 const strikes=id==='triple-shot'?3:2;
 if(targets.length!==strikes||targets.some(t=>!t||t.side===a.side||t.defeated||t.mergedFamiliar)||s.targetIds[0]===s.targetIds[1]&&!mayRepeat(a,id))return [twoTargetLabel(id)+' requires two different enemies'];
 if(!w||!weaponReady(a,w)||s.weapons.length!==strikes||s.weapons.some(x=>x!==w.id))return [twoTargetLabel(id)+' uses the same ready weapon for both Strikes'];
 if((id==='double-shot'||id==='triple-shot')&&(!w.isRanged||w.reload!==0))return ['Double Shot requires a ranged weapon with reload 0'];
 // Swipe (PC1 barbarian/fighter L4, feats:JbrVcOf82oFXk3mY): one melee
 // attack roll compared to two adjacent enemies in reach; counts as two attacks.
 if(id==='swipe'||id==='spell-swipe'){
  if(w.isRanged)return ['Swipe requires a melee Strike'];
  if(!isNear(targets[0]!,targets[1]!,5))return ['The two Swipe targets must be adjacent to each other'];
 }
 if(id==='impaling-finisher'){
  if(w.isRanged||!['bludgeoning','piercing'].includes(w.damageType.toLowerCase()))return ['Impaling Finisher requires a bludgeoning or piercing melee Strike'];
  if(!directlyBehind(a,targets[0]!,targets[1]!))return ['The second foe must be directly behind the first, in a straight line from you'];
  const issue=finisherIssue(a,targets[0]!,w,IMPALING_FINISHER,'ordinary',g.turnOwnerId);
  if(issue)return [issue];
 }
 if(id==='quick-reversal'){
  if(w.isRanged)return ['Quick Reversal requires a melee Strike'];
  if(a.attacksThisTurn<1)return ['Quick Reversal has the press trait: you must already have attacked this turn'];
  if(targets.some(t=>!isFlankedBy(a,t!,[...state])))return ['Both targets must be enemies flanking you'];
 }
 return s.targetIds.flatMap((t,i)=>strikePilotIssues(impalingReach(state,id,a.id,t,w.id,i),a.id,t,w.id,g,'subordinate',0,false,STRIKE,true));
}
function spinningIssues(state:readonly Combatant[],s:{actorId:string;targetIds:string[];weapons:string[];optionKey?:string;rank?:number},g:StrikeGeometry):string[]{
 const a=find(state,s.actorId),targets=s.targetIds.map(id=>find(state,id));
 if(!a||a.id!==g.turnOwnerId||a.finisherUsed||cannotAct(a)||s.targetIds.length!==2||s.targetIds[0]===s.targetIds[1]||targets.some(t=>!t||t.side!=='enemy'||t.defeated||t.mergedFamiliar)||s.weapons.length!==2||s.weapons[0]!==s.weapons[1]||typeof s.optionKey!=='string'||typeof s.rank!=='number')return ['Spinning Staff requires two distinct foes, one staff and an available focus cast'];
 const cast=spinningStaffCast(a,{actorId:a.id,optionKey:s.optionKey,rank:s.rank}),w=a.weapons.find(w=>w.id===s.weapons[0]);
 if(!cast||spellCastingIssue(a,cast.spell,g.tileMap)||!w||!spinningStaffWeapon(a,w))return ['Spinning Staff cast or held staff unavailable'];
 return targets.flatMap(t=>strikePilotIssues(state,a.id,t!.id,w.id,g,'subordinate',0,false,STRIKE,true));
}
type ActivityState=ReturnType<typeof createActivity>;
type Saved={deliveryDamageIndex?:number;deliverySaveSettled?:true;cast?:DeliveredSavePlan;placement?:DeliveryPlacement;spellTarget?:string;spellChecks?:Record<string,string>;targetHp?:number[];sharedDamageRolls?:number[];seriesHitSteps?:number[];sharedNatural?:number;damagedStrikes?:number;reboundOffer?:Json;reboundEvent?:RuleEvent;kind:'paired-activity-v1';activity:ActivityState;id:PairedActivityId;actorId:string;targetId:string;targetIds?:string[];stepTargets?:Json;optionKey?:string;rank?:number;weapons:string[];initialMap:number;hits:PendingStrikeDamage[];stunningBlows?:boolean;stumblingFeint?:boolean;upheaval?:InnerUpheavalChoice;feintOffGuard?:boolean;regenerationKey?:string;pikeHit?:boolean;child?:{id:string;continuation:Json};combined?:Json};
export function createPairedActivityHandler(geometry:StrikeGeometry):EffectHandler<Combatant[]>{
 const windows=createStrikeWindows(geometry);
 const regenerationKey=staticRegenerationAuthorityKey(geometry.regeneration);
 const selections=(invocation:EffectInvocation)=>{
   const id=invocation.effect.data.activity as PairedActivityId,f=invocation.action.context.facts;
   // Shots that come back to a target name every step; the targets themselves are each listed once.
   const listed=invocation.action.context.targetIds,steps=f['activity.stepTargets'],shots=(id==='double-shot'||id==='triple-shot')&&Array.isArray(steps)&&steps.every(t=>listed.includes(String(t)))&&listed.every(t=>steps.includes(t))?steps.map(String):undefined;
   return {id,actorId:invocation.action.context.actorId,targetId:listed[0],targetIds:shots??[...listed],...(steps===undefined||shots?{}:{stepTargets:steps}),weapons:Array.isArray(f['activity.weapons'])?f['activity.weapons'].map(String):[],...(id==='spinning-staff'||deliveredActivity(id)?{optionKey:typeof f['activity.optionKey']==='string'?f['activity.optionKey']:undefined,rank:typeof f['activity.rank']==='number'?f['activity.rank']:undefined}:{}),...(deliveredActivity(id)?{placement:deliveryPlacement(f['activity.placement']),placementGiven:f['activity.placement']!==undefined,spellTarget:typeof f['activity.spellTarget']==='string'?f['activity.spellTarget']:undefined}:{}),stunningBlows:f['activity.stunningBlows']===true,stumblingFeint:f['activity.stumblingFeint']===true,upheaval:innerUpheavalChoice(f['activity.upheaval']),upheavalGiven:f['activity.upheaval']!==undefined};
 };
 const validate=(state:readonly Combatant[],invocation:EffectInvocation):RuleIssue[]=>{
   const s=selections(invocation);
   if(!pairedActivityIds.includes(s.id))return [{code:'unsupported-activity',ruleId:invocation.action.definition.id,message:'Unsupported paired activity'}];
   if(s.stumblingFeint&&(s.id!=='flurry-of-blows'||!state.some(a=>a.id===s.actorId&&stumblingFeintAvailable(a))))return [{code:'stumbling-feint-unavailable',ruleId:invocation.action.definition.id,message:'Acquired Stumbling Feint, trained Deception and active stance required'}];
   if(s.stunningBlows&&(s.id!=='flurry-of-blows'||!state.some(a=>a.id===s.actorId&&stunningBlowsAvailable(a))))return [{code:'stunning-blows-unavailable',ruleId:invocation.action.definition.id,message:'Acquired Stunning Blows and valid class DC required'}];
   if(s.upheavalGiven||s.id==='inner-upheaval'){
    const a=state.find(c=>c.id===s.actorId),issue=!a||!s.upheaval||(s.id!=='inner-upheaval'&&s.id!=='flurry-of-blows')?'Inner Upheaval requires a valid cast choice':innerUpheavalIssue(a,s.upheaval,s.weapons.map(w=>a.weapons.find(x=>x.id===w)),s.id==='flurry-of-blows')??
     spellCastingIssue(a,innerUpheavalCast(a,{actorId:a.id,optionKey:s.upheaval.optionKey,rank:s.upheaval.rank})!.spell,geometry.tileMap);
    if(issue)return [{code:'unsupported-activity',ruleId:invocation.action.definition.id,message:issue}];
   }
   if(deliveredActivity(s.id)){
    const a=find(state,s.actorId),mode=s.id==='spell-swipe'?'swipe':'expanded',w=a?.weapons.find(w=>w.id===s.weapons[0]);
    const cast=a&&typeof s.optionKey==='string'&&typeof s.rank==='number'?deliveredCast(a,{actorId:a.id,optionKey:s.optionKey,rank:s.rank},mode):undefined;
    const error=(message:string)=>[{code:'spell-delivery-unavailable',ruleId:invocation.action.definition.id,message}];
    if(!a||!cast||!w||w.isRanged||s.weapons.some(id=>id!==w.id)||a.id!==geometry.turnOwnerId||a.finisherUsed||s.placementGiven&&!s.placement)return error('Requires a charged Spellstrike, owned feat, available spell and ready melee weapon');
    if(s.id==='expanded-spellstrike'&&(s.weapons.length!==1||s.targetIds.length!==1||!s.placement)||s.id==='spell-swipe'&&(s.weapons.length!==2||s.targetIds.length!==2))return error('Invalid Strike or area selection');
    if(s.spellTarget!==undefined&&!s.targetIds.includes(s.spellTarget)||s.placement&&!s.targetIds.includes(s.placement.anchorId)||s.placement&&cast.spell.isSpellAttack)return error('Choose an attacked creature as the spell recipient or area anchor');
    if(!s.placement&&s.id==='spell-swipe'&&!spellAreaShape(cast.spell)&&cast.spell.targetType!=='multiEnemy'&&!s.spellTarget)return error('Choose which foe receives the single-target spell');
    const area=s.placement?deliveredAreaTargets(state,a,cast.spell,s.placement,geometry):undefined;
    if(s.placement&&!area)return error('Choose a legal spell area containing the anchor creature');
    if(cast.spell.saveType){const issue=deliveredSaveIssue(state,a,cast.spell,area?.targets.map(t=>t.id)??s.targetIds,geometry,!!area);if(issue)return error(issue);}
    if(s.id==='expanded-spellstrike')return strikePilotIssues(state,a.id,s.targetId,w.id,geometry,'subordinate',0,false,STRIKE,true).map(message=>({code:'spell-delivery-unavailable',ruleId:invocation.action.definition.id,message}));
   }
   return (s.id==='rebounding-toss'?reboundingIssues(state,s,geometry):twoTargetActivity(s.id)?twoTargetIssues(state,s.id,s,geometry):s.id==='spinning-staff'?spinningIssues(state,s,geometry):isSeries(s.id)?seriesCostIssues(state,s,geometry)??publishedStrikeSeriesIssues(state,s.actorId,s.targetIds,s.weapons,geometry,s.stepTargets):pairedActivityIssues(state,s.id,s.actorId,s.targetId,s.weapons,geometry,s.id==='recharging-flurry'?s.targetIds[1]:undefined)).map(message=>({code:'unsupported-activity',ruleId:invocation.action.definition.id,source:invocation.action.definition.source,message}));
 };
 function run(state:readonly Combatant[],invocation:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):RegisteredEffectResolution{
   const parent=invocation.action.context.instance!;
   const issue=nativeRegenerationIssue(state,geometry.encounter.id,geometry.regeneration);
   if(issue||saved.regenerationKey!==regenerationKey)throw Error(issue??'Paired activity regeneration authority changed');
   if(saved.activity.instanceId!==parent.id||saved.actorId!==parent.actorId||saved.id!==invocation.effect.data.activity||!!saved.stunningBlows!==selections(invocation).stunningBlows||!!saved.stumblingFeint!==selections(invocation).stumblingFeint||JSON.stringify(saved.upheaval??null)!==JSON.stringify(selections(invocation).upheaval??null))throw Error('Activity continuation identity mismatch');
   const series=isSeries(saved.id)?bindPublishedStrikeSeries(find(state,saved.actorId)!,geometry):undefined;
   const stepTargets=series&&publishedSeriesTargets(series,saved.targetIds??[],saved.weapons,saved.stepTargets);
   // A hit whose damage still waits to be combined has already taken the weapon's poison with it.
   const doseTaken=(s:readonly Combatant[])=>{const taken=saved.hits.flatMap(h=>h.affliction?.weaponId??[]);return taken.length?s.map(a=>a.id===saved.actorId&&a.side==='pc'?{...a,weapons:a.weapons.map(w=>w.appliedPoison&&taken.includes(w.id)?{...w,appliedPoison:undefined}:w)}:a):s;};
   const shotReadState=(from:readonly Combatant[],index:number,s=doseTaken(from))=>series?.sharedShot&&index===1?s.map(a=>a.id===saved.actorId?{...a,weapons:a.weapons.map(w=>w.id===saved.weapons[0]?{...w,loaded:true}:w)}:a):impalingReach(s,saved.id,saved.actorId,saved.targetIds?.[index]??'',saved.weapons[0],index);
   if(isSeries(saved.id)&&(!series||(series.cost===1)!==(saved.id==='published-flurry')||!stepTargets||saved.activity.plan.mapTiming!==series.mapTiming||JSON.stringify(saved.targetIds)!==JSON.stringify(invocation.action.context.targetIds)||JSON.stringify(saved.weapons)!==JSON.stringify(selections(invocation).weapons)||JSON.stringify(saved.stepTargets)!==JSON.stringify(selections(invocation).stepTargets)))throw Error('Invalid published Strike series continuation');
   if(saved.id==='spinning-staff'&&(JSON.stringify(saved.targetIds)!==JSON.stringify(invocation.action.context.targetIds)||JSON.stringify(saved.weapons)!==JSON.stringify(selections(invocation).weapons)||saved.optionKey!==selections(invocation).optionKey||saved.rank!==selections(invocation).rank||saved.activity.plan.mapTiming!=='sequential'))throw Error('Invalid Spinning Staff continuation');
   let working=[...state];
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:RuleTrace[]=[];
   const seen=new Set<string>();
   const append=(r:{changes?:readonly StateChange[];events?:readonly RuleEvent[];trace?:readonly RuleTrace[]})=>{
     working=applyChanges(working,r.changes??[],(s,c)=>c.type===ORDINARY_ATHLETICS?applyOrdinaryAthleticsChange(s,c,geometry):applyStrikeChange(s,c,geometry.regeneration,geometry.encounter.id,geometry),seen);
     changes.push(...(r.changes??[]));events.push(...(r.events??[]));trace.push(...(r.trace??[]));
   };
   const delta=(id:string,type:string,data:StateChange['data'])=>append({changes:[{id,type,entityId:saved.actorId,source:invocation.action.definition.source,data}],events:[],trace:[]});
   const map=(n:number)=>{if(n)delta(parent.id+':activity-map:'+saved.activity.revision,'strike.debit',{cost:0,map:n,kind:'ordinary'});};
   // A completed activity reports whether its save rider (if any) triggers;
   // the rider itself is the definition's shared class-DC save and condition leaves.
   const finish=(disrupted:boolean):RegisteredEffectResolution=>{
     if(!disrupted&&saved.id==='double-slice'&&saved.activity.status==='completed'){
       const actor=find(working,saved.actorId);
       const maxDice=Math.max(1,...saved.weapons.map(id=>actor?.weapons.find(w=>w.id===id)?.damageDice??1));
       delta(parent.id+':double-slice-record','strike.double-slice-record',{round:geometry.round,targetId:saved.targetId,bothHit:saved.hits.length===2,maxDamageDice:maxDice});
     }
     return disrupted?{status:'disrupted',changes,events,trace}:
       {status:'continue',changes,events,trace,outcome:saved.activity.status==='completed'?pairedSaveRiderOutcome(saved.id,find(working,saved.actorId),find(working,saved.targetId),!!saved.stunningBlows,saved.damagedStrikes??0):'no-rider'};
   };
   const settleChild=(r:StrikeWindowResult,childId:string):EventResolution|undefined=>{
     append(r);
     if(deliveredActivity(saved.id))for(const c of r.changes??[])if(c.type==='strike.check'&&c.entityId===saved.actorId&&typeof c.data.targetId==='string'&&typeof c.data.degree==='string')saved.spellChecks={...saved.spellChecks,[c.data.targetId]:c.data.degree};
     if(series?.followup==='disarm'&&(r.changes??[]).some(c=>c.type==='strike.check'&&c.entityId===saved.actorId&&c.data.targetId===saved.targetId&&c.data.hit===true))saved.seriesHitSteps=[...new Set([...(saved.seriesHitSteps??[]),saved.activity.index])];
     if((sharedAttack(saved.id)||series?.sharedShot)&&saved.activity.index===0){const attack=(r.events??[]).filter(e=>e.type==='check.after'&&e.data.kind==='attack'&&e.instance?.id===childId).at(-1);if(attack)saved.sharedNatural=Number(attack.data.natural);}
     if(dealtDamageTo(r.events??[],childId,saved.targetId))saved.damagedStrikes=(saved.damagedStrikes??0)+1;
     if(saved.id==='pike-and-strike'||saved.id==='rebounding-toss'&&saved.activity.index===0){
       const check=r.changes?.find(c=>c.type==='strike.check'&&c.entityId===saved.actorId&&c.data.targetId===saved.targetId&&c.data.weaponId===saved.weapons[0]);
       if(check)saved.pikeHit=check.data.hit===true;
     }
     if(r.status==='pending'){
       saved.child={id:childId,continuation:r.continuation};
       return {...r,changes,events,trace,continuation:json(saved)};
     }
     if(r.collected)saved.hits.push({...r.collected,strikeId:childId});
     const done=finishActivityStep(saved.activity,saved.activity.revision,childId,r.status==='disrupted'?'disrupted':'completed',saved.id==='expanded-spellstrike'?2:(series?.mapCount==='one'||saved.id==='quick-reversal')&&saved.activity.index>0?0:1,r.status==='disrupted');
     saved.activity=done.activity;delete saved.child;map(done.applyMapAdvance);
     if(saved.id==='pike-and-strike'&&saved.weapons.length===1&&saved.pikeHit&&r.status!=='disrupted'){
       const actor=find(working,saved.actorId),target=find(working,saved.targetId);
       const dest=actor&&target?bosunPikeShift(actor,target,working,geometry.encounter,geometry.tileMap):undefined;
       if(dest&&target)append({changes:[{id:parent.id+':pike-shift',type:FORCED_STEP_EFFECT,entityId:target.id,source:invocation.action.definition.source,data:{...dest,originX:target.x,originY:target.y,originZ:target.zFt,actorId:saved.actorId}}]});
     }
   };
   const settleOath=()=>{
     if(saved.id!=='overwhelming-combination'||saved.activity.status!=='completed')return;
     const plan=tricksterbanePlan(working,saved.actorId,saved.targetId,saved.weapons);
     if(!plan)return;
     const natural=checkedDie(dieRollerFromRandom(random),20),outcome=tricksterbaneOutcome(plan,natural);
     delta(parent.id+':tricksterbane',TRICKSTERBANE_COUNTERACT,{targetId:saved.targetId,weaponIds:saved.weapons,natural});
     events.push({id:parent.id+':tricksterbane:check',type:'check.after',transactionId:parent.rootId,actorId:saved.actorId,actionId:parent.actionId,targetIds:[saved.targetId],instance:parent,data:{kind:'counteract',sourceId:'feats:VT94b8incDrn91ga',weaponId:plan.weaponId,modifier:plan.modifier,sourceRank:plan.rank,...outcome}});
   };
   /** Panache ends with the finisher; a foe it dropped may give it back. */
   const settleFinisher=()=>{
     if(saved.id!=='impaling-finisher')return;
     append({changes:[finisherSpentChange(parent.id+':finisher-spent',saved.actorId,IMPALING_FINISHER)]});
     const dropped=saved.targetIds!.map(id=>find(working,id)).find((t,i)=>t&&t.currentHp<=0&&(saved.targetHp?.[i]??0)>0);
     const aftermath=dropped&&planFinisherAftermath(parent.id+':finisher-aftermath',IMPALING_FINISHER,{...dropped,currentHp:1},dropped,find(working,saved.actorId),geometry.turnOwnerId);
     if(aftermath)append({changes:[aftermath]});
   };
   function settleDeliveredHits():RegisteredEffectResolution{
     while((saved.deliveryDamageIndex??0)<saved.hits.length){
       const hit=saved.hits[saved.deliveryDamageIndex??0],child:ActionInstance={id:hit.strikeId!,rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:saved.actorId,mode:'subordinate'};
       const result=windows.combinedDamage(working,invocation.action,child,hit,random);
       append(result);
       if(result.status==='pending'){saved.combined=result.continuation;return {...result,changes,events,trace,continuation:json(saved)};}
       saved.deliveryDamageIndex=(saved.deliveryDamageIndex??0)+1;
     }
     return finish(saved.activity.status==='disrupted');
   }
   const finishCombined=(r:StrikeWindowResult):RegisteredEffectResolution=>{
     append(r);
     if(r.status==='pending'){saved.combined=r.continuation;return {...r,changes,events,trace,continuation:json(saved)};}
     delete saved.combined;
     if(deliveredActivity(saved.id)){saved.deliveryDamageIndex=(saved.deliveryDamageIndex??0)+1;return settleDeliveredHits();}
     if(r.status!=='disrupted')settleOath();
     if(r.status!=='disrupted'&&dealtDamageTo(r.events??[],parent.id,saved.targetId))saved.damagedStrikes=(saved.damagedStrikes??0)+1;
     return finish(r.status==='disrupted'||saved.activity.status==='disrupted');
   };
   // Rebounding Toss: after a hit the player picks the second enemy.
   const reboundDecision=(event:RuleEvent):ActionDecision=>{
     const actor=find(working,saved.actorId),first=find(working,saved.targetIds![0]),weapon=actor?.weapons.find(w=>w.id===saved.weapons[0]);
     const options=actor&&first&&weapon?working.filter(c=>c.side!=='pc'&&!c.defeated&&!c.mergedFamiliar&&c.id!==first.id&&isNear(c,first,10)&&
       !strikePilotIssues(working,actor.id,c.id,weapon.id,geometry,'subordinate',0,false,STRIKE,true).length).map(c=>({key:c.id,label:'Rebound to '+c.name,value:c.id,targetId:c.id})):[];
     return {event,actorId:saved.actorId,purpose:'choice:rebound-target',options};
   };
   const rebounding=!!response&&saved.reboundOffer!==undefined;
   if(rebounding){
     const chosen=resolveActionDecision(reboundDecision(saved.reboundEvent!),saved.reboundOffer!,response!) as string;
     saved.targetIds=[saved.targetIds![0],chosen];saved.weapons=[saved.weapons[0],saved.weapons[0]];
     delete saved.reboundOffer;delete saved.reboundEvent;
   }else if(response&&saved.combined!==undefined){
     if(saved.child||saved.activity.status==='running'||!saved.hits.length)throw Error('Invalid combined damage continuation');
     return finishCombined(windows.resume(working,invocation.action,saved.combined,response,random));
   }
   if(rebounding){/* continue with the chosen rebound Strike */}
   else if(response){
     if(!saved.child||!saved.activity.active)throw Error('Missing active child');
     const r=windows.resume(shotReadState(working,saved.activity.index),invocation.action,saved.child.continuation,response,random);
     const pending=settleChild(r,saved.child.id);
     if(pending)return pending;
   }else{
     const actor=find(working,saved.actorId)!;
     if(series?.oncePerTurn)append({changes:[{id:parent.id+':turn-source-use',type:'strike.turn-source-use',entityId:saved.actorId,source:{id:series.sourceId,kind:'creature',name:series.name},data:{}}]});
     if(series?.sharedShot&&!saved.sharedDamageRolls)saved.sharedDamageRolls=[random.next(),random.next()];
     // One damage roll for both foes: enough dice for the weapon, its runes and Precise Strike.
     if(saved.id==='impaling-finisher')saved.sharedDamageRolls=Array.from({length:40},()=>random.next());
     if(deliveredActivity(saved.id)){
       const mode=saved.id==='spell-swipe'?'swipe':'expanded';
       const cast=deliveredCast(actor,{actorId:actor.id,optionKey:saved.optionKey!,rank:saved.rank!},mode);
       if(!cast)throw Error('Spellstrike cast unavailable');
       saved.cast={spell:cast.spell,casterIndex:cast.casterIndex,castKind:cast.castKind};
       const disruption=rollSpellDisruption(actor,cast.spell,dieRollerFromRandom(random));
       delta(parent.id+':spell-debit',DELIVERY_DEBIT,{optionKey:saved.optionKey!,rank:saved.rank!,mode});
       if(!disruption.success)return {status:'disrupted',changes,events,trace};
     }
     if(saved.id==='spinning-staff'){
       const cast=spinningStaffCast(actor,{actorId:actor.id,optionKey:saved.optionKey!,rank:saved.rank!});
       if(!cast)throw Error('Spinning Staff cast unavailable');
       const disruption=rollSpellDisruption(actor,cast.spell,dieRollerFromRandom(random));
       delta(parent.id+':focus',SPINNING_STAFF_DEBIT,{optionKey:saved.optionKey!,rank:saved.rank!,disrupted:!disruption.success});
       if(!disruption.success)return {status:'disrupted',changes,events,trace};
     }
     if(saved.upheaval){
       const cast=innerUpheavalCast(actor,{actorId:actor.id,optionKey:saved.upheaval.optionKey,rank:saved.upheaval.rank});
       if(!cast)throw Error('Inner Upheaval cast unavailable');
       const disruption=rollSpellDisruption(actor,cast.spell,dieRollerFromRandom(random));
       append({changes:[{id:parent.id+':focus',type:INNER_UPHEAVAL_DEBIT,entityId:saved.actorId,source:innerUpheavalSource,data:{optionKey:saved.upheaval.optionKey,rank:saved.upheaval.rank}}]});
       if(!disruption.success)return {status:'disrupted',changes,events,trace};
     }
     const recharge=planPairedRecharge(actor,parent.actionId,{encounterId:geometry.encounter.id,round:geometry.round},random);
     if(recharge)delta(parent.id+':recharge',PAIRED_RECHARGE,recharge);
     if(pairedActivityFlourish(saved.id))delta(parent.id+':flourish','strike.flourish',{});
     if(saved.stumblingFeint){const prelude=settleMonkPrelude(working,parent,saved.targetId,'feint',random);append(prelude);saved.feintOffGuard=prelude.offGuard;}
   }
   while(saved.activity.status==='running'){
     const index=saved.activity.index,actor=find(working,saved.actorId),target=find(working,saved.id==='spinning-staff'||saved.id==='rebounding-toss'||twoTargetActivity(saved.id)?saved.targetIds![index]:saved.id==='recharging-flurry'?saved.targetIds![index]??saved.targetId:series?stepTargets![index]:saved.targetId);
     if(series?.followup==='disarm'&&index===saved.weapons.length){
       const started=startActivityStep(saved.activity,saved.activity.revision);saved.activity=started.activity;
       const definition=ordinaryAthleticsDefinitions.find(d=>d.id==='basic:disarm')!;
       const child=activityChildInvocation(parent,started.child.instanceId,definition,{});
       const invocation={...child,action:{...child.action,context:{...child.action.context,targetIds:[saved.targetId]}}};
       const handler=createOrdinaryAthleticsHandler(geometry);
       const legal=saved.seriesHitSteps?.length===saved.weapons.length&&!(handler.validate?.(working,invocation)??[]).length;
       if(legal)append(handler.begin(working,invocation,random));
       // The ordinary Athletics change owns the subordinate check's MAP;
       // settle the deferred Strike count only after that optional check.
       const done=finishActivityStep(saved.activity,saved.activity.revision,started.child.instanceId,legal?'completed':'skipped',0);
       saved.activity=done.activity;map(done.applyMapAdvance);break;
     }
     if(saved.id==='rebounding-toss'&&index===1&&saved.pikeHit&&saved.targetIds!.length===1){
       const event:RuleEvent={id:parent.id+':rebound-target',type:'check.after',transactionId:parent.rootId,actorId:saved.actorId,actionId:parent.actionId,targetIds:[saved.targetIds![0]],instance:parent,data:{window:'rebound-target'}};
       const decision=reboundDecision(event);
       if(decision.options.length){
         const offer=openActionDecision(decision);
         saved.reboundOffer=offer.continuation;saved.reboundEvent=event;
         return {...offer,changes,events:[...events,event],trace,continuation:json(saved)};
       }
     }
     if((saved.id==='pike-and-strike'||saved.id==='rebounding-toss')&&index===1&&(!saved.pikeHit||saved.id==='rebounding-toss'&&saved.targetIds!.length<2)){
       const skipped=startActivityStep(saved.activity,saved.activity.revision);saved.activity=skipped.activity;
       const done=finishActivityStep(saved.activity,saved.activity.revision,skipped.child.instanceId,'skipped',0);
       saved.activity=done.activity;map(done.applyMapAdvance);break;
     }
     const weapon=actor?.weapons.find(w=>w.id===saved.weapons[index]);
     if(!actor||!target||!weapon||strikePilotIssues(shotReadState(working,index),actor.id,target.id,weapon.id,geometry,'subordinate',0,false,STRIKE,true).length){
       const interrupted=interruptActivity(saved.activity,saved.activity.revision);
       saved.activity=interrupted.activity;map(interrupted.applyMapAdvance);break;
     }
     const started=startActivityStep(saved.activity,saved.activity.revision);saved.activity=started.activity;
     const child:ActionInstance={id:started.child.instanceId,rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:actor.id,mode:'subordinate'};
     const r=windows.begin(shotReadState(working,index),invocation.action,{instance:child,targetId:target.id,weaponId:weapon.id,activity:{
       combination:saved.id==='overwhelming-combination',magicalStrike:deliveredActivity(saved.id),
       map:saved.activity.plan.mapTiming==='deferred'?saved.initialMap:actor.attacksThisTurn,deferMap:true,penalty:series?.penalty??(saved.id==='double-shot'?-2:saved.id==='triple-shot'?-4:saved.id==='double-slice'&&index===1?scopedModifierValue(actor,'double-slice-second',weapon):freshTargetBonus(actor,saved.id,index,target.id)),collectDamage:!!(deliveredActivity(saved.id)&&saved.cast?.spell.saveType)||!series&&!separateDamage(saved.id),...(saved.id==='spell-swipe'&&weapon.traits.some(t=>t.toLowerCase()==='sweep')?{attackModifiers:[{source:'Sweep',type:'circumstance' as const,value:1}]}:{}),...(saved.id==='spell-swipe'&&saved.cast?.spell.isSpellAttack&&saved.spellTarget===target.id?{damageContributions:{extraSpellDamage:deliveredAttackDamage(saved.cast.spell,actor,target)}}:{}),combinedDamageWindow:!deliveredActivity(saved.id)&&saved.id!=='spinning-staff'&&saved.id!=='rebounding-toss'&&!twoTargetActivity(saved.id),...((sharedAttack(saved.id)||series?.sharedShot)&&index===1&&saved.sharedNatural!==undefined?{presetNatural:saved.sharedNatural}:{}),...(saved.id==='impaling-finisher'?{sharedDamageRolls:saved.sharedDamageRolls,damageContributions:{bonusPrecisionDice:finisherPrecisionDice(actor)}}:{}),...(series?.sharedShot?{sharedDamageRolls:saved.sharedDamageRolls,ignoreLesserCoverActorId:saved.targetIds![1-index]}:{}),offGuard:saved.id==='twin-feint'&&index===1||saved.stumblingFeint===true&&saved.feintOffGuard===true,...(saved.upheaval?innerUpheavalContributions(saved.upheaval):{})}},random);
     const pending=settleChild(r,child.id);
     if(pending)return pending;
   }
   if(saved.hits.length&&!deliveredActivity(saved.id)){
     const first=saved.hits[0];
     const plan:PendingStrikeDamage={...first,...(saved.hits.length>1?{eachHit:saved.hits.map(hitRiders),affliction:saved.hits.find(h=>h.affliction)?.affliction}:{}),damageSource:saved.hits.length===1?first.damageSource:undefined,nonlethal:saved.hits.every(h=>h.nonlethal===true),packets:combineStrikePackets(saved.hits.map(h=>h.packets),saved.id==='double-slice'||saved.id==='paired-shots'),persistent:saved.hits.flatMap(h=>h.persistent),critical:saved.hits.some(h=>h.critical),criticalAttack:saved.hits.every(h=>h.critical)};
     const target=find(working,saved.targetId);
     // Plan the single damage-triggered reaction from the final combined
     // packets, including bludgeoning contributed only by the second Strike.
     plan.boneArmor=target&&plan.packets.some(p=>p.type==='bludgeoning'&&p.amount>0)?planBoneArmor(target,working,geometry.tileMap):undefined;
     const amount=plan.packets.reduce((n,p)=>n+p.amount,0);
     events.push({id:parent.id+':activity-damage:before',type:'damage.before',transactionId:parent.rootId,actorId:saved.actorId,actionId:parent.actionId,targetIds:[saved.targetId],instance:parent,data:{amount,packets:json(plan.packets),hits:saved.hits.length}});
     return finishCombined(windows.combinedDamage(working,invocation.action,parent,plan,random));
   }
   if(deliveredActivity(saved.id)&&saved.cast?.spell.saveType&&!saved.deliverySaveSettled&&saved.activity.status==='completed'){
     const actor=find(working,saved.actorId)!,spell=saved.cast.spell,checks=saved.spellChecks??{};
     const hit=(id:string)=>checks[id]==='success'||checks[id]==='criticalSuccess';
     const notCriticalFailure=(id:string)=>checks[id]!==undefined&&checks[id]!=='criticalFailure';
     const eligible=saved.id==='expanded-spellstrike'?notCriticalFailure(saved.targetId):saved.placement||spellAreaShape(spell)||spell.targetType==='multiEnemy'?saved.targetIds!.some(hit):!!saved.spellTarget&&notCriticalFailure(saved.spellTarget);
     if(eligible){
       const area=saved.placement?deliveredAreaTargets(working,actor,spell,saved.placement,geometry):undefined;
       const ids=saved.placement?area?.targets.map(t=>t.id)??[]:spellAreaShape(spell)||spell.targetType==='multiEnemy'?saved.targetIds!.filter(hit):[saved.spellTarget!];
       const targets=area??{targets:ids.filter(id=>working.some(t=>t.id===id&&!t.defeated)).map(id=>({id,coverBonus:0}))};
       if(targets.targets.length){
         const issue=deliveredSaveIssue(working,actor,spell,targets.targets.map(t=>t.id),geometry,!!saved.placement);
         if(issue)throw Error(issue);
         const result=planDeliveredSaveEffects(working,actor,saved.cast,{actorId:actor.id,optionKey:saved.optionKey!,rank:saved.rank!},targets,!!saved.placement,parent.id+':delivered',geometry,random,saved.hits.map(h=>h.targetId));
         append({...result,events:result.events.map(e=>({...e,transactionId:parent.rootId,parentEventId:parent.id}))});
         for(const hit of saved.hits){const packets=result.deferredPackets?.[hit.targetId];if(packets?.length){hit.packets=combineStrikePackets([hit.packets,packets]);hit.damageSource={...hit.damageSource,magical:true};}}
       }
     }
   }
   if(deliveredActivity(saved.id)&&saved.cast?.spell.saveType){saved.deliverySaveSettled=true;return settleDeliveredHits();}
   settleOath();
   settleFinisher();
   if(saved.id==='recharging-flurry')delta(parent.id+':recharge-spellstrike','strike.recharge-spellstrike',{});
   return finish(saved.activity.status==='disrupted');
 }
 return {type:'activity.paired-strikes',outcomes:[...PAIRED_RIDER_OUTCOMES],validate,
   possibleOutcomes(state,invocation){
     const s=selections(invocation);
     return pairedSaveRiderPossible(s.id,find(state,s.actorId),find(state,s.targetId),!!s.stunningBlows)?[...PAIRED_RIDER_OUTCOMES]:['no-rider'];
   },
   begin(state,invocation,random){
     const s=selections(invocation),parent=invocation.action.context.instance!;
     // Parent has paid. No second validation of the ordinary resource cost.
     if(validate(state,invocation).length)throw Error('Paired activity no longer legal');
     const plan=s.id==='expanded-spellstrike'?{id:s.id,mapTiming:'deferred' as const,steps:[{actionId:STRIKE}]}:s.id==='inner-upheaval'?{id:s.id,mapTiming:'sequential' as const,steps:[{actionId:STRIKE}]}:s.id==='spinning-staff'?{id:s.id,mapTiming:'sequential' as const,steps:s.weapons.map(()=>({actionId:STRIKE}))}:s.id==='rebounding-toss'?{id:s.id,mapTiming:'deferred' as const,steps:[{actionId:STRIKE},{actionId:STRIKE,optional:true}]}:twoTargetActivity(s.id)?{id:s.id,mapTiming:'deferred' as const,steps:s.weapons.map(()=>({actionId:STRIKE}))}:isSeries(s.id)?{id:s.id,mapTiming:bindPublishedStrikeSeries(find(state,s.actorId)!,geometry)!.mapTiming,steps:[...s.weapons.map(()=>({actionId:STRIKE})),...(bindPublishedStrikeSeries(find(state,s.actorId)!,geometry)!.followup==='disarm'?[{actionId:'basic:disarm',optional:true}]:[])]}:buildBaselineActivityPlan(s.id,()=>STRIKE,{followup:s.id==='pike-and-strike'&&s.weapons.length===2?'fist':undefined});
     const saved:Saved={kind:'paired-activity-v1',activity:createActivity(plan,parent.id),...s,initialMap:find(state,s.actorId)!.attacksThisTurn,hits:[],...(s.id==='impaling-finisher'?{targetHp:s.targetIds.map(id=>find(state,id)!.currentHp)}:{}),...(regenerationKey?{regenerationKey}:{})};
     return run(state,invocation,saved,random);
   },
   resume(state,invocation,value,decision,random){
     const saved=structuredClone(value) as unknown as Saved;
     if(saved?.kind!=='paired-activity-v1')throw Error('Invalid paired activity continuation');
     return run(state,invocation,saved,random,decision);
   }};
}

import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {refreshScopedEffect} from '../effects/sourceScopedEffects';

export const FLENSING_SLICE='feats:F6VlPyZZpqV6d2CS';
/** Flensing Slice (Dual-Weapon Warrior L8): 1 action after a Double Slice where
 * both attacks hit. Target takes 1d8 persistent bleed per max weapon damage die
 * (max 4d8), becomes Off-Guard, and has physical resistances reduced by 5 until
 * the start of the actor's next turn. */
export function flensingSliceIssue(state:readonly Combatant[],actorId:string,targetId:string,turnOwnerId:string,round:number):string|undefined{
  const actor=find(state,actorId),target=find(state,targetId);
  if(!actor||actor.side!=='pc'||actor.id!==turnOwnerId||actor.masterCombatantId||cannotAct(actor)||hasCondition(actor,'Stunned'))return 'Flensing Slice unavailable';
  if(!ownedArchetypeGrant(actor,'flensingSlice'))return 'Requires acquired Flensing Slice';
  if(!target||target.side!=='enemy'||target.defeated)return 'Requires a living enemy target';
  const last=actor.lastActionStrike;
  if(!last?.doubleSlice||!last.doubleSlice.bothHit||last.doubleSlice.round!==round||last.targetId!==target.id)return 'Last action must be a Double Slice where both attacks hit the target';
  if(!planCombatActionDebit(state,actorId,1,0))return 'Insufficient actions for Flensing Slice';
  return undefined;
}
export function planFlensingSlice(state:readonly Combatant[],actorId:string,targetId:string,turnOwnerId:string,round:number):{ok:false;reason:string}|{ok:true;state:Combatant[];bleedFormula:string;detail:string}{
  const err=flensingSliceIssue(state,actorId,targetId,turnOwnerId,round);
  if(err)return {ok:false,reason:err};
  const actor=find(state,actorId)!,target=find(state,targetId)!;
  const dice=Math.min(4,Math.max(1,actor.lastActionStrike!.doubleSlice!.maxDamageDice));
  const bleedFormula=`${dice}d8`;
  const debit=planCombatActionDebit(state,actorId,1,0)!;
  const paid=applyCombatActionDebit([...state],debit);
  const next=paid.map(c=>c.id!==targetId?c:{
    ...applyCombatConditionGrants(c,[
      {name:'Off-Guard',expiresAt:'start',expiresOnId:actor.id},
      {name:'Persistent Damage',damageFormula:bleedFormula,damageType:'bleed'},
    ]),
    sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:actor.id,targetId:c.id,sourceId:FLENSING_SLICE,option:'flensing-slice'},{kind:'turns',actorId:actor.id,boundary:'start',remaining:1}),
  });
  return {ok:true,state:next,bleedFormula,detail:`Flensing Slice vs ${target.name}: ${bleedFormula} persistent bleed, Off-Guard, and -5 physical resistances until start of next turn.`};
}
