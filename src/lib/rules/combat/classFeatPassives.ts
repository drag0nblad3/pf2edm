import {ownsGrantedMulticlassFeat} from '../../archetypeClassFeatSources';
import {equipmentUsable} from '../resolution/equipmentDurability';
import {creatureDistanceFt,getTileElevationFt} from './gridGeometry';
import {checkCreatureLine} from './visibility';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {raiseSymbolSaveDegree} from '../integration/raiseSymbol';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {forebearModifiers} from './creatureContextClassFeats';
import type {Combatant,GridTile,DegreeOfSuccess,WeaponAttack,ProficiencyRank} from '../../../types/pf2e';
import type {MAPCandidate} from '../resolution/checks';
import {availableHands} from '../../playerEquipmentRules';
import {hasTrait,normalizeTraits} from '../traits/traitRegistry';
import type {NumericModifier} from '../resolution/modifiers';
import {activeClassStance} from '../../earlyClassFeatures';
import {exclusiveScopedEffect,isValidScopedEffect} from '../effects/sourceScopedEffects';
import {isDniFeat} from '../../compendium/contentDni';
import {isAirborne} from './groundContact';
import {wornArmorInnovationId} from '../integration/inventorArmorInnovation';
import {spatialCreatureCheckModifiers} from '../imports/ownedCheckRules';

type Grant={id:string;name:string;classes:readonly string[];level:number;feature?:boolean};
const rows={
 hauntIngenuity:{id:'feats:iP01b6eyUm4m6KQp',name:'Haunt Ingenuity',classes:['thaumaturge'],level:1},
 studentWater:{id:'feats:WHplmUTHN8L6q1b2',name:'Student of Water',classes:['monk'],level:2},
 deceptiveTactics:{id:'feats:MuhskZsUcN6g8QK6',name:'Deceptive Tactics',classes:['commander'],level:1},
 officerMedicine:{id:'feats:YgVl3kHqhavaqcEw',name:"Officer's Medical Training",classes:['commander'],level:1},
 undeadSpotter:{id:'feats:49eBpqKw5Qod3XRY',name:'Undead Spotter',classes:['investigator'],level:1},
 trapFinder:{id:'feats:oA866uVEFu1OrAX0',name:'Trap Finder',classes:['investigator','rogue'],level:1},
 hazardFinder:{id:'feats:16MOW7deoOoDwE9z',name:'Hazard Finder',classes:['ranger'],level:8},
 hiddenGlyphs:{id:'feats:9PlSJSFVDP0RajZC',name:'Seek the Hidden Glyphs',classes:['runesmith'],level:1},
 resilientMind:{id:'feats:0Bm4WMi9u0EOHbkp',name:'Resilient Mind',classes:['champion','cleric'],level:2},
 phalanx:{id:'feats:4jaCuX2JSjTSJ3wp',name:'Phalanx Formation',classes:['guardian'],level:2},
 forest:{id:'feats:lKgpe2JKaeLjgnYF',name:'Forest Passage',classes:['druid'],level:4},
 shore:{id:'feats:kS4wxSKrZxcOvSNK',name:'Shore Step',classes:['druid'],level:1,feature:true},
 tides:{id:'feats:P3eKgdsIVYhsFbYs',name:'Convergent Tides',classes:['magus'],level:2},
 swimmer:{id:'feats:epBOnfEDOd4V9mQ0',name:'Natural Swimmer',classes:['druid'],level:4},
 senses:{id:'feats:so4v9xjBFaoJ8EQs',name:'Supernatural Senses',classes:['barbarian'],level:4},
 athleteRage:{id:'feats:sEWYOllJ6rYoXK4K',name:'Raging Athlete',classes:['barbarian'],level:4},
 athletePanache:{id:'feats:tmGsnUkPv8SIhBgn',name:'Flamboyant Athlete',classes:['swashbuckler'],level:4},
 wellVersed:{id:'feats:iX5HEqRImhKzfPR2',name:'Well-Versed',classes:['bard'],level:1},
 fireResistance:{id:'feats:qbH9ns3HMYBxIvEQ',name:'Fire Resistance',classes:['druid'],level:4},
 poisonResistance:{id:'feats:0lieFKdwgNVXep7u',name:'Poison Resistance',classes:['alchemist','druid'],level:2},
 shieldEyes:{id:'feats:3SiZ4hrNi8aWjP8J',name:'Shield Your Eyes',classes:['guardian'],level:2},
 divineHealth:{id:'feats:GNMy7NYfF3AQwHpN',name:'Divine Health',classes:['champion'],level:2},
 reliableSquire:{id:'feats:cT18roxM5P5MWDRT',name:'Reliable Squire',classes:['bard','champion'],level:2},
 raiseHaft:{id:'feats:MpydlJhlBYYXq50r',name:'Raise Haft',classes:['guardian'],level:2},
 defensiveArmaments:{id:'feats:corjPSTUKB02gkqN',name:'Defensive Armaments',classes:['gunslinger'],level:2},
 steadyingStone:{id:'feats:QEOe9AhQzdqIx1ei',name:'Steadying Stone',classes:['druid'],level:1,feature:true},
 shieldStride:{id:'feats:tHqlcgcxHXzqLHPZ',name:'Shielded Stride',classes:['fighter'],level:4},
 dancingLeaf:{id:'feats:OWhTAowdMvBZnCrT',name:'Dancing Leaf',classes:['monk'],level:2},
 guardedMovement:{id:'feats:fO1vRDEfl9pysfLU',name:'Guarded Movement',classes:['monk'],level:4},
 crushingGrab:{id:'feats:hGjmbTNBUiJqYvsE',name:'Crushing Grab',classes:['monk'],level:2},
 harderFall:{id:'feats:k4QU2edqSoB23foo',name:'The Harder They Fall',classes:['rogue'],level:4},
 divingArmor:{id:'feats:4L5pj2W7Zyf8B3kg',name:'Diving Armor',classes:['inventor'],level:4},
} satisfies Record<string,Grant>;
const norm=(s:string)=>s.trim().toLowerCase();
/** Existing character ownership is sufficient in ordinary play; do not
 * reject legacy sheets solely because their source stamp is missing. */
