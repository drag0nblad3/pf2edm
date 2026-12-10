/** Pure outcome declarations shared by player maneuvers and monster follow-up actions.
 * Keep this module free of runtime settlement imports: native definitions are
 * initialized before the condition and combat transaction graph. */
export const ATHLETICS_MANEUVER_OUTCOMES={
 trip:{save:'reflex',success:'Prone',criticalSuccess:'Prone',criticalFailureSelf:'Prone',criticalDamageDie:6},
 grapple:{save:'fortitude',success:'Grabbed',criticalSuccess:'Restrained',holdRounds:2},
 shove:{save:'fortitude',criticalFailureSelf:'Prone'},
} as const;
