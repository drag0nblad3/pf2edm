import {dragonArcanaSlotCaster} from './rules/spellcasting/dragonArcana';
import {atRank} from './skillRank';
import {advancedWeaponRank,generalMartialRankFloor,generalRankSources} from './generalProficiencyFeats';
import {sourceClassRankFloor} from './sourceClassProgression';
import {findDedication} from '../data/archetypes/dedications';
import {archetypeNaturalWeapons} from './archetypeNaturalWeapons';
import {reprojectVerifiedDefensiveProfile} from './inventoryArmor';
import {rogueRacketName} from './rules/integration/sneakAttack';
import {creatureSizeRank} from './rules/combat/gridGeometry';
import {permanentPcSwimSpeed} from './rules/combat/waterMovement';
import {builderAdditionalLores,loreIdentity,additionalLoreRank,projectNamedLoreRankFloor} from './rules/exploration/skillTrainingFeats';
import {searchEquipment} from './equipmentCompendium';
import type {CharacterSheet,ProficiencyRank,SkillKey,WeaponGroup} from '../types/pf2e';
import type {CompendiumFeat} from './pf2eRulesCompendium';
import type {CharacterFilterContext} from './rulesFilter';
import {classProficiencyFloor} from './characterSourceFacts';
import {classGrantsShieldBlock} from './rules/imports/actionGrants';
import {lowLevelArchetypeFollowupKey,reviewedActionDedication,ownedArchetypeGrant,reviewedScoutDedication,reviewedMartialArtist,reviewedSentinelDedication} from './rules/imports/archetypeGrants';
import {archetypeArmorRanks,sentinelArmorRanks} from './reviewedArmorRanks';
import {reprojectVerifiedArmorRanks} from './inventoryArmor';
import {nativeAncestryWeaponRank} from './ancestryFeatEffects';
import {fighterWeaponRankInput} from './campaigns/classAdvancementChoices';
import {getWeaponSpecializationBonus} from './pf2eClassProgression';
import {isDniFeat} from './compendium/contentDni';
import {classifyImportedFeat} from './pf2eCompendium';
import {createFamiliar,createAnimalCompanion,ANIMAL_COMPANION_PRESETS,rescaleCompanionToLevel,COMMANDERS_COMPANION_SOURCE,ownsCommandersCompanion} from './pf2eCompanions';
import {reviewedRecoveryDedication,ownsBattleMedicinePrerequisite} from './rules/imports/archetypeRecovery';
import {reviewedBountyHunterDedication} from './archetypeMartialDedications';
import {reviewedDirectUtilityDedication,canAcquireDirectUtilityDedication} from './archetypeUtilityDedications';
import {reviewedDirectSpecialistDedication,isWeaponImproviserDedication} from './archetypeSpecialistDedications';
import {reviewedExpandedDirectDedication,canAcquireExpandedDirectDedication} from './archetypeExpandedDedications';

/** Only for the complete, source-bound action-grant roots. Use explicit
 * recorded ranks first, and native class floors for otherwise missing ranks.
 * Do not infer imported training from a held item or its attack bonus. */