type FeatOwner=Partial<Pick<Combatant,'side'|'masterCombatantId'|'level'|'className'>>&{feats?:Readonly<Combatant['feats']>};
function owns(actor:FeatOwner,g:Grant):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&(actor.level??0)>=g.level&&!isDniFeat(g.name,g.id)&&(g.classes.some(c=>ownsGrantedMulticlassFeat({level:actor.level!,feats:actor.feats},g.id,g.name,c,g.level))||g.classes.includes(norm(actor.className??''))&&
 !!actor.feats?.some(f=>norm(f.name)===norm(g.name)&&f.level>=g.level&&f.level<=(actor.level??0)&&(f.category==='Class'||g.feature&&f.category==='Feature')&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===g.id)&&(!f.sourceLink||f.sourceLink.documentId===g.id)));
}
export function classFeatSaveModifiers(actor:Combatant,traits?:readonly string[],originTraits?:readonly string[]):NumericModifier[]{
 const tags=new Set(traits?.map(norm)??[]),out:NumericModifier[]=[];
 out.push(...classFeatTrapDefense(actor,originTraits??traits,actor.skillRanks?.thievery),...forebearModifiers(actor,originTraits));
 if(owns(actor,rows.resilientMind)&&tags.has('mental'))out.push({source:'Resilient Mind',type:'circumstance',value:originTraits?.some(t=>norm(t)==='undead')?2:1});
 // Exact-source registry candidates and these legacy-sheet contributions use
 // the same typed stack, so an admitted source cannot add its bonus twice.
 if(owns(actor,rows.wellVersed)&&['auditory','illusion','linguistic','sonic','visual'].some(t=>tags.has(t)))out.push({source:'Well-Versed',type:'circumstance',value:1});
 if(owns(actor,rows.fireResistance)&&tags.has('fire'))out.push({source:'Fire Resistance',type:'circumstance',value:1});
 if(owns(actor,rows.poisonResistance)&&tags.has('poison'))out.push({source:'Poison Resistance',type:'status',value:1});
 if(divineHealthApplies(actor,tags))out.push({source:'Divine Health',type:'status',value:2});
 if(shieldEyesApplies(actor,tags))out.push({source:'Shield Your Eyes',type:'circumstance',value:2});
 return out;
}
export const ignoresAlliedLesserCover=(actor:Combatant)=>owns(actor,rows.phalanx);
export function ignoresClassFeatTerrain(actor:Combatant,tile:GridTile|undefined):boolean{
 if(!tile)return false;
 return tile.terrain==='difficult'&&tile.ancestryTerrainCause==='foliage'&&owns(actor,rows.forest)||
 tile.terrain==='water'&&(owns(actor,rows.shore)&&tile.shallowWater===true||owns(actor,rows.tides)&&activeClassStance(actor)==='Arcane Cascade');
}
export function classFeatSwimSpeed(actor:FeatOwner):number|undefined{
 return owns(actor,rows.swimmer)?15:undefined;
}
/** A land-derived alternate Speed uses the same live land budget as other
 * derived speeds, and requires the actual worn armor innovation. */
