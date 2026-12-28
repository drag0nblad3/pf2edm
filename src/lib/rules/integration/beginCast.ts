import type {ActionDefinition,ActionRequest} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {Combatant} from '../../../types/pf2e';

/** The start of a casting that settles outside the shared resolver, such as an aura kept on the board. It costs nothing
 * and does nothing: it gives whoever can react to the casting their turn. The cast follows it at once and pays. */
export const BEGIN_CAST='basic:begin-cast';
export const CAST_WAITS='The casting has to begin first';
const source={id:BEGIN_CAST,kind:'basic' as const,name:'Begin casting'};
export const beginCastDefinition:ActionDefinition={id:BEGIN_CAST,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[],target:{kind:'self',min:0,max:0},effects:[{id:BEGIN_CAST+':start',type:'cast.begin',data:{}}]};
export const beginCastRequest=(id:string,actorId:string):ActionRequest=>({id,actorId,actionId:BEGIN_CAST,targetIds:[]});
export const beginCastHandler:EffectHandler<Combatant[]>={type:'cast.begin',validate:()=>[],begin:()=>({status:'continue',changes:[],events:[],trace:[]})};
