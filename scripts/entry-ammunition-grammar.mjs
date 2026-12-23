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
  if(!part||Object.keys(part).some(k=>Object.hasOwn(facts,k)))return;
  Object.assign(facts,part);
 }
 const {blast,blastSave,hold,holdCritical,...rest}=facts;
 if(!blast!==!blastSave||holdCritical&&!hold||!Object.keys(rest).length&&!blast&&!hold)return;
 return {...rest,...(blast?{area:{...blast,...blastSave}}:{}),...(hold?{hold:{...hold,...(holdCritical?{critical:holdCritical}:{})}}:{})};
}