export function classFeatSwimEqualsLand(actor:Combatant):boolean{
 return owns(actor,rows.divingArmor)&&!!wornArmorInnovationId(actor);
}
export function classFeatJumpDistanceBonus(actor:Combatant):number{
 return owns(actor,rows.dancingLeaf)?5:0;
}
export function classFeatMovementReactionDefense(actor:Combatant,movementReaction:boolean):NumericModifier[]{
 return movementReaction&&owns(actor,rows.guardedMovement)?[{source:'Guarded Movement',type:'circumstance',value:4}]:[];
}
/** Thousand Visions (PC2 oracle L4): for 1 minute, within 30 feet concealed
 * creatures need no flat check, hidden ones need only DC 5, and being hidden
 * does not make you off-guard; beyond 30 feet every sense is imprecise. */
export const THOUSAND_VISIONS_SOURCE='feats:kYccIlNIDYFlJdSf';
const VISIONS_FT=30;
export function thousandVisionsActive(actor:Pick<Combatant,'id'|'sourceScopedEffects'>):boolean{
 return !!actor.sourceScopedEffects?.length&&!!exclusiveScopedEffect(actor.sourceScopedEffects,actor.id,THOUSAND_VISIONS_SOURCE);
}
export function thousandVisionsReach(actor:Combatant,other:Combatant):'inside'|'outside'|undefined{
 return !thousandVisionsActive(actor)||actor.id===other.id?undefined:creatureDistanceFt(actor,other)<=VISIONS_FT?'inside':'outside';
}
export function supernaturalSensesActive(actor:Combatant):boolean{
 return owns(actor,rows.senses)&&actor.conditions.some(c=>c.name==='Raging');
}
export function shieldedStrideActive(actor:Combatant):boolean{
 return owns(actor,rows.shieldStride)&&actor.shieldHeld===true&&actor.conditions.some(c=>c.name==='Shield Raised');
}

// Conditional alternate speeds are derived from the live land Speed once,
// not persisted on the sheet or fed back through the speed modifier stack.
export function classFeatAthleteSpeedFraction(actor:Combatant):number|undefined{
 if((actor.skillRanks?.athletics??0)<4)return;
 if(owns(actor,rows.athleteRage)&&actor.conditions.some(c=>c.name==='Raging'))return 1;
 if(owns(actor,rows.athletePanache)&&actor.conditions.some(c=>c.name==='Panache'))return 0.5;
}