export function actionDedicationContext(pc:CharacterSheet,feat:CompendiumFeat,ctx:CharacterFilterContext):CharacterFilterContext|undefined{
 const registered=lowLevelArchetypeFollowupKey(feat);
 if(registered){
  const candidate={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:'Archetype acquisition preview'};
  if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},registered))return;
 }
 if(reviewedMarineMarauderDedication(feat)){
  const candidate={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:'Archetype acquisition preview'};
  if(pc.source!=='builder'||(pc.skills.athletics?.profRank??0)<2||candidate.publishedFeatSourceId!==feat.sourceId||
    !ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'marineMarauder'))return;
 }
 if(feat.sourceId==='feats:1wTXeBrYU6BVEEOn'||feat.sourceId==='feats:JO3mcFvxjRp1V8XK'||feat.sourceId==='feats:AuIE19F9rY3YvXf6'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   const key=feat.sourceId==='feats:AuIE19F9rY3YvXf6'?'magicalScholastics':feat.sourceId==='feats:JO3mcFvxjRp1V8XK'?'contortionist':'stageFighting';
   if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},key))return;
 }
 if(feat.sourceId==='feats:j9Rp4fOZIxizyvYy'||reviewedWeaponDedication(feat)){
   if(!canAcquireArchetypeWeapon(pc,feat))return;
 }
 if(reviewedMartialArtist(feat)&&!canAcquireMartialArtist(pc,feat))return;
 if(reviewedSentinelDedication(feat)&&!sentinelPreview(pc,feat))return;
 if(feat.sourceId==='feats:uxwHHjWs3ehqtG4b'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   if((pc.skills.survival?.profRank??0)<2||candidate.publishedFeatSourceId!==feat.sourceId||
     !ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'steelSkin'))return;
 }
 if(feat.sourceId==='feats:iMh9Ve8Kt8ZcdKU0'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'bullyingStaff'))return;
 }
 const sourceBoundFollowups={
  'feats:OQAo3Us0ODGYdNNn':'expertBackstabber',
  'feats:wpqKltAoJjRQgWow':'ropeRunner',
  'feats:w7qyBwVzAAL1ORDd':'trainedSwimmer',
  'feats:JyXNe9gV7LVHIjxz':'fastSwimmer',
  'feats:RL4GrJ2vTrdJuzW1':'clingingClimber',
  'feats:k5C1WNuYQ4u7nSHt':'nonlethalTakedown',
  'feats:0UzxiSrTfVs0jvBa':'familiarFoe',
  'feats:FVDozRTuCQQzD97D':'eyeOfOzem',
  'feats:MnqDDUekqd40HTZc':'lastwallNecromantic',
  'feats:MkLujXEplJUt6Arv':'slayerNecromantic',
  'feats:NZgjqVV2HYzLCvvA':'aldoriParry',
  'feats:gMPnLWLlHoNU9Lqv':'dragonArcana',
  'feats:uMjczqcXuteoP7lf':'claws',
  'feats:cJNRNyZbwVofYiUS':'wings',
  'feats:fT37dtsByEIc3glC':'scales',
 } as const;
 const followup=feat.sourceId&&sourceBoundFollowups[feat.sourceId as keyof typeof sourceBoundFollowups];
 if(followup){
   if(followup==='dragonArcana'&&!pc.spellcasters.some(dragonArcanaSlotCaster))return;
   if(followup==='fastSwimmer'&&!permanentPcSwimSpeed({side:'pc',level:pc.level,feats:pc.feats,sourceCharacterId:pc.id,playerAncestry:pc.ancestry,playerHeritage:pc.heritage}))return;
   if(followup==='ropeRunner'&&((pc.skills.athletics?.profRank??0)<2||(pc.skills.acrobatics?.profRank??0)<2))return;
   if(followup==='clingingClimber'&&(pc.skills.athletics?.profRank??0)<2)return;
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},followup))return;
 }
 if(feat.sourceId==='feats:zfTmb78yGZzNpgU3'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'dualThrower'))return;
 }
 if(feat.sourceId==='feats:xRTlbvvBzURgC6M2'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'quickShot'))return;
 }
 if(feat.sourceId==='feats:mwZzcwYVcTvxbXDl'||feat.sourceId==='feats:fngPLUD4Sltho2kn'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   const key=feat.sourceId==='feats:mwZzcwYVcTvxbXDl'?'fancyMoves':'staggeringFire';
   if(key==='fancyMoves'&&(pc.skills.performance?.profRank??0)<4||candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},key))return;
 }
 if(feat.sourceId==='feats:hENWnoZNljeJnZBR'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'elbowBreaker'))return;
 }
 if(feat.sourceId==='feats:9yko78REsaw7i2gr'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'suplex'))return;
 }
 if(feat.sourceId==='feats:6CE1nVGxt192AUGk'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'scoutCharge'))return;
 }
 if(feat.sourceId==='feats:elbj75qsUerbM725'){
   const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
   if(candidate.publishedFeatSourceId!==feat.sourceId||!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'scoutSpeed'))return;
 }
 if(followup==='claws'||followup==='wings'||followup==='scales'){
   const candidate={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:'Archetype preview'};
   const projected={...pc,feats:[...pc.feats,candidate]};
   if(followup==='scales'?!applyArchetypeArmorAcquisition(pc,projected,feat):!applyArchetypeWeaponAcquisition(pc,projected,feat))return;
 }
 if(reviewedLoreDedication(feat)&&!canAcquireLoreDedication(pc,feat))return;
 if(reviewedDirectUtilityDedication(feat)&&!canAcquireDirectUtilityDedication(pc,feat))return;
 if(reviewedExpandedDirectDedication(feat)&&!canAcquireExpandedDirectDedication(pc,feat))return;
 if((socialDedication(feat)||reviewedBountyHunterDedication(feat)||reviewedDirectSpecialistDedication(feat))&&pc.source!=='builder')return;
 if(feat.sourceId==='feats:7jqBwXq9jVsghCva'&&(!ownedArchetypeGrant({...pc,side:'pc'},'dandy')||pc.source!=='builder'||pc.lores.some(l=>loreIdentity(l.name)==='gossip')))return;
 if(reviewedScoutDedication(feat)&&((pc.skills.stealth?.profRank??0)<2||(pc.skills.survival?.profRank??0)<2))return;
 if(reviewedRecoveryDedication(feat)){
   // Medicine rank and exact Battle Medicine ownership, not a legacy UI flag.
   if((pc.skills.medicine?.profRank??0)<2||!ownsBattleMedicinePrerequisite(pc))return;
   return {...ctx,owned:new Set([...ctx.owned,'battle medicine'])};
 }
 if(socialDedication(feat)==='marshal'||isWeaponImproviserDedication(feat)){
   // Martial weapon training comes from the sheet or the class's published floor.
   const martial=(pc.sheetDetails?.proficiencies?.weapons?.martial??classProficiencyFloor(pc.className,pc.level,pc.subclass)?.martial) as ProficiencyRank|undefined;
   return martial===undefined?ctx:{...ctx,weaponRanks:{...ctx.weaponRanks,martial}};
 }
 if(!reviewedActionDedication(feat)&&feat.sourceId!=='feats:6pDM5AjDpoXFwzXH'&&feat.sourceId!=='feats:eHjqNXgylSuvA887')return ctx;
 const prof=pc.sheetDetails?.proficiencies;
 const floor=pc.source==='builder'?classProficiencyFloor(pc.className,pc.level,pc.subclass):undefined;
 const rank=(explicit:ProficiencyRank|undefined,key:string)=>explicit??(floor?.[key] as ProficiencyRank|undefined);
 const owned=new Set(ctx.owned);
 if(feat.sourceId==='feats:s6wXcQYmHbew14gC'){
   // The prerequisite is Shield Block itself, not a shield in inventory.
   const shieldBlockId='feats:jM72TjJ965jocBV8';
   const acquired=pc.feats.some(f=>f.name==='Shield Block'&&f.publishedFeatSourceId===shieldBlockId&&f.level<=pc.level&&!isDniFeat(f.name,shieldBlockId));
   if(!acquired&&!classGrantsShieldBlock(pc.className,pc.level))return;
   owned.add('shield block');
 }
 const light=rank(prof?.armor?.light,'light'),simple=rank(prof?.weapons?.simple,'simple'),unarmed=rank(prof?.weapons?.unarmed,'unarmed');
 return {...ctx,owned,...(light!==undefined?{armorRanks:{...ctx.armorRanks,light}}:{}),...(simple!==undefined||unarmed!==undefined?{weaponRanks:{...ctx.weaponRanks,...(simple!==undefined?{simple}:{}),...(unarmed!==undefined?{unarmed}:{})}}:{})};
}

