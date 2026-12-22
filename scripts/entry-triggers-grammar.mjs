// Closed grammar for published Trigger sentences. A sentence compiles only when
// the whole of it matches; anything else stays in the entry's unresolved text.
// Predicates use positive options, so an owner that does not supply one never
// fires the trigger. `event:degree:hit` covers a success or a critical success.
export const triggerOptions=Object.freeze({
 self:'event:actor:self',targetsSelf:'event:target:self',inReach:'event:actor:in-reach',enemy:'event:actor:enemy',
 prey:'event:actor:hunted-prey',seen:'event:actor:visible',attack:'event:check:attack',ranged:'event:attack:ranged',
 meleeStrike:'event:attack:melee-strike',hit:'event:degree:hit',criticalHit:'event:degree:critical-success',
 voluntaryMove:'event:movement:voluntary',stationary:'event:movement:stationary',physicalAttack:'event:damage:physical-attack',
 toZero:'event:damage:reduces-to-0',survivable:'event:damage:not-instant-death',shieldRaised:'self:shield-raised',
});
const o=triggerOptions,option=k=>({option:o[k]}),trait=id=>({trait:{domain:'action',id}});
const when=(event,...all)=>({event,predicate:{all}});
const reachMove=(...who)=>[
 when('movement.leave',...who,trait('move'),option('voluntaryMove')),
 when('action.completed',...who,trait('move'),option('stationary'),option('voluntaryMove')),
];
const reachManipulate=(...who)=>when('action.started',...who,trait('manipulate'));
const reach="(?:your|its|their|the [a-z][a-z '-]*'s?) reach",leaves="leaves a square during a move action (?:it's|it is|they're) using";
const rows=[
 [`a creature within ${reach} uses a manipulate action or a move action, makes a ranged attack, or ${leaves}`,
  ()=>[reachManipulate(option('inReach')),when('check.before',option('inReach'),option('attack'),option('ranged')),...reachMove(option('inReach'))]],
 [`a creature within ${reach} uses a move action or ${leaves}`,()=>reachMove(option('inReach'))],
 [`your hunted prey is within your reach, and it uses a manipulate action, uses a move action, or ${leaves}`,
  ()=>[reachManipulate(option('prey'),option('inReach')),...reachMove(option('prey'),option('inReach'))]],
 ['your turn begins',()=>[when('turn.start',option('self'))]],
 ['your turn ends|you end your turn',()=>[when('turn.end',option('self'))]],
 ['a creature targets you with an attack and you can see the attacker',()=>[when('check.before',option('attack'),option('targetsSelf'),option('seen'))]],
 ['an enemy hits you with a melee strike',()=>[when('check.degree',option('attack'),option('targetsSelf'),option('enemy'),option('meleeStrike'),option('hit'))]],
 ["(?:an enemy|a foe) critically hits you with a melee strike",()=>[when('check.degree',option('attack'),option('targetsSelf'),option('enemy'),option('meleeStrike'),option('criticalHit'))]],
 ['while you have your shield raised, you would take damage from a physical attack',()=>[when('damage.before',option('targetsSelf'),option('physicalAttack'),option('shieldRaised'))]],
 ['you would be reduced to 0 hit points but not immediately killed',()=>[when('damage.before',option('targetsSelf'),option('toZero'),option('survivable'))]],
].map(([source,build])=>[new RegExp('^(?:'+source+')$'),build]);

/** Undefined unless one row matches the complete sentence. */
export function parseTrigger(text){
 const sentence=text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim().replace(/[.;]$/,'');
 const row=rows.find(([pattern])=>pattern.test(sentence));
 return row?.[1]();
}
