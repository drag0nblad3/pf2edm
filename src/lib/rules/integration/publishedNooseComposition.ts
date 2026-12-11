import {isRecord} from '../core/predicates';
import {compileEnvironmentalRestraint} from './environmentalRestraint';
import {validEnvironmentalStrike} from './environmentalStrike';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';
/** Complete immediate reaction grammar; placement and trigger authority are
 * not inferred. Recurring damage belongs to the exact resulting hold. */
export function compilePublishedNooseComposition(sourceId:string,record:unknown){
 const hold=compileEnvironmentalRestraint(sourceId,record);
 if(!hold||!isRecord(record)||!Array.isArray(record.items))return;
 const strike=record.items.find(i=>isRecord(i)&&i.id===hold.strikeId);
 if(!isRecord(strike)||!isRecord(strike.system))return;
 const w=strike.system;
 if(!isRecord(w.bonus)||typeof w.bonus.value!=='number'||!isRecord(w.damageRolls)||Object.keys(w.damageRolls).length!==1||!isRecord(w.traits)||!Array.isArray(w.traits.value)||w.traits.value.length!==1||typeof w.traits.value[0]!=='string'||!/^deadly-d(?:4|6|8|10|12)$/.test(w.traits.value[0]))return;
 const packet=Object.values(w.damageRolls)[0];
 if(!isRecord(packet)||typeof packet.damage!=='string'||typeof packet.damageType!=='string')return;
 const profile={strikeId:hold.strikeId,bonus:w.bonus.value,formula:packet.damage,damageType:packet.damageType,deadlyDie:Number(w.traits.value[0].slice(8))};
 if(!validEnvironmentalStrike(profile))return;
 const grant={primitive:'condition.environmental-hold',input:{recipient:'recipient',strikeId:hold.strikeId,escapeDC:hold.escapeDC,suspension:'board-owned'}};
 const steps=[{primitive:'attack.environmental-strike',result:'strike-degree',input:{recipient:'recipient',...profile}},{primitive:'composition.branch',input:{on:'strike-degree',branches:{criticalFailure:[],failure:[],success:[grant],criticalSuccess:[grant]}}}];
 const plan=compilePrimitiveSteps(steps,{namespace:sourceId+':hold'});
 if(plan.status!=='compiled-unbound'||plan.issues.length)return;
 return {sourceId,hold,profile,steps,plan,fullHazardExecutable:false as const};
}
