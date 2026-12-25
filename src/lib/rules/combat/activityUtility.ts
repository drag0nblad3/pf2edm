import type {Combatant,EnemyAbility,SaveKey,SpellSaveOutcome,SpellSaveOutcomes,WeaponAttack} from '../../../types/pf2e';
import {rollFormula} from '../../pf2eRules';
import {hasCondition} from './conditionState';
import {getEffectiveFactsForEnemy,type EnemyBattleMemory} from './enemyBattleMemory';
import {enemyAIProfile,type EnemyDifficulty} from './enemyCognition';
import {effectiveTacticalWeights,inferSaveVulnerabilityScore} from './enemyTacticalAppraisal';
import {creatureDistanceFt,withinCreatureReach} from './gridGeometry';
import {meleeReachFt} from './sizeEffects';

/** What an activity is worth to the creature using it, read from the effect it
 * publishes. One unit is the average damage of the creature's own best Strike,
 * so breaths, spells, conditions and Strikes compare on one scale.
 *
 * A creature knows its own numbers. Of its foes it knows only what it has seen
 * (`EnemyBattleMemory`), never their saves, Armor Class or Hit Points. */
export interface ActivityEffect {
 save?:SaveKey;
 damage:readonly {formula:string;type:string}[];
 /** One table for each result a random activity can have; usually one. */
 outcomes:readonly SpellSaveOutcomes[];
 /** A poison or disease met by whoever fails the save. */
 exposure?:boolean;
 /** Smoke or rough ground stays behind. */
 leaves?:boolean;
}
export interface Knowledge {memory?:EnemyBattleMemory;difficulty?:EnemyDifficulty;round?:number}

const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const average=(formula:string)=>rollFormula(formula,sides=>(sides+1)/2).total;
const lower=(s:string|undefined)=>(s??'').toLowerCase();

/** Share of a Strike's damage that a typical foe of the same level takes, a
 * critical hit counting twice, by how many attacks came before. */
const strikeOdds={agile:[.7,.45,.3],other:[.7,.4,.2]} as const;
export const strikeLands=(weapon:Pick<WeaponAttack,'traits'>,attacks:number)=>
 strikeOdds[weapon.traits?.some(t=>lower(t)==='agile')?'agile':'other'][Math.min(2,Math.max(0,attacks))];

// The components, when stated, already include the weapon's own dice.
const weaponDamage=(w:WeaponAttack)=>w.damageComponents?.length?w.damageComponents.reduce((sum,c)=>sum+average(c.formula),0):w.damageDice*(w.damageDie+1)/2+w.damageBonus;
/** The unit: a creature without a Strike uses what its level would deal. */
export const strikeUnit=(actor:Pick<Combatant,'weapons'|'level'>)=>Math.max(1,...actor.weapons.map(weaponDamage).filter(Number.isFinite),...(actor.weapons.length?[]:[4+2*Math.max(0,actor.level)]));
/** One unit on the turn planner's scale, where a first Strike scores 14. */
export const STRIKE_SCORE=20;
/** Expected worth of one Strike after `attacks` others this turn. */
export const strikeWorth=(actor:Combatant,w:WeaponAttack,attacks:number)=>weaponDamage(w)/strikeUnit(actor)*strikeLands(w,attacks);

/** Worth of one point (or of having it at all) for as long as it matters. */
const lasting:Readonly<Record<string,number>>={Slowed:.6,Blinded:.7,Dazzled:.25,Confused:.8,Paralyzed:1.5,Drowning:1.2,Immobilized:.4,Fleeing:.9,Restrained:.8,Grabbed:.5,Unconscious:1.5,Petrified:1.5,Controlled:1.5,Charmed:.7,Fascinated:.4,'Off-Guard':.3,Deafened:.1};
const once:Readonly<Record<string,number>>={Frightened:.45,Sickened:.55,Stupefied:.25,Clumsy:.4,Enfeebled:.3,Drained:.5,Doomed:.3,Stunned:.7,Prone:.6};
const valued=new Set(['Slowed','Frightened','Sickened','Stupefied','Clumsy','Enfeebled','Drained','Doomed','Stunned']);
function conditionWorth(target:Combatant,c:SpellSaveOutcome['conditions'][number]):number{
 const own=target.conditions.find(x=>x.name===c.name),points=valued.has(c.name)?Math.max(0,(c.value??1)-(own?own.value??1:0)):own?0:1;
 const rounds=Math.min(3,Math.max(1,c.durationRounds??2));
 return points*(lasting[c.name]!==undefined?lasting[c.name]*rounds:once[c.name]??.1);
}

/** Chance of each degree when a foe must roll `needed` on the die. */
export function saveOdds(needed:number):Record<typeof degrees[number],number>{
 const odds={criticalFailure:0,failure:0,success:0,criticalSuccess:0};
 for(let roll=1;roll<=20;roll++){
  let i=roll>=needed+10?3:roll>=needed?2:roll>needed-10?1:0;
  if(roll===20)i=Math.min(3,i+1);
  if(roll===1)i=Math.max(0,i-1);
  odds[degrees[i]]+=.05;
 }
 return odds;
}
const responses:Readonly<Record<string,number>>={weak:1.3,resisted:.6,immune:0};

