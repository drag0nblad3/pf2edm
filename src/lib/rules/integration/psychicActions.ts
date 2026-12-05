import type {Combatant,ConditionInstance,GridTile} from '../../../types/pf2e';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {applyCombatHealing} from './combatHealing';

export const PSYCHE_ACTIONS={
 'Calculate Threats':{mind:'Precise Discipline',source:'actions:Fha8jFmfkOPxAsrZ',traits:['mental','psyche','psychic']},
 'Fade Into Daydreams':{mind:'Wandering Reverie',source:'actions:AJeLwbQBt1YH3S6v',traits:['illusion','psyche','psychic']},
 'Recall the Teachings':{mind:'Gathered Lore',source:'actions:kRxWINkrHUPSHHYq',traits:['occult','psyche','psychic']},
 'Restore the Mind':{mind:'Emotional Acceptance',source:'actions:XkrN7gxdRXTYYBkX',traits:['emotion','healing','mental','psyche','psychic']},
} as const;
export type PsycheAction=keyof typeof PSYCHE_ACTIONS;
const norm=(s:string)=>s.trim().toLowerCase();
export function ownedPsycheAction(a:Combatant):PsycheAction|undefined{
 if(a.side!=='pc'||norm(a.className??'')!=='psychic')return;
 const names=new Set([...(a.playerSpecials??[]),...(a.feats??[]).filter(f=>f.category==='Feature').map(f=>f.name)].map(norm));
 const choices=(Object.keys(PSYCHE_ACTIONS) as PsycheAction[]).filter(k=>names.has(norm(PSYCHE_ACTIONS[k].mind)));
 return choices.length===1?choices[0]:undefined;
}
export function canUsePsycheAction(a:Combatant,action:PsycheAction):boolean{
 return ownedPsycheAction(a)===action&&!!a.psychicPsyche?.activeTurns&&!cannotAct(a)&&
 !hasCondition(a,'Confused')&&!hasCondition(a,'Fleeing')&&
 !combatActionRestrictions(a,{id:PSYCHE_ACTIONS[action].source,traits:[...PSYCHE_ACTIONS[action].traits]}).length;
}
const attach=(a:Combatant,condition:ConditionInstance):Combatant=>({...a,conditions:[...a.conditions.filter(c=>!(c.name===condition.name&&c.sourceId===condition.sourceId)),condition]});
const scope=(a:Combatant)=>'psychic:restore:'+a.id;
const ownTurn=(a:Combatant,name:ConditionInstance['name']):ConditionInstance=>({name,sourceId:a.id,durationRounds:1,expiresAt:'start',expiresOnId:a.id});
export function restoreMindEligible(a:Combatant,t:Combatant,tiles:Map<string,GridTile>):boolean{
 return a.id!==t.id&&t.side===a.side&&!t.defeated&&creatureDistanceFt(a,t)<=30&&!checkCreatureLine(a,t,tiles).blocked&&
 !hasCondition(a,'Blinded')&&!hasCondition(t,'Hidden')&&!hasCondition(t,'Undetected')&&
 !t.immunities?.some(i=>['mental','emotion'].includes(norm(i)))&&
 !t.conditions.some(c=>c.name==='Restore the Mind Immunity');
}
export type PsycheActionResult={ok:false;reason:string}|{ok:true;state:Combatant[];detail:string};
/** The same state owns cost and effect. The board must supply its acting owner
 * and current geometry; the selected action is checked against acquired mind. */
export function planPsycheAction(state:Combatant[],actorId:string,turnOwnerId:string,action:PsycheAction,tiles:Map<string,GridTile>,targetId?:string,mode?:'heal'|'mental'):PsycheActionResult{
 const a=state.find(c=>c.id===actorId);
 if(!a||a.id!==turnOwnerId||!canUsePsycheAction(a,action))return {ok:false,reason:'Psyche action unavailable'};
 const t=targetId?state.find(c=>c.id===targetId):undefined;
 if(action==='Restore the Mind'&&(!t||!mode||!restoreMindEligible(a,t,tiles)||mode==='heal'&&(t.voidHealing||t.traits?.includes('undead')||t.traits?.includes('construct'))))return {ok:false,reason:'Choose an eligible visible ally'};
 const debit=planCombatActionDebit(state,a.id,1);
 if(!debit)return {ok:false,reason:'Insufficient actions'};
 let next=applyCombatActionDebit(state,debit);
 if(action==='Restore the Mind'&&t){
  next=next.map(c=>c.id===t.id?attach(c,{name:'Restore the Mind Immunity',sourceId:scope(a),durationRounds:100,expiresAt:'start',expiresOnId:a.id}):c);
  if(mode==='heal'){const healed=applyCombatHealing(next,t.id,2+2*a.level);return {ok:true,state:healed.state,detail:t.name+' regains '+healed.restored+' HP.'};}
  next=next.map(c=>c.id===t.id?attach(c,{name:'Restore the Mind',value:1,sourceId:scope(a),durationRounds:a.psychicPsyche!.activeTurns,expiresOnId:a.id,expiresAt:'start'}):c);
  return {ok:true,state:next,detail:t.name+' gains +1 status to saves against mental effects while your psyche lasts.'};
 }
 const name=action as ConditionInstance['name'];
 next=next.map(c=>c.id===a.id?attach(c,ownTurn(a,name)):c);
 return {ok:true,state:next,detail:action==='Calculate Threats'?'+2 circumstance AC and Reflex until your next turn.':action==='Fade Into Daydreams'?'Concealed until your next turn; this does not enable Hide.':'Prepared to Aid allies within 30 feet with Occultism until your next turn.'};
}
export function expireRestoreMind(state:Combatant[]):Combatant[]{
 const active=new Set(state.filter(a=>a.psychicPsyche?.activeTurns&&!a.defeated&&!hasCondition(a,'Unconscious')).map(scope));
 return state.map(c=>c.conditions.some(k=>k.name==='Restore the Mind'&&!active.has(k.sourceId??''))?{...c,conditions:c.conditions.filter(k=>k.name!=='Restore the Mind'||active.has(k.sourceId??''))}:c);
}
/** Aid remains a reaction, not an automatic bonus on every allied attack. */
export function recallsTeachings(a:Combatant,t:Combatant):boolean{
 return a.id!==t.id&&a.side===t.side&&ownedPsycheAction(a)==='Recall the Teachings'&&!!a.psychicPsyche?.activeTurns&&
 hasCondition(a,'Recall the Teachings')&&creatureDistanceFt(a,t)<=30&&
 !hasCondition(a,'Deafened')&&!hasCondition(t,'Deafened')&&
 !!a.languages?.some(l=>t.languages?.some(other=>norm(other)===norm(l)));
}
