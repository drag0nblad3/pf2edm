import {oracleCurseDefenses} from './oracleClass';
import {sereneSpellDamageFormula} from './rules/integration/sereneMutagenRules';
import { basicSaveMultiplier, scaleDamage } from './rules/resolution/damage';
import type { Combatant, ConditionInstance, DegreeOfSuccess, DamagePacket, SpellEntry } from '../types/pf2e';
import { matchesAncestryFeat } from './ancestryFeatSlots';
import {ownedVitalityDiceSize} from './rules/imports/runtimeModifiers';
/** Sorcerous Potency: class-features:yBvGqA6Edp6ImaR3, class edge i4R73.
 * Only a verified spell-slot cast, never cantrips, focus, staff or innate.
 * Apply to initial damage/healing before degree scaling, once per recipient. */
export function sorcerousPotency(actor:Pick<Combatant,'side'|'className'|'level'>,kind:string|undefined,rank:number):number{
 return actor.side==='pc'&&actor.className?.trim().toLowerCase()==='sorcerer'&&actor.level>=1&&
  (kind==='prepared'||kind==='spontaneous')&&Number.isSafeInteger(rank)&&rank>=1&&rank<=10?rank:0;
}
/** A single damage type has an unambiguous status bonus destination.
 * Mixed damage requires a separate type-selection policy; precision alone
 * and persistent damage are not eligible direct base packets here. */
export function addSorcerousPotency(packets:readonly DamagePacket[],bonus:number):DamagePacket[]{
 const result=packets.map(p=>({...p}));
 if(!Number.isSafeInteger(bonus)||bonus<=0||new Set(result.map(p=>p.type)).size!==1)return result;
 const base=result.find(p=>p.amount>(p.precision??0));
 if(base)base.amount+=bonus;
 return result;
}
/** Burn It! (feats:sJ7WTLDwAbIA9Elc, Goblin L1): spells that deal fire damage
 * gain a status bonus equal to half the spell's rank (minimum +1). Status
 * bonuses don't stack, so callers take the higher of this and other status
 * bonuses. Enforces PC Goblin ownership when ancestry identity is projected. */
export function burnItSpellBonus(actor:Pick<Combatant,'feats'|'level'>&Partial<Pick<Combatant,'side'|'playerAncestry'|'playerHeritage'|'masterCombatantId'>>,rank:number,packets:readonly DamagePacket[]):number{
 if(actor.side==='enemy'||actor.masterCombatantId)return 0;
 if(actor.playerAncestry&&actor.playerHeritage&&!matchesAncestryFeat(['goblin'],actor.playerAncestry,actor.playerHeritage))return 0;
 if(!actor.feats?.some(f=>f.name.trim().toLowerCase()==='burn it!'&&f.level<=actor.level&&(f.category===undefined||f.category==='Ancestry')))return 0;
 if(!packets.length||!packets.some(p=>p.type.toLowerCase()==='fire'&&p.amount>(p.precision??0)))return 0;
 return Math.max(1,Math.floor(rank/2));
}
/** Add the best status bonus to spell damage. On mixed packets it goes to the type the caster chose, unless Burn It! gives the fire more. */
export function addSpellStatusDamage(packets:readonly DamagePacket[],bonus:number,actor:Pick<Combatant,'feats'|'level'>&Partial<Pick<Combatant,'side'|'playerAncestry'|'playerHeritage'|'masterCombatantId'>>,rank:number,type?:string):DamagePacket[]{
 const burnIt=burnItSpellBonus(actor,rank,packets);
 if(new Set(packets.map(p=>p.type.toLowerCase())).size===1)
   return addSorcerousPotency(packets,Math.max(bonus,burnIt));
 const result=packets.map(p=>({...p}));
 const chosen=bonus>0&&bonus>=burnIt?result.find(p=>p.type===type):undefined;
 if(chosen)chosen.amount+=bonus;
 else if(burnIt>0){
   const firePacket=result.find(p=>p.type.toLowerCase()==='fire'&&p.amount>(p.precision??0));
   if(firePacket)firePacket.amount+=burnIt;
 }
 return result;
}
/** Player Core: Healing Hands and Harming Hands replace the corresponding
 * spell's d8s with d10s at every rank and action cost. Only an acquired,
 * level-eligible main-class feat participates; archetype acquisition is a
 * separate contract. Neither feat changes the two-action flat bonus. */
