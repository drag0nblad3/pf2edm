import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {activeReviewedMutagens} from './reviewedMutagenLifecycle';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {manipulateThreats} from './manipulateReactionDriver';
import {saveResponsePossible} from './nativeSaveResponses';

/** Revivifying Mutagen (Player Core 2 alchemist L2, feats:2rJP5TqvfazNeNmY).
 * Requirements: you are under the effects of a mutagen. You regain 1d6 HP
 * for every 2 levels you have, and the mutagen's duration immediately ends.
 * Healing settles through the shared native healing leaf. */
export const REVIVIFYING_MUTAGEN='feat:revivifying-mutagen';
export const MUTAGEN_END='mutagen.end-duration';
const source={id:REVIVIFYING_MUTAGEN,name:'Revivifying Mutagen',kind:'feat'} as const;
const traits=['alchemist','concentrate'];
export const revivifyingMutagenDefinition:ActionDefinition={
 id:source.id,source,automation:'automated',traits:{action:traits.map(id=>({id}))},
 costs:[{id:source.id+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},
 effects:[
  {id:source.id+':heal',type:'primitive.native-healing',data:{recipient:'origin',formula:'1d6',magical:false}},
  {id:source.id+':end',type:MUTAGEN_END,data:{}},
 ],
};
export const revivifyingMutagenRequest=(id:string,actorId:string):ActionRequest=>({id,actorId,actionId:source.id,targetIds:[]});
/** Preserve exact, legitimately acquired multiclass children. A name-only
 * unrelated class feat never authorizes a mutagen action. */
function ownsConcoctionChild(a:Combatant,id:string,name:string):boolean{
 if(!ownsPublishedFeat(a,id)||!ownsPublishedFeat(a,'feats:CJMkxlxHiHZQYDCz'))return false;
 return !!a.feats?.some(root=>root.category==='Archetype'&&root.extra===name&&
  ['feats:h5ZT9i79BFVJ0VfE','feats:HtH8MONAzx4eYuJY'].some(parent=>root.publishedFeatSourceId===parent&&ownsPublishedFeat(a,parent))&&
  a.feats!.some(f=>f.publishedFeatSourceId===id&&f.id===root.id+':grant:'+id&&f.slot==='Granted by '+root.name));
}
export function ownsRevivifyingMutagen(a:Combatant):boolean{
 return ownsReviewedClassFeat(a,{source:'feats:2rJP5TqvfazNeNmY',name:'Revivifying Mutagen',className:'alchemist',level:2},true)||ownsConcoctionChild(a,'feats:2rJP5TqvfazNeNmY','Revivifying Mutagen');
}
/** Owner, active mutagen and acting turn; the action's own traits still go
 * through ordinary condition restrictions. */
export function revivifyingMutagenAvailable(a:Combatant|undefined,clock?:Pick<StrikeGeometry,'turnOwnerId'>):a is Combatant{
 return !!a&&ownsRevivifyingMutagen(a)&&!a.defeated&&a.currentHp>0&&clock?.turnOwnerId===a.id&&activeReviewedMutagens(a.conditions).length>0&&
  !combatActionRestrictions(a,{id:source.id,traits}).length;
}
export const revivifyingMutagenFormula=(a:Combatant)=>Math.max(1,Math.floor(a.level/2))+'d6';
/** Regurgitate Mutagen (Player Core 2 alchemist L4, feats:0M7kfn0ifdwWioOQ).
 * Requirements: under a mutagen. A creature within 30 feet takes 1d6 acid
 * per 2 levels, basic Reflex save against your class DC; failure Sickened 1,
 * critical failure Sickened 2 (recovery DC = class DC). The mutagen ends.
 * Composed from the shared class save, shared roll, damage and condition leaves. */
export const REGURGITATE_MUTAGEN='feat:regurgitate-mutagen';
const regurgitateSource={id:REGURGITATE_MUTAGEN,name:'Regurgitate Mutagen',kind:'feat'} as const;
const regurgitateTraits=['alchemist','manipulate'];
const sickened=(value:1|2)=>({recipient:'recipient',conditionId:'conditions:fesd1n5eVhpCSS18',name:'Sickened',value,recoveryDC:'class-dc'});
const rollId=REGURGITATE_MUTAGEN+':roll',saveId=REGURGITATE_MUTAGEN+':save';
export const regurgitateMutagenDefinition:ActionDefinition={
 id:REGURGITATE_MUTAGEN,source:regurgitateSource,automation:'automated',traits:{action:regurgitateTraits.map(id=>({id}))},
 costs:[{id:REGURGITATE_MUTAGEN+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1,rangeFeet:30},
 effects:[
  {id:rollId,type:'primitive.shared-amount-roll',data:{formula:'1d6'}},
  {id:saveId,type:'primitive.native-save',scope:'target',data:{statistic:'reflex',dc:'class-dc',traits:regurgitateTraits,damaging:true}},
  ...([['criticalFailure',2],['failure',1],['success',.5]] as const).map(([degree,multiplier])=>({id:REGURGITATE_MUTAGEN+':damage:'+degree,type:'primitive.native-damage',scope:'target' as const,when:{effectId:saveId,outcomes:[degree]},read:{effectId:rollId,output:'rolled-amount'},data:{recipient:'recipient',damageType:'acid',magical:false,multiplier,shared:true}})),
  {id:REGURGITATE_MUTAGEN+':sickened-1',type:'primitive.native-condition',scope:'target',when:{effectId:saveId,outcomes:['failure']},data:sickened(1)},
  {id:REGURGITATE_MUTAGEN+':sickened-2',type:'primitive.native-condition',scope:'target',when:{effectId:saveId,outcomes:['criticalFailure']},data:sickened(2)},
  {id:REGURGITATE_MUTAGEN+':end',type:MUTAGEN_END,data:{}},
 ],
};
export const regurgitateMutagenRequest=(id:string,actorId:string,targetId:string):ActionRequest=>({id,actorId,actionId:REGURGITATE_MUTAGEN,targetIds:[targetId]});
export function ownsRegurgitateMutagen(a:Combatant):boolean{
 return ownsReviewedClassFeat(a,{source:'feats:0M7kfn0ifdwWioOQ',name:'Regurgitate Mutagen',className:'alchemist',level:4},true)||ownsConcoctionChild(a,'feats:0M7kfn0ifdwWioOQ','Regurgitate Mutagen');
}
export const regurgitateMutagenFormula=(a:Combatant)=>Math.max(1,Math.floor(a.level/2))+'d6';
/** Owner, active mutagen, class DC, own turn, a creature within 30 feet with
 * line of effect, and no reaction or save response the action can't offer. */
export function regurgitateMutagenIssue(state:readonly Combatant[],actorId:string,targetIds:readonly string[],g?:StrikeGeometry):string|undefined{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetIds[0]);
 if(!g||!a||!ownsRegurgitateMutagen(a)||a.defeated||a.currentHp<=0||g.turnOwnerId!==a.id||!Number.isSafeInteger(a.classDC)||!activeReviewedMutagens(a.conditions).length)return 'Requires Regurgitate Mutagen, an active mutagen and your class DC on your turn';
 if(combatActionRestrictions(a,{id:REGURGITATE_MUTAGEN,traits:regurgitateTraits}).length)return 'Regurgitate Mutagen is restricted by a condition';
 if(targetIds.length!==1||!t||t.id===a.id||t.defeated||creatureDistanceFt(a,t)>30||checkCreatureLine(a,t,g.tileMap,30).blocked)return 'Choose one creature within 30 feet';
 if(!Number.isSafeInteger(t.saves?.reflex)||saveResponsePossible(t,{save:'reflex',traits:regurgitateTraits,magical:false}))return 'Target save response not migrated';
 if(manipulateThreats(state,a,{encounter:g.encounter,tileMap:g.tileMap,strike:g}).length)return 'Regurgitate Mutagen would provoke a reaction that has no window yet';
}
export function mutagenEndHandler(clock?:StrikeGeometry):EffectHandler<Combatant[]>{
 return {type:MUTAGEN_END,validate(state,i){
   const a=state.find(c=>c.id===i.action.context.actorId);
   if(i.action.definition.id===REGURGITATE_MUTAGEN){
    const issue=regurgitateMutagenIssue(state,i.action.context.actorId,i.action.context.targetIds,clock);
    return issue?[{code:'regurgitate-mutagen-unavailable',message:issue,ruleId:i.effect.id}]:[];
   }
   return i.action.definition.id===source.id&&revivifyingMutagenAvailable(a,clock)?[]:[{code:'revivifying-mutagen-unavailable',message:'Requires Revivifying Mutagen and an active mutagen',ruleId:i.effect.id}];
 },begin(_state,i){
   const ctx=i.action.context;
   return {status:'continue',trace:[],events:[],changes:[{id:i.occurrenceId,type:MUTAGEN_END,entityId:ctx.actorId,source:ctx.source,data:{actionId:ctx.actionId}}]};
 }};
}
/** Ends every active mutagen effect on the owner (the requirement is any
 * mutagen; an overlapping second mutagen already counteracts the first). */
export function applyMutagenEnd(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId);
 const regurgitate=change.source.id===REGURGITATE_MUTAGEN&&change.data.actionId===REGURGITATE_MUTAGEN&&!!a&&ownsRegurgitateMutagen(a);
 if(!a||!regurgitate&&(change.source.id!==source.id||change.data.actionId!==source.id||!ownsRevivifyingMutagen(a)))throw Error('Invalid mutagen ending receipt');
 const active=new Set(activeReviewedMutagens(a.conditions));
 if(!active.size)throw Error('No active mutagen to end');
 return state.map(c=>c===a?{...c,conditions:c.conditions.filter(k=>!active.has(k))}:c);
}
