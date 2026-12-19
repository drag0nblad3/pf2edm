import type {Combatant,ConditionName} from '../../../types/pf2e';
import type {EffectDefinition,Json,RuleEvent,RuleSource} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {stunningBlowsAvailable} from './stunningBlows';
import {combatEffectClock} from './reviewedAuraBoundary';
import {explicitEffectTraitImmunities} from './creatureImmunity';

/** Riders that follow a two-Strike activity: once the Strikes have dealt the
 * required damage, the target attempts a save against the actor's class DC,
 * and listed degrees apply a condition. Each row becomes ordinary effects on
 * the activity's own definition (the shared class-DC save leaf, then the
 * shared condition leaf), gated by the activity's 'save-rider' outcome; no
 * rider rolls its own save. Add a row per feat. */
export const PAIRED_RIDER_OUTCOMES=['save-rider','no-rider'] as const;
type Degree='criticalFailure'|'failure'|'success'|'criticalSuccess';
export interface PairedSaveRiderProfile {
 activity:string;
 source:RuleSource;
 /** The actor owns the rider; `chosen` is the request's opt-in flag where the feat is optional. */
 owns:(actor:Combatant,chosen:boolean)=>boolean;
 /** How many of the activity's damage settlements must have dealt damage to the target. */
 minDamaged:number;
 save:'fortitude'|'reflex'|'will';
 traits:readonly string[];
 conditions:readonly {outcomes:readonly Degree[];conditionId:string;name:ConditionName;value:number;untilEndOfOriginsNextTurn?:true}[];
}
export const PAIRED_SAVE_RIDERS:readonly PairedSaveRiderProfile[]=[
 // Stunning Blows (PC2 monk L2, feats:8bMmGBO6gsMfWZk3): an opted-in Flurry of
 // Blows that deals damage; Fortitude or stunned 1 (stunned 3 on a critical
 // failure). Incapacitation uses the monk's level.
 {activity:'flurry-of-blows',source:{id:'feats:8bMmGBO6gsMfWZk3',kind:'feat',name:'Stunning Blows'},owns:(a,chosen)=>chosen&&stunningBlowsAvailable(a),minDamaged:1,
  save:'fortitude',traits:['incapacitation'],conditions:[
   {outcomes:['failure'],conditionId:'conditions:dfCMdR4wnpbYNTix',name:'Stunned',value:1},
   {outcomes:['criticalFailure'],conditionId:'conditions:dfCMdR4wnpbYNTix',name:'Stunned',value:3}]},
 // Twin Distraction (PC1 rogue L4, feats:eXuCYDzj0UJOxNu9): a Twin Feint whose
 // two Strikes both dealt damage; Will or stupefied 1 until the end of the
 // rogue's next turn.
 {activity:'twin-feint',source:{id:'feats:eXuCYDzj0UJOxNu9',kind:'feat',name:'Twin Distraction'},owns:a=>acquiredClassFeat(a,'rogue','twin distraction',4),minDamaged:2,
  save:'will',traits:[],conditions:[
   {outcomes:['failure','criticalFailure'],conditionId:'conditions:e1XGnhKNSQIm5IXg',name:'Stupefied',value:1,untilEndOfOriginsNextTurn:true}]},
];
export const pairedSaveRiderRow=(activity:string)=>PAIRED_SAVE_RIDERS.find(r=>r.activity===activity);
/** Whether this actor's activity against this target can carry the rider at
 * all: owned (and opted into), a class DC, a target with the save that is not
 * immune to the rider's traits. Otherwise the rider leaves are dormant. */
export function pairedSaveRiderPossible(activity:string,actor:Combatant|undefined,target:Combatant|undefined,chosen:boolean):boolean{
 const row=pairedSaveRiderRow(activity);
 return !!row&&!!actor&&!!target&&actor.side==='pc'&&!target.defeated&&row.owns(actor,chosen)&&Number.isSafeInteger(actor.classDC)&&
  Number.isSafeInteger(target.saves?.[row.save])&&!explicitEffectTraitImmunities(target,row.traits).length;
}
/** Whether the finished activity triggers its rider. */
export function pairedSaveRiderOutcome(activity:string,actor:Combatant|undefined,target:Combatant|undefined,chosen:boolean,damaged:number):typeof PAIRED_RIDER_OUTCOMES[number]{
 const row=pairedSaveRiderRow(activity);
 return row&&target&&target.currentHp>0&&pairedSaveRiderPossible(activity,actor,target,chosen)&&damaged>=row.minDamaged?'save-rider':'no-rider';
}
/** Whether a settled result dealt damage to the target, by instance (a child Strike or the activity's combined damage). */
export function dealtDamageTo(events:readonly RuleEvent[],instanceId:string,targetId:string):boolean{
 return events.some(e=>e.type==='damage.after'&&e.instance?.id===instanceId&&e.targetIds[0]===targetId&&Number(e.data.amount)>0);
}
/** The rider's effects, appended to the activity's definition after the Strikes. */
export function pairedSaveRiderEffects(activity:string,actionId:string,producerId:string):EffectDefinition[]{
 const row=pairedSaveRiderRow(activity);
 if(!row)return [];
 const saveId=actionId+':rider-save';
 return [
  {id:saveId,type:'primitive.native-save',scope:'target',when:{effectId:producerId,outcomes:['save-rider']},data:{statistic:row.save,dc:'class-dc',traits:[...row.traits],damaging:false}},
  ...row.conditions.map((c,i)=>({id:actionId+':rider-condition:'+i,type:'primitive.native-condition',scope:'target' as const,when:{effectId:saveId,outcomes:[...c.outcomes]},
   data:{recipient:'recipient',conditionId:c.conditionId,name:c.name,value:c.value,...(c.untilEndOfOriginsNextTurn?{duration:{kind:'next-turn-boundary',subject:'origin',boundary:'end'}}:{})} as Record<string,Json>})),
 ];
}
const riderFor=(source:RuleSource)=>PAIRED_SAVE_RIDERS.find(r=>'activity:'+r.activity===source.id);
/** Leaf authority: the activity's own source and statistic, the rider's
 * owner on their turn, a living target. For actors who cannot carry the rider
 * the leaves are dormant (the activity's possibleOutcomes), not refused. */
export function pairedSaveRiderEligible(state:readonly Combatant[],originId:string,targetId:string,source:RuleSource,g?:StrikeGeometry):boolean{
 const row=riderFor(source),a=state.find(c=>c.id===originId),t=state.find(c=>c.id===targetId);
 return !!row&&!!g&&!!a&&!!t&&g.turnOwnerId===a.id&&a.id!==t.id&&!t.defeated&&row.owns(a,true)&&Number.isSafeInteger(a.classDC);
}
export function pairedSaveRiderAuthority(state:readonly Combatant[],origin:Combatant,target:Combatant,source:RuleSource,statistic:string,g?:StrikeGeometry){
 const row=riderFor(source);
 if(!row||!g||statistic!==row.save||!pairedSaveRiderEligible(state,origin.id,target.id,source,g))return;
 return {ordinaryRollAuthorized:true as const,dc:origin.classDC!,adjustments:{effectClock:combatEffectClock(state,g)}};
}
export const isPairedSaveRiderSource=(source:RuleSource)=>!!riderFor(source);
