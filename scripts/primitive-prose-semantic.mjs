// Semantic clause parser: independent subject, modality, operation, timing,
// and outcome slots. Full consumption required; no unknown suffix discarded.
// This is an offline review IR, never an executable runtime instruction.
import {sentenceSpans} from './primitive-prose-fragments.mjs';
import {descriptiveLead,descriptiveSentence} from './primitive-prose-classification.mjs';
import {lifecycleAtom} from './primitive-prose-semantic-lifecycle.mjs';
import {referenceAtom} from './primitive-prose-semantic-references.mjs';
import {policyAtom} from './primitive-prose-semantic-policies.mjs';
const op=(primitive,input)=>({primitive,input});
const unique=xs=>[...new Set(xs)].sort();
const actors={'the target':'recipient','the creature':'recipient','each creature':'each-recipient','each target':'each-recipient','you':'origin','the monster':'origin'};
const units='rounds?|minutes?|hours?|days?|weeks?';
const knownNarrative=new Set([
 'The target is overtaken with uncontrollable laughter.',
 'The target is plagued with uncontrollable laughter.',
 'You plant fear in the target.',
 'To the target, your words are honey and your visage seems bathed in a dreamy haze.',
 "You grace the target's mind, boosting its mental defenses and healing its wounds."
]);
function subject(text,prior){
 const m=/^(the target|the creature|each creature|each target|the monster|you|it|they)\s+/i.exec(text);
 if(!m)return {actor:null,rest:text};
 const word=m[1].toLowerCase(),actor=actors[word]??(word==='it'&&prior==='recipient'?prior:word==='they'&&prior==='each-recipient'?prior:null);
 return {actor,rest:text.slice(m[0].length),subject:m[1]};
}
function timing(text){
 const m=/ at the (start|beginning|end) of (each of its turns|its next turn|its turn|each of their turns|their next turn|their turn)$/.exec(text);
 if(!m)return {rest:text,event:null};
 return {rest:text.slice(0,m.index),event:{event:m[1]==='end'?'turn-end':'turn-start',occurrence:m[2].includes('next')?'next':'each-matching',ownerWord:m[2]}};
}
function modality(text){
 const m=/^(must|can|may) (.+)$/.exec(text);
 return m?{mode:m[1]==='must'?'required':'optional',rest:m[2]}:{mode:'declared',rest:text};
}
function saveOperation(text){
 const m=/^(?:attempts?|makes?|rolls?) (a new|another|a|an) (basic )?(Fortitude|Reflex|Will) (save|saving throw)$/i.exec(text);
 if(!m)return null;
 return {kind:'save',statistic:m[3].toLowerCase(),basic:!!m[2],retry:['a new','another'].includes(m[1].toLowerCase())};
}
// Shared lexical operations. Qualifiers are parsed separately from the
// operation and never discarded. Keep formulas literal for later binding.
const quantity='(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\\s*[+-]\\s*[0-9]{1,4})?|[0-9]{1,4})';
const damageTypes='acid|bleed|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|precision|slashing|sonic|spirit|vitality|void|positive|negative|good|evil|lawful|chaotic';
function numericOperation(text){
 let m;
 if((m=new RegExp('^(?:takes?|suffers?) ('+quantity+') (persistent )?('+damageTypes+') damage$','i').exec(text)))
  return {kind:'damage',formula:m[1].replace(/\s/g,''),persistent:!!m[2],damageType:m[3].toLowerCase()};
 if((m=new RegExp('^(?:regains?|recovers?) ('+quantity+') (?:Hit Points|HP)$','i').exec(text)))
  return {kind:'healing',formula:m[1].replace(/\s/g,'')};
 if((m=new RegExp('^(?:takes?|suffers?) (that amount of|the same amount of) (persistent )?('+damageTypes+') damage$','i').exec(text)))
  return {kind:'damage',formulaBinding:'preceding-amount-review',persistent:!!m[2],damageType:m[3].toLowerCase()};
 if(/^(?:regains?|recovers?) (?:that amount of|the same amount of) (?:Hit Points|HP)$/i.test(text))
  return {kind:'healing',formulaBinding:'preceding-amount-review'};
 return null;
}
// Modifiers use independent amount, stacking type, selector and duration
// slots. Unknown selectors and predicates must not become global bonuses.
const selectors='AC|Perception checks|Fortitude saves|Reflex saves|Will saves|attack rolls|damage rolls|saving throws|skill checks';
function modifierOperation(text){
 const m=new RegExp('^(?:gains?|takes?|receives?) (?:a |an )?([+−–-]?[1-9][0-9]?) (status|circumstance|item) (bonus|penalty) (?:to|on) ('+selectors+')(?: against (mental|fear|poison|disease) effects)?(?: for ([1-9][0-9]{0,3}) ('+units+')| (for the duration))?$','i').exec(text);
 if(!m)return null;
 const number=Number(m[1].replace(/[−–]/g,'-'));
 if(m[3].toLowerCase()==='bonus'&&number<0||m[3].toLowerCase()==='penalty'&&m[1].startsWith('+'))return null;
 return {kind:'modifier',value:m[3].toLowerCase()==='bonus'?Math.abs(number):-Math.abs(number),type:m[2].toLowerCase(),selector:m[4],predicate:m[5]?{incomingEffectTrait:m[5].toLowerCase()}:null,duration:m[6]?{value:Number(m[6]),unit:m[7]}:null,durationBinding:m[8]?'owning-effect':null};
}
// Exact source identity is required for conditions. The lexical operation
// is independent of the subject, amount and duration.
const valuedConditions=new Set(['Clumsy','Doomed','Drained','Enfeebled','Frightened','Sickened','Slowed','Stunned','Stupefied','Wounded']);
function conditionOperation(text,ctx){
 const m=new RegExp('^(?:is|are|becomes?|gains?) @UUID\\[([^\\]]+)\\](?:\\{([^}]+)\\})?(?: for ([1-9][0-9]{0,3}) ('+units+')| (for the duration))?$').exec(text);
 if(!m)return null;
 const ref=ctx.resolveRef(m[1]),doc=ctx.getDocument(ref.targetId);
 if(ref.status!=='exact-source'||doc?.type!=='condition')return null;
 const label=m[2]??doc.name;
 const value=label.startsWith(doc.name+' ')?label.slice(doc.name.length+1):null;
 if(valuedConditions.has(doc.name)?!value||!/^[1-9][0-9]?$/.test(value):label!==doc.name)return null;
 return {kind:'condition',conditionId:doc.id,name:doc.name,value:value?Number(value):null,duration:m[3]?{value:Number(m[3]),unit:m[4]}:null,durationBinding:m[5]?'owning-effect':null};
}
function conjunctionSplits(text){
 const splits=[];let depth=0;
 for(let i=0;i<text.length;i++){
  if('[{('.includes(text[i]))depth++;
  else if(']})'.includes(text[i]))depth--;
  else if(depth===0){
   const sep=/^(?:, and | and |, )/.exec(text.slice(i));
   if(sep){splits.push([text.slice(0,i),text.slice(i+sep[0].length)]);i+=sep[0].length-1;}
  }
 }
 return splits.length<=8?splits.reverse():[];
}
// A predicate is parsed independently of its consequence. Keep the actor
// and trait subject distinct; negation is explicit rather than inverted
// by string substitution. Unknown predicates remain unresolved.
function traitPredicate(text,prior){
 const m=/^(the target|the creature|it) is (not )?(a |an )?(willing )?(living|undead|construct)(?: creature)?$/i.exec(text);
 if(!m||m[1].toLowerCase()==='it'&&prior!=='recipient'||m[2]&&m[4])return null;
 return {recipient:{trait:m[5].toLowerCase(),...(m[4]?{willing:true}:{})},...(m[2]?{negated:true}:{})};
}
function conditionalParts(body,prior){
 let m=/^(If|Unless) (.+?), (.+)$/.exec(body),test,consequence,unless;
 if(m){test=m[2];consequence=m[3];unless=m[1]==='Unless';}
 else {
  m=/^(.+?) (if|unless) (.+)$/.exec(body);
  if(!m)return null;
  consequence=m[1];test=m[3];unless=m[2]==='unless';
 }
 const predicate=traitPredicate(test,prior??(subject(consequence,null).actor==='recipient'?'recipient':null));
 if(!predicate)return null;
 return {predicate,unless,antecedent:/^(?:If|Unless) (?:the target|the creature) is /i.test(body)?'recipient':prior,consequence:consequence[0].toUpperCase()+consequence.slice(1)};
}
// Duration qualifiers are separate from application and event timing.
// A shared duration on coordinated effects is ambiguous unless the
// source explicitly states that both/all effects share it.
function durationQualifier(text,actor){
 const m=/^(.*?) until the (start|beginning|end) of (your|its|their|the target's|the creature's|the monster's) next turn$/.exec(text);
 if(!m)return null;
 const owner=m[3]==='your'||m[3]==="the monster's"?'origin':m[3]==="the target's"||m[3]==="the creature's"?'recipient':actor;
 if(!owner||m[3]==='their'&&actor!=='each-recipient'||m[3]==='its'&&actor==='each-recipient')return null;
 return {rest:m[1],duration:{boundary:m[2]==='beginning'?'start':m[2],owner,turn:'next'}};
}
// Explicit references to source-owned conditions are resolved before
// constructing recovery triggers. Literal names remain review bindings,
// not guessed UUIDs. A condition disappearing for an unrelated reason
// is not silently treated as a successful recovery check.
function recoveryEvent(body,ctx){
 const m=/^(?:If|When) (the target|the creature) recovers from being (@UUID\[[^\]]+\](?:\{[^}]+\})?|[A-Z][A-Za-z-]+), (.+)$/.exec(body);
 if(!m)return null;
 const token=/^@UUID\[([^\]]+)\](?:\{([^}]+)\})?$/.exec(m[2]);
 let condition;
 if(token){
  const ref=ctx.resolveRef(token[1]),doc=ctx.getDocument(ref.targetId);
  if(ref.status!=='exact-source'||doc?.type!=='condition'||token[2]&&token[2]!==doc.name)return null;
  condition={conditionId:doc.id,name:doc.name};
 }else{
  if(!valuedConditions.has(m[2]))return null;
  condition={name:m[2],conditionBinding:'source-owned-condition-review'};
 }
 return {condition,consequence:m[3]};
}
function expiryOperation(body){
 const m=new RegExp('^The (spell|effect) ends(?: after ([1-9][0-9]{0,3}) ('+units+')| (immediately))?$').exec(body);
 if(!m)return null;
 return {kind:'expiry',actor:null,delay:m[2]?{value:Number(m[2]),unit:m[3]}:null};
}
// A bounded vocabulary of action predicates, independently composed
// with policy and duration. No new action is automatically granted.
function actionPolicy(rest,actor){
 const m=/^(cannot|can't|can not|can|may|must) (?:use|take) (reactions|hostile actions|actions with the (attack|concentrate|manipulate|move) trait)(?: against (you|the target))?(?: for the duration)?$/.exec(rest);
 if(!m)return null;
 const policy=['cannot',"can't",'can not'].includes(m[1])?'prohibit':m[1]==='must'?'require':'permit';
 const predicate=m[2]==='reactions'?{actionCost:'reaction'}:m[2]==='hostile actions'?{hostile:true}:{actionTrait:m[3]};
 const against=m[4]==='you'?'origin':m[4]?'recipient':null;
 if(against&&(actor===against||!predicate.hostile))return null;
 // Positive permissions must not imply a free action or override other rules.
 return {kind:'action-policy',actor,policy,predicate,against,durationBinding:'owning-effect-review'};
}
function composable(n){
 if(!n||n.event)return false;
 if(['damage','healing','modifier','condition','reaction-restriction','action-policy','expiry','packet-multiplier','end-persistent-packet'].includes(n.kind))return true;
 if(n.kind==='save')return !n.retry&&!n.outcome;
 if(n.kind==='conjunction')return n.children.every(composable);
 // Only immediate effects may become conditional consequences. Do not
 // move eligibility declarations, rank changes or source grants into a branch.
 const steps=n.steps??n.translation?.steps;
 if(steps?.length)return steps.every(s=>['damage.combat-application','damage.persistent-apply','vitality.healing','condition.apply','effect.check-modifier','damage.iwr','damage.temporary-hp','composition.action-restriction','effect.duration'].includes(s.primitive));
 return false;
}
function parseAtom(raw,prior,scope,ctx,lower){
 if(!raw.endsWith('.'))return null;
 const body=raw.slice(0,-1),sub=subject(body,prior);
 let m;
 if(scope.heightened&&(m=new RegExp("^The (?:spell's |effect's )?duration (?:increases to|becomes|is) ([1-9][0-9]{0,3}) ("+units+")$").exec(body))){
  return {kind:'rank-duration',actor:null,duration:{value:Number(m[1]),unit:m[2]},heading:scope.heightened};
 }
 if((m=/^Attempt to counteract the affliction if it is a (curse|disease|poison)(?:, (curse|disease|poison))?(?:,? or (curse|disease|poison))?$/.exec(body))){
  return {kind:'conditional-counteract',actor:'origin',traits:unique(m.slice(1).filter(Boolean))};
 }
 // Event ownership and consequences are separate grammatical slots.
 const event=/^(?:If|When) (you|the target|the creature|the monster|it) (?:uses?|takes?) (?:a hostile action|hostile actions)(?: against (you|the target|the creature))?, (.+)$/.exec(body);
 if(event){
  const actor=event[1]==='it'?prior:actors[event[1]],against=event[2]?actors[event[2]]:null;
  const child=actor&&actor!==against&&parseAtom(event[3][0].toUpperCase()+event[3].slice(1)+'.',actor,scope,ctx,lower);
  if(composable(child))return {kind:'action-trigger',actor,against,child};
 }
 const referenced=referenceAtom(body,scope,prior)??policyAtom(body,scope,prior);
 if(referenced)return referenced;
 const lifecycle=lifecycleAtom(body,prior,ctx);
 if(lifecycle)return lifecycle;
 const recovery=recoveryEvent(body,ctx);
 if(recovery){
  const outcomes=recovery.consequence.split(/,? and /);
  const children=outcomes.map(x=>{
   if(/^the persistent damage ends$/.test(x))return {kind:'end-persistent-packet'};
   return expiryOperation(x[0].toUpperCase()+x.slice(1));
  });
  if(children.every(Boolean))return {kind:'recovery-event',actor:'recipient',condition:recovery.condition,children};
 }
 const expiry=expiryOperation(body);
 if(expiry)return expiry;
 const qualifier=sub.actor&&durationQualifier(sub.rest,sub.actor);
 if(qualifier){
  const node=conditionOperation(qualifier.rest,ctx)??modifierOperation(qualifier.rest);
  if(node&&!node.duration&&!node.durationBinding)return {...node,actor:sub.actor,duration:qualifier.duration};
  if(/^(?:can't|cannot|can not) use reactions$/.test(qualifier.rest))return {kind:'reaction-restriction',actor:sub.actor,duration:qualifier.duration};
  const policy=actionPolicy(qualifier.rest,sub.actor);
  if(policy)return {...policy,duration:qualifier.duration};
 }
 const packet=scope.degree&&/^(The target|The creature) takes (half|full|double) initial and persistent damage$/.exec(body);
 if(packet)return {kind:'packet-multiplier',actor:'recipient',multiplier:{half:0.5,full:1,double:2}[packet[2]]};
 const conditional=conditionalParts(body,prior);
 if(conditional){
  const child=parseAtom(conditional.consequence+'.',conditional.antecedent,scope,ctx,lower);
  if(composable(child))return {kind:'conditional',actor:child.actor,predicate:conditional.predicate,unless:conditional.unless,child};
 }
 // Applicability across all degrees is a mechanical scope, not flavor.
 const allDegrees=/^Regardless of (?:the|your) (?:outcome|result)(?: of the (?:saving throw|save|check))?, (.+)$/.exec(body);
 if(allDegrees&&!scope.degree){
  const child=parseAtom(allDegrees[1][0].toUpperCase()+allDegrees[1].slice(1)+'.',prior,scope,ctx,lower);
  if(composable(child))return {kind:'all-degrees',actor:child.actor,child};
 }
 if(sub.actor){
  const outcome=/, ending the (spell|effect) on a success$/.exec(sub.rest);
  const withoutOutcome=outcome?sub.rest.slice(0,outcome.index):sub.rest;
  const t=timing(withoutOutcome),mood=modality(t.rest),save=saveOperation(mood.rest);
  if(save&&(!outcome||t.event&&save.retry)&&(!t.event||sub.actor!=='origin'&&((sub.actor==='each-recipient')===t.event.ownerWord.includes('their')))){
   return {...save,actor:sub.actor,subject:sub.subject,mode:mood.mode,event:t.event,outcome:outcome?'end-on-success':null};
  }
  const numeric=numericOperation(mood.rest);
  if(numeric&&!outcome&&mood.mode==='declared'&&(!t.event||sub.actor!=='origin'&&((sub.actor==='each-recipient')===t.event.ownerWord.includes('their'))))return {...numeric,actor:sub.actor,event:t.event};
  const condition=conditionOperation(mood.rest,ctx);
  if(condition&&!t.event&&!outcome&&mood.mode==='declared')return {...condition,actor:sub.actor};
  const modifier=modifierOperation(mood.rest);
  if(modifier&&!t.event&&!outcome&&mood.mode==='declared')return {...modifier,actor:sub.actor};
  if(/^(?:can't|cannot|can not) use reactions$/.test(sub.rest))return {kind:'reaction-restriction',actor:sub.actor,subject:sub.subject};
 }
 const policy=sub.actor&&actionPolicy(sub.rest,sub.actor);
 if(policy)return policy;
 // Reuse bounded atom grammar with a resolved pronoun, but never guess a
 // referent without an explicit compatible preceding subject.
 const normalized=sub.subject&&/^(it|they)$/i.test(sub.subject)&&sub.actor?(sub.actor==='recipient'?'The target ':'Each creature ')+sub.rest+'.':raw;
 if(sub.subject&&/^(it|they)$/i.test(sub.subject)&&!sub.actor)return null;
 const legacy=lower(normalized,scope,ctx);
 if(legacy)return {kind:'existing-atom',actor:sub.actor,translation:legacy};
 // Full-consumption coordinated effects: consider alternative splits,
 // but only promote when every part is an immediate compatible operation.
 if(sub.actor&&!/\b(?:if|unless|or|but|except|when)\b/i.test(sub.rest)){
  const prefix=sub.actor==='recipient'?'The target ':sub.actor==='each-recipient'?'Each creature ':sub.actor==='origin'?'You ':null;
  if(prefix)for(const parts of conjunctionSplits(sub.rest)){
   const children=parts.map(p=>{
    const explicit=subject(p,null);
    if(explicit.subject&&explicit.actor!==sub.actor)return null;
    return parseAtom((explicit.actor?p[0].toUpperCase()+p.slice(1):prefix+p)+'.',null,scope,ctx,lower);
   });
   if(children.every(composable))return {kind:'conjunction',actor:sub.actor,children};
  }
 }

 return null;
}
function lowerNode(n){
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
export function semanticProse(body,scope,context,lower){
 if(scope.list||scope.section&&scope.section!=='Effect'||typeof body!=='string'||body.includes('@Localize['))return null;
 const spans=sentenceSpans(body);
 if(!spans.length||spans.length>12)return null;
 let prior=null;const nodes=[],evidence=[];
 for(const span of spans){
  if(knownNarrative.has(span.raw)||descriptiveSentence(span.raw,scope)){
   const s=subject(span.raw,null);
   // Explicit recipient mentioned in a reviewed narrative, not generic NLP.
   if(!nodes.length)prior=s.actor==='recipient'||/\bthe target\b/.test(span.raw)?'recipient':null;
   else if(s.actor&&s.actor!==prior)prior=null;
   evidence.push({...span,kind:knownNarrative.has(span.raw)?'reviewed-narrative':'descriptive'});continue;
  }
  let n=parseAtom(span.raw,prior,scope,context,lower);
  let framing=null;
  if(!n){
   framing=descriptiveLead(span.raw);
   if(framing)n=parseAtom(framing.remainder,prior,scope,context,lower);
  }
  if(!n)return null;
  nodes.push(n);
  if(framing){
   evidence.push({start:span.start,end:span.start+framing.offset,raw:span.raw.slice(0,framing.offset),kind:'descriptive-prefix'});
   evidence.push({start:span.start+framing.offset,end:span.end,raw:span.raw.slice(framing.offset),kind:n.kind,actor:n.actor??null});
  }else evidence.push({...span,kind:n.kind,actor:n.actor??null});
  prior=n.actor??null;
 }
 if(!nodes.length)return null;
 // Multi-node promotion is limited to independent declarations. A later
 // conditional or event can only be composed by an explicit semantic node.
 if(nodes.length>1&&nodes.some(n=>n.kind==='existing-atom'&&n.translation.steps.some(s=>['composition.branch','composition.event-trigger'].includes(s.primitive))))return null;
 // Bind only a unique preceding literal amount in the same sequence.
 // Other references remain explicitly review-bound (e.g. an earlier paragraph).
 let preceding=[];
 function bindAmount(n){
  if(n.kind==='conjunction'||n.kind==='conditional'){preceding.push(null);return;}
  if(n.formulaBinding&&preceding.length===1&&preceding[0]!==null)n.amountSource={nodePath:preceding[0],basis:'source-formula-not-settled-damage'};
  if(n.formula)preceding.push(currentPath);
  else if(n.steps||n.translation)preceding.push(null);
 }
 let currentPath=0;
 for(const n of nodes){bindAmount(n);currentPath++;}
 const lowered=nodes.map(lowerNode);
 if(lowered.some(x=>!x))return null;
 return {family:'semantic-composition',steps:lowered.flatMap(x=>x.steps),requires:unique([...lowered.flatMap(x=>x.requires),...(nodes.length>1?['composition.sequence']:[])]),semantic:{version:1,nodes:nodes.map(({translation,...n})=>n),evidence}};
}
