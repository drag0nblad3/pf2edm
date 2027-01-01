import {DAY_SECONDS,recoverDailyPenalty} from './elapsedConditions';
import type {Combatant,ConditionInstance,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {projectEnemyTemplate} from '../../pf2eRules';
import {lookupCreature} from '../../bestiary';
import {templateDC,templateStrike} from '../core/creatureTemplate';
import {publishedManeuverRecords,publishedManeuverWeapon} from './publishedManeuverSources';
import {ownedConstantStrikeEffect} from '../imports/creatureConstants';
import {exactPublishedPlacement,samePublishedRangedWeapon} from './strikeTraitAdmission';
import {publishedStrikeSaveRiderRow,type StrikeSaveRiderRow} from './strikeSaveRiderSources';
import {monsterSaveOwnershipIssue} from '../imports/monsterSaveModifiers';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {grantTemporaryImmunity,temporaryImmunityActivity} from '../effects/temporaryImmunity';
import type {EffectDuration} from '../effects/durations';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyIncapacitation,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {resolveExplicitSaveOutcome} from './spellSaveOutcomes';
import {isLiving} from '../../spellEffects';
import {getConditionValue} from '../combat/conditionState';
import {movementSaveContext} from './deadweightMutagenRules';
import {settleSaveOutcome} from './saveOutcomeSettlement';

/** A hit with a weapon that lists the rider makes the target attempt the
 * printed save; the outcome table applies through the shared save settlement.
 * Settled inside the Strike's damage completion, after defense windows. */
export const STRIKE_SAVE_RIDER='strike.save-rider';
const prefix='Published rule (manual unless separately automated): ';
export interface StrikeSaveRiderPlan {sourceItemId:string;weaponId:string;dc:number;mode?:number;nowSeconds?:number;critical?:boolean}

export function ownedStrikeSaveRider(a:Combatant,w:WeaponAttack):StrikeSaveRiderRow|undefined{
 const root=a.monsterSaveRoot,row=root&&publishedStrikeSaveRiderRow(root.parentId);
 if(!row||a.side!=='enemy'||root.actorId!==a.id||!root.placementId||root.placementId!==a.sourceEnemyId||monsterSaveOwnershipIssue(a))return;
 if(!row.weaponIds.includes(w.id)||a.weapons.filter(v=>v.id===w.id).length!==1||!w.attackEffects?.includes(row.slug))return;
 const pinned=lookupCreature(row.root)?.strikes.find(s=>s.id===w.id);
 if(!pinned||JSON.stringify(pinned.attackEffects)!==JSON.stringify(w.attackEffects))return;
 if(w.attackEffects.length!==1||w.isRanged&&!row.growth){
  if(!samePublishedRangedWeapon(templateStrike(pinned,a.effectiveCreatureTemplate??'none'),w)||
    !w.attackEffects.every(x=>x===row.slug||ownedConstantStrikeEffect(a,w,x)||publishedManeuverRecords(row.root).some(r=>r.weaponId===w.id&&r.effect===x&&publishedManeuverWeapon(a,w,r.effect))))return;
 }
 const owned=a.abilities?.filter(v=>v.name===row.name)??[];
 if(owned.length!==1||owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].ruleSlug!==row.slug||owned[0].description!==prefix+row.text||JSON.stringify(owned[0].traits??[])!==JSON.stringify(row.traits))return;
 return row;
}
/** Which of its modes a Strike with a choice uses: the first, unless the target already has what it does, or cannot. */
function chosenMode(row:StrikeSaveRiderRow,t:Combatant):number{
 const wasted=row.modes!.map(m=>(m.grants.failure??[]).every(c=>t.conditions.some(k=>k.name===c.name)||explicitConditionImmunity(t,c)));
 return Math.max(0,wasted.indexOf(false));
}
export const strikeRiderMode=(a:Combatant,w:WeaponAttack,t:Combatant)=>{const row=ownedStrikeSaveRider(a,w);return row?.modes?.[chosenMode(row,t)];};
/** Monster Core weak and elite templates shift every DC by 2. */
export function planStrikeSaveRider(a:Combatant,w:WeaponAttack,g:StrikeGeometry,critical=false,t?:Combatant):StrikeSaveRiderPlan|undefined{
 const row=ownedStrikeSaveRider(a,w);
 if(!row||!Array.isArray(g.encounter.enemies)||requiresElapsedRiderClock(row)&&(!Number.isSafeInteger(g.nowSeconds)||g.nowSeconds!<0)||w.isRanged&&!row.growth&&!exactPublishedPlacement(a,w,g.encounter))return;
 const root=lookupCreature(row.root),projection=root&&projectEnemyTemplate(a,g.encounter,root.level);
 if(!projection||projection.placed.compendiumId!==row.root)return;
 const mode=row.modes&&t?chosenMode(row,t):undefined;
 return {sourceItemId:row.item,weaponId:w.id,dc:templateDC(projection.template,mode===undefined?row.dc:row.modes![mode].dc),...(mode===undefined?{}:{mode}),...(critical?{critical}:{}),...(Number.isSafeInteger(g.nowSeconds)&&g.nowSeconds!>=0?{nowSeconds:g.nowSeconds}:{})};
}
// Match the source trait convention used by published native save abilities.
const requiresElapsedRiderClock=(row:StrikeSaveRiderRow)=>Object.values(row.outcomes??{}).some(outcome=>outcome.conditions.some(c=>(c.durationRounds??0)>=600));
const magicalRider=(row:StrikeSaveRiderRow)=>row.traits.some(t=>['magical','arcane','divine','occult','primal'].includes(t));
function saveFor(t:Combatant,a:Combatant,row:StrikeSaveRiderRow,dc:number,natural:number,nowSeconds?:number){
 // The complete reviewed branches describe the possible conditions before
 // the roll, so condition-scoped native defenses apply to this rider too.
 const result=resolveRolledEffectSave(t,row.save,natural,dc,row.traits,ancestryRecallSaveModifiers(t,a),a.traits,{magical:magicalRider(row),movement:row.outcomes?movementSaveContext(row.outcomes):{inflictedConditions:[...new Set([row.grants,...(row.modes??[]).map(m=>m.grants)].flatMap(g=>(g?.failure??[]).map(c=>c.name)))].sort()},effectClock:{nowSeconds}});
 const degree=row.traits.includes('incapacitation')?applyIncapacitation({source:{kind:'non-spell',generatingLevel:a.level},targetLevel:t.level,checkRole:'target-resisting',traits:row.traits},result.degree).degree:result.degree;
 return {total:result.rollTotal,degree};
}
/** The value this attacker's rider already holds on the target. */
const heldGrowth=(a:Combatant,t:Combatant,row:StrikeSaveRiderRow)=>row.growth&&t.conditions.find(c=>c.name===row.growth!.condition&&c.sourceId===a.id&&c.applicationId?.includes(':save-rider:'));
const riderImmunity=(row:StrikeSaveRiderRow)=>({sourceId:row.item,scope:'same-caster' as const});
/** The proteans' table: a d8 for the effect, a d4 for its rounds, and 4d6 temporary Hit Points for whoever is confused. A new one ends the last. */
const WARPS:readonly ((worse:boolean)=>ConditionInstance)[]=[
 worse=>({name:'Clumsy',value:worse?3:2}),()=>({name:'Confused'}),()=>({name:'Dazzled'}),worse=>({name:'Enfeebled',value:worse?3:2}),
 ()=>({name:'Immobilized'}),()=>({name:'Quickened',extraActions:['stride','strike','step']}),()=>({name:'Slowed',value:1}),worse=>({name:'Stupefied',value:worse?3:2}),
];
const warpDice=(roll:DieRoller)=>{const effect=roll(8),rounds=roll(4);return [effect,rounds,...(effect===2?[roll(6),roll(6),roll(6),roll(6)]:[])];};
const WARPWAVE=':warpwave';
function warp(state:readonly Combatant[],a:Combatant,t:Combatant,worse:boolean,applicationId:string,dice:readonly number[],nowSeconds?:number){
 const [effect,rounds,...vigor]=dice,condition=WARPS[effect-1](worse),forGood=condition.name==='Dazzled'&&worse;
 const cleared=state.map(c=>c.id===t.id?{...c,conditions:c.conditions.filter(k=>!k.applicationId?.endsWith(WARPWAVE)),tempHp:Math.max(c.tempHp,vigor.reduce((n,x)=>n+x,0))}:c);
 return explicitConditionImmunity(t,condition)?cleared:settleCombatConditionGrants(cleared,t.id,[{...condition,sourceId:a.id,applicationId:applicationId+WARPWAVE,...(forGood?{}:{durationRounds:rounds,expiresOnId:a.id,expiresAt:'start' as const})}],undefined,false,nowSeconds);
}
function outcomeState(state:readonly Combatant[],a:Combatant,t:Combatant,row:StrikeSaveRiderRow,degree:DegreeOfSuccess,applicationId:string,turnOwnerId:string|undefined,now:unknown,special:{dc:number;criticalHit?:boolean;mode?:number;dice:readonly number[];encounterId?:string}){
 const nowSeconds=typeof now==='number'?now:undefined;
 if(row.immunitySeconds&&(degree==='criticalSuccess'||row.immunityOn==='any'||row.immunityOn==='success'&&degree==='success')){
  const clock={encounterId:special.encounterId,nowSeconds},duration:EffectDuration=nowSeconds===undefined?{kind:'encounter',encounterId:special.encounterId??''}:{kind:'elapsed',expiresAtSeconds:nowSeconds+row.immunitySeconds};
  state=state.map(c=>c.id===t.id?{...c,sourceScopedEffects:grantTemporaryImmunity(c.sourceScopedEffects??[],riderImmunity(row),t.id,a.id,duration,clock)}:c);
 }
 if(row.warpwave)return degree==='failure'||degree==='criticalFailure'?warp(state,a,t,degree==='criticalFailure',applicationId,special.dice,nowSeconds):[...state];
 const grants=row.modes?row.modes[special.mode??0].grants:row.grants;
 if(grants){
  const given=(grants[degree]??[]).map(({holds,...c}):ConditionInstance=>({...c,sourceId:a.id,applicationId,...(holds?{spellDC:special.dc,holdingReachFt:15,durationRounds:2,expiresOnId:a.id,expiresAt:'end' as const}:c.durationRounds?{expiresOnId:a.id,expiresAt:'start' as const}:{})})).filter(c=>!explicitConditionImmunity(t,c));
  // What lasts as long as another condition needs it to be there.
  const open=given.filter(c=>!c.expiresWhileCondition||given.some(k=>k.name===c.expiresWhileCondition));
  return open.length?settleCombatConditionGrants(state,t.id,open,undefined,false,nowSeconds):[...state];
 }
 const penalty=row.failurePenalty;
 if(penalty){
  if(degree!=='failure'&&degree!=='criticalFailure')return [...state];
  if(typeof now!=='number'||!Number.isSafeInteger(now)||now<0)throw Error('Missing daily penalty clock');
  const prior=t.conditions.find(c=>c.name===penalty.condition&&c.sourceId===row.item);
  const live=prior&&recoverDailyPenalty(prior,now);
  if(live?.value===penalty.maximum)return [...state];
  const curse={name:penalty.condition,sourceId:row.item,applicationId,persistsAcrossEncounters:true as const,
   value:(live?.value??0)+1,expiresAtSeconds:(live?.expiresAtSeconds??now)+DAY_SECONDS};
  return state.map(c=>c.id===t.id?{...c,conditions:[...c.conditions.filter(v=>v!==prior),curse]}:c);
 }
 const held=heldGrowth(a,t,row),outcome=resolveExplicitSaveOutcome(row.outcomes,degree,[],{originId:a.id,targetId:t.id});
 // An hour is elapsed campaign time, not 600 initiative ticks. The
 // normal condition clock handles this across encounters and exploration.
 if(requiresElapsedRiderClock(row)){
  if(nowSeconds===undefined)throw Error('Missing elapsed Strike rider clock');
  outcome.conditions=outcome.conditions.map(c=>{
   if((c.durationRounds??0)<600)return c;
   const {durationRounds,expiresOnId,expiresAt,...rest}=c;
   return {...rest,expiresAtSeconds:nowSeconds+durationRounds!*6,persistsAcrossEncounters:true};
  });
 }
 if(row.criticalHitValue&&special.criticalHit)outcome.conditions=outcome.conditions.map(c=>c.name===row.criticalHitValue!.condition?{...c,value:row.criticalHitValue!.value}:c);
 if(row.increaseExisting&&(degree==='failure'||degree==='criticalFailure')){
  const {condition,maximum}=row.increaseExisting,prior=getConditionValue(t,condition);
  outcome.conditions=outcome.conditions.flatMap(c=>c.name!==condition?[c]:prior>=maximum?[]:[{...c,value:Math.min(maximum,prior+1)}]);
 }
 if(held)outcome.conditions=outcome.conditions.map(c=>c.name===held.name?{...c,value:Math.min(row.growth!.maximum,(held.value??0)+1)}:c);
 return settleSaveOutcome(state,outcome,{originId:a.id,targetId:t.id,applicationId,turnOwnerId,nowSeconds,fallbackDamageType:'untyped',criticalDamage:false,magical:magicalRider(row)},()=>{throw Error('Unexpected Strike save rider dice');}).state;
}
const rowDC=(row:StrikeSaveRiderRow,mode:unknown)=>typeof mode==='number'?row.modes?.[mode]?.dc??row.dc:row.dc;
export function applyStrikeSaveRiderChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===d.attackerId),t=state.find(c=>c.id===change.entityId),w=a?.weapons.find(v=>v.id===d.weaponId);
 const row=a&&w&&ownedStrikeSaveRider(a,w);
 if(!a||!t||!row||change.type!==STRIKE_SAVE_RIDER||change.source.id!==row.item||change.source.kind!=='creature'||d.reaction!==undefined&&d.reaction!==true||d.reaction!==true&&(a.lastStrikeHit?.targetId!==t.id||a.lastStrikeHit.weaponId!==w!.id)||
    typeof d.dc!=='number'||(a.effectiveCreatureTemplate!==undefined?d.dc!==templateDC(a.effectiveCreatureTemplate,rowDC(row,d.mode)):![0,2].includes(Math.abs(d.dc-rowDC(row,d.mode))))||typeof d.natural!=='number'||!Number.isSafeInteger(d.natural)||d.natural<1||d.natural>20||d.nowSeconds!==undefined&&(typeof d.nowSeconds!=='number'||!Number.isSafeInteger(d.nowSeconds)||d.nowSeconds<0))throw Error('Invalid Strike save rider receipt');
 const mode=typeof d.mode==='number'?d.mode:undefined,dice=Array.isArray(d.dice)?d.dice as number[]:[];
 if(d.criticalHit!==undefined&&(d.criticalHit!==true||!row.criticalHitValue)||(row.modes?mode===undefined||!row.modes[mode]:mode!==undefined)||dice.some((n,i)=>!Number.isSafeInteger(n)||n<1||n>(i===0?8:i===1?4:6)))throw Error('Invalid Strike save rider choice');
 const check=saveFor(t,a,row,d.dc,d.natural,typeof d.nowSeconds==='number'?d.nowSeconds:undefined);
 if(dice.length!==(row.warpwave&&(check.degree==='failure'||check.degree==='criticalFailure')?dice[0]===2?6:2:0))throw Error('Invalid warpwave dice');
 if(check.degree!==d.degree||check.total!==d.total)throw Error('Strike save rider differs from live check');
 // Monster Warden is already spent on the preceding Strike check, not
 // a second time on a subsequent rider save.
 return outcomeState(state,a,t,row,check.degree,change.id,typeof d.turnOwnerId==='string'?d.turnOwnerId:undefined,d.nowSeconds,{dc:d.dc,...(d.criticalHit===true?{criticalHit:true}:{}),...(mode===undefined?{}:{mode}),dice,...(typeof d.encounterId==='string'?{encounterId:d.encounterId}:{})});
}
export function settleStrikeSaveRider(state:readonly Combatant[],instance:ActionInstance,targetId:string,plan:StrikeSaveRiderPlan,random:RandomSource,turnOwnerId:string,damageDealt=0,encounterId?:string){
 const a=state.find(c=>c.id===instance.actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(v=>v.id===plan.weaponId),row=a&&w&&ownedStrikeSaveRider(a,w);
 if(!a||!t||!row||row.item!==plan.sourceItemId)throw Error('Unbound Strike save rider plan');
 const met=(row.on!=='critical'||plan.critical===true)&&(row.on!=='damage'||damageDealt>0)&&(!row.living||isLiving(t))&&(!row.growth||(row.growth.strike==='melee'&&!w!.isRanged)||w!.name.toLowerCase()===row.growth.strike||!!heldGrowth(a,t,row));
 // A reaction hit leaves no lastStrikeHit, because it is not the attacker's action.
 const reaction=instance.mode==='reaction';
 if(!met||t.defeated||!reaction&&a.lastStrikeHit?.targetId!==t.id||explicitEffectTraitImmunities(t,row.traits,'limited').length||
  row.immunitySeconds&&temporaryImmunityActivity(t.sourceScopedEffects??[],riderImmunity(row),t.id,a.id,{encounterId,nowSeconds:plan.nowSeconds})!==false)return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const roll=dieRollerFromRandom(random),natural=roll(20),check=saveFor(t,a,row,plan.dc,natural,plan.nowSeconds),id=instance.id+':save-rider:'+targetId;
 const dice=row.warpwave&&(check.degree==='failure'||check.degree==='criticalFailure')?warpDice(roll):undefined;
 const change:StateChange={id,type:STRIKE_SAVE_RIDER,source:{id:row.item,kind:'creature',name:row.name},entityId:t.id,data:{attackerId:a.id,weaponId:plan.weaponId,dc:plan.dc,natural,total:check.total,degree:check.degree,turnOwnerId,...(row.criticalHitValue&&plan.critical?{criticalHit:true}:{}),...(reaction?{reaction:true}:{}),...(plan.mode===undefined?{}:{mode:plan.mode}),...(dice?{dice}:{}),...(row.immunitySeconds&&encounterId?{encounterId}:{}),...(plan.nowSeconds===undefined?{}:{nowSeconds:plan.nowSeconds})}};
 const event:RuleEvent={id:id+':save',type:'check.degree',transactionId:instance.rootId,actorId:t.id,actionId:row.item,targetIds:[t.id],data:{natural,dc:plan.dc,total:check.total,degree:check.degree,saveType:row.save,label:row.name}};
 return {state:applyStrikeSaveRiderChange(state,change),changes:[change],events:[event]};
}
