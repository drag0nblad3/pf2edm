/** Shared declarative graph shape used by offline source compilation and
 * the existing native resolver. It does not prove legal targeting, source
 * acquisition, supported member types, costs, or reaction timing.
 * Receipt mutation type is bound by the native owner, not content data.
 * @param {{gateId?:string,applyId?:string,applicationSuffix?:string}} [options]
 * @returns {import('../core/contracts').EffectDefinition[]}
 */
export function buildRecipientEffectPlan({gateId='recipient',applyId='apply',applicationSuffix='effect'}={}){
 if(![gateId,applyId,applicationSuffix].every(id=>typeof id==='string'&&/^[a-z][a-z0-9-]*$/.test(id))||gateId===applyId)
  throw Error('Invalid recipient composition identity');
 return [
  {id:gateId,type:'recipient.eligibility',data:{}},
  {id:applyId,type:'recipient.compiled-effect',data:{applicationSuffix},when:{effectId:gateId,outcomes:['eligible']}}
 ];
}