function divineHealthApplies(actor:Combatant,tags:ReadonlySet<string>):boolean{
 return owns(actor,rows.divineHealth)&&(tags.has('disease')||tags.has('poison'));
}
function shieldEyesApplies(actor:FeatOwner&Partial<Pick<Combatant,'shield'|'shieldHeld'|'conditions'>>,tags:ReadonlySet<string>):boolean{
 const shield=actor.shield;
 return owns(actor,rows.shieldEyes)&&(tags.has('visual')||tags.has('light'))&&
  !!shield&&actor.shieldHeld!==false&&equipmentUsable(shield)&&
  actor.conditions?.some(c=>c.name==='Shield Raised')===true;
}
export function classFeatSpellAttackDefense(actor:Combatant,traits?:readonly string[]):NumericModifier[]{
 return shieldEyesApplies(actor,new Set(traits?.map(norm)??[]))?[{source:'Shield Your Eyes',type:'circumstance',value:2}]:[];
}
export function classFeatOpposedAttackDegree(actor:Partial<Combatant>,degree:DegreeOfSuccess,traits?:readonly string[]):DegreeOfSuccess{
 return degree==='criticalSuccess'&&shieldEyesApplies(actor,new Set(traits?.map(norm)??[]))?'success':degree;
}
export function classFeatSwimCheckDegree(actor:FeatOwner,degree:DegreeOfSuccess):DegreeOfSuccess{
 return degree==='success'&&owns(actor,rows.shore)?'criticalSuccess':degree;
}
/** Published prose governs Shield Your Eyes: critical failure becomes
 * failure, not the inconsistent success upgrade in the pinned rule element. */
export function classFeatSaveDegree(actor:Combatant,degree:DegreeOfSuccess,traits?:readonly string[]):DegreeOfSuccess{
 const tags=new Set(traits?.map(norm)??[]);
 if(divineHealthApplies(actor,tags)&&degree==='success')return 'criticalSuccess';
 if(shieldEyesApplies(actor,tags)&&degree==='criticalFailure')return 'failure';
 if(raiseSymbolSaveDegree(actor,degree,tags))return 'criticalSuccess';
 return degree;
}
export function classFeatPersistentRecoveryBonus(actor:Combatant|undefined,damageType:string):number{
 return actor&&norm(damageType)==='poison'&&owns(actor,rows.divineHealth)?2:0;
}
export function classFeatAidModifiers(actor:Combatant):NumericModifier[]{
 return owns(actor,rows.reliableSquire)?[{source:'Reliable Squire',type:'circumstance',value:2}]:[];
}
export function classFeatAidDegree(actor:Combatant,degree:DegreeOfSuccess):DegreeOfSuccess{
 return degree==='criticalFailure'&&owns(actor,rows.reliableSquire)?'failure':degree;
}

/** Defensive Armaments applies only to qualifying two-handed firearms and crossbows. */
export function classFeatDefensiveArmamentsWeapon(actor:FeatOwner,weapon:WeaponAttack):boolean{
 return owns(actor,rows.defensiveArmaments)&&weapon.handsRequired===2&&weapon.isRanged&&
  !weapon.traits.some(t=>norm(t)==='unarmed')&&['firearm','crossbow'].includes(norm(weapon.group??''));
}
/** A two-handed weapon's intrinsic grip, not an optional two-hand stance,
 * qualifies. A granted Parry trait provides +1; an original trait is +2. */
export function classFeatWeaponParryBonus(actor:FeatOwner,weapon:WeaponAttack,intrinsicParry:boolean):number|undefined{
 if(weapon.handsRequired!==2||weapon.traits.some(t=>norm(t)==='unarmed'))return;
 const eligible=owns(actor,rows.raiseHaft)||classFeatDefensiveArmamentsWeapon(actor,weapon);
 return eligible?(intrinsicParry?2:1):undefined;
}
/** The board has binary airborne state. Do not grant the grounded defense
 * to a creature climbing or riding another creature. */
