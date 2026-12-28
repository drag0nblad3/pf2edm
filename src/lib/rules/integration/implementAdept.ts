import {implementForActivity} from './implementActivitySwap';
import type {Combatant,DegreeOfSuccess,ImportedFeat} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {hasScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';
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
/** The thaumaturge with this implement in hand. One who carries two swaps them with a free Interact just before the implement's own action. */
export const takesUp=(actor:Combatant,kind:ImplementKind):Combatant=>implementForActivity(actor,kind)??actor;
/** Implements whose reaction answers the target of Exploit Vulnerability. */
export const exploitsWith=(actor:Combatant,kind:ImplementKind,foeId:string|undefined):boolean=>
 !!actor.thaumaturgeImplement&&!!implementForActivity(actor,kind)&&!actor.defeated&&!cannotAct(actor)&&foeId!==undefined&&actor.exploitedVulnerability?.targetId===foeId;
/** Amulet's Abeyance: resistance to all of the triggering damage. */
export const AMULETS_ABEYANCE='actions:Or6RLXeoZkN8CLdi';
export const ABEYANCE_TRAITS=['magical','manipulate','thaumaturge'];
export const abeyanceResistance=(actor:Pick<Combatant,'level'>)=>2+actor.level;
/** Amulet adept: resistance 5 (10 at 15th level) to one type of that damage until the start of the thaumaturge's next turn. */
export function amuletAdeptResistance(actor:Partial<Combatant>):number{
 return actor.thaumaturgeImplement==='amulet'&&implementHeld(actor)&&ownsImplementAdept(actor,'amulet')?((actor.level??0)>=15?10:5):0;
}
export const markLingeringAbeyance=(actor:Combatant,targetId:string,type:string):Combatant=>({...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],
 {ownerId:actor.id,targetId,sourceId:adeptSources.amulet,option:type+':'+amuletAdeptResistance(actor)},{kind:'turns',actorId:actor.id,boundary:'start',remaining:1})});
export const lingeringAbeyance=(state:readonly Combatant[],targetId:string):{type:string;value:number}[]=>state.flatMap(a=>!a.sourceScopedEffects?.length?[]:a.sourceScopedEffects.flatMap(e=>{
 if(e.ownerId!==a.id||e.sourceId!==adeptSources.amulet||e.targetId!==targetId)return [];
 const [type,value]=(e.option??'').split(':');
 return type&&Number(value)>0?[{type,value:Number(value)}]:[];
}));
/** Ring Bell: the target of Exploit Vulnerability is about to Strike, or cast a spell at, the thaumaturge or an ally. It saves
 * against class DC, and what a failure gives lasts until the end of the thaumaturge's next turn (an adept's, two rounds longer). */
export const RING_BELL='reaction:ring-bell',RING_BELL_CHANGE='strike.ring-bell';
const RING_BELL_ID='actions:ublVm5gmCIm3eRdQ',BELL_TRAITS=['auditory','magical','manipulate','sonic','thaumaturge'];
export const bellConditions=['Enfeebled','Clumsy','Stupefied'] as const;
export type BellCondition=typeof bellConditions[number];
export const bellRingers=(state:readonly Combatant[],foeId:string,targetIds:readonly string[]):Combatant[]=>{
 const foe=state.find(c=>c.id===foeId);
 return !foe||hasCondition(foe,'Deafened')||!Number.isFinite(foe.saves?.will)||!Number.isFinite(foe.saves?.fortitude)?[]:state.filter(c=>c.side!==foe.side&&exploitsWith(c,'bell',foeId)&&!hasCondition(c,'Confused')&&Number.isFinite(c.classDC)&&creatureDistanceFt(c,foe)<=30&&
  targetIds.some(id=>state.some(t=>t.id===id&&t.side===c.side&&!t.defeated))&&combatReactionEligible(c,{id:RING_BELL_ID,traits:BELL_TRAITS}));
};
export function ringBellResult(ringer:Combatant,foe:Combatant,condition:BellCondition,natural:number):{degree:DegreeOfSuccess;value:0|1|2}{
 const degree=resolveRolledEffectSave(foe,condition==='Stupefied'?'fortitude':'will',natural,ringer.classDC!,BELL_TRAITS,[],undefined,{magical:true}).degree;
 return {degree,value:degree==='criticalFailure'?2:degree==='failure'?1:0};
}
export const ringBellChange=(id:string,ringer:Combatant,foeId:string,condition:BellCondition,natural:number,turnOwnerId:string|undefined):StateChange=>
 ({id,type:RING_BELL_CHANGE,entityId:ringer.id,source:{id:RING_BELL_ID,kind:'class',name:'Ring Bell'},data:{foeId,condition,natural,...(turnOwnerId===ringer.id?{ownTurn:true}:{})}});
