// Closed grammar for published Trigger sentences. A sentence compiles only when
// the whole of it matches; anything else stays in the entry's unresolved text.
// Predicates use positive options, so an owner that does not supply one never
// fires the trigger. `event:degree:hit` covers a success or a critical success.
export const triggerOptions=Object.freeze({
 self:'event:actor:self',targetsSelf:'event:target:self',inReach:'event:actor:in-reach',enemy:'event:actor:enemy',
 prey:'event:actor:hunted-prey',seen:'event:actor:visible',attack:'event:check:attack',ranged:'event:attack:ranged',
 meleeStrike:'event:attack:melee-strike',hit:'event:degree:hit',criticalHit:'event:degree:critical-success',
 voluntaryMove:'event:movement:voluntary',stationary:'event:movement:stationary',physicalAttack:'event:damage:physical-attack',
 melee:'event:attack:melee',reducedToZero:'event:damage:reduced-to-0',
 toZero:'event:damage:reduces-to-0',survivable:'event:damage:not-instant-death',shieldRaised:'self:shield-raised',
});
/** Parameterized options and facts an owner supplies beside the fixed ones. */
export const damageTypeOption=type=>'event:damage:type:'+type;
export const naturalReachOption=part=>'event:actor:in-reach-of:'+part;
export const actorDistanceFact='event:actor:distance-feet';
const damageTypes='acid|bleed|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|slashing|sonic|spirit|vitality|void';
const within=feet=>({numeric:{operator:'lte',left:{fact:actorDistanceFact},right:{constant:Number(feet)}}});
const o=triggerOptions,option=k=>({option:o[k]}),trait=id=>({trait:{domain:'action',id}});
const when=(event,...all)=>({event,predicate:{all}});
const reachMove=(...who)=>[
 when('movement.leave',...who,trait('move'),option('voluntaryMove')),
 when('action.completed',...who,trait('move'),option('stationary'),option('voluntaryMove')),
];
const reachManipulate=(...who)=>when('action.started',...who,trait('manipulate'));
const reach="(?:your|its|their|the [a-z][a-z '-]*'s?) reach",leaves="leaves a square during a move action (?:it's|it is|they're) using";
const are="you(?:'re| are| is)";
const rows=[
 [`a creature within ${reach} uses a manipulate action or a move action, makes a ranged attack, or ${leaves}`,
  ()=>[reachManipulate(option('inReach')),when('check.before',option('inReach'),option('attack'),option('ranged')),...reachMove(option('inReach'))]],
 [`a creature within ${reach} uses a move action or ${leaves}`,()=>reachMove(option('inReach'))],
 [`your hunted prey is within your reach, and it uses a manipulate action, uses a move action, or ${leaves}`,
  ()=>[reachManipulate(option('prey'),option('inReach')),...reachMove(option('prey'),option('inReach'))]],
 [`a creature within reach of your ([a-z]+(?: [a-z]+)?) uses a move action or ${leaves}`,
  ([,part])=>reachMove({option:naturalReachOption(part.replace(/ /g,'-'))})],
 [`a creature within reach of your ([a-z]+(?: [a-z]+)?) uses a manipulate action or a move action, makes a ranged attack, or ${leaves}`,
  ([,part])=>{const near={option:naturalReachOption(part.replace(/ /g,'-'))};
   return [reachManipulate(near),when('check.before',near,option('attack'),option('ranged')),...reachMove(near)];}],
 [`${are} targeted (?:with|by) an attack`,()=>[when('check.before',option('attack'),option('targetsSelf'))]],
 [`${are} targeted (?:with|by) a melee or ranged attack by an attacker (?:you|they|it|he|she) can see`,()=>[when('check.before',option('attack'),option('targetsSelf'),option('seen'))]],
 [`${are} critically hit (?:with|by) an attack`,()=>[when('check.degree',option('attack'),option('targetsSelf'),option('criticalHit'))]],
 [`${are} critically hit (?:with|by) a melee attack`,()=>[when('check.degree',option('attack'),option('targetsSelf'),option('melee'),option('criticalHit'))]],
 [`${are} hit(?: or critically hit)? by an attack made by a creature (?:you|they|it|he|she) can see`,()=>[when('check.degree',option('attack'),option('targetsSelf'),option('seen'),option('hit'))]],
 [`${are} reduced to 0 (?:hit points|hp)`,()=>[when('damage.after',option('targetsSelf'),option('reducedToZero'))]],
 [`you takes? (?:(${damageTypes}) )?damage`,([,type])=>[when('damage.after',option('targetsSelf'),...(type?[{option:damageTypeOption(type)}]:[]))]],
 ['(?:a creature|an enemy|a foe) within ([1-9][0-9]*) feet(?: of you)? damages you',
  ([sentence,feet])=>[when('damage.after',option('targetsSelf'),within(feet),...(sentence.startsWith('a creature')?[]:[option('enemy')]))]],
 ['your turn begins',()=>[when('turn.start',option('self'))]],
 ['your turn ends|you end your turn',()=>[when('turn.end',option('self'))]],
 ['a creature targets you with an attack and you can see the attacker',()=>[when('check.before',option('attack'),option('targetsSelf'),option('seen'))]],
 ['an enemy hits you with a melee strike',()=>[when('check.degree',option('attack'),option('targetsSelf'),option('enemy'),option('meleeStrike'),option('hit'))]],
 ["(?:an enemy|a foe) critically hits you with a melee strike",()=>[when('check.degree',option('attack'),option('targetsSelf'),option('enemy'),option('meleeStrike'),option('criticalHit'))]],
 ['while you have your shield raised, you would take damage from a physical attack',()=>[when('damage.before',option('targetsSelf'),option('physicalAttack'),option('shieldRaised'))]],
 ['you would be reduced to 0 hit points but not immediately killed',()=>[when('damage.before',option('targetsSelf'),option('toZero'),option('survivable'))]],
].map(([source,build])=>[new RegExp('^(?:'+source+')$'),build]);

const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
/** Rewrites a creature's references to itself as "you". It answers only to its
 * whole name, the name's last words after "the" ("the dragon"), a proper first
 * name, or "the monster"; any other subject is left as written.
 * @param {string} text @param {string} [name] */
export function asSelf(text,name){
 const plain=text.replace(/[’‘]/g,"'");
 if(!name)return plain;
 const words=name.replace(/[’‘]/g,"'").replace(/\s*\([^)]*\)/g,'').replace(/,.*/,'').toLowerCase().split(/\s+/).filter(Boolean);
 const forms=['the monster',words.join(' '),...words.map((_,i)=>'the '+words.slice(i).join(' ')),
  ...(words[0]?.length>3&&new RegExp('(?<!the |a |an )\\b'+escape(words[0][0].toUpperCase()+words[0].slice(1))+'\\b').test(plain.replace(/^\S+/,m=>/^(?:A|An|The)$/.test(m)?m.toLowerCase():m))?[words[0]]:[])];
 const pattern=new RegExp('\\b(?:'+[...new Set(forms)].sort((a,b)=>b.length-a.length).map(escape).join('|')+")('s|'(?= ))?(?![\\w-])",'gi');
 return plain.replace(pattern,(_,owned)=>owned?'your':'you');
}

/** Undefined unless one row matches the complete sentence. `name` is the
 * creature that owns the ability.
 * @param {string} text @param {string} [name] */
export function parseTrigger(text,name){
 const sentence=asSelf(text,name).toLowerCase().replace(/\s+/g,' ').trim().replace(/[.;]$/,'');
 for(const [pattern,build] of rows){const match=pattern.exec(sentence);if(match)return build(match);}
}
