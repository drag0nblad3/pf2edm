import type {Combatant,SkillKey} from '../../../types/pf2e';
import type {CompiledEntry,RuleSource} from '../core/contracts';
import rows from '../../../data/compendium/compiled-entries.json';
import {ownsFeatProgram} from './strikePrograms';

/** Feats that are one ordinary skill action made another way, written as a
 * program (scripts/entry-authored-program.ts). The action itself keeps its
 * check, defense, results and penalties; the program only says what differs. */
export interface CheckProgram {
 readonly id:string;readonly source:RuleSource;readonly cost:number;readonly traits:readonly string[];
 readonly action:'disarm'|'grapple'|'shove'|'trip'|'demoralize'|'feint';
 /** How far away the target may be, in place of the action's own reach. */
 readonly rangeFt?:number;
 /** No hand has to be free, and no weapon takes part. */
 readonly withoutHand?:true;
 /** The save whose DC the check meets, in place of the action's own defense. */
 readonly against?:'will';
 /** Roll this skill when its modifier is the higher one; the action then loses these traits. */
 readonly skill?:SkillKey;readonly loses?:readonly string[];
 /** Only a creature with this trait. */
 readonly targetTrait?:string;
}
const program=(e:CompiledEntry):CheckProgram=>{
 const [action]=e.actions;
 return {...action.effects[0].data as unknown as Pick<CheckProgram,'action'>,id:e.sourceId,source:action.source,cost:Number(action.costs[0].amount),traits:(action.traits.action??[]).map(t=>t.id)};
};
export const checkPrograms:readonly CheckProgram[]=(rows as readonly CompiledEntry[]).filter(e=>e.actions[0]?.effects[0]?.type==='check.skill-action').map(program);
export const checkProgram=(id:unknown)=>checkPrograms.find(p=>p.id===id);
export const ownsCheckProgram=(a:Combatant,p:CheckProgram)=>ownsFeatProgram(a,p.id,p.source.name,p.traits);
