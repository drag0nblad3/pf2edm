// Additional full-clause grammar for repeated spell and ability constructs.
const op=(primitive,input)=>({primitive,input});
const outcome=(family,steps,requires=[])=>({family,steps,requires});
const subjects='The target|The creature|The monster|You';
const actor=s=>s==='You'||s==='The monster'?'origin':'recipient';
const damage='acid|bleed|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|slashing|sonic|spirit|vitality|void|positive|negative|precision';
const formula='(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\\+[0-9]{1,4})?|[1-9][0-9]{0,3})';
const conditions=['Blinded','Clumsy','Confused','Dazzled','Deafened','Doomed','Drained','Enfeebled','Fascinated','Fatigued','Fleeing','Frightened','Grabbed','Hidden','Immobilized','Invisible','Off-Guard','Paralyzed','Prone','Restrained','Sickened','Slowed','Stunned','Stupefied','Unconscious','Undetected','Unnoticed','Wounded'];
const valued=new Set(['Clumsy','Doomed','Drained','Enfeebled','Frightened','Sickened','Slowed','Stunned','Stupefied','Wounded']);
function cond(ref,label,context){
 const link=context.resolveRef(ref),doc=context.getDocument(link.targetId);
 if(!['exact-source','name-review'].includes(link.status)||doc?.type!=='condition'||!conditions.includes(doc.name))return;
 const name=doc.name,display=label??name,number=display.startsWith(name+' ')?display.slice(name.length+1):null;
 if(valued.has(name)?!number||! /^[1-9][0-9]?$/.test(number):display!==name)return;
 return {conditionId:doc.id,name,value:number?Number(number):null,reference:ref,referenceStatus:link.status};
}
export function commonProse(body,scope,context){
 let m;
 // Match explicit frequency metadata (not arbitrary bare "once").
 if(scope.section==='Frequency'&&(m=/^(once|twice|[1-9][0-9]* times) per (round|turn|minute|hour|day|week|month)(?:\.)?$/.exec(body))){
  const count=m[1]==='once'?1:m[1]==='twice'?2:Number(m[1].split(' ')[0]);
  if(Number.isSafeInteger(count)&&count<=100)return outcome('frequency',[op('resource.frequency',{count,period:m[2],owner:'origin'})],['resource.recovery','composition.counter']);
 }
 if(scope.degree&&/^(?:The target|The creature) (?:is unaffected by (?:the spell|the effect|the ability|the presence)|takes no damage)\.$/.test(body)){
  return outcome('explicit-no-effect',[op('composition.branch',{recipient:'recipient',outcome:body.includes('no damage')?'no-damage':'unaffected'})],['check.degree']);
 }
 if((m=new RegExp('^('+subjects+') (?:takes|take) ('+formula+') persistent ('+damage+') damage\\.$').exec(body))||
    (m=new RegExp('^('+subjects+') (?:takes|take) @Damage\\[('+formula+')\\[persistent,('+damage+')\\]\\](?: damage)?\\.$').exec(body))||
    (m=new RegExp('^('+subjects+') (?:takes|take) @Damage\\[('+formula+')\\[('+damage+'),persistent\\]\\](?: damage)?\\.$').exec(body))){
  return outcome('persistent-damage',[op('damage.persistent-apply',{recipient:actor(m[1]),formula:m[2],type:m[3]})],['damage.persistent-tick','damage.persistent-recovery','composition.value-binding','composition.instance-state']);
 }
 if((m=new RegExp('^('+subjects+') (?:is|are|becomes|become) @UUID\\[([^\\]]+)\\](?:\\{([^}]+)\\})?(?: (?:for ([1-9][0-9]{0,2}) (rounds?|minutes?|hours?|days?)|until the (start|end) of (your|its|the target.s|the monster.s) next turn))?\\.$').exec(body))){
  const condition=cond(m[2],m[3],context);if(!condition)return;
  // Do not assume a fixed numeric duration is the same as condition recovery.
  const duration=m[4]?{value:Number(m[4]),unit:m[5]}:m[6]?{boundary:m[6],owner:m[7]==='your'||m[7]==="the monster's"?'origin':m[7]==="the target's"?'recipient':'subject',turn:'next'}:null;
  return outcome('condition-source-candidate',[op('condition.apply',{recipient:actor(m[1]),...condition,duration})],['composition.instance-state',...(duration?['effect.duration']:[]),...(condition.referenceStatus==='name-review'?['composition.source-reference']:[])]);
 }
 if((m=new RegExp('^('+subjects+') (?:gains|gain|takes|take) a ([+−–-]?[1-9][0-9]?) (status|circumstance|item) (bonus|penalty) to (AC|Perception checks|Fortitude saves|Reflex saves|Will saves|attack rolls|damage rolls|saving throws|skill checks) until the (start|end) of (your|its|the target.s|the monster.s) next turn\\.$').exec(body))){
  const num=Number(m[2].replace(/[−–]/g,'-')),value=m[4]==='penalty'?-Math.abs(num):Math.abs(num);
  if(m[2].startsWith('+')&&m[4]==='penalty'||num<0&&m[4]==='bonus')return;
  return outcome('turn-boundary-modifier',[op('effect.check-modifier',{recipient:actor(m[1]),value,type:m[3],selector:m[5],duration:{boundary:m[6],owner:m[7]==='your'||m[7]==="the monster's"?'origin':m[7]==="the target's"?'recipient':'subject',turn:'next'}})],['modifier.typed-stacking','composition.instance-state','effect.duration']);
 }
 if((m=/^(The monster|The creature|You) (?:regains|regain) (?:the (given|listed) number of|([1-9][0-9]{0,3})) Hit Points each round at the beginning of (?:its|your) turn\.$/.exec(body))){
  return outcome('periodic-healing',[op('composition.event-trigger',{event:'turn-start',actor:actor(m[1]),occurrence:'each-matching',then:[op('vitality.healing',{recipient:actor(m[1]),...(m[2]?{valueBinding:'source-instance-listed-value'}:{formula:m[3]})})]})],['composition.sequence','composition.value-binding','composition.instance-state']);
 }
 if((m=/^(?:A monster with this ability|This monster) regains the (given|listed) number of Hit Points each round at the beginning of its turn\.$/.exec(body))){
  return outcome('periodic-healing',[op('composition.event-trigger',{event:'turn-start',actor:'origin',occurrence:'each-matching',then:[op('vitality.healing',{recipient:'origin',valueBinding:'source-instance-listed-value'})]})],['composition.sequence','composition.value-binding','composition.instance-state']);
 }
 if((m=/^(?:The monster|You) (?:makes|make|attempts|attempt) (a melee|a ranged|a) Strike(?: against (the triggering creature|the target))?\.$/.exec(body))){
  return outcome('strike-request',[op('action.subordinate',{actor:'origin',action:'strike',attackKind:m[1]==='a'?'unspecified':m[1].slice(2),recipient:m[2]==='the triggering creature'?'triggering-creature':m[2]?'recipient':null,costBinding:'requires-review'})],['action.strike','composition.target-eligibility']);
 }
 if((m=/^(The target|The creature) must attempt a (Fortitude|Reflex|Will) save or (?:become|be) @UUID\[([^\]]+)\](?:\{([^}]+)\})?\.$/.exec(body))){
  const condition=cond(m[3],m[4],context);if(!condition)return;
  return outcome('save-or-condition',[op('check.roll',{kind:'save',statistic:m[2].toLowerCase(),actor:'recipient',dcBinding:'requires-review'}),op('composition.branch',{on:'defender-degree',branches:{criticalSuccess:[],success:[],failure:[op('condition.apply',{recipient:'recipient',...condition})],criticalFailure:[op('condition.apply',{recipient:'recipient',...condition})]}})],['check.dc','check.degree','condition.apply','composition.sequence','composition.instance-state','composition.source-reference']);
 }
}
