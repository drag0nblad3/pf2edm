import {isRecord,isNonemptyString} from '../core/predicates';
import {isReviewedAmountFormula} from './reviewedPrimitiveValues';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';

const pattern=/^<p><strong>Trigger<\/strong> A creature steps on the unstable ground\.<\/p>\s*<hr \/>\s*<p><strong>Effect<\/strong> Rocks tumble and slip beneath its feet\. The triggering creature must attempt a @Check\[reflex\|dc:(\d+)\|traits:damaging-effect\] save as they tumble against the rocks, which deal @Damage\[\((\d+d\d+\+\d+)\)\[bludgeoning\]\] damage\.<\/p>\s*<hr \/>\s*<p><strong>Critical Success<\/strong> The creature takes no damage\.<\/p>\s*<p><strong>Success<\/strong> The creature takes half damage and falls prone in its space\.<\/p>\s*<p><strong>Failure<\/strong> The creature takes full damage, falls prone in its space, and tumbles down to the bottom of the slope\.<\/p>\s*<p><strong>Critical Failure<\/strong> As failure, but double damage\.<\/p>$/;
/** Complete immediate clause grammar, not a source-name switch. A board
 * owner must supply the reviewed slope endpoint and all trigger/response
 * authority. Detection, disabling and placement are separate obligations. */
export function compilePublishedSlopeHazard(sourceId:string,record:unknown){
 if(!isRecord(record)||record.id!==sourceId||!sourceId.startsWith('hazards:')||record.type!=='hazard'||!isRecord(record.system)||!isRecord(record.system.details)||
 record.system.details.isComplex!==false||record.system.details.routine!==''||record.system.details.reset!==''||!Array.isArray(record.items)||record.items.length!==1)return;
 const item=record.items[0];
 if(!isRecord(item)||item.type!=='action'||!isNonemptyString(item.id)||!item.id.startsWith(sourceId+'/item:')||!isRecord(item.system)||!isRecord(item.system.actionType)||item.system.actionType.value!=='reaction'||
 !Array.isArray(item.system.rules)||item.system.rules.length||!isRecord(item.system.description)||typeof item.system.description.value!=='string')return;
 const match=pattern.exec(item.system.description.value);
 if(!match||!Number.isSafeInteger(Number(match[1]))||Number(match[1])<=0||!isReviewedAmountFormula(match[2]))return;
 const dc=Number(match[1]),formula=match[2];
 const prone={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'prone',name:'Prone',value:null}};
 const movement={primitive:'movement.forced',input:{recipient:'recipient',pathBinding:'source-reviewed-route',endpoint:'slope-bottom'}};
 const branch=(multiplier:number,move:boolean)=>[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:'bludgeoning'}],multiplier,rounding:'per-type'}},prone,...(move?[movement]:[])];
 const steps=[{primitive:'check.roll',result:'slope-save',input:{kind:'save',statistic:'reflex',actor:'recipient',dc}},
 {primitive:'composition.branch',input:{on:'slope-save',branches:{criticalSuccess:[],success:branch(.5,false),failure:branch(1,true),criticalFailure:branch(2,true)}}}];
 const plan=compilePrimitiveSteps(steps,{namespace:sourceId+':slope'});
 if(plan.status!=='compiled-unbound'||plan.issues.length)return;
 return {sourceId,triggerId:item.id,trigger:'unstable-ground-entry' as const,endpoint:'slope-bottom' as const,dc,steps,plan,fullHazardExecutable:false as const};
}
