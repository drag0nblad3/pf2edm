import type {Combatant,ConditionInstance,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
import type {CompiledEntry} from '../core/contracts';
import type {StrikeVariant} from '../integration/strikeVariants';
import {availableHands} from '../../playerEquipmentRules';
import {canonicalFeatName} from '../../compendium/featFiltering';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {withinManeuverSize,type StrikeMove} from '../integration/strikeFeatEligibility';
import {strikeProgramEntries} from './compiledEntries';
import {ownsPublishedFeat} from './ownedRuleAdmission';

/** Plays an authored Strike program (authored-programs.json) on the ordinary
 * native Strike. A program is made of these steps and nothing else:
 *  strike.resolve      the Strike, with the weapon and state it requires
 *  damage.weapon-dice  more of the weapon's own dice on a hit, by level
 *  condition.apply     a condition on the target
 *  target.move         the hit target is shoved, pulled or repositioned
 *  knowledge.recall    a free Recall Knowledge about the target
 *  penalty.uncounted   it does not count toward the multiple attack penalty
 * Every step but the first names the degrees it happens on. Cost, traits, press
 * and flourish come from the published record. */
interface ConditionStep {name:ConditionInstance['name'];value?:number;ifDamaged?:true;heldBy?:'free-hand';within?:'hand-reach';nextAttackBonus?:number;until?:keyof typeof ends}
type Brackets=readonly {start:number;value:number}[];

const requirements:Record<string,(a:Combatant,t:Combatant)=>string|undefined>={
 'free-hand':a=>(a.heldWeaponHands!==undefined||a.freeHands!==undefined)&&availableHands(a)>=1?undefined:'needs a free hand',
 'target-in-hand-reach':(a,t)=>withinCreatureReach(a,t,meleeReachFt(a))?undefined:'needs a target within reach of your free hand',
};
const has=(w:WeaponAttack,trait:string)=>w.traits.some(t=>t.trim().toLowerCase()===trait);
const weapons:Record<string,(w:WeaponAttack,a:Combatant)=>boolean>={
 'melee':w=>!w.isRanged,
 'melee weapon':w=>!w.isRanged&&!has(w,'unarmed'),
 'two-handed melee':(w,a)=>!w.isRanged&&a.heldWeaponHands?.[w.id]===2,
 'melee finesse or polearm':w=>!w.isRanged&&(has(w,'finesse')||w.group==='polearm'),
 'ranged':w=>w.isRanged,
};
/** Counted from the attacker's own turn, on which every program is played. */
const ends={
 'end-of-turn':{durationRounds:1,expiresAt:'end'},
 'start-of-next-turn':{durationRounds:1,expiresAt:'start'},
 'end-of-next-turn':{durationRounds:2,expiresAt:'end'},
} as const;
/** Saved sheets from before feats carried a published ID are known by name, old names included. */
const known=(name:string,feat:string)=>canonicalFeatName(feat)===name.toLowerCase();
const owns=(a:Combatant,id:string,name:string)=>ownsPublishedFeat(a,id)||a.side==='pc'&&!a.masterCombatantId&&
 !!a.feats?.some(f=>(f.publishedFeatSourceId??id)===id&&known(name,f.name)&&f.level<=a.level);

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
 const weapon=strike.data.weapon as string|undefined,holds=conditions('success').some(c=>c.heldBy);
 return {id:entry.sourceId,source:action.source,cost:Number(action.costs[0].amount) as 1|2,traits:['attack',...traits],flourish:traits.includes('flourish'),
  issue:(a,t,w)=>{
   const why=(weapon&&!weapons[weapon](w,a)?'is a '+weapon+' Strike':undefined)??
    ((strike.data.requires??[]) as string[]).map(r=>requirements[r](a,t)).find(Boolean)??
    (holds&&t.conditions.some(c=>c.name==='Grabbed'||c.name==='Restrained')?'needs a target that nothing holds yet':undefined);
   return !owns(a,entry.sourceId,name)?'Acquired '+name+' required':why&&name+' '+why;
  },
  ...(strike.data.attacks===2?{attacks:2 as const}:{}),...(strike.data.extraReachFt?{extraReachFt:Number(strike.data.extraReachFt)}:{}),
  ...(moves?{moves}:{}),...(on('penalty.uncounted','failure').length?{uncountedOnFailure:true as const}:{}),
  ...(dice?{damage:a=>({extraDice:dice.reduce((n,b)=>a.level>=b.start?b.value:n,0)})}:{}),
  // What a hit does to a creature it can move, it does only to one of that size.
  outcomeConditions:(a,t,degree)=>moves&&degree!=='failure'&&!withinManeuverSize(moves,a,t)?[]:
   conditions(degree).filter(c=>!c.ifDamaged).map(c=>({recipient:'target',condition:condition(c,a)})),
  onDamage:(a,critical)=>conditions(critical?'criticalSuccess':'success').filter(c=>c.ifDamaged).map(c=>condition(c,a)),
  ...(on('knowledge.recall','success').length?{recalls:{criticalBonus:Number(on('knowledge.recall','criticalSuccess')[0]?.bonus??0)}}:{})};
}
export const STRIKE_PROGRAMS:readonly StrikeVariant[]=strikeProgramEntries.map(strikeProgram);
/** The program of a feat saved without a published ID. */
export const programOfOldFeat=(feat:string)=>STRIKE_PROGRAMS.find(v=>known(v.source.name,feat))?.id;
/** Lunge's reach also serves the maneuvers of the weapon it is made with (ordinaryAthleticsActions). */
export const LUNGE='feats:rTkr1EqpAN6YtnAh';
export const strikeProgramReady=(id:string,a:Combatant,t:Combatant,w:WeaponAttack)=>!a.finisherUsed&&!STRIKE_PROGRAMS.find(v=>v.id===id)!.issue(a,t,w);