export function classFeatGroundDefense(actor:Combatant,action:'shove'|'trip'|'reposition'|'disarm'|'prone-save'):NumericModifier[]{
 if(!['shove','trip','prone-save'].includes(action)||!owns(actor,rows.steadyingStone)||
  ![actor.playerSubclass,...(actor.playerSpecials??[])].some(s=>norm(s??'')==='stone order')||
  isAirborne(actor)||actor.mountedOnId||actor.conditions.some(c=>c.name==='Climbing'))return [];
 return [{source:'Steadying Stone',type:'circumstance',value:norm(actor.playerHeritage??'')==='rock dwarf'&&norm(actor.playerAncestry??'')==='dwarf'?3:2}];
}

/** The target must already be off-guard before the Trip; becoming prone
 * because of this check cannot qualify the same check retroactively. */
export function classFeatHarderFall(actor:Combatant,offGuardBefore:boolean):boolean{
 return offGuardBefore&&owns(actor,rows.harderFall);
}

/** Optional damage rider on an ordinary successful Grapple, with no extra attack. */
export type GrappleDamageChoice='lethal'|'nonlethal';
export function classFeatCrushingGrabDamage(actor:Combatant,degree:DegreeOfSuccess|'flatFailure',choice?:GrappleDamageChoice):number{
 const str=actor.playerAttributes?.str;
 return (choice==='lethal'||choice==='nonlethal')&&(degree==='success'||degree==='criticalSuccess')&&owns(actor,rows.crushingGrab)&&typeof str==='number'&&Number.isSafeInteger(str)?Math.max(0,str):0;
}

/** Target-trait predicate for the ordinary Recall Knowledge check. */
export function classFeatRecallModifiers(actor:FeatOwner,targetTraits?:readonly string[]):NumericModifier[]{
 return owns(actor,rows.undeadSpotter)&&targetTraits?.some(t=>norm(t)==='undead')?[{source:rows.undeadSpotter.id,type:'circumstance',value:1}]:[];
}
/** An authored trap search is distinct from generic Perception and other hazards. */
export function classFeatHazardSearch(actor:FeatOwner,traits?:readonly string[],thieveryRank=0):{automatic:boolean;modifiers:NumericModifier[]}{
 const tags=new Set(traits?.map(norm)??[]),modifiers:NumericModifier[]=[];
 // Every hazard an authored search can find, not only traps.
 if(owns(actor,rows.hazardFinder))modifiers.push({source:rows.hazardFinder.id,type:'circumstance',value:1});
 if(tags.has('trap')){
  if(owns(actor,rows.trapFinder))modifiers.push({source:rows.trapFinder.id,type:'circumstance',value:thieveryRank>=6?2:1});
  if(['magical','arcane','divine','occult','primal'].some(t=>tags.has(t))&&owns(actor,rows.hiddenGlyphs))modifiers.push({source:rows.hiddenGlyphs.id,type:'circumstance',value:1});
 }
 return {automatic:modifiers.length>0||tags.has('haunt')&&owns(actor,rows.hauntIngenuity),modifiers};
}

/** Actual source hazard traits, not the action's damage or spell traits. */
export function classFeatTrapDefense(actor:FeatOwner,sourceTraits?:readonly string[],thieveryRank=0):NumericModifier[]{
 if(!sourceTraits?.some(t=>norm(t)==='trap'))return [];
 return [...classFeatHazardDefense(actor),...(owns(actor,rows.trapFinder)?[{source:'Trap Finder',type:'circumstance' as const,value:thieveryRank>=6?2:1}]:[])];
}
/** Hazard Finder: +1 to AC and saves against any hazard. */
export function classFeatHazardDefense(actor:FeatOwner):NumericModifier[]{
 return owns(actor,rows.hazardFinder)?[{source:rows.hazardFinder.id,type:'circumstance',value:1}]:[];
}
/** Master Trap Finder meets a legendary trap's disable requirement without
 * increasing the actual Thievery statistic or granting legendary skill rank. */