function weaponDedicationGrant(feat:CompendiumFeat){
 if(isDniFeat(feat.n,feat.sourceId))return;
 if(feat.n==='Archer Dedication'&&feat.sourceId==='feats:4QFElZoWjg1X0vsg')return 'archerWeapons' as const;
 if(feat.n==='Performative Weapons Training'&&feat.sourceId==='feats:SOG0yVNtiDsaNbIO')return 'performativeWeapons' as const;
 if(feat.n==='Tools of the Trade'&&feat.sourceId==='feats:mRHkGMLecd5aaj2R')return 'toolsOfTheTrade' as const;
 if(feat.n==='Pirate Combat Training'&&feat.sourceId==='feats:i86JRWsFRpfEJnZP')return 'pirateWeapons' as const;
 if(feat.n==='Marine Combat Training'&&feat.sourceId==='feats:hNuEmaUjFGOjrhGv')return 'marineCombatTraining' as const;
 if(feat.n==='Mauler Dedication'&&feat.sourceId==='feats:AimSmPyiMhJZVZRq')return 'maulerWeapons' as const;
}
export function reviewedWeaponDedication(feat:CompendiumFeat){
 return weaponDedicationGrant(feat)!==undefined;
}
function canAcquireArchetypeWeapon(pc:CharacterSheet,feat:CompendiumFeat){
 const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
 if(candidate.publishedFeatSourceId!==feat.sourceId)return false;
 const preview={...pc,side:'pc' as const,feats:[...pc.feats,candidate]};
 const grant=weaponDedicationGrant(feat)??'vikingWeapons';
 if(grant==='maulerWeapons'&&pc.attributes.str<2)return false;
 // A familiarity grant from a follow-up is not another dedication. It can
 // coexist with other acquired proficiency sources; rank projection takes
 // the highest applicable proficiency rather than stacking bonuses.
 if(grant==='marineCombatTraining')return pc.source==='builder'&&!!ownedArchetypeGrant(preview,grant);
 return pc.source==='builder'&&!pc.feats.some(f=>/dedication$|weapon proficiency/i.test(f.name)&&((grant==='vikingWeapons'&&f.publishedFeatSourceId==='feats:JuEUNrvsxOYdXeYL'||grant==='performativeWeapons'&&f.publishedFeatSourceId==='feats:Dm0YMEvSY0qg0jA0'||grant==='pirateWeapons'&&f.publishedFeatSourceId==='feats:l1eCHNahsBb7rUkT'||grant==='toolsOfTheTrade'&&f.publishedFeatSourceId==='feats:tKaesXO5nlZ2sspx')?false:true))&&!!ownedArchetypeGrant(preview,grant);
}

