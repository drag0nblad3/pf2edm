// Parameterized save declarations and event-bound retries. No automatic
// re-roll/expiration until exact owning effect and check authority are bound.
const op=(primitive,input)=>({primitive,input});
const result=(family,steps,requires=[])=>({family,steps,requires});
const save='Fortitude|Reflex|Will';
const amount='(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\\+[0-9]{1,4})?|[1-9][0-9]{0,3})';
const damage='acid|bleed|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|slashing|sonic|spirit|vitality|void|positive|negative';
export function saveEventProse(body,scope){
 let m;
 if((m=new RegExp('^(The target|The creature|Each creature|Each target) must attempt a (basic )?('+save+') save\\.$').exec(body))){
  const many=m[1].startsWith('Each');
  return result('recipient-save-request',[op('check.roll',{kind:'save',statistic:m[3].toLowerCase(),actor:many?'each-recipient':'recipient',basic:!!m[2],dcBinding:'requires-review'})],['check.dc','check.degree',...(many?['composition.target-fanout']:[])]);
 }
 if((m=new RegExp('^(The target|The creature) can attempt (?:a new|another) (?:('+save+') )?save at the (start|end) of its (next turn|turn|turns)\\.$').exec(body))){
  return result('save-retry-event',[op('composition.event-trigger',{event:'turn-'+m[3],actor:'recipient',occurrence:m[4]==='next turn'?'next':'each-matching',optional:true,then:[op('check.roll',{kind:'save',statistic:m[2]?.toLowerCase()??null,checkBinding:'owning-effect-original-save-review',actor:'recipient'})]})],['check.roll','check.dc','check.degree','composition.target-history','composition.instance-state']);
 }
 // Explicit retry cadence and success termination are one event-owned composition.
 if((m=new RegExp('^(The target|The creature) can attempt (?:a new|another) (?:('+save+') )?save at the (start|end) of each of its turns, ending the (spell|effect) on a success\\.$').exec(body))){
  return result('periodic-save-until-success',[op('composition.event-trigger',{event:'turn-'+m[3],actor:'recipient',occurrence:'each-matching',optional:true,then:[op('check.roll',{kind:'save',statistic:m[2]?.toLowerCase()??null,checkBinding:'owning-effect-original-save-review',actor:'recipient'}),op('composition.branch',{on:'retry-save-degree',when:{degreeAtLeast:'success'},then:[op('effect.duration',{policy:'end-owning-effect'})]})]})],['check.dc','check.degree','composition.instance-state','composition.sequence','composition.predicate','effect.duration']);
 }
 if((m=new RegExp('^(The target|The creature|Each creature) must attempt a (basic )?('+save+') save at the (start|end) of (?:its|their) turn\\.$').exec(body))){
  const actor=m[1]==='Each creature'?'each-recipient':'recipient';
  return result('turn-boundary-save',[op('composition.event-trigger',{event:'turn-'+m[4],actor,occurrence:'each-matching',then:[op('check.roll',{kind:'save',statistic:m[3].toLowerCase(),actor,basic:!!m[2],dcBinding:'requires-review'})]})],['check.dc','check.degree','composition.instance-state',...(actor==='each-recipient'?['composition.target-fanout']:[])]);
 }
 if((m=/^(?:On a success|If the target succeeds at (?:the|its) save), the (spell|effect) ends\.$/.exec(body)))return result('successful-save-expiry',[op('composition.event-trigger',{event:'post-check',actor:'recipient',checkBinding:'owning-effect-save-review',when:{degreeAtLeast:'success'},policy:'end-owning-effect'})],['check.degree','effect.duration','composition.instance-state','composition.predicate']);
 if((m=/^(Regardless of the result of the saving throw, )?(The target|The creature|the target|the creature) is temporarily immune to this (spell|ability|effect) for ([1-9][0-9]{0,3}) (rounds?|minutes?|hours?|days?)\.$/.exec(body))){
  return result('source-immunity-window',[op('composition.immunity-window',{recipient:'recipient',sourceBinding:'owning-'+m[3],duration:{value:Number(m[4]),unit:m[5]},outcomePolicy:m[1]?'all-degrees':'current-scope-review'})],['composition.instance-state','effect.duration',...(m[1]?['check.degree']:[])]);
 }
 if((m=/^A creature that succeeds (?:at (?:the|its) save )?is temporarily immune for ([1-9][0-9]{0,3}) (rounds?|minutes?|hours?|days?)\.$/.exec(body))){
  return result('success-immunity-window',[op('composition.branch',{on:'recipient-save-degree',when:{degreeAtLeast:'success'},then:[op('composition.immunity-window',{recipient:'recipient',sourceBinding:'owning-source-review',duration:{value:Number(m[1]),unit:m[2]}})]})],['check.degree','composition.immunity-window','composition.instance-state','effect.duration']);
 }
 if((m=new RegExp('^(The target|The creature|Each creature) takes ('+amount+') ('+damage+') damage \\(basic ('+save+') save\\)\\.$').exec(body))){
  const actor=m[1]==='Each creature'?'each-recipient':'recipient';
  return result('basic-save-damage',[op('check.roll',{kind:'save',statistic:m[4].toLowerCase(),actor,basic:true,dcBinding:'requires-review'}),op('damage.combat-application',{recipient:actor,formula:m[2],type:m[3],multiplierBinding:'basic-save-degree'})],['check.dc','check.degree','damage.basic-save','composition.value-binding','composition.sequence',...(actor==='each-recipient'?['composition.target-fanout']:[])]);
 }
 // Keep recurring damage inside its event; never treat it as initial damage.
 if((m=new RegExp('^(The target|The creature|Each creature) takes ('+amount+') ('+damage+') damage at the (start|end) of each of its turns\\.$').exec(body))){
  const actor=m[1]==='Each creature'?'each-recipient':'recipient';
  return result('turn-boundary-damage',[op('composition.event-trigger',{event:'turn-'+m[4],actor,occurrence:'each-matching',then:[op('damage.combat-application',{recipient:actor,formula:m[2],type:m[3]})]})],['composition.instance-state','composition.value-binding','damage.combat-application',...(actor==='each-recipient'?['composition.target-fanout']:[])]);
 }
 if((m=new RegExp('^(The target|The creature) takes ('+amount+') ('+damage+') damage at the (start|end) of its next turn\\.$').exec(body))){
  return result('next-turn-damage',[op('composition.event-trigger',{event:'turn-'+m[4],actor:'recipient',occurrence:'next',then:[op('damage.combat-application',{recipient:'recipient',formula:m[2],type:m[3]})]})],['composition.instance-state','composition.value-binding','damage.combat-application']);
 }
 if((m=/^(The target|The creature) must succeed at a (Fortitude|Reflex|Will) save or the (spell|effect) ends\.$/.exec(body))){
  // Unusual inverse policy: preserve exactly, don't reverse based on custom.
  return result('failed-save-expiry',[op('check.roll',{kind:'save',statistic:m[2].toLowerCase(),actor:'recipient',dcBinding:'requires-review'}),op('composition.branch',{on:'defender-degree',when:{degreeAtMost:'failure'},then:[op('effect.duration',{policy:'end-owning-effect'})]})],['check.dc','check.degree','effect.duration','composition.sequence','composition.instance-state']);
 }
}
