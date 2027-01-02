/** When a penalty from a save ends, in the program's words. */
const ending=until=>until.sustained?{kind:'maximum',value:until.sustained,unit:'round'}:until.rounds?{value:until.rounds,unit:'round'}:until.turn==='origin-end'?{boundary:'end',owner:'origin',turn:'next'}:{boundary:'start',owner:'recipient',turn:'next'};
/** The primitive steps for the penalties one result of a save leaves behind.
 * What shares one amount and one end is one penalty. A weakness told by the
 * caster's level needs that level, which only an area met later knows.
 * @param {readonly any[]} penalties @param {number} [level] @returns {any[]} */
export function savePenaltySteps(penalties,level){
 const steps=[];
 for(const p of penalties){
  const duration=ending(p.until);
  if(p.kind==='weakness'){
   const value=p.value==='level'?level:p.value==='half-level'?Math.floor(level/2):p.value;
   if(!Number.isSafeInteger(value))throw Error('A weakness by level needs the level of its caster');
   if(value>0)steps.push({primitive:'effect.damage-defense',input:{recipient:'recipient',defenses:[{defense:'weakness',damageType:p.damageType,value}],duration}});
   continue;
  }
  const same=steps.find(s=>s.primitive==='effect.check-modifier'&&s.input.type===p.type&&s.input.value===p.value&&Boolean(s.input.lockSpeeds)===Boolean(p.lockSpeeds)&&JSON.stringify(s.input.duration)===JSON.stringify(duration));
  if(same)same.input.selector=[same.input.selector,p.selector].flat();
  else steps.push({primitive:'effect.check-modifier',input:{recipient:'recipient',value:p.value,type:p.type,selector:p.selector,...(p.lockSpeeds?{lockSpeeds:true}:{}),duration}});
 }
 return steps;
}
