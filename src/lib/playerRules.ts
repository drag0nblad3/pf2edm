import {combatReactionEligible} from './rules/integration/combatReactionDebit';
import {inheritedResistance,resistanceActorOptions} from './rules/imports/inheritedResistance';
import { exploitChoices, personalAntithesisAmount, ammunitionThaumaturgy } from './rules/integration/thaumaturge';
import { bestialWeaponAvailable } from './rules/integration/bestialRage';
import { rogueRacketName } from './rules/integration/sneakAttack';
import { refreshScopedEffect, hasScopedEffect } from './rules/effects/sourceScopedEffects';
import { normalizeTraits, hasTrait } from './rules/traits/traitRegistry';
import { combatActionRestrictions } from './rules/integration/combatConditionProjection';
import { spendAction, recoverActions } from './rules/resolution/resources';
import type { ConditionEffect } from './rules/effects/conditions';
import type {Combatant, ConditionInstance, WeaponAttack, DamagePacket, DegreeOfSuccess, SkillKey} from '../types/pf2e';
import type {CastOption} from './spellcasting';
import {weaponUsageHands,weaponAttachedToShield} from './weaponEquipmentFacts';
export function eligibleSpellstrike(option:CastOption):boolean{
 const s=option.spell;
 return option.usable&&!s.manualOnly&&s.isSpellAttack===true&&s.targetType==='singleEnemy'&&!!s.damageFormula&&(s.actions===1||s.actions===2)&&option.kind!=='innate';
}
export function devisedForTarget(actor:Pick<Combatant,'devisedTargetId'|'devisedRoll'>,id:string):number|undefined{
 return actor.devisedTargetId===id&&typeof actor.devisedRoll==='number'?actor.devisedRoll:undefined;
}
/** Monastic Weaponry (feats:YW4FdWgzTwRFneFF): the generic unarmed
 * requirement of Flurry accepts melee monk weapons. Specific stance attack
 * requirements are intentionally not widened by this helper. */
export function monkFlurryWeaponEligible(actor:Pick<Combatant,'className'|'level'|'feats'>,weapon:WeaponAttack):boolean{
 if(weapon.isRanged)return false;
 const traits=weapon.traits.map(t=>t.trim().toLowerCase());
 return traits.includes('unarmed')||traits.includes('monk')&&actor.className?.trim().toLowerCase()==='monk'&&
  !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='monastic weaponry'&&f.level<=actor.level);
}
/** Dueling Parry, feats:n7nQQR940OvFbw7T. Requires explicit held inventory. */
export function duelingParryWeapon(actor:Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'weapons'|'conditions'>):WeaponAttack|undefined{
 if(!actor.heldWeaponHands||actor.shieldHeld||actor.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2))return;
 const held=Object.entries(actor.heldWeaponHands).filter(([,n])=>n!==0);
 if(held.length!==1||held[0][1]!==1)return;
 const weapon=actor.weapons.find(w=>w.id===held[0][0]);
 return weapon&&!weapon.isRanged&&weaponHands(weapon)===1?weapon:undefined;
}
export function duelingParryBonus(actor:Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'weapons'|'conditions'>):number{
 const weapon=duelingParryWeapon(actor);
 return weapon&&actor.conditions.some(c=>c.name==='Dueling Parry'&&c.weaponId===weapon.id)?2:0;
}
/** Twin Parry, feats:Y8LHfkzGyOhPlUou (fighter/ranger 4). Requires two melee
 * weapons, one in each hand, from explicit held inventory. */
export function twinParryWeapons(actor:Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'weapons'|'conditions'>):WeaponAttack[]|undefined{
 if(!actor.heldWeaponHands||actor.shieldHeld||actor.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2))return;
 const held=Object.entries(actor.heldWeaponHands).filter(([,n])=>n!==0);
 if(held.length!==2||held.some(([,n])=>n!==1))return;
 const weapons=held.map(([id])=>actor.weapons.find(w=>w.id===id));
 return weapons.every((w):w is WeaponAttack=>!!w&&!w.isRanged&&!w.traits.some(t=>/^unarmed$/i.test(t.trim())))?weapons:undefined;
}
/** +1 circumstance AC, +2 if either weapon has the parry trait; lost when the requirement lapses. */
export function twinParryBonus(actor:Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'weapons'|'conditions'>):number{
 const weapons=twinParryWeapons(actor);
 if(!weapons||!actor.conditions.some(c=>c.name==='Twin Parry'))return 0;
 return weapons.some(w=>w.traits.some(t=>/^parry$/i.test(t.trim())))?2:1;
}
/** Drop parry conditions whose held-weapon requirement no longer holds. */
export function withoutLapsedParries<C extends Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'weapons'|'conditions'>>(actor:C):C{
 const lapsed=(duelingParryBonus(actor)===0&&actor.conditions.some(c=>c.name==='Dueling Parry')?['Dueling Parry']:[]).concat(!twinParryWeapons(actor)&&actor.conditions.some(c=>c.name==='Twin Parry')?['Twin Parry']:[]);
 return lapsed.length?{...actor,conditions:actor.conditions.filter(c=>!lapsed.includes(c.name))}:actor;
}
/** Feat acquired at or below the actor's level, from any source (class feat or archetype). */
function ownsFeat(actor:Pick<Combatant,'side'|'level'|'feats'>,name:string):boolean{
 return actor.side==='pc'&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()===name&&f.level<=actor.level);
}
/** Dread Striker, feats:9SYnbjFgyucjhN5e (rogue 4): frightened creatures are off-guard to your attacks. */
export function dreadStrikerOffGuard(attacker:Pick<Combatant,'side'|'level'|'feats'>,targetFrightened:boolean):boolean{
 return targetFrightened&&ownsFeat(attacker,'dread striker');
}
export function canDualWield(w:WeaponAttack):boolean{
 return !w.isRanged&&weaponHands(w)===1&&!w.traits.some(t=>/unarmed/i.test(t));
}
export function lowerFrightened(conditions:ConditionInstance[]):ConditionInstance[]{
 return conditions.flatMap(c=>c.name!=='Frightened'?[c]:(c.value??1)>1?[{...c,value:(c.value??1)-1}]:[]);
}
export function guidanceBonus(conditions:ConditionInstance[],existingStatusBonus=0):number{
 return conditions.some(c=>c.name==='Guidance')&&conditions.some(c=>c.name==='Guidance Armed')?Math.max(0,1-existingStatusBonus):0;
}
export function consumeGuidance(conditions:ConditionInstance[]):ConditionInstance[]{
 if(!conditions.some(c=>c.name==='Guidance Armed')||!conditions.some(c=>c.name==='Guidance'))return conditions;
 return conditions.filter(c=>c.name!=='Guidance'&&c.name!=='Guidance Armed');
}
export function weaponPotency(w:WeaponAttack):number {
 return w.potency??Number(w.name.match(/^\+(\d+)\b/)?.[1]??0);
}
export function runicWeaponEligible(w:WeaponAttack):boolean{
 return !w.traits.some(t=>t.toLowerCase()==='unarmed')&&!/^(fist|unarmed attack)$/i.test(w.name);
}
export function effectiveRunicWeapon(w:WeaponAttack,rank:number):WeaponAttack{
 if(!runicWeaponEligible(w))return w;
 const potency=rank>=9?3:rank>=6?2:1, dice=potency+1, existing=weaponPotency(w);
 return {...w,potency:Math.max(existing,potency),attackBonus:w.attackBonus+Math.max(0,potency-existing),damageDice:Math.max(w.damageDice,dice)};
}

