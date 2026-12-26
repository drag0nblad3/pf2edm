import type {Combatant} from '../../../types/pf2e';
import {hasScopedEffect,refreshScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';

/** Empty Vessel (Clone-Risen): resistance to the mental damage of the effect it answered, equal to
 * level. The save opens it, that effect's damage uses it up, and the end of the action closes it. */
export const CLONE_RISEN='feats:StsFnks3lQU9YYpB';
type Vessel=Pick<Combatant,'id'|'sourceScopedEffects'>;
const mark=(id:string)=>({ownerId:id,targetId:id,sourceId:CLONE_RISEN,option:'vessel'});
const isOpen=(c:Vessel)=>!!c.sourceScopedEffects?.length&&hasScopedEffect(c.sourceScopedEffects,mark(c.id));
export const openVessel=(c:Combatant,turnOwnerId:string|undefined):Combatant=>({...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],mark(c.id),{kind:'turns',actorId:turnOwnerId??c.id,boundary:'end',remaining:1})});
export const vesselResistance=(c:Combatant)=>isOpen(c)?[{type:'mental',value:Math.max(1,c.level)}]:[];
const close=(c:Combatant):Combatant=>({...c,sourceScopedEffects:removeScopedSource(c.sourceScopedEffects!,c.id,CLONE_RISEN)});
export function closeVessels<S extends readonly Combatant[]>(state:S,targetId?:string):S|Combatant[]{
 return state.some(c=>(targetId===undefined||c.id===targetId)&&isOpen(c))?state.map(c=>(targetId===undefined||c.id===targetId)&&isOpen(c)?close(c):c):state;
}
