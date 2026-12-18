import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {cannotAct} from '../combat/conditionState';
import {turnStartTriggerOpen,consumeTurnStartTrigger,type TurnStartTriggerProfile} from './turnStartTriggers';

/** Desperate Prayer (PC2 champion L1, free, once per day). Trigger: you begin
 * your turn and have no Focus Points. Gain 1 Focus Point that can be spent
 * only on a devotion spell; it is lost if unspent at the end of this turn. */
export const DESPERATE_PRAYER='feats:WYaKRREZUSH0jel5';
export const DESPERATE_PRAYER_ACTION='feat:desperate-prayer';
export const RESTRICTED_FOCUS_GRANT='resource.restricted-focus-grant';
const source={id:DESPERATE_PRAYER,kind:'feat' as const,name:'Desperate Prayer'};
/** Champion devotion spells carry the champion trait. */
const devotionSpell=(s:SpellEntry)=>s.isFocus===true&&!s.isCantrip&&(s.traits??[]).some(t=>t.toLowerCase()==='champion');
const ownsPrayer=(a:Combatant)=>a.side==='pc'&&!a.masterCombatantId&&acquiredClassFeat(a,'champion','desperate prayer',1);
const usedToday=(a:Combatant)=>a.daily?.classFeatureDailyUses?.includes(DESPERATE_PRAYER)===true;
export const DESPERATE_PRAYER_TRIGGER:TurnStartTriggerProfile={sourceId:DESPERATE_PRAYER,actionId:DESPERATE_PRAYER_ACTION,
 eligible:a=>ownsPrayer(a)&&!usedToday(a)&&(a.focusPointsCurrent??0)===0&&!!a.focusSpells?.some(devotionSpell)};
export const desperatePrayerDefinition:ActionDefinition={
 id:DESPERATE_PRAYER_ACTION,source,automation:'automated',traits:{action:[{id:'champion'}]},costs:[],
 target:{kind:'self',min:0,max:0},effects:[{id:DESPERATE_PRAYER_ACTION+':focus',type:RESTRICTED_FOCUS_GRANT,data:{spellTrait:'champion'}}]
};
export function desperatePrayerRequest(id:string,actorId:string):ActionRequest{
 return {id,actorId,actionId:DESPERATE_PRAYER_ACTION,targetIds:[]};
}
export function desperatePrayerReady(actor:Combatant|undefined,turnOwnerId?:string):boolean{
 return !!actor&&actor.id===turnOwnerId&&ownsPrayer(actor)&&!usedToday(actor)&&!cannotAct(actor)&&(actor.focusPointsCurrent??0)===0&&turnStartTriggerOpen(actor,DESPERATE_PRAYER,turnOwnerId);
}
export function createRestrictedFocusHandler(turnOwnerId?:string):EffectHandler<Combatant[]>{
 const valid=(state:readonly Combatant[],i:EffectInvocation)=>i.action.definition.id===DESPERATE_PRAYER_ACTION&&i.action.context.instance?.mode==='ordinary'&&
  desperatePrayerReady(state.find(c=>c.id===i.action.context.actorId),turnOwnerId);
 return {type:RESTRICTED_FOCUS_GRANT,
  validate(state,i){return valid(state,i)?[]:[{code:'restricted-focus-unavailable',ruleId:DESPERATE_PRAYER_ACTION,message:'Desperate Prayer needs the feat, no Focus Points at the start of your turn and an unused daily use'}];},
  begin(state,i){
   if(!valid(state,i))throw Error('Desperate Prayer unavailable');
   return {status:'continue',changes:[{id:i.occurrenceId,type:RESTRICTED_FOCUS_GRANT,entityId:i.action.context.actorId,source,data:{spellTrait:'champion'}}],events:[],trace:[]};
  }};
}
export function applyRestrictedFocusGrant(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId);
 if(!a||change.source.id!==DESPERATE_PRAYER||change.data.spellTrait!=='champion'||(a.focusPointsCurrent??0)!==0||usedToday(a))throw Error('Invalid restricted Focus Point grant');
 return state.map(c=>c.id!==a.id?c:{...consumeTurnStartTrigger(c,DESPERATE_PRAYER),focusPointsCurrent:1,
  daily:{...c.daily,classFeatureDailyUses:[...c.daily?.classFeatureDailyUses??[],DESPERATE_PRAYER],restrictedFocus:{spellTrait:'champion',sourceId:DESPERATE_PRAYER,expiresAtTurnEnd:true}}});
}
/** A restricted point counts only for spells with its trait. */
export function restrictedFocusExcluded(daily:{restrictedFocus?:{spellTrait:string}}|undefined,spell:Pick<SpellEntry,'traits'>):boolean{
 const r=daily?.restrictedFocus;
 return !!r&&!(spell.traits??[]).some(t=>t.toLowerCase()===r.spellTrait);
}
/** End of the owner's turn: an unspent turn-limited point is lost. */
export function expireRestrictedFocus<T extends Pick<Combatant,'focusPointsCurrent'|'daily'>>(actor:T):T{
 if(!actor.daily?.restrictedFocus?.expiresAtTurnEnd)return actor;
 const daily={...actor.daily};delete daily.restrictedFocus;
 return {...actor,focusPointsCurrent:Math.max(0,(actor.focusPointsCurrent??0)-1),daily};
}
