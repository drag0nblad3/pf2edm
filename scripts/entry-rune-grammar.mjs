// Closed grammar for a property rune: what it grants the weapon or armor that
// bears it. Every sentence must match a row, or be reviewed.
const cap=word=>word[0].toUpperCase()+word.slice(1),dice='([1-9][0-9]*d[0-9]+)';
const energy=['acid','cold','electricity','fire'],title='(?:a|an)? ?[a-z -]+? weapons?';
const persistent=(formula,type,rest)=>({formula,critFormula:formula.replace(/^\d+/,n=>String(2*Number(n))),type,...rest});
const extra=(damageFormula,damageType)=>({damageFormula,damageType});
const onCritical=(name,value,rest)=>({critCondition:{name:cap(name),...(value?{value:Number(value)}:{}),...rest}});
const only=(...onlyTraits)=>({onlyTraits});
const until={untilEndOfAttackerNextTurn:true};
const rows=[
 // Damage on every hit.
 [`(?:this weapon is empowered with freezing ice|a weapon with this rune is empowered by flickering flame)`,()=>({})],
 [`(?:it|the weapon) deals an additional ${dice} ([a-z]+) damage on a successful strike`,([,f,t])=>extra(f,t)],
 [`the weapon deals an additional ${dice} (fire) damage on a successful strike, plus ${dice} persistent \\2 damage on a critical hit`,([,f,t,lasting])=>({...extra(f,t),persistent:{formula:lasting,critFormula:lasting,type:t,critOnly:true}})],
 [`electric arcs crisscross shock weapons, dealing an extra ${dice} (electricity) damage on a hit`,([,f,t])=>extra(f,t)],
 [`a thundering weapon lets out a peal of thunder when it hits, dealing an extra ${dice} (sonic) damage on a successful strike`,([,f,t])=>extra(f,t)],
 [`when you hit with the weapon, add ${dice} (acid) damage to the damage dealt`,([,f,t])=>extra(f,t)],
 [`this rune has the same effects as a ghost touch rune, plus strikes with it deal an extra ${dice} (spirit) damage`,([,f,t])=>({...extra(f,t),ghostTouch:true})],
 [`when you hit a creature with ${title}, you deal an extra ${dice} persistent (bleed) damage`,([,f,t])=>({persistent:persistent(f,t)})],
 [`${title} pulses with vital energy, dealing an extra ${dice} persistent (vitality) damage to undead`,([,f,t])=>({persistent:persistent(f,t,only('undead'))})],
 // Extra damage to some creatures only.
 [`the weapon deals an additional ${dice} ([a-z]+) damage on a successful strike, as well as ${dice} ([a-z]+) damage to (fiend)s and ${dice} ([a-z]+) damage to (undead)`,
  ([,f,t,f1,t1,a,f2,t2,b])=>({...extra(f,t),traitDamage:[{traits:[a],formula:f1,type:t1},{traits:[b],formula:f2,type:t2}]})],
 [`strikes made with it gain the (holy|unholy) trait and deal an extra ${dice} ([a-z]+) damage, or an extra ${dice} against an? (holy|unholy) target`,
  ([,sanctification,f,t,more,opposite])=>({...extra(f,t),sanctification,traitDamage:[{traits:[opposite],formula:more,type:t,instead:true}]})],
 // Resistance the weapon's own damage ignores.
 ["(?:the )?([a-z]+) damage dealt by this weapon(?: \\(including the persistent \\1 damage\\))? ignores the target's \\1 resistance(?: \\(and the other creatures' on a critical hit\\))?",([,type])=>({ignoresResistance:[type]})],
 ["damage dealt by this weapon ignores the target's resistances to ([a-z]+), ([a-z]+), and ([a-z]+)",([,...types])=>({ignoresResistance:types.slice(0,3)})],
 // The crafter's choice of creature type.
 [`the crafter chooses ([a-z, ]+), or both ([a-z]+) and ([a-z]+)`,([,list,a,b])=>({targetChoices:[...list.split(', ').map(t=>[t]),[a,b]].sort((x,y)=>x[0]<y[0]?-1:1)})],
 [`the weapon deals ${dice} additional damage of the weapon's damage type to creatures with the chosen trait or traits`,([,damageFormula])=>({damageFormula})],
 // Critical hits.
 ['when you critically hit with this weapon, the target becomes (frightened) ([1-4])',([,name,value])=>onCritical(name,value,{traits:['emotion','fear','mental']})],
 ['on a critical hit, the undead is also (enfeebled) ([1-4]) until the end of your next turn',([,name,value])=>onCritical(name,value,{...until,...only('undead')})],
 ['on a critical hit, the undead creature is (enfeebled) 1 and (stupefied) 1 as long as it has the persistent damage from this rune',([,a,b])=>({critWhilePersistent:[cap(a),cap(b)]})],
 ["on a critical hit, the target is also (slowed) ([1-3]) until the end of your next turn unless it succeeds at a @check\\[(fortitude)\\|dc:([1-9][0-9])[^\\]]*\\] save",([,name,value,save,dc])=>({critSave:{save,dc:Number(dc),failureCondition:{name:cap(name),value:Number(value),...until}}})],
 ['on a critical hit, the target must succeed at a @check\\[(fortitude)\\|dc:([1-9][0-9])\\] save or be (deafened) permanently',([,save,dc,name])=>({critSave:{save,dc:Number(dc),failureCondition:{name:cap(name)}}})],
 ['on a critical hit, the target must succeed at a @check\\[(fortitude)\\|dc:([1-9][0-9])\\] or be (blinded) for 1 round',([,save,dc,name])=>({critSave:{save,dc:Number(dc),failureCondition:{name:cap(name),oneRound:true}}})],
 ['on a critical hit, the target must succeed at a @check\\[(fortitude)\\|dc:([1-9][0-9])\\] save or be (deafened) for 1 minute \\(or 1 hour on a critical failure\\)',([,save,dc,name])=>({critSave:{save,dc:Number(dc),failureCondition:{name:cap(name),durationRounds:10,critFailureDurationRounds:600}}})],
 ['on a critical hit, electricity arcs out to deal an equal amount of electricity damage to up to two other creatures of your choice within 10 feet of the target',()=>({shockArc:true})],
 // Worn armor has no hit points in play; a raised shield does.
 ["in addition, on a critical hit, the target's armor \\(if any\\) takes ([1-9])d6 acid damage \\(before applying hardness\\); if the target has a shield raised, the shield takes this damage instead",([,dice])=>({corrosiveShield:Number(dice),unplayed:`On a critical hit, the target's armor (if any) takes ${dice}d6 acid damage (before applying Hardness)`})],
 // Creatures' shields have no turns on which persistent damage could wear them down.
 [`when you hit with the weapon, add ${dice} (void) damage to the damage dealt`,([,f,t])=>extra(f,t)],
 [`in addition, on a critical hit, the target takes ${dice} persistent (void) damage; if the target has a shield raised, the shield takes the same amount of persistent damage \\(its wielder rolls .*\\)`,
  ([,formula,type])=>({persistent:{formula,critFormula:formula,type,critOnly:true},unplayed:'If the target has a shield raised, the shield takes the same amount of persistent damage'})],
 // Constructs are not immune to void damage in play.
 ['unlike normal void damage, the void damage from a decaying rune damages objects, constructs, and the like by eroding them away',()=>({})],
 ['attacks with this weapon are a critical hit on a 19 on the die as long as that result is a success',()=>({criticalOn19:true})],
 ['this property has no effect on a 19 if the result would be a failure',()=>({})],
 ['craft requirements you are ((?:un)?holy)',([,trait])=>({unplayed:'Craft Requirements You are '+trait+'.'})],
 // What the weapon itself does.
 ['a weapon etched with this rune can harm creatures without physical form',()=>({ghostTouch:true})],
 ['a merciful weapon has the nonlethal trait and can\'t be used to make a lethal attack',()=>({merciful:true})],
 ['any persistent damage the weapon would deal is negated',()=>({})],
 ["on a critical hit, a merciful weapon causes the target to become (fascinated) with the weapon's wielder for 1 minute, as the target is bombarded with feelings of guilt and remorse",([,name])=>onCritical(name,undefined,{durationRounds:10})],
 ["if you have access to the weapon's critical specialization effect, you choose whether to use it or the merciful effect",()=>({})],
 ['this is a (mental) effect',([,trait])=>({conditionTraits:[trait]})],
 ['when you make a thrown strike with this weapon, it flies back to your hand after the strike is complete',()=>({returning:true})],
 // The hand that threw it is still free when it comes back.
 ['if your hands are full when the weapon returns, it falls to the ground in your space',()=>({})],
 ['while wielding a quickstrike weapon, you gain the quickened condition, but you can use the additional action granted only to make a strike with the etched weapon',()=>({quickened:true})],
 // Armor.
 ['you gain an? \\+([1-3]) item bonus to (stealth) checks while wearing the armor',([,value,skill])=>({skillBonus:{skill,value:Number(value)}})],
 ['you gain an? \\+([1-3]) item bonus to (acrobatics) checks to escape and squeeze',([,value,skill])=>({skillBonus:{skill,value:Number(value),actions:['escape','squeeze']}})],
 ['while wearing the armor, you gain an? \\+([1-3]) item bonus to (diplomacy) checks to \\[\\[/act make-an-impression\\]\\] and request',([,value,skill])=>({skillBonus:{skill,value:Number(value),actions:['make-an-impression','request']}})],
 ['armor with this rune reduces the dc of the flat check to end persistent (acid) or (fire) damage affecting you from 15 to ([1-9][0-9]?) \\(([1-9][0-9]?) with particularly effective assistance\\)',([,a,b,ordinary,assisted])=>({persistentRecovery:{types:[a,b],ordinary:Number(ordinary),assisted:Number(assisted)}})],
 ['armor with this rune reduces the dc of the flat check to end persistent (acid) or (fire) damage affecting you from 15 to ([1-9]) \\(particularly effective assistance automatically removes the persistent \\1 or \\2 damage\\)',([,a,b,ordinary])=>({persistentRecovery:{types:[a,b],ordinary:Number(ordinary),assisted:1,autoAssisted:true}})],
 [`you gain resistance (5|10|15) to ${energy.slice(0,3).join(', ')}, or ${energy[3]}`,([,value])=>({energyResistance:{value:Number(value),choices:energy}})],
 ['the crafter chooses the damage type when creating the rune',()=>({})],
 ['multiple energy-resistant runes can be etched onto a suit of armor; rather than using only the strongest effect, each must provide resistance to a different damage type',()=>({})],
].map(([source,build])=>[new RegExp('^(?:'+source+')$'),build]);

/** @param {readonly string[]} list Normalized sentences, reviewed ones removed.
 * @returns {{data:Record<string,any>,unplayed:string[]}|undefined} The grant,
 * and what its sentences also say that the game does not play. */
export function parseRune(list){
 const out={},left=[];
 for(const sentence of list){
  let part;
  for(const [pattern,build] of rows){const match=pattern.exec(sentence);if(match){part=build(match);break;}}
  if(!part)return;
  const {unplayed,conditionTraits,...facts}=part;
  if(Object.keys(facts).some(k=>k in out)||conditionTraits&&!out.critCondition)return;
  Object.assign(out,facts);
  if(unplayed)left.push(unplayed);
  if(conditionTraits)out.critCondition.traits=conditionTraits;
 }
 return Object.keys(out).length?{data:out,unplayed:left}:undefined;
}