/** Apply the new proficiency baseline only; never rebuild owned equipment
 * or infer a different archetype's training. */
/** First Weapon Proficiency grant: all martial weapons, with nothing to choose. */
export function canAcquireGeneralMartialTraining(pc:CharacterSheet){
 const rank=sourceClassRankFloor(pc.className,pc.level,pc.subclass)?.martial;
 return pc.source==='builder'&&rank===0&&!trainedByFeat(pc);
}
const trainedByFeat=(pc:CharacterSheet)=>generalMartialRankFloor(pc.feats,pc.level)>=2||pc.feats.some(f=>findDedication(f.name)?.martialWeapons);
/** Later ones: an advanced weapon the character does not already use as well as the feat would teach. */
export function advancedWeaponChoices(pc:CharacterSheet):string[]{
 const martial=sourceClassRankFloor(pc.className,pc.level,pc.subclass)?.martial;
 if(pc.source!=='builder'||martial===undefined||martial<2&&!trainedByFeat(pc))return [];
 const rank=advancedWeaponRank(pc.level);
 return [...new Set(searchEquipment({type:'weapon',maxLevel:1}).filter(e=>e.category==='advanced'&&e.group&&e.ra!=='rare'&&e.ra!=='unique'&&
  nativeAncestryWeaponRank(pc.className,pc.level,{name:e.n,category:'advanced',group:e.group as WeaponGroup,traits:e.t,equipmentSourceId:e.id},pc.feats,pc.fighterWeaponGroup,pc.subclass,pc.versatileChoices)<rank).map(e=>e.n.replace(/\s*\(.*\)$/,'')))].sort();
}
export function applyArchetypeWeaponAcquisition(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 const naturalKey=feat.sourceId==='feats:uMjczqcXuteoP7lf'?'claws':feat.sourceId==='feats:cJNRNyZbwVofYiUS'?'wings':undefined;
 if(naturalKey){
  if(before.source!=='builder'||!ownedArchetypeGrant({...after,side:'pc'},naturalKey))return;
  const attacks=archetypeNaturalWeapons(after.feats,after.className,after.level,after.attributes,after.fighterWeaponGroup,after.subclass,after.className==='Rogue'&&rogueRacketName(after.subclass??'')==='thief');
  const newAttack=attacks.find(w=>w.id==='wpn-b-'+feat.sourceId);
  if(!newAttack||after.weapons.some(w=>w.id===newAttack.id))return;
  return {...after,weapons:[...after.weapons,newAttack]};
 }
 if(feat.sourceId===generalRankSources.weapon){
  const choices=canAcquireGeneralMartialTraining(before)?undefined:advancedWeaponChoices(before);
  if(choices&&!after.feats.some(f=>!before.feats.includes(f)&&f.publishedFeatSourceId===generalRankSources.weapon&&!!f.extra&&choices.includes(f.extra)))return;
  return {...after,weapons:after.weapons.map(w=>{
   const input=fighterWeaponRankInput(before,w);if(!input)return w;
   const rank=(pc:CharacterSheet)=>nativeAncestryWeaponRank(pc.className,pc.level,input,pc.feats,pc.fighterWeaponGroup,pc.subclass);
   const old=rank(before),next=rank(after);
   return old===next?w:{...w,attackBonus:w.attackBonus+(next?after.level+next:0)-(old?before.level+old:0),damageBonus:w.damageBonus+getWeaponSpecializationBonus(after.className,after.level,next)-getWeaponSpecializationBonus(before.className,before.level,old)};
  })};
 }
 const dedication=weaponDedicationGrant(feat);
 if(feat.sourceId!=='feats:j9Rp4fOZIxizyvYy'&&!dedication)return after;
 const grant=dedication??'vikingWeapons';
 if(!canAcquireArchetypeWeapon(before,feat)||
   !ownedArchetypeGrant({...after,side:'pc'},grant))return;
 const weapons=after.weapons.map(w=>{
   const input=fighterWeaponRankInput(before,w);
   if(!input)return w;
   const rank=(pc:CharacterSheet)=>nativeAncestryWeaponRank(pc.className,pc.level,input,pc.feats,pc.fighterWeaponGroup,pc.subclass);
   const old=rank(before),next=rank(after);
   return old===next?w:{...w,attackBonus:w.attackBonus+(next?after.level+next:0)-(old?before.level+old:0),
    damageBonus:w.damageBonus+getWeaponSpecializationBonus(after.className,after.level,next)-getWeaponSpecializationBonus(before.className,before.level,old)};
 });
 return {...after,weapons,...(grant==='vikingWeapons'?{hasShieldBlock:true}:{})};
}

