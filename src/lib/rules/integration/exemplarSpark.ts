import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {applyCombatHealing} from './combatHealing';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import type {GroundGeometry} from './groundMovement';

import {SHIFT_IMMANENCE,NO_SCAR,MOMENT_UNENDING,NEXT_SUCCESSFUL_STRIKE,scarId,gazeId,skinId,skinAttunements,CRASH_AGAINST_ME,ownedBodyIkons,empoweredBodyIkon,ownsBodyTranscendence} from '../imports/scopedClassRules';
export {SHIFT_IMMANENCE,NO_SCAR,MOMENT_UNENDING,CRASH_AGAINST_ME,NEXT_SUCCESSFUL_STRIKE,ownedBodyIkons,empoweredBodyIkon,ownsBodyTranscendence} from '../imports/scopedClassRules';
export const CAPTIVATING_CHARM='actions:jTfJzj1yfmPLsxmj';
export const eyeId='class-features:Em5gwwyVHql9cSW2';
const transcendence='class:exemplar:transcendence';
function setSpark(actor:Combatant,option:string):Combatant{
 return {...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,SHIFT_IMMANENCE,option==='soul'?undefined:{targetId:actor.id,option,duration:{kind:'until-removed'}})};
}
/** Actual initiative boundary only: the ordinary Shift frequency also
 * governs its triggered free use. The caller chooses from acquired ikons;
 * no action pool is spent and no second spark or separate counter exists. */
export function settleInitiativeSpark(actor:Combatant,encounterId:string,nextIkon:string):Combatant|undefined{
 const clock={encounterId,round:1};
 if(actor.masterCombatantId||nextIkon==='soul'||exemplarSparkIssue(actor,SHIFT_IMMANENCE,nextIkon,clock,actor.id))return;
 return setSpark(spendRoundUse(actor,SHIFT_IMMANENCE,clock),nextIkon);
}
const shiftSource={id:SHIFT_IMMANENCE,kind:'class',name:'Shift Immanence'} as const;
const scarSource={id:NO_SCAR,kind:'class',name:'No Scar but This'} as const;
const shiftTraits=['divine','exemplar'];
const scarTraits=['concentrate','divine','healing','transcendence','vitality'];
const momentSource={id:MOMENT_UNENDING,kind:'class',name:'A Moment Unending'} as const;
const momentTraits=['concentrate','prediction','transcendence'];
const crashTraits=['transcendence'];
const crashSource={id:CRASH_AGAINST_ME,kind:'class',name:'Crash Against Me'} as const;
const charmTraits=['concentrate','emotion','mental','transcendence','visual'];
function definition(id:string,source:ActionDefinition['source'],traits:string[]):ActionDefinition{
 return {id,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:id+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:id+':resolve',type:'exemplar.spark',data:{}}]};
}
const charmSource={id:CAPTIVATING_CHARM,kind:'class',name:'Captivating Charm'} as const;
// Compose an ordinary class save, its failed-save condition, then the
// mandatory spark transfer. All three effects share one paid action.
const charmDefinition:ActionDefinition={
 id:CAPTIVATING_CHARM,source:charmSource,automation:'automated',
 traits:{action:charmTraits.map(id=>({id}))},costs:[{id:CAPTIVATING_CHARM+':cost',resource:'actions',amount:2}],
 target:{min:1,max:1,rangeFeet:30,kind:'creature'},effects:[
  {id:CAPTIVATING_CHARM+':save',type:'primitive.native-save',scope:'target',data:{statistic:'will',dc:'class-dc',traits:charmTraits,damaging:false}},
  {id:CAPTIVATING_CHARM+':fascinated',type:'primitive.native-condition',scope:'target',when:{effectId:CAPTIVATING_CHARM+':save',outcomes:['failure','criticalFailure']},
   data:{recipient:'recipient',conditionId:'conditions:AdPVz7rbaVSRxHFg',name:'Fascinated',value:null,duration:{kind:'next-turn-boundary',subject:'origin',boundary:'start'},hostileExpiry:'recipient'}},
  {id:CAPTIVATING_CHARM+':spark',type:'exemplar.spark',data:{}}
 ]};
