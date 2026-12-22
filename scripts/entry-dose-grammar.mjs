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
  ([,feet,value,n,unit])=>dose(span(n,unit),{kind:'speed',movement:'climb',feet:Number(feet)},{kind:'skill-modifier',skill:'athletics',action:'climb',type:'item',value:Number(value)})],
 [`when you drink it, you gain a swim speed equal to your land speed for ${time}`,([,n,unit])=>dose(span(n,unit),{kind:'speed',movement:'swim',feet:'land-speed'})],
 [`upon drinking this effervescent concoction, you gain a fly speed of ([1-9][0-9]*) feet for ${time}`,
  ([,feet,n,unit])=>dose(span(n,unit),{kind:'speed',movement:'fly',feet:Number(feet)})],
 [`the spaces between your fingers and toes become webbed, granting you a swim speed of ([1-9][0-9]*) feet for ${time}`,
  ([,feet,n,unit])=>dose(span(n,unit),{kind:'speed',movement:'swim',feet:Number(feet)})],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
/** A later sentence that adds to the grant before it. */
const riders=[
 ['if you roll a success on a save against fear, you get a critical success instead',()=>({kind:'save-degree',from:'success',to:'criticalSuccess',traits:['fear']})],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);

/** @param {string} sentence Normalized text. @returns {object[]|undefined} */
export function doseEffects(sentence){
 for(const [pattern,build] of rows){const match=pattern.exec(sentence);if(match)return build(match);}
}
/** Text that only confirms the compiled use covers a case it already covers.
 * @param {string} sentence @param {{data:{target?:unknown}}[]} effects */
export const doseConfirmation=(sentence,effects)=>effects.some(e=>e.data.target==='void-healed-creature')&&
 sentence==='you can pour oil of unlife on an incorporeal undead; in this case, the creature absorbs the oil into itself';
/** @param {string} sentence @returns {object|undefined} */
export function doseRider(sentence){
 for(const [pattern,build] of riders){const match=pattern.exec(sentence);if(match)return build(match);}
}
