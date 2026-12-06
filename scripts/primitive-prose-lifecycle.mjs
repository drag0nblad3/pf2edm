// Shared source declaration grammar. All operations are review candidates;
// rank patches and event policies are not independent runtime effects.
const op=(primitive,input)=>({primitive,input});
const result=(family,steps,requires=[])=>({family,steps,requires});
const dice='(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\\+[0-9]{1,4})?|[1-9][0-9]{0,3})';
const interval='([1-9][0-9]{0,3}) (rounds?|minutes?|hours?|days?)';
const saveTypes='Fortitude|Reflex|Will';
const wordCounts={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const count=x=>wordCounts[x]??Number(x);
const attitudes=['Hostile','Unfriendly','Indifferent','Friendly','Helpful'];
const event=(actor)=>({event:'hostile-action',actor,against:actor==='origin'?'recipient':'requires-review'});
const rank=(scope,patch)=>op('composition.rank-mode',{heading:scope.heightened,...patch});
const expiry=(actor,enabled=true)=>op('composition.event-trigger',{...event(actor),policy:enabled?'end-owning-effect':'remove-end-trigger',triggerBinding:'requires-review'});
function getRef(context,reference,types){
 const link=context.resolveRef(reference),doc=context.getDocument(link.targetId);
 if(!['exact-source','name-review'].includes(link.status)||!types.includes(doc?.type))return;
 return {reference,targetId:doc.id,name:doc.name,type:doc.type,referenceStatus:link.status};
}
function attitude(value,context){
 if(attitudes.includes(value))return {value,referenceStatus:'literal-attitude'};
 const m=/^@UUID\[([^\]]+)\](?:\{([^}]+)\})?$/.exec(value);
 if(!m)return;
 const ref=getRef(context,m[1],['condition']);
 if(ref&&attitudes.includes(ref.name)&&(!m[2]||m[2]===ref.name))return {value:ref.name,...ref};
}
export function lifecycleProse(body,scope,context){
 let m;
 if(scope.heightened){
  if((m=new RegExp('^The (?:spell|effect) lasts '+interval+', but it doesn.t end if the target uses a hostile action\\.$').exec(body))){
   return result('rank-duration-trigger-override',[rank(scope,{kind:'patch',duration:{value:Number(m[1]),unit:m[2]},events:[expiry('recipient',false)]})],['effect.duration','composition.event-trigger','composition.instance-state']);
  }
  if((m=/^The duration lasts until the next time you make your daily preparations(?:, and you can target up to ([1-9][0-9]?|one|two|three|four|five|six|seven|eight|nine|ten) (creatures|objects))?\.$/.exec(body))){
   return result('rank-preparation-expiry',[rank(scope,{kind:'patch',duration:{event:'daily-preparations',owner:'origin',occurrence:'next'},...(m[1]?{target:{max:count(m[1]),kind:m[2],minBinding:'requires-review'}}:{})})],['effect.duration','composition.event-trigger','composition.instance-state',...(m[1]?['composition.target-eligibility','composition.target-fanout']:[])]);
  }
  if((m=/^As the ([1-9]|10)(?:st|nd|rd|th)-rank version, but the duration is unlimited\.$/.exec(body))){
   return result('rank-inherited-duration',[rank(scope,{kind:'inherit-with-patch',sourceRank:Number(m[1]),duration:{kind:'unlimited'}})],['effect.duration','composition.instance-state']);
  }
  if((m=new RegExp('^The amount of (healing|damage) increases by ('+dice+')\\.$').exec(body))){
   return result('rank-amount-increment',[rank(scope,{kind:'increment',statistic:m[1],formula:m[2],packetBinding:'requires-review'})],['composition.value-binding',m[1]==='healing'?'vitality.healing':'damage.combat-application']);
  }
  if((m=new RegExp('^The amount of healing or damage increases by ('+dice+'), and the extra healing for the ([123])-action version increases by ('+dice+')\\.$').exec(body))){
   return result('rank-mode-multiple-increments',[rank(scope,{kind:'increments',changes:[{statistic:'healing-or-damage',formula:m[1],packetBinding:'base-packet'},{statistic:'extra-healing',actions:Number(m[2]),formula:m[3],packetBinding:'mode-extra-healing'}]})],['composition.value-binding','vitality.healing','damage.combat-application']);
  }
  if((m=new RegExp('^The (?:spell|effect) lasts '+interval+'\\.$').exec(body)))return result('rank-duration',[rank(scope,{kind:'patch',duration:{value:Number(m[1]),unit:m[2]}})],['effect.duration']);
 }
 // Exact standalone mode clauses. Legacy casting components remain literal
 // source evidence; don't map them to remaster traits or infer a mode target.
 if((m=/^<span class="action-glyph">([123])<\/span> (?:<strong>)?(?:\((concentrate|manipulate|somatic|verbal|material)(?:, (concentrate|manipulate|somatic|verbal|material))?\))(?:<\/strong>)? The spell has a range of (touch|[1-9][0-9]{0,3} feet)\.$/.exec(body))||
    (m=/^<span class="action-glyph">([123])<\/span> The spell has a range of (touch|[1-9][0-9]{0,3} feet)\.$/.exec(body))){
  const components=m.length===5?[m[2],m[3]].filter(Boolean):[],range=m.at(-1);
  return result('mode-range',[op('composition.rank-mode',{kind:'action-mode',actions:Number(m[1]),sourceComponents:components,range:range==='touch'?{kind:'touch'}:{kind:'distance',feet:Number(range.split(' ')[0])}})],['resource.cost','target.reach','composition.choice']);
 }
 if((m=new RegExp('^<span class="action-glyph">([123])</span> (?:<strong>)?\\((concentrate|manipulate|somatic|verbal|material)(?:, (concentrate|manipulate|somatic|verbal|material))?\\)(?:</strong>)? The spell has a range of ([1-9][0-9]{0,3}) feet\\. If you.re healing a living creature, increase the Hit Points restored by ('+dice+')\\.$').exec(body))){
  return result('mode-conditional-healing',[op('composition.rank-mode',{kind:'action-mode',actions:Number(m[1]),sourceComponents:[m[2],m[3]].filter(Boolean),range:{kind:'distance',feet:Number(m[4])},effect:op('composition.branch',{when:{operation:'healing',recipientTrait:'living'},then:[op('vitality.healing',{kind:'increase',formula:m[5],packetBinding:'owning-healing-packet'})]})})],['resource.cost','target.reach','composition.choice','composition.branch','composition.predicate','composition.value-binding','vitality.healing']);
 }
 if((m=/^<span class="action-glyph">([123])<\/span> (?:<strong>)?\((concentrate|manipulate|somatic|verbal|material)(?:, (concentrate|manipulate|somatic|verbal|material))?\)(?:<\/strong>)? You disperse (vital|void|positive|negative) energy in a @Template\[emanation\|distance:([1-9][0-9]{0,3})\]\. This targets all living and undead creatures in the (burst|emanation)\.$/.exec(body))){
  return result('mode-area-targets',[op('composition.rank-mode',{kind:'action-mode',actions:Number(m[1]),sourceComponents:[m[2],m[3]].filter(Boolean),area:{shape:'emanation',feet:Number(m[5]),sourceTargetWording:m[6]},target:{kind:'creatures',all:true,anyTraits:['living','undead']},energy:m[4],geometryBinding:m[6]==='burst'?'conflicting-source-wording-review':'requires-review'})],['resource.cost','target.area','composition.target-eligibility','composition.target-fanout','composition.predicate','composition.choice']);
 }
 if((m=/^If (you|the target) use(?:s)? hostile actions? against (the target|you), the (spell|effect) ends\.$/.exec(body))){
  if((m[1]==='you')===(m[2]==='you'))return;
  return result('hostile-action-expiry',[op('composition.event-trigger',{event:'hostile-action',actor:m[1]==='you'?'origin':'recipient',against:m[2]==='you'?'origin':'recipient',policy:'end-owning-effect',triggerBinding:'requires-review'})],['effect.duration','composition.instance-state']);
 }
 if((m=/^If the target uses a hostile action, the (spell|effect) ends\.$/.exec(body)))return result('hostile-action-expiry',[expiry('recipient')],['effect.duration','composition.instance-state']);
 if(/^You can Dismiss the (?:spell|effect)\.$/.test(body))return result('dismiss-permission',[op('effect.dismiss',{actor:'origin',effect:'owning-effect',costBinding:'native-dismiss'})],['composition.instance-state']);
 if(scope.degree&&(m=/^The target is unaffected and aware you tried to charm it\.$/.exec(body)))return result('unaffected-awareness',[op('composition.branch',{recipient:'recipient',outcome:'unaffected'}),op('composition.knowledge-state',{observer:'recipient',fact:'origin-attempted-charm',value:true})],['check.degree','composition.instance-state']);
 if(scope.degree&&(m=/^The target's attitude becomes (.+?) toward you, and it can't use hostile actions against you\.$/.exec(body))){
  const a=attitude(m[1],context);if(a)return result('attitude-restriction',[op('composition.attitude',{subject:'recipient',toward:'origin',...a}),op('composition.action-restriction',{actor:'recipient',against:'origin',predicate:{hostile:true},durationBinding:'owning-effect'})],['composition.instance-state','composition.predicate']);
 }
 if(scope.degree&&(m=/^The target's attitude becomes (.+?) toward you\. If it was (Hostile|Unfriendly|Indifferent|Friendly|Helpful), it becomes (.+?)\. It can't use hostile actions against you\.$/.exec(body))){
  const base=attitude(m[1],context),upgrade=attitude(m[3],context);if(base&&upgrade)return result('attitude-conditional-restriction',[op('composition.branch',{on:'pre-effect-attitude',when:{equals:m[2],subject:'recipient',toward:'origin'},then:[op('composition.attitude',{subject:'recipient',toward:'origin',...upgrade})],otherwise:[op('composition.attitude',{subject:'recipient',toward:'origin',...base})]}),op('composition.action-restriction',{actor:'recipient',against:'origin',predicate:{hostile:true},durationBinding:'owning-effect'})],['composition.attitude','composition.instance-state','composition.predicate','composition.sequence','composition.source-reference']);
 }
 if(scope.degree&&body==='The target is unaffected but thinks your spell was something harmless instead of charm, unless it identifies the spell.')return result('unaffected-conditional-awareness',[op('composition.branch',{recipient:'recipient',outcome:'unaffected'}),op('composition.branch',{on:'spell-identification',when:{identified:false,observer:'recipient'},then:[op('composition.knowledge-state',{observer:'recipient',fact:'spell-appeared-harmless',value:true})]})],['composition.knowledge-state','composition.predicate','composition.instance-state']);
 // Standalone source links do not imply the referenced item is granted or
 // applied. Keep dependency and reference status explicit.
 if((m=/^@UUID\[([^\]]+)\](?:\{([^}]+)\})?$/.exec(body))){
  const ref=getRef(context,m[1],['effect','condition','action','feat','spell','equipment','consumable']);
  if(ref)return result('standalone-source-link',[op('composition.source-reference',{...ref,label:m[2]??null,relationship:'requires-review'})]);
 }
 if(scope.section==='Effect'&&body==='You expend a number of charges from the staff to cast a spell from its list.')return result('item-spell-charge-cost',[op('composition.choice',{provider:'source-item-spell-list',actor:'origin'}),op('resource.cost',{resource:'source-item-charges',amountBinding:'selected-spell-cost-review'}),op('action.subordinate',{actor:'origin',action:'cast-spell',costBinding:'selected-spell-and-item-charge-review'})],['spell.cast','composition.value-binding','composition.source-reference','composition.sequence']);
}