export type PlayerActionKind=string;
export function playerTurnActions(stunned:number,slowed:number,quickened:boolean,helpless=false){
 if(helpless)return {regular:0,quickened:false};
 const effects:ConditionEffect[]=[];
 const duration={kind:'until-removed'} as const;
 if(stunned>0)effects.push({id:'stunned',sourceId:'legacy:stunned',name:'stunned',value:stunned,duration});
 if(slowed>0)effects.push({id:'slowed',sourceId:'legacy:slowed',name:'slowed',value:slowed,duration});
 if(quickened)effects.push({id:'quickened',sourceId:'legacy:quickened',name:'quickened',extraActions:['stride','strike'],duration});
 const {pool}=recoverActions(effects);
 return {regular:pool.regular,quickened:pool.quickened===1};
}
/** Compatibility projection for the existing restricted Haste and Act Together
 * flags. Shared resource engine owns payment; no separate arithmetic. */
export function playerActionPayment(regular:number,quickened:boolean,tandem:boolean,cost:number,kind:PlayerActionKind='ordinary',allowed:readonly string[]|null=[]){
 if(!Number.isSafeInteger(cost)||cost<0||cost>3||!Number.isSafeInteger(regular)||regular<0)return null;
 const actionId=kind.startsWith('basic:')?kind.slice(6):kind;
 const useQuickened=cost===1&&quickened&&(allowed===null||(kind!=='ordinary'&&(allowed.includes(actionId)||allowed.includes(kind))));
 const useTandem=!useQuickened&&cost===1&&tandem;
 const extra=useQuickened||useTandem;
 const paid=spendAction({regular,quickened:extra?1:0,quickenedActions:extra?[kind]:[],reactionAvailable:false},kind,cost as 0|1|2|3);
 return paid.ok?{regularCost:regular-paid.pool.regular,useQuickened,useTandem}:null;
}
export function baneAffected(previous:readonly string[],results:readonly {id:string;failed:boolean}[]):string[]{
 return Array.from(new Set([...previous,...results.filter(r=>r.failed).map(r=>r.id)]));
}
export function withinSpellAura(radius:number,distance:number,blocked:boolean):boolean{return distance<=radius&&!blocked;}
export function forensicMedicine(actor:{className?:string;playerSubclass?:string;level:number}):boolean{
 return actor.className?.trim().toLowerCase()==='investigator'&&actor.playerSubclass?.trim().toLowerCase()==='forensic medicine';
}
export function forensicMedicineHealing(actor:{className?:string;playerSubclass?:string;level:number},healing:number):number{
 return healing>0&&forensicMedicine(actor)?healing+actor.level:healing;
}
export function medicineChoices(rank:number){return [{dc:15,bonus:0,rank:2},{dc:20,bonus:10,rank:4},{dc:30,bonus:30,rank:6},{dc:40,bonus:50,rank:8}].filter(t=>rank>=t.rank);}
export const magicShieldHardness=(level:number)=>5*Math.max(1,Math.ceil(Math.ceil(level/2)/2));
/** Double Slice allows precision on one Strike only. Keep the larger eligible contribution. */
export function combineStrikePackets(hits:readonly DamagePacket[][],precisionOnce=false):DamagePacket[]{
 const precision=hits.map(ps=>ps.reduce((sum,p)=>sum+(p.precision??0),0));
 const chosen=precision.indexOf(Math.max(...precision));
 return hits.flatMap((ps,i)=>ps.map(p=>precisionOnce&&i!==chosen?{...p,amount:p.amount-(p.precision??0),precision:0}:p)).filter(p=>p.amount>0);
}

export function playerClassFeatures(className:string):string[]{
 switch(className.trim().toLowerCase()){
  case 'champion':return ["Champion's Aura"];case 'barbarian':return ['Rage'];case 'ranger':return ['Hunt Prey'];case 'monk':return ['Flurry of Blows'];case 'magus':return ['Spellstrike'];case 'investigator':return ['Devise a Stratagem'];case 'swashbuckler':return ['Confident Finisher'];case 'thaumaturge':return ['Exploit Vulnerability'];case 'kineticist':return ['Elemental Blast'];default:return [];
 }
}
type InvestigatorWeaponActor=Partial<Pick<Combatant,'side'|'className'|'level'|'feats'|'heldWeaponHands'>>;
/** Player Core 2 Takedown Expert: an acquired feat extends attack stratagems
 * to club-group weapons actually wielded in one hand. Do not infer grip from
 * the weapon name or grant the benefit to an opaque imported hand state. */
export function investigatorWeapon(w:WeaponAttack,actor?:InvestigatorWeaponActor):boolean{
 const traits=w.traits.map(t=>t.trim().toLowerCase());
 return traits.includes('agile')||traits.includes('finesse')||(w.isRanged&&!traits.some(t=>/^thrown(?:$|[-\s])/.test(t)))||
   (actor?.side==='pc'&&actor.className?.trim().toLowerCase()==='investigator'&&typeof actor.level==='number'&&Number.isSafeInteger(actor.level)&&actor.level>=1&&
    w.group==='club'&&weaponHands(w)===1&&weaponAttackHands(w)===1&&actor.heldWeaponHands?.[w.id]===1&&
    !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='takedown expert'&&f.level>=1&&f.level<=actor.level!));
}
/** Player Core 2: only an eligible Strike against the chosen creature can substitute the die. */
export function devisedForStrike(actor:Pick<Combatant,'devisedTargetId'|'devisedRoll'|'stratagemMode'>&InvestigatorWeaponActor,targetId:string,weapon:WeaponAttack):number|undefined{
 if(actor.stratagemMode==='pending'||actor.stratagemMode==='skill'||!investigatorWeapon(weapon,actor))return undefined;
 return devisedForTarget(actor,targetId);
}
export function strategicDice(level:number){return 1+Math.floor((Math.max(1,level)-1)/4);}
export function stratagemAttributeDelta(actor:Pick<Combatant,'playerAttributes'|'className'|'stratagemUseInt'>&InvestigatorWeaponActor,weapon:WeaponAttack):number{
 const a=actor.playerAttributes;if(!a||actor.stratagemUseInt===false||actor.className?.toLowerCase()!=='investigator'||!investigatorWeapon(weapon,actor))return 0;
 const base=weapon.attackAttribute??(weapon.isRanged?'dex':weapon.traits.some(t=>t.toLowerCase()==='finesse')&&a.dex>a.str?'dex':'str');return a.int-a[base];
}
/** Mastermind racket, class-features:RyOkmu0W9svavuAB. Independent owner/target
 * clocks mean a shorter later success never truncates an earlier critical success. */
