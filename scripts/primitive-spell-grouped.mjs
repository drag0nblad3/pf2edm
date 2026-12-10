export function groupedDamageProgram(review,sys,rank,check,requireThat,formulaParts,degrees){
 const branches=review.damageBranches,base=sys.level.value,interval=sys.heightening?.interval,source=sys.damage??{},height=sys.heightening?.damage??{};
 requireThat(Object.keys(branches).length===4&&degrees.every(d=>Object.hasOwn(branches,d))&&Number.isSafeInteger(interval)&&interval>0,'Invalid grouped attack review');
 const row=(id,category=null,multiplier=1)=>{
  const p=source[id];
  requireThat(p?.kinds.length===1&&p.kinds[0]==='damage'&&(p.category??null)===category&&!p.applyMod&&!p.materials?.length&&Object.hasOwn(height,id),'Unsupported structured damage component');
  const [n,die,flat]=formulaParts(p.formula),[dn,dd,df]=formulaParts(height[id]),steps=Math.floor((rank-base)/interval);
  requireThat(die===dd,'Mixed die scaling');
  const f=(flat+steps*df)*multiplier;
  return {formula:(n+steps*dn)*multiplier+'d'+die+(f?'+'+f:''),type:p.type};
 };
 const table={};
 for(const d of degrees){
  const b=branches[d];
  if(b===null){table[d]=[];continue;}
  requireThat(b&&Array.isArray(b.packets)&&(b.packets.length||b.persistent?.length&&b.multiplier===1)&&new Set(b.packets).size===b.packets.length&&[.5,1,2].includes(b.multiplier),'Invalid degree packet selection');
  const persistent=(b.persistent??[]).map(p=>{
   if(p.sourceId){requireThat([.5,1,2].includes(p.multiplier),'Invalid structured persistent scaling');return {...row(p.sourceId,'persistent',p.multiplier===.5?1:p.multiplier),...(p.multiplier===.5?{persistentMultiplier:.5}:{})};}
   requireThat([p.baseDice,p.die,p.incrementDice,p.interval].every(Number.isSafeInteger)&&p.baseDice>0&&p.incrementDice>=0&&p.interval>0,'Invalid persistent rank formula');
   return {formula:(p.baseDice+Math.floor((rank-base)/p.interval)*p.incrementDice)+'d'+p.die,type:p.type};
  });
  const before=b.before??[],link=b.persistentLifetime,after=b.after??[];
  requireThat(Array.isArray(before)&&(link?before.length===1&&before[0].primitive==='condition.apply'&&before[0].result==='condition-grant'&&before[0].input?.conditionId===link.conditionId&&before[0].input?.name===link.name&&link.kind==='prior-condition'&&persistent.length&&before[0].input?.duration&&!after.length:!before.length),'Invalid prior condition lifetime review');
  requireThat(Array.isArray(after)&&after.every(leaf=>review.optionalMovement===true&&leaf.primitive==='movement.forced'&&!leaf.using||leaf.primitive==='condition.apply'&&(leaf.using==='persistent-grant'&&leaf.input?.lifetimeBinding?.kind==='prior-persistent'&&persistent.some(p=>p.type===leaf.input.lifetimeBinding.damageType)||!leaf.using&&(leaf.input?.duration||['Frightened','Sickened'].includes(leaf.input?.name)&&Number.isSafeInteger(leaf.input?.value)&&leaf.input.value>0))),'Invalid grouped lifetime rider');
  table[d]=[...before,{primitive:'damage.combat-application',...(link?{using:'condition-grant'}:{}),...(after.some(leaf=>leaf.using)?{result:'persistent-grant'}:{}),input:{recipient:'recipient',packets:b.packets.map(id=>row(id)),multiplier:b.multiplier,rounding:'whole-roll',...(persistent.length?{persistent}:{}),...(link?{lifetimeBinding:link}:{})}},...after];
 }
 return [check,{primitive:'composition.branch',input:{on:check.result,branches:table}}];
}

/** A reviewed numeric receipt can include a condition's actual vitality loss.
 * The save branch, condition identity and expiry are source data. */
export function receiptHpProgram(grant,save,formula,type,requireThat){
 const {conditionByDegree,...hp}=grant;
 requireThat(['prior-capped-damage','prior-hp-lost','prior-damage'].includes(hp.valueBinding)&&Object.hasOwn(hp,'duration')&&(Object.keys(hp).length===2||Object.keys(hp).length===3&&hp.multiplier===.5),'Invalid receipt-based HP grant');
 requireThat(conditionByDegree?save.basic===false&&Object.keys(conditionByDegree).length>0&&Object.entries(conditionByDegree).every(([d,c])=>['criticalFailure','failure','success'].includes(d)&&c&&Object.keys(c).length===3&&typeof c.conditionId==='string'&&typeof c.name==='string'&&Number.isSafeInteger(c.value)&&c.value>0)&&hp.valueBinding==='prior-hp-lost':save.basic===true,'Invalid condition receipt review');
 return [{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:save.statistic,actor:'recipient',basic:save.basic}},{primitive:'composition.branch',input:{on:'save-degree',branches:Object.fromEntries([['criticalFailure',2],['failure',1],['success',.5],['criticalSuccess',0]].map(([degree,multiplier])=>{
  const c=conditionByDegree?.[degree];
  return [degree,multiplier?[{primitive:'damage.combat-application',result:'settled',input:{recipient:'recipient',packets:[{formula,type}],multiplier,rounding:'whole-roll'}},...(c?[{primitive:'condition.apply',using:'settled',result:'combined-loss',input:{recipient:'recipient',...c,valueBinding:'prior-hp-lost'}}]:[]),{primitive:'vitality.temporary-hp',using:c?'combined-loss':'settled',input:{recipient:'origin',...hp,...(c?{valueBinding:'prior-total-hp-lost'}:{})}}]:[]];
 }))}}];
}

