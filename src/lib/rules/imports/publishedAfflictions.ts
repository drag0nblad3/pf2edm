import {lookupCreature} from '../../bestiary';
import {playerInjuryPoison} from './playerInjuryPoisons';
import {compiledVenom,isCompiledVenomRoot,stagedPoison} from './compiledPoisons';
export {playerInjuryPoison,isPlayerInjuryPoison} from './playerInjuryPoisons';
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
/** One venom shared by both printings. Its reservoir sentence needs the reviewed
 * refill action, so the text does not compile as a plain venom. */
const reservoirVenom={itemId:'WhTbPOtlxlYvCpJ6',slug:'homunculus-poison',strikeId:'ICjSF2djJxtdnASi',name:'Homunculus Poison',level:0,dc:15,
 text:'A homunculus has one dose of poison in a reservoir in its head. It can refill this poison from its reserves with an Interact action\n\nSaving Throw @Check[fortitude|dc:15]\n\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d6[poison]] and Enfeebled 1 (1 round).',
 review:stagedPoison('homunculus-poison',36,[{seconds:6,damage:'1d6',conditions:[{id:'enfeebled',value:1}]}])} as const;
export const homunculusReservoirRoots=["pathfinder-monster-core:9wNjq9BirBoxyJVH","pathfinder-monster-core:qDTbixJDMopR0ixh"] as readonly string[];
export const isHomunculusReservoir=(rootId:string,weaponId:string)=>homunculusReservoirRoots.includes(rootId)&&weaponId===reservoirVenom.strikeId;
export const isVenomRoot=(rootId:string)=>homunculusReservoirRoots.includes(rootId)||isCompiledVenomRoot(rootId);
const spiderSwarm={rootId:'pathfinder-monster-core:NcYbJS5PWBGdNDqh',itemId:'NIgj8uAlgosxMdVf',abilityItemId:'bEsmMOS1PqhLHHbh'} as const;
const swarmText="Each enemy in the spider swarm's space takes @Damage[1d4[piercing]|options:area-damage] damage with a @Check[reflex|dc:14|basic|options:area-effect] save.\n\nA creature that fails its save is exposed to spider swarm venom.";
const swarmVenom:ReviewedAfflictionOperations={
 definition:{id:'poison:spider-swarm-venom',kind:'poison',maximumSeconds:24,stages:[{intervalSeconds:6,effectIds:['one','enfeebled']},{intervalSeconds:6,effectIds:['d4','enfeebled']}]},
 effects:[{effectId:'one',lifetime:'instant'},{effectId:'d4',lifetime:'instant'},{effectId:'enfeebled',lifetime:'stage-bound'}],
 operations:[{effectId:'one',kind:'damage',formula:'1',damageType:'poison'},{effectId:'d4',kind:'damage',formula:'1d4',damageType:'poison'},{effectId:'enfeebled',kind:'condition',conditionId:'enfeebled',name:'Enfeebled',value:1}]
};
const sources=[
 {rootId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',itemId:'Mjlek9OZ25Tga7Cg',slug:'filth-fever',strikeId:'yLnwKltbJHYpn8qC'},
 {rootId:'pathfinder-monster-core:6wPW2dvpt86Ou6bL',itemId:'DiGgJNOY5Na3eYp8',abilityItemId:'LTwSnVSVWZeWrLAC'},
] as const;
export function publishedAffliction(rootId:string){
 if(rootId===spiderSwarm.rootId){
  const root=lookupCreature(rootId);
  if(!root||root.level!==0||root.abilities.filter(a=>a.name==='Spider Swarm Venom'&&a.action==='passive'&&a.actions===null&&JSON.stringify(a.traits)===JSON.stringify(['poison'])&&a.text==="Saving Throw @Check[fortitude|dc:14]\n\n\nMaximum Duration 4 rounds\n\nStage 1 @Damage[1[poison]] and Enfeebled 1 (1 round)\n\nStage 2 @Damage[1d4[poison]] and enfeebled 1 (1 round)").length!==1||root.abilities.filter(a=>a.name==='Swarming Bites'&&a.action==='action'&&a.actions===1&&a.text===swarmText&&a.traits.length===0).length!==1)return;
  return {source:{...spiderSwarm},save:'fortitude' as const,dc:14,review:structuredClone(swarmVenom),traits:['poison'] as readonly string[],sourceLevel:0,originTraits:[...root.traits]};
 }
 const compiled=compiledVenom(rootId);
 if(compiled)return compiled;
 if(homunculusReservoirRoots.includes(rootId)){
  const v=reservoirVenom,root=lookupCreature(rootId);
  if(!root||root.level!==v.level||root.abilities.filter(a=>a.name===v.name&&a.action==='passive'&&a.actions===null&&a.slug===v.slug&&a.text===v.text&&JSON.stringify(a.traits)===JSON.stringify(['poison'])).length!==1||root.strikes.filter(w=>w.id===v.strikeId&&JSON.stringify(w.attackEffects)===JSON.stringify([v.slug])).length!==1)return;
  return {source:{rootId,itemId:v.itemId,slug:v.slug,strikeId:v.strikeId,attackEffects:[v.slug] as readonly string[]},save:'fortitude' as const,dc:v.dc,review:structuredClone(v.review),traits:['poison'] as readonly string[],sourceLevel:v.level,originTraits:[...root.traits]};
 }
 if(rootId===waspSource.rootId){
  const root=lookupCreature(rootId);
  if(!root||root.level!==3||root.abilities.filter(a=>a.name==='Giant Wasp Venom'&&a.action==='passive'&&a.actions===null&&a.slug===waspSource.slug&&a.text===waspText&&JSON.stringify(a.traits)===JSON.stringify(['incapacitation','poison'])).length!==1||!root.strikes.some(w=>w.id===waspSource.strikeId&&w.attackEffects.includes(waspSource.slug)))return;
  return {source:{...waspSource},save:'fortitude' as const,dc:19,review:structuredClone(waspVenom),traits:['incapacitation','poison'] as readonly string[],sourceLevel:3,originTraits:[...root.traits]};
 }
 const source=sources.find(s=>s.rootId===rootId),root=lookupCreature(rootId);
 if(!source||!root)return;
 const matches=root.abilities.filter(a=>a.name==='Putrid Plague'&&a.action==='passive'&&a.actions===null&&a.traits.length===1&&a.traits[0]==='disease'&&a.text===text);
 if(matches.length!==1)return;
 if('strikeId' in source&&!root.strikes.some(w=>w.id===source.strikeId&&w.attackEffects.includes(source.slug)))return;
 if('abilityItemId' in source&&!root.abilities.some(a=>a.name==='Swarming Bites'&&a.actions===1&&a.text==="Each enemy in the swarm's space takes @Damage[1d6[piercing]|options:area-damage] damage and must attempt a @Check[reflex|dc:17|basic|options:area-effect] save. A creature that fails its save is exposed to putrid plague."))return;
 return {source:{...source},save:'fortitude' as const,dc:14,review:structuredClone(putridPlague),traits:['disease'] as readonly string[],sourceLevel:root.level,originTraits:[...root.traits]};
}


/** Rebind the exact source item after the exposing creature leaves combat. */
export function publishedAfflictionByItem(sourceItemId:string){
 if(sourceItemId.startsWith('equipment:'))return playerInjuryPoison(sourceItemId);
 const rootId=sourceItemId.split('/item:')[0],found=publishedAffliction(rootId);
 return found&&rootId+'/item:'+found.source.itemId===sourceItemId?found:undefined;
}
/** The on-hit effects printed on a Strike that carries this affliction, or
 * undefined for any other Strike. Only a compiled venom names several. */
export function afflictionStrikeEffects(b:NonNullable<ReturnType<typeof publishedAffliction>>,weaponId:string):readonly string[]|undefined{
 const s=b.source;
 if('strikes' in s&&s.strikes)return Object.hasOwn(s.strikes,weaponId)?s.strikes[weaponId]:undefined;
 if(!('strikeId' in s)||s.strikeId!==weaponId)return;
 return 'attackEffects' in s?s.attackEffects??[s.slug]:[s.slug];
}
