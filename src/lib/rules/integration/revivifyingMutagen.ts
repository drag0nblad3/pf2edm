import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {activeReviewedMutagens} from './reviewedMutagenLifecycle';

/** Revivifying Mutagen (Player Core 2 alchemist L2, feats:2rJP5TqvfazNeNmY).
 * Requirements: you are under the effects of a mutagen. You regain 1d6 HP
 * for every 2 levels you have, and the mutagen's duration immediately ends.
 * Healing settles through the shared native healing leaf. */
export const REVIVIFYING_MUTAGEN='feat:revivifying-mutagen';
export const MUTAGEN_END='mutagen.end-duration';
const source={id:REVIVIFYING_MUTAGEN,name:'Revivifying Mutagen',kind:'feat'} as const;
const traits=['alchemist','healing','manipulate'];
export const revivifyingMutagenDefinition:ActionDefinition={
 id:source.id,source,automation:'automated',traits:{action:traits.map(id=>({id}))},
 costs:[{id:source.id+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},
 effects:[
  {id:source.id+':heal',type:'primitive.native-healing',data:{recipient:'origin',formula:'1d6',magical:false}},
  {id:source.id+':end',type:MUTAGEN_END,data:{}},
 ],
};
export const revivifyingMutagenRequest=(id:string,actorId:string):ActionRequest=>({id,actorId,actionId:source.id,targetIds:[]});
export function ownsRevivifyingMutagen(a:Combatant):boolean{
 return a.side==='pc'&&!a.masterCombatantId&&a.level>=2&&!!a.feats?.some(f=>f.level<=a.level&&(f.category==='Class'||f.category==='Archetype')&&f.name.trim().toLowerCase()==='revivifying mutagen');
}
/** Owner, active mutagen and acting turn; the action's own traits still go
 * through ordinary condition restrictions. */
export function revivifyingMutagenAvailable(a:Combatant|undefined,clock?:Pick<StrikeGeometry,'turnOwnerId'>):a is Combatant{
 return !!a&&ownsRevivifyingMutagen(a)&&!a.defeated&&a.currentHp>0&&clock?.turnOwnerId===a.id&&activeReviewedMutagens(a.conditions).length>0&&
  !combatActionRestrictions(a,{id:source.id,traits}).length;
}
export const revivifyingMutagenFormula=(a:Combatant)=>Math.max(1,Math.floor(a.level/2))+'d6';
export function mutagenEndHandler(clock?:Pick<StrikeGeometry,'turnOwnerId'>):EffectHandler<Combatant[]>{
 return {type:MUTAGEN_END,validate(state,i){
   const a=state.find(c=>c.id===i.action.context.actorId);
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
 if(!a||change.source.id!==source.id||change.data.actionId!==source.id||!ownsRevivifyingMutagen(a))throw Error('Invalid Revivifying Mutagen receipt');
 const active=new Set(activeReviewedMutagens(a.conditions));
 if(!active.size)throw Error('No active mutagen to end');
 return state.map(c=>c===a?{...c,conditions:c.conditions.filter(k=>!active.has(k))}:c);
}
