import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';
import {equalJson,isJson} from '../core/predicates';

type Trigger={mode:'enter';count:number}|{mode:'dwell';count:number;radiusFt:number;seconds:number;eligible:'living'};
type Turn={initiativeModifier:number;actions:number}&({actionPolicy:'swept-area';distanceFt:number}|{actionPolicy:'prior-outcome-emitter'});
type Objective={required:number;criticalSuccess:2;budgetReduction:0|1};
export interface EnvironmentalRoutineReview {trigger:Trigger;turn:Turn;disable:Objective}
/** Source review supplies the policy; compiler normalizes it. The existing
 * campaign owner still controls real movement, clock, dice, action payment,
 * and receipts. These declarations cannot authorize arbitrary action calls. */
export function compileEnvironmentalRoutine(review:EnvironmentalRoutineReview,sourceId:string,candidate?:unknown){
 if(!sourceId)return;
 const steps=[
  {primitive:'composition.area-trigger',input:review.trigger},
  {primitive:'composition.environmental-turn',input:review.turn},
  {primitive:'composition.disable-objective',input:review.disable},
 ];
 if(candidate!==undefined&&(!isJson(candidate)||!isJson(steps)||!equalJson(candidate,steps)))return;
 const plan=compilePrimitiveSteps(steps,{namespace:sourceId+':routine'});
 if(plan.status!=='compiled-unbound'||plan.issues.length||plan.operations.length||plan.schedules.length||plan.declarations.length!==3)return;
 const [trigger,turn,disable]=plan.declarations;
 if(trigger.type!=='area-trigger'||turn.type!=='environmental-turn'||disable.type!=='disable-objective')return;
 const bound={trigger:trigger.data,turn:turn.data,disable:disable.data};
 if(!isJson(bound)||!isJson(review)||!equalJson(bound,review))return;
 return {steps,plan,policy:bound as unknown as EnvironmentalRoutineReview};
}
