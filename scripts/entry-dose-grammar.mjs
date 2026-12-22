// Closed grammar for a drink that grants a timed benefit. Each row is one whole
// published sentence; the grants are read only from its words.
const time="([1-9][0-9]*) (round|minute|hour)s?",seconds={round:6,minute:60,hour:3600};
const span=(n,unit)=>Number(n)*seconds[unit];
const damage={acid:'acid',cold:'cold',electrical:'electricity',fire:'fire',sonic:'sonic'};
const plural={diseases:'disease',poisons:'poison'};
const formula='@damage\\[\\(?([1-9][0-9]*d(?:4|6|8|10|12)(?:\\+[1-9][0-9]*)?)\\)?\\[healing\\]\\] hit points';
/** Some items print the amount as the link's label, which must repeat the same dice. */
const labelled=formula.replace(' hit points','\\{\\1 hit points\\}');
const save=(kind,value,...traits)=>({kind:'save-modifier',save:kind,type:'item',value:Number(value),traits});
const dose=(duration,...grants)=>[{id:'dose',type:'item.timed-effect',data:{target:'drinker',seconds:duration,grants}}];
/** Benefits whose length a later sentence states. A dose left without one is refused. */
const dosePending=(...grants)=>dose(0,...grants);
const item=(kind,value,rest)=>({kind,type:'item',value:Number(value),...rest});
const words=list=>list.split(/,? and |, /);
const slug=words=>words.replace(/ /g,'-');
/** Printed mechanics the game does not play yet. They stay listed on the entry. */
const unplayed=text=>({unplayed:text});
const physical='physical|bludgeoning|piercing|slashing',elements='acid|cold|electricity|fire|sonic|water';
const skill='acrobatics|arcana|athletics|crafting|deception|diplomacy|intimidation|medicine|nature|occultism|performance|religion|society|stealth|survival|thievery';
/** Fixed-rank spells whose whole benefit the live dose owner can play. */
const spells=['water breathing','haste','jump','oaken resilience'].join('|');
const spell=(name,rank)=>({kind:'spell-effect',spell:slug(name),...(rank?{rank:Number(rank)}:{})});
const heal=(value,target='drinker')=>({id:'heal',type:'item.heal',data:{target,formula:value}});

