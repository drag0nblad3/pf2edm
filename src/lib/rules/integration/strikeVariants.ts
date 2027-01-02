import {ownsEidolonFeature} from './eidolonFeatures';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {actsOnOwnerTurn} from './constructCompanion';
import {compiledFocusedStrikes,compiledHeldStrikes,compiledLongStrikes} from '../imports/compiledCreatureStrikes';
import {UNSTABLE_EFFECT} from './inventorInnovation';
import {unstableReady} from './inventorUnstable';
import type {Combatant,ConditionInstance,DegreeOfSuccess,SaveKey,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleSource} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import type {StrikeMove} from './strikeFeatEligibility';
import type {StrikeDamageContributions} from './strikeContributions';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {hasCondition} from '../combat/conditionState';
import {creatureDistanceFt,isNear} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {strikeRangeIncrement} from '../../playerRules';
import {farThrowPenalty} from '../combat/levelSixClassFeats';
import {normalizeTraits} from '../traits/traitRegistry';
import type {DurationClockContext} from '../effects/durations';
import {sourceImmunityBlocks} from './combatSourceImmunity';
import {absoluteActionReady} from './timedActionCooldown';

export const FURIOUS_STRIKE='actions:06frwOOuo4HJtivl',TENDRIL_STRIKE='actions:YpuEmI1fJBZD3kMc';
/** Single-target Strike variants declared as data: a feat that is "make a
 * Strike" with an ownership/requirement check, optional attack or damage
 * contributions and on-hit target conditions. The Strike itself (MAP,
 * visibility, damage, windows) is the ordinary native atomic Strike. Add a
 * variant as a row; finishers also list the id in swashbucklerFinishers. */
