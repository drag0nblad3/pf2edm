// Semantic clause parser: independent subject, modality, operation, timing,
// and outcome slots. Full consumption required; no unknown suffix discarded.
// This is an offline review IR, never an executable runtime instruction.
import {sentenceSpans} from './primitive-prose-fragments.mjs';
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
 if((m=new RegExp('^(?:takes?|suffers?) ('+quantity+') (persistent )?('+damageTypes+') damage
 if(!raw.endsWith('.'))return null;
 const body=raw.slice(0,-1),sub=subject(body,prior);
 let m;
 if(scope.heightened&&(m=new RegExp("^The (?:spell's |effect's )?duration (?:increases to|becomes|is) ([1-9][0-9]{0,3}) ("+units+")$").exec(body))){
  return {kind:'rank-duration',actor:null,duration:{value:Number(m[1]),unit:m[2]},heading:scope.heightened};
 }
 if((m=/^Attempt to counteract the affliction if it is a (curse|disease|poison)(?:, (curse|disease|poison))?(?:,? or (curse|disease|poison))?$/.exec(body))){
  return {kind:'conditional-counteract',actor:'origin',traits:unique(m.slice(1).filter(Boolean))};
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
  if(/^(?:can't|cannot|can not) use reactions$/.test(sub.rest))return {kind:'reaction-restriction',actor:sub.actor,subject:sub.subject};
 }
 // Reuse bounded atom grammar with a resolved pronoun, but never guess a
 // referent without an explicit compatible preceding subject.
 const normalized=sub.subject&&/^(it|they)$/i.test(sub.subject)&&sub.actor?(sub.actor==='recipient'?'The target ':'Each creature ')+sub.rest+'.':raw;
 const legacy=lower(normalized,scope,ctx);
 if(legacy)return {kind:'existing-atom',actor:sub.actor,translation:legacy};
 // Restrict shared-subject conjunctions to independently understood,
 // non-conditional operations. Unknown or ambiguous clauses stay unresolved.
 const parts=sub.actor&&splitConjunction(sub.rest);
 if(parts&&parts.every(p=>p&&!/\b(?:if|unless|until|or|but|except|when)\b/i.test(p))){
  const prefix=sub.actor==='recipient'?'The target ':sub.actor==='each-recipient'?'Each creature ':sub.actor==='origin'?'You ':null;
  const children=prefix&&parts.map(p=>parseAtom(prefix+p+'.',null,scope,ctx,lower));
  if(children&&children.every(n=>n&&['damage','healing','reaction-restriction'].includes(n.kind)&&!n.event))return {kind:'conjunction',actor:sub.actor,children};
 }
 return null;
}
function lowerNode(n){
 if(n.kind==='existing-atom')return n.translation;
 if(n.kind==='conjunction'){
  const children=n.children.map(lowerNode);
  return {steps:children.flatMap(c=>c.steps),requires:unique(['composition.sequence',...children.flatMap(c=>c.requires)])};
 }
 if(n.kind==='damage'||n.kind==='healing'){
  const primitive=n.kind==='healing'?'vitality.healing':n.persistent?'damage.persistent-apply':'damage.combat-application';
  const steps=[op(primitive,{recipient:n.actor,formula:n.formula,...(n.damageType?{type:n.damageType}:{})})];
  const requires=['composition.value-binding',...(n.actor==='each-recipient'?['composition.target-fanout']:[]),...(n.persistent?['damage.persistent-tick','damage.persistent-recovery','composition.instance-state']:[])];
  if(n.event)return {steps:[op('composition.event-trigger',{event:n.event.event,actor:n.actor,occurrence:n.event.occurrence,then:steps})],requires:unique([...requires,'composition.instance-state'])};
  return {steps,requires};
 }
 if(n.kind==='rank-duration')return {steps:[op('composition.rank-mode',{heading:n.heading,kind:'patch',duration:n.duration})],requires:['effect.duration','composition.instance-state']};
 if(n.kind==='conditional-counteract')return {steps:[op('composition.branch',{when:{selectedAffliction:{anyTraits:n.traits}},then:[op('effect.counteract',{actor:'origin',recipient:'selected-affliction',rankBinding:'owning-source-review',dcBinding:'selected-affliction-review'})]})],requires:['composition.predicate','composition.choice','check.roll','check.dc','check.degree','composition.value-binding']};
 if(n.kind==='reaction-restriction')return {steps:[op('composition.action-restriction',{actor:n.actor,policy:'prohibit',predicate:{actionCost:'reaction'},durationBinding:'owning-effect-review'})],requires:['composition.instance-state','composition.predicate','effect.duration']};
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
  if(knownNarrative.has(span.raw)&&!nodes.length){
   const s=subject(span.raw,null);
   // Explicit recipient mentioned in a reviewed narrative, not generic NLP.
   prior=s.actor==='recipient'||/\bthe target\b/.test(span.raw)?'recipient':null;
   evidence.push({...span,kind:'reviewed-narrative'});continue;
  }
  const n=parseAtom(span.raw,prior,scope,context,lower);
  if(!n)return null;
  nodes.push(n);evidence.push({...span,kind:n.kind,actor:n.actor??null});
  prior=n.actor??null;
 }
 if(!nodes.length)return null;
 // Multi-node promotion is limited to independent declarations. A later
 // conditional or event can only be composed by an explicit semantic node.
 if(nodes.length>1&&nodes.some(n=>n.kind==='existing-atom'&&n.translation.steps.some(s=>['composition.branch','composition.event-trigger'].includes(s.primitive))))return null;
 const lowered=nodes.map(lowerNode);
 if(lowered.some(x=>!x))return null;
 return {family:'semantic-composition',steps:lowered.flatMap(x=>x.steps),requires:unique([...lowered.flatMap(x=>x.requires),...(nodes.length>1?['composition.sequence']:[])]),semantic:{version:1,nodes:nodes.map(({translation,...n})=>n),evidence}};
}
,'i').exec(text)))
  return {kind:'damage',formula:m[1].replace(/\s/g,''),persistent:!!m[2],damageType:m[3].toLowerCase()};
 if((m=new RegExp('^(?:regains?|recovers?) ('+quantity+') (?:Hit Points|HP)
 if(!raw.endsWith('.'))return null;
 const body=raw.slice(0,-1),sub=subject(body,prior);
 let m;
 if(scope.heightened&&(m=new RegExp("^The (?:spell's |effect's )?duration (?:increases to|becomes|is) ([1-9][0-9]{0,3}) ("+units+")$").exec(body))){
  return {kind:'rank-duration',actor:null,duration:{value:Number(m[1]),unit:m[2]},heading:scope.heightened};
 }
 if((m=/^Attempt to counteract the affliction if it is a (curse|disease|poison)(?:, (curse|disease|poison))?(?:,? or (curse|disease|poison))?$/.exec(body))){
  return {kind:'conditional-counteract',actor:'origin',traits:unique(m.slice(1).filter(Boolean))};
 }
 if(sub.actor){
  const outcome=/, ending the (spell|effect) on a success$/.exec(sub.rest);
  const withoutOutcome=outcome?sub.rest.slice(0,outcome.index):sub.rest;
  const t=timing(withoutOutcome),mood=modality(t.rest),save=saveOperation(mood.rest);
  if(save&&(!outcome||t.event&&save.retry)&&(!t.event||sub.actor!=='origin'&&((sub.actor==='each-recipient')===t.event.ownerWord.includes('their')))){
   return {...save,actor:sub.actor,subject:sub.subject,mode:mood.mode,event:t.event,outcome:outcome?'end-on-success':null};
  }
  if(/^(?:can't|cannot|can not) use reactions$/.test(sub.rest))return {kind:'reaction-restriction',actor:sub.actor,subject:sub.subject};
 }
 // Reuse bounded atom grammar with a resolved pronoun, but never guess a
 // referent without an explicit compatible preceding subject.
 const normalized=sub.subject&&/^(it|they)$/i.test(sub.subject)&&sub.actor?(sub.actor==='recipient'?'The target ':'Each creature ')+sub.rest+'.':raw;
 const legacy=lower(normalized,scope,ctx);
 if(legacy)return {kind:'existing-atom',actor:sub.actor,translation:legacy};
 return null;
}
function lowerNode(n){
 if(n.kind==='existing-atom')return n.translation;
 if(n.kind==='rank-duration')return {steps:[op('composition.rank-mode',{heading:n.heading,kind:'patch',duration:n.duration})],requires:['effect.duration','composition.instance-state']};
 if(n.kind==='conditional-counteract')return {steps:[op('composition.branch',{when:{selectedAffliction:{anyTraits:n.traits}},then:[op('effect.counteract',{actor:'origin',recipient:'selected-affliction',rankBinding:'owning-source-review',dcBinding:'selected-affliction-review'})]})],requires:['composition.predicate','composition.choice','check.roll','check.dc','check.degree','composition.value-binding']};
 if(n.kind==='reaction-restriction')return {steps:[op('composition.action-restriction',{actor:n.actor,policy:'prohibit',predicate:{actionCost:'reaction'},durationBinding:'owning-effect-review'})],requires:['composition.instance-state','composition.predicate','effect.duration']};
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
  if(knownNarrative.has(span.raw)&&!nodes.length){
   const s=subject(span.raw,null);
   // Explicit recipient mentioned in a reviewed narrative, not generic NLP.
   prior=s.actor==='recipient'||/\bthe target\b/.test(span.raw)?'recipient':null;
   evidence.push({...span,kind:'reviewed-narrative'});continue;
  }
  const n=parseAtom(span.raw,prior,scope,context,lower);
  if(!n)return null;
  nodes.push(n);evidence.push({...span,kind:n.kind,actor:n.actor??null});
  prior=n.actor??null;
 }
 if(!nodes.length)return null;
 // Multi-node promotion is limited to independent declarations. A later
 // conditional or event can only be composed by an explicit semantic node.
 if(nodes.length>1&&nodes.some(n=>n.kind==='existing-atom'&&n.translation.steps.some(s=>['composition.branch','composition.event-trigger'].includes(s.primitive))))return null;
 const lowered=nodes.map(lowerNode);
 if(lowered.some(x=>!x))return null;
 return {family:'semantic-composition',steps:lowered.flatMap(x=>x.steps),requires:unique([...lowered.flatMap(x=>x.requires),...(nodes.length>1?['composition.sequence']:[])]),semantic:{version:1,nodes:nodes.map(({translation,...n})=>n),evidence}};
}
,'i').exec(text)))
  return {kind:'healing',formula:m[1].replace(/\s/g,'')};
 return null;
}
function splitConjunction(text){
 // Only top-level conjunctions; never split a macro, parenthesis or
 // a list inside a qualifier. Each side must independently lower.
 let depth=0;
 for(let i=0;i<text.length;i++){
  if('[{('.includes(text[i]))depth++;
  else if(']})'.includes(text[i]))depth--;
  else if(depth===0&&text.startsWith(' and ',i))return [text.slice(0,i),text.slice(i+5)];
 }
 return null;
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
 if(sub.actor){
  const outcome=/, ending the (spell|effect) on a success$/.exec(sub.rest);
  const withoutOutcome=outcome?sub.rest.slice(0,outcome.index):sub.rest;
  const t=timing(withoutOutcome),mood=modality(t.rest),save=saveOperation(mood.rest);
  if(save&&(!outcome||t.event&&save.retry)&&(!t.event||sub.actor!=='origin'&&((sub.actor==='each-recipient')===t.event.ownerWord.includes('their')))){
   return {...save,actor:sub.actor,subject:sub.subject,mode:mood.mode,event:t.event,outcome:outcome?'end-on-success':null};
  }
  if(/^(?:can't|cannot|can not) use reactions$/.test(sub.rest))return {kind:'reaction-restriction',actor:sub.actor,subject:sub.subject};
 }
 // Reuse bounded atom grammar with a resolved pronoun, but never guess a
 // referent without an explicit compatible preceding subject.
 const normalized=sub.subject&&/^(it|they)$/i.test(sub.subject)&&sub.actor?(sub.actor==='recipient'?'The target ':'Each creature ')+sub.rest+'.':raw;
 const legacy=lower(normalized,scope,ctx);
 if(legacy)return {kind:'existing-atom',actor:sub.actor,translation:legacy};
 return null;
}
function lowerNode(n){
 if(n.kind==='existing-atom')return n.translation;
 if(n.kind==='rank-duration')return {steps:[op('composition.rank-mode',{heading:n.heading,kind:'patch',duration:n.duration})],requires:['effect.duration','composition.instance-state']};
 if(n.kind==='conditional-counteract')return {steps:[op('composition.branch',{when:{selectedAffliction:{anyTraits:n.traits}},then:[op('effect.counteract',{actor:'origin',recipient:'selected-affliction',rankBinding:'owning-source-review',dcBinding:'selected-affliction-review'})]})],requires:['composition.predicate','composition.choice','check.roll','check.dc','check.degree','composition.value-binding']};
 if(n.kind==='reaction-restriction')return {steps:[op('composition.action-restriction',{actor:n.actor,policy:'prohibit',predicate:{actionCost:'reaction'},durationBinding:'owning-effect-review'})],requires:['composition.instance-state','composition.predicate','effect.duration']};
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
  if(knownNarrative.has(span.raw)&&!nodes.length){
   const s=subject(span.raw,null);
   // Explicit recipient mentioned in a reviewed narrative, not generic NLP.
   prior=s.actor==='recipient'||/\bthe target\b/.test(span.raw)?'recipient':null;
   evidence.push({...span,kind:'reviewed-narrative'});continue;
  }
  const n=parseAtom(span.raw,prior,scope,context,lower);
  if(!n)return null;
  nodes.push(n);evidence.push({...span,kind:n.kind,actor:n.actor??null});
  prior=n.actor??null;
 }
 if(!nodes.length)return null;
 // Multi-node promotion is limited to independent declarations. A later
 // conditional or event can only be composed by an explicit semantic node.
 if(nodes.length>1&&nodes.some(n=>n.kind==='existing-atom'&&n.translation.steps.some(s=>['composition.branch','composition.event-trigger'].includes(s.primitive))))return null;
 const lowered=nodes.map(lowerNode);
 if(lowered.some(x=>!x))return null;
 return {family:'semantic-composition',steps:lowered.flatMap(x=>x.steps),requires:unique([...lowered.flatMap(x=>x.requires),...(nodes.length>1?['composition.sequence']:[])]),semantic:{version:1,nodes:nodes.map(({translation,...n})=>n),evidence}};
}