export function classFeatTrapDisableRank(actor:FeatOwner,sourceTraits:readonly string[]|undefined,rank:ProficiencyRank):ProficiencyRank{
 const tags=new Set(sourceTraits?.map(norm)??[]);
 if(tags.has('haunt')&&owns(actor,rows.hauntIngenuity))return rank===6?8:rank===2||rank===4?6:rank;
 return rank===6&&tags.has('trap')&&owns(actor,rows.trapFinder)?8:rank;
}

/** Choose the better legal Medicine attribute on a decomposed rolled check.
 * Do not alter the stored rank/base, fixed Assurance totals or opaque imports. */
export function classFeatMedicineAttributeDelta(actor:FeatOwner,base:number,rank:number|undefined,attributes:Partial<{int:number;wis:number}>|undefined):number{
 const int=attributes?.int,wis=attributes?.wis,level=actor.level;
 if(!owns(actor,rows.officerMedicine)||typeof level!=='number'||!Number.isSafeInteger(level)||typeof int!=='number'||typeof wis!=='number'||!Number.isSafeInteger(int)||!Number.isSafeInteger(wis)||rank===undefined||![0,2,4,6,8].includes(rank)||base!==wis+(rank>0?level+rank:0))return 0;
 return Math.max(0,int-wis);
}

export function ownsDeceptiveTactics(actor:FeatOwner):boolean{return owns(actor,rows.deceptiveTactics);}

/** Permanent rank authority for feat acquisition, not temporary combat rank.
 * Only reviewed feats that actually modify Feint or Create a Diversion use it. */
export const deceptiveTacticsPrerequisiteSources:ReadonlySet<string>=new Set([
 'feats:HEBXaS656MZTiWFu', // Lengthy Diversion
 'feats:6Z4e3B9vePYpibcy', // Confabulator
]);
export function deceptiveTacticsPermanentRank(actor:FeatOwner&Partial<Pick<Combatant,'lores'>>):ProficiencyRank|undefined{
 if(!ownsDeceptiveTactics(actor))return;
 const lores=(actor.lores??[]).filter(l=>/^warfare(?: lore)?$/i.test(l.name.trim()));
 const rank=lores[0]?.profRank;
 return lores.length===1&&rank!==undefined&&[2,4,6,8].includes(rank)?rank:undefined;
}

export {rows as classFeatPassiveBindings};

export function ownsStudentOfWater(actor:FeatOwner):boolean{return owns(actor,rows.studentWater);}

/** Fixed damage on a successful ordinary Shove; permanent Athletics rank
 * determines the published progression. Critical success doubles this
 * packet, not the separate fall or hazard damage from displacement. */
export function classFeatPunishingShoveDamage(actor:Combatant,degree:DegreeOfSuccess|'flatFailure'):number{
 if(degree!=='success'&&degree!=='criticalSuccess'||!ownsReviewedClassFeat(actor,{source:'feats:3cE56QOhylFdM8UD',name:'Punishing Shove',className:'guardian',level:1},true))return 0;
 const rank=actor.skillRanks?.athletics,str=actor.playerAttributes?.str;
 if(rank===undefined||![2,4,6,8].includes(rank)||typeof str!=='number'||!Number.isSafeInteger(str))return 0;
 const printedRank=rank/2;
 return Math.max(0,str+printedRank*(printedRank-1))*(degree==='criticalSuccess'?2:1);
}

/** Starlit Eyes replaces a ranged Strike targeting DC, never the detection
 * state or a spell, Seek, or melee check. Competing lower DCs remain lower. */
