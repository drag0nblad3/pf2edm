import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {applyCombatHealing} from './combatHealing';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import type {GroundGeometry} from './groundMovement';

export const SHIFT_IMMANENCE='actions:9cGJBXSJW6EpgibP';
export const NO_SCAR='actions:JdpUaQeNwoVr2VHL';
export const MOMENT_UNENDING='actions:kAwE9YqU6GH1cD7W';
export const NEXT_SUCCESSFUL_STRIKE='next-successful-strike';
const parentId='class-features:GtxSH6TudkQoKToW';
const transcendence='class:exemplar:transcendence';
const scarId='class-features:9mYcuun58wYNL1Ci';
const gazeId='class-features:hfn5w8ZuI22vfimn';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const bodyIds=new Set([scarId,'class-features:hfn5w8ZuI22vfimn','class-features:Em5gwwyVHql9cSW2','class-features:GyvVXuL0fDaNsa93']);
function prefix(actor:Combatant){
 if(actor.side!=='pc'||actor.className!=='Exemplar'||actor.level<1||characterSourceRevision!==revision)return;
 const req=classLevelFeatureRequirements('Exemplar',1)?.find(r=>r.sourceId===parentId);
 if(!req)return;
 const p='class-edge:'+req.classId+':'+req.edge;
 if(!actor.feats?.some(f=>f.id===p&&f.publishedFeatSourceId===parentId&&f.level===1))return;
 return p+':grant:';
}
export function ownedBodyIkons(actor:Combatant){
 const p=prefix(actor);
 if(!p||!actor.feats?.some(f=>f.id===p+SHIFT_IMMANENCE&&f.publishedFeatSourceId===SHIFT_IMMANENCE&&f.level===1&&f.actions===1))return [];
 const list=actor.feats.filter(f=>f.level===1&&f.actions==='passive'&&f.publishedFeatSourceId&&bodyIds.has(f.publishedFeatSourceId)&&f.id===p+f.publishedFeatSourceId);
 return list.length===3&&new Set(list.map(f=>f.publishedFeatSourceId)).size===3?list:[];
}
export function empoweredBodyIkon(actor:Combatant):string|undefined{
 const effect=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,SHIFT_IMMANENCE);
 return effect?.targetId===actor.id&&effect.duration.kind==='until-removed'&&ownedBodyIkons(actor).some(f=>f.publishedFeatSourceId===effect.option)?effect.option:undefined;
}
export function ownsBodyTranscendence(actor:Combatant,actionId:string,ikonId:string){
 return ownedBodyIkons(actor).some(f=>f.publishedFeatSourceId===ikonId)&&actor.feats?.some(f=>f.id===prefix(actor)+actionId&&f.publishedFeatSourceId===actionId&&f.level===1&&f.actions===1)===true;
}
function setSpark(actor:Combatant,option:string):Combatant{
 return {...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,SHIFT_IMMANENCE,option==='soul'?undefined:{targetId:actor.id,option,duration:{kind:'until-removed'}})};
}
const shiftSource={id:SHIFT_IMMANENCE,kind:'class',name:'Shift Immanence'} as const;
const scarSource={id:NO_SCAR,kind:'class',name:'No Scar but This'} as const;
const shiftTraits=['divine','exemplar'];
const scarTraits=['concentrate','divine','healing','transcendence','vitality'];
const momentSource={id:MOMENT_UNENDING,kind:'class',name:'A Moment Unending'} as const;
const momentTraits=['concentrate','prediction','transcendence'];
function definition(id:string,source:ActionDefinition['source'],traits:string[]):ActionDefinition{
 return {id,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:id+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:id+':resolve',type:'exemplar.spark',data:{}}]};
}
export const exemplarSparkDefinitions=[definition(SHIFT_IMMANENCE,shiftSource,shiftTraits),definition(NO_SCAR,scarSource,scarTraits),definition(MOMENT_UNENDING,momentSource,momentTraits)];
export function exemplarSparkRequest(id:string,actorId:string,actionId:typeof SHIFT_IMMANENCE|typeof NO_SCAR|typeof MOMENT_UNENDING,nextIkon:string):ActionRequest{
 return {id,actorId,actionId,targetIds:[],choices:{nextIkon}};
}
export function exemplarSparkIssue(actor:Combatant,actionId:string,next:unknown,clock:AbilityClock,ownerId:string|undefined){
 const list=ownedBodyIkons(actor),current=empoweredBodyIkon(actor);
 if(!list.length||actor.id!==ownerId||actor.defeated||actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Requires native Exemplar on their own turn';
 if(typeof next!=='string'||next===(current??'soul')||next!=='soul'&&!list.some(f=>f.publishedFeatSourceId===next))return 'Choose a different owned ikon';
 const traits=actionId===SHIFT_IMMANENCE?shiftTraits:actionId===MOMENT_UNENDING?momentTraits:scarTraits;
 if(combatActionRestrictions(actor,{id:actionId,traits}).length||actionDisruption(projectCombatConditions(actor),{id:actionId,traits}))return 'Action restricted';
 if(actionId===SHIFT_IMMANENCE)return roundUseIssue(actor,SHIFT_IMMANENCE,clock);
 if(actionId===MOMENT_UNENDING){
  if(current!==gazeId||next==='soul'||!ownsBodyTranscendence(actor,MOMENT_UNENDING,gazeId))return 'Requires empowered Gaze Sharp as Steel and a different owned ikon';
 }else if(actionId!==NO_SCAR||current!==scarId||next==='soul'||actor.voidHealing||!ownsBodyTranscendence(actor,NO_SCAR,scarId))return 'Requires empowered Scar of the Survivor and a different owned ikon';
 return roundUseIssue(actor,transcendence,clock);
}
export function applyExemplarSparkChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data,id=change.source.id;
 if(change.type!=='exemplar.spark'||!actor||(id!==SHIFT_IMMANENCE&&id!==NO_SCAR&&id!==MOMENT_UNENDING)||typeof d.encounterId!=='string'||typeof d.round!=='number'||typeof d.nextIkon!=='string')throw Error('Invalid Exemplar spark receipt');
 const clock={encounterId:d.encounterId,round:d.round};
 if(exemplarSparkIssue(actor,id,d.nextIkon,clock,actor.id))throw Error('Unavailable Exemplar spark receipt');
 const dice=d.dice;
 if(!Array.isArray(dice)||dice.length!==(id===NO_SCAR?Math.ceil(actor.level/2):0)||dice.some(n=>typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>8))throw Error('Invalid healing dice');
 let next=[...state];
 if(id===NO_SCAR)next=applyCombatHealing(next,actor.id,dice.reduce<number>((sum,n)=>sum+Number(n),0),{magical:true}).state;
 return next.map(c=>{
  if(c.id!==actor.id)return c;
  const shifted=setSpark(spendRoundUse(c,id===SHIFT_IMMANENCE?SHIFT_IMMANENCE:transcendence,clock),d.nextIkon as string);
  if(id!==MOMENT_UNENDING)return shifted;
  // Two owner turn ends: this turn and the next. A repeat refreshes, never stacks.
  return {...shifted,sourceScopedEffects:replaceExclusiveScopedEffect(shifted.sourceScopedEffects??[],actor.id,id,{targetId:actor.id,option:NEXT_SUCCESSFUL_STRIKE,duration:{kind:'turns',actorId:actor.id,boundary:'end',remaining:2}})};
 });
}
export function createExemplarSparkHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 function issue(state:readonly Combatant[],i:EffectInvocation){
  const ctx=i.action.context,actor=state.find(c=>c.id===ctx.actorId),strike=g?.strike;
  return !strike||!actor||ctx.instance?.mode!=='ordinary'?'Requires supported encounter turn':exemplarSparkIssue(actor,ctx.actionId,ctx.facts['exemplar.nextIkon'],{encounterId:strike.encounter.id,round:strike.round},strike.turnOwnerId);
 }
 return {type:'exemplar.spark',validate(state,i){const reason=issue(state,i);return reason?[{code:'exemplar-spark-unavailable',ruleId:i.action.definition.id,message:reason,source:i.action.definition.source}]:[];},
 begin(state,i,random){
  if(issue(state,i))throw Error('Exemplar spark action unavailable');
  const ctx=i.action.context,actor=state.find(c=>c.id===ctx.actorId)!,strike=g!.strike!;
  const dice=ctx.actionId===NO_SCAR?Array.from({length:Math.ceil(actor.level/2)},()=>checkedDie(dieRollerFromRandom(random),8)):[];
  const change:StateChange={id:i.occurrenceId,type:'exemplar.spark',entityId:actor.id,source:i.action.definition.source,data:{encounterId:strike.encounter.id,round:strike.round,nextIkon:ctx.facts['exemplar.nextIkon'],dice}};
  return {status:'continue',changes:[change],events:[],trace:[]};
 }};
}