const mastermindSource='class-features:RyOkmu0W9svavuAB';
const mastermindActive=(actor:Combatant)=>actor.side==='pc'&&actor.level>=1&&actor.className?.trim().toLowerCase()==='rogue'&&rogueRacketName(actor.playerSubclass)==='mastermind';
const mastermindScope=(actor:Combatant,targetId:string,critical:boolean)=>({ownerId:actor.id,targetId,sourceId:mastermindSource,option:critical?'mastermind-critical':'mastermind-success'});
export function recordMastermindIdentification(actor:Combatant,targetId:string,degree:DegreeOfSuccess|undefined):Combatant{
 if(!mastermindActive(actor)||actor.id===targetId||(degree!=='success'&&degree!=='criticalSuccess'))return actor;
 const critical=degree==='criticalSuccess';
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],mastermindScope(actor,targetId,critical),{kind:'turns',actorId:actor.id,boundary:'start',remaining:critical?10:1})};
}
/** Hunt Prey ownership is either the ranger or a linked animal companion
 * explicitly granted the prey and edge by that ranger's class feat. */
export function rangerPreyActive(actor:Combatant,targetId:string|undefined):boolean{
 return !!targetId&&actor.side==='pc'&&actor.huntedPreyId===targetId&&
  (actor.className?.trim().toLowerCase()==='ranger'||!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='hunt prey')|| // Ranger/Bounty Hunter Dedication
   actor.companionKind==='animal_companion'&&!!actor.masterCombatantId&&!!actor.rangerEdge);
}
export function designateRangerPrey(state:readonly Combatant[],ownerId:string,targetId:string):Combatant[]{
 const owner=state.find(c=>c.id===ownerId),target=state.find(c=>c.id===targetId);
 if(!owner||owner.side!=='pc'||owner.className?.trim().toLowerCase()!=='ranger'||!target||target.side!=='enemy'||target.defeated)return [...state];
 const share=owner.feats?.some(f=>f.category==='Class'&&/^animal companion(?: \(ranger\))?$/i.test(f.name.trim())&&f.level<=owner.level);
 return state.map(c=>c.id===owner.id?{...c,huntedPreyId:target.id}:
  c.side==='pc'&&c.masterCombatantId===owner.id&&c.companionKind==='animal_companion'?
   {...c,huntedPreyId:share?target.id:undefined,rangerEdge:share?owner.rangerEdge:undefined}:c);
}
/** Monster Hunter is an acquired ranger class feat, not a generic Hunt Prey benefit. */
export function hasRangerMonsterHunter(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.className?.trim().toLowerCase()==='ranger'&&actor.level>=1&&
  !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='monster hunter'&&f.level<=actor.level);
}
export function hasRangerMonsterWarden(actor:Combatant):boolean{
 return hasRangerMonsterHunter(actor)&&actor.level>=2&&
  !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='monster warden'&&f.level<=actor.level);
}
/** Outwit edge, class-features:NBHyoTrI8q62uDsU; the observed opponent must be the current prey. */
export function outwitAgainst(actor:Combatant,targetId:string|undefined):boolean{
 return actor.rangerEdge==='outwit'&&rangerPreyActive(actor,targetId);
}
export function outwitSkillBonus(actor:Combatant,targetId:string|undefined,skill:string,recall=false):number{
 return outwitAgainst(actor,targetId)&&(recall||['deception','intimidation','stealth'].includes(skill))?2:0;
}
export function mastermindOffGuard(actor:Combatant,targetId:string):boolean{
 return mastermindActive(actor)&&[false,true].some(critical=>hasScopedEffect(actor.sourceScopedEffects??[],mastermindScope(actor,targetId,critical)));
}
/** Scoundrel's extended Feint window. The owner's clock survives saves;
 * critical success is independently tracked so a later ordinary success
 * cannot shorten its all-melee-attacker benefit. */
const scoundrelFeintSource='native:rogue-scoundrel-feint';
const scoundrelActive=(actor:Combatant)=>actor.side==='pc'&&actor.level>=1&&actor.className?.trim().toLowerCase()==='rogue'&&rogueRacketName(actor.playerSubclass)==='scoundrel';
const scoundrelScope=(actor:Combatant,targetId:string,critical:boolean)=>({ownerId:actor.id,targetId,sourceId:scoundrelFeintSource,option:critical?'critical':'success'});
/** The free Step requires an actually wielded agile or finesse melee weapon,
 * not merely a carried weapon or a qualifying unarmed attack. Feint outcome
 * is deliberately irrelevant to this separate remaster racket benefit. */
