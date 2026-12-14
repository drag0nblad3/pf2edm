import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {BATTLE_MEDICINE} from './nativeBattleMedicine';
import {TREAT_CONDITION} from './nativeConditionTreatment';
import {TREAT_POISON} from './nativePoisonTreatment';
import {FIRST_AID} from './nativeFirstAid';
import {MOVE_THEN_ACTION} from './moveThenAction';

export const DOCTORS_VISITATION='activity:doctors-visitation';
export const doctorsVisitationDefinition:ActionDefinition={
 id:DOCTORS_VISITATION,source:{id:'feats:1fBHZpM3Z3MQtzvi',kind:'feat',name:"Doctor's Visitation"},
 automation:'automated',traits:{action:[{id:'flourish'}]},
 costs:[{id:DOCTORS_VISITATION+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:DOCTORS_VISITATION+':sequence',type:MOVE_THEN_ACTION,data:{actionId:BATTLE_MEDICINE}}]
};
export function doctorsVisitationRequest(id:string,actorId:string,targetId:string,x:number,y:number,dc:number,assured=false,path?:readonly string[]):ActionRequest{
 return {id,actorId,actionId:DOCTORS_VISITATION,targetIds:[targetId],choices:{x,y,dc,assured,...(path?{path:[...path]}:{})}};
}

export const DOCTORS_CONDITION_VISIT='activity:doctors-visitation-condition';
export const doctorsConditionVisitDefinition:ActionDefinition={
 ...doctorsVisitationDefinition,id:DOCTORS_CONDITION_VISIT,
 costs:[{id:DOCTORS_CONDITION_VISIT+':cost',resource:'actions',amount:2}],
 effects:[{id:DOCTORS_CONDITION_VISIT+':sequence',type:MOVE_THEN_ACTION,data:{actionId:TREAT_CONDITION}}]
};
export const DOCTORS_FIRST_AID_VISIT='activity:doctors-visitation-first-aid';
export const doctorsFirstAidVisitDefinition:ActionDefinition={
 ...doctorsVisitationDefinition,id:DOCTORS_FIRST_AID_VISIT,
 costs:[{id:DOCTORS_FIRST_AID_VISIT+':cost',resource:'actions',amount:2}],
 effects:[{id:DOCTORS_FIRST_AID_VISIT+':sequence',type:MOVE_THEN_ACTION,data:{actionId:FIRST_AID}}]
};
export function doctorsFirstAidVisitRequest(id:string,actorId:string,targetId:string,x:number,y:number,mode:'stabilize'|'stop-bleeding'|'remove-tooth',assured=false,path?:readonly string[]):ActionRequest{
 return {id,actorId,actionId:DOCTORS_FIRST_AID_VISIT,targetIds:[targetId],choices:{x,y,mode,assured,...(path?{path:[...path]}:{})}};
}
export const DOCTORS_POISON_VISIT='activity:doctors-visitation-poison';
export const doctorsPoisonVisitDefinition:ActionDefinition={
 ...doctorsVisitationDefinition,id:DOCTORS_POISON_VISIT,
 costs:[{id:DOCTORS_POISON_VISIT+':cost',resource:'actions',amount:1}],
 effects:[{id:DOCTORS_POISON_VISIT+':sequence',type:MOVE_THEN_ACTION,data:{actionId:TREAT_POISON}}]
};
export function doctorsPoisonVisitRequest(id:string,actorId:string,targetId:string,x:number,y:number,instanceId:string,assured=false,path?:readonly string[]):ActionRequest{
 return {id,actorId,actionId:DOCTORS_POISON_VISIT,targetIds:[targetId],choices:{x,y,instanceId,assured,...(path?{path:[...path]}:{})}};
}
export const doctorsVisitIds=[DOCTORS_VISITATION,DOCTORS_CONDITION_VISIT,DOCTORS_FIRST_AID_VISIT,DOCTORS_POISON_VISIT] as readonly string[];
export function doctorsConditionVisitRequest(id:string,actorId:string,targetId:string,x:number,y:number,conditionId:string,path?:readonly string[]):ActionRequest{
 return {id,actorId,actionId:DOCTORS_CONDITION_VISIT,targetIds:[targetId],choices:{x,y,conditionId,...(path?{path:[...path]}:{})}};
}
