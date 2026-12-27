// Closed grammar for a remedy put on a creature to ease one condition. Each row
// is one whole published sentence; everything is read only from its words.
const cap=word=>word[0].toUpperCase()+word.slice(1);
const treat=data=>[{id:'treatment',type:'item.treatment',data}];
const rows=[
 ['when used on yourself or a creature within your reach, that target reduces the value of its (frightened) condition by ([1-9]) and becomes temporarily immune to any [a-z ]+ for ([1-9]) hours?',
  ([,condition,amount,hours])=>treat({target:'self-or-creature-in-reach',condition:cap(condition),reduce:Number(amount),immunitySeconds:Number(hours)*3600})],
 ['when you have the (sickened) condition, you can slather this poultice onto your skin to reduce your \\1 value by ([1-9])',
  ([,condition,amount])=>treat({target:'self',needsCondition:true,condition:cap(condition),reduce:Number(amount)})],
 ['(sickened) creatures have difficulty swallowing, so you can activate emetic paste by applying it to your skin or that of a \\1 creature within reach, typically on the throat',
  ([,condition])=>treat({target:'self-or-creature-in-reach',needsCondition:true,condition:cap(condition)})],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
const riders=[
 ['the paste makes it easy for the (sickened) creature to purge, granting it an immediate @check\\[fortitude\\|options:action:retch\\] save to reduce its \\1 condition',
  ([,condition],data)=>data.condition===cap(condition)&&!data.immediateSave&&{immediateSave:'fortitude'}],
 ['the paste grants the target an? \\+([1-9]) item bonus to that save and to all saving throws to reduce the (sickened) condition for ([1-9]) hours?',
  ([,bonus,condition,hours],data)=>data.condition===cap(condition)&&!!data.immediateSave&&!data.itemBonus&&{itemBonus:Number(bonus),seconds:Number(hours)*3600}],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
/** @param {string} sentence Normalized text. @returns {any[]|undefined} */
export function treatmentEffects(sentence){
 for(const [pattern,build] of rows){const match=pattern.exec(sentence);if(match)return build(match);}
}
/** @param {string} sentence @param {any} effect @returns {boolean} */
export function treatmentRider(sentence,effect){
 if(effect?.type!=='item.treatment')return false;
 for(const [pattern,build] of riders){const match=pattern.exec(sentence),more=match&&build(match,effect.data);if(more){Object.assign(effect.data,more);return true;}}
 return false;
}