/** Only a native fist profile is projected; ancestry jaws, claws, stance
 * attacks, runes, damage dice and equipment are not rebuilt. */
function canAcquireMartialArtist(pc:CharacterSheet,feat:CompendiumFeat){
 if(pc.source!=='builder'||!reviewedMartialArtist(feat))return false;
 const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
 return candidate.publishedFeatSourceId===feat.sourceId&&!!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,candidate]},'martialArtist');
}
export function applyMartialArtistAcquisition(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 if(!reviewedMartialArtist(feat))return after;
 if(!canAcquireMartialArtist(before,feat)||!ownedArchetypeGrant({...after,side:'pc'},'martialArtist'))return;
 return {...after,weapons:after.weapons.map(w=>w.id==='wpn-b-fist'&&w.weaponCategory==='unarmed'&&w.group==='brawling'&&w.damageDie===4&&w.traits.some(t=>t.toLowerCase()==='unarmed')?{...w,damageDie:6}:w)};
}

function sentinelPreview(pc:CharacterSheet,feat:CompendiumFeat){
 if(pc.source!=='builder'||!reviewedSentinelDedication(feat))return;
 const candidate=classifyImportedFeat(feat.n,'Archetype',pc.level);
 if(candidate.publishedFeatSourceId!==feat.sourceId)return;
 const ranks=sentinelArmorRanks(pc.className,pc.subclass,pc.level,[...pc.feats,{...candidate,slot:'Sentinel preview'}]);
 return ranks&&reprojectVerifiedArmorRanks(pc,ranks);
}
export function applyArchetypeArmorAcquisition(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 if(feat.sourceId==='feats:fT37dtsByEIc3glC'){
  if(before.source!=='builder'||!ownedArchetypeGrant({...after,side:'pc'},'scales'))return;
  return reprojectVerifiedDefensiveProfile(before,after);
 }
 if(feat.sourceId==='feats:6sbuDCFHt89Uqykn'){
  if(before.source!=='builder'||!ownedArchetypeGrant({...after,side:'pc'},'mountainSkin'))return;
  const grants=archetypeArmorRanks(after.className,after.subclass,after.level,after.feats);
  return grants&&reprojectVerifiedArmorRanks(after,grants);
 }
 if(!reviewedSentinelDedication(feat))return after;
 if(!sentinelPreview(before,feat))return;
 const ranks=sentinelArmorRanks(after.className,after.subclass,after.level,after.feats);
 return ranks&&reprojectVerifiedArmorRanks(after,ranks);
}

/** Fixed Lore grants are projected here; Gladiator's existing-Lore
 * branch validates its extra elective in the shared parameter transaction. */
export function reviewedLoreDedication(feat:CompendiumFeat){
 return ((feat.sourceId==='feats:lyD6eXl4wc7Pq61q'&&feat.n==='Loremaster Dedication')||
 (feat.sourceId==='feats:JuEUNrvsxOYdXeYL'&&feat.n==='Viking Dedication')||
 (feat.sourceId==='feats:Dm0YMEvSY0qg0jA0'&&feat.n==='Gladiator Dedication'))&&!isDniFeat(feat.n,feat.sourceId);
}
function canAcquireLoreDedication(pc:CharacterSheet,feat:CompendiumFeat){
 if(pc.source!=='builder')return false;
 if(feat.sourceId==='feats:lyD6eXl4wc7Pq61q')return !pc.lores.some(l=>loreIdentity(l.name)==='loremaster')&&
   (['arcana','occultism','religion','society'] as const).some(skill=>pc.skills[skill]?.profRank>=2);
 const viking=feat.sourceId==='feats:JuEUNrvsxOYdXeYL';
 const ids=viking?['sailing','warfare']:['gladiatorial'];
 if(ids.some(id=>pc.lores.filter(l=>loreIdentity(l.name)===id).length>1))return false;
 if(viking)return (pc.skills.athletics?.profRank??0)>=2;
 const impressive=pc.feats.filter(f=>f.name==='Impressive Performance'&&f.publishedFeatSourceId==='feats:xqAdXRd2gSQcqp5E'&&f.level>=1&&f.level<=pc.level&&!isDniFeat(f.name,f.publishedFeatSourceId));
 return impressive.length===1;
}
export function applyArchetypeLoreAcquisition(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 if(!reviewedLoreDedication(feat))return after;
 if(!canAcquireLoreDedication(before,feat))return;
 if(feat.sourceId==='feats:lyD6eXl4wc7Pq61q'){
   if(!ownedArchetypeGrant({...after,side:'pc'},'loremaster'))return;
   const rank=(['arcana','occultism','religion','society'] as const).some(skill=>after.skills[skill]?.profRank===8)?4:2;
   return {...after,lores:projectNamedLoreRankFloor(after.lores,'Loremaster Lore',rank,after.level,after.attributes.int)};
 }
 const viking=feat.sourceId==='feats:JuEUNrvsxOYdXeYL';
 const grant=ownedArchetypeGrant({...after,side:'pc'},viking?'viking':'gladiator');
 if(!grant)return;
 const lores=builderAdditionalLores([grant.feat],after.lores,after.level,after.attributes.int);
 const ids=viking?['sailing','warfare']:['gladiatorial'];
 if(!ids.every(id=>lores.some(l=>loreIdentity(l.name)===id&&l.profRank>=additionalLoreRank(after.level))))return;
 return {...after,lores};
}

