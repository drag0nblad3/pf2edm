import type {Combatant,InventoryItemEntry,CharacterSheet} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {resonantStone} from '../../aeonStoneSockets';
import {armorSpellheart} from '../effects/spellhearts';
import {wornAttacks,wornDefense,wornMatches} from '../imports/wornCatalog';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';

/** Worn passive equipment effects use the same physical link and source
 * validation. Triggered activations are intentionally separate. Constant
 * resistances come from the item's compiled entry; the rows below are effects
 * no Rule Element states. */
const HARM_SPELL_ID='spells:wdA52JJnsuQWeyqz';
const HEAL_SPELL_ID='spells:rfZpqmj0AIIdkVIs';
const profiles:Readonly<Record<string,{healingAmplification?:true;persistentRecovery?:{damageType:string;ordinary:number;assisted:number};ignoreSkillConditionOne?:true;friendlySplashResistance?:number;channelProtection?:number;impulseAttack?:number;repairScale?:true;subsistMultiplier?:number;trackRetryMinutes?:number;fundamentalMirror?:true;dimLightRadius?:number;saveBonus?:{value:number;scope:'allied-spell'|'holy-unholy';evidence:string};evidence:string}>>={
 'equipment:YVtXlsEWb3NIkDyy':{dimLightRadius:20,evidence:'The symbol casts dim light in a @Template[emanation|distance:20].'},
 'equipment:RgNBGpBc9G2yw1C2':{repairScale:true,evidence:'increase the Hit Points restored to 10 + 10 per proficiency rank on a success or 15 + 15 per proficiency rank on a critical success.'},
 'equipment:mvMeloQxSiEGIlhL':{subsistMultiplier:2,evidence:'you can feed twice as many additional creatures.'},
 'equipment:ZEqAx8jEc6zhX3V1':{trackRetryMinutes:30,evidence:'you can try again after 30 minutes rather than an hour.'},
 'equipment:DwMXEqy7Ws8NYQQh':{fundamentalMirror:true,evidence:"Any fundamental runes on the weapon in the hand wearing the iron ring are suppressed."},
 'equipment:ioiMUDqv85BI4shY':{impulseAttack:1,evidence:'+1 item bonus to your impulse attack modifier (but not to your impulse DC)'},
 'equipment:RC3axCXEWwiSEEUl':{impulseAttack:2,evidence:'+2 item bonus to your impulse attack modifier (but not to your impulse DC)'},
 'equipment:PdTOhCwNutBjmEkh':{persistentRecovery:{damageType:'bleed',ordinary:10,assisted:5},evidence:'Your flat check to remove persistent bleed damage is DC 10 instead of DC 15, which is reduced to DC 5 if another creature uses a particularly appropriate action to help.'},
 'equipment:3obTVPkQ5mGwXJat':{ignoreSkillConditionOne:true,evidence:'You can ignore status penalties to skill checks from Clumsy 1, Enfeebled 1, Frightened 1, Sickened 1, and Stupefied 1 conditions as long as the value of that condition is 1.'},
 'equipment:Uc88bGfysDAeaAD8':{friendlySplashResistance:3,saveBonus:{value:1,scope:'allied-spell',evidence:"+1 circumstance bonus to Reflex saves against your own spells, as well as those of your allies"},evidence:'resistance 3 to splash damage from your own alchemical items and those of your allies'},
 'equipment:LD2cFdr3IntL71oP':{friendlySplashResistance:10,saveBonus:{value:2,scope:'allied-spell',evidence:"+2 circumstance bonus to Reflex saves against your own spells, as well as those of your allies"},evidence:'resistance 10 to splash damage from your own alchemical items and those of your allies'},
 'equipment:BHjJpNILf85M2LJE':{saveBonus:{value:1,scope:'holy-unholy',evidence:'a +1 circumstance bonus to saves against holy and unholy effects.'},evidence:'This tarnished necklace can be attuned only by someone who is holy or unholy.'},
 'equipment:3vxoffA4slKHXtj2':{channelProtection:5,evidence:"gain resistance 5 against damage from @UUID[Compendium.pf2e.spells-srd.Item.Harm] spells if you're living, or against @UUID[Compendium.pf2e.spells-srd.Item.Heal] spells if you're undead."},
 'equipment:ZtiSyJMXellZRPRB':{healingAmplification:true,evidence:'Whenever you regain Hit Points, you regain an additional 1 Hit Point for each 10 Hit Points regained (minimum 1 additional Hit Point).'},
};
type Row=Partial<typeof profiles[string]>;
function profile(id:string|undefined){
 if(!id)return;
 const defense=wornDefense(id),own=defense?.invested||defense?.affixed?defense:wornAttacks(id)?.invested?wornAttacks(id):undefined;
 if(!Object.hasOwn(profiles,id))return own?{source:{id,n:own.name,d:''},row:{} as Row,resistances:defense?.resistances??[]}:undefined;
 const source=lookupEquipment(id),row:Row&{evidence:string}=profiles[id];
 if(source?.type!=='equipment'||!source.usage?.startsWith('worn')||!source.t.includes('invested')||!source.d.includes(row.evidence))return;
 return {source:{id:source.id,n:source.n,d:source.d},row:row as Row,resistances:defense?.resistances??[]};
}
/** The forms an item comes in, such as the energies a charm can resist. */
export const wornForms=(id:string|undefined):string[]=>id?[...new Set((wornDefense(id)?.resistances??[]).flatMap(r=>r.madeFor??[]))]:[];
/** Shops and loot do not say which form an item has, so its owner records it once. */
export const needsWornForm=(item:InventoryItemEntry):boolean=>{const forms=wornForms(item.equipmentSourceId);return forms.length>0&&!forms.includes(item.madeFor!);};
export function wornPassiveSource(item:InventoryItemEntry,items:readonly InventoryItemEntry[]){
 const p=profile(item.equipmentSourceId);
 if(wornDefense(item.equipmentSourceId??'')?.affixed)return armorSpellheart(items)?.id===item.id?{id:item.equipmentSourceId!}:undefined;
 if(!p||item.name!==p.source.n||item.quantity!==1||item.carryState!=='worn'||!item.invested||item.containerId||item.linkedConsumableId||item.linkedWeaponId||item.linkedShield)return;
 const resonant=!!item.aeonSocketId&&resonantStone(items)?.id===item.id;
 if(item.aeonSocketId&&!resonant)return;
 const madeFor=wornForms(p.source.id).find(f=>f===item.madeFor);
 return {id:p.source.id,...(madeFor?{madeFor}:{}),...(resonant&&p.row.healingAmplification?{resonant:true as const}:{})};
}
type Owner=Partial<Pick<Combatant,'side'|'masterCombatantId'|'carriedItems'|'heldItemHands'>>;
function activePassives(actor:Owner){
 if(actor.side!=='pc'||actor.masterCombatantId)return [];
 const items=actor.carriedItems??[];
 return items.flatMap(i=>{
  const p=profile(i.wornPassiveSourceId);
  return p&&p.source.n===i.name&&!i.drawAllowed&&!i.borrowed&&!i.initialContainerId&&!actor.heldItemHands?.[i.id]&&items.filter(k=>k.id===i.id).length===1?[{...p,resistances:p.resistances.filter(r=>!r.madeFor||r.madeFor===i.wornPassiveMadeFor),resonant:i.wornPassiveResonant===true}]:[];
 });
}
/** The unarmed attacks of what the wearer has worn and invested. */
export const wornStrikes=(actor:Owner)=>activePassives(actor).flatMap(p=>(wornAttacks(p.source.id)?.strikes??[]).map(strike=>({sourceId:p.source.id,strike})));
type PassiveKey='repairScale'|'subsistMultiplier'|'trackRetryMinutes'|'fundamentalMirror'|'dimLightRadius';
/** Shared worn effect authority across live combat and structured campaign inventory. */
export function wornPassiveValue(owner:Owner|Pick<CharacterSheet,'inventory'>,key:PassiveKey):number{
 const rows='inventory' in owner?(owner.inventory??[]).flatMap(item=>{
  const p=profile(item.equipmentSourceId);
  return p&&wornPassiveSource(item,owner.inventory??[])&&(owner.inventory??[]).filter(i=>i.id===item.id).length===1?[p.row]:[];
 }):activePassives(owner as Owner).map(p=>p.row);
 return Math.max(0,...rows.map(r=>Number(r[key]??0)));
}
/** Encounter-start links are checked against the actual sheet. Resistance
 * uses the common strongest-value IWR owner. */
