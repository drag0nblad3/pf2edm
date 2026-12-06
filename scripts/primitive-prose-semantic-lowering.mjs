// Lower semantic nodes into the review-only primitive IR.
const op=(primitive,input)=>({primitive,input});
const unique=xs=>[...new Set(xs)].sort();
export function lowerNode(n){
 if(n.kind==='existing-atom')return n.translation;
 if(n.kind==='action-trigger'){
  const child=lowerNode(n.child);
  return {steps:[op('composition.event-trigger',{event:'hostile-action',actor:n.actor,...(n.against?{against:n.against}:{}),triggerBinding:'requires-review',then:child.steps})],requires:unique(['composition.instance-state','composition.predicate','composition.event-trigger',...child.requires])};
 }
 if(n.kind==='action-policy')return {steps:[op('composition.action-restriction',{actor:n.actor,policy:n.policy,predicate:n.predicate,...(n.against?{against:n.against}:{}),...(n.duration?{duration:n.duration}:{durationBinding:n.durationBinding}),...(n.policy==='prohibit'?{}:{permissionBinding:'source-scope-and-action-cost-review'})})],requires:['composition.instance-state','composition.predicate','effect.duration','resource.cost']};
 if(n.kind==='all-degrees'){
  const child=lowerNode(n.child);
  return {steps:[op('composition.branch',{on:'owning-check-degree-review',when:{anyDegree:['criticalSuccess','success','failure','criticalFailure']},then:child.steps})],requires:unique(['check.degree','composition.predicate','composition.source-reference',...child.requires])};
 }
 if(n.steps&&n.requires)return {steps:n.steps,requires:n.requires};
 if(n.kind==='packet-multiplier')return {steps:[op('damage.combat-application',{recipient:n.actor,multiplier:n.multiplier,damageBinding:'owning-initial-packet-review'}),op('damage.persistent-apply',{recipient:n.actor,multiplier:n.multiplier,damageBinding:'owning-persistent-packet-review'})],requires:['composition.value-binding','composition.sequence','composition.instance-state','damage.persistent-tick','damage.persistent-recovery','check.degree']};
 if(n.kind==='end-persistent-packet')return {steps:[op('effect.duration',{policy:'end-associated-persistent-damage',packetBinding:'owning-persistent-packet-review'})],requires:['damage.persistent-apply','composition.instance-state','composition.value-binding']};
 if(n.kind==='recovery-event'){
  const children=n.children.map(lowerNode);
  return {steps:[op('composition.event-trigger',{event:'condition-recovery',actor:n.actor,condition:n.condition,occurrence:'first-matching',then:children.flatMap(c=>c.steps)})],requires:unique(['composition.instance-state','composition.event-trigger','composition.sequence','effect.duration',...children.flatMap(c=>c.requires)])};
 }
 if(n.kind==='expiry')return {steps:[op('effect.duration',{policy:'end-owning-effect',...(n.delay?{after:n.delay}:{})})],requires:['composition.instance-state']};
 if(n.kind==='conditional'){
  const child=lowerNode(n.child);
  return {steps:[op('composition.branch',{when:n.unless?{not:n.predicate}:n.predicate,then:child.steps})],requires:unique(['composition.predicate','composition.branch',...child.requires])};
 }
 if(n.kind==='conjunction'){
  const children=n.children.map(lowerNode);
  return {steps:children.flatMap(c=>c.steps),requires:unique(['composition.sequence',...children.flatMap(c=>c.requires)])};
 }
 if(n.kind==='damage'||n.kind==='healing'){
  const primitive=n.kind==='healing'?'vitality.healing':n.persistent?'damage.persistent-apply':'damage.combat-application';
  const steps=[op(primitive,{recipient:n.actor,...(n.formulaBinding?{formulaBinding:n.formulaBinding,...(n.amountSource?{amountSource:n.amountSource}:{})}:{formula:n.formula}),...(n.damageType?{type:n.damageType}:{})})];
  const requires=['composition.value-binding',...(n.actor==='each-recipient'?['composition.target-fanout']:[]),...(n.persistent?['damage.persistent-tick','damage.persistent-recovery','composition.instance-state']:[])];
  if(n.event)return {steps:[op('composition.event-trigger',{event:n.event.event,actor:n.actor,occurrence:n.event.occurrence,then:steps})],requires:unique([...requires,'composition.instance-state'])};
  return {steps,requires};
 }
 if(n.kind==='condition'){
  const {conditionId,name,value,duration,durationBinding}=n;
  return {steps:[op('condition.apply',{recipient:n.actor,conditionId,name,value,duration,...(durationBinding?{durationBinding}:{})})],requires:['composition.instance-state',...(duration||durationBinding?['effect.duration']:[]),...(n.actor==='each-recipient'?['composition.target-fanout']:[])]};
 }
 if(n.kind==='modifier'){
  const {value,type,selector,predicate,duration,durationBinding}=n;
  return {steps:[op('effect.check-modifier',{recipient:n.actor,value,type,selector,duration,...(predicate?{predicate}:{}),...(durationBinding?{durationBinding}:{})})],requires:['modifier.typed-stacking','composition.instance-state',...(predicate?['composition.predicate']:[]),...(duration||durationBinding?['effect.duration']:[]),...(n.actor==='each-recipient'?['composition.target-fanout']:[])]};
 }
 if(n.kind==='rank-duration')return {steps:[op('composition.rank-mode',{heading:n.heading,kind:'patch',duration:n.duration})],requires:['effect.duration','composition.instance-state']};
 if(n.kind==='conditional-counteract')return {steps:[op('composition.branch',{when:{selectedAffliction:{anyTraits:n.traits}},then:[op('effect.counteract',{actor:'origin',recipient:'selected-affliction',rankBinding:'owning-source-review',dcBinding:'selected-affliction-review'})]})],requires:['composition.predicate','composition.choice','check.roll','check.dc','check.degree','composition.value-binding']};
 if(n.kind==='reaction-restriction')return {steps:[op('composition.action-restriction',{actor:n.actor,policy:'prohibit',predicate:{actionCost:'reaction'},...(n.duration?{duration:n.duration}:{durationBinding:'owning-effect-review'})})],requires:['composition.instance-state','composition.predicate','effect.duration']};
 if(n.kind==='save'){
  const input={kind:'save',statistic:n.statistic,actor:n.actor,basic:n.basic,optional:n.mode==='optional',...(n.retry?{checkBinding:'owning-effect-original-save-review'}:{dcBinding:'requires-review'})};
  const steps=[op('check.roll',input)];
  const requires=['check.dc','check.degree',...(n.actor==='each-recipient'?['composition.target-fanout']:[])];
  if(n.outcome){steps.push(op('composition.branch',{on:'retry-save-degree',when:{degreeAtLeast:'success'},then:[op('effect.duration',{policy:'end-owning-effect'})]}));requires.push('composition.predicate','effect.duration','composition.sequence');}
  if(n.event){requires.push('composition.instance-state');return {steps:[op('composition.event-trigger',{event:n.event.event,actor:n.actor,occurrence:n.event.occurrence,optional:n.mode==='optional',then:steps})],requires};}
  return {steps,requires};
 }
}
