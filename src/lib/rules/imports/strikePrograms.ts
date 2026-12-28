import type {Combatant,ConditionInstance,DegreeOfSuccess,SaveKey,WeaponAttack} from '../../../types/pf2e';
import type {CompiledEntry} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import type {StrikeVariant} from '../integration/strikeVariants';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';
import {availableHands} from '../../playerEquipmentRules';
import {rangerPreyActive} from '../../playerRules';
import {canonicalFeatName} from '../../compendium/featFiltering';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {observationalAssessmentBonus} from '../integration/classFeatsL4NonCoreMartial';
import {COMBAT_ASSESSMENT_IMMUNITY,ownsSourceImmunity} from '../integration/combatSourceImmunity';
import {withinManeuverSize,type StrikeMove} from '../integration/strikeFeatEligibility';
import {strikeProgramEntries} from './compiledEntries';
import {ownsPublishedFeat} from './ownedRuleAdmission';

/** Plays an authored Strike program (authored-programs.json) on the ordinary
 * native Strike. A program is made of these steps and nothing else:
 *  strike.resolve      the Strike, with the weapon and state it requires
 *  damage.weapon-dice  more of the weapon's own dice on a hit, by level
 *  damage.dice         dice of a damage type on a hit, by level
 *  thralls.spend       the thralls chosen for it are destroyed on a hit, each for dice of damage, and that damage heals
 *  save.condition      a save by the target, once it has taken damage, against a condition
 *  damage.bonus        a bonus to damage counted from the fight so far
 *  condition.apply     a condition on the target
 *  target.move         the hit target is shoved, pulled or repositioned
 *  knowledge.recall    a free Recall Knowledge about the target
 *  immunity.temporary  the target is then immune to the feat for a time, hit or miss
 *  penalty.uncounted   it does not count toward the multiple attack penalty
 * Every step but the first names the degrees it happens on. Cost, traits, press
 * and flourish come from the published record. */
interface ConditionStep {name:ConditionInstance['name'];value?:number;ifDamaged?:true;heldBy?:'free-hand';within?:'hand-reach';nextAttackBonus?:number;onLegs?:true;until?:keyof typeof ends}
type Brackets=readonly {start:number;value:number}[];

const requirements:Record<string,(a:Combatant,t:Combatant)=>string|undefined>={
 'free-hand':a=>(a.heldWeaponHands!==undefined||a.freeHands!==undefined)&&availableHands(a)>=1?undefined:'needs a free hand',
 'saw-it-harm-an-ally':(a,t)=>a.witnessedHarmBy?.includes(t.id)?undefined:'needs an enemy you saw hurt an ally since your last turn',
 'hunted-prey':(a,t)=>rangerPreyActive(a,t.id)?undefined:'needs your hunted prey',
 'target-in-hand-reach':(a,t)=>withinCreatureReach(a,t,meleeReachFt(a))?undefined:'needs a target within reach of your free hand',
};
const has=(w:WeaponAttack,trait:string)=>w.traits.some(t=>t.trim().toLowerCase()===trait);
const weapons:Record<string,(w:WeaponAttack,a:Combatant)=>boolean>={
 'melee':w=>!w.isRanged,
 'melee unarmed':w=>!w.isRanged&&has(w,'unarmed'),
 'melee weapon':w=>!w.isRanged&&!has(w,'unarmed'),
 'two-handed melee':(w,a)=>!w.isRanged&&a.heldWeaponHands?.[w.id]===2,
 'melee finesse or polearm':w=>!w.isRanged&&(has(w,'finesse')||w.group==='polearm'),
 'melee flail':w=>!w.isRanged&&w.group==='flail',
 'ranged':w=>w.isRanged,
 'ranged weapon':w=>w.isRanged&&!has(w,'unarmed'),
};
/** Counted from the attacker's own turn, on which every program is played. */
const ends={
 'end-of-turn':{durationRounds:1,expiresAt:'end'},
 'start-of-next-turn':{durationRounds:1,expiresAt:'start'},
 'end-of-next-turn':{durationRounds:2,expiresAt:'end'},
} as const;
/** Saved sheets from before feats carried a published ID are known by name, old names included. */
const at=(brackets:Brackets,level:number)=>brackets.reduce((n,b)=>level>=b.start?b.value:n,0);
const known=(name:string,feat:string)=>canonicalFeatName(feat)===name.toLowerCase();
export const ownsFeatProgram=(a:Combatant,id:string,name:string,traits:readonly string[])=>ownsPublishedFeat(a,id)||traits.some(t=>ownsAncestryFeat(a,t,name))||a.side==='pc'&&!a.masterCombatantId&&
 !!a.feats?.some(f=>f.category!=='Ancestry'&&(f.publishedFeatSourceId??id)===id&&known(name,f.name)&&f.level<=a.level);

