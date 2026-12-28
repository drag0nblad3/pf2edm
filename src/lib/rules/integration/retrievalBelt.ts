import type {Combatant} from '../../../types/pf2e';
import {hasScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';

/** "Retrieve Item [free-action]: the item stored in the belt appears in your hand." Not again for 1 minute. */
export const RETRIEVE_ITEM='basic:retrieve' as const;
export const RETRIEVAL_BELT='worn:retrieval-belt';
type Selection={kind:string;itemId?:string;weaponId?:string};
const scope=(a:Combatant)=>({ownerId:a.id,targetId:a.id,sourceId:RETRIEVAL_BELT,option:'spent'});
/** What a hero can bring to hand from the belt now. */
type Stored={kind:'item';itemId:string;name:string}|{kind:'weapon';weaponId:string;name:string}|{kind:'shield';name:string};
export function retrievableItems(a:Combatant):Stored[]{
 if(a.side!=='pc'||a.masterCombatantId||hasScopedEffect(a.sourceScopedEffects??[],scope(a)))return [];
 return [...(a.carriedItems??[]).flatMap(i=>i.inRetrievalBelt&&!i.borrowed&&!a.unpackedItemIds?.includes(i.id)&&!a.heldItemHands?.[i.id]?[{kind:'item' as const,itemId:i.id,name:i.name}]:[]),
  ...(a.packedEquipmentLinks??[]).flatMap((l):Stored[]=>{const w=a.weapons.find(x=>x.id===l.weaponId);return !l.inRetrievalBelt||a.unpackedItemIds?.includes(l.itemId)?[]:w?[{kind:'weapon' as const,weaponId:w.id,name:w.name}]:l.shield&&a.shield?[{kind:'shield' as const,name:a.shield.name}]:[];})];
}
export const canRetrieve=(a:Combatant,s:Selection)=>retrievableItems(a).some(r=>r.kind===s.kind&&(r.kind==='item'?r.itemId===s.itemId:r.kind==='weapon'?r.weaponId===s.weaponId:true));
export const beltSpent=(a:Combatant):Combatant=>({...a,sourceScopedEffects:refreshScopedEffect(a.sourceScopedEffects??[],scope(a),{kind:'turns',actorId:a.id,boundary:'start',remaining:10})});
