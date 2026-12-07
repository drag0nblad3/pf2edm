import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom} from '../resolution/checks';
import {cannotAct,hasCondition,checkLineAndCover,getTargetVisibilityState} from '../../combatEngine';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {attackDamageReactionIssue,routeNativePlannedAttack,type PlannedAttackOutcome} from './nativePlannedAttack';
import type {StrikeGeometry} from './atomicStrike';

const actionId=(id:string)=>'custom-feat:'+id;
const owned=(actor:Combatant,id:string):ImportedFeat|undefined=>{
 const matches=actor.feats?.filter(f=>f.id===id)??[];
 return matches.length===1?matches[0]:undefined;
};
const damageTypes=new Set(['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','untyped','vitality','void']);
const complexTraits=new Set(['attack','manipulate','concentrate','move','flourish','finisher','press','incapacitation','stance','summon','overflow','auditory','visual','linguistic','mental','emotion','fear','fortune','misfortune','secret','spell','impulse']);
/** Bounded migration of an explicitly authored no-check damage-only custom
 * profile. This is not a published feat interpretation or a raw damage API:
 * the owned feat supplies all costs and formula data. Missing or complex
 * mechanics stay in the existing compatibility path. */
function profile(feat:ImportedFeat|undefined){
 const cr=feat?.customRule;
 if(!feat||feat.combatActionKey!=='custom_active'||!cr||cr.rollType!=='none'||typeof cr.actions!=='number'||
  ![1,2,3].includes(cr.actions)||!isReviewedAmountFormula(cr.damageFormula)||cr.conditionName||cr.healFormula||cr.skillOrSave||
  feat.frequency||feat.trigger||feat.traits?.some(t=>complexTraits.has(t.toLowerCase())))return;
 const type=cr.damageType??'force';
 if(!damageTypes.has(type))return;
 return {cost:cr.actions,formula:cr.damageFormula,type};
}
function issue(state:readonly Combatant[],r:ActionRequest,featId:string,g:StrikeGeometry){
 const actor=state.find(a=>a.id===r.actorId),target=state.find(a=>a.id===r.targetIds[0]);
 if(r.actionId!==actionId(featId)||r.targetIds.length!==1||!actor||actor.side!=='pc'||actor.id!==g.turnOwnerId||
  actor.masterCombatantId||!target||target.defeated||target.id===actor.id||target.side===actor.side||
  new Set(state.map(a=>a.id)).size!==state.length)return 'Invalid custom feat actor or target';
 const p=profile(owned(actor,featId));
 if(!p)return 'Unbound or unsupported custom damage profile';
 if(cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
  combatActionRestrictions(actor,{id:r.actionId,traits:[]}).length||!planCombatActionDebit(state,actor.id,p.cost,0))return 'Custom feat action unavailable';
 // The authored compatibility profile has no range field: do not invent one.
 // Preserve only the unambiguous visible, unobstructed target subset.
 const visibility=getTargetVisibilityState(actor,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
 if(visibility.state==='hidden'||visibility.flatCheckDC||checkLineAndCover(actor.x,actor.y,target.x,target.y,g.tileMap).blocked)return 'Custom feat targeting not migrated';
 if(attackDamageReactionIssue(state,target,false))return 'Custom feat damage authority not available';
}
function plan(state:readonly Combatant[],r:ActionRequest,featId:string,g:StrikeGeometry,random:RandomSource):PlannedAttackOutcome{
 const reason=issue(state,r,featId,g);if(reason)throw Error(reason);
 const actor=state.find(a=>a.id===r.actorId)!,feat=owned(actor,featId)!,p=profile(feat)!;
 const debit=planCombatActionDebit(state,actor.id,p.cost,0);
 if(!debit)throw Error('Custom feat debit unavailable');
 return {state:applyCombatActionDebit(state,debit),label:feat.name,damage:[{targetId:r.targetIds[0],amount:rollReviewedFormula(p.formula,dieRollerFromRandom(random)),type:p.type,isCrit:false}]};
}
export function routeNativeAuthoredDamageFeat(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,featId:string,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:actionId(featId),choices:{featId}};
 const actor=snapshot.state.find(a=>a.id===actorId),feat=actor&&owned(actor,featId),p=profile(feat);
 const source={id:r.actionId,kind:'feat' as const,name:feat?.name??'Custom damage feat'};
 return routeNativePlannedAttack(snapshot,r,g,{source,cost:p?.cost??1,traits:[],issue:s=>issue(s,r,featId,g),plan:(s,rng)=>plan(s,r,featId,g,rng)},random,decision);
}
