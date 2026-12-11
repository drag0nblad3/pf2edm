import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {BATTLE_MEDICINE} from './nativeBattleMedicine';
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
