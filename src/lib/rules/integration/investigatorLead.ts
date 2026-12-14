import type {Combatant} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {ownsActionSource} from '../exploration/authoredSkillActions';
const ON_CASE='class-features:6FasgIXUJ1X8ekRn';
const PURSUE_LEAD='actions:xTK2zsWFyxSJvYbX';
function ownsInvestigation(actor:Combatant):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&actor.className==='Investigator'&&
  !isDniFeat('On the Case',ON_CASE)&&!isDniFeat('Pursue a Lead',PURSUE_LEAD)&&ownsActionSource(actor,ON_CASE);
}
/** Interim campaign policy, not the full RAW mystery system. Resolve once from
 * actual spawned enemies, never a campaign encounter list or display name.
 * Stable ID breaks equal-level ties. No lead in an ambush. */
export function assignDefaultInvestigation(state:Combatant[],ambush:boolean):Combatant[]{
 const target=ambush?undefined:state.filter(c=>c.side==='enemy'&&!c.defeated&&c.currentHp>0&&Number.isFinite(c.level))
  .sort((a,b)=>b.level-a.level||(a.id<b.id?-1:a.id>b.id?1:0))[0];
 return state.map(c=>ownsInvestigation(c)?{...c,investigationTargetId:target?.id}:c);
}
/** Only callers that establish a relevant investigative check use this bonus. */
export function investigationCheckModifier(actor:Combatant,targetId:string):number{
 return ownsInvestigation(actor)&&actor.investigationTargetId===targetId&&!!targetId?1:0;
}
