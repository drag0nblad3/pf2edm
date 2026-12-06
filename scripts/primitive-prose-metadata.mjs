// Source metadata is a declaration, not a second application of its effect.
// Keep explicit action glyphs, spell/rank choices, and unresolved bindings.
const op=(primitive,input)=>({primitive,input});
const result=(family,steps,requires=[])=>({family,steps,requires});
const units='rounds?|turns?|minutes?|hours?|days?|weeks?|months?';
const dice='(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\\+[0-9]{1,4})?|[1-9][0-9]{0,3})';
const conditionRef='@UUID\\[([^\\]]+)\\](?:\\{([^}]+)\\})?';
const countWord={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
function cost(glyph){
 if(/^[123]$/.test(glyph))return {kind:'actions',actions:Number(glyph)};
 if(glyph==='F')return {kind:'free'};
 if(glyph==='R')return {kind:'reaction'};
 // Old "A" glyph has no mapping in the pinned getActionGlyph helper.
 // Preserve it, but don't infer an action number from visual similarity.
 return {kind:'unresolved-glyph',glyph};
}
export function metadataProse(body,scope){
 let m;
 if(scope.section==='Activate'){
  if(body==='Cast a Spell')return result('activation-spell-cost',[op('resource.cost',{kind:'selected-spell-cast-cost',source:'activation'}),op('action.subordinate',{action:'cast-spell',actor:'origin',costBinding:'selected-spell'})],['spell.cast','composition.choice','composition.rank-mode']);
  m=/^<span class="action-glyph">([123FRA])<\/span>(?: (Interact|Strike|Cast a Spell|\((?:concentrate|manipulate)(?:, (?:concentrate|manipulate))*\)))?$/.exec(body);
  if(m){
   const declaration=cost(m[1]),traitText=m[2]?.startsWith('(')?m[2].slice(1,-1):null;
   const action=traitText?null:m[2]??null;
   const needs=['action.spend'];
   if(declaration.kind==='reaction')needs.push('action.reaction-window','composition.event-trigger');
   if(declaration.kind==='unresolved-glyph')needs.push('composition.prose-review');
   if(action==='Strike')needs.push('action.strike','action.subordinate');
   if(action==='Interact')needs.push('action.interact','action.subordinate');
   if(action==='Cast a Spell')needs.push('spell.cast','action.subordinate');
   return result('activation-glyph',[op('resource.cost',{...declaration,source:'activation',action,traits:traitText?traitText.split(', '):[],costBinding:declaration.kind==='unresolved-glyph'?'requires-review':'declared-not-paid'})],needs);
  }
 }
 if(scope.section===null&&(m=/^<span class="action-glyph">([123])<\/span> (to|or) <span class="action-glyph">([123])<\/span>$/.exec(body))){
  const a=Number(m[1]),b=Number(m[3]);if(a>=b)return;
  return result('variable-action-cost',[op('resource.cost',{kind:m[2]==='to'?'range':'choice',min:a,max:b,source:'action-glyph'})],['composition.choice','composition.rank-mode']);
 }
 if(scope.section==='Maximum Duration'&&(m=new RegExp('^([1-9][0-9]{0,3}) ('+units+')(?:\\.)?$').exec(body))){
  return result('maximum-duration',[op('effect.duration',{kind:'maximum',value:Number(m[1]),unit:m[2]})],['composition.instance-state','composition.time-cost']);
 }
 if(scope.section==='Frequency'&&(m=new RegExp('^(once|twice|[1-9][0-9]{0,2} times) per ([1-9][0-9]{0,3}) ('+units+')(?:\\.)?$').exec(body))){
  const count=m[1]==='once'?1:m[1]==='twice'?2:Number(m[1].split(' ')[0]);
  return result('interval-frequency',[op('resource.frequency',{count,period:{value:Number(m[2]),unit:m[3]},owner:'origin'})],['resource.recovery','composition.counter','composition.time-cost']);
 }
 if(scope.section==='Saving Throw'&&(m=/^@Check\[(fortitude|reflex|will)(?:\|dc:([1-9][0-9]{0,2}))?(?:\|basic(?::(true|false))?)?\](?:\.)?$/.exec(body))){
  return result('save-declaration',[op('check.roll',{kind:'save',statistic:m[1],dc:m[2]?Number(m[2]):null,basic:m[3]?m[3]==='true':/\|basic\]/.test(body),role:'declaration-not-trigger',actorBinding:'requires-review'})],['check.dc','check.degree']);
 }
 if(scope.heightened&&(m=new RegExp('^The (damage|healing) increases by ('+dice+')\\.$').exec(body))){
  return result('heightening-increment',[op('composition.rank-mode',{kind:'increment',heading:scope.heightened,statistic:m[1],formula:m[2],packetBinding:'requires-review'})],['composition.value-binding',m[1]==='damage'?'damage.combat-application':'vitality.healing']);
 }
 if(scope.heightened&&(m=/^You can target up to (one|two|three|four|five|six|seven|eight|nine|ten|[1-9][0-9]?) (creatures|objects)\.$/.exec(body))){
  return result('heightened-target-count',[op('composition.target-eligibility',{heading:scope.heightened,max:countWord[m[1]]??Number(m[1]),targetKind:m[2],minBinding:'requires-review'})],['composition.rank-mode','composition.target-fanout']);
 }
 if(scope.section==='Trigger'&&body==="A creature within the monster's reach uses a manipulate action or a move action, makes a ranged attack, or leaves a square during a move action it's using."){
  // Exact complete trigger grammar; one disjunction with four event forms.
  return result('reaction-trigger-disjunction',[op('composition.event-trigger',{subject:'other-creature',predicate:{within:'origin-reach'},any:[{event:'action-use',trait:'manipulate'},{event:'action-use',trait:'move'},{event:'ranged-attack'},{event:'leave-square-during-move'}],timingBinding:'requires-review'})],['composition.predicate','action.reaction-window','target.reach']);
 }
 if(scope.section==='Effect'&&(m=/^The monster attempts a melee Strike against the triggering creature\. If the attack is a critical hit and the trigger was a manipulate action, the monster disrupts that action\. This Strike doesn't count toward the monster's multiple attack penalty, and its multiple attack penalty doesn't apply to this Strike\.$/.exec(body))){
  return result('reaction-strike-disruption',[op('action.subordinate',{actor:'origin',action:'strike',attackKind:'melee',recipient:'triggering-creature',map:{apply:false,increment:false},costBinding:'requires-review'}),op('composition.branch',{on:'attack-degree-and-trigger',when:{degree:'criticalSuccess',triggerTrait:'manipulate'},then:[op('action.disrupt',{target:'triggering-action'})]})],['action.strike','attack.map','check.degree','action.disrupt','action.reaction-window','composition.sequence','composition.predicate']);
 }
}
export function commonCompound(body,scope,context,atomic){
 let m;
 // Two explicit linked conditions. Preserve ambiguous final duration
 // attachment as unresolved scope rather than assigning it to both.
 if((m=new RegExp('^(The target|The creature) (?:is|becomes) ('+conditionRef+') and ('+conditionRef+')(?: for ([1-9][0-9]{0,2}) ('+units+'))?\\.$').exec(body))){
  const left=atomic(m[1]+' is '+m[2]+'.',scope,context),right=atomic(m[1]+' is '+m[5]+'.',scope,context);
  if(left&&right)return result('condition-conjunction',[op('composition.sequence',{steps:[...left.steps,...right.steps],durationAttachment:m[8]?{value:Number(m[8]),unit:m[9],scopeBinding:'requires-review'}:null})],[...new Set(['condition.apply','composition.instance-state',...left.requires,...right.requires,...(m[8]?['effect.duration']:[])])]);
 }
 if((m=new RegExp("^The monster deals the listed amount of damage to any number of creatures "+conditionRef+" or "+conditionRef+" by it\\. Each of those creatures can attempt a basic Fortitude save with the listed DC\\.$").exec(body))){
  const left=atomic('The creature is @UUID['+m[1]+']'+(m[2]?'{'+m[2]+'}':'')+'.',scope,context);
  const right=atomic('The creature is @UUID['+m[3]+']'+(m[4]?'{'+m[4]+'}':'')+'.',scope,context);
  if(left&&right){
   const conditions=[left.steps[0].input,right.steps[0].input].map(x=>({id:x.conditionId,name:x.name,referenceStatus:x.referenceStatus??'exact-source',sourceOwner:'origin'}));
   return result('owner-condition-targeted-save',[op('composition.target-eligibility',{choose:'any-number',predicate:{anyConditions:conditions}}),op('check.roll',{kind:'save',statistic:'fortitude',actor:'each-recipient',dcBinding:'source-instance-listed-value',basic:true}),op('damage.combat-application',{recipient:'each-recipient',damageBinding:'source-instance-listed-value',multiplierBinding:'basic-save-degree'})],['composition.target-fanout','composition.value-binding','composition.predicate','condition.apply','check.dc','check.degree','damage.basic-save','composition.sequence']);
  }
 }
}