export interface StrikeVariant {
 id:string;
 source:RuleSource;
 cost:1|2;
 traits:readonly string[];
 /** Uses and requires the turn's flourish. */
 flourish?:boolean;
 /** Frequency once per turn/round: recorded in Combatant.turnSourceUses. */
 oncePerTurn?:boolean;
 /** Requirement and ownership; undefined when the Strike may proceed. */
 issue(attacker:Combatant,target:Combatant,weapon:WeaponAttack):string|undefined;
 attackModifiers?(attacker:Combatant,target:Combatant,weapon:WeaponAttack):NumericModifier[];
 damage?(attacker:Combatant,weapon:WeaponAttack,target:Combatant):StrikeDamageContributions;
 /** On a failure, though not a critical one, it does not count toward the multiple attack penalty. */
 uncountedOnFailure?:true;
 /** A hit moves a target of the attacker's size or smaller (strikePressMovement). */
 moves?:StrikeMove;
 /** That move never covers more than 5 feet, even on a critical hit. */
 movesOneSquare?:true;
 /** How many attacks it counts as for the multiple attack penalty (strikeAttackCount). */
 attacks?:2;
 /** What the aim ignores. `hiddenDC` replaces the flat check against a hidden target. */
 ignores?:{concealed?:true;hiddenDC?:5;lesserCover?:true};
 /** Attack modifiers, by source, that do not apply to this Strike. */
 suppresses?:readonly string[];
 /** The weapon as this one Strike uses it. */
 weapon?(weapon:WeaponAttack):WeaponAttack;
 /** Conditions placed on the target by a hit (critical when the Strike crits). */
 onHit?(attacker:Combatant,critical:boolean,turnOwnerId:string,weapon?:WeaponAttack):ConditionInstance[];
 /** Conditions applied to either combatant by the actual resolved degree. */
 outcomeConditions?(attacker:Combatant,target:Combatant,degree:DegreeOfSuccess):{recipient:'attacker'|'target';condition:ConditionInstance}[];
 /** What the target does about it before the roll: AC for this attack, and conditions it takes on hit or miss. */
 targetAC?(target:Combatant,hasCover:boolean):NumericModifier[];
 targetTakes?(target:Combatant):ConditionInstance[];
 /** Roll the attack twice and keep the better result. */
 rollTwice?:true;
 /** Reach for this one Strike, when the feat sets it. */
 reachFt?:number;
 /** This action uses the owned melee attack at fixed ranged distance, without ammunition or range increments. */
 fixedRangedFt?:number;
 /** Convert every direct and persistent damage packet of the Strike. */
 allDamageType?:string;
 /** On a successful Strike choose conversion or normal damage plus temporary HP. */
 hitDamageChoice?:{type:string;temporaryHp:(attacker:Combatant)=>number};
 /** Reach beyond the weapon's own, for this one Strike. */
 extraReachFt?:number;
 /** A subordinate action attempted after the Strike, even on a miss. The shared owner rechecks its legal target without another action debit. */
 afterStrike?: {actionId:string;mode:string};
 /** A hit also raises the attacker's shield. */
 raisesShield?:true;
 /** An inventor's unstable action: the flat check follows the Strike. */
 unstable?:true;
 /** What tells this version from the feat's other one, when the player picks between them. */
 version?:string;
 /** A condition of the attacker's own that a hit lowers by 1. */
 lowersOwn?:ConditionInstance['name'];
 /** Conditions placed on the target by a hit that dealt it damage. */
 onDamage?(attacker:Combatant,critical:boolean,weapon?:WeaponAttack,target?:Combatant):ConditionInstance[];
 /** A hit offers a free Recall Knowledge about the target, with this bonus. */
 recalls?(attacker:Combatant,targetId:string,critical:boolean):number;
 /** Hit or miss, the target is then temporarily immune to it (combatSourceImmunity). */
 immunizes?:true;
 /** A hit does everything but damage. */
 noDamage?:true;
 /** Usable once in this many seconds of campaign time. */
 everySeconds?:number;
 /** On a hit, the attacker's thralls chosen for it are destroyed, each for a die of damage; that damage type's total heals the attacker. */
 spendsThralls?:{rangeFt:number;type:string;sides:number;heals?:true;most(attacker:Combatant):number};
 /** Once a hit has dealt damage, the target saves against a condition; the DC is the higher of class and spell DC. */
 saveOnDamage?:{save:SaveKey;failure:ConditionInstance;criticalFailure:ConditionInstance};
 /** A successful Strike independently forces a class-DC save, even when damage is resisted. */
 hitSave?(attacker:Combatant,target:Combatant):{source:RuleSource;save:SaveKey;traits:readonly string[];conditions?:(degree:DegreeOfSuccess)=>ConditionInstance[];pushFt?:Partial<Record<DegreeOfSuccess,number>>;/** Only once the hit has dealt damage. */needsDamage?:true}|undefined;
 /** A miss lets go of a target the attacker holds. */
 releasesOnMiss?:true;
 /** A Strike on a confused ally: a hit that deals damage ends the confusion. */
 snapsAllyOut?:true;
 /** Board key (characterRules combatActionKey) that dispatches this variant; without one, the feat's published id does. */
 boardKey?:string;
 /** Extra damage of a hit only. */
 hitDamage?(attacker:Combatant,weapon:WeaponAttack):NonNullable<StrikeDamageContributions['activatedDamage']>;
 /** Damage of the weapon's type that a failure, though not a critical one, deals instead of none. */
 failureDamage?(attacker:Combatant,weapon:WeaponAttack):number;
 /** A hit that deals damage brings a flying target down, this many feet at most. On a critical hit it stays down until the end of the attacker's next turn. */
 fellsFt?:number;
 /** A failure, though not a critical one, still deals the Strike's damage. */
 damagesOnFailure?:true;
}
export const FOCUSED_STRIKE='creature:focused-strike';
const focusedRule=(a:Combatant)=>a.side==='enemy'?compiledFocusedStrikes.get(a.monsterSaveRoot?.parentId??''):undefined;
export const HELD_STRIKE='creature:held-strike';
export const heldStrikeRule=(a:Combatant)=>a.side==='enemy'?compiledHeldStrikes.get(a.monsterSaveRoot?.parentId??''):undefined;
export const LONG_STRIKE='creature:long-strike';
export const longStrikeRule=(a:Combatant)=>a.side==='enemy'?compiledLongStrikes.get(a.monsterSaveRoot?.parentId??''):undefined;
const unarmed=(w:WeaponAttack)=>w.traits.some(t=>t.trim().toLowerCase()==='unarmed');
const thrown=(w:WeaponAttack)=>w.isRanged&&w.traits.some(t=>/^thrown\b/i.test(t.trim()));
/** "Until the end of your next turn" from your own turn: two turn ends. */
const untilEndOfNextTurn=(a:Combatant,turnOwnerId:string)=>({durationRounds:turnOwnerId===a.id?2:1,expiresOnId:a.id,expiresAt:'end' as const});
export const RESTORATIVE_STRIKE='feats:xUlRLkWnfZ7reej6';
export const HEAD_STOMP='feat:head-stomp';
export const SYMPATHETIC_STRIKE='feat:sympathetic-strike';
export const DUAL_HANDED_ASSAULT='feat:dual-handed-assault';
import {TWIRLING_THROW} from './swashbucklerFinishers';
export {TWIRLING_THROW};
import {OVERSIZED_THROW} from './classFeatAttacks';
import {availableHands} from '../../playerEquipmentRules';
import {creatureCanBeHealedBy} from './vitalityRiders';
import {isFavoredWeapon} from '../imports/ownedCheckFacts';
import {LIVING_NEXUS,OVERFLOWING_BLADE} from './skillFeatIds';
import {overflowingDice,ownsLivingNexus} from './livingNexus';
import {PUBLISHED_STRIKE_VARIANTS} from './publishedStrikeVariants';
import {programOfOldFeat,STRIKE_PROGRAMS} from '../imports/strikePrograms';
export const STRIKE_VARIANTS:readonly StrikeVariant[]=[
 // Head Stomp (PC1 rogue L4): unarmed melee Strike against a prone target;
 // a hit makes it stupefied 1 (2 on a crit) and off-guard until the end of your next turn.
 {id:HEAD_STOMP,source:{id:'feats:agfosPInBLQXNQfa',kind:'feat',name:'Head Stomp'},cost:1,traits:['attack','rogue'],boardKey:'head_stomp',
  issue:(a,t,w)=>!acquiredClassFeat(a,'rogue','head stomp',4)?'Acquired Head Stomp required':w.isRanged||!unarmed(w)?'Head Stomp is an unarmed melee Strike':!hasCondition(t,'Prone')?'The target must be prone':undefined,
  onHit:(a,critical,turn)=>[{name:'Stupefied',value:critical?2:1,sourceId:a.id,...untilEndOfNextTurn(a,turn)},{name:'Off-Guard',sourceId:a.id,...untilEndOfNextTurn(a,turn)}]},
 // Dual-Handed Assault (PC1 fighter L4, flourish): a one-handed melee weapon
 // and a free hand; the Strike is made two-handed. Without the two-hand trait
 // the weapon damage die increases one step; with it, the two-hand die applies
 // plus a circumstance bonus to damage equal to the number of damage dice.
 {id:DUAL_HANDED_ASSAULT,source:{id:'feats:HHAGiBYVv8nyUEsd',kind:'feat',name:'Dual-Handed Assault'},cost:1,traits:['attack','fighter','flourish'],flourish:true,boardKey:'dual_handed_assault',
  issue:(a,_t,w)=>!acquiredClassFeat(a,'fighter','dual-handed assault',4)?'Acquired Dual-Handed Assault required':w.isRanged||unarmed(w)||(a.heldWeaponHands?.[w.id]??0)!==1||(a.freeHands??0)<1||w.handsRequired===2?'Requires a one-handed melee weapon held in one hand and a free hand':undefined,
  damage:(_a,w)=>{
   const twoHand=normalizeTraits(w.traits,'weapon').active.find(t=>t.id==='two-hand')?.parameter;
   const faces=twoHand?.kind==='dice'?twoHand.sides:undefined;
   return faces?{diceOverrides:[{id:'dual-handed-assault/two-hand',priority:0,mode:'faces',value:faces}],baseDamageAdjustment:w.damageDice}:
    {diceOverrides:[{id:'dual-handed-assault/die-step',priority:0,mode:'upgrade'}]};
  }},
 // Twirling Throw (PC2 swashbuckler L4 finisher, needs Flying Blade): a thrown
 // weapon Strike ignoring the penalty for the second and third range increments.
 // The weapon returns to your hand; thrown player weapons already stay in hand.
 {id:TWIRLING_THROW,source:{id:'feats:WGGLlrhV8cKFn1v0',kind:'feat',name:'Twirling Throw'},cost:1,traits:['attack','finisher','swashbuckler'],boardKey:'twirling_throw',
  issue:(a,_t,w)=>!acquiredClassFeat(a,'swashbuckler','twirling throw',4)||!acquiredClassFeat(a,'swashbuckler','flying blade',1)?'Twirling Throw requires the feat and Flying Blade':!thrown(w)?'Twirling Throw requires a thrown weapon Strike':undefined,
  attackModifiers:(a,t,w)=>{
   const increment=strikeRangeIncrement(a,w);
   if(!increment)return [];
   const increments=Math.max(0,Math.ceil(creatureDistanceFt(a,t)/increment)-1);
   const ignored=Math.min(increments,2);
   return ignored?[{source:'Twirling Throw (range)',type:'untyped',value:-farThrowPenalty(a,w,ignored)}]:[];
  }},
 // Sympathetic Strike (PC1 witch L4, once per round): unarmed Strike with a
 // witch's armament; a hit gives the target -1 (crit -2) circumstance to saves
 // against this witch's hexes until the start of the witch's next turn.
 {id:SYMPATHETIC_STRIKE,source:{id:'feats:VOgAiCqC5kpIpLaf',kind:'feat',name:'Sympathetic Strike'},cost:1,traits:['attack','witch'],oncePerTurn:true,boardKey:'sympathetic_strike',
  issue:(a,_t,w)=>!acquiredClassFeat(a,'witch','sympathetic strike',4)?'Acquired Sympathetic Strike required':!w.id.startsWith('witch-armament-')?"Sympathetic Strike uses one of your witch's armaments":undefined,
  onHit:(a,critical)=>{const value=critical?-2:-1;return [{name:'Sympathetic Strike',value:-value,vsId:a.id,sourceId:a.id,durationRounds:1,expiresOnId:a.id,expiresAt:'start',
   checkModifiers:(['save','reflex'] as const).map(selector=>({kind:'check' as const,selector,type:'circumstance' as const,value,anyEffectTraits:['hex']}))}];}},
 // Oversized Throw (PC2 barbarian L4, rage): the seized object is the feat's own attack (classFeatAttacks).
 {id:OVERSIZED_THROW,source:{id:OVERSIZED_THROW,kind:'feat',name:'Oversized Throw'},cost:2,traits:['attack','barbarian','rage'],boardKey:'oversized_throw',
  issue:(a,_t,w)=>!acquiredClassFeat(a,'barbarian','oversized throw',4)?'Acquired Oversized Throw required':w.onlyForAction!==OVERSIZED_THROW?'Oversized Throw hurls a piece of the surroundings':
   !hasCondition(a,'Raging')?'You must be raging':availableHands(a)<1?'You need a free hand':undefined},
 // Restorative Strike (PC1 cleric L4): the melee Strike that must directly
 // follow its own healing spell (a spellshape-style rider on that cast).
 {id:RESTORATIVE_STRIKE,source:{id:RESTORATIVE_STRIKE,kind:'feat',name:'Restorative Strike'},cost:1,traits:['attack','cleric'],boardKey:'restorative_strike',
  issue:(a,_t,w)=>!acquiredClassFeat(a,'cleric','restorative strike',4)?'Acquired Restorative Strike required':!hasCondition(a,'Restorative Strike')?'Heal yourself with Restorative Strike first':w.isRanged?'Restorative Strike is a melee Strike':undefined,
  attackModifiers:(a,_t,w)=>isFavoredWeapon(a,w)===true?[{source:'Restorative Strike (favored weapon)',type:'status',value:1}]:[]},
 // Every limb of a creature at one target. The penalty cannot pass its third
 // step, so any number of limbs from two up counts the same.
 {id:FOCUSED_STRIKE,source:{id:FOCUSED_STRIKE,kind:'creature',name:'Focused Strike'},cost:2,traits:[],attacks:2,damagesOnFailure:true,
  issue:(a,_t,w)=>{const rule=focusedRule(a);return !rule||w.name!==rule.weapon||a.abilities?.filter(x=>x.name===rule.name).length!==1?'Published activity and its own Strike required':undefined;},
  hitDamage:(a,w)=>{const rule=focusedRule(a);return rule?[{category:'ordinary',damageType:rule.type??w.damageType,formula:rule.formula}]:[];}},
 // Death Roll: only at a creature it already holds.
 {id:HELD_STRIKE,source:{id:HELD_STRIKE,kind:'creature',name:'Held Strike'},cost:1,traits:['attack'],releasesOnMiss:true,
  issue:(a,t,w)=>{const rule=heldStrikeRule(a);return !rule||w.name!==rule.weapon||w.isRanged||a.abilities?.filter(x=>x.name===rule.name).length!==1?'Published activity and its own Strike required':t.conditions.some(c=>rule.holds.includes(c.name)&&c.sourceId===a.id)?undefined:'It must hold the creature';},
  attackModifiers:a=>{const rule=heldStrikeRule(a);return rule?[{source:rule.name,type:'circumstance',value:rule.bonus}]:[];},onHit:()=>[{name:'Prone'}]},
 {id:LONG_STRIKE,source:{id:LONG_STRIKE,kind:'creature',name:'Long Strike'},cost:1,traits:[],reachFt:10,
  issue:(a,_t,w)=>{const rule=longStrikeRule(a);return !rule||rule.reachFt!==10||w.name!==rule.weapon||w.isRanged||a.abilities?.filter(x=>x.name===rule.name).length!==1?'Published activity and its own Strike required':undefined;}},
 // Overflowing Blade (Living Nexus Dedication): the magic stored by Absorb Magic goes into one melee Strike, hit or miss.
 {id:OVERFLOWING_BLADE,source:{id:LIVING_NEXUS,kind:'feat',name:'Overflowing Blade'},cost:1,traits:['attack','concentrate','force','magical'],oncePerTurn:true,
  issue:(a,_t,w)=>!ownsLivingNexus(a)?'Acquired Living Nexus Dedication required':!hasCondition(a,'Overflowing')?'Absorb Magic first: you must be overflowing':w.isRanged?'Overflowing Blade is a melee Strike':undefined,
  damage:a=>({activatedDamage:[{category:'ordinary',damageType:'force',formula:overflowingDice(a.level)}]})},
 ...PUBLISHED_STRIKE_VARIANTS,
 ...STRIKE_PROGRAMS,
 // The starting activity of two eidolon types.
 {id:FURIOUS_STRIKE,source:{id:FURIOUS_STRIKE,kind:'class',name:'Furious Strike'},cost:2,traits:['attack','eidolon'],attacks:2,
  issue:(a,_t,w)=>!ownsEidolonFeature(a,'class-features:IwkAP2FBiU63aUgb')?'Furious Strike belongs to an anger phantom':w.isRanged?'Furious Strike is a melee Strike':undefined,
  damage:a=>{const extra=(a.level??1)>=18?3:(a.level??1)>=10?2:1;return {extraDice:extra,damageModifiers:[{source:'Furious Strike',type:'circumstance',value:extra}]};}},
 {id:TENDRIL_STRIKE,source:{id:TENDRIL_STRIKE,kind:'class',name:'Tendril Strike'},cost:1,traits:['attack','eidolon'],extraReachFt:5,
  issue:(a,_t,w)=>!ownsEidolonFeature(a,'class-features:lfwdsx5uJTNw6rF3')?'Tendril Strike belongs to a plant eidolon':w.isRanged?'Tendril Strike is a melee Strike':undefined},
];
/** Strikes an eidolon has from its own type, for its command strip. */
export const eidolonStrikes=(actor:Combatant)=>STRIKE_VARIANTS.filter(v=>(v.id===FURIOUS_STRIKE&&ownsEidolonFeature(actor,'class-features:IwkAP2FBiU63aUgb'))||(v.id===TENDRIL_STRIKE&&ownsEidolonFeature(actor,'class-features:lfwdsx5uJTNw6rF3')));
/** Willing creatures a Restorative Strike hit on this foe can also heal. */
export const restorativeAllies=(state:readonly Combatant[],attacker:Combatant,target:Combatant)=>{
 const energy=attacker.conditions.find(c=>c.name==='Restorative Strike')?.damageType;
 return state.filter(a=>a.id!==attacker.id&&a.side===attacker.side&&!a.defeated&&isNear(a,target,5)&&creatureCanBeHealedBy(energy,a));
};
export const strikeVariantIds:readonly string[]=STRIKE_VARIANTS.map(v=>v.id);
export const strikeVariant=(id:string)=>STRIKE_VARIANTS.find(v=>v.id===id);
/** Furious Focus: a two-handed melee Vicious Swing counts as one attack. */
const VICIOUS_SWING='feats:2xk4jdwcCfmasYfT',FURIOUS_FOCUS='feats:y61mDkTqk2k77b4x';
export const strikeAttackCount=(v:StrikeVariant|undefined,a:Combatant,w:WeaponAttack)=>v?.id===VICIOUS_SWING&&!w.isRanged&&!unarmed(w)&&a.heldWeaponHands?.[w.id]===2&&ownsPublishedFeat(a,FURIOUS_FOCUS)?1:v?.attacks??1;
/** The flat check a Strike needs once the variant's aim is taken into account. */
export function variantFlatCheckDC(id:string,state:string,dc:number):number{
 const ignores=strikeVariant(id)?.ignores;
 return state==='concealed'&&ignores?.concealed?0:state==='hidden'&&dc>5&&ignores?.hiddenDC?ignores.hiddenDC:dc;
}
/** Reach beyond the weapon's own for this Strike. */
export const variantExtraReachFt=(id:string,attacker:Combatant,weapon:WeaponAttack)=>{const v=strikeVariant(id);return Math.max(v?.extraReachFt??0,v?.reachFt?v.reachFt-meleeReachFt(attacker,weapon):0);};
export const variantFixedRange=(id:string)=>strikeVariant(id)?.fixedRangedFt;
export function variantRangedWeapon(id:string,w:WeaponAttack):WeaponAttack{
 return variantFixedRange(id)?{...w,isRanged:true,attackAttribute:w.attackAttribute??'str',rangeIncrementFt:undefined}:w;
}
export const variantIgnoresLesserCover=(id:string)=>strikeVariant(id)?.ignores?.lesserCover===true;
/** Every version of the Strike a feat's button offers. */
export const strikeVariantsOf=(feat:{name:string;combatActionKey?:string;publishedFeatSourceId?:string})=>
 STRIKE_VARIANTS.filter(v=>v.boardKey!==undefined&&v.boardKey===feat.combatActionKey||v.source.id===(feat.publishedFeatSourceId??programOfOldFeat(feat.name)));