export function wornEquipmentResistances(actor:Owner){
 return activePassives(actor).flatMap(({row,source,resonant,resistances})=>[...resistances.filter(r=>!r.predicate&&r.type!=='persistent-damage').map(({type,value})=>({type,value})),...(
  row.healingAmplification&&resonant&&source.d.includes('The resonant power grants you resistance 5 to void damage.')?[{type:'void',value:5}]:[])]);
}
/** Only increase actual restored HP, not a rolled amount that exceeded the
 * recipient's healing cap. Repeated copies do not multiply the same effect. */
export function wornHealingAmplification(actor:Owner,restored:number):number{
 return Number.isSafeInteger(restored)&&restored>0&&activePassives(actor).some(p=>p.row.healingAmplification)?Math.max(1,Math.floor(restored/10)):0;
}

/** Applies to persistent ticks only; never project as ordinary damage resistance. */
export function wornPersistentResistance(actor:Owner):number{
 return Math.max(0,...activePassives(actor).flatMap(p=>p.resistances.filter(r=>!r.predicate&&r.type==='persistent-damage').map(r=>r.value)));
}

/** Published fixed DC replaces the usual flat-check DC modifiers, including
 * on appropriate assistance. No impact on other damage types. */
export function wornPersistentRecoveryDC(actor:Owner,type:string,assisted=false):number|undefined{
 const rows=activePassives(actor).flatMap(p=>p.row.persistentRecovery?.damageType===type?[p.row.persistentRecovery]:[]);
 return rows.length?Math.min(...rows.map(r=>assisted?r.assisted:r.ordinary)):undefined;
}
export function wornIgnoresMinorSkillCondition(actor:Owner):boolean{
 return activePassives(actor).some(p=>p.row.ignoreSkillConditionOne);
}