export const exemplarSparkDefinitions=[definition(SHIFT_IMMANENCE,shiftSource,shiftTraits),definition(NO_SCAR,scarSource,scarTraits),definition(MOMENT_UNENDING,momentSource,momentTraits),definition(CRASH_AGAINST_ME,crashSource,crashTraits),charmDefinition];
export type ExemplarSparkAction=typeof SHIFT_IMMANENCE|typeof NO_SCAR|typeof MOMENT_UNENDING|typeof CAPTIVATING_CHARM|typeof CRASH_AGAINST_ME;
export function exemplarSparkRequest(id:string,actorId:string,actionId:ExemplarSparkAction,nextIkon:string,targetId?:string):ActionRequest{
 return {id,actorId,actionId,targetIds:targetId?[targetId]:[],choices:{nextIkon}};
}
export function exemplarSparkIssue(actor:Combatant,actionId:string,next:unknown,clock:AbilityClock,ownerId:string|undefined){
 const list=ownedBodyIkons(actor),current=empoweredBodyIkon(actor);
 if(!list.length||actor.id!==ownerId||actor.defeated||actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Requires native Exemplar on their own turn';
 if(typeof next!=='string'||next===(current??'soul')||next!=='soul'&&!list.some(f=>f.publishedFeatSourceId===next))return 'Choose a different owned ikon';
 const traits=actionId===SHIFT_IMMANENCE?shiftTraits:actionId===MOMENT_UNENDING?momentTraits:actionId===CAPTIVATING_CHARM?charmTraits:actionId===CRASH_AGAINST_ME?crashTraits:scarTraits;
 if(combatActionRestrictions(actor,{id:actionId,traits}).length||actionDisruption(projectCombatConditions(actor),{id:actionId,traits}))return 'Action restricted';
 if(actionId===SHIFT_IMMANENCE)return roundUseIssue(actor,SHIFT_IMMANENCE,clock);
 if(actionId===MOMENT_UNENDING){
  if(current!==gazeId||next==='soul'||!ownsBodyTranscendence(actor,MOMENT_UNENDING,gazeId))return 'Requires empowered Gaze Sharp as Steel and a different owned ikon';
 }else if(actionId===CAPTIVATING_CHARM){
  if(current!==eyeId||next==='soul'||!ownsBodyTranscendence(actor,CAPTIVATING_CHARM,eyeId,2))return 'Requires empowered Eye-Catching Spot and a different owned ikon';
 }else if(actionId===CRASH_AGAINST_ME){
  const type=actor.daily?.exemplarSkinDamageType;
  if(current!==skinId||next==='soul'||!type||!skinAttunements.includes(type)||!ownsBodyTranscendence(actor,CRASH_AGAINST_ME,skinId))return 'Requires empowered and attuned Skin Hard as Horn and a different owned ikon';
 }else if(actionId!==NO_SCAR||current!==scarId||next==='soul'||actor.voidHealing||!ownsBodyTranscendence(actor,NO_SCAR,scarId))return 'Requires empowered Scar of the Survivor and a different owned ikon';
 return roundUseIssue(actor,transcendence,clock);
}
export function applyExemplarSparkChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data,id=change.source.id;
 if(change.type!=='exemplar.spark'||!actor||(id!==SHIFT_IMMANENCE&&id!==NO_SCAR&&id!==MOMENT_UNENDING&&id!==CAPTIVATING_CHARM&&id!==CRASH_AGAINST_ME)||typeof d.encounterId!=='string'||typeof d.round!=='number'||typeof d.nextIkon!=='string')throw Error('Invalid Exemplar spark receipt');
 const clock={encounterId:d.encounterId,round:d.round};
 if(exemplarSparkIssue(actor,id,d.nextIkon,clock,actor.id))throw Error('Unavailable Exemplar spark receipt');
 const dice=d.dice;
 if(!Array.isArray(dice)||dice.length!==(id===NO_SCAR?Math.ceil(actor.level/2):0)||dice.some(n=>typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>8))throw Error('Invalid healing dice');
 let next=[...state];
 if(id===NO_SCAR)next=applyCombatHealing(next,actor.id,dice.reduce<number>((sum,n)=>sum+Number(n),0),{magical:true}).state;
 return next.map(c=>{
  if(c.id!==actor.id)return c;
  const shifted=setSpark(spendRoundUse(c,id===SHIFT_IMMANENCE?SHIFT_IMMANENCE:transcendence,clock),d.nextIkon as string);
  if(id===CRASH_AGAINST_ME)return {...shifted,sourceScopedEffects:replaceExclusiveScopedEffect(shifted.sourceScopedEffects??[],actor.id,id,{targetId:actor.id,option:actor.daily!.exemplarSkinDamageType!,duration:{kind:'turns',actorId:actor.id,boundary:'start',remaining:1}})};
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
