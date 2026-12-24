// Closed grammar for magic and alchemical ammunition: what an activated piece
// does when its Strike hits. The whole text or nothing. Activation, spending
// and "deactivates at the end of your turn" are the rules every piece shares.
const energies='acid|cold|electricity|fire|poison',saves='fortitude|reflex|will',dice='[1-9][0-9]*d(?:4|6|8|10|12)';
const degrees=(success,failure,criticalFailure=failure)=>({criticalSuccess:{},success,failure,criticalFailure});
const n=Number;
const save=`@check\\[(${saves})\\|dc:([1-9][0-9]*)(?:\\|(?:name|options|traits):[a-z:, -]+|\\|showdc:all)*\\]`;
const basic=`@check\\[(${saves})\\|dc:([1-9][0-9]*)\\|basic(?:\\|(?:name|options):[a-z:, -]+|\\|showdc:all)*\\] save`;
const area=`@damage\\[(${dice})\\[([a-z]+)\\](?:\\|options:area-damage)?\\]`;
/** Until the target Escapes, or for a rolled number of rounds. */
const held=`the target takes a -(5|10|15|20)-foot circumstance penalty to its speeds for \\[\\[/r (${dice})(?: #rounds)?\\]\\](?:\\{[^}]*\\})? ?(?:rounds)?, or until it (?:\\[\\[/act escape[^\\]]*\\]\\]\\{)?escapes\\}? against a dc of ([1-9][0-9]*)`;
const rows=[
 // One printed text covers every variant's damage type.
 ['when activated, the reservoir of alchemical reagents in elemental ammunition atomizes on impact, dealing ([1-9](?:d[468])?) persistent ('+energies+') damage to the target and ([1-9]) splash \\2 damage in addition to the damage the attack normally deals',
  ([,formula,damageType,splash])=>({damage:[{category:'persistent',damageType,formula}],splash:{amount:n(splash),type:damageType}})],
 ['monster hunters favor bane ammunition that contains a capsule of reagents tailored to a particular type of creature.(aberration, animal, beast, dragon, fey, giant, ooze), or both (fungus and plant)',
  ([,list,both])=>({types:[...list.split(', '),both.replace(/ /g,'-')]})],
 ['each (?:damage )?type requires a different formula(?:, and the ammunition gains a trait matching the damage type)?',()=>({})],
 ['when activated bane ammunition hits a target that has a trait matching the selected type, it takes @damage\\[('+dice+')\\[persistent,(poison)\\]\\] damage in addition to the damage the attack normally deals',
  ([,formula,damageType])=>({damage:[{category:'persistent',damageType,formula}],against:'recorded-type'})],
 ['(?:effect )?for the strike with which you consume the ammunition, the weapon is a \\+([123]) (greater |major )?striking weapon, instead of those of the weapon firing it',
  ([,potency,name=''])=>({runes:{potency:n(potency),striking:['','greater ','major '].indexOf(name)+1}})],
 ['it deals (bludgeoning) damage instead of its normal damage type and pushes the target ([1-9]*[05]) feet on a successful hit',
  ([,damageType,feet])=>({damageType,pushFt:n(feet)})],
 [`when activated [a-z ]+ ammunition hits a target, the target must succeed at a ${save} save or be slowed ([12]) for 1 round by the intense cold \\(slowed \\3 for 1 minute on a critical failure\\)`,
  ([,type,dc,value])=>({save:{save:type,dc:n(dc),...degrees({},{conditions:[{name:'Slowed',value:n(value),rounds:1}]},{conditions:[{name:'Slowed',value:n(value),rounds:10}]})}})],
 ['on a successful strike, the attack deals an additional ('+dice+') vitality damage to creatures with void healing',
  ([,formula])=>({damage:[{category:'ordinary',damageType:'vitality',formula}],against:'void-healing'})],
 [`if the target takes vitality damage, it must succeed at a ${save} save or become enfeebled ([1-4]) \\(or enfeebled ([1-4]) on a critical failure\\) until the start of your next turn`,
  ([,type,dc,value,worse])=>({save:{save:type,dc:n(dc),requires:'vitality-damage',...degrees({},{conditions:[{name:'Enfeebled',value:n(value),rounds:1}]},{conditions:[{name:'Enfeebled',value:n(worse),rounds:1}]})}})],
 [`when activated (?:greater )?explosive ammunition hits a target, the missile explodes in a @template\\[burst\\|distance:([1-9]*[05])\\], dealing ${area} damage to each creature in the area \\(including the target\\)`,
  ([,feet,formula,type])=>({blast:{shape:'burst',feet:n(feet),damage:{formula,type}}})],
 [`each creature must attempt a ${basic}`,([,type,dc])=>({blastSave:{save:type,dc:n(dc)}})],
 ['when an activated resonating arrow hits its target, the tuning fork resonates with residual energy from the shot, transforming it into dangerous sound waves',()=>({})],
 [`this deals ${area} damage to the target and each creature within ([1-9]*[05]) feet of it with a ${basic}`,
  ([,formula,type,feet,check,dc])=>({blast:{shape:'emanation',feet:n(feet),damage:{formula,type}},blastSave:{save:check,dc:n(dc)}})],
 [`all creatures in a @template\\[type:emanation\\|distance:([1-9]*[05])\\] around the target of the attack \\(not including the target\\) must succeed at a ${save} save or be pushed ([1-9]*[05]) feet from the target \\(([1-9]*[05]) feet on a critical failure\\)`,
  ([,feet,type,dc,push,worse])=>({blast:{shape:'emanation',feet:n(feet),excludesTarget:true,push:{failure:n(push),criticalFailure:n(worse)}},blastSave:{save:type,dc:n(dc)}})],
 [held,([,feet,rounds,dc])=>({hold:{speedPenaltyFt:n(feet),rounds,escapeDC:n(dc)}})],
 ['on a critical hit, the target is also immobilized until it escapes',()=>({holdCritical:'Immobilized'})],
 // Pieces that do one thing of their own (2026-12-24).
 [`(?:in addition, )?the target takes @damage\\[(${dice})\\[persistent,([a-z]+)\\]\\] damage (?:from the vibrations|in addition to the damage normally dealt by the attack)`,([,formula,damageType])=>({damage:[{category:'persistent',damageType,formula}]})],
 [`when the activated ammunition hits a target, it transforms into a silvery garrote that wraps around one of the target's appendages, dealing @damage\\[(${dice})\\[persistent,(slashing)\\]\\]`,([,formula,damageType])=>({damage:[{category:'persistent',damageType,formula}]})],
 [`when the activated ammunition hits a target, it exudes tendrils that encase the target, which must attempt a ${save} saving throw`,([,type,dc])=>({check:{save:type,dc:n(dc)}})],
 ["the ammunition's effects last until the target escapes",()=>({escapable:true})],
 ['critical success (?:the (?:target|creature|foe) is unaffected)',()=>({criticalSuccess:{}})],
 ['success the target is (slowed) ([12]) but gains a \\+([1-4]) circumstance bonus to escape the ammunition\'s effect',([,,value,easier])=>({success:{held:{name:'Slowed',value:n(value),easier:n(easier)}}})],
 ['failure the target is slowed ([12])',([,value])=>({failure:{held:{name:'Slowed',value:n(value)}}})],
 ['critical failure the target is slowed ([12])',([,value])=>({criticalFailure:{held:{name:'Slowed',value:n(value)}}})],
 ['when activated, the shot is more effective against a target wearing metal armor or made of metal',()=>({})],
 ['the activated ammunition grants a \\+([12]) circumstance bonus to attack rolls against such targets',([,value])=>({attackAgainst:{trait:'metal',value:n(value)}})],
 ['due to magnetic acceleration, the ammunition deals (two|three|four) additional weapon damage dice and is deadly d(8|10|12)',([,count,die])=>({extraDice:{two:2,three:3,four:4}[count],deadly:n(die)})],
 [`if you hit a creature with activated ooze ammunition, it deals (acid) damage instead of its normal damage type, and the creature then takes a -(5|10|15|20)-foot penalty to speed and @damage\\[(${dice})\\[persistent,acid\\]\\] damage until it ends the effects`,([,damageType,feet,formula])=>({damageType,hold:{speedPenaltyFt:n(feet),persistent:{formula,type:'acid'}}})],
 ['on a critical hit, the creature is immobilized for 1 round in addition to the other effects',()=>({holdCritical:'Immobilized',holdCriticalRounds:1})],
 ['the target can end the effects by escaping \\(dc ([1-9][0-9]*)\\) the sticky foam',([,dc])=>({holdDC:n(dc)})],
 ["a creature hit by activated freeze ammunition takes (cold) damage instead of the weapon's normal damage type, plus ([1-9]) cold splash damage",([,damageType,amount])=>({damageType,splash:{amount:n(amount),type:'cold'}})],
 ['when an activated bola shot hits a target, it deals nonlethal (bludgeoning) damage',([,damageType])=>({damageType,nonlethal:true})],
 ["compare the attack roll to the target's reflex dc to determine the shot's other effects",()=>({versus:'reflex'})],
 ['critical success the target falls prone and is stunned 1',()=>({criticalSuccess:{conditions:[{name:'Prone'},{name:'Stunned',value:1}]}})],
 ['success the target falls prone',()=>({success:{conditions:[{name:'Prone'}]}})],['failure no additional effect',()=>({failure:{}})],
 [`when an activated storm arrow hits a target, it is buffeted by raging winds and struck by a bolt of lightning that deals @damage\\[(${dice})\\[(electricity)\\]\\] damage and the target must attempt a ${save} saving throw`,([,formula,damageType,type,dc])=>({check:{save:type,dc:n(dc),damage:{formula,type:damageType}}})],
 ["if this arrow is shot from a weapon with a (shock) property rune, the save dc increases to ([1-9][0-9]*), though the attack doesn't benefit from the shock property rune itself",([,rune,dc])=>({runeDC:{rune,dc:n(dc)}})],
 ["success the foe takes half damage and isn't affected by the wind",()=>({success:{times:.5}})],
 ['failure the foe takes full damage and is buffeted by winds for 1 round, taking a -([1-4]) circumstance penalty to ranged attack rolls and a -10-foot circumstance penalty to its fly speed',([,value])=>({failure:{times:1,effects:[{attack:{type:'circumstance',value:-n(value),only:'ranged'},rounds:1}]},unplayed:['The wind also gives a –10-foot circumstance penalty to its fly Speed.']})],
 ['critical failure as failure, but the foe takes double damage',()=>({worse:{times:2}})],
 ["when activated terrifying ammunition damages a creature, it fills the creature's mind with visions of their own failures, tragedies, and eventually, their own death",()=>({requires:'damage'})],
 [`the creature must attempt a ${save} save`,([,type,dc])=>({check:{save:type,dc:n(dc)}})],
 ['success the creature is frightened ([1-4])',([,value])=>({success:{conditions:[{name:'Frightened',value:n(value)}]}})],
 ["failure the creature is frightened ([1-4]) and can't reduce its frightened value below 1 until it spends an action, which has the concentrate trait, to calm itself down",([,value])=>({failure:{conditions:[{name:'Frightened',value:n(value)}]},unplayed:["It can't reduce its frightened value below 1 until it spends an action, which has the concentrate trait, to calm itself down."]})],
 ['critical failure as failure, but the creature is frightened ([1-4])',([,value])=>({criticalFailure:{conditions:[{name:'Frightened',value:n(value)}]}})],
 [`an activated sleep arrow deals no damage, but a living creature hit by it grows lethargic and must attempt a ${save} saving throw`,([,type,dc])=>({noDamage:true,livingOnly:true,check:{save:type,dc:n(dc)}})],
 ['on a failure, it takes a -(5|10)-foot status penalty to its speeds for 1 round, and is also slowed 1 for 1 round on a critical failure',([,feet])=>{const effects=[{speedsFt:-n(feet),rounds:1}];return {criticalSuccess:{},success:{},failure:{effects},criticalFailure:{effects,conditions:[{name:'Slowed',value:1,rounds:1}]}};}],
 ['when activated daybreak ammunition hits a target, the missile flares with an aura of bright light in a @template\\[type:emanation\\|distance:([1-9]*[05])\\] from the target for 1 round',([,feet])=>({blast:{shape:'emanation',feet:n(feet)}})],
 [`each creature in the area must attempt a ${save} save`,([,type,dc])=>({blastSave:{save:type,dc:n(dc)}})],
 ['creatures with darkvision take a -([1-4]) circumstance penalty to this save',([,value])=>({darkvisionPenalty:n(value)})],
 ['success the target is unaffected',()=>({success:{}})],
 ...[['failure','Dazzled'],['critical failure','Blinded']].map(([degree,name])=>[degree+' the target is '+name.toLowerCase()+' for 1 round',()=>({[degree==='failure'?'failure':'criticalFailure']:{conditions:[{name,rounds:1}]}})]),
 ['for 1 minute after you deal damage to a creature with an activated exsanguinating ammunition that creature gains weakness ([1-9]) to persistent bleed damage',([,value])=>({effects:[{bleedWeakness:n(value),rounds:10}],requires:'damage'})],
 ['in addition, the dc of any flat checks to end persistent bleed damage increases from 15 to 17 \\(from 10 to 12 when receiving particularly effective assistance\\) for the duration',()=>({bleedDC:2})],
 ['until the beginning of your next turn, the target takes a -([1-4]) status penalty to spell attack rolls and spell dcs',([,value])=>({effects:[{spells:{type:'status',value:-n(value)},rounds:1}]})],
 ['when an activated beacon shot hits a target, it embeds itself into that target and spews sparks for 1 minute',()=>({sparks:10})],
 ['if the target is invisible, it becomes merely hidden to creatures who would otherwise be unable to see it',()=>({reveals:'hidden'})],
 ["in addition to the weapon's normal damage, the meteor shot deals fire damage and the ground in the area becomes difficult terrain",()=>({difficult:true})],
 ['when you fire an activated meteor shot, it explodes into a small swarm of meteors as it reaches its target, scorching nearby creatures and littering the ground with rubble',()=>({onMiss:true})],
 [`the ammunition deals ${area} damage in a @template\\[emanation\\|distance:([1-9]*[05])\\] around the target \\(${basic}\\)`,([,formula,type,feet,check,dc])=>({blast:{shape:'emanation',feet:n(feet),damage:{formula,type}},blastSave:{save:check,dc:n(dc)}})],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);