export function classFeatRangedStrikeTargetDC(actor:Combatant,dc:number,ranged:boolean,hidden:boolean):number{
 if(!ranged||dc<=0||!ownsReviewedClassFeat(actor,{source:'feats:bLj5ufeOdVWDx8Aw',name:'Starlit Eyes',className:'magus',level:4},true)||
 ![actor.playerSubclass,...(actor.playerSpecials??[])].some(s=>/\bstarlit span\b/i.test(s??'')))return dc;
 const cascade=activeClassStance(actor)==='Arcane Cascade';
 return Math.min(dc,hidden?(cascade?9:10):(cascade?3:4));
}

/** Certain Stratagem applies on a missed actual Intelligence-substituted
 * Stratagem Strike, not a generic missed attack or a failed targeting check. */
export function certainStratagemDice(actor:Combatant,useInt:boolean,degree:DegreeOfSuccess):number{
 return useInt&&(degree==='failure'||degree==='criticalFailure')&&ownsReviewedClassFeat(actor,{source:'feats:gyrIwJN0CTPp08em',name:'Certain Stratagem',className:'investigator',level:2},true)?1+Math.floor((actor.level-1)/4):0;
}

const courage={source:'feats:TIwk07T0OxSbcOpJ',name:'Aura of Courage',className:'champion',level:4};
const despair={source:'feats:wjnfdh6WzN7HbmeE',name:'Aura of Despair',className:'champion',level:4};
const areaArmor={source:'feats:hzJl9iJzKvPcvZcI',name:'Area Armor',className:'guardian',level:4};
/** Own frightened reduction is independent of suppression of the aura.
 * Feat acquisition is the authority for the holy prerequisite. */
export function ownsAuraOfCourage(actor:Combatant):boolean{
 return ownsReviewedClassFeat(actor,courage,true);
}
function liveChampionAura(actor:Combatant):boolean{
 return actor.hasChampionsReaction&&!actor.championAuraSuppressed&&!actor.defeated&&!actor.conditions.some(c=>c.name==='Unconscious');
}
export function courageAuraReaches(owner:Combatant,ally:Combatant,unblocked:(a:Combatant,b:Combatant)=>boolean):boolean{
 return owner.id!==ally.id&&owner.side===ally.side&&!ally.defeated&&liveChampionAura(owner)&&ownsAuraOfCourage(owner)&&creatureDistanceFt(owner,ally)<=15&&unblocked(owner,ally);
}
/** Aura of Despair uses the same live champion aura and line-of-effect as
 * the beneficial aura contributions. Never create Frightened on an unaffected enemy. */
export function despairAuraReaches(owner:Combatant,enemy:Combatant,unblocked:(a:Combatant,b:Combatant)=>boolean):boolean{
 return owner.id!==enemy.id&&owner.side!==enemy.side&&!enemy.defeated&&liveChampionAura(owner)&&ownsReviewedClassFeat(owner,despair,true)&&creatureDistanceFt(owner,enemy)<=15&&unblocked(owner,enemy);
}
/** The save caller must establish actual area targeting. Spatial bonuses
 * enter the ordinary typed stack, so overlapping guardians do not stack. */
