// Lexical event, transformation and observer-state operations.
// These are source review plans, not runtime policy or resolved game state.
const op=(primitive,input)=>({primitive,input});
const unique=xs=>[...new Set(xs)].sort();
const role=s=>s==='you'||s==='the monster'?'origin':'recipient';
const identity=(ctx,token)=>{
 const m=/^@UUID\[([^\]]+)\](?:\{([^}]+)\})?$/.exec(token);
 if(!m)return null;
 const ref=ctx.resolveRef(m[1]),doc=ctx.getDocument(ref.targetId);
 if(!['exact-source','name-review'].includes(ref.status)||!doc||m[2]&&m[2]!==doc.name)return null;
 return {targetId:doc.id,name:doc.name,type:doc.type,reference:m[1],referenceStatus:ref.status};
};
const make=(kind,actor,steps,requires)=>({kind,actor,steps,requires:unique(requires)});
export function lifecycleAtom(body,prior,ctx){
 let m;
 // Trigger and consequence grammar: actor, event, optional recipient,
 // and termination/restriction are separate slots.
 if((m=/^(?:If|When) (you|the target|the creature|the monster|it) (?:use|uses|take|takes) (a hostile action|hostile actions)(?: against (you|the target|the creature))?, (.+)$/.exec(body))){
  const actor=m[1]==='it'?prior:role(m[1]),against=m[3]?role(m[3]):null;
  if(!actor||actor===against)return null;
  let steps;
  if(/^the (spell|effect) ends(?: immediately)?$/.test(m[4]))steps=[op('effect.duration',{policy:'end-owning-effect'})];
  else if((/^the (?:target|creature) (?:cannot|can't) use reactions until the end of its next turn$/).test(m[4]))steps=[op('composition.action-restriction',{actor:'recipient',policy:'prohibit',predicate:{actionCost:'reaction'},duration:{boundary:'end',owner:'recipient',turn:'next'}})];
  if(!steps)return null;
  return make('action-event',actor,[op('composition.event-trigger',{event:'hostile-action',actor,...(against?{against}:{}),triggerBinding:'requires-review',then:steps})],['effect.duration','composition.instance-state','composition.predicate']);
 }
 // Shape selection is a source-provided choice, not a new creature grant.
 if((m=/^(The monster|The target|The creature) changes its (?:shape|form) (indefinitely|for the duration)$/.exec(body))){
  const actor=role(m[1].toLowerCase());
  return make('form-change',actor,[op('composition.transform',{recipient:actor,formBinding:'source-defined-choice-review',duration:m[2]==='indefinitely'?{kind:'unlimited'}:{binding:'owning-effect'}})],['composition.choice','composition.instance-state','effect.duration']);
 }
 if((m=/^(It|The monster|The target|The creature) can use this action again to return to its natural (?:shape|form) or adopt a new (?:shape|form)$/.exec(body))){
  const actor=m[1]==='It'?prior:role(m[1].toLowerCase());
  if(!actor)return null;
  return make('form-choice',actor,[op('composition.choice',{actor,options:['natural-form','source-defined-form'],provider:'owning-transformation-source-review'}),op('composition.transform',{recipient:actor,policy:'replace-owning-form',selectionBinding:'preceding-choice'})],['composition.choice','composition.instance-state','composition.sequence']);
 }
 if((m=/^(The monster|The target|The creature|It) (?:doesn't|does not) gain any special abilities of the new (?:shape|form), only its physical form$/.exec(body))){
  const actor=m[1]==='It'?prior:role(m[1].toLowerCase());
  if(!actor)return null;
  return make('form-acquisition-policy',actor,[op('composition.transform',{recipient:actor,policy:'physical-form-only',grantNewFormAbilities:false,formBinding:'owning-transformation-review'})],['composition.instance-state','composition.grant']);
 }
 // Detection state is relative to an observer, never a global condition.
 if((m=/^(?:The target|The creature|It) (?:is|becomes) (@UUID\[[^\]]+\](?:\{[^}]+\})?) to (all creatures|the caster|you)$/.exec(body))){
  if(body.startsWith('It ')&&prior!=='recipient')return null;
  const state=identity(ctx,m[1]);
  if(state?.type!=='condition'||!['Hidden','Undetected','Unnoticed','Observed'].includes(state.name))return null;
  return make('observer-state','recipient',[op('detection.observer-state',{subject:'recipient',observers:m[2]==='all creatures'?'all-creatures':'origin',state,scopeBinding:'owning-effect-review'})],['composition.instance-state','composition.target-history','composition.source-reference']);
 }
 return null;
}
