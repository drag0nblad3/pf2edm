import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {reviewedMorayPharyngealJaws,reviewedHeldTarget,pharyngealJawsBonus} from './monsterGrab';
import {canOfferReaction} from '../../playerRules';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';

export const MORAY_PHARYNGEAL_JAWS='creature:moray-pharyngeal-jaws';
const source={id:MORAY_PHARYNGEAL_JAWS,kind:'creature' as const,name:'Pharyngeal Jaws'};
export const morayJawsDefinition:ActionDefinition={id:MORAY_PHARYNGEAL_JAWS,source,automation:'automated',traits:{action:[]},costs:[{id:MORAY_PHARYNGEAL_JAWS+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:MORAY_PHARYNGEAL_JAWS+':effect',type:MORAY_PHARYNGEAL_JAWS,data:{}}]};
export function morayJawsRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:MORAY_PHARYNGEAL_JAWS,targetIds:[targetId]};}
function plan(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry){
 const hold=reviewedHeldTarget(state,actorId,targetId,g),w=hold&&reviewedMorayPharyngealJaws(hold.a);
 // The printed requirement explicitly names Grabbed. Keep other condition
 // interpretations manual rather than treating an unrelated hold as eligible.
 if(!hold||!w||hold.existing?.name!=='Grabbed'||hold.w.id!==w.id)return;
 if(state.some(c=>c.side==='pc'&&c.hasChampionsReaction&&canOfferReaction(c)))return;
 return {...hold,delta:w.attackBonus-15};
}
export function chooseMorayJaws(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):string|undefined{
 if(a.actionsRemaining<2||!reviewedMorayPharyngealJaws(a))return;
 return state.find(t=>!pharyngealJawsBonus(a,t)&&!!plan(state,a.id,t.id,g))?.id;
}
function damage(state:readonly Combatant[],actorId:string,targetId:string,amount:number,roll:DieRoller){
 return applyCombatDamage([...state],{targetId,rawDamage:amount,damageType:'piercing',isCrit:false,extra:{attackerId:actorId,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},actorId,roll);
}
export function applyMorayJaws(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===d.actorId),t=state.find(c=>c.id===change.entityId),w=a&&reviewedMorayPharyngealJaws(a);
 const holds=t?.conditions.filter(c=>c.name==='Grabbed'&&c.sourceId===a?.id&&c.expiresOnId===a?.id&&c.expiresAt==='end'&&[1,2].includes(c.durationRounds??0));
 if(change.type!=='moray.pharyngeal-jaws'||change.source.id!==MORAY_PHARYNGEAL_JAWS||!a||!t||!w||t.side==='enemy'||holds?.length!==1||typeof d.amount!=='number'||!Number.isSafeInteger(d.amount)||d.amount<5+w.attackBonus-15||d.amount>10+w.attackBonus-15||!Array.isArray(d.recoveryDice))throw Error('Invalid Pharyngeal Jaws delta');
 const tape=[...d.recoveryDice],result=damage(state,a.id,t.id,d.amount,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid Pharyngeal Jaws recovery die');return n;});
 if(tape.length)throw Error('Unused Pharyngeal Jaws dice');
 return result.state.map(c=>c.id===t.id&&!c.defeated&&c.currentHp>0?{...c,conditions:c.conditions.map(k=>k.name==='Grabbed'&&k.sourceId===a.id&&k.expiresOnId===a.id&&k.expiresAt==='end'&&[1,2].includes(k.durationRounds??0)?{...k,pharyngealJaws:true as const}:k)}:c);
}
export function createMorayJawsHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>plan(state,i.action.context.actorId,i.action.context.targetIds[0],g);
 return {type:MORAY_PHARYNGEAL_JAWS,validate(state,i){return read(state,i)?[]:[{code:'moray-jaws-unavailable',ruleId:MORAY_PHARYNGEAL_JAWS,message:'Requires the exact reviewed eel and its current Grabbed prey',source}];},
 begin(state,i,random){
  const p=read(state,i);if(!p)throw Error('Pharyngeal Jaws unavailable');
  const {a,t,delta}=p,roll=dieRollerFromRandom(random),amount=roll(6)+4+delta,recoveryDice:number[]=[];
  const result=damage(state,a.id,t.id,amount,sides=>{const n=roll(sides);recoveryDice.push(n);return n;});
  const event:RuleEvent={id:i.occurrenceId+':damage',type:'damage.after',transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:MORAY_PHARYNGEAL_JAWS,targetIds:[t.id],data:{amount:result.damage,hpLost:result.hpDamage}};
  return {status:'continue',changes:[{id:i.occurrenceId+':result',type:'moray.pharyngeal-jaws',entityId:t.id,source,data:{actorId:a.id,amount,recoveryDice}}],events:[event],trace:[{phase:'effect',ruleId:MORAY_PHARYNGEAL_JAWS,outcome:'applied',detail:'Piercing damage and +2 circumstance to Escape DC and Swallow Whole attempts while the hold remains',source}]};
 }};
}
