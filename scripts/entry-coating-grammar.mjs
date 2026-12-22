// Closed grammar for an oil that coats a weapon or armor for a time. Each row is
// the whole published text; the benefits are read only from its words.
const seconds={round:6,minute:60,hour:3600},time='([1-9][0-9]*) (round|minute|hour)s?';
/** Runes whose benefits the live weapon owner plays in full. */
const runes=['vitalizing','wounding'].join('|');
const coat=(target,n,unit,grant)=>[{id:'coating',type:'item.coating',data:{target,seconds:Number(n)*seconds[unit],...grant}}];
const rows=[
 [`a pearlescent fluid, [a-z ]+ applied to a weapon grants the benefits of an? (${runes}) rune for ${time}`,([,propertyRune,n,unit])=>coat('weapon',n,unit,{propertyRune})],
 [`smearing [a-z ]+, a crimson fluid, on a weapon causes it to smell strongly of blood and gives it the benefits of the (${runes}) rune for ${time}`,([,propertyRune,n,unit])=>coat('weapon',n,unit,{propertyRune})],
 [`smelling strongly of herbs and pine resin, [a-z ]+ is a thick, sticky paste that can be used to anoint a weapon, granting the weapon the (nonlethal) trait for ${time}`,([,trait,n,unit])=>coat('weapon',n,unit,{trait})],
 ["when you apply this thick, viscous oil to a weapon or suit of armor, that item immediately becomes magically potent\\. if the item is a weapon, it temporarily becomes a \\+([123]) (greater |major )?striking weapon, or, if it's armor, it temporarily becomes \\+([123]) (greater |major )?resilient armor\\. this lasts for "+time,
  ([,potency,name='',armor,armorName='',n,unit])=>{const tier=['','greater ','major '].indexOf(name)+1;
   return potency===armor&&name===armorName&&Number(potency)===tier?coat('weapon-or-armor',n,unit,{tier}):undefined;}],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);

/** @param {string} text The whole normalized text. @returns {object[]|undefined} */
export function coatingEffects(text){
 for(const [pattern,build] of rows){const match=pattern.exec(text);if(match)return build(match);}
}
