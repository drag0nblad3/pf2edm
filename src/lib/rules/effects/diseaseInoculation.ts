import type {ConditionInstance} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
export const INOCULATION_SOURCE='feats:sMCpihnBEpx18GBD';
const WEEK_SECONDS=7*86400;
/** Durable recipient-owned marker, not disease immunity or a global save bonus. */
export function isDiseaseInoculation(c:ConditionInstance):boolean{
 return c.name==='Disease Inoculation'&&c.sourceId===INOCULATION_SOURCE&&!!c.applicationId&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.value===undefined&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
}
export function grantDiseaseInoculation(conditions:readonly ConditionInstance[],definitionId:string,nowSeconds:number):ConditionInstance[]{
 const expiresAtSeconds=nowSeconds+WEEK_SECONDS;
 if(!definitionId||!Number.isSafeInteger(nowSeconds)||nowSeconds<0||!Number.isSafeInteger(expiresAtSeconds))throw Error('Invalid disease inoculation grant');
 return [...conditions.filter(c=>!(isDiseaseInoculation(c)&&c.applicationId===definitionId)),{name:'Disease Inoculation',sourceId:INOCULATION_SOURCE,applicationId:definitionId,expiresAtSeconds}];
}
export function diseaseInoculationModifiers(conditions:readonly ConditionInstance[],definitionId:string,nowSeconds:number):NumericModifier[]{
 return Number.isSafeInteger(nowSeconds)&&nowSeconds>=0&&conditions.some(c=>isDiseaseInoculation(c)&&c.applicationId===definitionId&&c.expiresAtSeconds!>nowSeconds)?[{source:INOCULATION_SOURCE,type:'circumstance',value:2}]:[];
}
