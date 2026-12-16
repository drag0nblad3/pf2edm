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

/** Ordinary finite linked FlatModifier, including source-authored selector arrays.
 * Rank formulas are deliberately restricted to finite positive rank thresholds. */
export function compileLinkedCheckModifier(review,effects,sys,rank,requireThat){
 const durationRank=review.durationRank;
 const heightened=durationRank!==undefined&&rank>=durationRank;
 requireThat(durationRank===undefined&&review.dependencies?.length===1||Number.isSafeInteger(durationRank)&&durationRank>sys.level.value&&durationRank<=10&&review.dependencies?.length===2,'Invalid linked modifier duration ranks');
 const effect=effects.get(review.dependencies[heightened?1:0].id),rules=effect?.system.rules,d=effect?.system.duration;
 requireThat(rules?.length===1&&d&&!d.sustained&&d.expiry==='turn-start'&&['rounds','minutes','hours'].includes(d.unit)&&Number.isSafeInteger(d.value)&&d.value>0,'Unsupported linked check modifier lifecycle');
 const rule=rules[0],map={'ac':'AC','attack':'attack rolls','saving-throw':'saving throws','skill-check':'skill checks','perception':'Perception checks','fortitude':'Fortitude saves','reflex':'Reflex saves','will':'Will saves','land-speed':'Speed'};
 const selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
 requireThat(rule.key==='FlatModifier'&&Object.keys(rule).every(k=>['key','selector','type','value'].includes(k))&&['status','circumstance'].includes(rule.type)&&selectors.length>0&&new Set(selectors).size===selectors.length&&selectors.every(s=>Object.hasOwn(map,s)),'Unsupported linked check modifier');
 const rankValue=value=>{
  if(Number.isSafeInteger(value))return value;
  if(typeof value!=='string')return undefined;
  const m=/^ternary\(gte\(@item\.level,(\d+)\),(\d+),(.+)\)$/.exec(value);
  return m?(rank>=Number(m[1])?Number(m[2]):rankValue(/^\d+$/.test(m[3])?Number(m[3]):m[3])):undefined;
 };
 const value=rankValue(rule.value),unit=d.unit.slice(0,-1),durationText=d.value+' '+unit+(d.value===1?'':'s');
 requireThat(Number.isSafeInteger(value)&&value>0&&(heightened?sys.description.value.includes('Heightened ('+durationRank+'nd)</strong> The duration increases to '+durationText+'.'):sys.duration?.value===durationText),'Unbound linked check value or duration');
 return [{primitive:'effect.check-modifier',input:{recipient:'recipient',value,type:rule.type,selector:selectors.map(s=>map[s]),duration:{value:d.value,unit}}}];
}
