import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {cannotAct} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {resizeAnchor} from '../combat/sizeEffects';
import {getTileElevationFt} from '../combat/gridGeometry';

type Form='equine'|'humanoid';
type FormSize='Small'|'Medium'|'Large';
const profiles:Readonly<Record<string,{defaultForm:Form;defaultSize:FormSize;forms:Readonly<Record<Form,readonly FormSize[]>>}>>={
 'pathfinder-monster-core-2:QAa0xdLT9cBxw2zh':{defaultForm:'equine',defaultSize:'Large',forms:{equine:['Medium','Large'],humanoid:['Small','Medium']}},
};
function profile(actor:Combatant){
 const root=actor.monsterSaveRoot?.parentId;
 return actor.side==='enemy'&&actor.sourceEnemyId&&root&&actor.abilities?.some(a=>a.name==='Change Shape'&&a.actions===1)?profiles[root]:undefined;
}
export function creatureForm(actor:Combatant):Form|undefined{
 const p=profile(actor);
 return p&&(actor.creatureForm??p.defaultForm);
}
export function independentRideMount(actor:Combatant){
 return creatureForm(actor)==='equine'&&!actor.masterCombatantId&&!actor.isSummoned;
}

export const CHANGE_CREATURE_FORM='basic:change-creature-form',CREATURE_FORM_EFFECT='creature.form';
const source={id:CHANGE_CREATURE_FORM,kind:'basic',name:'Change Shape'} as const;
export const creatureFormDefinition:ActionDefinition={id:CHANGE_CREATURE_FORM,source,automation:'automated',
 traits:{action:[{id:'concentrate'},{id:'polymorph'},{id:'primal'}]},costs:[{id:CHANGE_CREATURE_FORM+':cost',resource:'actions',amount:1}],
 target:{kind:'self',min:0,max:0},effects:[{id:CHANGE_CREATURE_FORM+':effect',type:CREATURE_FORM_EFFECT,data:{}}]};
export const creatureFormRequest=(id:string,actorId:string,form:Form,size:FormSize):ActionRequest=>({id,actorId,actionId:CHANGE_CREATURE_FORM,targetIds:[],choices:{form,size}});
export function planCreatureForm(state:readonly Combatant[],actorId:string,form:unknown,size:unknown,g?:StrikeGeometry):Combatant|undefined{
 const a=state.find(c=>c.id===actorId),p=a&&profile(a);
 if(!a||!g||g.turnOwnerId!==actorId||!p||form!=='equine'&&form!=='humanoid'||!p.forms[form].includes(size as FormSize)||cannotAct(a)||a.mountedOnId||a.mountedRiderId||
  a.conditions.some(c=>c.sizeChange||['Pest Form','Animal Form','Battle Form','Confused','Fleeing','Controlled'].includes(c.name))||
  combatActionRestrictions(a,{id:CHANGE_CREATURE_FORM,traits:['concentrate','polymorph','primal']}).length||creatureForm(a)===form&&a.size===size)return;
 const pos=resizeAnchor(a,size as FormSize,undefined,state,g);
 if(!pos)return;
 return {...a,...pos,zFt:a.zFt+getTileElevationFt(pos.x,pos.y,g.tileMap)-getTileElevationFt(a.x,a.y,g.tileMap),size:size as FormSize,spaceSquares:undefined,creatureForm:form};
}
export function creatureFormHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 return {type:CREATURE_FORM_EFFECT,validate:(s,i)=>planCreatureForm(s,i.action.context.actorId,i.action.context.facts['shape.form'],i.action.context.facts['shape.size'],g)?[]:[{code:'form-unavailable',ruleId:CHANGE_CREATURE_FORM,message:'Requires an owned form and legal footprint'}],
 begin(s,i){
  const {actorId,facts}=i.action.context;
  const next=planCreatureForm(s,actorId,facts['shape.form'],facts['shape.size'],g);if(!next)throw Error('Form unavailable');
  return {status:'continue',events:[],trace:[],changes:[{id:i.occurrenceId,type:CREATURE_FORM_EFFECT,entityId:actorId,source,data:{form:next.creatureForm!,size:next.size!}}]};
 }};
}
export function applyCreatureForm(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry){
 const next=change.source.id===CHANGE_CREATURE_FORM&&planCreatureForm(state,change.entityId,change.data.form,change.data.size,g);
 if(!next)throw Error('Invalid creature form change');
 return state.map(a=>a.id===next.id?next:a);
}
