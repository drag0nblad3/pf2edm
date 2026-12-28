import {combatReactionEligible} from './combatReactionDebit';
import {isFavoredWeapon} from '../imports/ownedCheckFacts';
import {weaponReady} from '../../playerRules';
import type {Combatant,DegreeOfSuccess,SpellEntry} from '../../../types/pf2e';
import type {RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {isLiving,vitalityEffectMode,type Castigation} from '../../spellEffects';
import {applyCombatHealing} from './combatHealing';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {vitalSpellDice} from '../../spellEffects';
import {buildCastOptions} from '../spellcasting/castOptions';
import type {ActivatedStrikeDamage} from '../effects/compiledTalismans';
import {settleCombatConditionGrants} from './combatConditionGrants';

/** Cleric Heal/Harm riders (Player Core): settled after the spell's own
 * outcome in the same cast transaction.
 * Communal Healing (L2): Heal on a single creature also restores HP equal to
 * the spell rank to another willing living creature within its range.
 * Sap Life (L2): Harm that damages at least one living creature restores HP
 * equal to the spell rank to the (living) cleric.
 * Cremate Undead (L8): each undead that Heal damages also takes persistent
 * fire damage equal to the rank. Void Siphon (L8): a living creature that
 * critically fails its save against Harm is Drained 1. */
export const HEAL_SOURCE='spells:rfZpqmj0AIIdkVIs',HARM_SOURCE='spells:wdA52JJnsuQWeyqz';
export const VITALITY_RIDER='spell.vitality-rider';
export const VITALITY_RIDER_NAMES:Readonly<Record<string,string>>={'communal-healing':'Communal Healing','sap-life':'Sap Life','restorative-strike':'Restorative Strike','cremate-undead':'Cremate Undead','void-siphon':'Void Siphon'};
const owns=(a:Combatant,name:string,level=2)=>acquiredClassFeat(a,'cleric',name,level);

export function communalHealingIssue(state:readonly Combatant[],casterId:string,spellSourceId:string|undefined,targetIds:readonly string[],recipientId:unknown,rangeFt:number,single:boolean):string|undefined{
 if(recipientId===undefined)return;
 const caster=state.find(a=>a.id===casterId),recipient=typeof recipientId==='string'?state.find(a=>a.id===recipientId):undefined;
 if(!caster||!owns(caster,'communal healing')||spellSourceId!==HEAL_SOURCE||!single||targetIds.length!==1)return 'Communal Healing unavailable';
 if(!recipient||recipient.id===targetIds[0]||recipient.defeated||!isLiving(recipient)||recipient.side!==caster.side||creatureDistanceFt(caster,recipient)>Math.max(5,rangeFt))return 'Communal Healing needs another willing living creature within range';
}
/** Changes to append when the cast completed; history holds its settled events. */
export function planVitalityRiders(initial:readonly Combatant[],casterId:string,spellSourceId:string|undefined,rank:number,events:readonly RuleEvent[],communalRecipientId:unknown,id:string,source:RuleSource):StateChange[]{
 const caster=initial.find(a=>a.id===casterId);
 if(!caster||!Number.isSafeInteger(rank)||rank<1)return [];
 const out:StateChange[]=[];
 if(spellSourceId===HEAL_SOURCE&&typeof communalRecipientId==='string'&&owns(caster,'communal healing'))
  out.push({id:id+':communal-healing',type:VITALITY_RIDER,entityId:casterId,source,data:{kind:'communal-healing',recipientId:communalRecipientId,amount:rank}});
 if(spellSourceId===HARM_SOURCE&&owns(caster,'sap life')&&isLiving(caster)&&events.some(e=>e.type==='damage.after'&&typeof e.data.amount==='number'&&e.data.amount>0&&e.targetIds.some(t=>{const c=initial.find(a=>a.id===t);return !!c&&isLiving(c);})))
  out.push({id:id+':sap-life',type:VITALITY_RIDER,entityId:casterId,source,data:{kind:'sap-life',recipientId:casterId,amount:rank}});
 // The last degree counts: a rerolled save leaves its first result in the record.
 const each=(kind:'cremate-undead'|'void-siphon',amount:number,hit:(c:Combatant)=>boolean)=>{
  for(const c of initial)if(hit(c))out.push({id:id+':'+kind+':'+c.id,type:VITALITY_RIDER,entityId:casterId,source,data:{kind,recipientId:c.id,amount}});
 };
 if(spellSourceId===HEAL_SOURCE&&owns(caster,'cremate undead',8))
  each('cremate-undead',rank,c=>!!c.traits?.some(t=>t.trim().toLowerCase()==='undead')&&events.some(e=>e.type==='damage.after'&&typeof e.data.amount==='number'&&e.data.amount>0&&e.targetIds.includes(c.id)));
 if(spellSourceId===HARM_SOURCE&&owns(caster,'void siphon',8))
  each('void-siphon',1,c=>isLiving(c)&&events.findLast(e=>e.type==='check.degree'&&e.targetIds.includes(c.id))?.data.degree==='criticalFailure');
 return out;
}
export function applyVitalityRider(state:readonly Combatant[],change:StateChange,nowSeconds?:number):Combatant[]{
 const {recipientId,amount}=change.data,polarity=change.data.healingPolarity==='void'?'void':'vitality';
 if(typeof recipientId!=='string'||typeof amount!=='number')throw Error('Invalid vitality rider');
 if(change.data.kind==='cremate-undead')return settleCombatConditionGrants(state,recipientId,[{name:'Persistent Damage',damageFormula:String(amount),damageType:'fire',sourceId:change.entityId}]);
 if(change.data.kind==='void-siphon')return settleCombatConditionGrants(state,recipientId,[{name:'Drained',value:amount,sourceId:change.entityId}]);
 return applyCombatHealing([...state],recipientId,amount,{magical:true,healingPolarity:polarity,nowSeconds}).state;
}
/** Every creature Communal Healing may heal; the player picks. */
export function communalHealingOptions(state:readonly Combatant[],casterId:string,spellSourceId:string|undefined,targetIds:readonly string[],rangeFt:number):Combatant[]{
 return state.filter(a=>!communalHealingIssue(state,casterId,spellSourceId,targetIds,a.id,rangeFt,true));
}
/** Divine Castigation (cleric L1): Heal/Harm may gain the caster's holy or
 * unholy trait; creatures with the opposing trait then take its damage, as
 * spirit damage. The cleric's sanctification is their holy/unholy trait. */
export function castigationKind(caster:Pick<Combatant,'side'|'className'|'level'|'feats'|'traits'>):'holy'|'unholy'|undefined{
 if(!acquiredClassFeat(caster,'cleric','divine castigation',1))return;
 const t=caster.traits?.map(x=>x.toLowerCase())??[];
 return t.includes('holy')&&!t.includes('unholy')?'holy':t.includes('unholy')&&!t.includes('holy')?'unholy':undefined;
}
const spiritSteps=(x:unknown):unknown=>Array.isArray(x)?x.map(spiritSteps):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,k==='type'&&(v==='vitality'||v==='void')?'spirit':spiritSteps(v)])):x;
export function withCastigation<P extends {vitality?:{energy:'vitality'|'void';castigation?:Castigation};row:{traits:readonly string[]};steps:unknown}>(profile:P,kind:'holy'|'unholy'):P{
 if(!profile.vitality)return profile;
 return {...profile,vitality:{...profile.vitality,castigation:kind},row:{...profile.row,traits:[...new Set([...profile.row.traits,kind])]},steps:spiritSteps(profile.steps)};
}
/** Lay on Hands against a creature the champion swore vengeance on: it takes the damage as spirit. */
export function withVengeanceOath<P extends {vitality?:{energy:'vitality'|'void';castigation?:Castigation};row:{traits:readonly string[]};steps:unknown}>(profile:P,oath:{adds:readonly string[];drops:readonly string[]}):P{
 if(!profile.vitality)return profile;
 return {...profile,vitality:{...profile.vitality,castigation:'sworn'},row:{...profile.row,traits:[...new Set([...profile.row.traits.filter(t=>!oath.drops.includes(t)),...oath.adds])]},steps:spiritSteps(profile.steps)};
}
/** Channel Smite (cleric 4): a melee Strike that spends a prepared Heal or Harm.
 * The slot goes hit or miss. On a hit the target takes the 1-action spell as if
 * it failed the save, or critically failed on a critical hit. */