/** Expected worth of one effect against one creature. An ally's immunities are
 * known; a foe's only once witnessed. */
export function effectWorth(actor:Combatant,target:Combatant,effect:ActivityEffect,known:Knowledge={}):number{
 const profile=enemyAIProfile(actor,known.difficulty),weights=effectiveTacticalWeights(profile,known.memory,actor.id,known.round),ally=target.side===actor.side;
 const facts=known.memory&&!ally&&weights.tier!=='mindless'?getEffectiveFactsForEnemy(known.memory,actor.id,target):undefined;
 const through=(type:string)=>ally?target.immunities?.some(i=>lower(i)===lower(type))?0:1:responses[facts?.damageResponses[lower(type)]??'']??1;
 const unit=strikeUnit(actor),damage=effect.damage.reduce((sum,d)=>sum+average(d.formula)*through(d.type),0)/unit;
 const vulnerable=facts&&effect.save?inferSaveVulnerabilityScore(facts,effect.save,weights):0;
 const odds=effect.save?saveOdds(11+Math.max(-5,Math.min(5,Math.round(vulnerable*1.5)))):undefined;
 let worth=effect.leaves&&!ally?.1:0;
 for(const table of effect.outcomes)for(const degree of degrees){
  const o=table[degree],persistent=(o.persistent??[]).reduce((sum,p)=>sum+average(p.formula)*through(p.type)*2,0)/unit;
  worth+=(odds?odds[degree]:degree==='failure'?1:0)/effect.outcomes.length*(damage*o.damageMultiplier+persistent+
   o.conditions.reduce((sum,c)=>sum+conditionWorth(target,c),0)+(o.forcedMovement?.1:0)+(effect.exposure&&degree.endsWith('ailure')?.5:0));
 }
 return worth;
}
/** Harm to an ally counts half again as much as the same harm to a foe. */
export const areaWorth=(actor:Combatant,targets:readonly Combatant[],effect:ActivityEffect,known?:Knowledge)=>
 targets.reduce((sum,t)=>sum+effectWorth(actor,t,effect,known)*(t.side===actor.side?-1.5:1),0);

/** Worth of spending `actions` on Strikes alone, with a Stride first when no
 * foe is in reach. `series` is a Strike activity it could use instead. */
export function strikesWorth(actor:Combatant,foes:readonly Combatant[],actions:number,known:Knowledge={},series?:{cost:number;worth:number;attacks:number}):number{
 const limit=enemyAIProfile(actor,known.difficulty).attackLimit,ready=actor.weapons.filter(w=>w.loaded!==false);
 const reaches=(w:WeaponAttack,extra=0)=>foes.some(f=>w.isRanged?creatureDistanceFt(actor,f)<=(w.rangeIncrementFt??0)*2:extra?creatureDistanceFt(actor,f)<=meleeReachFt(actor,w)+extra:withinCreatureReach(actor,f,meleeReachFt(actor,w)));
 const best=(weapons:readonly WeaponAttack[],n:number,attacks:number)=>{
  let sum=0;
  for(let i=0;i<n&&attacks+i<limit;i++)sum+=Math.max(0,...weapons.map(w=>strikeWorth(actor,w,attacks+i)));
  return sum;
 };
 const near=ready.filter(w=>reaches(w)),still=hasCondition(actor,'Grabbed')||hasCondition(actor,'Immobilized')||hasCondition(actor,'Restrained');
 const plain=near.length?best(near,actions,actor.attacksThisTurn):actions>1&&!still&&actor.speedFt>0?best(ready.filter(w=>!w.isRanged&&reaches(w,actor.speedFt)),actions-1,actor.attacksThisTurn):0;
 return series&&series.cost<=actions?Math.max(plain,series.worth+best(near,actions-series.cost,actor.attacksThisTurn+series.attacks)):plain;
}

/** The effect a campaign creature's own ability record states, if it states
 * one. A plain damaging save is a basic save; a plain condition needs a failed
 * one. */
export function abilityEffect(ability:EnemyAbility):ActivityEffect|undefined{
 const spell=ability.spell,save=ability.saveType??spell?.saveType,formula=ability.damageFormula??spell?.damageFormula,type=ability.damageType??spell?.damageType??'untyped';
 const condition=ability.conditionApplied??spell?.conditionApplied,explicit=ability.saveOutcomes??spell?.saveOutcomes;
 const damage=!ability.damageFormula&&spell?.damageComponents?.length?spell.damageComponents:formula?[{formula,type}]:[];
 if(!damage.length&&!condition&&!explicit)return;
 const conditions=condition?[condition as SpellSaveOutcome['conditions'][number]]:[],row=(damageMultiplier:SpellSaveOutcome['damageMultiplier'],failed:boolean):SpellSaveOutcome=>({damageMultiplier,conditions:failed?conditions:[],...(failed&&ability.persistentDamage?{persistent:[ability.persistentDamage]}:{})});
 return {save,damage,outcomes:[explicit??{criticalSuccess:row(0,false),success:row(.5,false),failure:row(1,true),criticalFailure:row(2,true)}]};
}