/** Fixed level-four familiar grants use the ordinary native companion profile.
 * Mask transformation and spirit-bond activity remain separate mechanics. */
function familiarFollowUp(feat:CompendiumFeat){
 if(feat.n==='Familiar Master Dedication'&&feat.sourceId==='feats:4zaU3GlTGMNqLFS8')return 'familiarMaster' as const;
 if(feat.n==='Mask Familiar'&&feat.sourceId==='feats:GByIIkeHN3JWkZIZ')return 'maskFamiliar' as const;
 if(feat.n==='Emissary Familiar'&&feat.sourceId==='feats:GIMHF8VV1KKjuQRE')return 'emissaryFamiliar' as const;
}
export function applyArchetypeFamiliarAcquisition(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 const key=familiarFollowUp(feat);
 if(!key)return after;
 if(before.source!=='builder'||after.source!=='builder'||feat.l!==(key==='familiarMaster'?2:4)||before.level!==after.level||
   before.feats.some(f=>f.publishedFeatSourceId===feat.sourceId)||!ownedArchetypeGrant({...after,side:'pc'},key))return;
 const familiars=(after.companions??[]).filter(c=>c.kind==='familiar');
 if(familiars.length>1)return;
 if(familiars.length===1){
   if(key==='maskFamiliar')return after; // existing familiar; mask form is not yet implemented
   const child=classifyImportedFeat('Enhanced Familiar','Feature',after.level);
   if(child.ruleStatus==='custom'||!child.publishedFeatSourceId||isDniFeat(child.name,child.publishedFeatSourceId))return;
   const existing=after.feats.filter(f=>f.name.trim().toLowerCase()==='enhanced familiar');
   if(existing.length)return existing.length===1&&(!existing[0].publishedFeatSourceId||existing[0].publishedFeatSourceId===child.publishedFeatSourceId)?after:undefined;
   return {...after,feats:[...after.feats,{...child,slot:'Granted by '+feat.n}]};
 }
 const id=after.id+':'+feat.sourceId+':familiar';
 if(after.companions?.some(c=>c.id===id))return;
 return {...after,companions:[...(after.companions??[]),{...createFamiliar(after.level,after.ac),id}]};
}

/** Spirit Companion is a single owned grant. Existing animals retain their
 * identity, advancement, health, and inventory; a new young animal requires
 * an explicit supported subtype instead of silently substituting a wolf. */
export function isSpiritCompanionChoice(feat:CompendiumFeat){
 return feat.n==='Spirit Companion'&&feat.l===4&&feat.sourceId==='feats:RJjQ3Jh5ErQgOfGJ'&&!isDniFeat(feat.n,feat.sourceId);
}
export function spiritCompanionOptions(pc:CharacterSheet,feat:CompendiumFeat):string[]{
 if(!isSpiritCompanionChoice(feat)||pc.source!=='builder'||pc.level<4||
   pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId||f.name===feat.n))return [];
 const preview={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:'Preview Spirit Companion'};
 if(!ownedArchetypeGrant({...pc,side:'pc',feats:[...pc.feats,preview]},'spiritCompanion'))return [];
 const animals=(pc.companions??[]).filter(c=>c.kind==='animal_companion');
 if(animals.length>1)return [];
 return animals.length===1?['Existing animal companion']:ANIMAL_COMPANION_PRESETS.filter(p=>(p.minLevel??1)<=pc.level).map(p=>p.subtype);
}
export function applySpiritCompanionAcquisition(pc:CharacterSheet,feat:CompendiumFeat,record:CharacterSheet['feats'][number]):CharacterSheet|undefined{
 if(!isSpiritCompanionChoice(feat)||pc.source!=='builder'||record.publishedFeatSourceId!==feat.sourceId||
   !ownedArchetypeGrant({...pc,side:'pc'},'spiritCompanion'))return;
 const before={...pc,feats:pc.feats.filter(f=>f!==record&&f.id!==record.id)};
 if(!record.extra||!spiritCompanionOptions(before,feat).includes(record.extra))return;
 const animals=(pc.companions??[]).filter(c=>c.kind==='animal_companion');
 if(animals.length===1)return pc;
 const id=pc.id+':'+feat.sourceId+':animal';
 if(pc.companions?.some(c=>c.id===id))return;
 return {...pc,companions:[...(pc.companions??[]),{...createAnimalCompanion(record.extra,pc.level,{isMature:false}),id}]};
}

