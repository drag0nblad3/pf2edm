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
const lowVenoms=[
 {rootId:'pathfinder-monster-core:1uVwkGlqYzyWaDMy',itemId:'TnaXi3v3iBDjotwd',slug:'viper-venom',strikeId:'iHa81hIBKMF5eXxi',name:'Viper Venom',dc:16,rounds:4,
  text:'Saving Throw @Check[fortitude|dc:16]\n\n\nMaximum Duration 4 rounds\n\nStage 1 @Damage[1d8[poison]] (1 round).',
  stages:[['d8']]},
 {rootId:'pathfinder-monster-core:NRBgcu0LkXXp8mtp',itemId:'PIjZTZsbQlriq5X3',slug:'giant-centipede-venom',strikeId:'1U37Lsr3NMgzLqLM',name:'Giant Centipede Venom',dc:14,rounds:6,
  text:'Saving Throw @Check[fortitude|dc:14]\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d4[poison]] damage (1 round)\n\nStage 2 1d4 poison damage and @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard] (1 round)\n\nStage 3 1d4 poison damage, Clumsy 1, and @UUID[Compendium.pf2e.conditionitems.Item.Fatigued] (1 round)',
  stages:[['d4'],['d4','off-guard'],['d4','clumsy','fatigued']]},
 {rootId:'pathfinder-monster-core:uzH85ifDz5GU525p',itemId:'BIjOxLctW7PgHsOt',slug:'compsognathus-venom',strikeId:'Pq25te8zoxBzUMRN',name:'Compsognathus Venom',dc:16,rounds:4,
  text:'Saving Throw @Check[fortitude|dc:16]\n\nMaximum Duration 4 rounds\n\nStage 1 @Damage[1d6[poison]] damage and Enfeebled 1 (1 round)\n\nStage 2 @Damage[1d8[poison]] damage and Enfeebled 1 (1 round)',
  stages:[['d6','enfeebled'],['d8','enfeebled']]},
] as const;
export const isLowVenomRoot=(rootId:string)=>lowVenoms.some(s=>s.rootId===rootId);
function lowVenomReview(s:typeof lowVenoms[number]):ReviewedAfflictionOperations{
 const ids=[...new Set<string>(s.stages.flat())];
 const operations:ReviewedAfflictionOperations['operations']=ids.map(effectId=>{
  if(/^d[468]$/.test(effectId))return {effectId,kind:'damage',formula:'1'+effectId,damageType:'poison'};
  if(effectId==='clumsy'||effectId==='enfeebled')return {effectId,kind:'condition',conditionId:effectId,name:effectId==='clumsy'?'Clumsy':'Enfeebled',value:1};
  if(effectId==='off-guard'||effectId==='fatigued')return {effectId,kind:'condition',conditionId:effectId,name:effectId==='off-guard'?'Off-Guard':'Fatigued'};
  throw Error('Unreviewed venom stage operation');
 });
 return {definition:{id:'poison:'+s.slug,kind:'poison',maximumSeconds:s.rounds*6,stages:s.stages.map(effectIds=>({intervalSeconds:6,effectIds}))},
  effects:operations.map(o=>({effectId:o.effectId,lifetime:o.kind==='damage'?'instant':'stage-bound'})),operations};
}
const sources=[
 {rootId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',itemId:'Mjlek9OZ25Tga7Cg',slug:'filth-fever',strikeId:'yLnwKltbJHYpn8qC'},
 {rootId:'pathfinder-monster-core:6wPW2dvpt86Ou6bL',itemId:'DiGgJNOY5Na3eYp8',abilityItemId:'LTwSnVSVWZeWrLAC'},
] as const;
export function publishedAffliction(rootId:string){
 const venom=lowVenoms.find(s=>s.rootId===rootId);
 if(venom){
  const root=lookupCreature(rootId);
  if(!root||root.level!==-1||root.abilities.filter(a=>a.name===venom.name&&a.action==='passive'&&a.actions===null&&a.slug===venom.slug&&a.text===venom.text&&JSON.stringify(a.traits)===JSON.stringify(['poison'])).length!==1||root.strikes.filter(w=>w.id===venom.strikeId&&w.attackEffects.length===1&&w.attackEffects[0]===venom.slug).length!==1)return;
  const {rootId:venomRootId,itemId,slug,strikeId}=venom;
  return {source:{rootId:venomRootId,itemId,slug,strikeId},save:'fortitude' as const,dc:venom.dc,review:lowVenomReview(venom),traits:['poison'] as readonly string[],sourceLevel:-1};
 }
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
 const source=[...sources,waspSource,...lowVenoms].find(s=>s.rootId+'/item:'+s.itemId===sourceItemId);
 return source&&publishedAffliction(source.rootId);
}
