import type {DieRoller} from '../resolution/checks';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {replaceExclusiveScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {applyCombatHealing} from './combatHealing';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import type {GroundGeometry} from './groundMovement';
import type {StrikeGeometry} from './atomicStrike';
import {BRAVE,CUNNING,RADIANT,MOURNFUL,PROUD,PROUD_EFFECT,ownedTranscendenceEpithet} from '../imports/exemplarEpithet';
import {answerEvents,recordedDice,replayedDice,safeDelegatedMove,strideAnswered,type AnsweredMove} from './delegatedTacticMovement';
import {projectGroundMove} from './groundMovement';
import {movementAllowanceFt} from '../combat/reachability';
import {spokenDiversionEligible,createDiversionBinding} from './createDiversion';
import {resolvePaidSkillDefenseChild,defenseEffect,type DefenseBinding} from './skillDefenseEffects';
import {meleeReachFt} from '../combat/sizeEffects';
import {recordBasicFeint} from './feintAttackEffects';
import type {DegreeOfSuccess} from '../../../types/pf2e';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';
import {explicitEffectTraitImmunities,explicitConditionImmunity} from './creatureImmunity';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {grantTemporaryImmunity,temporaryImmunityActivity} from '../effects/temporaryImmunity';
import type {EffectDuration} from '../effects/durations';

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
export function exemplarSparkRequest(id:string,actorId:string,actionId:ExemplarSparkAction,nextIkon:string,targetId?:string,epithetTargetId?:string,epithetDestination?:string,epithetMode?:'feint'):ActionRequest{
 return {id,actorId,actionId,targetIds:targetId?[targetId]:[],choices:{nextIkon,...(epithetTargetId===undefined?{}:{epithetTargetId}),...(epithetDestination===undefined?{}:{epithetDestination}),...(epithetMode===undefined?{}:{epithetMode})}};
}
const feintId='basic:feint';
const feintTraits=['mental'];
function cunningFeintEligible(state:readonly Combatant[],actor:Combatant,target:Combatant,g:StrikeGeometry){
 return target.side==='enemy'&&!target.defeated&&target.id!==actor.id&&Number.isFinite(actor.skills?.deception)&&Number.isFinite(target.perception)&&
  withinCreatureReach(actor,target,meleeReachFt(actor))&&!checkCreatureLine(actor,target,g.tileMap).blocked&&
  getTargetVisibilityState(target,actor,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state!=='hidden'&&
  !target.traits?.some(t=>t.toLowerCase()==='mindless')&&!explicitEffectTraitImmunities(target,feintTraits,'limited').length&&
  !combatActionRestrictions(actor,{id:feintId,traits:feintTraits}).length;
}
// The paid root owns the optional child. The shared opposed-check primitive
// rolls Deception vs Perception; the existing Feint projection owns off-guard.
const feintBinding:DefenseBinding={definition:{id:feintId,source:{id:'actions:QNAVeNKtHA0EUw4X',kind:'basic',name:'Feint'},automation:'automated',
 traits:{action:feintTraits.map(id=>({id}))},costs:[{id:feintId+':action',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},
 effects:[defenseEffect(feintId,{skill:'deception',defense:'perception',shared:false,auditory:false,criticalFailureImmunity:false,grants:[]})]},
 admit:(state,c,g)=>{const a=state.find(t=>t.id===c.actorId),b=state.find(t=>t.id===c.targetIds[0]);
  return a&&b&&ownedTranscendenceEpithet(a)===CUNNING&&g.turnOwnerId===a.id&&cunningFeintEligible(state,a,b,g)?undefined:'Requires an eligible Cunning Feint target';}};
/** A selected rider is optional, but it must belong to the actual acquired
 * root epithet and qualify after the paid transcendence, not after Shift. */
export function exemplarEpithetTargets(state:readonly Combatant[],actor:Combatant,g:StrikeGeometry|undefined,mode?:'feint'):Combatant[]{
 const source=ownedTranscendenceEpithet(actor);
 if(!source||!g||actor.defeated||actor.masterCombatantId||g.turnOwnerId!==actor.id)return [];
 if(mode==='feint')return source===CUNNING?state.filter(t=>cunningFeintEligible(state,actor,t,g)):[];
 if(source===CUNNING)return state.filter(t=>spokenDiversionEligible(actor,t,g.tileMap)&&Number.isFinite(actor.skills?.deception));
 if(source===BRAVE)return state.filter(t=>t.side==='enemy'&&!t.defeated&&braveEpithetRoutes(state,actor,t.id,g).length>0);
 if(source===PROUD){
  const traits=['auditory','emotion','mental','linguistic'];
  const action={id:PROUD,traits};
  if(combatActionRestrictions(actor,action).length||actionDisruption(projectCombatConditions(actor),action))return [];
  return state.filter(t=>t.side==='enemy'&&!t.defeated&&creatureDistanceFt(actor,t)<=30&&!checkCreatureLine(actor,t,g.tileMap,30).blocked&&
   !t.conditions.some(c=>c.name==='Deafened'||c.name==='Unconscious')&&!t.traits?.some(v=>v.toLowerCase()==='mindless')&&
   !explicitEffectTraitImmunities(t,traits,'limited').length&&
   !!actor.languages?.some(v=>t.languages?.some(w=>w.trim().toLowerCase()===v.trim().toLowerCase())));
 }
 const lights=combatLightsForState(g.lightSources,state);
 const clock={encounterId:g.encounter.id,nowSeconds:g.nowSeconds};
 return state.filter(t=>t.id!==actor.id&&!t.defeated&&
  (source===RADIANT?t.side===actor.side:t.side==='enemy')&&
  creatureDistanceFt(actor,t)<=30&&!checkCreatureLine(actor,t,g.tileMap,30).blocked&&
  getTargetVisibilityState(actor,t,g.encounter,g.tileMap,lights,g.darknessZones).state==='observed'&&
  (source===RADIANT||getTargetVisibilityState(t,actor,g.encounter,g.tileMap,lights,g.darknessZones).state!=='hidden')&&
  !t.traits?.some(x=>x.toLowerCase()==='mindless')&&!t.immunities?.some(x=>x.toLowerCase()==='emotion')&&
  !explicitEffectTraitImmunities(t,['emotion','mental'],'limited').length&&
  (source===RADIANT||!explicitConditionImmunity(t,{name:'Dazzled'}))&&
  temporaryImmunityActivity(t.sourceScopedEffects??[],{sourceId:source,scope:'same-caster'},t.id,actor.id,clock)===false);
}
/** Use the existing safe delegated Stride and effective speed budget. The
 * immediate route admits straight cardinal/diagonal paths only, and requires
 * each square to approach the chosen perceived opponent. */
export function braveEpithetRoutes(state:readonly Combatant[],actor:Combatant,targetId:string,g?:StrikeGeometry){
 const target=state.find(t=>t.id===targetId&&t.side==='enemy'&&!t.defeated);
 if(!g||!target||ownedTranscendenceEpithet(actor)!==BRAVE||g.turnOwnerId!==actor.id||actor.defeated||
  checkCreatureLine(actor,target,g.tileMap).blocked||getTargetVisibilityState(actor,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state==='hidden'||
  temporaryImmunityActivity(target.sourceScopedEffects??[],{sourceId:BRAVE,scope:'same-caster'},target.id,actor.id,{encounterId:g.encounter.id,nowSeconds:g.nowSeconds})!==false)return [];
 const limit=movementAllowanceFt(actor,state,'stride')/2;
 const routes:NonNullable<ReturnType<typeof safeDelegatedMove>>[]=[];
 for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
  if(!dx&&!dy)continue;
  let prior=creatureDistanceFt(actor,target);
  const path=[actor.x+','+actor.y];
  for(let n=1;n<=Math.floor(limit/5);n++){
   const x=actor.x+n*dx,y=actor.y+n*dy,distance=creatureDistanceFt({...actor,x,y},target);
   if(distance>=prior)break;
   path.push(x+','+y);prior=distance;
   const route=safeDelegatedMove(state,actor.id,'stride',x,y,g,[...path],true);
   if(!route||route.cost>limit||route.zFt!==actor.zFt||route.path.some(key=>(g.tileMap.get(key)?.elevationFt??0)!==(actor.zFt??0)))break;
   routes.push(route);
  }
 }
 return routes;
}
function epithetTargetIssue(state:readonly Combatant[],actor:Combatant,actionId:string,target:unknown,g?:StrikeGeometry,destination?:unknown,mode?:unknown){
 if(mode!==undefined&&(mode!=='feint'||ownedTranscendenceEpithet(actor)!==CUNNING||target===undefined))return 'Invalid Cunning action choice';
 if(target===undefined)return destination===undefined?undefined:'Epithet destination requires an enemy';
 if(actionId===SHIFT_IMMANENCE||typeof target!=='string'||!exemplarEpithetTargets(state,actor,g,mode==='feint'?'feint':undefined).some(t=>t.id===target))return 'Choose an eligible root epithet recipient after transcendence';
 return ownedTranscendenceEpithet(actor)===BRAVE?typeof destination==='string'&&braveEpithetRoutes(state,actor,target,g).some(p=>p.x+','+p.y===destination)?undefined:'Choose a legal straight half-Speed Stride':destination===undefined?undefined:'Unexpected epithet destination';
}
/** Dice and log of a Stride that foes may answer. */
interface StrideDice {roll:DieRoller;tell(told:AnsweredMove['told']):void}
function settleTranscendenceEpithet(state:Combatant[],actorId:string,targetId:string,g:StrikeGeometry,applicationId:string,destination?:string,mode?:'feint',live?:StrideDice):Combatant[]{
 const actor=state.find(c=>c.id===actorId)!;
 const target=state.find(c=>c.id===targetId)!;
 const source=ownedTranscendenceEpithet(actor);
 if(!source||!target||!exemplarEpithetTargets(state,actor,g,mode).some(t=>t.id===targetId))throw Error('Unavailable root epithet recipient');
 if(source===CUNNING)return state; // shared skill-defense child settles the actual check
 if(source===PROUD)return state.map(c=>c.id!==targetId?c:{...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,sourceId:PROUD_EFFECT,targetId:actor.id,option:'target-relative-status'},{kind:'turns',actorId:actor.id,boundary:'start',remaining:1})});
 const move=source===BRAVE?braveEpithetRoutes(state,actor,targetId,g).find(p=>p.x+','+p.y===destination):undefined;
 if(source===BRAVE&&!move)throw Error('Unavailable Brave movement');
 const met=move&&live?strideAnswered(state,actor.id,move,g,live.roll,applicationId):undefined;
 if(met)live!.tell(met.told);
 let next=move?met?.state??projectGroundMove(state,actor.id,move,{encounter:g.encounter,tileMap:g.tileMap,strike:g}):source===RADIANT?applyCombatHealing(state,targetId,2+2*actor.level,{magical:true}).state:
  settleCombatConditionGrants(state,targetId,[{name:'Dazzled',durationRounds:1,expiresOnId:actor.id,expiresAt:'start'}],{sourceId:actor.id,applicationId});
 // Reuse the existing recipient-owned temporary immunity clock. The
 // Mournful's immunity extends ten minutes beyond its one-round effect.
 const clock={encounterId:g.encounter.id,nowSeconds:g.nowSeconds};
 const duration:EffectDuration=g.nowSeconds===undefined?{kind:'encounter',encounterId:g.encounter.id}:
  {kind:'elapsed',expiresAtSeconds:g.nowSeconds+600+(source===MOURNFUL?6:0)};
 return next.map(c=>c.id!==targetId?c:{...c,sourceScopedEffects:grantTemporaryImmunity(c.sourceScopedEffects??[],{sourceId:source,scope:'same-caster'},c.id,actorId,duration,clock)});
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
export function applyExemplarSparkChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry,previewFeint=false,live?:StrideDice):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data,id=change.source.id;
 if(change.type!=='exemplar.spark'||!actor||(id!==SHIFT_IMMANENCE&&id!==NO_SCAR&&id!==MOMENT_UNENDING&&id!==CAPTIVATING_CHARM&&id!==CRASH_AGAINST_ME)||typeof d.encounterId!=='string'||typeof d.round!=='number'||typeof d.nextIkon!=='string')throw Error('Invalid Exemplar spark receipt');
 const clock={encounterId:d.encounterId,round:d.round};
 if(exemplarSparkIssue(actor,id,d.nextIkon,clock,actor.id)||epithetTargetIssue(state,actor,id,d.epithetTargetId,g,d.epithetDestination,d.epithetMode))throw Error('Unavailable Exemplar spark receipt');
 if(d.epithetTargetId!==undefined&&(!g||g.encounter.id!==d.encounterId||g.round!==d.round))throw Error('Invalid epithet clock');
 if(d.epithetFeintRoll!==undefined&&(d.epithetMode!=='feint'||typeof d.epithetFeintRoll!=='number'||!Number.isSafeInteger(d.epithetFeintRoll)||d.epithetFeintRoll<1||d.epithetFeintRoll>20))throw Error('Invalid Feint roll receipt');
 if(d.epithetMode==='feint'&&!previewFeint&&d.epithetFeintRoll===undefined)throw Error('Missing Feint roll receipt');
 const dice=d.dice;
 if(!Array.isArray(dice)||dice.length!==(id===NO_SCAR?Math.ceil(actor.level/2):0)||dice.some(n=>typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>8))throw Error('Invalid healing dice');
 let next=[...state];
 if(id===NO_SCAR)next=applyCombatHealing(next,actor.id,dice.reduce<number>((sum,n)=>sum+Number(n),0),{magical:true}).state;
 next=next.map(c=>{
  if(c.id!==actor.id)return c;
  const shifted=setSpark(spendRoundUse(c,id===SHIFT_IMMANENCE?SHIFT_IMMANENCE:transcendence,clock),d.nextIkon as string);
  if(id===CRASH_AGAINST_ME)return {...shifted,sourceScopedEffects:replaceExclusiveScopedEffect(shifted.sourceScopedEffects??[],actor.id,id,{targetId:actor.id,option:actor.daily!.exemplarSkinDamageType!,duration:{kind:'turns',actorId:actor.id,boundary:'start',remaining:1}})};
  if(id!==MOMENT_UNENDING)return shifted;
  // Two owner turn ends: this turn and the next. A repeat refreshes, never stacks.
  return {...shifted,sourceScopedEffects:replaceExclusiveScopedEffect(shifted.sourceScopedEffects??[],actor.id,id,{targetId:actor.id,option:NEXT_SUCCESSFUL_STRIKE,duration:{kind:'turns',actorId:actor.id,boundary:'end',remaining:2}})};
 });
 if(typeof d.epithetTargetId!=='string'||!g)return next;
 const targetId=d.epithetTargetId;
 const tape=live?undefined:replayedDice(d.strideDice);
 next=settleTranscendenceEpithet(next,actor.id,targetId,g,change.id,typeof d.epithetDestination==='string'?d.epithetDestination:undefined,d.epithetMode==='feint'?'feint':undefined,live??{roll:tape!.roll,tell(){}});
 tape?.done();
 if(d.epithetMode==='feint'&&typeof d.epithetFeintRoll==='number'){
  // Recompute the degree from the recorded die through the same check owner.
  // This projection has no debit or independent action transaction.
  const natural=d.epithetFeintRoll;
  const replay=resolvePaidSkillDefenseChild(next,{id:change.id,rootId:change.id,actorId:actor.id,actionId:id,mode:'ordinary'},feintBinding,[targetId],g,{next:()=> (natural-0.5)/20},change.id+':feint-replay');
  const degree=replay.events?.find(e=>e.type==='check.after')?.data.degree;
  if(!['criticalSuccess','success','failure','criticalFailure'].includes(String(degree)))throw Error('Missing Feint result');
  const recipient=next.find(c=>c.id===(degree==='criticalFailure'?actor.id:targetId))!;
  if(!explicitConditionImmunity(recipient,{name:'Off-Guard'}))next=next.map(c=>c.id===actor.id?recordBasicFeint(c,targetId,degree as DegreeOfSuccess):c);
 }
 return next;
}
export function createExemplarSparkHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 function issue(state:readonly Combatant[],i:EffectInvocation){
  const ctx=i.action.context,actor=state.find(c=>c.id===ctx.actorId),strike=g?.strike;
  return !strike||!actor||ctx.instance?.mode!=='ordinary'?'Requires supported encounter turn':exemplarSparkIssue(actor,ctx.actionId,ctx.facts['exemplar.nextIkon'],{encounterId:strike.encounter.id,round:strike.round},strike.turnOwnerId)??epithetTargetIssue(state,actor,ctx.actionId,ctx.facts['exemplar.epithetTargetId'],strike,ctx.facts['exemplar.epithetDestination'],ctx.facts['exemplar.epithetMode']);
 }
 return {type:'exemplar.spark',validate(state,i){const reason=issue(state,i);return reason?[{code:'exemplar-spark-unavailable',ruleId:i.action.definition.id,message:reason,source:i.action.definition.source}]:[];},
 begin(state,i,random){
  if(issue(state,i))throw Error('Exemplar spark action unavailable');
  const ctx=i.action.context,actor=state.find(c=>c.id===ctx.actorId)!,strike=g!.strike!;
  const dice=ctx.actionId===NO_SCAR?Array.from({length:Math.ceil(actor.level/2)},()=>checkedDie(dieRollerFromRandom(random),8)):[];
  const change:StateChange={id:i.occurrenceId,type:'exemplar.spark',entityId:actor.id,source:i.action.definition.source,data:{encounterId:strike.encounter.id,round:strike.round,nextIkon:ctx.facts['exemplar.nextIkon'],dice,...(ctx.facts['exemplar.epithetTargetId']===undefined?{}:{epithetTargetId:ctx.facts['exemplar.epithetTargetId']}),...(ctx.facts['exemplar.epithetDestination']===undefined?{}:{epithetDestination:ctx.facts['exemplar.epithetDestination']}),...(ctx.facts['exemplar.epithetMode']===undefined?{}:{epithetMode:ctx.facts['exemplar.epithetMode']})}};
  const target=ctx.facts['exemplar.epithetTargetId'];
  if(typeof target==='string'&&ownedTranscendenceEpithet(actor)===CUNNING&&ctx.instance){
   const feint=ctx.facts['exemplar.epithetMode']==='feint';
   const after=applyExemplarSparkChange(state,change,strike,feint);
   const child=resolvePaidSkillDefenseChild(after,ctx.instance,feint?feintBinding:createDiversionBinding,[target],strike,random,i.occurrenceId+(feint?':feint':':diversion'));
   const natural=child.events?.find(e=>e.type==='check.after')?.data.natural;
   if(feint&&(typeof natural!=='number'||!Number.isSafeInteger(natural)||natural<1||natural>20))throw Error('Missing Feint check die');
   const receipt=feint&&typeof natural==='number'?{...change,data:{...change.data,epithetFeintRoll:natural}}:change;
   return {status:'continue',changes:[receipt,...child.changes??[]],events:child.events??[],trace:child.trace??[]};
  }
  if(typeof ctx.facts['exemplar.epithetDestination']==='string'&&ctx.instance){
   const live=recordedDice(random),told:{detail:string;targetId:string}[]=[];
   applyExemplarSparkChange(state,change,strike,false,{roll:live.roll,tell:rows=>told.push(...rows)});
   return {status:'continue',changes:[live.dice.length?{...change,data:{...change.data,strideDice:live.dice}}:change],events:answerEvents(i.occurrenceId,ctx.instance.rootId,ctx.actionId,told),trace:[]};
  }
  return {status:'continue',changes:[change],events:[],trace:[]};
 }};
}
