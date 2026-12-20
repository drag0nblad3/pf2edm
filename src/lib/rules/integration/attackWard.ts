import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {RuleSource,StateChange} from '../core/contracts';
import type {DegreeOfSuccess} from '../../../types/pf2e';
import {resolveSpellSave} from './spellChecks';
import {isRecord,isNonemptyString} from '../core/predicates';

/** A spell ward on its holder: any creature attempting to attack the holder
 * first attempts a save against the ward's DC (Sanctuary, Player Core).
 * Critical success ends the ward; success lets that creature attack the
 * holder for the rest of the turn; failure wastes the action and bars further
 * attacks this turn; critical failure bars attacks for the whole duration.
 * The ward ends when its holder uses a hostile action. */
export interface AttackWard {
 readonly save:'will';
 readonly dc:number;
 readonly rank:number;
 readonly traits:readonly string[];
 readonly casterId:string;
 readonly casterLevel:number;
 /** Creatures that critically failed: no attacks for the whole duration. */
 readonly barred:readonly string[];
 /** Turn memory, reset whenever a new turn identity is observed. */
 readonly turnId?:string;
 readonly passed?:readonly string[];
 readonly blocked?:readonly string[];
}
export const ATTACK_WARD_SAVE='strike.attack-ward-save';
const wardOf=(c:ConditionInstance)=>c.attackWard&&!!c.applicationId?c.attackWard:undefined;
export function attackWardCondition(target:Pick<Combatant,'conditions'>):ConditionInstance|undefined{
 return target.conditions.find(c=>!!wardOf(c));
}
/** One identity per turn, also for attacks made outside the attacker's turn. */
export const attackWardTurnId=(round:number,turnOwnerId:string|undefined)=>JSON.stringify([round,turnOwnerId??null]);
type WardState={kind:'clear'}|{kind:'refused';reason:string}|{kind:'save';condition:ConditionInstance};
export function attackWardState(target:Pick<Combatant,'id'|'conditions'>,attackerId:string,turnId:string):WardState{
 const condition=attackWardCondition(target),ward=condition?.attackWard;
 if(!condition||!ward||attackerId===target.id)return {kind:'clear'};
 if(ward.barred.includes(attackerId))return {kind:'refused',reason:'Sanctuary: this creature critically failed its save and cannot attack the target'};
 const current=ward.turnId===turnId;
 if(current&&ward.blocked?.includes(attackerId))return {kind:'refused',reason:'Sanctuary: this creature failed its save and cannot attack the target this turn'};
 if(current&&ward.passed?.includes(attackerId))return {kind:'clear'};
 return {kind:'save',condition};
}
/** Paths that cannot roll the ward's save refuse the attack instead. */
export function attackWardIssue(state:readonly Combatant[],attackerId:string,targetId:string,turnId:string,gated:boolean):string|undefined{
 if(state.find(c=>c.id===attackerId)?.conditions.some(c=>c.name==='Charmed'&&c.sourceId===targetId))return 'Charmed: hostile action against the source forbidden';
 const target=state.find(c=>c.id===targetId);
 if(!target)return;
 const s=attackWardState(target,attackerId,turnId);
 if(s.kind==='refused')return s.reason;
 if(s.kind==='save'&&!gated)return 'Sanctuary: this attack has no native ward save yet';
}
export interface AttackWardOutcome {readonly change:StateChange;readonly degree:DegreeOfSuccess;readonly proceeds:boolean;readonly natural:number;readonly total:number;readonly dc:number}
function saveFor(state:readonly Combatant[],attacker:Combatant,ward:AttackWard,natural:number){
 const caster=state.find(c=>c.id===ward.casterId)??{id:ward.casterId,level:ward.casterLevel};
 return resolveSpellSave(caster,attacker,{rank:ward.rank,isCantrip:false,isFocus:false,traits:[...ward.traits]},ward.save,natural,ward.dc);
}
/** Roll the attacker's save. The caller wastes the attack when it does not proceed. */
export function planAttackWardSave(state:readonly Combatant[],occurrenceId:string,attackerId:string,targetId:string,turnId:string,roll:(sides:number)=>number,source:RuleSource):AttackWardOutcome|undefined{
 const attacker=state.find(c=>c.id===attackerId),target=state.find(c=>c.id===targetId);
 if(!attacker||!target)throw Error('Unknown ward participant');
 const s=attackWardState(target,attackerId,turnId);
 if(s.kind==='refused')throw Error(s.reason);
 if(s.kind==='clear')return;
 const ward=s.condition.attackWard!,natural=roll(20),result=saveFor(state,attacker,ward,natural);
 const degree=result.degree as DegreeOfSuccess;
 return {degree,proceeds:degree==='success'||degree==='criticalSuccess',natural,total:result.total,dc:ward.dc,
  change:{id:occurrenceId+':attack-ward',type:ATTACK_WARD_SAVE,entityId:targetId,source,data:{attackerId,turnId,applicationId:s.condition.applicationId!,natural,degree}}};
}
const degrees=['criticalFailure','failure','success','criticalSuccess'];
export function applyAttackWardSave(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 if(change.type!==ATTACK_WARD_SAVE||!isRecord(d)||![d.attackerId,d.turnId,d.applicationId].every(isNonemptyString)||typeof d.natural!=='number'||!degrees.includes(String(d.degree)))throw Error('Invalid ward save receipt');
 const target=state.find(c=>c.id===change.entityId),attacker=state.find(c=>c.id===d.attackerId);
 const condition=target&&attackWardCondition(target);
 if(!target||!attacker||!condition||condition.applicationId!==d.applicationId||attackWardState(target,String(d.attackerId),String(d.turnId)).kind!=='save')throw Error('Unbound ward save receipt');
 const ward=condition.attackWard!;
 if(saveFor(state,attacker,ward,d.natural).degree!==d.degree)throw Error('Ward save receipt mismatch');
 const id=String(d.attackerId),turnId=String(d.turnId),current=ward.turnId===turnId;
 const turn={turnId,passed:current?[...(ward.passed??[])]:[],blocked:current?[...(ward.blocked??[])]:[]};
 let next:AttackWard|undefined;
 switch(d.degree){
  case 'criticalSuccess':next=undefined;break;
  case 'success':next={...ward,...turn,passed:[...turn.passed,id]};break;
  case 'failure':next={...ward,...turn,blocked:[...turn.blocked,id]};break;
  default:next={...ward,...turn,barred:[...ward.barred,id]};
 }
 const conditions=next?target.conditions.map(c=>c===condition?{...c,attackWard:next}:c):target.conditions.filter(c=>c!==condition);
 return state.map(c=>c.id===target.id?{...c,conditions}:c);
}
/** The ward ends when its holder uses a hostile action. */
export function endsWardOnHolderHostility(c:ConditionInstance,recipientId:string,actorId:string){
 return !!wardOf(c)&&recipientId===actorId;
}
