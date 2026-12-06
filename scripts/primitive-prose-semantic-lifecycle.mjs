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
 // Dismissal is an optional source-owned action with native action cost.
 if((m=/^(You|The monster|The target|The creature) can Dismiss the (spell|effect)$/.exec(body))){
  const actor=role(m[1].toLowerCase());
  return make('dismiss-permission',actor,[op('effect.dismiss',{actor,optional:true,targetBinding:'owning-'+m[2],costBinding:'native-dismiss-review'})],['composition.instance-state','resource.cost']);
 }
 // Preserve linked action purpose and the skill it uses; do not infer
 // modifiers from a mere equivalence statement.
 if((m=/^(?:Using|Casting) (this action|this spell|[A-Za-z][A-Za-z -]{0,60}) counts as (?:creating|setting up) a disguise for the (@UUID\[[^\]]+\](?:\{[^}]+\})?) (?:use of (Deception)|action|activity)$/.exec(body))){
  const action=identity(ctx,m[2]);if(action?.type!=='action')return null;
  return make('disguise-equivalence',prior??'origin',[op('composition.transform',{recipient:prior??'origin',policy:'counts-as-disguise',action,sourceActionLabel:m[1],...(m[3]?{skill:m[3].toLowerCase()}:{}),formBinding:'owning-transformation-review'})],['composition.source-reference','composition.instance-state']);
 }
 // Rendering an explicitly referenced condition is a complete
 // mechanical consequence of the preceding conceptual imagery.
 if((m=/^Illusions bend light around the target, rendering it (@UUID\[[^\]]+\](?:\{[^}]+\})?)$/.exec(body))){
  const condition=identity(ctx,m[1]);if(condition?.type!=='condition'||condition.name!=='Invisible')return null;
  return make('condition-rendering','recipient',[op('condition.apply',{recipient:'recipient',conditionId:condition.targetId,name:condition.name,referenceStatus:condition.referenceStatus,durationBinding:'owning-effect-review'})],['composition.instance-state','composition.source-reference','effect.duration']);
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
 // Explicit default restrictions are not unconditional prohibitions:
 // source-specific exceptions can override the default.
 if((m=/^(Unless otherwise noted, )?(a monster|the monster|the target|the creature) cannot use (?:this action|([A-Z][A-Za-z ]{0,60})) to appear as a specific individual$/i.exec(body))){
  const actor=m[2].toLowerCase()==='a monster'?'origin':role(m[2].toLowerCase());
  return make('form-identity-restriction',actor,[op('composition.transform',{recipient:actor,policy:'prohibit-specific-individual',formBinding:'owning-transformation-review',actionLabel:m[3]??null,exception:m[1]?'source-specific-override-review':null})],['composition.instance-state','composition.predicate','composition.source-reference']);
 }
 if((m=/^Using (this action|[A-Z][A-Za-z ]{0,60}) counts as creating a disguise for the (@UUID\[[^\]]+\](?:\{[^}]+\})?) (?:action|activity)$/.exec(body))){
  const action=identity(ctx,m[2]);
  if(action?.type!=='action')return null;
  return make('disguise-equivalence',prior??'origin',[op('composition.transform',{recipient:prior??'origin',policy:'counts-as-disguise',action,sourceActionLabel:m[1],formBinding:'owning-transformation-review'})],['composition.source-reference','composition.instance-state']);
 }
 // Observer transition explicitly scopes the consequence to the
 // successful observer; no all-observer mutation or automatic Seek.
 if((m=/^(?:This makes it|The target becomes) (@UUID\[[^\]]+\](?:\{[^}]+\})?) to all creatures, though the creatures can attempt to find the target, making it (@UUID\[[^\]]+\](?:\{[^}]+\})?) to them instead$/.exec(body))){
  if(body.startsWith('This ')&&prior!=='recipient')return null;
  const initial=identity(ctx,m[1]),after=identity(ctx,m[2]);
  if(initial?.type!=='condition'||initial.name!=='Undetected'||after?.type!=='condition'||after.name!=='Hidden')return null;
  return make('observer-transition','recipient',[op('detection.observer-state',{subject:'recipient',observers:'all-creatures',state:initial,scopeBinding:'owning-effect-review'}),op('composition.event-trigger',{event:'successful-detection-review',subject:'recipient',observer:'individual-detecting-creature',then:[op('detection.observer-state',{subject:'recipient',observers:'event-observer',state:after})]})],['detection.seek','composition.instance-state','composition.target-history','composition.source-reference']);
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