/** Scoped damage defenses require the authoritative source and event context. */
export function wornContextualResistances(actor:Owner&Partial<Pick<Combatant,'traits'>>,source:Pick<Combatant,'side'|'traits'>|undefined,context:{alchemicalSplash?:true;direct:boolean;damageType:string;spellSourceId?:string}){
 if(!context.direct)return [];
 const active=activePassives(actor);
 const splash=source&&source.side===actor.side&&context.alchemicalSplash===true?Math.max(0,...active.map(p=>p.row.friendlySplashResistance??0)):0;
 const origin=(source?.traits??[]).map(t=>'origin:trait:'+t.trim().toLowerCase());
 const scoped=active.flatMap(p=>p.resistances.filter(r=>r.predicate&&wornMatches(r.predicate,origin,{})).map(({type,value})=>({type,value})));
 const undead=!!actor.traits?.some(t=>t.trim().toLowerCase()==='undead');
 const channelApplies=context.spellSourceId===HARM_SPELL_ID&&!undead||context.spellSourceId===HEAL_SPELL_ID&&undead;
 const channel=channelApplies?Math.max(0,...active.map(p=>p.row.channelProtection??0)):0;
 return [...(splash?[{type:context.damageType,value:splash}]:[]),...scoped,...(channel?[{type:context.damageType,value:channel}]:[])];
}

/** Only the actual impulse attack consumer calls this; class DC and other
 * attacks do not inherit it. Item bonuses compete rather than adding. */
export function wornImpulseAttackBonus(actor:Owner,existing:readonly NumericModifier[]=[]):number{
 const candidates:NumericModifier[]=activePassives(actor).flatMap(({row,source})=>row.impulseAttack?[{source:source.id,type:'item',value:row.impulseAttack}]:[]);
 return stackModifiers([...existing,...candidates]).total;
}

/** Source-owned, typed save contributions. An actual spell origin is supplied
 * only by the spell check owner; an arbitrary magical effect is not a spell.
 * The Symbol's attunement restriction is independent of the effect's traits. */
export function wornContextualSaveModifiers(actor:Owner&Pick<Combatant,'traits'>,save:'fortitude'|'reflex'|'will',traits?:readonly string[],spellOrigin?:Partial<Pick<Combatant,'id'|'side'>>):NumericModifier[]{
 const hasSanctification=(values:readonly string[]|undefined)=>values?.some(t=>['holy','unholy'].includes(t.trim().toLowerCase()))===true;
 return activePassives(actor).flatMap(({row,source})=>{
  const bonus=row.saveBonus;
  if(!bonus||!source.d.includes(bonus.evidence))return [];
  const applies=bonus.scope==='allied-spell'?save==='reflex'&&!!spellOrigin?.id&&spellOrigin.side===actor.side:
   hasSanctification(actor.traits)&&hasSanctification(traits);
  return applies?[{source:source.id+':save',type:'circumstance' as const,value:bonus.value}]:[];
 });
}
