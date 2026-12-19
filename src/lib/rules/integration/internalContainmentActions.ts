import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {dieRollerFromRandom,checkedDie} from '../resolution/checks';
import type {StrikeGeometry} from './atomicStrike';
import {planSwallowWhole,resolveSwallowWhole} from './publishedSwallowWhole';
import {progressContainmentRescue} from './internalContainment';
import {containmentGrant,containedById} from '../effects/internalContainment';
import {cannotAct} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';

export const SWALLOW_WHOLE='creature:swallow-whole',CUT_FREE='basic:cut-free-interior';
const source=(id:string)=>({id,kind:id===SWALLOW_WHOLE?'creature' as const:'basic' as const,name:id===SWALLOW_WHOLE?'Swallow Whole':'Cut Free'});
function definition(id:string):ActionDefinition{return {id,source:source(id),automation:'automated',traits:{action:id===SWALLOW_WHOLE?[{id:'attack'}]:[]},costs:[{id:id+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:id+':effect',type:id,data:{}}]};}
export const containmentActionDefinitions=[definition(SWALLOW_WHOLE),definition(CUT_FREE)];
export function containmentRequest(id:string,actorId:string,targetId:string,actionId=SWALLOW_WHOLE):ActionRequest{return {id,actorId,actionId,targetIds:[targetId]};}
function cuttingTool(a:Combatant){
 return a.weapons.some(w=>!w.isRanged&&['piercing','slashing'].includes(w.damageType)&&(w.weaponCategory==='unarmed'||w.traits.includes('unarmed')||a.side==='enemy'||(a.heldWeaponHands?.[w.id]??0)>0));
}
export function rescueAvailable(state:readonly Combatant[],actorId:string,victimId:string,g:StrikeGeometry|undefined){
 const a=state.find(c=>c.id===actorId);
 return !!g&&!!a&&g.turnOwnerId===actorId&&!cannotAct(a)&&!containedById(a)&&!a.masterCombatantId&&!a.mountedOnId&&!a.mountedRiderId&&cuttingTool(a)&&!combatActionRestrictions(a,{id:CUT_FREE,traits:[]}).length&&!!progressContainmentRescue(state,victimId,actorId,g);
}
export function rescueChoices(state:readonly Combatant[],actorId:string,g:StrikeGeometry|undefined){
 return state.filter(c=>!!containmentGrant(c)&&rescueAvailable(state,actorId,c.id,g));
}
export function createContainmentActionHandler(id:string,g:StrikeGeometry):EffectHandler<Combatant[]>{
 const allowed=(state:readonly Combatant[],i:EffectInvocation,paid:boolean)=>{
  const c=i.action.context;
  return c.instance?.mode==='ordinary'&&c.targetIds.length===1&&i.action.definition.id===id&&(id===SWALLOW_WHOLE?!!planSwallowWhole(state,c.actorId,c.targetIds[0],g,paid):rescueAvailable(state,c.actorId,c.targetIds[0],g));
 };
 return {type:id,validate(state,i){return allowed(state,i,false)?[]:[{code:'containment-unavailable',ruleId:id,message:'Requires eligible held prey or adjacent corpse and held cutting weapon',source:source(id)}];},
 begin(state,i,random){
  if(!allowed(state,i,true))return {status:'disrupted',changes:[],events:[],trace:[]};
  const c=i.action.context,targetId=c.targetIds[0],rolls:{sides:number;value:number}[]=[];
  const roller=dieRollerFromRandom(random);
  const result=id===SWALLOW_WHOLE?resolveSwallowWhole(state,c.actorId,targetId,g,sides=>{const value=roller(sides);rolls.push({sides,value});return value;},true):undefined;
  if(id===SWALLOW_WHOLE&&!result)throw Error('Invalid swallow check');
  return {status:'continue',changes:[{id:i.occurrenceId,type:id,entityId:c.actorId,source:source(id),data:{targetId,rolls:JSON.stringify(rolls)}}],
   events:result?[{id:i.occurrenceId+':check',transactionId:c.instance!.rootId,type:'check.degree',actorId:c.actorId,actionId:id,targetIds:[targetId],data:{degree:result.degree,natural:result.natural,total:result.total,dc:result.dc}}]:[],
   trace:[{phase:'effect',ruleId:id,outcome:'applied',detail:source(id).name,source:source(id)}]};
 }};
}
export function applyContainmentAction(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const {type:id,entityId:actorId,data:d}=change;
 if(!g||![SWALLOW_WHOLE,CUT_FREE].includes(id)||JSON.stringify(change.source)!==JSON.stringify(source(id))||Object.keys(d).length!==2||typeof d.targetId!=='string'||typeof d.rolls!=='string')throw Error('Invalid containment action');
 const rolls=JSON.parse(d.rolls) as {sides:number;value:number}[];
 if(!Array.isArray(rolls))throw Error('Invalid containment rolls');
 if(id===CUT_FREE){if(rolls.length||!rescueAvailable(state,actorId,d.targetId,g))throw Error('Invalid cut free');return progressContainmentRescue(state,d.targetId,actorId,g)!;}
 let cursor=0;
 const result=resolveSwallowWhole(state,actorId,d.targetId,g,sides=>{const roll=rolls[cursor++];if(!roll||roll.sides!==sides)throw Error('Missing containment die');return checkedDie(()=>roll.value,sides);},true);
 if(!result||cursor!==rolls.length)throw Error('Invalid swallow receipt');
 return result.state;
}
