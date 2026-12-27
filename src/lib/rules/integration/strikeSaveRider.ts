import {DAY_SECONDS,recoverDailyPenalty} from './elapsedConditions';
import type {Combatant,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {projectEnemyTemplate} from '../../pf2eRules';
import {lookupCreature} from '../../bestiary';
import {templateDC} from '../core/creatureTemplate';
import {publishedStrikeSaveRiderRow,type StrikeSaveRiderRow} from './strikeSaveRiderSources';
import {monsterSaveOwnershipIssue} from '../imports/monsterSaveModifiers';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyIncapacitation,dieRollerFromRandom} from '../resolution/checks';
import {resolveExplicitSaveOutcome} from './spellSaveOutcomes';
import {isLiving} from '../../spellEffects';
import {movementSaveContext} from './deadweightMutagenRules';
import {settleSaveOutcome} from './saveOutcomeSettlement';

/** A hit with a weapon that lists the rider makes the target attempt the
 * printed save; the outcome table applies through the shared save settlement.
 * Settled inside the Strike's damage completion, after defense windows. */
export const STRIKE_SAVE_RIDER='strike.save-rider';
const prefix='Published rule (manual unless separately automated): ';
export interface StrikeSaveRiderPlan {sourceItemId:string;weaponId:string;dc:number;nowSeconds?:number;critical?:boolean}

