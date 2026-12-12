import {supernaturalSensesActive} from '../combat/classFeatPassives';
import type {Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {whisperElfHears} from '../../ancestryHeritageRules';

export const streetWatcherRootId='pathfinder-monster-core:FWLTPQZzrVsokXHb';
const keenEyesText="Published rule (manual unless separately automated): The halfling gains a +2 circumstance bonus when using the @UUID[Compendium.pf2e.actionspf2e.Item.Seek] action to find @UUID[Compendium.pf2e.conditionitems.Item.Hidden] or @UUID[Compendium.pf2e.conditionitems.Item.Undetected] creatures within 30 feet of it.\n\nWhenever the halfling targets a creature that is @UUID[Compendium.pf2e.conditionitems.Item.Concealed] or hidden from them, reduce the DC of the flat check to @Check[flat|dc:3] for a concealed target or @Check[flat|dc:9] for a hidden one.";
/** Pinned Monster Core occurrence 48CFcDY5R0rTxFmv. No ancestry/name
 * inference, and no grant from a copied ability on a foreign creature. */
export function hasReviewedKeenEyes(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&root?.parentId===streetWatcherRootId&&root.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&root.actorId===actor.id&&root.placementId===actor.sourceEnemyId&&
  actor.abilities?.filter(a=>a.name==='Keen Eyes'&&a.actions==='free'&&a.type==='passive'&&a.description===keenEyesText&&a.traits?.length===0).length===1;
}
export type TargetingFlatDC=0|3|5|9|11;
export function keenEyesTargetDC(actor:Combatant,dc:0|5|11):TargetingFlatDC{
 return hasReviewedKeenEyes(actor)||whisperElfHears(actor)||supernaturalSensesActive(actor)?dc===5?3:dc===11?9:0:dc;
}
/** Seek consumes this typed candidate only for a target
 * which is actually Hidden/Undetected and within the printed distance. */
export function keenEyesSeekModifiers(actor:Combatant,distanceFt:number,visibility:'observed'|'concealed'|'hidden'|'undetected'):NumericModifier[]{
 return hasReviewedKeenEyes(actor)&&Number.isFinite(distanceFt)&&distanceFt>=0&&distanceFt<=30&&(visibility==='hidden'||visibility==='undetected')?[{source:'keen-eyes',type:'circumstance',value:2}]:[];
}
