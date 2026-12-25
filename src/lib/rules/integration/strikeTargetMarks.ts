import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';

/** Spells left on a foe that add to the next Strike to hit it, and then end.
 * A row says whose Strike it is and what the mark's value is worth. */
const MARKS:readonly {name:ConditionName;formula:(value:number)=>string}[]=[
 {name:'Glimpse Weakness',formula:value=>String(value)},
 {name:'Glimpse Weakness (Amp)',formula:value=>`${value}d4+${value}`},
];
export const STRIKE_MARK_SPENT='strike.mark-spent';
/** The marks an ally of whoever made them would spend with a hit. */
export function strikeTargetMarks(attacker:Combatant,target:Combatant,state:readonly Combatant[]|undefined):{condition:ConditionInstance;formula:string}[]{
 return MARKS.flatMap(({name,formula})=>target.conditions.filter(c=>c.name===name&&c.sourceId!==attacker.id&&state?.find(a=>a.id===c.sourceId)?.side===attacker.side)
  .map(condition=>({condition,formula:formula(condition.value??1)})));
}
export const spendStrikeMarks=(target:Combatant,ids:readonly string[]):Combatant=>({...target,conditions:target.conditions.filter(c=>!(MARKS.some(m=>m.name===c.name)&&ids.includes(c.applicationId??c.name)))});
export const strikeMarkId=(c:ConditionInstance)=>c.applicationId??c.name;
