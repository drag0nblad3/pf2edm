import type {Combatant,ConditionInstance,GridTile} from '../../../types/pf2e';
import type {RuleEvent,StateChange} from '../core/contracts';
import {isRecord} from '../core/predicates';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {planConditionCounteract,settleConditionCounteract,type DoseRow} from './conditionCounteractDose';

/** Mental Balm (psychic 4): an amp for a psi cantrip on yourself or an ally. You or one ally
 * within 30 feet gains +2 status to Will saves against emotion effects for 1 minute, and the
 * cantrip can attempt to counteract what frightens or stupefies that creature. */
export const MENTAL_BALM_CHANGE='spell.mental-balm';
export const MENTAL_BALM_SOURCE={id:'feats:pEFcWRYiWLSjxvkW',kind:'feat' as const,name:'Mental Balm'};
const soothed=['Frightened','Stupefied'] as const;
export type MentalBalmChoice={recipientId:string;counteract?:typeof soothed[number]};
export function mentalBalmChoice(v:unknown):MentalBalmChoice|undefined{
 if(!isRecord(v)||typeof v.recipientId!=='string'||Object.keys(v).some(k=>k!=='recipientId'&&k!=='counteract'))return;
 const counteract=soothed.find(n=>n===v.counteract);
 return v.counteract!==undefined&&!counteract?undefined:{recipientId:v.recipientId,...(counteract?{counteract}:{})};
}
const row=(rank:number,modifier:number):DoseRow=>({rank,modifier,conditions:soothed,chosen:true});
type Board={tileMap:Map<string,GridTile>};
export function mentalBalmIssue(state:readonly Combatant[],casterId:string,offered:boolean,choice:unknown,g:Board):string|undefined{
 if(!offered)return choice===undefined?undefined:'Mental Balm is not the amp of this cast';
 const picked=mentalBalmChoice(choice),caster=state.find(a=>a.id===casterId),ally=state.find(a=>a.id===picked?.recipientId);
 if(!picked||!caster||!ally||ally.defeated||ally.side!==caster.side||ally.id!==caster.id&&(creatureDistanceFt(caster,ally)>30||checkCreatureLine(caster,ally,g.tileMap).blocked))return 'Choose yourself or an ally within 30 feet for Mental Balm';
 if(explicitEffectTraitImmunities(ally,['emotion','mental']).length)return ally.name+' is immune to Mental Balm';
 if(!picked.counteract)return;
 const plan=planConditionCounteract(row(1,0),ally,picked.counteract,state);
 return plan.issue??(plan.groups?.length?undefined:'Nothing imposes that condition');
}
/** Who the player may pick, and what the cantrip could also counteract on them. */
export const mentalBalmOptions=(state:readonly Combatant[],casterId:string,g:Board):MentalBalmChoice[]=>
 state.flatMap(a=>[{recipientId:a.id},...soothed.filter(n=>a.conditions.some(c=>c.name===n)).map(counteract=>({recipientId:a.id,counteract}))]).filter(c=>!mentalBalmIssue(state,casterId,true,c,g));
export function mentalBalmChange(id:string,casterId:string,choice:MentalBalmChoice,rank:number,modifier:number,events:readonly RuleEvent[]):StateChange{
 const natural=events.find(e=>e.id.startsWith(id)&&e.data.kind==='mental-balm')?.data.natural;
 return {id:id+':mental-balm',type:MENTAL_BALM_CHANGE,entityId:casterId,source:MENTAL_BALM_SOURCE,data:{...choice,...(choice.counteract?{rank,modifier,natural:Number(natural)}:{})}};
}
export function applyMentalBalm(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {rank,modifier,natural,...rest}=change.data,choice=mentalBalmChoice(rest);
 if(change.source.id!==MENTAL_BALM_SOURCE.id||!choice||!state.some(a=>a.id===choice.recipientId))throw Error('Invalid Mental Balm');
 const mark:ConditionInstance={name:'Mental Balm',sourceId:change.entityId,applicationId:change.id,durationRounds:10,expiresOnId:change.entityId,expiresAt:'start',
  checkModifiers:[{kind:'check',selector:'save',attribute:'wis',type:'status',value:2,anyEffectTraits:['emotion']}]};
 return state.map(a=>{
  if(a.id!==choice.recipientId)return a;
  const eased=choice.counteract?settleConditionCounteract(row(Number(rank),Number(modifier)),a,[Number(natural)],choice.counteract,state):a;
  return {...eased,conditions:[...eased.conditions.filter(c=>c.name!=='Mental Balm'),mark]};
 });
}
