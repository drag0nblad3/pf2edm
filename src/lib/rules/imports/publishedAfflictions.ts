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
 {rootId:'pathfinder-monster-core:1uVwkGlqYzyWaDMy',itemId:'TnaXi3v3iBDjotwd',slug:'viper-venom',strikeId:'iHa81hIBKMF5eXxi',name:'Viper Venom',level:-1,dc:16,rounds:4,
  text:'Saving Throw @Check[fortitude|dc:16]\n\n\nMaximum Duration 4 rounds\n\nStage 1 @Damage[1d8[poison]] (1 round).',
  stages:[['d8']]},
 {rootId:'pathfinder-monster-core:NRBgcu0LkXXp8mtp',itemId:'PIjZTZsbQlriq5X3',slug:'giant-centipede-venom',strikeId:'1U37Lsr3NMgzLqLM',name:'Giant Centipede Venom',level:-1,dc:14,rounds:6,
  text:'Saving Throw @Check[fortitude|dc:14]\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d4[poison]] damage (1 round)\n\nStage 2 1d4 poison damage and @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard] (1 round)\n\nStage 3 1d4 poison damage, Clumsy 1, and @UUID[Compendium.pf2e.conditionitems.Item.Fatigued] (1 round)',
  stages:[['d4'],['d4','off-guard'],['d4','clumsy','fatigued']]},
 {rootId:'pathfinder-monster-core:uzH85ifDz5GU525p',itemId:'BIjOxLctW7PgHsOt',slug:'compsognathus-venom',strikeId:'Pq25te8zoxBzUMRN',name:'Compsognathus Venom',level:-1,dc:16,rounds:4,
  text:'Saving Throw @Check[fortitude|dc:16]\n\nMaximum Duration 4 rounds\n\nStage 1 @Damage[1d6[poison]] damage and Enfeebled 1 (1 round)\n\nStage 2 @Damage[1d8[poison]] damage and Enfeebled 1 (1 round)',
  stages:[['d6','enfeebled'],['d8','enfeebled']]},
 {"rootId":"pathfinder-monster-core-2:4SfnQzORMdmBsp49","itemId":"wwU7A4TFUHjTgMDd","slug":"dream-spider-venom","strikeId":"j1ZFhictg9UH06TQ","name":"Dream Spider Venom","level":0,"dc":16,"rounds":4,"text":"Saving Throw @Check[fortitude|dc:16]\n\nMaximum Duration 4 rounds\n\nStage 1 Stupefied 1 (1 round)\n\nStage 2 @Damage[1d6[poison]] damage plus stupefied 1 (1 round)","stages":[["stupefied"],["d6","stupefied"]]},
 {"rootId":"pathfinder-monster-core-2:KIwZekBcdyBX8X9k","itemId":"4aOd9uHRN6guAjln","slug":"spear-frog-venom","strikeId":"78Xcy6Fmsou4ZZ8n","name":"Spear Frog Venom","level":0,"dc":15,"rounds":6,"text":"Saving Throw @Check[fortitude|dc:15]\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d4[poison]] damage (1 round)\n\nStage 2 @Damage[1d6[poison]] damage and Enfeebled 1 (1 round)","stages":[["d4"],["d6","enfeebled"]]},
 {"rootId":"pathfinder-monster-core-2:rVzdgqUn7slx2WSS","itemId":"1Uuz6LiipUf2zg6d","slug":"sea-snake-venom","strikeId":"aRNHWJGa3h80o7yX","name":"Sea Snake Venom","level":0,"dc":16,"rounds":4,"text":"Saving Throw @Check[fortitude|dc:16]\n\nMaximum Duration 4 rounds\n\nStage 1 @Damage[1d6[poison]] damage (1 round)\n\nStage 2 @Damage[1d6[poison]] damage and Enfeebled 1 (1 round)","stages":[["d6"],["d6","enfeebled"]]},
 {"rootId":"pathfinder-monster-core:A4VgQIHsqJKssQOM","itemId":"egV0y60X9Okkmuoc","slug":"hunting-spider-venom","strikeId":"IUA7ZWVTepsameDv","name":"Hunting Spider Venom","level":1,"dc":16,"rounds":6,"text":"Saving Throw @Check[fortitude|dc:16]\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d4[poison]] damage and @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard] (1 round)\n\nStage 2 @Damage[1d6[poison]] damage, Clumsy 1, and off-guard (1 round)\n\nStage 3 1d6 poison damage, Clumsy 2, and off-guard (1 round)","stages":[["d4","off-guard"],["d6","clumsy","off-guard"],["d6","clumsy-2","off-guard"]]},
 {"rootId":"pathfinder-monster-core:nFhAJSpbJz1w71EU","itemId":"bgr9Qyvp6pX1W3KQ","slug":"raktavarna-venom","strikeId":"HeSYt5jeXQwluP8x","name":"Raktavarna Venom","level":1,"dc":16,"rounds":6,"text":"Saving Throw @Check[fortitude|dc:16]\n\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d4[poison]] damage and Stupefied 1 (1 round)\n\nStage 2 @Damage[1d4[poison]] damage and Stupefied 2 (1 round)","stages":[["d4","stupefied"],["d4","stupefied-2"]]},
 {"rootId":"pathfinder-monster-core-2:cneF8jYlvluvLkZM","itemId":"zVDg72KpqmTWTtgS","slug":"doru-venom","strikeId":"6jXWp7OM7AukkRT3","name":"Doru Venom","level":1,"dc":16,"rounds":6,"text":"Saving Throw @Check[fortitude|dc:16]\n\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d6[poison]] damage (1 round)\n\nStage 2 @Damage[1d6[poison]] damage and Stupefied 1 (1 round)\n\nStage 3 @Damage[1d6[poison]] damage and Stupefied 2 (1 round)","stages":[["d6"],["d6","stupefied"],["d6","stupefied-2"]]},
 {"rootId":"pathfinder-monster-core:Rr1u6WvZEdPw1s6v","itemId":"We6LladGR4C687q0","slug":"reefclaw-venom","strikeId":"oGR3hLNhUlAR66Kw","name":"Reefclaw Venom","level":1,"dc":17,"rounds":4,"text":"Saving Throw @Check[fortitude|dc:17]\n\n\nMaximum Duration 4 rounds\n\nStage 1 @Damage[1d6[poison]] damage and Enfeebled 1 (1 round)\n\nStage 2 @Damage[1d6[poison]] damage and Enfeebled 2 (1 round)","stages":[["d6","enfeebled"],["d6","enfeebled-2"]],"attackEffects":["grab","reefclaw-venom"]},
 {"rootId":"pathfinder-monster-core:9wNjq9BirBoxyJVH","itemId":"WhTbPOtlxlYvCpJ6","slug":"homunculus-poison","strikeId":"ICjSF2djJxtdnASi","name":"Homunculus Poison","level":0,"dc":15,"rounds":6,"text":"A homunculus has one dose of poison in a reservoir in its head. It can refill this poison from its reserves with an Interact action\n\nSaving Throw @Check[fortitude|dc:15]\n\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d6[poison]] and Enfeebled 1 (1 round).","stages":[["d6","enfeebled"]]},
 {"rootId":"pathfinder-monster-core:qDTbixJDMopR0ixh","itemId":"WhTbPOtlxlYvCpJ6","slug":"homunculus-poison","strikeId":"ICjSF2djJxtdnASi","name":"Homunculus Poison","level":0,"dc":15,"rounds":6,"text":"A homunculus has one dose of poison in a reservoir in its head. It can refill this poison from its reserves with an Interact action\n\nSaving Throw @Check[fortitude|dc:15]\n\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d6[poison]] and Enfeebled 1 (1 round).","stages":[["d6","enfeebled"]]},
 {"rootId":"pathfinder-monster-core-2:V96EY8vLy7alnun9","itemId":"wrisTXltKN2ggF1B","slug":"mandragora-venom","strikeId":"xqB9FvxJUsDUDs15","name":"Mandragora Venom","level":4,"dc":21,"rounds":6,"text":"Saving Throw @Check[fortitude|dc:21]\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d6[poison]] damage and Stupefied 1 (1 round)\n\nStage 2 1d6 poison damage, @UUID[Compendium.pf2e.conditionitems.Item.Confused], and stupefied 1 (1 round)\n\nStage 3 @Damage[2d6[poison]] damage, confused, and and stupefied 1 (1 round)","stages":[["d6","stupefied"],["d6","confused","stupefied"],["2d6","confused","stupefied"]]},
] as const;
export const homunculusReservoirRoots=["pathfinder-monster-core:9wNjq9BirBoxyJVH","pathfinder-monster-core:qDTbixJDMopR0ixh"] as readonly string[];
export const isHomunculusReservoir=(rootId:string,weaponId:string)=>homunculusReservoirRoots.includes(rootId)&&weaponId==='ICjSF2djJxtdnASi';
export const isLowVenomRoot=(rootId:string)=>lowVenoms.some(s=>s.rootId===rootId);
function lowVenomReview(s:typeof lowVenoms[number]):ReviewedAfflictionOperations{
 const ids=[...new Set<string>(s.stages.flat())];
 const operations:ReviewedAfflictionOperations['operations']=ids.map(effectId=>{
  if(/^(?:[1-9]\d*)?d[468]$/.test(effectId))return {effectId,kind:'damage',formula:effectId.startsWith('d')?'1'+effectId:effectId,damageType:'poison'};
  if(effectId==='confused')return {effectId,kind:'condition',conditionId:effectId,name:'Confused'};
  const ranked=/^(clumsy|enfeebled|stupefied)(-2)?$/.exec(effectId);
  if(ranked){const conditionId=ranked[1];return {effectId,kind:'condition',conditionId,name:conditionId==='clumsy'?'Clumsy':conditionId==='enfeebled'?'Enfeebled':'Stupefied',value:ranked[2]?2:1};}
  if(effectId==='off-guard'||effectId==='fatigued')return {effectId,kind:'condition',conditionId:effectId,name:effectId==='off-guard'?'Off-Guard':'Fatigued'};
  throw Error('Unreviewed venom stage operation');
 });
 return {definition:{id:'poison:'+s.slug,kind:'poison',maximumSeconds:s.rounds*6,stages:s.stages.map(effectIds=>({intervalSeconds:6,effectIds}))},
  effects:operations.map(o=>({effectId:o.effectId,lifetime:o.kind==='damage'?'instant':'stage-bound'})),operations};
}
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
 const venom=lowVenoms.find(s=>s.rootId===rootId);
 if(venom){
  const root=lookupCreature(rootId);
  const attackEffects='attackEffects' in venom?venom.attackEffects:[venom.slug];
  if(!root||root.level!==venom.level||root.abilities.filter(a=>a.name===venom.name&&a.action==='passive'&&a.actions===null&&a.slug===venom.slug&&a.text===venom.text&&JSON.stringify(a.traits)===JSON.stringify(['poison'])).length!==1||root.strikes.filter(w=>w.id===venom.strikeId&&JSON.stringify(w.attackEffects)===JSON.stringify(attackEffects)).length!==1)return;
  const {rootId:venomRootId,itemId,slug,strikeId}=venom;
  return {source:{rootId:venomRootId,itemId,slug,strikeId,attackEffects},save:'fortitude' as const,dc:venom.dc,review:lowVenomReview(venom),traits:['poison'] as readonly string[],sourceLevel:venom.level,originTraits:[...root.traits]};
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
 const source=[...sources,waspSource,spiderSwarm,...lowVenoms].find(s=>s.rootId+'/item:'+s.itemId===sourceItemId);
 return source&&publishedAffliction(source.rootId);
}
