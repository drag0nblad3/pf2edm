import type {DegreeOfSuccess,SaveKey} from '../../../types/pf2e';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';

export interface EnvironmentalSaveProfile {
 sourceId:string;spellSourceId?:string;save:SaveKey;dc:number;formula:string;damageType:string;
 traits:readonly string[];magical:boolean;
 rows:Readonly<Record<DegreeOfSuccess,{multiplier:0|.5|1|2;persistent?:{formula:string;type:string};increase?:{name:string;amount:number|string}}>>;
}
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
/** Convert a reviewed fixed-DC environmental effect into the existing
 * composition compiler's input. This is a compiler frontend, not a second
 * interpreter or activation owner. Geometry, reactions, immunity, grouped
 * settlement and source ownership still need native binding.
 */
export function compileEnvironmentalSaveProfile(profile:EnvironmentalSaveProfile){
 const {sourceId,spellSourceId,traits,magical,save,dc,formula,damageType,rows}=profile;
 const branches=Object.fromEntries(degrees.map(degree=>{
  const row=rows[degree],body:Record<string,unknown>[]=[];
  if(row.multiplier!==0)body.push({primitive:'damage.combat-application',using:'environment-amount',input:{recipient:'recipient',type:damageType,multiplier:row.multiplier,valueBinding:'prior-shared-roll'}});
  if(row.persistent)body.push({primitive:'damage.persistent-apply',input:{recipient:'recipient',...row.persistent}});
  if(row.increase)body.push({primitive:'condition.increase',input:{recipient:'recipient',...row.increase}});
  return [degree,body];
 }));
 const steps=[
  {primitive:'composition.environmental-origin',input:{sourceId,traits:[...traits],magical,...(spellSourceId?{spellSourceId}:{})}},
  {primitive:'check.roll',result:'environment-amount',input:{kind:'amount',actor:'origin',formula,rollPolicy:'shared-action'}},
  {primitive:'check.roll',result:'environment-save',input:{kind:'save',statistic:save,actor:'recipient',dc}},
  {primitive:'composition.branch',input:{on:'environment-save',branches}},
 ];
 return {steps,plan:compilePrimitiveSteps(steps,{namespace:sourceId+':environmental-save'})};
}
