// Spatial, sensory, historical and behavioral declarations. The result
// describes source semantics without assuming the runtime can execute them.
const op=(primitive,input)=>({primitive,input});
const make=(kind,actor,steps,requires=[])=>({kind,actor,steps,requires:[...new Set(requires)].sort()});
const roles={'The target':'recipient','The creature':'recipient','The monster':'origin','You':'origin'};
const degree={'critical success':'criticalSuccess','success':'success','failure':'failure','critical failure':'criticalFailure'};
export function policyAtom(body,scope,prior){
 let m;
 if((m=/^You must have seen an individual to replicate its appearance and heard (?:it|its voice) to replicate its voice$/.exec(body))){
  return make('form-history-predicates','origin',[op('composition.predicate',{all:[{history:{actor:'origin',target:'selected-individual',event:'seen'},qualifies:'replicate-appearance'},{history:{actor:'origin',target:'selected-individual',event:'heard'},qualifies:'replicate-voice'}]})],['composition.target-history','composition.choice']);
 }
 // Explicit sensory modality and medium; the source label binds to the
 // owning ability, while its operational constraints are separate predicates.
 if((m=/^([A-Z][A-Za-z -]{0,40}) allows a monster to feel the vibrations through a solid surface caused by movement$/.exec(body))){
  return make('surface-sense-capability','origin',[op('sense.precise-imprecise',{recipient:'origin',senseLabel:m[1],senseBinding:'owning-sense-review',modality:'vibration',medium:'solid-surface',signal:'movement',precisionBinding:'owning-sense-profile-review'})],['sense.consequences','composition.source-reference']);
 }
 // Action-mode declarations do not execute an action. They bind later
 // changes in geometry, recipients, and effect parameters to cast cost.
 if(/^The number of actions you spend when Casting this Spell determines its targets, range, area, and other parameters$/.test(body)){
  return make('action-mode-parameter-binding',null,[op('composition.rank-mode',{kind:'action-mode',selector:'cast-action-count',affected:['targets','range','area','other-source-parameters'],modeBinding:'owning-source-mode-declarations-review'})],['resource.cost','composition.value-binding','composition.source-reference']);
 }
 // A source policy may impose an appearance constraint rather than a new
 // transformation operation. A GM judgement remains an explicit binding.
 if((m=/^The target can appear as any creature of the same size, even a specific individual$/.exec(body))){
  return make('form-eligibility','recipient',[op('composition.transform',{recipient:'recipient',policy:'appearance-choice',formBinding:'owning-transformation-review',eligibility:{sameSize:true,allowSpecificIndividual:true}})],['composition.choice','composition.target-eligibility']);
 }
 if((m=/^The entire image must fit within the spell's area$/.exec(body))){
  return make('image-area-constraint',null,[op('composition.predicate',{appliesTo:'owning-illusion-image',spatialRelation:'fully-contained',areaBinding:'owning-spell-area-review'})],['target.area','composition.target-eligibility']);
 }
 if(/^The object appears to animate naturally, but it doesn't make sounds or generate smells$/.test(body)){
  return make('sensory-projection-policy',null,[op('composition.predicate',{appliesTo:'owning-illusion-image',capabilities:{apparentAnimation:true,sound:false,smell:false}})],['sense.consequences','composition.source-reference']);
 }
 if(/^You create an illusory visual image of a stationary object$/.test(body)){
  return make('visual-projection','origin',[op('composition.spawn',{kind:'illusory-image',objectBinding:'source-selected-object-review',stationary:true,sensoryChannels:['visual'],areaBinding:'owning-spell-area-review'})],['composition.choice','target.area','sense.consequences']);
 }
 // The source can refer to a sensory mode without repeating its definition.
 // Range is bound to the owning ability, not inferred from the prose.
 if((m=/^It is an (imprecise|precise|vague) sense with a limited range \(listed in the ability\)$/.exec(body))){
  return make('listed-sense-profile',prior,[op('sense.precise-imprecise',{recipient:'origin',precision:m[1],senseBinding:'owning-sense-review',rangeBinding:'source-instance-listed-value'})],['composition.value-binding','composition.source-reference']);
 }
 if((m=/^([A-Z][A-Za-z -]{0,40}) functions only if the monster is on the same surface as the subject, and only if the subject is moving along \(or burrowing through\) the surface$/.exec(body))){
  return make('surface-sense-eligibility','origin',[op('composition.predicate',{appliesTo:{senseLabel:m[1],sourceBinding:'owning-sense-review'},all:[{spatialRelation:'same-surface',actor:'origin',subject:'sensed-creature'},{any:[{movement:'along-shared-surface'},{movement:'burrowing-through-shared-surface'}],subject:'sensed-creature'}]})],['sense.consequences','composition.target-eligibility','composition.source-reference']);
 }
 if((m=/^A monster with ([a-z][a-z -]{0,30}) can communicate mentally with any creatures within the listed radius, as long as they share a language$/.exec(body))){
  return make('mental-communication-eligibility','origin',[op('composition.predicate',{capability:'mental-communication',sourceSenseLabel:m[1],sourceBinding:'owning-source-review',all:[{rangeBinding:'source-instance-listed-radius'},{sharedLanguage:true,actor:'origin',subject:'recipient'}]})],['composition.value-binding','composition.target-eligibility','composition.source-reference']);
 }
 if(body==="This doesn't give any special access to their thoughts, and communicates no more information than normal speech would"){
  return make('communication-scope','origin',[op('composition.predicate',{appliesTo:'owning-communication-capability',prohibitMindReading:true,informationScope:'normal-speech'})],['composition.source-reference']);
 }
 if((m=/^(The target|The creature) treats no one as an ally$/.exec(body))){
  return make('ally-relationship-override',roles[m[1]],[op('composition.attitude',{subject:roles[m[1]],toward:'all-other-creatures',policy:'not-allies',durationBinding:'owning-effect-review'})],['composition.instance-state','composition.predicate']);
 }
 if((m=/^(The target|The creature) believes (?:that )?everyone it sees is a (potential threat|mortal enemy)$/.exec(body))){
  // Beliefs are not a blanket command to attack.
  return make('perceived-threat-relationship',roles[m[1]],[op('composition.knowledge-state',{observer:roles[m[1]],fact:'perceived-threat',subject:'all-creatures-seen',value:m[2],durationBinding:'owning-effect-review'})],['composition.instance-state','composition.predicate','sense.consequences']);
 }
 if((m=/^(It|The target|The creature) uses its reactions and free actions against everyone, regardless of whether they were previously its allies, as determined by the GM$/.exec(body))){
  const actor=m[1]==='It'?prior:roles[m[1]];
  if(!actor)return null;
  return make('adjudicated-action-policy',actor,[op('composition.action-restriction',{actor,policy:'required-action',predicate:{anyActionCost:['reaction','free'],against:'all-other-creatures',ignorePriorAlliance:true},choiceBinding:'GM-adjudication',durationBinding:'owning-effect-review'})],['composition.choice','composition.instance-state','composition.predicate']);
 }
 // Avoid inventing a numeric limit where the source leaves it to the GM.
 if((m=/^The GM determines the maximum number of creatures (?:the monster|it) can swallow$/.exec(body))){
  return make('adjudicated-capacity','origin',[op('composition.counter',{owner:'origin',counter:'swallowed-creatures',maximumBinding:'GM-adjudication',scopeBinding:'owning-source-review'})],['composition.instance-state','composition.choice']);
 }
 // Target eligibility is a disjunction of explicitly bounded classes,
 // not a single maximum that would widen the magical-object allowance.
 if((m=/^You can target a (non-magical|magical) object of ([1-9][0-9]*) Bulk or less(?:, or a (non-magical|magical) object of ([1-9][0-9]*) Bulk or less)?$/.exec(body))){
  const alternatives=[{magical:m[1]==='magical',maxBulk:Number(m[2])}];
  if(m[3])alternatives.push({magical:m[3]==='magical',maxBulk:Number(m[4])});
  return make('object-bulk-eligibility','origin',[op('composition.target-eligibility',{...(scope.heightened?{heading:scope.heightened}:{}),targetKind:'object',predicate:{any:alternatives},count:1})],['composition.predicate','composition.target-eligibility',...(scope.heightened?['composition.rank-mode']:[])]);
 }
 if((m=/^If you target multiple creatures, you can choose a different disguise for each target, but none can impersonate a specific individual$/.exec(body))){
  return make('per-target-form-selection','origin',[op('composition.choice',{actor:'origin',kind:'form-per-target',provider:'owning-transformation-review',predicate:{allowSpecificIndividual:false},when:{recipientCountGreaterThan:1}})],['composition.target-fanout','composition.transform','composition.predicate']);
 }
 if(/^You can Dismiss each disguise individually or all collectively$/.test(body)){
  return make('per-instance-dismiss','origin',[op('composition.choice',{actor:'origin',kind:'dismiss-scope',options:['single-owned-disguise','all-owned-disguises'],provider:'owning-effect-instances-review'}),op('effect.dismiss',{actor:'origin',targetBinding:'preceding-choice',costBinding:'native-dismiss-review'})],['composition.instance-state','composition.sequence','resource.cost']);
 }
 // A rank patch affects only the specified policy; inherited fields are
 // explicitly review-bound rather than presumed to have been copied.
 if(scope.heightened&&(m=/^As ([1-9][0-9]*(?:st|nd|rd|th)), but you can choose disguises that impersonate specific individuals$/.exec(body))){
  return make('rank-form-policy-override','origin',[op('composition.rank-mode',{kind:'inherit',heading:scope.heightened,sourceRank:Number.parseInt(m[1]),sourceBlockBinding:'owning-source-rank-review'}),op('composition.transform',{policy:'appearance-choice',formBinding:'owning-transformation-review',eligibility:{allowSpecificIndividual:true}})],['composition.source-reference','composition.choice','composition.sequence']);
 }
 // Inheritance is a reference to another outcome, not a fresh roll.
 if(scope.degree&&(m=/^As (critical success|success|failure|critical failure)$/.exec(body))){
  if(degree[m[1]]===scope.degree)return null;
  return make('outcome-inheritance',null,[op('composition.branch',{policy:'inherit-outcome',sourceDegree:degree[m[1]],targetDegree:scope.degree,sourceBlockBinding:'owning-check-outcomes-review'})],['check.degree','composition.source-reference']);
 }
 if(scope.heightened&&(m=/^As ([1-9][0-9]*(?:st|nd|rd|th))$/.exec(body))){
  return make('rank-inheritance',null,[op('composition.rank-mode',{kind:'inherit',heading:scope.heightened,sourceRank:Number.parseInt(m[1]),sourceBlockBinding:'owning-source-rank-review'})],['composition.source-reference']);
 }
 return null;
}
