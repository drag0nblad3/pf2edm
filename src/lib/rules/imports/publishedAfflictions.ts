import {lookupCreature} from '../../bestiary';
import type {ReviewedAfflictionOperations} from '../integration/afflictionComposition';

/** Reviewed source declarations. Different exposure actions use the same
 * definition ID for the same disease; their exact archived item identities
 * remain separate. The native caller must still prove the hit/failed save,
 * recipient acquisition, immunity and authoritative campaign clock. */
const putridPlague:ReviewedAfflictionOperations={
 definition:{id:'disease:putrid-plague',kind:'disease',stages:[
  {intervalSeconds:3600,intervalDie:4,effectIds:[]},
  {intervalSeconds:86400,effectIds:['sickened']},
  {intervalSeconds:86400,effectIds:['sickened','slowed']},
  {intervalSeconds:86400,effectIds:['unconscious']},
  {intervalSeconds:0,terminal:true,effectIds:['death']},
 ]},
 effects:[
  {effectId:'sickened',lifetime:'affliction-bound'},
  {effectId:'slowed',lifetime:'stage-bound'},
  {effectId:'unconscious',lifetime:'affliction-bound'},
  {effectId:'death',lifetime:'instant'},
 ],
 operations:[
  {effectId:'sickened',kind:'condition',conditionId:'sickened',name:'Sickened',value:1},
  {effectId:'slowed',kind:'condition',conditionId:'slowed',name:'Slowed',value:1},
  {effectId:'unconscious',kind:'condition',conditionId:'unconscious',name:'Unconscious'},
  {effectId:'death',kind:'death'},
 ],
};
const text=`The @UUID[Compendium.pf2e.conditionitems.Item.Sickened] and @UUID[Compendium.pf2e.conditionitems.Item.Unconscious] conditions from putrid plague don't improve on their own until the disease is cured.

Saving Throw @Check[fortitude|dc:14]


Stage 1 carrier with no ill effect ([[/gmr 1d4 #hours]]{1d4 hours})

Stage 2 Sickened 1 (1 day)

Stage 3 Sickened 1 and Slowed 1 (1 day)

Stage 4 @UUID[Compendium.pf2e.conditionitems.Item.Unconscious] (1 day)

Stage 5 dead`;
const waspVenom:ReviewedAfflictionOperations={
 definition:{id:'poison:giant-wasp-venom',kind:'poison',maximumSeconds:36,stages:[
  {intervalSeconds:6,effectIds:[]},{intervalSeconds:6,effectIds:['clumsy']},{intervalSeconds:6,effectIds:['paralyzed']}
 ]},
 effects:[{effectId:'clumsy',lifetime:'stage-bound'},{effectId:'paralyzed',lifetime:'stage-bound'}],
 operations:[{effectId:'clumsy',kind:'condition',conditionId:'clumsy',name:'Clumsy',value:2},{effectId:'paralyzed',kind:'condition',conditionId:'paralyzed',name:'Paralyzed'}]
};
const waspSource={rootId:'pathfinder-monster-core:6aaBmiOgqZ5h2IhW',itemId:'K56mdzOHeveTvQ5D',slug:'giant-wasp-venom',strikeId:'dIKN1uas299xNK54'} as const;
const waspText='Saving Throw @Check[fortitude|dc:19]\n\n\nMaximum Duration 6 rounds\n\nStage 1 no effect (1 round)\n\nStage 2 Clumsy 2 (1 round)\n\nStage 3 @UUID[Compendium.pf2e.conditionitems.Item.Paralyzed] (1 round)';
const sources=[
 {rootId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',itemId:'Mjlek9OZ25Tga7Cg',slug:'filth-fever',strikeId:'yLnwKltbJHYpn8qC'},
 {rootId:'pathfinder-monster-core:6wPW2dvpt86Ou6bL',itemId:'DiGgJNOY5Na3eYp8',abilityItemId:'LTwSnVSVWZeWrLAC'},
] as const;
export function publishedAffliction(rootId:string){
 if(rootId===waspSource.rootId){
  const root=lookupCreature(rootId);
  if(!root||root.level!==3||root.abilities.filter(a=>a.name==='Giant Wasp Venom'&&a.action==='passive'&&a.actions===null&&a.slug===waspSource.slug&&a.text===waspText&&JSON.stringify(a.traits)===JSON.stringify(['incapacitation','poison'])).length!==1||!root.strikes.some(w=>w.id===waspSource.strikeId&&w.attackEffects.includes(waspSource.slug)))return;
  return {source:{...waspSource},save:'fortitude' as const,dc:19,review:structuredClone(waspVenom),traits:['incapacitation','poison'] as readonly string[],sourceLevel:3};
 }
 const source=sources.find(s=>s.rootId===rootId),root=lookupCreature(rootId);
 if(!source||!root)return;
 const matches=root.abilities.filter(a=>a.name==='Putrid Plague'&&a.action==='passive'&&a.actions===null&&a.traits.length===1&&a.traits[0]==='disease'&&a.text===text);
 if(matches.length!==1)return;
 if('strikeId' in source&&!root.strikes.some(w=>w.id===source.strikeId&&w.attackEffects.includes(source.slug)))return;
 if('abilityItemId' in source&&!root.abilities.some(a=>a.name==='Swarming Bites'&&a.actions===1&&a.text==="Each enemy in the swarm's space takes @Damage[1d6[piercing]|options:area-damage] damage and must attempt a @Check[reflex|dc:17|basic|options:area-effect] save. A creature that fails its save is exposed to putrid plague."))return;
 return {source:{...source},save:'fortitude' as const,dc:14,review:structuredClone(putridPlague),traits:['disease'] as readonly string[],sourceLevel:root.level};
}

/** Rebind the exact source item after the exposing creature leaves combat. */
export function publishedAfflictionByItem(sourceItemId:string){
 const source=[...sources,waspSource].find(s=>s.rootId+'/item:'+s.itemId===sourceItemId);
 return source&&publishedAffliction(source.rootId);
}
