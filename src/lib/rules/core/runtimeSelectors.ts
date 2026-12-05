import type { RuleRollScope, ContributionSelectorDomain } from './contracts';

const saves=['fortitude','reflex','will'] as const;
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'] as const;
export type NativeRollSelectorDomain = 'check'|'damage'|'flat-check';
/** Native selector vocabulary for actually executing checks. Not the
 * Foundry all-domain: offline compiler must explicitly map/review each
 * upstream selector for a specific native consumer. Flat checks are not
 * ordinary checks and do not inherit statistic modifiers. */
export function nativeRollSelectors(roll:RuleRollScope):string[]|undefined{
 switch(roll.kind){
  case 'save':return (saves as readonly string[]).includes(roll.selector)?[roll.selector,'saving-throw','check']:undefined;
  case 'skill':return (skills as readonly string[]).includes(roll.selector)?[roll.selector,'skill-check','check']:undefined;
  case 'perception':return roll.selector==='perception'?['perception','check']:undefined;
  case 'attack':return roll.selector==='attack'?['attack','attack-roll','check']:undefined;
  case 'damage':return roll.selector==='damage'?['damage']:undefined;
  case 'flat':return roll.selector==='flat-check'?['flat-check']:undefined;
  default:return undefined;
 }
}
export type NativeSelectorDomains=Readonly<Partial<Record<ContributionSelectorDomain,readonly string[]>>>;
/** Explicit identities from the trusted adapter. These are namespace-qualified
 * selectors, not display names or inferred item types. Absence of item/event
 * is unknown unless the caller has positively supplied a complete empty
 * inventory. No actor class/ancestry, broad all or type aliases inferred. */
export function nativeIdentityDomains(actorId:string,actionId:string,selectedItemId?:string):NativeSelectorDomains{
 return {actor:['actor:'+actorId],action:['action:'+actionId],
  ...(selectedItemId===undefined?{}:{item:['item:'+selectedItemId]})};
}