export function strikeVariantIssue(id:string,attacker:Combatant,target:Combatant,weapon:WeaponAttack,mode:string,turnOwnerId:string|undefined,paid=false,clock?:DurationClockContext):string|undefined{
 const v=strikeVariant(id);
 if(!v)return;
 if(v.immunizes&&(clock?.nowSeconds===undefined||sourceImmunityBlocks(target,v.source.id,attacker.id,clock)))return v.source.name+' needs a target that is not immune to it';
 if(v.recalls&&attacker.combatAssessmentOffer)return v.source.name+' has to wait for the Recall Knowledge you were just offered';
 if(mode!=='ordinary'||!actsOnOwnerTurn(attacker,turnOwnerId))return v.source.name+' is an action on your own turn';
 if(v.flourish&&attacker.flourishUsed)return 'Flourish already used this turn';
 if(v.traits.includes('press')&&attacker.attacksThisTurn<1)return v.source.name+' needs an earlier attack this turn';
 if(v.everySeconds&&!absoluteActionReady(attacker.daily,v.source.id,clock?.nowSeconds,v.everySeconds))return v.source.name+' was already used in the last '+v.everySeconds/60+' minutes';
 if(v.unstable&&!unstableReady(attacker))return 'Your innovation cannot take an unstable action now';
 if(v.oncePerTurn&&attacker.turnSourceUses?.includes(v.source.id))return v.source.name+' was already used this round';
 // Paying for this Strike moved the record of the action before it.
 return v.issue(paid?{...attacker,lastActionStrike:attacker.strikeBeforeThisAction}:attacker,target,weapon);
}
export const strikeVariantDefinitions:readonly ActionDefinition[]=STRIKE_VARIANTS.map(v=>({id:v.id,source:v.source,automation:'automated',
 traits:{action:v.traits.map(id=>({id}))},costs:[{id:v.id+':action',resource:'actions',amount:v.cost}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:v.id+':resolve',type:'strike.resolve',data:{}},...(v.unstable?[{id:v.id+':unstable',type:UNSTABLE_EFFECT,data:{}}]:[])]}));
