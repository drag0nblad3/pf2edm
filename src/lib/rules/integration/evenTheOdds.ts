import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {cannotAct} from '../combat/conditionState';
import {isFlankedBy} from '../combat/defensiveGeometry';
import {turnStartTriggerOpen,consumeTurnStartTrigger,type TurnStartTriggerProfile} from './turnStartTriggers';

/** Even the Odds (PC2 swashbuckler L4, free, once per 10 minutes). Trigger:
 * your turn begins. Requirements: you are being flanked. You gain panache
 * until the end of your turn. */
export const EVEN_THE_ODDS='feats:5HDBvVbfoaXljbch';
export const EVEN_THE_ODDS_ACTION='feat:even-the-odds';
export const EVEN_THE_ODDS_CHANGE='feat.even-the-odds';
const source={id:EVEN_THE_ODDS,kind:'feat' as const,name:'Even the Odds'};
const owns=(a:Combatant)=>a.side==='pc'&&!a.masterCombatantId&&acquiredClassFeat(a,'swashbuckler','even the odds',4);
const used=(a:Combatant)=>a.encounterSourceUses?.includes(EVEN_THE_ODDS)===true;
export const beingFlanked=(a:Combatant,state:readonly Combatant[])=>state.some(e=>e.side!==a.side&&!e.defeated&&isFlankedBy(a,e,[...state]));
export const EVEN_THE_ODDS_TRIGGER:TurnStartTriggerProfile={sourceId:EVEN_THE_ODDS,actionId:EVEN_THE_ODDS_ACTION,
 eligible:(a,state)=>owns(a)&&!used(a)&&beingFlanked(a,state)};
export const evenTheOddsDefinition:ActionDefinition={id:EVEN_THE_ODDS_ACTION,source,automation:'automated',traits:{action:[{id:'swashbuckler'}]},costs:[],
 target:{kind:'self',min:0,max:0},effects:[{id:EVEN_THE_ODDS_ACTION+':panache',type:EVEN_THE_ODDS_CHANGE,data:{}}]};
export function evenTheOddsRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:EVEN_THE_ODDS_ACTION,targetIds:[]};}
export function evenTheOddsReady(actor:Combatant|undefined,turnOwnerId?:string):boolean{
 return !!actor&&owns(actor)&&!used(actor)&&!cannotAct(actor)&&turnStartTriggerOpen(actor,EVEN_THE_ODDS,turnOwnerId);
}
export function createEvenTheOddsHandler(turnOwnerId?:string):EffectHandler<Combatant[]>{
 const valid=(state:readonly Combatant[],i:EffectInvocation)=>i.action.definition.id===EVEN_THE_ODDS_ACTION&&i.action.context.instance?.mode==='ordinary'&&evenTheOddsReady(state.find(c=>c.id===i.action.context.actorId),turnOwnerId);
 return {type:EVEN_THE_ODDS_CHANGE,
  validate(state,i){return valid(state,i)?[]:[{code:'even-the-odds-unavailable',ruleId:EVEN_THE_ODDS_ACTION,message:'Even the Odds needs the feat, being flanked as your turn began and an unused use this encounter'}];},
  begin(state,i){
   if(!valid(state,i))throw Error('Even the Odds unavailable');
   return {status:'continue',changes:[{id:i.occurrenceId,type:EVEN_THE_ODDS_CHANGE,entityId:i.action.context.actorId,source,data:{}}],events:[],trace:[]};
  }};
}
export function applyEvenTheOdds(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId);
 if(!a||change.source.id!==EVEN_THE_ODDS||!owns(a)||used(a))throw Error('Invalid Even the Odds');
 // Until the end of your turn: the turn-end tick removes a 0-round grant.
 const permanent=a.conditions.some(k=>k.name==='Panache'&&k.durationRounds===undefined);
 return state.map(c=>c.id!==a.id?c:{...consumeTurnStartTrigger(c,EVEN_THE_ODDS),encounterSourceUses:[...c.encounterSourceUses??[],EVEN_THE_ODDS],
  conditions:permanent?consumeTurnStartTrigger(c,EVEN_THE_ODDS).conditions:[...consumeTurnStartTrigger(c,EVEN_THE_ODDS).conditions.filter(k=>k.name!=='Panache'||k.durationRounds!==undefined&&k.durationRounds>1),
   ...(c.conditions.some(k=>k.name==='Panache'&&(k.durationRounds??0)>1)?[]:[{name:'Panache' as const,durationRounds:1,expiresAt:'end' as const,expiresOnId:c.id}])]});
}