/** Use the same companion creation and maturation owners as class grants.
 * activeCompanion.ts decides which of a beastmaster's companions takes the field. */
const companionRoots={
 beastmaster:{name:'Beastmaster Dedication',id:'feats:wdmUH6hdat7jpEWt'},
 cavalier:{name:'Cavalier Dedication',id:'feats:5Q69PI8jdQVkb1ZT'},
} as const;
function animalRoot(feat:CompendiumFeat){
 return (Object.keys(companionRoots) as (keyof typeof companionRoots)[]).find(k=>feat.n===companionRoots[k].name&&feat.sourceId===companionRoots[k].id&&feat.l===2&&!isDniFeat(feat.n,feat.sourceId));
}
function commanderCompanionChoice(feat:CompendiumFeat){return feat.sourceId===COMMANDERS_COMPANION_SOURCE&&feat.l===1&&!isDniFeat(feat.n,feat.sourceId);}
export function isAnimalDedicationChoice(feat:CompendiumFeat){return !!animalRoot(feat)||commanderCompanionChoice(feat);}
export function reviewedCompanionDedication(feat:CompendiumFeat){
 return !!animalRoot(feat)||(familiarFollowUp(feat)==='familiarMaster'&&feat.l===2&&!isDniFeat(feat.n,feat.sourceId));
}
export function animalDedicationOptions(pc:CharacterSheet,feat:CompendiumFeat):string[]{
 const key=animalRoot(feat);
 const commander=commanderCompanionChoice(feat)&&pc.className==='Commander';
 if((!key&&!commander)||pc.source!=='builder'||pc.level<feat.l||pc.feats.some(f=>f.name===feat.n||f.publishedFeatSourceId===feat.sourceId)||
  pc.companions?.some(c=>c.kind==='animal_companion'))return [];
 const nature=pc.skills.nature?.profRank??0,society=pc.skills.society?.profRank??0;
 if(!commander&&nature<2&&(key==='beastmaster'||society<2))return [];
 return ANIMAL_COMPANION_PRESETS.filter(p=>(p.minLevel??1)<=pc.level&&!p.note?.includes('access')&&!p.note?.includes('Access')&&
  (commander||key==='beastmaster'||p.isMount&&creatureSizeRank(p.size)>creatureSizeRank(pc.size))).map(p=>p.subtype);
}
export function applyAnimalDedicationAcquisition(pc:CharacterSheet,feat:CompendiumFeat,record:CharacterSheet['feats'][number]):CharacterSheet|undefined{
 const key=animalRoot(feat);
 const commander=commanderCompanionChoice(feat)&&ownsCommandersCompanion(pc.className,pc.level,pc.feats);
 if(record.publishedFeatSourceId!==feat.sourceId||!record.slot||(!commander&&(!key||!ownedArchetypeGrant({...pc,side:'pc'},key))))return;
 const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
 if(!record.extra||!animalDedicationOptions(before,feat).includes(record.extra))return;
 const id=pc.id+':'+feat.sourceId+':animal';
 if(pc.companions?.some(c=>c.id===id))return;
 return {...pc,companions:[...(pc.companions??[]),{...createAnimalCompanion(record.extra,pc.level,{isMature:false}),id,companionGrantSourceId:feat.sourceId}]};
}

function maturityGrant(feat:CompendiumFeat){
 if(feat.n==='Mature Beastmaster Companion'&&feat.sourceId==='feats:uCElsebJ45ltmZMT'&&feat.l===4)return 'matureBeastmaster' as const;
 if(feat.n==='Impressive Mount'&&feat.sourceId==='feats:Nxke8WzifQafSa4I'&&feat.l===4)return 'impressiveMount' as const;
}
export function isCompanionMaturityFeat(feat:CompendiumFeat){return !!maturityGrant(feat);}
export function applyArchetypeMaturity(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 const key=maturityGrant(feat);
 if(!key)return after;
 if(before.source!=='builder'||after.source!=='builder'||before.level!==after.level||isDniFeat(feat.n,feat.sourceId)||
    before.feats.some(f=>f.publishedFeatSourceId===feat.sourceId)||!ownedArchetypeGrant({...after,side:'pc'},key))return;
 const animals=(after.companions??[]).filter(c=>c.kind==='animal_companion'&&!c.purchasedMount);
 // Every companion of a beastmaster grows up, not only the active one.
 if(!animals.length||key==='impressiveMount'&&(animals.length!==1||!animals[0].isMount)||!animals.every(a=>ANIMAL_COMPANION_PRESETS.some(p=>p.subtype===a.subtype)))return;
 return {...after,companions:after.companions?.map(c=>animals.includes(c)?rescaleCompanionToLevel(c,after.level,after.maxHp,after.ac,true):c)};
}

