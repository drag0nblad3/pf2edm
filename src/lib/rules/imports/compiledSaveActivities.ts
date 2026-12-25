import type {ReviewedSaveAbility} from '../integration/reviewedSaveAbilityDefinition';
import creatures from '../../../data/compendium/creatures.json';
import {embeddedEntries} from './compiledEntries';

// The raw catalog, because the bestiary itself loads after this module.
const byId=new Map(creatures.map(c=>[c.id,c]));
const magic=['arcane','divine','occult','primal','magical'];
export type SaveMechanics=Omit<ReviewedSaveAbility,'id'|'source'|'revision'|'fingerprint'|'creatureId'|'nativeAbility'|'review'|'authoredIndex'|'costOf'>&{
 /** Damage for one, two and three actions; `damage` repeats the first row. */
 damageByActions?:readonly ReviewedSaveAbility['damage'][];
 /** The area once a troop is down to two segments. */
 reducedSizeFt?:number;
};
export interface SaveActivity {id:string;parentId:string;name:string;slug:string|null;level:number;mechanics:SaveMechanics}
/** Creature save activities (breaths, shrieks, gazes) as their compiled entries
 * state them. Cost and traits come from the action, the rest from its effect. */
export const compiledSaveActivities:readonly SaveActivity[]=[...embeddedEntries].flatMap(([parentId,entries])=>entries.flatMap(entry=>{
 const action=entry.actions[0],effect=action?.effects[0];
 if(effect?.type!=='save.activity')return [];
 const root=byId.get(parentId),own=root?.abilities.filter(a=>a.name===action.source.name)??[];
 if(!root||own.length!==1)throw Error('Save activity without its creature: '+entry.sourceId);
 const traits=(action.traits.action??[]).map(t=>t.id);
 return [{id:entry.sourceId,parentId,name:action.source.name,slug:('slug' in own[0]?own[0].slug:undefined)??null,level:root.level,mechanics:{
  actions:action.costs.find(c=>c.resource==='actions')!.amount as 1|2|3,traits,magical:traits.some(t=>magic.includes(t)),
  // Checked in full by the live definition validator before any use.
  ...effect.data as unknown as Omit<SaveMechanics,'actions'|'traits'|'magical'>}}];
}));

export type AuraMechanics=Omit<SaveMechanics,'actions'|'traits'|'magical'|'frequency'|'target'>&{
 /** When a creature meets the aura. `enter` alone waits for the first meeting. */
 on:readonly ('enter'|'start'|'end')[];radiusFt:number;
 /** Every aura of this family shares one immunity. */
 family?:string;
 /** Whoever rids itself of this condition is immune as after a success. */
 recovered?:string;
};
/** What a creature's death does to whoever stands around it. */
export type DeathMechanics=Omit<AuraMechanics,'on'|'family'|'recovered'>&{
 /** Healing for those that void energy restores, in place of the damage. */
 restores?:string;
};
interface PassiveSave<M> {id:string;parentId:string;name:string;text:string;level:number;traits:readonly string[];magical:boolean;mechanics:M}
export type SaveAura=PassiveSave<AuraMechanics>;
export type DeathBlast=PassiveSave<DeathMechanics>;
const passiveSaves=<M>(type:'save.aura'|'save.death'):ReadonlyMap<string,readonly PassiveSave<M>[]>=>new Map([...embeddedEntries].flatMap(([parentId,entries])=>{
 const found=entries.flatMap(entry=>{
  const action=entry.actions[0],effect=action?.effects[0];
  if(effect?.type!==type)return [];
  const root=byId.get(parentId),own=root?.abilities.filter(a=>a.name===action.source.name)??[];
  if(!root||own.length!==1)throw Error('Passive save without its creature: '+entry.sourceId);
  const traits=(action.traits.action??[]).map(t=>t.id).filter(t=>t!=='aura');
  return [{id:entry.sourceId,parentId,name:action.source.name,text:own[0].text,level:root.level,traits,magical:traits.some(t=>magic.includes(t)),mechanics:effect.data as unknown as M}];
 });
 return found.length?[[parentId,found] as const]:[];
}));
/** Auras that call for a save, by creature. */
export const compiledSaveAuras=passiveSaves<AuraMechanics>('save.aura');
/** Death blasts, by creature. */
export const compiledDeathBlasts=passiveSaves<DeathMechanics>('save.death');