const rows=[
 [`when you drink a healing potion, you regain ${formula}`,([,f])=>[heal(f)]],
 // An oil is applied, not drunk, and this one heals only what void energy heals.
 [`when you dash oil of unlife onto an undead creature, or a living creature with void healing, the oil absorbs quickly into its body, and the creature regains ${labelled}`,([,f])=>[heal(f,'void-healed-creature')]],
 [`upon drinking this elixir, you regain ${formula} and gain (?:an? )?\\+([1-9]) item bonus to saving throws against (diseases) and (poisons) for ${time}`,
  ([,f,value,a,b,n,unit])=>[heal(f),...dose(span(n,unit),save('all',value,plural[a],plural[b]))]],
 [`upon drinking an (?:antidote|antiplague), you gain an? \\+([1-9]) item bonus to fortitude saving throws against (poisons|diseases) for ${time}(?:; this applies to your daily save against a disease's progression)?`,
  ([,value,against,n,unit])=>dose(span(n,unit),save('fortitude',value,plural[against]))],
 [`drinking this thick, fortifying potion grants resistance ([1-9][0-9]*) against (${Object.keys(damage).join('|')}) damage for ${time}`,
  ([,value,type,n,unit])=>dose(span(n,unit),{kind:'resistance',damageType:damage[type],value:Number(value)})],
 [`you gain an? \\+([1-9][0-9]*) foot status bonus to your speed for ${time}`,
  ([,value,n,unit])=>dose(span(n,unit),{kind:'speed-modifier',type:'status',value:Number(value)})],
 [`you gain darkvision for ${time}`,([,n,unit])=>dose(span(n,unit),{kind:'sense',sense:'darkvision'})],
 ['for the next hour after drinking this elixir, you gain an? \\+([1-9]) item bonus to will saves, or \\+([1-9]) when attempting will saves against fear',
  ([,value,fear])=>dose(3600,save('will',value),save('will',fear,'fear'))],
 [`you gain ([1-9][0-9]*) temporary hit points when you drink the elixir, and again at the start of each of your turns for ${time}`,
  ([,value,n,unit])=>dose(span(n,unit),{kind:'temporary-hp-each-turn',value:Number(value)})],
 [`you gain fast healing ([1-9][0-9]*) for ${time}`,([,value,n,unit])=>dose(span(n,unit),{kind:'fast-healing',value:Number(value)})],
 ['for the next hour, you gain an? \\+([1-9]) item bonus to perception checks, or \\+([1-9]) when attempting to find secret doors and traps',
  ([,value,hidden])=>dose(3600,{kind:'perception-modifier',type:'item',value:Number(value)},{kind:'perception-modifier',type:'item',value:Number(hidden),finding:'secret-doors-and-traps'})],
 [`when you drink a spiderfoot brew, tiny clinging hairs grow on your hands and feet, granting you a climb speed of ([1-9][0-9]*) feet and a \\+([1-9]) item bonus to athletics checks made to climb for ${time}`,
  ([,feet,value,n,unit])=>dose(span(n,unit),{kind:'speed',movement:'climb',feet:Number(feet)},item('skill-modifier',value,{skill:'athletics',actions:['climb']}))],
 [`when you drink it, you gain a swim speed equal to your land speed for ${time}`,([,n,unit])=>dose(span(n,unit),{kind:'speed',movement:'swim',feet:'land-speed'})],
 [`upon drinking this effervescent concoction, you gain a fly speed of ([1-9][0-9]*) feet for ${time}`,
  ([,feet,n,unit])=>dose(span(n,unit),{kind:'speed',movement:'fly',feet:Number(feet)})],
 [`the spaces between your fingers and toes become webbed, granting you a swim speed of ([1-9][0-9]*) feet for ${time}`,
  ([,feet,n,unit])=>dose(span(n,unit),{kind:'speed',movement:'swim',feet:Number(feet)})],
 [`a faint mist emanates from your skin, making you concealed for ${time}`,([,n,unit])=>dose(span(n,unit),{kind:'concealed',hide:true})],
 [`while you're chewing [a-z ]+, for up to ${time}, you have an? \\+([1-9]) item bonus to saving throws against (auditory) and (sonic) effects`,([,n,unit,value,a,b])=>dose(span(n,unit),save('all',value,a,b))],
 [`you gain an? \\+([1-9]) item bonus to all saving throws against (mental) effects for ${time}`,([,value,trait,n,unit])=>dose(span(n,unit),save('all',value,trait))],
 [`when you drink [a-z ]+, it grants you an? \\+([1-9]) item bonus to saving throws against (sleep) effects for ${time}`,([,value,trait,n,unit])=>dose(span(n,unit),save('all',value,trait))],
 [`upon drinking an affliction suppressant, you gain an? \\+([1-9]) item bonus to all saves against afflictions for ${time}`,([,value,n,unit])=>dose(span(n,unit),{...save('all',value),against:'affliction'})],
 [`for ${time}, you gain an? \\+([1-9]) item bonus to saving throws against effects created by (devil)s and divine spells cast by \\4s`,([,n,unit,value,origin])=>dose(span(n,unit),{...save('all',value),origin})],
 [`for ${time}, you gain an? \\+([1-9]) item bonus to saving throws against effects that could render you (fatigued)`,([,n,unit,value,condition])=>dose(span(n,unit),{...save('all',value),inflicts:condition})],
 [`a ginger chew lasts for ${time} and grants you an? \\+([1-9]) item bonus to fortitude saves against being (sickened)`,([,n,unit,value,condition])=>dose(span(n,unit),{...save('fortitude',value),inflicts:condition})],
 [`consuming the porridge grants you an? \\+([1-9]) item bonus to saving throws against being (petrified) for ${time}`,([,value,condition,n,unit])=>dose(span(n,unit),{...save('all',value),inflicts:condition})],
 [`in addition to the benefits of journeybread, power journeybread grants you an? \\+([1-9]) item bonus to (athletics) checks to (climb), (force open), and (swim), and to fortitude saving throws against being (sickened)`,
  ([,value,name,a,b,c,condition])=>dosePending(item('skill-modifier',value,{skill:name,actions:[a,b,c].map(slug)}),{...save('fortitude',value),inflicts:condition})],
 [`a cinnamon seer remains in your mouth for ${time}, its stimulating flavor granting you an? \\+([1-9]) item bonus to checks to recall knowledge`,([,n,unit,value])=>dose(span(n,unit),item('skill-modifier',value,{skill:'any',actions:['recall-knowledge']}))],
 [`regardless of what you prefer to call the tea, when you drink it, you gain an? \\+([1-9]) item bonus to (${skill}) checks and to your perception dc for ${time}`,([,value,name,n,unit])=>dose(span(n,unit),item('skill-modifier',value,{skill:name}),item('perception-dc-modifier',value))],
 [`[a-z ,]+ grants you an? \\+([1-9]) item bonus to (${skill}) and (${skill}) checks for ${time}`,([,value,a,b,n,unit])=>dose(span(n,unit),item('skill-modifier',value,{skill:a}),item('skill-modifier',value,{skill:b}))],
 [`for ${time} after drinking this potion, your fingertips sprout thousands of microscopic, bristled hairs that cling to objects, granting you gain an? \\+([1-9]) item bonus to climb and palm an object checks and to your reflex dc against disarm attempts`,
  ([,n,unit,value])=>dose(span(n,unit),item('skill-modifier',value,{skill:'athletics',actions:['climb']}),item('skill-modifier',value,{skill:'thievery',actions:['palm-an-object']}),item('reflex-dc-modifier',value,{against:'disarm'}))],
 [`after drinking it, you gain an? \\+([1-9]) item bonus to (acrobatics) checks to \\[\\[/act (balance)\\]\\] for ${time}`,([,value,name,action,n,unit])=>dose(span(n,unit),item('skill-modifier',value,{skill:name,actions:[action]}))],
 // Resistances and weaknesses.
 [`for ${time} you receive resistance ([1-9][0-9]*) to persistent (bleed) and persistent (poison) damage, and you lower the dc for any flat checks to end persistent \\4 or persistent \\5 damage as if you received particularly appropriate aid`,
  ([,n,unit,value,a,b])=>dose(span(n,unit),{kind:'persistent-damage-defense',damageTypes:[a,b],value:Number(value),recovery:'appropriate-aid'})],
 [`for ${time}, you have (${elements}) resistance ([1-9][0-9]*), and for (8 hours, the treat negates the damage you would take from severe environmental cold and reduces the damage you take from extreme cold to that of severe cold)`,
  ([,n,unit,type,value,rest])=>[...dose(span(n,unit),{kind:'resistance',damageType:type,value:Number(value)}),unplayed('For '+rest+'.')]],
 [`you gain resistance ([1-9][0-9]*) to (${physical}) and (${physical}) damage and resistance ([1-9][0-9]*) to (${elements})`,
  ([,value,a,b,other,c])=>dosePending(...[a,b].map(damageType=>({kind:'resistance',damageType,value:Number(value)})),{kind:'resistance',damageType:c,value:Number(other)})],
 [`for ${time} after drinking a potion of (${elements}) retaliation, you glow with a faint aura of ([a-z]+) energy, and a creature that touches you \\(such as by making an unarmed attack or using a spell with a range of touch against you\\)( or is adjacent to you and hits you with a melee weapon strike)? takes \\3 damage`,
  ([,n,unit,type,glow,melee])=>glow===type||damage[glow]===type?dose(span(n,unit),{kind:'retaliation',damageType:type,adjacentMeleeHits:!!melee}):undefined],
 // Movement, senses and Strikes.
 [`when you consume a bun, a set of small clouds form around your feet that grant you a fly speed of ([1-9][0-9]*) feet or your speed, whichever is lower, for ${time}`,([,feet,n,unit])=>dose(span(n,unit),{kind:'speed',movement:'fly',feet:Number(feet),atMost:'land-speed'})],
 [`for the next ${time}, your alchemical bomb strikes reduce the circumstance bonus to ac your targets gain from cover by ([12])`,([,n,unit,value])=>dose(span(n,unit),{kind:'cover-reduction',attack:'alchemical-bomb',value:Number(value)})],
 ["for the next minute, you reduce the flat check to target hidden creatures to @check\\[flat\\|showdc:all\\|dc:([1-9][0-9]*)\\], and you don't need to attempt a flat check to target concealed creatures",([,dc])=>dose(60,{kind:'targeting',hiddenDC:Number(dc),ignoresConcealed:true})],
 [`for ${time}, your fists deal (1d6) (bludgeoning) damage and lose the (nonlethal) trait`,([,n,unit,formula,damageType,trait])=>dose(span(n,unit),{kind:'fist',formula,damageType,removesTrait:trait})],
 // Spells named by the drink.
 [`(?:after drinking this potion, )?you gain the effects of an? ([1-9])(?:st|nd|rd|th)-rank (${spells})(?: spell)? for ${time}`,([,rank,name,n,unit])=>[...dose(span(n,unit),spell(name,rank)),...(name==='oaken resilience'?[unplayed('Dismiss as a free action after taking fire damage.')]:[])]],
 [`drinking this [a-z]+ potion grants you the effects of (${spells}) for ${time}`,([,name,n,unit])=>dose(span(n,unit),spell(name))],
 [`for ${time} after you drink this [a-z]+ potion, whenever you leap, you gain the effect of the ([1-9])(?:st|nd|rd|th)-rank (jump) spell`,([,n,unit,rank,name])=>dose(span(n,unit),spell(name,rank))],
 // Recovery.
 [`the tea restores ${formula}, and you reduce the dc of recovery checks by ([1-9]) for ${time}`,([,f,value,n,unit])=>[heal(f),...dose(span(n,unit),{kind:'recovery-dc-decrease',value:Number(value)})]],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
/** A later sentence that adds to the grants before it, or settles one of them. */
const riders=[
 ['if you roll a success on a save against fear, you get a critical success instead',(_,{grants})=>grants.push({kind:'save-degree',from:'success',to:'criticalSuccess',traits:['fear']})],
 [`(?:these effects|these benefits) last for ${time}`,([,n,unit],data)=>data.seconds===0&&(data.seconds=span(n,unit))],
 ["as usual being concealed when your position is still obvious, you can't use this concealment to hide or sneak",(_,{grants})=>settle(grants,'concealed',{hide:false})],
 ["unlike with an antiplague, this suppressant isn't long-lasting enough to apply to a daily save against the progression of a disease, curse, or other long-lasting affliction",(_,{grants})=>settle(grants,'save-modifier',{dailySaves:false})],
 ["it can still help protect you from catching such an affliction when you're initially exposed to it, as well as on saves that occur after stages that last ([1-9][0-9]*) minutes or less",([,n],{grants})=>settle(grants,'save-modifier',{maxStageSeconds:span(n,'minute')})],
 [`you also gain weakness ([1-9][0-9]*) to (${elements})`,([,value,damageType],{grants})=>grants.push({kind:'weakness',damageType,value:Number(value)})],
 [`you also gain resistance ([1-9][0-9]*) against (${physical}) damage for the duration`,([,value,damageType],{grants})=>grants.push({kind:'resistance',damageType,value:Number(value)})],
 [`you also have an? \\+([1-9]) item bonus to (acrobatics) checks to (maneuver in flight)`,([,value,name,action],{grants})=>grants.push(item('skill-modifier',value,{skill:name,actions:[slug(action)]}))],
 ["the aura deals @damage\\[([1-9][0-9]*(?:d(?:4|6|8|10|12))?)\\[([a-z]+)\\]\\] damage",([,formula,type],{grants})=>grants[0].damageType===type&&settle(grants,'retaliation',{formula})],
 ['these benefits apply only against creatures within ([1-9][0-9]*) feet of you',([,feet],{grants})=>settle(grants,'targeting',{rangeFt:Number(feet)})],
 ["in addition, you can step into difficult terrain, and you aren't off-guard on uneven ground",(_,{grants})=>{grants.push({kind:'step-into-difficult-terrain'});return unplayed("You aren't Off-Guard on uneven ground.");}],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
/** Completes the one grant of this kind, once. */
function settle(grants,kind,more){
 const found=grants.filter(g=>g.kind===kind);
 return found.length===1&&Object.keys(more).every(k=>found[0][k]===undefined||typeof found[0][k]==='boolean'&&found[0][k]!==more[k])&&!!Object.assign(found[0],more);
}

/** @param {string} sentence Normalized text. @returns {object[]|undefined} */
export function doseEffects(sentence){
 for(const [pattern,build] of rows){const match=pattern.exec(sentence);if(match)return build(match);}
}
/** Text that only confirms the compiled use covers a case it already covers.
 * @param {string} sentence @param {{data:{target?:unknown}}[]} effects */
export const doseConfirmation=(sentence,effects)=>effects.some(e=>e.data.target==='void-healed-creature')&&
 sentence==='you can pour oil of unlife on an incorporeal undead; in this case, the creature absorbs the oil into itself';
/** Applies a sentence that adds to the timed grant before it. True, or what it
 * leaves unplayed, when the sentence was understood.
 * @param {string} sentence @param {{seconds:number,grants:object[]}} data */
export function doseRider(sentence,data){
 for(const [pattern,build] of riders){const match=pattern.exec(sentence);if(match){const done=build(match,data);return done?.unplayed?done:!!done;}}
}
