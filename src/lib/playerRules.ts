import {crackShotReady} from './rules/combat/loadedShot';
import {shurikenCountsAsUnarmed} from './earlyClassFeatures';
import {ownsReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {forensicMedicine} from './rules/exploration/medicineFeats';
import {acquiredClassFeat,type ClassFeatActor} from './playerClassFeatOwnership';
import {fixedStrikeRange} from './rules/combat/weaponRange';
import {weaponHands,weaponAttackHands,weaponReady,availableHands} from './playerEquipmentRules';
export * from './playerEquipmentRules';
export * from './playerBarbarianRules';
import {combatReactionEligible} from './rules/integration/combatReactionDebit';
import { ownedAttackTargetOffGuard } from './rules/imports/runtimeModifiers';
import { inheritedResistance } from './rules/imports/inheritedResistance';
import { exploitChoices } from './rules/integration/thaumaturge';

import { rogueRacketName } from './rules/integration/sneakAttack';
import { refreshScopedEffect, hasScopedEffect } from './rules/effects/sourceScopedEffects';

import { spendAction, recoverActions } from './rules/resolution/resources';
import type { ConditionEffect } from './rules/effects/conditions';
import type {Combatant, ConditionInstance, WeaponAttack, DamagePacket, DegreeOfSuccess, SkillKey} from '../types/pf2e';
import type {CastOption} from './spellcasting';

export function eligibleSpellstrike(option:CastOption):boolean{
 const s=option.spell;
 return option.usable&&!s.manualOnly&&s.isSpellAttack===true&&s.targetType==='singleEnemy'&&!!s.damageFormula&&(s.actions===1||s.actions===2)&&option.kind!=='innate'&&option.kind!=='scroll'&&option.kind!=='wand'&&option.kind!=='repeat';
}
export function devisedForTarget(actor:Pick<Combatant,'devisedTargetId'|'devisedRoll'>,id:string):number|undefined{
 return actor.devisedTargetId===id&&typeof actor.devisedRoll==='number'?actor.devisedRoll:undefined;
}
/** Monastic Weaponry (feats:YW4FdWgzTwRFneFF): the generic unarmed
 * requirement of Flurry accepts melee monk weapons. Specific stance attack
 * requirements are intentionally not widened by this helper. */
export function monkFlurryWeaponEligible(actor:Pick<Combatant,'className'|'level'|'feats'>&Partial<Pick<Combatant,'stanceState'>>,weapon:WeaponAttack):boolean{
 if(shurikenCountsAsUnarmed(actor,weapon))return true;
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
/** Extravagant Parry, feats:WcY7H7mRiK2VDquV (swashbuckler 1). Requires one
 * or more held one-handed (non-unarmed) weapons from explicit held inventory. */
export function extravagantParryWeapons(actor:Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'weapons'|'conditions'>):WeaponAttack[]|undefined{
 if(!actor.heldWeaponHands||actor.conditions.some(c=>c.name==='Disarmed'&&(c.value??1)>=2))return;
 const weapons=Object.entries(actor.heldWeaponHands).filter(([,n])=>n===1).map(([id])=>actor.weapons.find(w=>w.id===id))
  .filter((w):w is WeaponAttack=>!!w&&weaponHands(w)===1&&!w.traits.some(t=>/^unarmed$/i.test(t.trim())));
 return weapons.length?weapons:undefined;
}
/** +1 circumstance AC, +2 with a free hand or a held parry weapon; lost when the requirement lapses. */
export function extravagantParryBonus(actor:Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'weapons'|'conditions'>):number{
 const weapons=extravagantParryWeapons(actor);
 if(!weapons||!actor.conditions.some(c=>c.name==='Extravagant Parry'))return 0;
 return availableHands(actor as Parameters<typeof availableHands>[0])>=1||weapons.some(w=>w.traits.some(t=>/^parry$/i.test(t.trim())))?2:1;
}
/** Drop parry conditions whose held-weapon requirement no longer holds. */
export function withoutLapsedParries<C extends Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'weapons'|'conditions'>>(actor:C):C{
 const lapsed=(duelingParryBonus(actor)===0&&actor.conditions.some(c=>c.name==='Dueling Parry')?['Dueling Parry']:[]).concat(!twinParryWeapons(actor)&&actor.conditions.some(c=>c.name==='Twin Parry')?['Twin Parry']:[]).concat(!extravagantParryWeapons(actor)&&actor.conditions.some(c=>c.name==='Extravagant Parry')?['Extravagant Parry']:[]);
 return lapsed.length?{...actor,conditions:actor.conditions.filter(c=>!lapsed.includes(c.name))}:actor;
}
/** Feat acquired at or below the actor's level, from any source (class feat or archetype). */
function ownsFeat(actor:Pick<Combatant,'side'|'level'|'feats'>,name:string):boolean{
 return actor.side==='pc'&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()===name&&f.level<=actor.level);
}
/** Dread Striker, feats:9SYnbjFgyucjhN5e (rogue 4): frightened creatures are off-guard to your attacks. */
export function dreadStrikerOffGuard(attacker:Pick<Combatant,'side'|'level'|'feats'>,targetFrightened:boolean):boolean{
 // Compatibility for existing callers; the source occurrence, not this
 // helper, owns the predicate and off-guard contribution.
 return attacker.side==='pc'&&ownedAttackTargetOffGuard({...attacker,id:'compat:attacker'},'compat:target',
   new Set(targetFrightened?['frightened']:[]),new Set(['feats:9SYnbjFgyucjhN5e/rule:0']));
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
/** A skill check may also hold a surge (integration/skillSurge.ts); status bonuses do not add up. */
export const skillGuidanceBonus=(conditions:ConditionInstance[]):number=>Math.max(guidanceBonus(conditions),...conditions.filter(c=>c.name==='Skill Surge').map(c=>c.value??0));
/** A check in an untrained skill also spends Incredible Improvisation, which waits for one. */
export const consumeSkillGuidance=(conditions:ConditionInstance[],untrained=false):ConditionInstance[]=>{
 const left=consumeGuidance(conditions),spent=(c:ConditionInstance)=>c.name==='Skill Surge'||untrained&&c.name==='Brilliant Improvisation';
 return left.some(spent)?left.filter(c=>!spent(c)):left;
};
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
export {forensicMedicine};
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
 return traits.includes('agile')||traits.includes('finesse')||w.group==='bomb'||(w.isRanged&&!traits.some(t=>/^thrown(?:$|[-\s])/.test(t)))||
   (actor?.side==='pc'&&actor.className?.trim().toLowerCase()==='investigator'&&typeof actor.level==='number'&&Number.isSafeInteger(actor.level)&&actor.level>=1&&
    w.group==='club'&&weaponHands(w)===1&&weaponAttackHands(w)===1&&actor.heldWeaponHands?.[w.id]===1&&
    !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='takedown expert'&&f.level>=1&&f.level<=actor.level!));
}
/** Player Core 2: only an eligible Strike against the chosen creature can substitute the die. */
export function devisedForStrike(actor:Pick<Combatant,'devisedTargetId'|'devisedRoll'|'stratagemMode'>&InvestigatorWeaponActor,targetId:string,weapon:WeaponAttack):number|undefined{
 if(actor.stratagemMode==='pending'||actor.stratagemMode==='skill')return undefined;
 if(!investigatorWeapon(weapon,actor)&&!ownedArchetypeGrant(actor,'investigatorsStratagem'))return undefined;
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
 const base=weapon.rangeIncrementFt!==undefined&&crackShotReady(actor,weapon)?weapon.rangeIncrementFt+10:weapon.rangeIncrementFt;
 if(!isThrownStrike(weapon)||!acquiredClassFeat(actor,'rogue','strong arm',2))return base;
 const trait=weapon.traits.map(t=>t.trim().match(/^thrown(?:-|\s+)(\d+)(?:\s*(?:ft\.?|feet))?$/i)).find(Boolean);
 const explicit=trait?Number(trait[1]):undefined;
 return explicit!==undefined&&explicit>0&&base===explicit?base+10:base;
}
/** Strong Arm (rogue 2) then Far Shot (feats:r6dvGxru3FWNLVE2, ranger 4: double ranged weapons' range increments). */
export function strikeRangeIncrement(actor:ClassFeatActor,weapon:WeaponAttack):number|undefined{
 // A fixed maximum is not an increment, so neither Far Shot nor the
 // range-increment penalty machinery may reinterpret it as one.
 if(fixedStrikeRange(weapon))return;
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
export function vulnerabilityChoices(...args:Parameters<typeof exploitChoices>){return exploitChoices(...args);}

export const blastElements={air:{die:6,range:60,types:['electricity','slashing']},earth:{die:8,range:30,types:['bludgeoning','piercing']},fire:{die:6,range:60,types:['fire']},metal:{die:8,range:30,types:['piercing','slashing']},water:{die:8,range:30,types:['bludgeoning','cold']},wood:{die:8,range:30,types:['bludgeoning','vitality']}} as const;
export type BlastElement=keyof typeof blastElements;
// Published Versatile Blasts expands the damage choices of each known
// element, not the actor's element access, damage dice or range.
const versatileBlastTypes:Readonly<Record<BlastElement,string>>={air:'cold',earth:'poison',fire:'cold',metal:'electricity',water:'acid',wood:'poison'};
export function blastDamageTypes(actor:Combatant,element:BlastElement):readonly string[]{
 const base=blastElements[element]?.types;
 if(!base)return [];
 return ownsReviewedClassFeat(actor,{source:'feats:DSN8HoWGaf42eyxY',name:'Versatile Blasts',className:'kineticist',level:1},true)?[...base,versatileBlastTypes[element]]:base;
}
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
export function activeSkillStratagem(actor:Pick<Combatant,'stratagemMode'|'devisedTargetId'|'devisedRoll'>,id:string){return actor.stratagemMode==='skill'&&actor.devisedTargetId===id&&actor.devisedRoll!=null;}
/** The check benefit is single-use; the prohibition on Striking lasts until the next turn. */
export function consumeSkillStratagem<T extends Pick<Combatant,'stratagemMode'|'devisedTargetId'|'devisedRoll'>>(actor:T,targetId:string):T{
 return activeSkillStratagem(actor,targetId)?{...actor,devisedRoll:null}:actor;
}

/** Circumstance bonuses do not stack. */
export function additionalCircumstanceBonus(existing:number,offered:number){return Math.max(0,offered-existing);}
export function canOfferReaction(c:Pick<Combatant,'reactionAvailable'|'defeated'|'conditions'>){return combatReactionEligible(c);}
export function championReactionInRange(allyDistance:number,foeDistance:number,allyBlocked:boolean,foeBlocked:boolean){return allyDistance<=15&&foeDistance<=15&&!allyBlocked&&!foeBlocked;}

/** Reviewed druid passive feats. The owner is a live class actor, not an
 * enemy or companion with a similar name. Source: feats:0lieFKdwgNVXep7u,
 * feats:yOloZIGkulrrPYG4. No weather/smoke facts are inferred from generic concealment. */
type DruidFeatOwner=Partial<Pick<Combatant,'side'|'className'|'level'|'feats'|'playerSubclass'|'playerSpecials'>>;
export function druidPoisonResistance(actor:DruidFeatOwner):number {
 const level=actor.level??0;
 if(actor.side!=='pc'||!Number.isSafeInteger(level)||level<2)return 0;
 // The shared published Poison Resistance feat belongs to both Alchemist and Druid.
 return inheritedResistance(actor,'feats:0lieFKdwgNVXep7u');
}
export function druidPersistentRecoveryDC(actor:DruidFeatOwner|undefined,type:string):number{
 if(type!=='fire'||actor?.side!=='pc'||actor.className?.toLowerCase()!=='druid')return 15;
 const member=[actor.playerSubclass,...(actor.playerSpecials??[])].some(s=>s?.trim().toLowerCase()==='flame order');
 return member&&actor.feats?.some(f=>f.name.trim().toLowerCase()==='fire lung'&&f.level>=1&&f.level<=(actor.level??0))?10:15;
}
