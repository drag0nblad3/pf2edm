import {supernaturalSensesActive} from '../combat/classFeatPassives';
import type {Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {whisperElfHears} from '../../ancestryHeritageRules';
import {ancestryIdentity} from '../../characterSourceFacts';

import rawCreatures from '../../../data/compendium/creatures.json';

export const streetWatcherRootId='pathfinder-monster-core:FWLTPQZzrVsokXHb';
const keenEyesText="Published rule (manual unless separately automated): The halfling gains a +2 circumstance bonus when using the @UUID[Compendium.pf2e.actionspf2e.Item.Seek] action to find @UUID[Compendium.pf2e.conditionitems.Item.Hidden] or @UUID[Compendium.pf2e.conditionitems.Item.Undetected] creatures within 30 feet of it.\n\nWhenever the halfling targets a creature that is @UUID[Compendium.pf2e.conditionitems.Item.Concealed] or hidden from them, reduce the DC of the flat check to @Check[flat|dc:3] for a concealed target or @Check[flat|dc:9] for a hidden one.";
// Only complete, matching passive source clauses are admitted. The two
// published variants differ in pronouns and paragraph breaks, not mechanics.
const approvedTexts=new Set([keenEyesText,keenEyesText.replace('of it.\n\nWhenever','of them. Whenever')]);
const prefix='Published rule (manual unless separately automated): ';
const byRoot=new Map<string,string>();
for(const row of rawCreatures as readonly {id:string;abilities:readonly {name:string;action:string;actions:number|null;traits:readonly string[];text:string}[]}[]){
 const candidates=row.abilities.filter(a=>a.name==='Keen Eyes');
 const a=candidates[0];
 if(candidates.length===1&&a.action==='passive'&&a.actions===null&&a.traits.length===0&&approvedTexts.has(prefix+a.text))byRoot.set(row.id,prefix+a.text);
}
export const isPublishedKeenEyesRoot=(id:string)=>byRoot.has(id);
/** No ancestry/name inference or grant from a copied or duplicate ability. */
export function hasReviewedKeenEyes(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return false;
 const text=byRoot.get(root.parentId);
 if(!text)return false;
 const owned=actor.abilities?.filter(a=>a.name==='Keen Eyes')??[];
 return owned.length===1&&owned[0].actions==='free'&&owned[0].type==='passive'&&owned[0].description===text&&owned[0].traits?.length===0;
}
/** The halfling ancestry feature (ancestry-features:y1EmCv2cEb5hXBwx). Its Seek bonus plays from its own published rule. */
const halflingKeenEyes=(actor:Combatant):boolean=>actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&ancestryIdentity(actor.playerAncestry??'')==='halfling';
export type TargetingFlatDC=0|3|5|6|9|11|12;
export function keenEyesTargetDC(actor:Combatant,dc:0|5|11):TargetingFlatDC{
 return hasReviewedKeenEyes(actor)||halflingKeenEyes(actor)||whisperElfHears(actor)||supernaturalSensesActive(actor)?dc===5?3:dc===11?9:0:dc;
}
/** Seek consumes this typed candidate only for a target
 * which is actually Hidden/Undetected and within the printed distance. */
export function keenEyesSeekModifiers(actor:Combatant,distanceFt:number,visibility:'observed'|'concealed'|'hidden'|'undetected'):NumericModifier[]{
 return hasReviewedKeenEyes(actor)&&Number.isFinite(distanceFt)&&distanceFt>=0&&distanceFt<=30&&(visibility==='hidden'||visibility==='undetected')?[{source:'keen-eyes',type:'circumstance',value:2}]:[];
}
