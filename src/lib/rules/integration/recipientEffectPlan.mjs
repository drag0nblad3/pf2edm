/** Shared declarative graph shape used by offline source compilation and
 * the existing native resolver. It does not prove legal targeting, source
 * acquisition, supported member types, costs, or reaction timing.
 * Receipt mutation type is bound by the native owner, not content data.
 * @param {{gateId?:string,applyId?:string,applicationSuffix?:string,scope?:'action'|'target'}} [options]
 * @returns {import('../core/contracts').EffectDefinition[]}
 */
export function buildRecipientEffectPlan({gateId='recipient',applyId='apply',applicationSuffix='effect',scope='action'}={}){
 if(![gateId,applyId,applicationSuffix].every(id=>typeof id==='string'&&/^[a-z][a-z0-9-]*$/.test(id))||gateId===applyId||!['action','target'].includes(scope))
  throw Error('Invalid recipient composition identity');
 const scoped=scope==='target'?{scope:/** @type {'target'} */('target')}:{};
 return [
  {id:gateId,type:'recipient.eligibility',...scoped,data:{}},
  {id:applyId,type:'recipient.compiled-effect',...scoped,data:{applicationSuffix},when:{effectId:gateId,outcomes:['eligible']}}
 ];
}
