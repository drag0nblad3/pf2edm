// Reusable source-level mechanical declarations. All unresolved quantities,
// choices, and policies remain explicit review bindings, not runtime defaults.
const op=(primitive,input)=>({primitive,input});
const make=(kind,actor,steps,requires=[])=>({kind,actor,steps,requires:[...new Set(requires)].sort()});
const count={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const n=s=>count[s]??Number(s);
const actor=s=>s==='You'||s==='The monster'?'origin':s==='Each creature'?'each-recipient':'recipient';
const damage='acid|bleed|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|precision|slashing|sonic|spirit|vitality|void|positive|negative';
const quantity='(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\\s*[+-]\\s*[0-9]{1,4})?|[0-9]{1,4})';
const number='(?:one|two|three|four|five|six|seven|eight|nine|ten|[1-9][0-9]{0,2})';
export function referenceAtom(body,scope,prior){
 let m;
 // References to source-declared statistics are distinct from previous
 // rolls and settled damage. Do not roll or copy values at compile time.
 if((m=/^(The monster|You) (automatically )?deal(?:s)? (?:the damage of the listed Strike|the listed Strike's damage)(?: to (the target|the creature))?$/.exec(body))){
  return make('listed-strike-damage',actor(m[1]),[op('damage.combat-application',{recipient:m[3]?'recipient':'source-selected-recipient-review',damageBinding:'source-listed-strike-review',...(m[2]?{checkPolicy:'no-new-attack-roll'}:{checkBinding:'owning-check-review'})})],['damage.weapon','composition.value-binding','composition.source-reference']);
 }
 if((m=new RegExp('^(The target|The creature|Each creature|You|The monster) (?:takes?|suffers?) the listed amount of(?: ('+damage+'))? damage$').exec(body))){
  return make('listed-damage',actor(m[1]),[op('damage.combat-application',{recipient:actor(m[1]),damageBinding:'source-instance-listed-value',...(m[2]?{type:m[2]}:{damageTypeBinding:'source-instance-review'})})],['composition.value-binding','composition.source-reference']);
 }
 if((m=new RegExp('^(The target|The creature|Each creature|You|The monster) (?:regains?|recovers?) (?:the listed number of|the listed amount of) Hit Points$').exec(body))){
  return make('listed-healing',actor(m[1]),[op('vitality.healing',{recipient:actor(m[1]),valueBinding:'source-instance-listed-value'})],['composition.value-binding','composition.source-reference']);
 }
 // A basic save governs the damage packet; do not interpret the damage
 // as unconditional and then separately request a saving throw.
 if((m=new RegExp('^You deal ('+quantity+'|that amount of|the same amount of) ('+damage+') damage to (?:the target|the creature|it), and (?:it|the target|the creature) gets a basic (Fortitude|Reflex|Will) save$').exec(body))){
  if(body.includes('damage to it,')&&prior!=='recipient')return null;
  return make('basic-save-bound-damage','recipient',[op('check.roll',{kind:'save',actor:'recipient',statistic:m[3].toLowerCase(),basic:true,dcBinding:'owning-effect-review'}),op('damage.combat-application',{recipient:'recipient',type:m[2],...(m[1].includes('amount')?{formulaBinding:'preceding-amount-review'}:{formula:m[1].replace(/\s/g,'')}),multiplierBinding:'basic-save-degree'})],['composition.value-binding','composition.sequence','check.dc','check.degree','damage.basic-save']);
 }
 // Declarative source range is a parameter, not a movement instruction.
 if((m=/^The spell has a range of ([1-9][0-9]*) feet$/.exec(body))){
  return make('range-declaration',null,[op('composition.target-eligibility',{rangeFt:Number(m[1]),modeBinding:'owning-source-mode-review',...(scope.heightened?{heading:scope.heightened}:{})})],['composition.rank-mode','composition.source-reference']);
 }
 // Explicit recipient of an origin's effect is not the origin itself.
 if((m=new RegExp('^You (?:restore|heal) ('+quantity+'|that amount of|the same amount of) Hit Points(?: to the target)?$').exec(body))){
  // Without a named recipient, only an explicit preceding target
  // supplies the referent; otherwise leave the recipient review-bound.
  return make('origin-heals-recipient','recipient',[op('vitality.healing',{recipient:body.endsWith('to the target')||prior==='recipient'?'recipient':'source-selected-recipient-review',...(m[1].includes('amount')?{formulaBinding:'preceding-amount-review'}:{formula:m[1].replace(/\s/g,'')})})],['composition.value-binding']);
 }
 if((m=new RegExp('^You deal ('+quantity+'|that amount of|the same amount of) ('+damage+') damage to (?:the target|the creature|it)$').exec(body))){
  if(body.endsWith('to it')&&prior!=='recipient')return null;
  return make('origin-damages-recipient','recipient',[op('damage.combat-application',{recipient:'recipient',type:m[2],...(m[1].includes('amount')?{formulaBinding:'preceding-amount-review'}:{formula:m[1].replace(/\s/g,'')})})],['composition.value-binding']);
 }
 // Cardinality is a formula over action expenditure, not a new action.
 if((m=new RegExp('^For each additional action you (?:use|spend) when Casting (?:the|this) Spell, increase the number of ([a-z][a-z -]{0,35}) you (?:shoot|create|produce) by ('+number+'), to a maximum of ('+number+') [a-z][a-z -]{0,35} for ('+number+') actions$','i').exec(body))){
  return make('action-count-scaling','origin',[op('composition.rank-mode',{kind:'action-mode-scaling',statistic:'output-count',outputLabel:m[1],increment:n(m[2]),maximum:n(m[3]),maxActions:n(m[4]),baseBinding:'owning-action-mode-review',per:'additional-cast-action'})],['composition.value-binding','composition.counter','resource.cost']);
 }
 if(scope.heightened&&(m=new RegExp('^You (?:shoot|create|produce) ('+number+') additional ([a-z][a-z -]{0,35}) with each action you spend$','i').exec(body))){
  return make('rank-action-count-increment','origin',[op('composition.rank-mode',{kind:'increment',heading:scope.heightened,statistic:'output-count',outputLabel:m[2],increment:n(m[1]),per:'cast-action',baseBinding:'owning-action-mode-review'})],['composition.value-binding','composition.counter','resource.cost']);
 }
 if((m=/^You choose the target for each ([a-z][a-z -]{0,35}) individually$/.exec(body))){
  return make('independent-output-target','origin',[op('composition.choice',{actor:'origin',kind:'target-per-output',outputLabel:m[1],provider:'owning-eligible-targets-review',distinct:false,selectionBinding:'source-output-count-review'})],['composition.target-fanout','composition.target-eligibility','composition.value-binding']);
 }
 if((m=new RegExp('^You can target up to ('+number+') willing creatures$').exec(body))){
  return make('willing-target-count','origin',[op('composition.target-eligibility',{...(scope.heightened?{heading:scope.heightened}:{}),targetKind:'creatures',max:n(m[1]),predicate:{willing:true},minBinding:'requires-review'})],['composition.choice','composition.target-fanout',...(scope.heightened?['composition.rank-mode']:[])]);
 }
 // Source-owned suppression never removes unrelated properties.
 if((m=/^This (?:doesn't|does not) change the item's non-magical properties$/.exec(body))){
  return make('preserve-mundane-properties',null,[op('composition.suppression',{target:'recipient-magical-properties',policy:'preserve',preserve:'nonmagical-properties',binding:'owning-suppression-review'})],['composition.item-mutation','composition.instance-state']);
 }
 if((m=/^If the target is an artifact or similar item, you automatically fail$/.exec(body))){
  return make('artifact-check-exception','origin',[op('composition.branch',{when:{recipient:{kind:'artifact-or-similar-item',classificationBinding:'source-or-GM-review'}},then:[op('composition.check-adjustment',{policy:'force-degree',degree:'failure',checkBinding:'owning-check-review'})]})],['composition.predicate','check.degree','composition.value-binding']);
 }
 if((m=/^You must have (seen|heard) an individual to replicate its (appearance|voice)$/.exec(body))){
  if((m[1]==='seen')!==(m[2]==='appearance'))return null;
  return make('historical-form-eligibility','origin',[op('composition.predicate',{history:{actor:'origin',target:'selected-individual',event:m[1]==='seen'?'seen':'heard',window:'previously'},qualifies:{operation:'replicate',aspect:m[2]}})],['composition.target-history','composition.choice']);
 }
 if(body==='You must have seen an individual to replicate its appearance, and must have heard its voice to replicate its voice'){
  const a=referenceAtom('You must have seen an individual to replicate its appearance',scope,prior),b=referenceAtom('You must have heard an individual to replicate its voice',scope,prior);
  return make('historical-form-eligibility','origin',[...a.steps,...b.steps],[...a.requires,...b.requires,'composition.sequence']);
 }
 return null;
}
