import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import {isThaumaturge,implementHeld,type ImplementKind} from './thaumaturge';
export const IMPLEMENT_ADEPT_PARENT='class-features:Obm4ItMIIr0whYeO';
export const adeptSources:Readonly<Record<ImplementKind,string>>={
 amulet:'class-features:l3X6D8uMlt2y6vGS',bell:'class-features:4xDghsFgGldaNj9Y',
 chalice:'class-features:T6p6lZnGupq3CX6A',lantern:'class-features:QK5ojonup9AQBg4O',
 mirror:'class-features:AEibGHmDzLiqGR0F',regalia:'class-features:EkNT2EhbClDQJUAG',
 tome:'class-features:gR8ODlO6au0laXo4',wand:'class-features:pax1pnWW5XFYO0Eg',
 weapon:'class-features:XcuyDpn8L4HltRjW',
};
export const implementLabel=(kind:ImplementKind)=>kind[0].toUpperCase()+kind.slice(1);
export const wandElements=['cold','electricity','fire'] as const;
export type WandElement=typeof wandElements[number];
export function wandElement(value:unknown):value is WandElement{return wandElements.some(v=>v===value);}
export const wandAdeptLabel=(element:WandElement)=>'Wand ('+element[0].toUpperCase()+element.slice(1)+')';
function acquired(feats:readonly ImportedFeat[]|undefined,id:string){
 const rows=feats?.filter(f=>f.publishedFeatSourceId===id&&f.category==='Feature'&&f.level===7&&f.actions==='passive')??[];
 return rows.length===1?rows[0]:undefined;
}
/** Check exact acquired Implement Adept parent and chosen implement child. */
export function ownsImplementAdept(actor:Partial<Combatant>,kind:ImplementKind):boolean{
 if(!isThaumaturge(actor)||(actor.level??0)<7)return false;
 const parent=acquired(actor.feats,IMPLEMENT_ADEPT_PARENT),child=acquired(actor.feats,adeptSources[kind]);
 if(!parent||!child)return false;
 if(kind==='wand')return wandElement(child.extra)&&parent.extra===wandAdeptLabel(child.extra);
 return !parent.extra||parent.extra===implementLabel(kind);
}
/** Bind the exact acquired parent/child and second distinct attunement. */
export function adeptWandElement(actor:Combatant):WandElement|undefined{
 if(!isThaumaturge(actor)||actor.level<7||actor.thaumaturgeImplement!=='wand'||!implementHeld(actor))return;
 const parent=acquired(actor.feats,IMPLEMENT_ADEPT_PARENT),child=acquired(actor.feats,adeptSources.wand);
 if(!parent||!child||!wandElement(child.extra)||child.extra===actor.thaumaturgeWandType||parent.extra!==wandAdeptLabel(child.extra))return;
 return child.extra;
}
export function wandDamageTypes(actor:Combatant):WandElement[]{
 const initial=actor.thaumaturgeWandType;
 if(!wandElement(initial))return [];
 const second=adeptWandElement(actor);
 return second?[initial,second]:[initial];
}
export function wandRangeFt(actor:Combatant):number{return adeptWandElement(actor)?120:60;}
/** Amulet Adept (L7): lingering resistance 5 (10 at L15) against one triggering damage type until start of next turn. */
export function amuletAdeptResistance(actor:Partial<Combatant>):number{
 return actor.thaumaturgeImplement==='amulet'&&implementHeld(actor)&&ownsImplementAdept(actor,'amulet')?((actor.level??0)>=15?10:5):0;
}
/** Bell Adept (L7): Ring Bell conditions last 3 rounds instead of 1 round. */
export function bellAdeptDurationRounds(actor:Partial<Combatant>):1|3{
 return actor.thaumaturgeImplement==='bell'&&implementHeld(actor)&&ownsImplementAdept(actor,'bell')?3:1;
}
/** Chalice Adept (L7): when empowered by a foe's piercing/slashing crit or persistent bleed within 30 ft,
 * sip grants 2 * level temp HP (instead of max(3, level)) and drain heals 5 * level HP (instead of 3 * level). */
export function chaliceAdeptAmounts(actor:Partial<Combatant>,empoweredByBlood:boolean):{sipTempHp:number;drainHeal:number}{
 const lvl=Math.max(1,actor.level??1);
 const adept=empoweredByBlood&&actor.thaumaturgeImplement==='chalice'&&implementHeld(actor)&&ownsImplementAdept(actor,'chalice');
 return {sipTempHp:adept?2*lvl:Math.max(3,lvl),drainHeal:(adept?5:3)*lvl};
}
/** Lantern Adept (L7): aura increases to 30-foot bright / 60-foot dim light and reveals invisible/ethereal creatures. */
export function lanternAdeptActive(actor:Partial<Combatant>):boolean{
 return actor.thaumaturgeImplement==='lantern'&&implementHeld(actor)&&ownsImplementAdept(actor,'lantern');
}
/** Regalia Adept (L7): circumstance bonus to Deception/Diplomacy/Intimidation increases to +2 when Master in the skill. */
export function regaliaSkillBonus(actor:Partial<Combatant>,skillProfRank:number):0|1|2{
 if(actor.thaumaturgeImplement!=='regalia'||!implementHeld(actor))return 0;
 return ownsImplementAdept(actor,'regalia')&&skillProfRank>=6?2:1;
}
/** Tome Adept (L7): start-of-turn free Recall Knowledge grants +1 circumstance bonus to next attack on success. */
export function ownsTomeAdept(actor:Partial<Combatant>):boolean{
 return actor.thaumaturgeImplement==='tome'&&implementHeld(actor)&&ownsImplementAdept(actor,'tome');
}
/** Weapon Adept (L7): failed (non-crit-fail) Implement's Interruption Strike deals 1 damage of the weapon's normal type. */
export function weaponAdeptMissDamage(actor:Partial<Combatant>):0|1{
 return actor.thaumaturgeImplement==='weapon'&&implementHeld(actor)&&ownsImplementAdept(actor,'weapon')?1:0;
}