export function classFeatSpatialSaveModifiers(state:readonly Combatant[],recipient:Combatant,save:string,traits:readonly string[]|undefined,area:boolean,unblocked:(a:Combatant,b:Combatant)=>boolean):NumericModifier[]{
 const tags=new Set(traits?.map(norm)??[]),out:NumericModifier[]=save==='fortitude'||save==='reflex'||save==='will'?spatialCreatureCheckModifiers(recipient,{kind:'save',statistic:save,effectTraits:traits},state,unblocked,area):[];
 for(const owner of state){
  if(tags.has('fear')&&despairAuraReaches(owner,recipient,unblocked))
   out.push({source:despair.source+':'+owner.id,type:'circumstance',value:-1});
  if(owner.id===recipient.id||owner.side!==recipient.side||owner.defeated||recipient.defeated||!unblocked(owner,recipient))continue;
  const distance=creatureDistanceFt(owner,recipient);
  if(area&&save==='reflex'&&distance<=5&&['medium','heavy'].includes(owner.wornArmorCategory??'')&&ownsReviewedClassFeat(owner,areaArmor,true)){
   out.push({source:areaArmor.source+':'+owner.id,type:'circumstance',value:(owner.armorClassBasis?.rank??0)>=6?2:1});
  }
  if(distance<=15&&liveChampionAura(owner)&&divineHealthApplies(owner,tags))
   out.push({source:rows.divineHealth.id+':'+owner.id,type:'status',value:1});
 }
 return out;
}
/** Ghost Wrangler: marks its user until the start of their next turn. */
export const GHOST_WRANGLER_SOURCE='feats:00OnDt8UEMwfoYWH';
/** Strategic Repose: the investigator's standing choice of what strategic strike deals. */
export const STRATEGIC_REPOSE='feats:3geVePXUZELDVQZG';
export const strategicReposeChosen=(actor:Pick<Combatant,'id'|'className'|'level'|'feats'|'side'>&Partial<Pick<Combatant,'sourceScopedEffects'>>)=>
 !!actor.sourceScopedEffects?.some(e=>e.sourceId===STRATEGIC_REPOSE&&e.ownerId===actor.id)&&ownsReviewedClassFeat(actor,{source:STRATEGIC_REPOSE,name:'Strategic Repose',className:'investigator',level:4},true);


// Fixed-location auras are independent of the caster's movement. The saved
// coordinates and duration are data; only an acquired source grants a bonus.
export const SHELTERING_PULSE='feats:HP1DKj4FLwtStzYq';
const fixedACAreas=[{id:SHELTERING_PULSE,name:'Sheltering Pulse',radiusFt:15,bonus:1,maxRounds:3,owns:(a:Combatant)=>a.level>=8&&ownsPublishedFeat(a,SHELTERING_PULSE,['Archetype'])&&!!ownedArchetypeGrant(a,'spiritWarrior')}];
export function fixedAreaACModifiers(recipient:Combatant,state:readonly Combatant[],tiles:Map<string,GridTile>):NumericModifier[]{
 return fixedACAreas.flatMap(spec=>state.some(owner=>owner.side===recipient.side&&spec.owns(owner)&&(owner.sourceScopedEffects??[]).some(e=>{
  if(e.ownerId!==owner.id||e.sourceId!==spec.id||e.targetId!==owner.id||!isValidScopedEffect(e)||e.duration.kind!=='turns'||e.duration.actorId!==owner.id||e.duration.boundary!=='start'||e.duration.remaining>spec.maxRounds)return false;
  const m=/^(\d+),(\d+)$/.exec(e.option);if(!m)return false;
  const x=Number(m[1]),y=Number(m[2]);if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return false;
  const center={x,y,zFt:getTileElevationFt(x,y,tiles),size:'Medium'};
  return creatureDistanceFt(center,recipient)<=spec.radiusFt&&!checkCreatureLine(center,recipient,tiles).blocked;
 }))?[{source:spec.name,type:'status' as const,value:spec.bonus}]:[]);
}

/** Agile Maneuvers applies only to attack-trait Athletics maneuvers. */
export function athleticsMapCandidates(actor:Combatant,weapon?:WeaponAttack):MAPCandidate[]{
 const feat={source:'feats:Ba6SLqAghsZgqhua',name:'Agile Maneuvers',className:'swashbuckler',level:6};
 if(!ownsReviewedClassFeat(actor,feat,true))return [];
 const attack=weapon??(availableHands(actor)>0?actor.weapons.find(w=>!w.isRanged&&w.name.trim().toLowerCase()==='fist'&&hasTrait(normalizeTraits(w.traits,'weapon'),'unarmed')):undefined);
 const agile=!!attack&&hasTrait(normalizeTraits(attack.traits,'weapon'),'agile');
 return [{sourceId:feat.source,penalty:agile&&actor.conditions.some(c=>c.name==='Panache')?-3:-4}];
}
