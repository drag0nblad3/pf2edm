import type {DegreeOfSuccess,SaveKey} from '../../../types/pf2e';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';

export type EnvironmentalConditionGrant={name:'Frightened';value:number}|{name:'Fleeing';durationRounds:number};
export interface EnvironmentalSaveProfile {
 sourceId:string;spellSourceId?:string;save:SaveKey;dc:number;formula:string;damageType:string;
 traits:readonly string[];magical:boolean;extraPackets?:readonly {formula:string;type:string}[];
 rows:Readonly<Record<DegreeOfSuccess,{multiplier:0|.5|1|2;persistent?:{formula:string;type:string};increase?:{name:string;amount:number|string};prone?:true;conditions?:readonly EnvironmentalConditionGrant[]}>>;
}
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
/** Convert a reviewed fixed-DC environmental effect into the existing
 * composition compiler's input. This is a compiler frontend, not a second
 * interpreter or activation owner. Geometry, reactions, immunity, grouped
 * settlement and source ownership still need native binding.
 */
export function compileEnvironmentalSaveProfile(profile:EnvironmentalSaveProfile){
 const {sourceId,spellSourceId,traits,magical,save,dc,formula,damageType,rows}=profile;
 const packets=[{formula,type:damageType},...(profile.extraPackets??[])];
 const branches=Object.fromEntries(degrees.map(degree=>{
  const row=rows[degree],body:Record<string,unknown>[]=[];
  if(row.multiplier!==0)for(const [index,packet] of packets.entries())body.push({primitive:'damage.combat-application',using:'environment-amount-'+index,input:{recipient:'recipient',type:packet.type,multiplier:row.multiplier,valueBinding:'prior-shared-roll'}});
  if(row.persistent)body.push({primitive:'damage.persistent-apply',input:{recipient:'recipient',...row.persistent}});
  if(row.increase)body.push({primitive:'condition.increase',input:{recipient:'recipient',...row.increase}});
  if(row.prone)body.push({primitive:'condition.apply',input:{recipient:'recipient',conditionId:'prone',name:'Prone',value:null}});
  for(const grant of row.conditions??[])body.push({primitive:'condition.apply',input:{recipient:'recipient',conditionId:grant.name.toLowerCase(),name:grant.name,value:grant.name==='Frightened'?grant.value:null,...(grant.name==='Fleeing'?{duration:{value:grant.durationRounds,unit:'round'}}:{})}});
  return [degree,body];
 }));
 const steps=[
  {primitive:'composition.environmental-origin',input:{sourceId,traits:[...traits],magical,...(spellSourceId?{spellSourceId}:{})}},
  ...packets.map((packet,index)=>({primitive:'check.roll',result:'environment-amount-'+index,input:{kind:'amount',actor:'origin',formula:packet.formula,rollPolicy:'shared-action'}})),
  {primitive:'check.roll',result:'environment-save',input:{kind:'save',statistic:save,actor:'recipient',dc}},
  {primitive:'composition.branch',input:{on:'environment-save',branches}},
 ];
 return {steps,plan:compilePrimitiveSteps(steps,{namespace:sourceId+':environmental-save'})};
}