export const CHANNEL_SMITE='feats:o5q9FBrPsAYqEl5w';
export interface SmiteSlot {key:string;optionKey:string;rank:number;spell:'heal'|'harm'}
/** Slots the smite may spend; `key` names one in a request. A font slot goes
 * before an ordinary one of the same spell and rank, which can hold others. */
export function channelSmiteSlots(a:Combatant):SmiteSlot[]{
 const slots=buildCastOptions(a).filter(o=>(o.kind==='prepared'||o.kind==='spontaneous')&&o.usable&&!o.bondedRecall&&[HEAL_SOURCE,HARM_SOURCE].includes(o.spell.publishedSpellSourceId??''))
  .flatMap(o=>o.ranks.filter(r=>r.free>0).map(r=>({key:r.rank+'|'+o.key,optionKey:o.key,rank:r.rank,spell:o.spell.publishedSpellSourceId===HEAL_SOURCE?'heal' as const:'harm' as const,font:o.preparedPool==='divine-font'})));
 return slots.filter(s=>!slots.some(x=>x!==s&&x.spell===s.spell&&x.rank===s.rank&&(x.font&&!s.font||x.font===s.font&&slots.indexOf(x)<slots.indexOf(s)))).map(({font:_,...s})=>s);
}
export const channelSmiteSlot=(a:Combatant|undefined,key:unknown)=>a&&typeof key==='string'?channelSmiteSlots(a).find(s=>s.key===key):undefined;
/** The spell's damage, or nothing for a creature that energy does not hurt. */
export function channelSmiteDamage(a:Combatant,t:Combatant,key:string|undefined):ActivatedStrikeDamage[]{
 const slot=channelSmiteSlot(a,key),energy=slot?.spell==='harm'?'void':'vitality',castigation=castigationKind(a);
 if(!slot||vitalityEffectMode(energy,t,false,false,castigation)!=='damage')return [];
 const opposed=castigation&&t.traits?.some(x=>x.toLowerCase()===(castigation==='holy'?'unholy':'holy'));
 return [{category:'ordinary',formula:vitalSpellDice(a,slot.spell,slot.rank),damageType:opposed?'spirit':energy}];
}
/** Whether healing of this energy restores the creature. */
export const creatureCanBeHealedBy=(energy:string|undefined,a:Combatant)=>(energy==='vitality'||energy==='void')&&vitalityEffectMode(energy,a,true)==='heal';

