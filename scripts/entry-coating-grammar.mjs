// Closed grammar for an oil that coats a weapon or armor for a time. Each row is
// the whole published text; the benefits are read only from its words.
const seconds={round:6,minute:60,hour:3600},time='([1-9][0-9]*) (round|minute|hour)s?';
/** Runes whose benefits the live weapon owner plays in full. */
const runes=['vitalizing \\(greater\\)','vitalizing','wounding'].join('|');
const key=rune=>rune.replace(/[()]/g,'').replace(/ /g,'-');
const coat=(target,n,unit,grant)=>[{id:'coating',type:'item.coating',data:{target,seconds:Number(n)*seconds[unit],...grant}}];
/** Used on an object outside battle. */
const utility=(target,seconds,grant)=>[{id:'utility',type:'item.utility',data:{target,seconds,...grant}}];
/** Works at once and leaves nothing behind. */
const now=grant=>[{id:'coating',type:'item.coating',data:{target:'creature',seconds:0,...grant}}];
const rows=[
 [`a pearlescent fluid, [a-z ]+ applied to a weapon grants the benefits of an? (${runes}) rune for ${time}`,([,rune,n,unit])=>coat('weapon',n,unit,{propertyRune:key(rune)})],
 [`smearing [a-z ]+, a crimson fluid, on a weapon causes it to smell strongly of blood and gives it the benefits of the (${runes}) rune for ${time}`,([,propertyRune,n,unit])=>coat('weapon',n,unit,{propertyRune})],
 [`smelling strongly of herbs and pine resin, [a-z ]+ is a thick, sticky paste that can be used to anoint a weapon, granting the weapon the (nonlethal) trait for ${time}`,([,trait,n,unit])=>coat('weapon',n,unit,{trait})],
 ["when you apply this thick, viscous oil to a weapon or suit of armor, that item immediately becomes magically potent\\. if the item is a weapon, it temporarily becomes a \\+([123]) (greater |major )?striking weapon, or, if it's armor, it temporarily becomes \\+([123]) (greater |major )?resilient armor\\. this lasts for "+time,
  ([,potency,name='',armor,armorName='',n,unit])=>{const tier=['','greater ','major '].indexOf(name)+1;
   return potency===armor&&name===armorName&&Number(potency)===tier?coat('weapon-or-armor',n,unit,{tier}):undefined;}],
 [`when this silvery salve is applied to a melee weapon that deals piercing or slashing damage, the weapon grows sharper and more dangerous for ${time}, granting it the benefits of the (keen) rune`,([,n,unit,propertyRune])=>coat('weapon',n,unit,{propertyRune,edged:true})],
 [`anoint a weapon with [a-z ]+, which hisses upon application, to give it the benefits of the (quickstrike) rune for ${time}`,([,propertyRune,n,unit])=>coat('weapon',n,unit,{propertyRune})],
 [`bane oil comes in as many forms as the bane weapon property rune\\. coating a weapon with the oil gives the weapon the benefit of one type of (bane) rune for ${time}\\. a weapon can be coated in only one type of bane oil at a time\\. any new application of this oil supersedes any previous one\\. if a weapon has the bane rune, this oil has no effect if it's of the same type as the rune`,([,propertyRune,n,unit])=>coat('weapon',n,unit,{propertyRune})],
 [`[a-z ,]+ is anathema to elementals and other creatures with a weakness to elemental damage\\. a weapon anointed with this oil acts as bane oil to elementals, but the damage type is the same as the target's greatest weakness if the target has weakness to acid, cold, electricity, fire, or sonic damage\\. if it has none of these, the additional damage is the same type as the weapon's damage type\\. these effects last ${time}`,([,n,unit])=>coat('weapon',n,unit,{propertyRune:'bane-elemental-weakness'})],
 [`this shimmering paste has many properties of a shield spell\\. when you slather it onto a creature or object, the target gains an? \\+([1-9]) circumstance bonus to ac for ${time}\\. the first time a physical attack or a force barrage hits the target during that round, the oil prevents ([1-9][0-9]*) damage from that attack or spell, and then the oil's effect ends`,([,ac,n,unit,prevents])=>coat('creature',n,unit,{ac:Number(ac),prevents:Number(prevents)})],
 [`this thin, slippery oil shimmers with a golden hue\\. coating your shoes or feet with [a-z ]+ enables you to skate quickly along flat surfaces for ${time}\\. you gain an? \\+([1-9][0-9]*)-foot status bonus to your speed, which doubles if you move on a downhill surface\\. you lose this bonus if moving on difficult terrain, greater difficult terrain, or uneven ground\\. also, you treat any uphill movement as moving on difficult terrain while your feet are oiled and treat the results of any acrobatics checks made to \\[\\[/act balance\\]\\] as one degree worse`,([,n,unit,feet])=>coat('self',n,unit,{skating:Number(feet)})],
 [`this thick, waxy gel erases the effects of flame\\. it restores @damage\\[([1-9][0-9]*d[0-9]+)\\[healing\\]\\] hit points to a creature when applied to their body\\. if the creature has taken fire damage within the last minute, it restores additional hit points equal to the amount of fire damage the creature took within the last minute \\(maximum \\+([1-9][0-9]*)\\)\\. finally, the creature becomes immune to the effects of severe heat for ${time}`,([,healing,most,n,unit])=>coat('creature',n,unit,{healing,recentFire:Number(most)})],
 ["applying this filmy salve to a creature helps it overcome magical paralysis\\. the salve attempts to counteract the paralysis \\(counteract rank ([1-9])(?:st|nd|rd|th), counteract modifier \\[\\[/r 1d20\\+([1-9][0-9]*) #counteract\\]\\]\\{\\+\\2\\}\\)",([,rank,modifier])=>now({rank:Number(rank),modifier:Number(modifier)})],
 ["applying this filmy salve to a creature helps it overcome magical paralysis\\. if the creature is petrified, it returns to normal, and for removing paralysis, the salve's counteract modifier is \\[\\[/r 1d20\\+([1-9][0-9]*) #counteract\\]\\]\\{\\+\\1\\} and its counteract rank is ([1-9])(?:st|nd|rd|th)",([,modifier,rank])=>now({rank:Number(rank),modifier:Number(modifier),petrified:true})],
 [`you can spread this shimmering oil on an item of ([1-9]) bulk or less to make it feel weightless\\. it has negligible bulk for ${time}`,([,maxBulk,n,unit])=>utility('carried-item',Number(n)*seconds[unit],{maxBulk:Number(maxBulk)})],
 ["applying this clear yellow oil on a lock makes it easier to pick\\. anyone attempting to pick the lock within the next minute gains a \\+([1-9]) status bonus to the thievery check\\. in addition, the first time during that minute that anyone gets a critical failure on the thievery check, they get a failure instead\\. there's only enough in this tiny vial for one lock",([,bonus])=>utility('lock',60,{statusBonus:Number(bonus),criticalFailure:'failure'})],
 [`this greenish, persistent grease can be applied to armor to make it extremely slippery for ${time}, granting the wearer an? \\+([1-9]) item bonus to acrobatics checks to escape or to squeeze`,([,n,unit,bonus])=>coat('armor',n,unit,{escapeBonus:Number(bonus)})],
 [`this vial contains a dark, silvery-gray salve\\. when you apply this salve to a willing creature, it congeals into an intricate mesh of lacy fractals that covers the target's body, granting the target resistance ([1-9][0-9]*) to (mental) damage for ${time}, after which the mesh flakes off into powdery crumbs`,
  ([,value,damageType,n,unit])=>coat('creature',n,unit,{resistance:Number(value),damageType})],
 [`when you apply [a-z, -]+ oil, you gain fast healing ([1-9][0-9]*) that starts the first time you take damage while the oil lasts\\. once the fast healing starts, the oil remains effective for ([1-9][0-9]*) rounds\\. however, the oil lasts only ([1-9][0-9]*) (hour)s, whether it provides fast healing or not`,
  ([,value,rounds,n,unit])=>coat('self',n,unit,{fastHealing:Number(value),rounds:Number(rounds)})],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);

/** @param {string} text The whole normalized text. @returns {object[]|undefined} */
export function coatingEffects(text){
 for(const [pattern,build] of rows){const match=pattern.exec(text);if(match)return build(match);}
}
