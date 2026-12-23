import type {Json} from '../core/contracts';
import type {SaveKey,SpellSaveOutcomes} from '../../../types/pf2e';
import {findCompiledEntry} from './compiledEntries';

/** A spell whose area stays and asks its save of whoever meets it later. */
export interface SpellArea {
 readonly save:SaveKey;readonly basic:boolean;
 readonly target:{readonly kind:'area';readonly shape:'burst'|'cone'|'line'|'emanation';readonly rangeFt:number};
 readonly hostileOnly?:true;readonly livingOnly?:true;readonly excludeCaster?:true;
 readonly immunity?:{readonly seconds:number;readonly scope:'all-casters'|'same-caster';readonly degrees:readonly (keyof SpellSaveOutcomes)[]};
 readonly on:readonly ('enter'|'start'|'end')[];
 /** It also asks everyone inside as it is cast. */readonly initial:boolean;
 readonly rounds:number;readonly sustained?:true;
 /** Asked once in a turn or a round, or for entering once in a round. */readonly once?:'turn'|'round'|'entry';
 readonly difficult?:true;readonly concealment?:true;
 readonly ranks:readonly {readonly rank:number;readonly sizeFt:number;readonly damage:readonly {readonly formula:string;readonly type:string}[];readonly outcomes:SpellSaveOutcomes}[];
}
/** Which spell and rank a lasting area on the board belongs to. */
export interface SpellAreaBinding {readonly entry:string;readonly rank:number}
export function spellAreaOf(sourceId:string|undefined){
 const action=findCompiledEntry(sourceId)?.actions[0],effect=action?.effects[0];
 return action&&effect?.type==='spell.area'?{name:action.source.name,traits:(action.traits.action??[]).map(t=>t.id),data:effect.data as Json as unknown as SpellArea}:undefined;
}
/** The area a binding names, or undefined when no entry has that rank. */
export function boundSpellArea(binding:SpellAreaBinding){
 const area=spellAreaOf(binding.entry),rank=area?.data.ranks.find(r=>r.rank===binding.rank);
 return area&&rank?{...area,rank}:undefined;
}