export function vitalSpellDice(actor:Pick<Combatant,'side'|'className'|'level'|'feats'>&Partial<Pick<Combatant,'id'>>,name:string,rank:number):string{
 const spell=name.trim().toLowerCase();
 if(!Number.isSafeInteger(rank)||rank<1||rank>10||!['heal','harm','lay on hands'].includes(spell))throw Error('Invalid vitality spell dice');
 if(spell==='lay on hands')return rank+'d6';
 const required=spell==='heal'?'healing hands':'harming hands';
 if(actor.side!=='pc'||actor.className?.trim().toLowerCase()!=='cleric')return rank+'d8';
 // This native consumer covers main-class acquisitions, not archetype grants.
 const automatic=ownedVitalityDiceSize({...actor,feats:actor.feats?.filter(f=>f.category==='Class'),id:actor.id??'vitality-dice-caster'},spell as 'heal'|'harm');
 if(automatic.sides!==undefined)return rank+'d'+automatic.sides;
 if(automatic.issues.some(i=>i.code==='conflicting-dice-overrides'))return rank+'d8';
 // Compatibility for old main-class sheets without source IDs only.
 // An explicitly linked but rejected source cannot take the fallback.
 const acquired=actor.className?.trim().toLowerCase()==='cleric'&&actor.level>=1&&
  !!actor.feats?.some(f=>!f.sourceLink&&!f.publishedFeatSourceId&&!f.id?.startsWith('feats:')&&f.category==='Class'&&f.name.trim().toLowerCase()===required&&Number.isSafeInteger(f.level)&&f.level>=1&&f.level<=actor.level);
 return rank+(acquired?'d10':'d8');
}
/** Player Core 2nd-level Panic the Dead. Mindless undead can be affected;
 * a separate explicit fear immunity still applies. Void healing alone
 * does not make a creature undead. Condition settlement owns direct
 * condition immunities, Bravery and expiration. */
export function panicTheDeadConditions(actor:Pick<Combatant,'id'|'side'|'className'|'level'|'feats'>,
 target:Pick<Combatant,'traits'|'immunities'>,spellName:string,degree:DegreeOfSuccess):ConditionInstance[]{
 if(actor.side!=='pc'||actor.className!=='Cleric'||actor.level<2||spellName.trim().toLowerCase()!=='heal'||
  !actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='panic the dead'&&Number.isSafeInteger(f.level)&&f.level>=2&&f.level<=actor.level)||
  (degree!=='failure'&&degree!=='criticalFailure'))return [];
 const traits=new Set((target.traits??[]).map(t=>t.trim().toLowerCase()));
 const immunities=new Set((target.immunities??[]).map(t=>t.trim().toLowerCase()));
 if(!traits.has('undead')||immunities.has('fear')||(immunities.has('mental')&&!traits.has('mindless')))return [];
 const result:ConditionInstance[]=[{name:'Frightened',value:1}];
 if(degree==='criticalFailure')result.push({name:'Fleeing',durationRounds:1,expiresOnId:actor.id,expiresAt:'start'});
 return result;
}
export function basicDamage(amount:number,degree:DegreeOfSuccess):number {
 return scaleDamage(amount,basicSaveMultiplier(degree));
}
/** Independently scaled packets: callers with a shared mixed damage roll must
 * supply an explicit rounding policy to resolution/damage.scaleDamageRoll. */