export function strikeVariantRequest(id:string,actorId:string,actionId:string,targetId:string,weaponId:string,sharedAllyId?:string,expendSlot?:string,thrallIds?:readonly string[]):ActionRequest{
 return {id,actorId,actionId,targetIds:[targetId],choices:{weaponId,...(sharedAllyId?{sharedAllyId}:{}),...(expendSlot?{expendSlot}:{}),...(thrallIds?.length?{thrallIds:[...thrallIds]}:{})}};
}
const magicTraits=['magical','arcane','divine','occult','primal'];
/** What the Strike's own traits make of its damage: magical, and holy or unholy with a sanctified wielder. */
export function actionTraitSource(source:DamageSourceContext|undefined,attacker:Combatant,traits:readonly string[]=[]):DamageSourceContext|undefined{
 const own=attacker.traits?.map(t=>t.toLowerCase())??[],kinds=(['holy','unholy'] as const).filter(k=>traits.includes(k)||traits.includes('sanctified')&&own.includes(k));
 const magical=traits.some(t=>magicTraits.includes(t)),sanctification=kinds.length===1&&!source?.sanctification?kinds[0]:undefined;
 return magical||sanctification?{...source,...(magical?{magical:true}:{}),...(sanctification?{sanctification}:{})}:source;
}
/** Merge a variant's damage contributions into the activity's. */
/** Extra damage from what was activated for this Strike, on top of any before it. */
export function withActivatedDamage(base:StrikeDamageContributions|undefined,extra:NonNullable<StrikeDamageContributions['activatedDamage']>):StrikeDamageContributions|undefined{
 return extra.length?{...base,activatedDamage:[...base?.activatedDamage??[],...extra]}:base;
}
export function withVariantDamage(base:StrikeDamageContributions|undefined,extra:StrikeDamageContributions|undefined):StrikeDamageContributions|undefined{
 if(!extra)return base;
 const damageModifiers=[...base?.damageModifiers??[],...extra.damageModifiers??[]],activatedDamage=[...base?.activatedDamage??[],...extra.activatedDamage??[]];
 return {...base,...extra,...(damageModifiers.length?{damageModifiers}:{}),...(activatedDamage.length?{activatedDamage}:{}),diceOverrides:[...base?.diceOverrides??[],...extra.diceOverrides??[]],
  ...(base?.baseDamageAdjustment!==undefined||extra.baseDamageAdjustment!==undefined?{baseDamageAdjustment:(base?.baseDamageAdjustment??0)+(extra.baseDamageAdjustment??0)}:{})};
}