/** Which loaded weapons take it: the printed line, or the item's own name when
 * the entry prints none. Every kind of firearm fires rounds.
 * @param {string|undefined} line @param {string} name */
export function ammunitionFits(line,name){
 if(line===undefined)return /arrow$/i.test(name)?['arrows']:/bolt$/i.test(name)?['bolts']:/ammunition/i.test(name)?['any']:undefined;
 const kinds={any:'any',arrow:'arrows',arrows:'arrows',bolt:'bolts',bolts:'bolts',round:'rounds',rounds:'rounds','sling bullet':'sling-bullets'};
 const list=line.toLowerCase().split(/, (?:or )?| or /).map(w=>Object.hasOwn(kinds,w.trim())?kinds[w.trim()]:undefined);
 return list.length&&list.every(Boolean)&&(!list.includes('any')||list.length===1)?list:undefined;
}
/** @param {readonly string[]} sentences Normalized, flavor removed.
 * @returns {Record<string,unknown>|undefined} */
export function parseAmmunition(sentences){
 const facts={};
 for(const sentence of sentences){
  let part;
  for(const [pattern,build] of rows){const match=pattern.exec(sentence);if(match){part=build(match);break;}}
  if(!part||Object.keys(part).some(k=>k!=='unplayed'&&Object.hasOwn(facts,k)))return;
  if(part.unplayed)part.unplayed=[...facts.unplayed??[],...part.unplayed];
  Object.assign(facts,part);
 }
 const {blast,blastSave,hold,holdCritical,holdCriticalRounds,holdDC,check,escapable,versus,runeDC,worse,criticalSuccess,success,failure,criticalFailure,livingOnly,requires,darkvisionPenalty,difficult,onMiss,effects,bleedDC,sparks,reveals,...rest}=facts;
 const open=!!blast&&!blast.damage&&!blast.push,table=[criticalSuccess,success,failure,criticalFailure??(worse&&{...failure,...worse})],printed=table.some(Boolean),none={};
 if(!blast!==!blastSave||holdCritical&&!hold||!!holdDC!==!!hold?.persistent||!Object.keys(rest).length&&!blast&&!hold&&!check&&!effects&&!sparks)return;
 // A table of results belongs to one save, one blast, or the attack roll itself.
 if(printed!==(!!check||versus!==undefined||open)||printed&&[check,versus,open].filter(Boolean).length!==1&&!rest.save)return;
 if(escapable!==(table.some(t=>t?.held)||undefined)||runeDC&&!check||darkvisionPenalty&&(!blast||blast.damage)||!!difficult!==!!onMiss||difficult&&!blast||!!sparks!==!!reveals||!!bleedDC!==!!effects?.some(e=>e.bleedWeakness)||requires&&!check&&!effects||livingOnly&&!check)return;
 if(check&&(rest.save||!table.every(Boolean))||versus&&!(criticalSuccess&&success&&failure))return;
 const degrees4={criticalSuccess:criticalSuccess??none,success:success??none,failure:failure??none,criticalFailure:table[3]??none};
 return {...rest,...(check?{save:{...check,...degrees4,...(runeDC?{runeDC}:{}),...(requires?{requires}:{}),...(livingOnly?{livingOnly}:{})}}:{}),...(versus?{versus:{defense:versus,criticalSuccess,success}}:{}),
  ...(blast?{area:{...blast,...blastSave,...(blast.damage||blast.push?{}:degrees4),...(darkvisionPenalty?{darkvisionPenalty}:{}),...(difficult?{difficult,onMiss}:{})}}:{}),
  ...(hold?{hold:{...hold,...(holdDC?{escapeDC:holdDC}:{}),...(holdCritical?{critical:holdCritical,...(holdCriticalRounds?{criticalRounds:holdCriticalRounds}:{})}:{})}}:{}),
  ...(effects?{effects:effects.map(e=>({...e,...(requires&&!check?{requires}:{}),...(e.bleedWeakness?{bleedDC}:{})}))}:{}),...(sparks?{sparks:{rounds:sparks,reveals}}:{})};
}