export function applyRingBell(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {foeId,condition,natural,ownTurn}=change.data,ringer=state.find(c=>c.id===change.entityId),foe=state.find(c=>c.id===foeId),name=bellConditions.find(n=>n===condition);
 if(!ringer||!foe||!name||change.source.id!==RING_BELL_ID||typeof natural!=='number'||!Number.isInteger(natural)||natural<1||natural>20||!exploitsWith(ringer,'bell',foe.id)||!combatReactionEligible(ringer,{id:RING_BELL_ID,traits:BELL_TRAITS}))throw Error('Invalid Ring Bell receipt');
 const {value}=ringBellResult(ringer,foe,name,natural),durationRounds=(ownTurn===true?2:1)+(bellAdeptDurationRounds(takesUp(ringer,'bell'))-1);
 return state.map(c=>c.id===ringer.id?spendCombatReaction(takesUp(c,'bell'),{id:RING_BELL_ID,traits:BELL_TRAITS}):c.id===foe.id&&value?applyCombatConditionGrants(c,[{name,value,durationRounds,expiresOnId:ringer.id,expiresAt:'end',sourceId:ringer.id}]):c);
}
/** Bell Adept (L7): Ring Bell conditions last 3 rounds instead of 1 round. */
export function bellAdeptDurationRounds(actor:Partial<Combatant>):1|3{
 return actor.thaumaturgeImplement==='bell'&&implementHeld(actor)&&ownsImplementAdept(actor,'bell')?3:1;
}
/** Chalice adept: an ally within 30 feet (or the thaumaturge) shed blood to a foe's piercing or slashing critical hit, or to
 * persistent bleeding. Until the end of the thaumaturge's next turn, that creature gets more from the chalice. */
