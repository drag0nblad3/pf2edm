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
