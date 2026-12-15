import {DAY_SECONDS,recoverDailyPenalty} from './elapsedConditions';
import type {Combatant,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {publishedStrikeSaveRiderRow,type StrikeSaveRiderRow} from './strikeSaveRiderSources';
import {monsterSaveOwnershipIssue} from '../imports/monsterSaveModifiers';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {ancestryRecallSaveModifiers} from './ancestryRecallRewards';
import {monsterHunterCandidates,consumeMonsterHunterReward} from './monsterHunter';
import {resolveRolledEffectSave} from '../combat/statistics';
import {applyIncapacitation,dieRollerFromRandom} from '../resolution/checks';
import {resolveExplicitSaveOutcome} from './spellSaveOutcomes';
import {movementSaveContext} from './deadweightMutagenRules';
import {settleSaveOutcome} from './saveOutcomeSettlement';

/** A hit with a weapon that lists the rider makes the target attempt the
 * printed save; the outcome table applies through the shared save settlement.
 * Settled inside the Strike's damage completion, after defense windows. */
export const STRIKE_SAVE_RIDER='strike.save-rider';
const prefix='Published rule (manual unless separately automated): ';
export interface StrikeSaveRiderPlan {sourceItemId:string;weaponId:string;dc:number;nowSeconds?:number}

export function ownedStrikeSaveRider(a:Combatant,w:WeaponAttack):StrikeSaveRiderRow|undefined{
 const root=a.monsterSaveRoot,row=root&&publishedStrikeSaveRiderRow(root.parentId);
 if(!row||a.side!=='enemy'||root.actorId!==a.id||!root.placementId||root.placementId!==a.sourceEnemyId||monsterSaveOwnershipIssue(a))return;
 if(!row.weaponIds.includes(w.id)||w.isRanged||a.weapons.filter(v=>v.id===w.id).length!==1||JSON.stringify(w.attackEffects??[])!==JSON.stringify([row.slug]))return;
 const owned=a.abilities?.filter(v=>v.name===row.name)??[];
 if(owned.length!==1||owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].ruleSlug!==row.slug||owned[0].description!==prefix+row.text||JSON.stringify(owned[0].traits??[])!==JSON.stringify(row.traits))return;
 return row;
}
/** Monster Core weak and elite templates shift every DC by 2. */
export function planStrikeSaveRider(a:Combatant,w:WeaponAttack,g:StrikeGeometry):StrikeSaveRiderPlan|undefined{
 const row=ownedStrikeSaveRider(a,w);
 if(!row||!Array.isArray(g.encounter.enemies))return;
 const placed=g.encounter.enemies.filter(e=>e.id===a.sourceEnemyId);
 if(placed.length!==1||placed[0].compendiumId!==row.root||a.id!=='comb-en-'+placed[0].id+'-'+g.encounter.enemies.indexOf(placed[0]))return;
 const shift=placed[0].appliedTemplate==='elite'?2:placed[0].appliedTemplate==='weak'?-2:0;
 return {sourceItemId:row.item,weaponId:w.id,dc:row.dc+shift,...(row.failurePenalty?{nowSeconds:g.nowSeconds}:{})};
}
// Match the source trait convention used by published native save abilities.
const magicalRider=(row:StrikeSaveRiderRow)=>row.traits.some(t=>['magical','arcane','divine','occult','primal'].includes(t));
function saveFor(t:Combatant,a:Combatant,row:StrikeSaveRiderRow,dc:number,natural:number){
 // The complete reviewed branches describe the possible conditions before
 // the roll, so condition-scoped native defenses apply to this rider too.
 const result=resolveRolledEffectSave(t,row.save,natural,dc,row.traits,[...ancestryRecallSaveModifiers(t,a),...monsterHunterCandidates(t,'Monster Warden',a.id)],a.traits,{magical:magicalRider(row),movement:movementSaveContext(row.outcomes)});
 const degree=row.traits.includes('incapacitation')?applyIncapacitation({source:{kind:'non-spell',generatingLevel:a.level},targetLevel:t.level,checkRole:'target-resisting',traits:row.traits},result.degree).degree:result.degree;
 return {total:result.rollTotal,degree};
}
function outcomeState(state:readonly Combatant[],a:Combatant,t:Combatant,row:StrikeSaveRiderRow,degree:DegreeOfSuccess,applicationId:string,turnOwnerId:string|undefined,now:unknown){
 const penalty=row.failurePenalty;
 if(penalty){
  if(degree!=='failure'&&degree!=='criticalFailure')return [...state];
  if(typeof now!=='number'||!Number.isSafeInteger(now)||now<0)throw Error('Missing daily penalty clock');
  const prior=t.conditions.find(c=>c.name===penalty.condition);
  const live=prior&&recoverDailyPenalty(prior,now);
  if(live?.value===penalty.maximum)return [...state];
  const curse={name:penalty.condition,sourceId:row.item,applicationId,persistsAcrossEncounters:true as const,
   value:(live?.value??0)+1,expiresAtSeconds:(live?.expiresAtSeconds??now)+DAY_SECONDS};
  return state.map(c=>c.id===t.id?{...c,conditions:[...c.conditions.filter(v=>v!==prior),curse]}:c);
 }
 const outcome=resolveExplicitSaveOutcome(row.outcomes,degree,[],{originId:a.id,targetId:t.id});
 return settleSaveOutcome(state,outcome,{originId:a.id,targetId:t.id,applicationId,turnOwnerId,fallbackDamageType:'untyped',criticalDamage:false,magical:magicalRider(row)},()=>{throw Error('Unexpected Strike save rider dice');}).state;
}
export function applyStrikeSaveRiderChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===d.attackerId),t=state.find(c=>c.id===change.entityId),w=a?.weapons.find(v=>v.id===d.weaponId);
 const row=a&&w&&ownedStrikeSaveRider(a,w);
 if(!a||!t||!row||change.type!==STRIKE_SAVE_RIDER||change.source.id!==row.item||change.source.kind!=='creature'||a.lastStrikeHit?.targetId!==t.id||a.lastStrikeHit.weaponId!==w!.id||
    typeof d.dc!=='number'||Math.abs(d.dc-row.dc)>2||typeof d.natural!=='number'||!Number.isSafeInteger(d.natural)||d.natural<1||d.natural>20)throw Error('Invalid Strike save rider receipt');
 const check=saveFor(t,a,row,d.dc,d.natural);
 if(check.degree!==d.degree||check.total!==d.total)throw Error('Strike save rider differs from live check');
 // Consume the one-save reward even on success, but never on a skipped
 // immune effect. Replay owns the debit, just like ordinary save abilities.
 const recipient={...t,conditions:consumeMonsterHunterReward(t.conditions,'Monster Warden',a.id)};
 const consumed=state.map(c=>c.id===recipient.id?recipient:c);
 return outcomeState(consumed,a,recipient,row,check.degree,change.id,typeof d.turnOwnerId==='string'?d.turnOwnerId:undefined,d.nowSeconds);
}
export function settleStrikeSaveRider(state:readonly Combatant[],instance:ActionInstance,targetId:string,plan:StrikeSaveRiderPlan,random:RandomSource,turnOwnerId:string){
 const a=state.find(c=>c.id===instance.actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(v=>v.id===plan.weaponId),row=a&&w&&ownedStrikeSaveRider(a,w);
 if(!a||!t||!row||row.item!==plan.sourceItemId)throw Error('Unbound Strike save rider plan');
 if(t.defeated||a.lastStrikeHit?.targetId!==t.id||explicitEffectTraitImmunities(t,row.traits).length)return {state:[...state],changes:[] as StateChange[],events:[] as RuleEvent[]};
 const natural=dieRollerFromRandom(random)(20),check=saveFor(t,a,row,plan.dc,natural),id=instance.id+':save-rider:'+targetId;
 const change:StateChange={id,type:STRIKE_SAVE_RIDER,source:{id:row.item,kind:'creature',name:row.name},entityId:t.id,data:{attackerId:a.id,weaponId:plan.weaponId,dc:plan.dc,natural,total:check.total,degree:check.degree,turnOwnerId,...(plan.nowSeconds===undefined?{}:{nowSeconds:plan.nowSeconds})}};
 const event:RuleEvent={id:id+':save',type:'check.degree',transactionId:instance.rootId,actorId:t.id,actionId:row.item,targetIds:[t.id],data:{natural,dc:plan.dc,total:check.total,degree:check.degree,saveType:row.save,label:row.name}};
 return {state:applyStrikeSaveRiderChange(state,change),changes:[change],events:[event]};
}