export function markBloodshed(state:Combatant[],targetId:string,blood:{critical:boolean;attackerId?:string;types:readonly string[];bleeding:boolean},turnOwnerId:string|undefined):Combatant[]{
 const hurt=state.find(c=>c.id===targetId),foe=state.find(c=>c.id===blood.attackerId);
 if(!hurt||hurt.side!=='pc'||!blood.bleeding&&!(blood.critical&&foe?.side==='enemy'&&blood.types.some(t=>['piercing','slashing'].includes(t.toLowerCase()))))return state;
 if(!state.some(c=>c.thaumaturgeImplement&&ownsImplementAdept(c,'chalice')))return state;
 return state.map(c=>c.side!==hurt.side||c.defeated||!ownsImplementAdept(c,'chalice')||c.id!==hurt.id&&creatureDistanceFt(c,hurt)>30?c:
  {...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,targetId,sourceId:adeptSources.chalice,option:'blood'},{kind:'turns',actorId:c.id,boundary:'end',remaining:turnOwnerId===c.id?2:1})});
}
/** A sip gives max(3, level) temporary Hit Points and draining restores 3 for each level; after bloodshed, 2 and 5 for each level. */
export function chaliceAmounts(actor:Combatant,targetId:string):{sipTempHp:number;drainHeal:number}{
 const level=Math.max(1,actor.level),blood=ownsImplementAdept(actor,'chalice')&&hasScopedEffect(actor.sourceScopedEffects??[],{ownerId:actor.id,targetId,sourceId:adeptSources.chalice,option:'blood'});
 return blood?{sipTempHp:2*level,drainHeal:5*level}:{sipTempHp:Math.max(3,level),drainHeal:3*level};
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
/** Regalia adept: the aura also gives a status bonus to damage rolls. */
export const regaliaDamageBonus=(actor:Partial<Combatant>):0|2|3|4=>actor.thaumaturgeImplement!=='regalia'||!implementHeld(actor)||!ownsImplementAdept(actor,'regalia')?0:(actor.level??0)>=17?4:(actor.level??0)>=11?3:2;
/** Whoever holds a regalia with this creature in its inspiring aura: 15 feet, in sight, unless mental or emotion effects do nothing to it. */
export const regaliaBearers=(state:readonly Combatant[],c:Combatant,inAura:(bearer:Combatant,feet:number)=>boolean):Combatant[]=>c.side!=='pc'||c.defeated||hasCondition(c,'Blinded')||c.immunities?.some(i=>['mental','emotion','visual'].includes(i.toLowerCase()))?[]:
 state.filter(a=>a.side===c.side&&!a.defeated&&a.thaumaturgeImplement==='regalia'&&implementHeld(a)&&(a.id===c.id||inAura(a,15)));
export const TOME_ADEPT=adeptSources.tome;
/** Tome adept: the insight of the check gives +1 circumstance to the next attack against that creature before the next turn. */
export const tomeInsight=(actor:Combatant,targetId:string):Combatant=>({...actor,conditions:[...actor.conditions.filter(k=>!(k.name==='Known Weaknesses'&&k.vsId===targetId)),
 {name:'Known Weaknesses' as const,vsId:targetId,sourceId:TOME_ADEPT,durationRounds:1,expiresAt:'start' as const,expiresOnId:actor.id}]});
/** Tome Adept (L7): start-of-turn free Recall Knowledge grants +1 circumstance bonus to next attack on success. */
export function ownsTomeAdept(actor:Partial<Combatant>):boolean{
 return actor.thaumaturgeImplement==='tome'&&implementHeld(actor)&&ownsImplementAdept(actor,'tome');
}
/** Before Implement's Interruption, a weapon implement that is worn comes to hand in place of the other one. */
export const IMPLEMENT_SWAP_CHANGE='strike.implement-swap';
export function implementSwapFor(state:readonly Combatant[],actorId:string,weaponId:string):Combatant|undefined{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!actor.thaumaturgeImplement||actor.thaumaturgeImplement==='weapon'||actor.thaumaturgeImplementWeaponId!==weaponId)return;
 const next=implementForActivity(actor,'weapon');
 return next&&next!==actor?next:undefined;
}
export const withImplementSwap=(state:readonly Combatant[],actorId:string,weaponId:string):readonly Combatant[]=>{
 const next=implementSwapFor(state,actorId,weaponId);
 return next?state.map(c=>c.id===actorId?next:c):state;
};
export function applyImplementSwap(state:readonly Combatant[],change:StateChange):Combatant[]{
 const next=implementSwapFor(state,change.entityId,String(change.data.weaponId));
 if(!next)throw Error('Invalid implement swap');
 return state.map(c=>c.id===next.id?next:c);
}
/** Implement's Interruption: a reaction Strike with the weapon implement; a critical hit disrupts the action. */
export const IMPLEMENTS_INTERRUPTION='reaction:implements-interruption';
/** Weapon Adept (L7): failed (non-crit-fail) Implement's Interruption Strike deals 1 damage of the weapon's normal type. */
export function weaponAdeptMissDamage(actor:Partial<Combatant>):0|1{
 return actor.thaumaturgeImplement==='weapon'&&implementHeld(actor)&&ownsImplementAdept(actor,'weapon')?1:0;
}