export function ownedStrikeSaveRider(a:Combatant,w:WeaponAttack):StrikeSaveRiderRow|undefined{
 const root=a.monsterSaveRoot,row=root&&publishedStrikeSaveRiderRow(root.parentId);
 if(!row||a.side!=='enemy'||root.actorId!==a.id||!root.placementId||root.placementId!==a.sourceEnemyId||monsterSaveOwnershipIssue(a))return;
 if(!row.weaponIds.includes(w.id)||w.isRanged&&!row.growth||a.weapons.filter(v=>v.id===w.id).length!==1||JSON.stringify(w.attackEffects??[])!==JSON.stringify([row.slug]))return;
 const owned=a.abilities?.filter(v=>v.name===row.name)??[];
 if(owned.length!==1||owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].ruleSlug!==row.slug||owned[0].description!==prefix+row.text||JSON.stringify(owned[0].traits??[])!==JSON.stringify(row.traits))return;
 return row;
}
/** Monster Core weak and elite templates shift every DC by 2. */
export function planStrikeSaveRider(a:Combatant,w:WeaponAttack,g:StrikeGeometry,critical=false):StrikeSaveRiderPlan|undefined{
 const row=ownedStrikeSaveRider(a,w);
 if(!row||!Array.isArray(g.encounter.enemies))return;
 const root=lookupCreature(row.root),projection=root&&projectEnemyTemplate(a,g.encounter,root.level);
 if(!projection||projection.placed.compendiumId!==row.root)return;
 return {sourceItemId:row.item,weaponId:w.id,dc:templateDC(projection.template,row.dc),...(critical?{critical}:{}),...(Number.isSafeInteger(g.nowSeconds)&&g.nowSeconds!>=0?{nowSeconds:g.nowSeconds}:{})};
}
// Match the source trait convention used by published native save abilities.
const magicalRider=(row:StrikeSaveRiderRow)=>row.traits.some(t=>['magical','arcane','divine','occult','primal'].includes(t));
function saveFor(t:Combatant,a:Combatant,row:StrikeSaveRiderRow,dc:number,natural:number,nowSeconds?:number){
 // The complete reviewed branches describe the possible conditions before
 // the roll, so condition-scoped native defenses apply to this rider too.
 const result=resolveRolledEffectSave(t,row.save,natural,dc,row.traits,ancestryRecallSaveModifiers(t,a),a.traits,{magical:magicalRider(row),movement:movementSaveContext(row.outcomes),effectClock:{nowSeconds}});
 const degree=row.traits.includes('incapacitation')?applyIncapacitation({source:{kind:'non-spell',generatingLevel:a.level},targetLevel:t.level,checkRole:'target-resisting',traits:row.traits},result.degree).degree:result.degree;
 return {total:result.rollTotal,degree};
}
/** The value this attacker's rider already holds on the target. */
const heldGrowth=(a:Combatant,t:Combatant,row:StrikeSaveRiderRow)=>row.growth&&t.conditions.find(c=>c.name===row.growth!.condition&&c.sourceId===a.id&&c.applicationId?.includes(':save-rider:'));
function outcomeState(state:readonly Combatant[],a:Combatant,t:Combatant,row:StrikeSaveRiderRow,degree:DegreeOfSuccess,applicationId:string,turnOwnerId:string|undefined,now:unknown){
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
 if(held)outcome.conditions=outcome.conditions.map(c=>c.name===held.name?{...c,value:Math.min(row.growth!.maximum,(held.value??0)+1)}:c);
 return settleSaveOutcome(state,outcome,{originId:a.id,targetId:t.id,applicationId,turnOwnerId,fallbackDamageType:'untyped',criticalDamage:false,magical:magicalRider(row)},()=>{throw Error('Unexpected Strike save rider dice');}).state;
}
export function applyStrikeSaveRiderChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===d.attackerId),t=state.find(c=>c.id===change.entityId),w=a?.weapons.find(v=>v.id===d.weaponId);
 const row=a&&w&&ownedStrikeSaveRider(a,w);
 if(!a||!t||!row||change.type!==STRIKE_SAVE_RIDER||change.source.id!==row.item||change.source.kind!=='creature'||d.reaction!==undefined&&d.reaction!==true||d.reaction!==true&&(a.lastStrikeHit?.targetId!==t.id||a.lastStrikeHit.weaponId!==w!.id)||
    typeof d.dc!=='number'||(a.effectiveCreatureTemplate!==undefined?d.dc!==templateDC(a.effectiveCreatureTemplate,row.dc):![0,2].includes(Math.abs(d.dc-row.dc)))||typeof d.natural!=='number'||!Number.isSafeInteger(d.natural)||d.natural<1||d.natural>20||d.nowSeconds!==undefined&&(typeof d.nowSeconds!=='number'||!Number.isSafeInteger(d.nowSeconds)||d.nowSeconds<0))throw Error('Invalid Strike save rider receipt');
 const check=saveFor(t,a,row,d.dc,d.natural,typeof d.nowSeconds==='number'?d.nowSeconds:undefined);
 if(check.degree!==d.degree||check.total!==d.total)throw Error('Strike save rider differs from live check');
 // Monster Warden is already spent on the preceding Strike check, not
 // a second time on a subsequent rider save.
 return outcomeState(state,a,t,row,check.degree,change.id,typeof d.turnOwnerId==='string'?d.turnOwnerId:undefined,d.nowSeconds);
}
export function settleStrikeSaveRider(state:readonly Combatant[],instance:ActionInstance,targetId:string,plan:StrikeSaveRiderPlan,random:RandomSource,turnOwnerId:string,damageDealt=0){
 const a=state.find(c=>c.id===instance.actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(v=>v.id===plan.weaponId),row=a&&w&&ownedStrikeSaveRider(a,w);
 if(!a||!t||!row||row.item!==plan.sourceItemId)throw Error('Unbound Strike save rider plan');
 const met=(row.on!=='critical'||plan.critical===true)&&(row.on!=='damage'||damageDealt>0)&&(!row.living||isLiving(t))&&(!row.growth||w!.name.toLowerCase()===row.growth.strike||!!heldGrowth(a,t,row));
 // A reaction hit leaves no lastStrikeHit, because it is not the attacker's action.
 const reaction=instance.mode==='reaction';
 if(!met||t.defeated||!reaction&&a.lastStrikeHit?.targetId!==t.id||explicitEffectTraitImmunities(t,row.traits,'limited').length)return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const natural=dieRollerFromRandom(random)(20),check=saveFor(t,a,row,plan.dc,natural,plan.nowSeconds),id=instance.id+':save-rider:'+targetId;
 const change:StateChange={id,type:STRIKE_SAVE_RIDER,source:{id:row.item,kind:'creature',name:row.name},entityId:t.id,data:{attackerId:a.id,weaponId:plan.weaponId,dc:plan.dc,natural,total:check.total,degree:check.degree,turnOwnerId,...(reaction?{reaction:true}:{}),...(plan.nowSeconds===undefined?{}:{nowSeconds:plan.nowSeconds})}};
 const event:RuleEvent={id:id+':save',type:'check.degree',transactionId:instance.rootId,actorId:t.id,actionId:row.item,targetIds:[t.id],data:{natural,dc:plan.dc,total:check.total,degree:check.degree,saveType:row.save,label:row.name}};
 return {state:applyStrikeSaveRiderChange(state,change),changes:[change],events:[event]};
}
