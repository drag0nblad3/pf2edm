import type {Combatant} from '../types/pf2e';
import type {ActionRequest} from '../lib/rules/core/contracts';
import type {GroundGeometry} from '../lib/rules/integration/groundMovement';
import {objectItemRequest,objectItemReview,planObjectItem} from '../lib/rules/integration/transformedObjectItems';

type Banner=(b:{actorName:string;actionName:string;headline:string;detail:string;tone:'info'})=>void;
/** Board entry for a reviewed transform-into-object item (e.g. the ladder
 * miniature). The player first selects the adjacent square on the map; the
 * native resolver then validates, spends the item and places the object. */
export function tryBoardObjectItem(actor:Combatant|undefined,state:readonly Combatant[],itemId:string,square:{x:number;y:number}|null,geometry:GroundGeometry,
 dispatch:(r:ActionRequest,g:GroundGeometry)=>boolean,nextId:()=>number,banner:Banner){
 const item=actor?.consumables?.find(i=>i.id===itemId),review=objectItemReview(item?.equipmentSourceId);
 if(!actor||!item||!review)return false;
 const say=(headline:string,detail:string)=>{banner({actorName:actor.name,actionName:item.name,headline,detail,tone:'info'});return true;};
 if(!geometry.strike)return say('Activation unavailable','The native rules engine is not running this encounter.');
 if(!square)return say('Choose a square','Tap an adjacent clear square on the map, then activate the miniature again.');
 const placement={itemId,x:square.x,y:square.y};
 const issue=planObjectItem(actor,state,geometry.strike,placement);
 if(issue)return say('Cannot activate',issue);
 dispatch(objectItemRequest('board:object-item:'+nextId(),actor.id,placement),geometry);
 return true;
}