export function scoundrelCanStepAfterFeint(actor:Combatant):boolean{
 return scoundrelActive(actor)&&!actor.defeated&&!!actor.heldWeaponHands&&actor.weapons.some(w=>!w.isRanged&&
  weaponHands(w)>0&&weaponReady(actor,w)&&(actor.heldWeaponHands?.[w.id]??0)>0&&
  w.traits.some(t=>/^(agile|finesse)$/i.test(t.trim()))&&!w.traits.some(t=>/^unarmed$/i.test(t.trim())));
}
export function recordScoundrelFeint(actor:Combatant,targetId:string,degree:DegreeOfSuccess):Combatant{
 if(!scoundrelActive(actor)||actor.id===targetId||(degree!=='success'&&degree!=='criticalSuccess'))return actor;
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],scoundrelScope(actor,targetId,degree==='criticalSuccess'),{kind:'turns',actorId:actor.id,boundary:'end',remaining:2})};
}
/** Distracting Feint shares the Scoundrel Feint's source-turn expiry. */
export function applyDistractingFeint(actor:Combatant,target:Combatant,degree:DegreeOfSuccess):Combatant{
 if(!scoundrelActive(actor)||!acquiredClassFeat(actor,'rogue','distracting feint',2)||actor.id===target.id||(degree!=='success'&&degree!=='criticalSuccess'))return target;
 const conditions=target.conditions.filter(c=>c.name!=='Distracting Feint'||c.sourceId!==actor.id);
 return {...target,conditions:[...conditions,{name:'Distracting Feint',checkModifiers:[{kind:'check',selector:'perception',type:'circumstance',value:-2},{kind:'check',selector:'reflex',type:'circumstance',value:-2}],sourceId:actor.id,expiresOnId:actor.id,expiresAt:'end',durationRounds:2}]};
}
export function scoundrelFeintOffGuard(targetId:string,attacker:Combatant,combatants:readonly Combatant[]):boolean{
 if(targetId===attacker.id)return false;
 return combatants.some(owner=>scoundrelActive(owner)&&(
  hasScopedEffect(owner.sourceScopedEffects??[],scoundrelScope(owner,targetId,true))||
  owner.id===attacker.id&&hasScopedEffect(owner.sourceScopedEffects??[],scoundrelScope(owner,targetId,false))));
}
export function swashbucklerPrecision(level:number,finisher=false){return 2+Math.floor((Math.max(1,level)-1)/4);}
type ClassFeatActor=Pick<Combatant,'side'|'className'|'level'|'feats'>;
function acquiredClassFeat(actor:ClassFeatActor,className:string,name:string,level:number){
 return actor.side==='pc'&&actor.className?.trim().toLowerCase()===className&&actor.level>=level&&
  !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()===name&&f.level<=actor.level);
}
const unbalancingScope=(actor:Combatant,targetId:string)=>({ownerId:actor.id,targetId,sourceId:'native:rogue-unbalancing-blow',option:'off-guard'});
const unbalancingAvailable=(actor:Combatant)=>acquiredClassFeat(actor,'rogue','unbalancing blow',2)&&rogueRacketName(actor.playerSubclass)==='thief';
export function recordUnbalancingBlow(actor:Combatant,targetId:string):Combatant{
 if(!unbalancingAvailable(actor)||actor.id===targetId)return actor;
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],unbalancingScope(actor,targetId),{kind:'turns',actorId:actor.id,boundary:'end',remaining:2})};
}
export function unbalancingBlowOffGuard(actor:Combatant,targetId:string):boolean{
 return unbalancingAvailable(actor)&&hasScopedEffect(actor.sourceScopedEffects??[],unbalancingScope(actor,targetId));
}
/** Brutal Beating's fear rider needs an acquired level-two class feat.
 * Known unrelated publication sources cannot activate it by name alone. */
export function brutalBeatingAvailable(actor:ClassFeatActor):boolean{
 return acquiredClassFeat(actor,'rogue','brutal beating',2)&&!!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='brutal beating'&&f.level<=actor.level&&(!f.sourceBook||['Pathfinder Player Core','Pathfinder Core Rulebook','Player Core','Core Rulebook'].includes(f.sourceBook)));
}
/** The active attack must be ranged; carrying a throwable melee weapon isn't enough. */
export function isThrownStrike(weapon:WeaponAttack):boolean{
 return weapon.isRanged&&weapon.traits.some(t=>/^thrown(?:(?:-|\s+)\d+(?:\s*(?:ft\.?|feet))?)?$/i.test(t.trim()));
}
/** feats:5pGMffGKkBTZKvjw (Raging Thrower), no effect on non-thrown ranged weapons. */
export function rageAppliesToWeapon(actor:ClassFeatActor,weapon:WeaponAttack):boolean{
 return !weapon.isRanged||isThrownStrike(weapon)&&acquiredClassFeat(actor,'barbarian','raging thrower',1);
}
/** feats:OiY0L3WvjwlQQ4iG (Strong Arm). A numeric thrown trait establishes the
 * unmodified increment; a differing explicit imported range stays authoritative. */
function baseStrikeRangeIncrement(actor:ClassFeatActor,weapon:WeaponAttack):number|undefined{
 const base=weapon.rangeIncrementFt;
 if(!isThrownStrike(weapon)||!acquiredClassFeat(actor,'rogue','strong arm',2))return base;
 const trait=weapon.traits.map(t=>t.trim().match(/^thrown(?:-|\s+)(\d+)(?:\s*(?:ft\.?|feet))?$/i)).find(Boolean);
 const explicit=trait?Number(trait[1]):undefined;
 return explicit!==undefined&&explicit>0&&base===explicit?base+10:base;
}
/** Strong Arm (rogue 2) then Far Shot (feats:r6dvGxru3FWNLVE2, ranger 4: double ranged weapons' range increments). */
export function strikeRangeIncrement(actor:ClassFeatActor,weapon:WeaponAttack):number|undefined{
 const range=baseStrikeRangeIncrement(actor,weapon);
 return range!==undefined&&weapon.isRanged&&ownsFeat(actor,'far shot')?range*2:range;
}
/** feats:qgNc5XwjsaWET0Op (Flying Blade); Precise Strike only on an actual
 * agile/finesse attack, and only within the first increment for thrown attacks. */
export function preciseStrikeWeaponEligible(actor:ClassFeatActor,weapon:WeaponAttack,distanceFt:number):boolean{
 if(actor.side!=='pc'||actor.className?.trim().toLowerCase()!=='swashbuckler'||!weapon.traits.some(t=>/^(agile|finesse)$/i.test(t.trim())))return false;
 if(!weapon.isRanged)return true;
 const increment=strikeRangeIncrement(actor,weapon);
 return isThrownStrike(weapon)&&acquiredClassFeat(actor,'swashbuckler','flying blade',1)&&
  typeof increment==='number'&&increment>0&&Number.isFinite(distanceFt)&&distanceFt>=0&&distanceFt<=increment;
}
export function panacheAfterBravado(conditions:ConditionInstance[],degree:DegreeOfSuccess,actorId:string):ConditionInstance[]{
 if(degree==='criticalFailure')return conditions;
 const existing=conditions.find(c=>c.name==='Panache');
 if(degree==='failure'&&existing&&!existing.durationRounds)return conditions;
 return [...conditions.filter(c=>c.name!=='Panache'),degree==='failure'?{name:'Panache',durationRounds:2,expiresAt:'end',expiresOnId:actorId}:{name:'Panache'}];
}
/** Player Core 2 style acquisition and Bravado action membership.
 * Keep action membership separate from execution: an unsupported skill action
 * must not grant panache merely because its name is recognized here. */