/** Compile fixed damage defenses from the exact linked Foundry effect.
 * A rank expression is a bounded source formula, not runtime code. */
export function linkedDefenseProgram(sys,effect,rank,requireThat){
 const d=effect?.system.duration,rules=effect?.system.rules;
 requireThat(d&&!d.sustained&&d.expiry==='turn-start'&&['rounds','minutes'].includes(d.unit)&&Number.isSafeInteger(d.value)&&d.value>0&&Array.isArray(rules)&&rules.length>0,'Unsupported defense effect lifetime');
 const unit=d.unit==='rounds'?'round':'minute';
 requireThat(sys.duration?.value===d.value+' '+unit+(d.value===1?'':'s')||d.unit==='rounds'&&d.value===1&&sys.duration?.value==='until the start of your next turn','Defense duration mismatch');
 const defenses=rules.flatMap(rule=>{
  requireThat(['Resistance','Weakness'].includes(rule.key)&&Object.keys(rule).every(k=>['key','type','value'].includes(k)),'Unsupported contextual defense rule');
  const m=typeof rule.value==='string'&&/^@item\.level(?:\s*\*\s*([1-9]))?$/.exec(rule.value);
  const value=m?rank*Number(m[1]??1):rule.value;
  const types=Array.isArray(rule.type)?rule.type:[rule.type];
  requireThat(Number.isSafeInteger(value)&&value>0&&types.length>0,'Unsupported defense amount or types');
  return types.map(damageType=>({defense:rule.key==='Resistance'?'resistance':'weakness',damageType,value}));
 });
 return [{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses,duration:{value:d.value,unit}}}];
}

export function areaVitalSteps(rank,energy){
 return [{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula:rank+'d8',rollPolicy:'shared-action'}},{primitive:'composition.branch',input:{when:{recipient:{trait:energy==='vitality'?'living':'undead'}},then:[{primitive:'vitality.healing',using:'shared-amount',input:{recipient:'recipient',valueBinding:'prior-shared-roll'}}],otherwise:[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},...[['criticalFailure',2],['failure',1],['success',.5]].map(([degree,multiplier])=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree},then:[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:energy,multiplier,valueBinding:'prior-shared-roll'}}]}}))]}}];
}
export function vitalSteps(rank,energy,bonus){
 const formula=rank+'d8',healTrait=energy==='vitality'?'living':'undead';
 return [{primitive:'composition.branch',input:{when:{recipient:{trait:healTrait,willing:true}},then:[{primitive:'vitality.healing',input:{recipient:'recipient',formula:formula+(bonus?'+'+bonus*rank:'')}}],otherwise:[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},{primitive:'damage.combat-application',using:'save-degree',input:{recipient:'recipient',formula,type:energy,multiplierBinding:'basic-save-degree'}}]}}];
}
export function compileLinkedModifiers(review,effects,sys,requireThat){
 requireThat(review.dependencies?.length===1,'Expected one exact linked effect');
 const effect=effects.get(review.dependencies[0].id),rules=effect?.system.rules,d=effect?.system.duration;
 requireThat(rules?.length===1&&d&&!d.sustained&&d.expiry==='turn-start'&&['rounds','minutes'].includes(d.unit)&&Number.isSafeInteger(d.value)&&d.value>0,'Unsupported linked effect lifecycle');
 const rule=rules[0],selectors={'ac':'AC','perception':'Perception checks','saving-throw':'saving throws','fortitude':'Fortitude saves','reflex':'Reflex saves','will':'Will saves','attack':'attack rolls'};
 const pred=rule.predicate??[],trait=pred.length===1&&typeof pred[0]==='string'&&pred[0].startsWith('item:trait:')?pred[0].slice(11):undefined;
 requireThat(rule.key==='FlatModifier'&&Object.keys(rule).every(k=>['key','selector','type','value','predicate'].includes(k))&&Object.hasOwn(selectors,rule.selector)&&Number.isSafeInteger(rule.value)&&['status','circumstance'].includes(rule.type)&&(pred.length===0||trait),'Unsupported linked FlatModifier');
 const unit=d.unit==='minutes'?'minute':'round';
 requireThat(sys.duration?.value===d.value+' '+unit+(d.value===1?'':'s'),'Linked duration mismatch');
 return [{primitive:'effect.check-modifier',input:{recipient:'recipient',value:rule.value,type:rule.type,selector:selectors[rule.selector],duration:{value:d.value,unit},...(trait?{effectTrait:trait}:{})}}];
}
