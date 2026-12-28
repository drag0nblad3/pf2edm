import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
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

/** Restorative Channel (L8 Cleric, feats:0PcVi7eav6PMLOPl): sacrifice a Healing Font Heal slot
 * to cast Cleanse Affliction, Clear Mind, Sound Body, or Sure Footing at that slot's rank. */
export const RESTORATIVE_CHANNEL_SPELLS=['Cleanse Affliction','Clear Mind','Sound Body','Sure Footing'] as const;
export function restorativeChannelOptions(actor:Combatant):{slotKey:string;rank:number;spells:readonly string[]}[]{
 if(!owns(actor,'restorative channel',8))return [];
 return buildCastOptions(actor)
  .filter(o=>o.preparedPool==='divine-font'&&o.usable&&o.spell.publishedSpellSourceId===HEAL_SOURCE)
  .flatMap(o=>o.ranks.filter(r=>r.free>0).map(r=>({slotKey:r.rank+'|'+o.key,rank:r.rank,spells:RESTORATIVE_CHANNEL_SPELLS})));
}

/** Zealous Rush (L8 Cleric, feats:WRiJn6eLO76Gnuc3, reaction): after casting a 1+ action divine spell
 * affecting only you or your equipment, Stride up to 10 ft (or full Speed if 2+ actions). */
export function zealousRushStrideFt(actor:Combatant,spellActionCost:number,tradition:string,selfOrEquipmentOnly:boolean):number{
 if(!owns(actor,'zealous rush',8)||!actor.reactionAvailable||tradition!=='divine'||!selfOrEquipmentOnly||spellActionCost<1)return 0;
 return spellActionCost>=2?Math.max(0,actor.speedFt):Math.min(10,Math.max(0,actor.speedFt));
}

/** Divine Rebuttal (L6 Cleric, feats:iLFK11lcw5hViTBS, reaction): Strike an adjacent foe whose magical
 * ability forces an ally's save using deity's favored weapon; +2 (+3 on crit) circumstance bonus to that save. This helper is not yet wired to a reaction. */
export function divineRebuttalSaveBonus(strikeDegree:DegreeOfSuccess):0|2|3{
 return strikeDegree==='criticalSuccess'?3:strikeDegree==='success'?2:0;
}
export function canUseDivineRebuttal(actor:Combatant,enemy:Combatant):boolean{
 return owns(actor,'divine rebuttal',6)&&!!actor.reactionAvailable&&!actor.defeated&&!enemy.defeated&&enemy.side!==actor.side&&creatureDistanceFt(actor,enemy)<=5;
}