/** Fixed or selected train-or-expert grants use the same rank delta as
 * ordinary skill advancement. They are applied once, at acquisition. */
export function reviewedMarineMarauderDedication(feat:CompendiumFeat){
 return feat.n==='Marine Marauder Dedication'&&feat.sourceId==='feats:3tddWriePr7etTOt'&&feat.l===2&&!isDniFeat(feat.n,feat.sourceId);
}
function socialDedication(feat:CompendiumFeat){
 if(isDniFeat(feat.n,feat.sourceId)||feat.l!==2)return;
 if(feat.n==='Dandy Dedication'&&feat.sourceId==='feats:4M5zIlJ8EvjQDtg9')return 'dandy' as const;
 if(feat.n==='Marshal Dedication'&&feat.sourceId==='feats:MYzRfNExDYp25rro')return 'marshal' as const;
}
export function reviewedSocialDedication(feat:CompendiumFeat){return !!socialDedication(feat);}
export function isMarshalChoice(feat:CompendiumFeat){return socialDedication(feat)==='marshal';}
export function marshalSkillOptions(pc:CharacterSheet,feat:CompendiumFeat):SkillKey[]{
 if(!isMarshalChoice(feat)||pc.source!=='builder'||pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId)||pc.level<2)return [];
 if((pc.skills.diplomacy?.profRank??0)<2&&(pc.skills.intimidation?.profRank??0)<2)return [];
 return (['diplomacy','intimidation'] as const).filter(k=>!!pc.skills[k]);
}
export function applySocialArchetypeAcquisition(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 const key=socialDedication(feat);
 if(!key){
  if(feat.n!=='Gossip Lore'||feat.sourceId!=='feats:7jqBwXq9jVsghCva')return after;
  if(before.source!=='builder'||!ownedArchetypeGrant({...after,side:'pc'},'gossipLore')||before.lores.some(l=>loreIdentity(l.name)==='gossip'))return;
  return {...after,lores:projectNamedLoreRankFloor(after.lores,'Gossip Lore',after.skills.society.profRank===8?4:2,after.level,after.attributes.int)};
 }
 if(before.source!=='builder'||before.feats.some(f=>f.publishedFeatSourceId===feat.sourceId))return;
 const grant=ownedArchetypeGrant({...after,side:'pc'},key);
 if(!grant)return;
 const chosen=grant.feat.extra as SkillKey|undefined;
 const keys:SkillKey[]=key==='dandy'?['deception','society']:chosen&&marshalSkillOptions(before,feat).includes(chosen)?[chosen]:[];
 if(!keys.length||key==='dandy'&&(before.skills.diplomacy?.profRank??0)<2)return;
 const skills={...after.skills};
 for(const skill of keys){
  const current=skills[skill];
  if(!current)return;
  if(current.profRank>=4)continue;
  const rank=current.profRank===0?2:4;
  skills[skill]=atRank(current,rank,after.level);
 }
 return {...after,skills};
}


export function mountAdvancementOptions(pc:CharacterSheet):string[]{
 const owner={...pc,side:'pc'};
 const root=ownedArchetypeGrant(owner,'cavalier')?.feat;
 if(pc.level<8||pc.source!=='builder'||!root||!ownedArchetypeGrant(owner,'impressiveMount'))return [];
 const animals=pc.companions?.filter(c=>c.kind==='animal_companion'&&!c.purchasedMount)??[];
 const mount=animals[0];
 if(animals.length!==1||!mount.isMount||!mount.isMature||mount.animalAdvancement||
   (mount.companionGrantSourceId?mount.companionGrantSourceId!==companionRoots.cavalier.id:
     mount.id!==pc.id+':'+companionRoots.cavalier.id+':animal')||
   !ANIMAL_COMPANION_PRESETS.some(p=>p.subtype===mount.subtype&&p.isMount))return [];
 return ['Nimble','Savage'];
}
export function advanceOwnedMount(pc:CharacterSheet,record:CharacterSheet['feats'][number]){
 const choice=record.extra;
 if((choice!=='Nimble'&&choice!=='Savage')||!mountAdvancementOptions(pc).includes(choice))return;
 return {...pc,companions:pc.companions?.map(c=>c.kind==='animal_companion'&&!c.purchasedMount?
   rescaleCompanionToLevel({...c,animalAdvancement:choice},pc.level,pc.maxHp,pc.ac):c)};
}
