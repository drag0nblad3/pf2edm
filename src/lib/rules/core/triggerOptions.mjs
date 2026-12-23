/** Option names shared by the offline compiler, which writes them into trigger
 * predicates, and the owners that supply them from live state. Every option is
 * positive: an owner that does not supply one never fires the trigger.
 * `event:degree:hit` covers a success or a critical success. */
export const triggerOptions=Object.freeze({
 self:'event:actor:self',targetsSelf:'event:target:self',inReach:'event:actor:in-reach',enemy:'event:actor:enemy',
 prey:'event:actor:hunted-prey',seen:'event:actor:visible',attack:'event:check:attack',ranged:'event:attack:ranged',
 meleeStrike:'event:attack:melee-strike',hit:'event:degree:hit',criticalHit:'event:degree:critical-success',
 voluntaryMove:'event:movement:voluntary',stationary:'event:movement:stationary',physicalAttack:'event:damage:physical-attack',
 melee:'event:attack:melee',reducedToZero:'event:damage:reduced-to-0',
 toZero:'event:damage:reduces-to-0',survivable:'event:damage:not-instant-death',shieldRaised:'self:shield-raised',shieldWielded:'self:shield-wielded',unencumbered:'self:unencumbered',
 affixedWeapon:'event:attack:affixed-weapon',listedAbility:'event:attack:lists-ability',offGuard:'event:target:off-guard',
 plainHit:'event:degree:success',weaponAttack:'event:attack:weapon',onGuard:'event:target:on-guard',awareOfAttack:'event:actor:noticed',feint:'event:action:feint',
});
/** Parameterized options and facts an owner supplies beside the fixed ones. */
/** @param {string} type */
export const damageTypeOption=type=>'event:damage:type:'+type;
/** @param {string} part */
export const naturalReachOption=part=>'event:actor:in-reach-of:'+part;
/** @param {string} trait */
export const targetTraitOption=trait=>'event:target:trait:'+trait;
export const actorDistanceFact='event:actor:distance-feet';
/** The reactor's own Wounded value, 0 when it has none. */
export const selfWoundedFact='self:condition:wounded';