export function scaleSpellDamagePackets(packets:readonly DamagePacket[],multiplier:0|0.5|1|1.5|2):DamagePacket[]{
 return packets.map(p=>({...p,amount:scaleDamage(p.amount,multiplier),...(p.precision===undefined?{}:{precision:scaleDamage(p.precision,multiplier)})})).filter(p=>p.amount>0);
}
export function scaleBasicPackets(packets:readonly DamagePacket[],degree:DegreeOfSuccess):DamagePacket[]{
 return scaleSpellDamagePackets(packets,basicSaveMultiplier(degree));
}
export function receivesVoidHealing(c:Pick<Combatant,'traits'|'voidHealing'>):boolean{
 return Boolean(c.voidHealing||c.traits?.some(t=>t.trim().toLowerCase()==='undead'));
}
export function isLiving(c:Pick<Combatant,'traits'|'voidHealing'>):boolean {
 return !receivesVoidHealing(c)&&!c.traits?.some(t=>t.trim().toLowerCase()==='construct');
}
/** Whom damage "to undead creatures", "to living creatures" or against a trait reaches. */
export const ofKind=(c:Pick<Combatant,'traits'|'voidHealing'>,kind:string|null|undefined):boolean=>!kind||(kind==='living'?isLiving(c):!!c.traits?.some(t=>t.trim().toLowerCase()===kind));
export type VitalityPolarity='vitality'|'void';
type VitalityRecipient=Pick<Combatant,'traits'|'voidHealing'>&Partial<Pick<Combatant,'conditions'|'level'|'className'|'playerSubclass'|'playerSpecials'|'feats'|'side'>>;
/** Curse of the Living Death changes damage eligibility, not actual physiology.
 * Keep the ordinary healing polarity and creature traits intact. */
export function canReceiveVitalDamage(polarity:VitalityPolarity,target:VitalityRecipient):boolean{
 const cursed=target.conditions!==undefined&&target.level!==undefined&&oracleCurseDefenses({...target,conditions:target.conditions,level:target.level}).suppressed.includes(polarity);
 return cursed||(polarity==='vitality'?receivesVoidHealing(target):isLiving(target));
}
/** castigation: Divine Castigation's added holy/unholy trait; creatures with the opposing trait take damage.
 * 'sworn' is a champion's oath against this one creature. */
export type Castigation='holy'|'unholy'|'sworn';
export function vitalityEffectMode(polarity:VitalityPolarity,target:VitalityRecipient,willing:boolean,area=false,castigation?:Castigation):'heal'|'damage'|'none' {
 if(castigation==='sworn')return 'damage';
 if(castigation&&target.traits?.some(t=>t.toLowerCase()===(castigation==='holy'?'unholy':'holy')))return 'damage';
 const voidSpell=polarity==='void',undead=receivesVoidHealing(target),living=isLiving(target);
 if(voidSpell?undead:living)return willing||area?'heal':canReceiveVitalDamage(polarity,target)?'damage':'none';
 if(voidSpell?living:undead)return 'damage';
 if(!area&&canReceiveVitalDamage(polarity,target))return 'damage';
 return 'none';
}

/** Compatibility alias for compiled spell consumers. */
export const vitalityRecipientMode=vitalityEffectMode;

/** Compatibility adapter for the existing spell entry points. */
export function vitalSpellMode(name:string,target:VitalityRecipient,friendly:boolean,area=false):'heal'|'damage'|'none' {
 return vitalityEffectMode(name.toLowerCase()==='harm'?'void':'vitality',target,friendly,area);
}

/** Only explicitly defined direct damage is rolled. The caller rolls once per
 * shared spell damage event and applies individual degrees to copies. */
export function rollSpellDamagePackets(spell:Pick<SpellEntry,'damageComponents'|'damageFormula'|'damageType'>,roll:(formula:string)=>number,caster?:Pick<Combatant,'conditions'>):DamagePacket[]{
 const components=spell.damageComponents?.length?spell.damageComponents:
   spell.damageFormula?[{formula:spell.damageFormula,type:spell.damageType??'force'}]:[];
 return components.filter(c=>!('category' in c)||!c.category||c.category==='normal'||c.category==='precision').map(c=>{
   const amount=Math.max(0,roll(caster?sereneSpellDamageFormula(caster.conditions,c.formula):c.formula));
   return {amount,type:c.type,...('category' in c&&c.category==='precision'?{precision:amount}:{})};
 }).filter(p=>p.amount>0);
}
/** Scale ordinary hit damage only; critical-only and persistent riders are
 * supplied separately by the caller, never doubled here. */
export function scaleSpellAttackPackets(packets:readonly DamagePacket[],degree:DegreeOfSuccess):DamagePacket[]{
 const multiplier=degree==='criticalSuccess'?2:degree==='success'?1:0;
 return scaleSpellDamagePackets(packets,multiplier);
}