export const SWASHBUCKLER_STYLES = {
 braggart:{skill:'intimidation',actions:['demoralize']},
 fencer:{skill:'deception',actions:['feint','create-diversion']},
 gymnast:{skill:'athletics',actions:['grapple','reposition','shove','trip']},
 wit:{skill:'diplomacy',actions:['bon-mot'],feat:'Bon Mot'},
 battledancer:{skill:'performance',actions:['perform'],feat:'Fascinating Performance'},
 rascal:{skill:'thievery',actions:['dirty-trick'],feat:'Dirty Trick'},
} as const satisfies Record<string,{skill:SkillKey;actions:readonly string[];feat?:string}>;
export function swashbucklerStyle(style:string):{skill:SkillKey;actions:readonly string[];feat?:string}|undefined{
 const words:string[]=style.toLowerCase().match(/[a-z]+/g)??[];
 const keys=(Object.keys(SWASHBUCKLER_STYLES) as (keyof typeof SWASHBUCKLER_STYLES)[]).filter(key=>words.includes(key));
 return keys.length===1?SWASHBUCKLER_STYLES[keys[0]]:undefined;
}
export function swashbucklerStyleSkill(className:string,style:string):SkillKey[]{
 const skill=className.trim().toLowerCase()==='swashbuckler'?swashbucklerStyle(style)?.skill:undefined;
 return skill?[skill]:[];
}
export function styleBravado(style:string,kind:string):boolean{
 const action=kind.trim().toLowerCase().replace(/[ _]+/g,'-');
 return action==='tumble'||action==='tumble-through'||!!swashbucklerStyle(style)?.actions.includes(action);
}
/** Disarming Flair (Player Core 2): the existing Disarm check gains Bravado,
 * including the normal Stylish Combatant modifier and degree-based panache. */