/** Zealous Rush (L8 Cleric, reaction): right after casting a divine spell of one or more actions that
 * affects only you or your equipment, Stride up to 10 ft, or up to your full Speed if it took two or more. */
export const ZEALOUS_RUSH='feats:WRiJn6eLO76Gnuc3';
/** Records on the cast itself that it was divine and reached nobody but its caster. */
export function recordSelfCast<T extends Combatant>(caster:T,spell:Pick<SpellEntry,'tradition'|'targetType'|'areaRadiusFt'>|undefined,targetIds:readonly string[],actions:1|2|3):T{
 const recent=caster.mostRecentAction;
 if(!spell||recent?.kind!=='spell-cast'||spell.tradition!=='divine'||spell.areaRadiusFt||!(spell.targetType==='self'||spell.targetType==='singleAlly'&&targetIds.length>0)||targetIds.some(id=>id!==caster.id))return caster;
 return {...caster,mostRecentAction:{...recent,divineSelfActions:actions}};
}
/** How far the reaction may take this cleric, given the action it follows. */
export function zealousRushStrideFt(actor:Combatant,cast:Combatant['mostRecentAction']):number{
 const actions=owns(actor,'zealous rush',8)?cast?.divineSelfActions:undefined;
 return !actions?0:actions>=2?Infinity:10;
}

/** Divine Rebuttal (L6 Cleric, reaction): an ally is about to save against a magical ability of a creature beside the cleric.
 * A Strike with the deity's favored weapon that hits gives all the cleric's allies +2 circumstance to that save, +3 on a critical hit. */
export const DIVINE_REBUTTAL='reaction:divine-rebuttal';
export function divineRebuttalSaveBonus(strikeDegree:DegreeOfSuccess|undefined):0|2|3{
 return strikeDegree==='criticalSuccess'?3:strikeDegree==='success'?2:0;
}
/** Whoever may answer, with the weapon they would Strike with. */
export function divineRebuttalOptions(state:readonly Combatant[],foeId:string,savers:readonly string[],mayStrike:(cleric:Combatant,weaponId:string)=>boolean):{reactorId:string;weaponId:string}[]{
 const foe=state.find(c=>c.id===foeId);
 return !foe||foe.defeated?[]:state.flatMap(c=>{
  if(c.side===foe.side||c.defeated||!owns(c,'divine rebuttal',6)||!combatReactionEligible(c,{id:DIVINE_REBUTTAL,traits:['cleric','divine']})||creatureDistanceFt(c,foe)>5||
   !savers.some(id=>id!==c.id&&state.some(t=>t.id===id&&t.side===c.side&&!t.defeated)))return [];
  const weapon=c.weapons.find(w=>weaponReady(c,w)&&isFavoredWeapon({...c,spellcasting:c.spellcasters?.find(s=>s.fontAcquisition)},w)===true&&mayStrike(c,w.id));
  return weapon?[{reactorId:c.id,weaponId:weapon.id}]:[];
 });
}
