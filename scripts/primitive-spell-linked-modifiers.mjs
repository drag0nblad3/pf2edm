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
