import {heritageSkillChoice} from './heritageChoices';
import {adoptedFeatAccess} from './generalAncestryAccess';
import {generalMartialRankFloor,advancedWeaponRank,chosenAdvancedWeapons} from './generalProficiencyFeats';
import { ancestryIdentity, matchesAncestryFeat } from './ancestryFeatSlots';
import { ALL_SKILLS } from './pf2eRules';
import {acquiredClassChoiceRanks} from './sourceClassProgression';
import { getClassWeaponRank, type WeaponProficiencyCategory } from './pf2eClassProgression';
import type { ImportedFeat, SkillKey, ProficiencyRank, WeaponAttack, WeaponGroup, Combatant, GridTile, DegreeOfSuccess, DamageComponent } from '../types/pf2e';
import type { NumericModifier } from './rules/resolution/modifiers';
import { normalizeRulesName, listCompendiumFeats, listCompendiumSpells, lookupCompendiumFeat } from './pf2eRulesCompendium';
import {archetypeWeaponCategory} from './rules/imports/archetypeWeaponRules';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {publishedSubfeatureRank} from './rules/imports/ownedRankUpgrades';
import {hasNativeAncestryFeat,ancestryLoreGrants,ownedFixedAncestrySource,ownedFixedAncestrySkillGrants,ownedFixedAncestryBonusGrants} from './ancestryAcquisition';
import {ancestryTrainingRows,chosenAncestrySkillGrants,ancestrySkillGrantOptions} from './ancestryAcquisition';
import {fixedAncestryWeaponTraining,isChosenWeapon} from './ancestryWeaponFamiliarity';
import type {VersatileChoices} from './versatileHeritageChoices';
import {shinyButtonEyes} from './ancestryCombatPassives';
export {hasNativeAncestryFeat,normalizeObsessionLore,resolveGnomeObsession,gnomeObsessionAssurance,ancestryLoreGrants,mergeAncestryLores,ownedFixedAncestryLore} from './ancestryAcquisition';
export function ancestryTrainingPlan(base:Iterable<SkillKey>,heritage:readonly SkillKey[],feats:readonly ImportedFeat[],replaceableHeritage:readonly SkillKey[]=[]){
 const locked=new Set(base);
 // Only source-reviewed duplicate replacement grants increase the free budget.
 let replacements=0;
 for(const s of heritage){if(locked.has(s)&&replaceableHeritage.includes(s))replacements++;else locked.add(s);}
 const fallbackFeats:AncestryBonusGrant[]=[];
 for(const lore of ancestryLoreGrants(feats,20,0))for(const skill of lore.skills){
   if(locked.has(skill))replacements++;else locked.add(skill);
 }
 for(const row of ownedFixedAncestrySkillGrants(feats)){
   if(locked.has(row.skill)){if(row.replaceDuplicate!==false)replacements++;}else locked.add(row.skill);
 }
 for(const row of ancestryTrainingRows){
   if(row.sourceId?!ownedFixedAncestrySource(feats,20,{feat:row.feat,sourceId:row.sourceId},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'):!hasNativeAncestryFeat(feats,row.feat))continue;
   if(!locked.has(row.skill))locked.add(row.skill);
   else if(row.feat==="Stonemason's Eye")fallbackFeats.push({name:'Specialty Crafting',category:'Skill',sourceFeat:row.feat,extra:'Stonemasonry'});
   else if(row.replaceDuplicate!==false)replacements++;
 }
 return {locked,replacements,fallbackFeats,extraNaturalSkillPicks:hasNativeAncestryFeat(feats,'Natural Skill')?2:0};
}
export {ancestryFeatWeapons} from './ancestryFeatWeapons';

/** Prerequisite-free General Training choices. */
export function generalTrainingOptions(owned:readonly string[]){
 const keys=new Set(owned.map(normalizeRulesName));
 return listCompendiumFeats(f=>f.l===1&&f.t.includes('general')&&!f.t.includes('archetype')&&
   !f.pre&&(!f.ra||f.ra==='common')&&!keys.has(normalizeRulesName(f.n))).sort((a,b)=>a.n.localeCompare(b.n));
}
export function resolveGeneralTraining(feats:readonly ImportedFeat[],choice?:string){
 if(!hasNativeAncestryFeat(feats,'General Training')||!choice)return undefined;
 const hit=lookupCompendiumFeat(choice);
 return hit&&generalTrainingOptions(feats.map(f=>f.name)).some(f=>f.n===hit.n)?hit:undefined;
}
export {earlierInnateTraditions,ancestryMagicFeats,chosenAncestrySpells,ancestryFeatMagicTradition,ancestryFeatCantripOptions,ancestryFeatInnateCasters,adaptedCantripSpell,adaptiveAdeptSpell,withAdaptedCantrip,tupilaqCarverSpellGrant,type AncestryMagicFeat,type AncestryMagicChoices} from './ancestryFeatMagic';

/** Reviewed native weapon familiarity, limited to actual granted feats.
 * The listed familiar weapons are the named exceptions to the ancestry-trait
 * rule. Access/rarity and level-five critical specialization are separate. */
const familiarityRows:readonly {feat:string;trait:string;names:readonly string[]}[]=[
 {feat:'Elven Weapon Familiarity',trait:'elf',names:['longbow','composite longbow','rapier','shortbow','composite shortbow']},
 {feat:'Dwarven Weapon Familiarity',trait:'dwarf',names:['battle axe','battleaxe','pick','warhammer']},
 {feat:'Gnome Weapon Familiarity',trait:'gnome',names:['glaive','kukri']},
 {feat:'Goblin Weapon Familiarity',trait:'goblin',names:[]},
 {feat:'Halfling Weapon Familiarity',trait:'halfling',names:['sling','shortsword']},
 {feat:'Orc Weapon Familiarity',trait:'orc',names:['falchion','greataxe']},
 {feat:'Catfolk Weapon Familiarity',trait:'catfolk',names:['kama','kukri','scimitar','sickle']},
 {feat:'Kobold Weapon Familiarity',trait:'kobold',names:['greatpick','light pick','pick']},
 {feat:'Duskwalker Weapon Familiarity',trait:'duskwalker',names:['bo staff','longbow','composite longbow','scythe','staff']},
];
type FamiliarWeapon={name:string;category:WeaponProficiencyCategory;group:WeaponGroup;traits:readonly string[];equipmentSourceId?:string};
export function nativeFamiliarCategory(weapon:FamiliarWeapon,feats:readonly ImportedFeat[],level=20,versatileChoices?:VersatileChoices,trainedAllMartial?:boolean):WeaponProficiencyCategory{
 const name=normalizeRulesName(weapon.name).replace(/^\+\d+\s+/,'').replace(/^(?:major |greater )?striking /,'');
 const traits=new Set(weapon.traits.map(normalizeRulesName));
 const match=familiarityRows.some(row=>hasNativeAncestryFeat(feats,row.feat)&&(row.names.includes(name)||traits.has(row.trait)));
 return match?(weapon.category==='advanced'?'martial':weapon.category==='martial'?'simple':weapon.category):fixedAncestryWeaponTraining({level,feats,versatileChoices,trainedAllMartial},weapon).category;
}
export function nativeAncestryWeaponRank(className:string,level:number,weapon:FamiliarWeapon,feats:readonly ImportedFeat[],selectedGroup?:WeaponGroup,subclass?:string,versatileChoices?:VersatileChoices):ProficiencyRank{
 const base=getClassWeaponRank(className,level,weapon.category,weapon.group,selectedGroup,subclass);
 const trainedAllMartial=getClassWeaponRank(className,level,'martial',weapon.group,selectedGroup,subclass)>=2;
 const category=nativeFamiliarCategory(weapon,feats,level,versatileChoices,trainedAllMartial);
 const familiar=getClassWeaponRank(className,level,category,weapon.group,selectedGroup,subclass);
 const rankFloor=fixedAncestryWeaponTraining({level,feats,versatileChoices,trainedAllMartial},weapon).rankFloor;
 const archetype=archetypeWeaponCategory({level,feats},weapon);
 const archetypeRank=archetype?getClassWeaponRank(className,level,archetype,weapon.group,selectedGroup,subclass):0;
 const choice=acquiredClassChoiceRanks(className,level,feats);
 const martial=weapon.category==='martial'?Math.max(generalMartialRankFloor(feats,level),...(['fighter','exemplar'] as const).map(key=>{
  const grant=ownedArchetypeGrant({side:'pc',level,feats},key);
  return grant?publishedSubfeatureRank(grant.sourceId,'system.proficiencies.attacks.martial.rank')??0:0;
 })):0;
 // It trains an advanced weapon only for someone trained in every martial one.
 const everyMartial=trainedAllMartial||generalMartialRankFloor(feats,level)>=2||feats.some(f=>f.category==='Archetype'&&/ dedication$/i.test(f.name));
 const advanced=weapon.category==='advanced'&&everyMartial&&chosenAdvancedWeapons(feats,level).some(c=>isChosenWeapon(c,weapon))?advancedWeaponRank(level):0;
 return Math.max(base,familiar,rankFloor,archetypeRank,martial,advanced,choice[weapon.category]??0,choice[category]??0) as ProficiencyRank;
}

export interface AncestrySkillChoices {
 heritageSkillChoice?:SkillKey;
 naturalSkillChoices?:readonly SkillKey[];
 oldSoulSkillChoices?:readonly SkillKey[];
 ancestrySkillChoices?:Readonly<Record<string,SkillKey>>;
}
/** Separate recorded choices from ordinary class/background/free training.
 * Every grant must train a distinct, currently untrained skill. A free pick
 * can be reassigned to the ancestry grant, freeing the original budget. */
export function resolveAncestrySkillChoices(ancestry:string,heritage:string,base:ReadonlySet<SkillKey>,feats:readonly ImportedFeat[],choices:AncestrySkillChoices){
 const legal=new Set(ALL_SKILLS.map(s=>s.key)),locked=new Set(base);
 const heritageSkill=heritageSkillChoice(ancestry,heritage),skilled=!!heritageSkill;
 const natural=hasNativeAncestryFeat(feats,'Natural Skill');
 const oldSoul=matchesAncestryFeat(['dhampir'],ancestry,heritage)&&!!ownedFixedAncestrySource(feats,20,{feat:'Old Soul',sourceId:'feats:XXAqMjml33jnQiDO'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
 const available=(excluding:ReadonlySet<SkillKey>)=>ALL_SKILLS.filter(s=>!excluding.has(s.key));
 const heritageOptions=available(locked).filter(s=>heritageSkill?.options?.includes(s.key)??true);
 const take=(s:SkillKey|undefined)=>{if(!s||!legal.has(s)||locked.has(s))return undefined;locked.add(s);return s;};
 const heritageChoice=heritageOptions.some(s=>s.key===choices.heritageSkillChoice)&&skilled?take(choices.heritageSkillChoice):undefined;
 const naturalOptions=available(locked);
 const naturalChoices:SkillKey[]=[];
 if(natural)for(const key of choices.naturalSkillChoices??[]){if(naturalChoices.length>=2)break;const picked=take(key);if(picked)naturalChoices.push(picked);}
 const oldSoulOptions=available(locked);
 const oldSoulChoices:SkillKey[]=[];
 if(oldSoul)for(const key of choices.oldSoulSkillChoices??[]){if(oldSoulChoices.length>=2)break;const picked=take(key);if(picked)oldSoulChoices.push(picked);}
 const chosenBonusFeats:AncestryBonusGrant[]=[];
 const chosen=chosenAncestrySkillGrants.flatMap(row=>{
  if(row.trait!=='reincarnated'&&!matchesAncestryFeat(row.traits??[row.trait],ancestry,heritage))return [];
  const root=ownedFixedAncestrySource(feats,20,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
  if(!root||root.level<row.minimumLevel)return [];
  const lockedBefore=new Set(locked);
  const legalOptions=ancestrySkillGrantOptions(row,key=>locked.has(key));
  const options=ALL_SKILLS.filter(s=>legalOptions.includes(s.key));
  const requested=choices.ancestrySkillChoices?.[row.sourceId];
  const choice=options.find(s=>s.key===requested)?.key;
  if(choice){
   locked.add(choice);
   const bonus=row.bonusFeat?.(choice,lockedBefore);
   if(bonus)chosenBonusFeats.push({...bonus,sourceFeat:row.feat});
  }
  return [{sourceId:row.sourceId,feat:row.feat,options,choice}];
 });
 return {locked,skilled,natural,oldSoul,heritageOptions,naturalOptions,oldSoulOptions,heritageChoice,naturalChoices,oldSoulChoices,chosen,chosenBonusFeats,
  complete:(!skilled||!!heritageChoice||!heritageOptions.length)&&(!natural||naturalChoices.length===2)&&(!oldSoul||oldSoulChoices.length===2)&&chosen.every(c=>!!c.choice)};
}

/** Require the native ancestry acquisition and its legal ancestry identity. */
export function hasDwarfFeat(actor:Pick<Combatant,'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'>,name:string):boolean{
 return actor.side==='pc'&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat(['dwarf'],actor.playerAncestry,actor.playerHeritage)&&hasNativeAncestryFeat(actor.feats??[],name);
}
export function ancestryFrightenedReduction(actor:Combatant):number{
 return hasDwarfFeat(actor,'Dwarven Doughtiness')?2:1;
}
/** Unburdened Iron reduces ONE nonarmor speed penalty by at most 5 ft.
 * For the currently modeled penalties select the largest; ties are harmless.
 * Armor Speed reduction is not currently modeled in the native builder. */
export function ancestrySpeedPenalties(actor:Combatant,penalties:readonly number[]):number{
 const valid=penalties.map(p=>Math.max(0,p));
 return valid.reduce((n,p)=>n+p,0)-(hasDwarfFeat(actor,'Unburdened Iron')?Math.min(5,Math.max(0,...valid)):0);
}

/** Level-one ancestry effect helpers restored after a reconciliation dropped
 * their definitions but retained the resolver imports. Native, slotted feats
 * and exact ancestry identity only; opaque imported bonuses are not inferred. */
type AncestryActor = Partial<Pick<Combatant,'id'|'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'|'level'|'masterCombatantId'|'heldWeaponHands'|'sourceScopedEffects'>>;
export function ownsAncestryFeat(actor:AncestryActor,trait:string,name:string):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&(matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage)||adoptedFeatAccess(actor.feats??[],actor.level??0,lookupCompendiumFeat(name)?.sourceId,[trait]))&&
  !!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.level<=(actor.level??0)&&normalizeRulesName(f.name)===normalizeRulesName(name));
}
type AncestryBonusGrant={name:string;category:'Skill'|'General';sourceFeat:string;extra?:string};
const ancestryFixedBonusGrants:readonly AncestryBonusGrant[]=[
 {name:'Hobnobber',category:'Skill',sourceFeat:'Well-Met Traveler'},
 {name:'Snare Crafting',category:'Skill',sourceFeat:'Snare Setter'},
 {name:'Shameless Request',category:'Skill',sourceFeat:'Harmlessly Cute'},
 {name:'Ride',category:'General',sourceFeat:'Rough Rider'},
 {name:"Crafter's Appraisal",category:'Skill',sourceFeat:'Eye for Treasure'},
 {name:'Impressive Performance',category:'Skill',sourceFeat:'Earned Glory'},
 {name:'Hobnobber',category:'Skill',sourceFeat:'Sociable'},
 {name:'Charming Liar',category:'Skill',sourceFeat:'Callow May'},
 {name:'Lie to Me',category:'Skill',sourceFeat:'Veil May'},
 {name:'Eye for Numbers',category:'Skill',sourceFeat:'Ru-shi'},
 {name:'Intimidating Glare',category:'Skill',sourceFeat:'Battleblooded'},
 {name:'Courtly Graces',category:'Skill',sourceFeat:'Beastbrood'},
 {name:'Lie to Me',category:'Skill',sourceFeat:'Hellspawn'},
 {name:'Natural Medicine',category:'Skill',sourceFeat:'Idyllkin'},
 {name:'Oddity Identification',category:'Skill',sourceFeat:'Riftmarked'},
 {name:'Arcane Sense',category:'Skill',sourceFeat:'Arcane Dragonblood'},
 {name:'Oddity Identification',category:'Skill',sourceFeat:'Occult Dragonblood'},
 {name:'Combat Climber',category:'Skill',sourceFeat:'Summiting Dragonblood'},
 {name:'Intimidating Glare',category:'Skill',sourceFeat:"Nosoi's Mask"},
 {name:'Fast Recovery',category:'General',sourceFeat:'Shackleborn'},
 {name:'Diehard',category:'General',sourceFeat:'Grimspawn'},
 {name:'Multilingual',category:'Skill',sourceFeat:'Angelkin'},
 {name:'Steady Balance',category:'Skill',sourceFeat:'Vestigial Wings'},
 {name:'Cat Fall',category:'Skill',sourceFeat:'Vestigial Wings'},
];
export function ancestryFeatBonusGrants(feats:readonly ImportedFeat[],fallbackFeats:readonly AncestryBonusGrant[]=[]):AncestryBonusGrant[]{
 return [...[...ancestryFixedBonusGrants,...fallbackFeats].filter(g=>hasNativeAncestryFeat(feats,g.sourceFeat)).map(g=>({...g})),
   ...ownedFixedAncestryBonusGrants(feats).map(row=>({name:row.grant,category:row.category,sourceFeat:row.feat,...(row.extra?{extra:row.extra}:{})})),
   ...ownedFixedAncestrySkillGrants(feats).flatMap(row=>[row.extra,...(row.secondExtra?[row.secondExtra]:[])].map(extra=>({name:row.grant,category:'Skill' as const,sourceFeat:row.feat,...(extra?{extra}:{})})))];
}
export function stepDamageDie(die:number,step:number):number{
 const steps=[4,6,8,10,12],i=steps.indexOf(die);
 return i<0||!Number.isInteger(step)?die:steps[Math.min(steps.length-1,Math.max(0,i+step))];
}
export {titanSlingerApplies} from './rules/integration/weaponStepRules';
export {GRASPING_REACH_SOURCE,ownsGraspingReach,graspingReachWeaponEligible,graspingReachSelection,graspingReachActive,selectGraspingReachWeapon,reconcileGraspingReach} from './rules/integration/ancestryEquipmentModes';
export function verySneakyMaxDistance(actor:AncestryActor,speed:number):number{
 const base=Math.max(0,Math.floor(speed/10)*5);
 const extended=actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&[
  {trait:'wayang',feat:'Refined Motion in Darkness',sourceId:'feats:yJhMyG1HHUZEX7SS'},
  {trait:'goblin',feat:'Very Sneaky',sourceId:'feats:oeGowXO2P6rHbZfY'},
  {trait:'fetchling',feat:'Slink',sourceId:'feats:LbyNDCxFEkjp0iG7'},
  {trait:'hobgoblin',feat:'Sneaky',sourceId:'feats:augNhQ51eSlZyead'},
 ].some(row=>ancestryIdentity(actor.playerAncestry??'')===row.trait&&!!ownedFixedAncestrySource(actor.feats??[],actor.level??0,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'));
 return extended?Math.min(speed,base+5):base;
}
const undergrowthBorn=(actor:AncestryActor,ancestry:string,heritage:string)=>actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
 ancestryIdentity(actor.playerAncestry??'')===ancestry&&ancestryIdentity(actor.playerHeritage??'')===heritage;
/** Jungle Catfolk (heritages:HpqQ5VQ0w4HqYgVC): greater difficult undergrowth is only difficult. */
export const easesAncestryTerrain=(actor:AncestryActor,tile:GridTile|undefined):boolean=>
 tile?.terrain==='greater_difficult'&&tile.ancestryTerrainCause==='foliage'&&undergrowthBorn(actor,'catfolk','jungle catfolk');
/** Only explicitly authored terrain causes qualify. A forest/mountain map
 * theme alone does not establish what made an individual square difficult.
 * Remaster Woodland Elf only changes Climb speed and Take Cover, so it does
 * not ignore difficult terrain. */
export function ignoresAncestryTerrain(actor:AncestryActor&Partial<Pick<Combatant,'alternateSpeeds'>>,tile:GridTile|undefined,mode?:string):boolean{
 if(tile?.terrain!=='difficult')return false;
 const cause=tile.ancestryTerrainCause;
 const undergrowth=undergrowthBorn(actor,'halfling','wildwood halfling')||undergrowthBorn(actor,'catfolk','jungle catfolk');
 const owns=(trait:string,feat:string,sourceId:string,min=1)=>actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
  matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage)&&(ownedFixedAncestrySource(actor.feats??[],actor.level??0,{feat,sourceId},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=min;
 const forest=tile.naturalTerrain==='forest';
 const hasSwimSpeed=(actor.alternateSpeeds?.swim??0)>0||ancestryIdentity(actor.playerHeritage??'')==='wetlander lizardfolk';
 return (undergrowth&&cause==='foliage')||(ownsAncestryFeat(actor,'dwarf','Rock Runner')&&cause==='stone')||
  (cause==='stone'&&!!tile.naturalTerrain&&undergrowthBorn(actor,'minotaur','roaming minotaur')&&!!actor.feats?.some(f=>f.name.toLowerCase()==='terrain expertise ('+tile.naturalTerrain+')'||f.name.toLowerCase()==='terrain expertise'&&f.extra===tile.naturalTerrain))||
  (cause==='stone'&&(owns('oread','Steady on Stone','feats:FZuQPFnQ5UkBWLU9')||owns('dragonblood','Earthbond','feats:ED4CiawXGklyubnk',5)))||
  (forest&&owns('tripkee','Jungle Strider','feats:M41PGiFlLE2tByUL'))||
  (forest&&cause==='foliage'&&owns('vanara','Jungle Runner','feats:NHlCta7B1Lmt3S7w',5))||
  ((cause==='foliage'||cause==='bog')&&owns('yaksha','Bamboo and Silt Repose','feats:6Qd7AA3Hp0KlALnF'))||
  (cause==='snow'&&owns('changeling','Snow May','feats:pP4pbFBg5GAgcOE9'))||
  outruns(actor)&&grewDifficult(tile)||(tile.naturalTerrain==='swamp'||cause==='bog')&&waterDancer(actor)||
  (mode==='step'&&cause==='bog'&&hasSwimSpeed&&owns('lizardfolk','Marsh Runner','feats:itjTPh76mZfJCBxQ'));
}
const ownsNinthGround=(actor:AncestryActor,trait:string,feat:string,sourceId:string,min:number)=>actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
 matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage)&&(ownedFixedAncestrySource(actor.feats??[],actor.level??0,{feat,sourceId},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=min;
/** Skilled Swimmer, Fishblooded and Water Dancer: no difficult terrain in the water. Water Dancer names only the non-magical kind. */
export function ignoresWaterTerrain(actor:AncestryActor,magical:boolean):boolean{
 return ownsNinthGround(actor,'athamaru','Skilled Swimmer','feats:6UucEQumAx9sAEvF',5)||ownsNinthGround(actor,'merfolk','Fishblooded','feats:ZBm542xaWmneueq4',5)||!magical&&waterDancer(actor);
}
const waterDancer=(actor:AncestryActor)=>ownsNinthGround(actor,'azarketi','Water Dancer','feats:chM3Pya6H8QGnEGo',9);
const outruns=(actor:AncestryActor)=>ownsNinthGround(actor,'nymph','Outrun','feats:GU4f3jigSZgvt6i4',9);
/** Ground that nature made difficult: an authored natural square, or a cause that is not masonry. */
const grewDifficult=(tile:GridTile)=>!!tile.naturalTerrain||['foliage','bog','snow'].includes(tile.ancestryTerrainCause??'')||['mud','quicksand','snow','underbrush'].includes(tile.movementTerrainCause??'');
/** Traits that nymph heritages grant, and that spells also have. */
const NYMPH_TRAITS:Readonly<Record<string,readonly string[]>>={'dryad nymph':['plant','wood'],'naiad nymph':['water'],'oceanid nymph':['water'],'lampad nymph':['earth']};
let spellTraits:Map<string,readonly string[]>|undefined;
/** Outrun: ground that a spell sharing a trait of the nymph's heritage made difficult. */
export function outrunsMagic(actor:AncestryActor,spellId:string):boolean{
 const own=NYMPH_TRAITS[ancestryIdentity(actor.playerHeritage??'')];
 if(!own||!outruns(actor))return false;
 spellTraits??=new Map(listCompendiumSpells().flatMap(s=>s.sourceId?[[s.sourceId,s.t] as const]:[]));
 return !!spellTraits.get(spellId)?.some(t=>own.includes(t));
}
/** Briar Battler: cover in ground that the place itself makes difficult. */
export const coversInBriars=(actor:AncestryActor,tile:GridTile|undefined):boolean=>(tile?.terrain==='difficult'||tile?.terrain==='greater_difficult')&&ownsNinthGround(actor,'kobold','Briar Battler','feats:xM8IWff5yfbQGk4s',9);
export function burnItAlchemicalFireBonus(actor:AncestryActor,weapon:Pick<WeaponAttack,'damageType'|'traits'>,itemLevel?:number):number{
 if(!ownsAncestryFeat(actor,'goblin','Burn It!')||weapon.damageType.toLowerCase()!=='fire'||!weapon.traits.some(t=>normalizeRulesName(t)==='alchemical'))return 0;
 // Item level, not character level. The minimum is safe if an old import has
 // no item-level provenance; higher item-level scaling needs that provenance.
 const level=typeof itemLevel==='number'&&Number.isSafeInteger(itemLevel)&&itemLevel>=0?itemLevel:0;
 return Math.max(1,Math.floor(level/4));
}
export function applyBurnItPersistentFire<T extends Pick<DamageComponent,'formula'|'type'>>(actor:AncestryActor,packets:readonly T[]):T[]{
 const eligible=ownsAncestryFeat(actor,'goblin','Burn It!');
 return packets.map(p=>eligible&&p.type.toLowerCase()==='fire'?{...p,formula:p.formula+'+1'}:{...p});
}
const hasTrait=(traits:readonly string[]|undefined,trait:string)=>traits?.some(t=>normalizeRulesName(t)===trait)===true;
export function ancestryFeatSaveDegree(actor:AncestryActor,degree:DegreeOfSuccess,traits?:readonly string[]):DegreeOfSuccess{
 if(ownsAncestryFeat(actor,'kobold',"Dragon's Presence")&&ancestryIdentity(actor.playerHeritage??'')==='dragonscaled kobold'&&hasTrait(traits,'fear')){
  if(degree==='success')return 'criticalSuccess';
  if(degree==='failure')return 'criticalFailure';
 }
 if(ownsAncestryFeat(actor,'elf','Unwavering Mien')&&hasTrait(traits,'sleep')){
  if(degree==='criticalFailure')return 'failure';
  if(degree==='failure')return 'success';
  if(degree==='success')return 'criticalSuccess';
 }
 if(degree==='success'&&((hasTrait(traits,'emotion')&&(ownsAncestryFeat(actor,'nephilim','Lawbringer')||ownsAncestryFeat(actor,'nephilim','Irrepressible (Nephilim)')||ownsAncestryFeat(actor,'dhampir','Adhyabhau')))))return 'criticalSuccess';
 return degree;
}
export function unwaveringMienDuration(actor:AncestryActor,rounds:number,traits?:readonly string[]):number{
 return rounds>=2&&ownsAncestryFeat(actor,'elf','Unwavering Mien')&&hasTrait(traits,'mental')?rounds-1:rounds;
}
export function feyFellowshipModifiers(actor:AncestryActor,originTraits?:readonly string[]):NumericModifier[]{
 return ownsAncestryFeat(actor,'gnome','Fey Fellowship')&&hasTrait(originTraits,'fey')?[{source:'Fey Fellowship',type:'circumstance',value:2}]:[];
}
/** Only actual checks against explicitly identified sources or effects.
 * A creature's traits and the traits of its current effect are distinct. */
export function ancestrySourceCheckModifiers(actor:AncestryActor,originTraits?:readonly string[]):NumericModifier[]{
 const candidates=feyFellowshipModifiers(actor,originTraits);
 if(ownsAncestryFeat(actor,'kobold','Draconic Sycophant')&&hasTrait(originTraits,'dragon'))
   candidates.push({source:'Draconic Sycophant',type:'circumstance',value:2});
 if(hasTrait(originTraits,'devil')&&actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&actor.playerAncestry&&actor.playerHeritage&&matchesAncestryFeat(['human'],actor.playerAncestry,actor.playerHeritage)&&ownedFixedAncestrySource(actor.feats??[],actor.level??0,{feat:"Devil's Advocate",sourceId:'feats:8nF3r3NHW2uSRgwb'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'))
   candidates.push({source:'feats:8nF3r3NHW2uSRgwb',type:'circumstance',value:2});
 return candidates;
}
export function ancestryIllusionModifiers(actor:AncestryActor,statistic:'perception'|'will'|'fortitude'|'reflex',effectTraits?:readonly string[]):NumericModifier[]{
 const candidates:NumericModifier[]=(statistic==='perception'||statistic==='will')&&ownsAncestryFeat(actor,'gnome','Illusion Sense')&&hasTrait(effectTraits,'illusion')
   ?[{source:'Illusion Sense',type:'circumstance',value:1}]:[];
 // Hard to Fool's Will clause is collected by the scoped save resolver.
 if(statistic==='perception'&&hasTrait(effectTraits,'illusion')&&actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&actor.playerAncestry&&actor.playerHeritage&&
    matchesAncestryFeat(['fetchling'],actor.playerAncestry,actor.playerHeritage)&&ownedFixedAncestrySource(actor.feats??[],actor.level??0,{feat:'Hard to Fool',sourceId:'feats:7lXCPeGMB3RrDVdS'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'))
   candidates.push({source:'feats:7lXCPeGMB3RrDVdS',type:'circumstance',value:1});
 return [...candidates,...(statistic==='perception'?shinyButtonEyes(actor,effectTraits):[])];
}
export function dragonsPresenceDemoralizeModifier(actor:AncestryActor,target:Pick<Combatant,'level'>):NumericModifier|undefined{
 return ownsAncestryFeat(actor,'kobold',"Dragon's Presence")&&ancestryIdentity(actor.playerHeritage??'')==='dragonscaled kobold'&&target.level<=(actor.level??0)
  ?{source:"Dragon's Presence",type:'circumstance',value:1}:undefined;
}
export function harmlesslyCuteInitiativeModifier(actor:AncestryActor,skill:string):NumericModifier|undefined{
 return ownsAncestryFeat(actor,'leshy','Harmlessly Cute')&&normalizeRulesName(skill)==='deception'?{source:'Harmlessly Cute',type:'circumstance',value:1}:undefined;
}

/** Initiative tie priority is independent of the compiled Perception
 * initiative bonus and never changes a rolled total. */
const initiativeTieGrants=[
 {feat:'Ambush Awareness',sourceId:'feats:7w8O3g3KM1HCDBSL',trait:'goloma',minimumLevel:5},
 {feat:'Elven Instincts',sourceId:'feats:4M36jGbeSDfZFM38',trait:'elf',minimumLevel:5},
] as const;
export function ancestryInitiativeTiePriority(actor:AncestryActor):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&
 initiativeTieGrants.some(row=>matchesAncestryFeat([row.trait],actor.playerAncestry!,actor.playerHeritage??'')&&
 (ownedFixedAncestrySource(actor.feats??[],actor.level??0,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=row.minimumLevel);
}
// Compatibility export for existing callers; all tie grants share the owner.
export const ambushAwarenessTiePriority=ancestryInitiativeTiePriority;

/** Scoped versatile feat save candidates; caller provides actual save/effect traits. */
export function versatileFeatSaveModifiers(actor:AncestryActor,save:'fortitude'|'reflex'|'will',traits?:readonly string[]):NumericModifier[]{
 const rows=[{trait:'changeling',name:'Dream May',value:2,traits:['sleep','dream']},{trait:'dhampir',name:'Cel Rau',value:1,traits:['darkness','light','shadow']},{trait:'dhampir',name:'Adhyabhau',value:1,traits:['emotion'],save:'will'},{trait:'nephilim',name:'Emberkin',value:1,traits:['fire']},{trait:'nephilim',name:'Lawbringer',value:1,traits:['emotion']},{trait:'nephilim',name:'Plumekith',value:2,traits:['air']}];
 return rows.filter(r=>(!r.save||r.save===save)&&r.traits.some(t=>hasTrait(traits,t))&&ownsAncestryFeat(actor,r.trait,r.name)).map(r=>({source:r.name,type:'circumstance',value:r.value}));
}

/** Fixed lineage language grants, not elective Multilingual choices. */
export function versatileFeatLanguages(feats:readonly ImportedFeat[],heritage:string):string[]{
 if(ancestryIdentity(heritage)!=='nephilim')return [];
 return [...(hasNativeAncestryFeat(feats,'Angelkin')?['Empyrean']:[]),...(hasNativeAncestryFeat(feats,'Idyllkin')?['Fey']:[])];
}

// Read-only reporting views of existing acquisition declarations.
export {legacyAncestryStrikeRows} from './ancestryFeatWeapons';
export {familiarityRows as legacyAncestryFamiliarityRows,ancestryTrainingRows,ancestryFixedBonusGrants as legacyAncestryBonusGrants};
