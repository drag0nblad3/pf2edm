// Full-sentence grammar for composable conditional effects and creature
// lifecycle policies. Do not dispatch by content name, glossary key or UUID.
const op=(primitive,input)=>({primitive,input});
const result=(family,steps,requires=[])=>({family,steps,requires});
const dice='(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\\+[0-9]{1,4})?|[1-9][0-9]{0,3})';
const damage='acid|bleed|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|slashing|sonic|spirit|vitality|void|positive|negative';
const interval='([1-9][0-9]{0,3}) (rounds?|minutes?|hours?|days?)';
const save='Fortitude|Reflex|Will';
const refPattern='@UUID\\[([^\\]]+)\\](?:\\{([^}]+)\\})?';
function reference(ctx,ref,label,type,names){
 const link=ctx.resolveRef(ref),doc=ctx.getDocument(link.targetId);
 if(!['exact-source','name-review'].includes(link.status)||doc?.type!==type||names&&!names.includes(doc.name)||label&&label!==doc.name)return null;
 return {reference:ref,targetId:doc.id,name:doc.name,status:link.status};
}
const expiry={kind:'turn-boundary',actor:'origin',boundary:'end',occurrence:'next'};
export function compositionProse(body,scope,ctx){
 let m;
 // Census-reviewed narrative introductions: preserve the complete raw
 // paragraph, lower only the explicit mechanical sentence. No general
 // rule that an introductory sentence is flavor.
 const intro=/^(?:To the target, your words are honey and your visage seems bathed in a dreamy haze\.|You grace the target's mind, boosting its mental defenses and healing its wounds\.) (.+)$/.exec(body);
 if(intro){
  const rest=compositionProse(intro[1],scope,ctx);
  if(rest&&['history-predicated-save-modifier','healing-and-predicated-modifier'].includes(rest.family))return {...rest,narrativePrefix:body.slice(0,body.length-intro[1].length).trim()};
 }
 // This is a named input binding, not a claim that the preceding damage
 // or healing packet has already been identified or evaluated.
 if((m=new RegExp('^If the target is a willing (living|undead) creature, you restore ('+dice+') Hit Points\\.$').exec(body))){
  return result('trait-gated-healing',[op('composition.branch',{when:{recipient:{trait:m[1],willing:true}},then:[op('vitality.healing',{recipient:'recipient',formula:m[2]})]})],['composition.predicate','vitality.healing','composition.value-binding']);
 }
 if((m=new RegExp('^If the target is (living|undead), you deal (that amount of|'+dice+') ('+damage+') damage to it, and it gets a basic ('+save+') save\\.$').exec(body))){
  return result('trait-gated-basic-save-damage',[op('composition.branch',{when:{recipient:{trait:m[1]}},then:[op('check.roll',{kind:'save',statistic:m[4].toLowerCase(),actor:'recipient',basic:true,dcBinding:'requires-review'}),op('damage.combat-application',{recipient:'recipient',type:m[3],formula:m[2]==='that amount of'?null:m[2],formulaBinding:m[2]==='that amount of'?'prior-amount-review':null,multiplierBinding:'basic-save-degree'})]})],['composition.predicate','composition.sequence','composition.value-binding','check.roll','check.dc','check.degree','damage.combat-application','damage.basic-save']);
 }
 if((m=new RegExp('^The target regains ('+dice+') Hit Points when you Cast the Spell and gains a \\+([1-9][0-9]?) (status|circumstance|item) bonus to saves against (mental|fear|poison|disease) effects for the duration\\.$').exec(body))){
  return result('healing-and-predicated-modifier',[op('vitality.healing',{recipient:'recipient',formula:m[1],timing:'cast-settlement'}),op('effect.check-modifier',{recipient:'recipient',value:Number(m[2]),type:m[3],selector:'saving-throws',predicate:{incomingEffectTrait:m[4]},durationBinding:'owning-effect'})],['composition.predicate','composition.sequence','composition.value-binding','modifier.typed-stacking','composition.instance-state','effect.duration']);
 }
 if((m=new RegExp('^(?:The target|It) must attempt a ('+save+') save, with a \\+([1-9][0-9]?) circumstance bonus if you or your allies recently threatened it or used hostile actions against it\\.$').exec(body))){
  return result('history-predicated-save-modifier',[op('check.roll',{kind:'save',statistic:m[1].toLowerCase(),actor:'recipient',dcBinding:'requires-review',modifiers:[op('effect.check-modifier',{recipient:'recipient',type:'circumstance',value:Number(m[2]),selector:'this-save',predicate:{history:{actors:['origin','origin-allies'],target:'recipient',anyEvents:['threat','hostile-action'],window:'recently-source-review'}}})]})],['effect.check-modifier','modifier.typed-stacking','composition.predicate','composition.target-history','check.dc','check.degree']);
 }
 if((m=new RegExp('^A creature that first enters the area must attempt a ('+save+') save\\.$').exec(body))){
  return result('first-entry-save',[op('composition.event-trigger',{event:'zone-enter',actor:'entering-creature',zone:'owning-zone',when:{entry:'first-source-instance'},then:[op('check.roll',{kind:'save',statistic:m[1].toLowerCase(),actor:'event-creature',dcBinding:'source-instance-review'})]})],['composition.zone','composition.target-history','composition.instance-state','check.roll','check.dc','check.degree']);
 }
 if((m=/^Regardless of the result of the saving throw, the creature is temporarily immune to this monster's ([A-Za-z][A-Za-z -]{0,80}) for ([1-9][0-9]{0,3}) (rounds?|minutes?|hours?|days?)\.$/.exec(body))){
  return result('source-labeled-immunity',[op('composition.immunity-window',{recipient:'recipient',sourceOwner:'origin',sourceLabel:m[1],sourceBinding:'owning-or-referenced-source-review',outcomePolicy:'all-degrees',duration:{value:Number(m[2]),unit:m[3]}})],['composition.instance-state','composition.source-reference','effect.duration','check.degree']);
 }
 if(scope.degree&&body==='For the first action on its next turn, the creature must use a single action to do as you command.'){
  return result('command-first-action',[op('composition.action-restriction',{actor:'recipient',policy:'required-action',turn:{occurrence:'next',owner:'recipient'},actionSlots:{first:1,count:1},choiceBinding:'origin-command-legality-review'})],['composition.choice','composition.instance-state','action.turn-budget','composition.event-trigger']);
 }
 if(scope.degree&&body==='The target must use all its actions on its next turn to obey your command.'){
  return result('command-turn-budget',[op('composition.action-restriction',{actor:'recipient',policy:'required-action',turn:{occurrence:'next',owner:'recipient'},actionSlots:{kind:'all-available'},choiceBinding:'origin-command-legality-review'})],['composition.choice','composition.instance-state','action.turn-budget','composition.event-trigger']);
 }
 if(scope.section==='Frequency'&&body==='once per day, plus overcharge'){
  return result('frequency-exception',[op('resource.frequency',{count:1,period:'day',owner:'origin',exception:{kind:'overcharge',binding:'source-rule-review'}})],['resource.recovery','composition.counter','composition.predicate','composition.source-reference']);
 }
 if(scope.section==='Requirements'&&body==='The monster hit the same enemy with two consecutive Strikes of the listed type in the same round.'){
  return result('consecutive-attack-requirement',[op('composition.predicate',{history:{actor:'origin',action:'strike',degreeAtLeast:'success',sameRecipient:true,consecutive:true,count:2,window:'same-round',strikeBinding:'source-instance-listed-strike-review'}})],['composition.target-history','composition.value-binding','action.strike','check.degree']);
 }
 if(scope.section==='Effect'&&body==="The monster automatically deals that Strike's damage again to the enemy."){
  return result('repeat-bound-strike-damage',[op('damage.combat-application',{recipient:'history-recipient',damageBinding:'source-listed-strike-review',checkPolicy:'no-new-attack-roll',rollReuse:'requires-review'})],['composition.target-history','composition.value-binding','damage.weapon']);
 }
 if(scope.section==='Effect'&&(m=/^The monster makes a (melee|ranged) Strike\. This counts as (two|three) attacks when calculating the monster's multiple attack penalty\. If this Strike hits, the monster deals an extra die of weapon damage\.$/.exec(body))){
  return result('strike-with-map-and-extra-die',[op('action.subordinate',{actor:'origin',action:'strike',attackKind:m[1],map:{increment:m[2]==='two'?2:3,apply:'native'},costBinding:'requires-review',damageAdjustment:{when:{degreeAtLeast:'success'},extraWeaponDice:1,dieBinding:'native-weapon'}})],['action.strike','attack.map','check.degree','composition.damage-adjustment','damage.weapon','composition.value-binding']);
 }
 if((m=new RegExp("^This monster regains the listed number of Hit Points each round at the beginning of its turn\\. Its "+refPattern+" condition never increases beyond Dying ([1-9]) as long as its regeneration is active\\. However, if it takes damage of a type listed in the regeneration entry, its regeneration deactivates until the end of its next turn\\. Deactivate the regeneration before applying any damage of a listed type, since that damage might kill the monster by bringing it to Dying ([1-9])\\.$").exec(body))){
  const dying=reference(ctx,m[1],m[2],'condition',['Dying']);if(!dying)return;
  return result('damage-suppressed-periodic-healing',[op('composition.event-trigger',{event:'turn-start',actor:'origin',when:{sourceActive:true},then:[op('vitality.healing',{recipient:'origin',valueBinding:'source-instance-listed-value'})]}),op('composition.derived-mutation',{recipient:'origin',statistic:'dying-value-cap',value:Number(m[3]),condition:dying,when:{sourceActive:true}}),op('composition.event-trigger',{event:'pre-damage',actor:'origin',when:{damageTypeBinding:'source-instance-listed-types'},then:[op('composition.suppression',{target:'owning-source',duration:expiry,order:'before-damage-application'})]})],['vitality.healing','vitality.dying-threshold','condition.value','composition.suppression','composition.instance-state','composition.predicate','composition.value-binding','effect.duration']);
 }
 if(body==='The monster can cast its at-will spells any number of times without using up spell slots.'){
  return result('unlimited-spell-resource-policy',[op('resource.cost',{resource:'spell-slot',policy:'waive',predicate:{spellAcquisitionMode:'at-will'},sourceBinding:'owned-spell-list-review'})],['spell.cast','composition.predicate','composition.source-reference']);
 }
 if(body==='A constant spell affects the monster without the monster needing to cast it, and its duration is unlimited. If a constant spell gets counteracted, the monster can reactivate it by spending the normal spellcasting actions the spell requires.'){
  return result('constant-effect-reacquisition',[op('composition.grant',{sourceBinding:'constant-spell-list-review',recipient:'origin',activation:'constant',duration:{kind:'unlimited'}}),op('composition.event-trigger',{event:'counteracted',sourceBinding:'granted-instance',then:[op('composition.choice',{actor:'origin',action:'reactivate-owning-effect',costBinding:'normal-selected-spell-cast-cost'})]})],['effect.duration','effect.counteract','resource.cost','spell.cast','composition.source-reference','composition.instance-state']);
 }
 if(body==="This monster can see in all directions simultaneously and therefore can't be flanked."){
  return result('flanking-immunity',[op('composition.predicate',{recipient:'origin',capability:'all-around-vision'}),op('composition.suppression',{target:'flanking-derived-penalty-or-condition',recipient:'origin',scope:'flanking-only'})],['target.flanking','sense.consequences','composition.instance-state']);
 }
 if(body==="The monster doesn't breathe and is immune to effects that require breathing."){
  return result('breathing-requirement-immunity',[op('composition.derived-mutation',{recipient:'origin',statistic:'requires-breathing',value:false}),op('composition.predicate',{recipient:'origin',immunity:{effectRequiresBreathing:true}})],['composition.instance-state','composition.target-eligibility']);
 }
 if(body==='The monster changes its shape indefinitely.'){
  return result('indefinite-form-change',[op('composition.transform',{recipient:'origin',formBinding:'source-defined-choice-review',duration:{kind:'unlimited'}})],['composition.choice','composition.instance-state','effect.duration']);
 }
 if(body==='It can use this action again to return to its natural shape or adopt a new shape.'){
  return result('form-replacement-choice',[op('composition.choice',{actor:'origin',options:['natural-form','source-defined-form'],provider:'owning-transformation-source-review'}),op('composition.transform',{recipient:'origin',policy:'replace-owning-form',selectionBinding:'preceding-choice'})],['composition.transform','composition.instance-state','composition.sequence']);
 }
 if(body==="The monster doesn't gain any special abilities of the new shape, only its physical form."){
  return result('form-acquisition-restriction',[op('composition.transform',{recipient:'origin',policy:'physical-form-only',grantNewFormAbilities:false,formBinding:'owning-transformation-review'})],['composition.instance-state','composition.grant']);
 }
 if((m=new RegExp('^This makes it '+refPattern+' to all creatures, though the creatures can attempt to find the target, making it '+refPattern+' to them instead\\.$').exec(body))){
  const initial=reference(ctx,m[1],m[2],'condition',['Undetected']),after=reference(ctx,m[3],m[4],'condition',['Hidden']);if(!initial||!after)return;
  return result('observer-relative-detection',[op('detection.observer-state',{subject:'recipient',observers:'all-creatures',state:initial,scopeBinding:'owning-effect-review'}),op('composition.event-trigger',{event:'successful-detection-review',subject:'recipient',observer:'individual-detecting-creature',then:[op('detection.observer-state',{subject:'recipient',observers:'event-observer',state:after})]})],['detection.seek','composition.instance-state','composition.target-history','composition.source-reference']);
 }
 if((m=new RegExp('^Attempt a counteract check against the target\\.$').exec(body)))return result('counteract-request',[op('effect.counteract',{actor:'origin',recipient:'recipient',rankBinding:'owning-source-review',dcBinding:'target-source-review'})],['check.roll','check.dc','check.degree','composition.value-binding']);
 if((m=new RegExp('^If you successfully counteract a magic item, the item becomes a mundane item of its type for '+interval+'\\.$').exec(body))){
  return result('counteract-item-suppression',[op('composition.branch',{when:{counteract:'success',recipientKind:'magic-item'},then:[op('composition.suppression',{target:'recipient-magical-properties',preserve:'nonmagical-properties',duration:{value:Number(m[1]),unit:m[2]}})]})],['effect.counteract','composition.suppression','composition.item-mutation','effect.duration','composition.predicate']);
 }
}