/** What a damage bonus counts. */
const counted:Record<string,(a:Combatant,t:Combatant)=>number>={
 'others-who-hurt-it-since-its-turn':(a,t)=>new Set((t.damageSourceIdsSinceTurnEnd??[]).filter(id=>id!==a.id)).size,
};
/** A penalty to land Speed needs legs, or something like them, to act on. */
const onLegs=(t:Combatant)=>t.speedFt>0&&!t.traits?.some(x=>['incorporeal','ooze'].includes(x.trim().toLowerCase()));

function condition(c:ConditionStep,a:Combatant):ConditionInstance{
 return {name:c.name,...(c.value?{value:c.value}:{}),...(c.nextAttackBonus?{nextAttack:{bonus:c.nextAttackBonus}}:{}),
  ...(c.heldBy?{combatGrabHold:true}:{}),...(c.heldBy||c.within?{endsOutsideSourceHandReach:true as const}:{}),
  ...(c.until==='end-of-turn'?{fighterPressOffGuard:true}:{}),...(c.until?{sourceId:a.id,expiresOnId:a.id,...ends[c.until]}:{})};
}
export function strikeProgram(entry:CompiledEntry):StrikeVariant{
 const [action]=entry.actions,[strike,...steps]=action.effects,name=action.source.name,traits=(action.traits.action??[]).map(t=>t.id);
 const on=(type:string,degree:DegreeOfSuccess)=>steps.filter(s=>s.type===type&&s.when?.outcomes.includes(degree)).map(s=>s.data);
 const conditions=(degree:DegreeOfSuccess)=>on('condition.apply',degree) as unknown as ConditionStep[];
 const moves=on('target.move','success')[0]?.how as StrikeMove|undefined,dice=on('damage.weapon-dice','success')[0]?.brackets as Brackets|undefined;
 const extra=on('damage.dice','success')[0] as {type:string;sides:number;brackets:Brackets}|undefined,thralls=on('thralls.spend','success')[0] as {type:string;sides:number;rangeFt:number;brackets:Brackets;heals?:true}|undefined,save=on('save.condition','success')[0] as {save:SaveKey;name:ConditionInstance['name'];failure:number;criticalFailure:number}|undefined;
 const bonus=on('damage.bonus','success')[0] as {type:NumericModifier['type'];per:string;max:number}|undefined,immunizes=steps.some(s=>s.type==='immunity.temporary');
 const aim=strike.data.attackBonus as {type:NumericModifier['type'];value:number}|undefined,ignores=(strike.data.ignores??[]) as string[];
 const weapon=strike.data.weapon as string|undefined,holds=conditions('success').some(c=>c.heldBy);
 return {id:entry.sourceId,source:action.source,cost:Number(action.costs[0].amount) as 1|2,traits:['attack',...traits],flourish:traits.includes('flourish'),
  issue:(a,t,w)=>{
   const why=(weapon&&!weapons[weapon](w,a)?'is a '+weapon+' Strike':undefined)??
    ((strike.data.requires??[]) as string[]).map(r=>requirements[r](a,t)).find(Boolean)??
    (holds&&t.conditions.some(c=>c.name==='Grabbed'||c.name==='Restrained')?'needs a target that nothing holds yet':undefined);
   return !(immunizes?ownsSourceImmunity(a,entry.sourceId):ownsFeatProgram(a,entry.sourceId,name,traits))?'Acquired '+name+' required':why&&name+' '+why;
  },
  ...(strike.data.attacks===2?{attacks:2 as const}:{}),...(strike.data.extraReachFt?{extraReachFt:Number(strike.data.extraReachFt)}:{}),
  ...(moves?{moves}:{}),...(on('penalty.uncounted','failure').length?{uncountedOnFailure:true as const}:{}),
  ...(aim?{attackModifiers:()=>[{source:name,...aim}]}:{}),...(ignores.length?{ignores:{...(ignores.includes('concealed')?{concealed:true as const}:{}),...(ignores.includes('lesser-cover')?{lesserCover:true as const}:{})}}:{}),
  ...(immunizes?{immunizes:true as const}:{}),
  ...(strike.data.noDamage?{noDamage:true as const}:{}),...(strike.data.everySeconds?{everySeconds:Number(strike.data.everySeconds)}:{}),
  ...(strike.data.oncePerTurn?{oncePerTurn:true as const}:{}),...(thralls?{spendsThralls:{rangeFt:thralls.rangeFt,type:thralls.type,sides:thralls.sides,...(thralls.heals?{heals:true as const}:{}),most:(a:Combatant)=>at(thralls.brackets,a.level)}}:{}),
  ...(save?{saveOnDamage:{save:save.save,failure:{name:save.name,value:save.failure},criticalFailure:{name:save.name,value:save.criticalFailure}}}:{}),
  ...(dice||bonus||extra?{damage:(a,_w,t)=>({...(dice?{extraDice:at(dice,a.level)}:{}),...(extra?{activatedDamage:[{category:'ordinary' as const,damageType:extra.type,formula:at(extra.brackets,a.level)+'d'+extra.sides}]}:{}),...(bonus?{damageModifiers:[{source:name,type:bonus.type,value:Math.min(bonus.max,counted[bonus.per](a,t))}]}:{})})}:{}),
  // What a hit does to a creature it can move, it does only to one of that size.
  outcomeConditions:(a,t,degree)=>moves&&degree!=='failure'&&!withinManeuverSize(moves,a,t)?[]:
   conditions(degree).filter(c=>!c.ifDamaged&&(!c.onLegs||onLegs(t))).map(c=>({recipient:'target',condition:condition(c,a)})),
  onDamage:(a,critical)=>conditions(critical?'criticalSuccess':'success').filter(c=>c.ifDamaged).map(c=>condition(c,a)),
  ...(on('knowledge.recall','success').length?{recalls:(a,targetId,critical)=>Number(on('knowledge.recall',critical?'criticalSuccess':'success')[0]?.bonus??0)+(entry.sourceId===COMBAT_ASSESSMENT_IMMUNITY?observationalAssessmentBonus(a,targetId):0)}:{})};
}
export const STRIKE_PROGRAMS:readonly StrikeVariant[]=strikeProgramEntries.map(strikeProgram);
/** The program of a feat saved without a published ID. */
export const programOfOldFeat=(feat:string)=>STRIKE_PROGRAMS.find(v=>known(v.source.name,feat))?.id;
/** Lunge's reach also serves the maneuvers of the weapon it is made with (ordinaryAthleticsActions). */
export const LUNGE='feats:rTkr1EqpAN6YtnAh';
export const strikeProgramReady=(id:string,a:Combatant,t:Combatant,w:WeaponAttack)=>!a.finisherUsed&&!STRIKE_PROGRAMS.find(v=>v.id===id)!.issue(a,t,w);
