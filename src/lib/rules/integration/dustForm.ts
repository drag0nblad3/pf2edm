import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {compiledDustForms} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {cannotAct} from '../combat/conditionState';
import {creatureDistanceFt,getTileElevationFt,withinCreatureReach} from '../combat/gridGeometry';
import {computeReachableCells,reviewedHorizontalFlightCells} from '../combat/reachability';
import {combatActionRestrictions} from './combatConditionProjection';
import type {GroundGeometry} from './groundMovement';

/** A cloud of dust for one action: it flies and can cast, and it cannot
 * Strike (strikeCheck.ts). Another action makes it itself again. */
export const DUST_FORM='creature:dust-form';
const source={id:DUST_FORM,kind:'creature' as const,name:'Change Form'};
export const dustFormDefinition:ActionDefinition={id:DUST_FORM,source,automation:'automated',traits:{action:[{id:'polymorph'}]},costs:[{id:DUST_FORM+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:DUST_FORM+':effect',type:DUST_FORM,data:{}}]};
export const dustFormRequest=(id:string,actorId:string):ActionRequest=>({id,actorId,actionId:DUST_FORM,targetIds:[]});
const formOf=(a:Combatant|undefined)=>{const rule=a&&compiledDustForms.get(publishedRoot(a)??'');return rule&&a!.abilities?.filter(x=>x.name===rule.name&&x.actions===1).length===1?rule:undefined;};
export const inDustForm=(a:Pick<Combatant,'conditions'>):boolean=>a.conditions.some(c=>c.name==='Dust Form');
function toggled(state:readonly Combatant[],actorId:string,g:GroundGeometry|undefined):Combatant[]|undefined{
 const a=state.find(c=>c.id===actorId),rule=formOf(a);
 if(!a||!rule||!g?.strike||g.strike.turnOwnerId!==a.id||a.defeated||a.currentHp<=0||cannotAct(a)||combatActionRestrictions(a,{id:DUST_FORM,traits:['polymorph']}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled','Battle Form','Pest Form','Animal Form'].includes(c.name)))return;
 return state.map(c=>c.id!==a.id?c:{...c,conditions:inDustForm(c)?c.conditions.filter(k=>k.name!=='Dust Form'):[...c.conditions,{name:'Dust Form' as const,value:rule.flyFt,sourceId:a.id,applicationId:rule.sourceId}]});
}
export function applyDustForm(state:readonly Combatant[],change:StateChange,g:GroundGeometry):Combatant[]{
 const next=toggled(state,change.entityId,g),a=next?.find(c=>c.id===change.entityId);
 if(!next||!a||inDustForm(a)!==change.data.dust)throw Error('Change of form differs from its receipt');
 return next;
}
export function createDustFormHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 return {type:DUST_FORM,validate:(state,i)=>toggled(state,i.action.context.actorId,g)?[]:[{code:'form-unavailable',ruleId:DUST_FORM,message:'It has no such form, or it is not its turn',source}],
  begin(state,i){
   const {actorId}=i.action.context,a=state.find(c=>c.id===actorId),rule=formOf(a);
   if(!a||!rule||!toggled(state,actorId,g))throw Error('Form unavailable');
   return {status:'continue',events:[],trace:[],changes:[{id:i.occurrenceId,type:DUST_FORM,entityId:actorId,source:{id:rule.sourceId,kind:'creature',name:rule.name},data:{dust:!inDustForm(a)}}]};
  }};
}
/** Into dust when no dry and safe step on foot brings it any nearer to a foe and flying
 * does; itself again as soon as a foe is in reach. */
export function choosesDustForm(actor:Combatant,state:readonly Combatant[],foes:readonly Combatant[],g:GroundGeometry|undefined):boolean{
 const rule=formOf(actor);
 if(!rule||!g?.strike||!foes.length||actor.actionsRemaining<1||!toggled(state,actor.id,g))return false;
 const reach=Math.max(5,...actor.weapons.filter(w=>!w.isRanged).map(w=>w.reachFt)),inReach=foes.some(f=>withinCreatureReach(actor,f,reach));
 if(inDustForm(actor))return inReach;
 if(inReach||actor.actionsRemaining<2)return false;
 const gap=(x:number,y:number)=>Math.min(...foes.map(f=>creatureDistanceFt({...actor,x,y,zFt:getTileElevationFt(x,y,g.tileMap)},f))),nearest=(cells:ReadonlyMap<string,unknown>)=>Math.min(gap(actor.x,actor.y),...[...cells.keys()].map(k=>{const [x,y]=k.split(',').map(Number);return gap(x,y);}));
 const dust=toggled(state,actor.id,g)!;
 // It does not wade into water or a hazard to get there.
 const walks=new Map([...computeReachableCells(actor,g.encounter,g.tileMap,[...state],'stride')].filter(([k])=>!['water','hazard'].includes(g.tileMap.get(k)?.terrain??'open')));
 return nearest(walks)>=gap(actor.x,actor.y)&&nearest(reviewedHorizontalFlightCells(dust.find(c=>c.id===actor.id)!,g.encounter,g.tileMap,dust,undefined,g.strike.nowSeconds))<gap(actor.x,actor.y);
}