export function swashbucklerBravado(actor:ClassFeatActor&Pick<Combatant,'playerSubclass'|'playerSpecials'>,kind:string):boolean{
 if(actor.side!=='pc'||actor.className?.trim().toLowerCase()!=='swashbuckler'&&!actor.feats?.some(f=>f.name.trim().toLowerCase()==='panache'))return false; // class, or Swashbuckler Dedication's Panache
 const action=kind.trim().toLowerCase().replace(/[ _]+/g,'-');
 return styleBravado([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '),action)||
  action==='disarm'&&acquiredClassFeat(actor,'swashbuckler','disarming flair',1);
}
/** Raise a Shield with a buckler changes only the circumstance AC bonus.
 * The caller owns the raised/held/broken shield legality checks. */
export function raisedShieldACBonus(actor:ClassFeatActor&Pick<Combatant,'shield'>):number{
 const shield=actor.shield;
 if(!shield)return 0;
 const elegant=acquiredClassFeat(actor,'swashbuckler','elegant buckler',1)||acquiredClassFeat(actor,'swashbuckler','buckler expertise',1);
 return elegant&&shield.acBonus===1&&shield.name.trim().toLowerCase()==='buckler'?2:shield.acBonus;
}
export function rangerPrecisionDice(level:number,hits:number):number{
 if(hits===0)return level>=19?3:level>=11?2:1;
 if(level>=19)return hits===1?2:hits===2?1:0;
 return level>=17&&hits===1?1:0;
}
export function furyRageDamage(level:number,agile:boolean,fury:boolean):number{
 const damage=fury?(level>=15?13:level>=7?7:3):2;return agile?Math.floor(damage/2):damage;
}
export function personalAntithesis(level:number){return personalAntithesisAmount(level);}
export function vulnerabilityChoices(...args:Parameters<typeof exploitChoices>){return exploitChoices(...args);}

export const blastElements={air:{die:6,range:60,types:['electricity','slashing']},earth:{die:8,range:30,types:['bludgeoning','piercing']},fire:{die:6,range:60,types:['fire']},metal:{die:8,range:30,types:['piercing','slashing']},water:{die:8,range:30,types:['bludgeoning','cold']},wood:{die:8,range:30,types:['bludgeoning','vitality']}} as const;
export type BlastElement=keyof typeof blastElements;
export function knownKineticElements(specials:readonly string[]):BlastElement[]{
 const keys=Object.keys(blastElements) as BlastElement[];
 return keys.filter(k=>specials.some(raw=>{
 const s=raw.trim().toLowerCase();return s===k||new RegExp('(?:^'+k+' (?:gate|element|kinetic gate|impulse junction)$|^(?:single gate|dual gate|kinetic element|kinetic gate|fork the path|element)[: (]+.*\\b'+k+'\\b)').test(s);
 }));
}
export function blastDamageDice(level:number){return 1+Math.floor((Math.max(level,1)-1)/4);}

export function playerRecoveryDC(dying:number,toughness:boolean){return 10+dying-Number(toughness);}
export function panacheSpeedBonus(level:number){return level<3?5:10+5*Math.floor((level-3)/4);}
export function stylishBonus(level:number){return level>=9?2:1;}
export function rageDamageProfile(level:number,instinct:string,agile:boolean,mode:'normal'|'spirit'|'dragon'|'giant'|'elemental'='normal',type?:string,witnessedCaster=false){
 const s=instinct.toLowerCase();let damage=2,damageType:string|undefined;
 if(s.includes('fury'))damage=level>=15?13:level>=7?7:3;
 else if(s.includes('superstition'))damage=witnessedCaster?(level>=15?16:level>=7?8:4):(level>=15?13:level>=7?7:3);
 else if(s.includes('spirit')&&mode==='spirit'){damage=level>=15?13:level>=7?7:3;damageType='spirit';}
 else if(s.includes('dragon')&&mode==='dragon'&&type){damage=level>=15?16:level>=7?8:4;damageType=type;}
 else if(s.includes('giant')&&mode==='giant'){damage=level>=15?18:level>=7?10:6;}
 else if(s.includes('elemental')&&mode==='elemental'&&type){damage=level>=15?12:level>=7?6:4;damageType=type;}
 return {damage:agile?Math.floor(damage/2):damage,damageType};
}
/** Raging Intimidation (feats:XseJI9XhKNtZN8pv, Player Core 2).
 * The rage trait on Demoralize comes from this acquired class feat, while
 * the Intimidating Glare grant additionally requires trained Intimidation. */
export function hasRagingIntimidation(actor:Pick<Combatant,'className'|'level'|'feats'>):boolean{
 return actor.className?.trim().toLowerCase()==='barbarian'&&!!actor.feats?.some(f=>
   f.name.trim().toLowerCase()==='raging intimidation'&&f.category==='Class'&&f.level<=actor.level);
}
export function ragingIntimidationGrantsGlare(actor:Pick<Combatant,'className'|'level'|'feats'|'skillRanks'>):boolean{
 return hasRagingIntimidation(actor)&&(actor.skillRanks?.intimidation??0)>=2;
}
/** Moment of Clarity is an activated, turn-limited exception, not a passive grant. */
export function hasMomentOfClarity(actor:Pick<Combatant,'conditions'>):boolean{
 return (actor.conditions??[]).some(c=>c.name==='Moment of Clarity');
}
export function canConcentrateWhileRaging(actor:Pick<Combatant,'conditions'>,traits:readonly string[],actionId:string):boolean{
 const normalized=traits.map(t=>t.trim().toLowerCase());
 return !(actor.conditions??[]).some(c=>c.name==='Raging')||!normalized.includes('concentrate')||
  normalized.includes('rage')||actionId==='seek'||hasMomentOfClarity(actor);
}
export function canDemoralizeWhileRaging(actor:Pick<Combatant,'conditions'|'className'|'level'|'feats'>):boolean{
 return canConcentrateWhileRaging(actor,['concentrate',...(hasRagingIntimidation(actor)?['rage']:[])],'demoralize');
}
/** Player Core 2 dragon breath table. Require a specific recorded dragon. */
const dragonBreaths:Record<string,string>={"adamantine":"bludgeoning","barrage":"force","bog":"acid","brine":"bludgeoning","cinder":"fire","cloud":"electricity","crystal":"piercing","conspirator":"poison","coral":"bludgeoning","delight":"spirit","despair":"sonic","diabolic":"fire","empyreal":"spirit","executor":"sonic","forest":"piercing","fortune":"force","horned":"poison","magma":"fire","mirage":"mental","mocking":"bludgeoning","oath":"spirit","omen":"mental","phase":"force","requiem":"spirit","resurrection":"void","rime":"cold","rune":"fire","sage":"mental","stormcrown":"electricity","time":"force","sea":"bludgeoning","sky":"electricity","sovereign":"mental","umbral":"void","underworld":"fire","vizier":"fire","vorpal":"void","wailing":"sonic","whisper":"mental","wish":"mental","black":"acid","blue":"electricity","brass":"fire","bronze":"electricity","copper":"acid","gold":"fire","green":"poison","silver":"cold","red":"fire","white":"cold"};
export function recordedDragonRageType(instinct:string):string|undefined{
 const explicit=instinct.match(/dragon instinct\s*\(\s*([a-z]+)\s*\)/i);
 if(explicit)return dragonBreaths[explicit[1].toLowerCase()];
 const named=instinct.trim().match(/^([a-z]+) dragon instinct$/i);
 return named?dragonBreaths[named[1].toLowerCase()]:undefined;
}
export function demoralizeHasIntimidatingGlare(actor:Pick<Combatant,'className'|'level'|'feats'|'skillRanks'>):boolean{
 return ragingIntimidationGrantsGlare(actor)||!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='intimidating glare'&&f.level<=actor.level);
}
export function hasBarbarianFeat(actor:ClassFeatActor,name:string,level=1):boolean{
 return acquiredClassFeat(actor,'barbarian',name.toLowerCase(),level);
}
const elementalRageTypes:Record<string,readonly string[]>={air:['electricity','slashing'],earth:['bludgeoning','piercing'],fire:['fire'],metal:['piercing','slashing'],water:['bludgeoning','cold'],wood:['bludgeoning','piercing']};
/** Exact recorded element and damage choice. */
export function recordedElementalRageType(instinct:string):string|undefined{
 const m=instinct.match(/elemental instinct\s*\(\s*(air|earth|fire|metal|water|wood)(?:\s*[,–-]\s*([a-z]+))?\s*\)/i);
 if(!m)return;
 const types=elementalRageTypes[m[1].toLowerCase()],chosen=m[2]?.toLowerCase();
 return chosen?types.includes(chosen)?chosen:undefined:types.length===1?types[0]:undefined;
}
export function elementalEvolutionOptions(instinct:string):string[]{
 const primary=recordedElementalRageType(instinct);
 const element=instinct.match(/elemental instinct\s*\(\s*([a-z]+)/i)?.[1].toLowerCase();
 if(!primary||!element||!elementalRageTypes[element])return [];
 const added:Record<string,string>={air:'cold',earth:'poison',fire:'cold',metal:'electricity',water:'acid',wood:'poison'};
 return [...new Set([...elementalRageTypes[element],added[element]])].filter(t=>t!==primary);
}
export function elementalRageChoices(actor:ClassFeatActor&Pick<Combatant,'playerSubclass'|'playerSpecials'>):string[]{
 const instinct=[actor.playerSubclass,...(actor.playerSpecials??[])].join(' ');
 const primary=recordedElementalRageType(instinct);
 if(!primary)return [];
 const extra=hasBarbarianFeat(actor,'elemental evolution',2)?actor.feats?.find(f=>f.name.toLowerCase()==='elemental evolution'&&f.category==='Class'&&f.level<=actor.level)?.extra?.trim().toLowerCase():undefined;
 return extra&&elementalEvolutionOptions(instinct).includes(extra)?[primary,extra]:[primary];
}
export function elementalRageConceals(actor:Pick<Combatant,'conditions'|'side'|'className'|'rageDamageMode'>):boolean{
 return actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&actor.rageDamageMode==='elemental'&&actor.conditions.some(c=>c.name==='Raging');
}
export function effectiveRageVision(actor:ClassFeatActor&Pick<Combatant,'conditions'|'vision'>):Combatant['vision']{
 return actor.conditions.some(c=>c.name==='Raging')&&hasBarbarianFeat(actor,'acute vision')?'darkvision':actor.vision;
}
export function furiousFinishBonus(actor:ClassFeatActor&Pick<Combatant,'conditions'>):number{
 const rage=actor.conditions.find(c=>c.name==='Raging');
 return rage&&hasBarbarianFeat(actor,'furious finish',2)?Math.max(0,Math.min(10,rage.durationRounds??0)):0;
}
/** Spirit Rage transfers the ghost touch property to the attack, not the inventory. */
export function spiritRageGhostTouch(actor:Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'side'|'className'|'rageDamageMode'|'playerSubclass'|'playerSpecials'>>,weapon:WeaponAttack):boolean{
 return actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&actor.rageDamageMode==='spirit'&&
  /spirit instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '))&&
  actor.conditions.some(c=>c.name==='Raging')&&!weapon.isRanged;
}
/** The damage benefit is bound to the selected larger weapon, not to Rage alone. */
export function titanMaulerWeapon(actor:Pick<Combatant,'side'|'className'|'playerSubclass'|'playerSpecials'>,weapon:WeaponAttack):boolean{
 return actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&
  /giant instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '))&&weapon.titanMaulerOversized===true;
}
export function superstitionInstinct(actor:Partial<Pick<Combatant,'side'|'className'|'playerSubclass'|'playerSpecials'>>):boolean{
 return actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&/superstition instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '));
}
export function witnessedSpellcaster(actor:Pick<Combatant,'witnessedSpellcasters'>,targetId:string,round:number):boolean{
 const witnessed=actor.witnessedSpellcasters?.[targetId];
 return typeof witnessed==='number'&&Number.isFinite(witnessed)&&round>=witnessed&&round-witnessed<600;
}
export function recordSuperstitionWitness(actor:Combatant,casterId:string,round:number,observed:boolean):Combatant{
 if(!superstitionInstinct(actor)||!observed||actor.id===casterId||actor.defeated||actor.conditions.some(c=>c.name==='Unconscious'||c.name==='Dying'))return actor;
 return {...actor,witnessedSpellcasters:{...(actor.witnessedSpellcasters??{}),[casterId]:round}};
}
export function superstitionRageHealing(actor:Pick<Combatant,'tempHp'|'superstitionHealCooldown'>&Partial<Pick<Combatant,'side'|'className'|'playerSubclass'|'playerSpecials'>>,rageTemp:number):number{
 return superstitionInstinct(actor)&&rageTemp>0&&rageTemp>=actor.tempHp&&(actor.superstitionHealCooldown??0)===0?rageTemp:0;
}
/** Only actual effect saves, not passive DCs, gain these status bonuses. */
export function barbarianEffectSaveBonus(actor:ClassFeatActor&Pick<Combatant,'conditions'|'playerSubclass'|'playerSpecials'>,traits:readonly string[]|undefined,spell=false):number{
 if(!resistanceActorOptions(actor).activeOptions.includes('self:effect:rage'))return 0;
 const known=(traits??[]).map(t=>t.trim().toLowerCase());
 if(superstitionInstinct(actor)&&(spell||known.some(t=>['magical','arcane','divine','occult','primal'].includes(t))))return 2;
 if(hasBarbarianFeat(actor,'draconic arrogance')&&/dragon instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '))&&known.includes('emotion'))return 2;
 return 0;
}
export function adrenalineRushBonus(actor:ClassFeatActor&Pick<Combatant,'conditions'>,skill:string,action:string|undefined):number{
 return skill==='athletics'&&['escape','force-open','lift-heavy-object'].includes(action??'')&&
  actor.conditions.some(c=>c.name==='Raging')&&hasBarbarianFeat(actor,'adrenaline rush')?1:0;
}
export function shakeItOffReduction(degree:DegreeOfSuccess):number{
 return degree==='criticalSuccess'?3:degree==='success'?2:degree==='failure'?1:0;
}
export const rageFatigueSource='barbarian:rage-fatigue';
export function applyRageFatigue(conditions:ConditionInstance[]):ConditionInstance[]{
 return conditions.some(c=>c.name==='Fatigued')?conditions:[...conditions,{name:'Fatigued',sourceId:rageFatigueSource}];
}
export function recoverRageFatigue(conditions:ConditionInstance[],awakeFatigue:boolean):ConditionInstance[]{
 return conditions.flatMap(c=>c.name==='Fatigued'&&c.sourceId===rageFatigueSource?(awakeFatigue?[{name:'Fatigued' as const}]:[]):[c]);
}
export function canSecondWind(actor:ClassFeatActor&Pick<Combatant,'rageTempCooldown'|'conditions'>):boolean{
 return hasBarbarianFeat(actor,'second wind',2)&&(actor.rageTempCooldown??0)>0&&!actor.conditions.some(c=>c.name==='Raging'||c.name==='Fatigued');
}
export function canQuickTemper(heavyArmor:boolean|undefined,conditions:readonly ConditionInstance[]){return heavyArmor===false&&!conditions.some(c=>['Encumbered','Fatigued','Raging','Unconscious','Dying','Paralyzed'].includes(c.name));}
export function activeSkillStratagem(actor:Pick<Combatant,'stratagemMode'|'devisedTargetId'|'devisedRoll'>,id:string){return actor.stratagemMode==='skill'&&actor.devisedTargetId===id&&actor.devisedRoll!=null;}
/** The check benefit is single-use; the prohibition on Striking lasts until the next turn. */
export function consumeSkillStratagem<T extends Pick<Combatant,'stratagemMode'|'devisedTargetId'|'devisedRoll'>>(actor:T,targetId:string):T{
 return activeSkillStratagem(actor,targetId)?{...actor,devisedRoll:null}:actor;
}

/** Circumstance bonuses do not stack. */
export function additionalCircumstanceBonus(existing:number,offered:number){return Math.max(0,offered-existing);}
export function canOfferReaction(c:Pick<Combatant,'reactionAvailable'|'defeated'|'conditions'>){return combatReactionEligible(c);}
export function championReactionInRange(allyDistance:number,foeDistance:number,allyBlocked:boolean,foeBlocked:boolean){return allyDistance<=15&&foeDistance<=15&&!allyBlocked&&!foeBlocked;}

export function weaponHands(w:WeaponAttack):0|1|2{
 if(w.traits.some(t=>t.toLowerCase()==='unarmed'))return 0;
 return w.handsRequired??weaponUsageHands(w)?.held??1;
}
export function weaponAttackHands(w:WeaponAttack):number{return w.attackHands??(w.traits.some(t=>t.toLowerCase()==='unarmed')?0:weaponUsageHands(w)?.attack??weaponHands(w));}
/** A shield attachment uses the shield's hand rather than another slot. */
export function isShieldAttachment(w:WeaponAttack):boolean{
 return weaponAttachedToShield(w);
}
export const EVERSTAND_STANCE='feat:everstand-stance';
export function everstandGrip(actor:Pick<Combatant,'stanceState'|'shieldHeld'>):boolean{
 return actor.shieldHeld===true&&actor.stanceState?.active?.id===EVERSTAND_STANCE;
}
export function effectiveShieldHardness(actor:Pick<Combatant,'stanceState'|'shieldHeld'|'shield'>):number{
 return (actor.shield?.hardness??0)+(actor.shield&&everstandGrip(actor)?2:0);
}
export function effectiveShieldWeapon(actor:Pick<Combatant,'stanceState'|'shieldHeld'|'shieldAgileGrip'>,w:WeaponAttack):WeaponAttack{
 if(!actor.shieldHeld||!isShieldAttachment(w))return w;
 if(everstandGrip(actor)){
   const next=[4,6,8,10,12].find(n=>n>w.damageDie)??w.damageDie;
   return {...w,damageDie:next};
 }
 return actor.shieldAgileGrip?{...w,damageDie:4,traits:w.traits.some(t=>t.trim().toLowerCase()==='agile')?w.traits:[...w.traits,'agile']}:w;
}
export function initialHeldEquipment(weapons:readonly WeaponAttack[],hasShield:boolean){
 const heldWeaponHands:Record<string,number>={};let used=0;
 const first=weapons.find(w=>weaponHands(w)>0&&!(hasShield&&isShieldAttachment(w)));
 if(first){heldWeaponHands[first.id]=weaponHands(first);used+=weaponHands(first);}
 const shieldHeld=hasShield&&used<2;
 if(shieldHeld)used++;
 if(!shieldHeld)for(const w of weapons){if(w.id===first?.id||hasShield&&isShieldAttachment(w)||weaponHands(w)===0||used+weaponHands(w)>2)continue;heldWeaponHands[w.id]=weaponHands(w);used+=weaponHands(w);}
 return {heldWeaponHands,shieldHeld,freeHands:2-used};
}
type HandState=Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'freeHands'|'combatGrabHands'|'stanceState'>;
export function availableHands(actor:HandState):number{
 if(!actor.heldWeaponHands)return actor.freeHands??2;
 return Math.max(0,2-(actor.combatGrabHands??0)-(everstandGrip(actor)?2:Number(actor.shieldHeld??false))-Object.values(actor.heldWeaponHands).reduce((n,h)=>n+h,0));
}
export function weaponHeld(actor:HandState,w:WeaponAttack){return !actor.heldWeaponHands||isShieldAttachment(w)&&actor.shieldHeld===true||weaponHands(w)===0||(actor.heldWeaponHands[w.id]??0)>0;}
export function weaponGripTraits(w:WeaponAttack){
 const set=normalizeTraits(w.traits,'weapon');
 return {twoHand:hasTrait(set,'two-hand'),fatalAim:hasTrait(set,'fatal-aim')};
}
/** Optional grip changes only. Mandatory two-handed weapon dropping and
 * regripping from a carry-only state are not represented by this action yet. */
export function changeWeaponGrip(actor:HandState,w:WeaponAttack,hands:1|2){
 const traits=weaponGripTraits(w),held=actor.heldWeaponHands?.[w.id];
 if(!actor.heldWeaponHands||weaponHands(w)!==1||(!traits.twoHand&&!traits.fatalAim)||held!==3-hands)return null;
 if(hands===2&&availableHands(actor)<1)return null;
 const next={...actor.heldWeaponHands,[w.id]:hands};
 return {heldWeaponHands:next,shieldHeld:actor.shieldHeld,freeHands:availableHands({...actor,heldWeaponHands:next})};
}
export function weaponReady(actor:HandState&Partial<Pick<Combatant,'className'|'playerSubclass'|'playerSpecials'|'conditions'|'beastkinForm'>>,w:WeaponAttack){
 if(w.requiresBeastkinHybrid&&actor.beastkinForm!=='hybrid')return false;
 if(!bestialWeaponAvailable(actor,w))return false;
 if(!actor.heldWeaponHands)return true;
 if(!weaponHeld(actor,w))return false;
 if(isShieldAttachment(w)&&actor.shieldHeld!==undefined)return actor.shieldHeld;
 const held=actor.heldWeaponHands[w.id]??0;
 // A Fatal Aim weapon supported under one arm requires the other hand free
 // when firing; adding the second hand to its grip is a distinct Interact.
 if(weaponGripTraits(w).fatalAim&&weaponHands(w)===1)return held===2||held===1&&availableHands(actor)>0;
 return held+availableHands(actor)>=weaponAttackHands(w)&&held>=weaponHands(w);
}
export function canReloadWeapon(actor:HandState & Partial<Combatant>,w:WeaponAttack){return weaponReady(actor,w)&&(!actor.heldWeaponHands||weaponHands(w)===2||availableHands(actor)>0||ammunitionThaumaturgy(actor));}
export function equipWeapon(actor:HandState,w:WeaponAttack,draw:boolean){
 if(!actor.heldWeaponHands||isShieldAttachment(w)&&actor.shieldHeld!==undefined||weaponHands(w)===0||draw===weaponHeld(actor,w))return null;
 const hands={...actor.heldWeaponHands};
 if(draw){if(weaponHands(w)>availableHands(actor))return null;hands[w.id]=weaponHands(w);}else delete hands[w.id];
 return {heldWeaponHands:hands,shieldHeld:actor.shieldHeld,freeHands:availableHands({...actor,heldWeaponHands:hands})};
}
export function equipShield(actor:HandState,draw:boolean){
 if(!actor.heldWeaponHands||draw===!!actor.shieldHeld||draw&&availableHands(actor)<1)return null;
 return {shieldHeld:draw,freeHands:availableHands({...actor,shieldHeld:draw})};
}

/** Reviewed druid passive feats. The owner is a live class actor, not an
 * enemy or companion with a similar name. Source: feats:0lieFKdwgNVXep7u,
 * feats:yOloZIGkulrrPYG4. No weather/smoke facts are inferred from generic concealment. */
type DruidFeatOwner=Partial<Pick<Combatant,'side'|'className'|'level'|'feats'|'playerSubclass'|'playerSpecials'>>;
export function druidPoisonResistance(actor:DruidFeatOwner):number {
 const level=actor.level??0;
 if(actor.side!=='pc'||actor.className?.toLowerCase()!=='druid'||!Number.isSafeInteger(level)||level<2)return 0;
 return actor.feats?.some(f=>f.name.trim().toLowerCase()==='poison resistance'&&f.category==='Class'&&f.level>=2&&f.level<=level)?inheritedResistance(actor,'feats:0lieFKdwgNVXep7u'):0;
}
export function druidPersistentRecoveryDC(actor:DruidFeatOwner|undefined,type:string):number{
 if(type!=='fire'||actor?.side!=='pc'||actor.className?.toLowerCase()!=='druid')return 15;
 const member=[actor.playerSubclass,...(actor.playerSpecials??[])].some(s=>s?.trim().toLowerCase()==='flame order');
 return member&&actor.feats?.some(f=>f.name.trim().toLowerCase()==='fire lung'&&f.level>=1&&f.level<=(actor.level??0))?10:15;
}
