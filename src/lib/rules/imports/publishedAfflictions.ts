import {lookupCreature} from '../../bestiary';
import {playerInjuryPoison} from './playerInjuryPoisons';
import {compiledVenom,isCompiledVenomRoot,spellAffliction,stagedPoison} from './compiledPoisons';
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
/** One venom shared by both printings. Its reservoir sentence needs the reviewed
 * refill action, so the text does not compile as a plain venom. */
const reservoirVenom={itemId:'WhTbPOtlxlYvCpJ6',slug:'homunculus-poison',strikeId:'ICjSF2djJxtdnASi',name:'Homunculus Poison',level:0,dc:15,
 text:'A homunculus has one dose of poison in a reservoir in its head. It can refill this poison from its reserves with an Interact action\n\nSaving Throw @Check[fortitude|dc:15]\n\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d6[poison]] and Enfeebled 1 (1 round).',
 review:stagedPoison('homunculus-poison',36,[{seconds:6,damage:'1d6',conditions:[{id:'enfeebled',value:1}]}])} as const;
export const homunculusReservoirRoots=["pathfinder-monster-core:9wNjq9BirBoxyJVH","pathfinder-monster-core:qDTbixJDMopR0ixh"] as readonly string[];
export const isHomunculusReservoir=(rootId:string,weaponId:string)=>homunculusReservoirRoots.includes(rootId)&&weaponId===reservoirVenom.strikeId;
/** Venoms whose wording the compiler cannot read: a last stage without its interval, or two types of damage. */
const urveth={seconds:6,damage:'3d6',damageType:'void',also:{damage:'2d6',damageType:'poison'}} as const;
const reviewedVenoms=[
 {rootId:'pathfinder-monster-core:AJ5LuNMVPLCydryP',itemId:'giant-viper-venom',slug:'giant-viper-venom',strikeId:'3g9yO52wil4VC4Dz',name:'Giant Viper Venom',level:2,dc:17,
  text:'Saving Throw @Check[fortitude|dc:17]\n\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d6[poison]] damage (1 round)\n\nStage 2 @Damage[1d6[poison]] damage and Drained 1',
  review:stagedPoison('giant-viper-venom',36,[{seconds:6,damage:'1d6',conditions:[]},{seconds:6,damage:'1d6',conditions:[{id:'drained',value:1}]}])},
 {rootId:'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c',itemId:'urveth-venom',slug:'urveth-venom',strikeId:'1y7qe4eff55izld8',name:'Urveth Venom',level:18,dc:37,
  text:'Saving Throw @Check[fortitude|dc:37]\n\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[3d6[void],2d6[poison]]{3d6 void damage and 2d6 poison damage} (1 round)\n\nStage 2 @Damage[3d6[void],2d6[poison]]{3d6 void damage and 2d6 poison damage}, and Enfeebled 2 (1 round)\n\nStage 3 @Damage[3d6[void],2d6[poison]]{3d6 void damage and 2d6 poison damage}, and Enfeebled 4 (1 round)',
  review:stagedPoison('urveth-venom',36,[{...urveth,conditions:[]},{...urveth,conditions:[{id:'enfeebled',value:2}]},{...urveth,conditions:[{id:'enfeebled',value:4}]}])},
] as const;
const venomRow=(rootId:string)=>homunculusReservoirRoots.includes(rootId)?reservoirVenom:reviewedVenoms.find(v=>v.rootId===rootId);
export const isVenomRoot=(rootId:string)=>!!venomRow(rootId)||isCompiledVenomRoot(rootId);
const sources=[
 {rootId:'pathfinder-monster-core:iIJPJcDT8wlJ8z5M',itemId:'Mjlek9OZ25Tga7Cg',slug:'filth-fever',strikeId:'yLnwKltbJHYpn8qC'},
 {rootId:'pathfinder-monster-core:6wPW2dvpt86Ou6bL',itemId:'DiGgJNOY5Na3eYp8',abilityItemId:'LTwSnVSVWZeWrLAC'},
] as const;
export function publishedAffliction(rootId:string){
 const compiled=compiledVenom(rootId);
 if(compiled)return compiled;
 const v=venomRow(rootId);
 if(v){
  const root=lookupCreature(rootId);
  if(!root||root.level!==v.level||root.abilities.filter(a=>a.name===v.name&&a.action==='passive'&&a.actions===null&&a.slug===v.slug&&a.text===v.text&&JSON.stringify(a.traits)===JSON.stringify(['poison'])).length!==1||root.strikes.filter(w=>w.id===v.strikeId&&JSON.stringify(w.attackEffects)===JSON.stringify([v.slug])).length!==1)return;
  return {source:{rootId,itemId:v.itemId,slug:v.slug,strikeId:v.strikeId,attackEffects:[v.slug] as readonly string[]},save:'fortitude' as const,dc:v.dc,review:structuredClone(v.review),traits:['poison'] as readonly string[],sourceLevel:v.level,originTraits:[...root.traits]};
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
 if(sourceItemId.startsWith('spells:'))return spellAffliction(sourceItemId);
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
