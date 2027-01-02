import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {runningSpellRank} from '../imports/liveEffectRules';
import {APPARITION_POOL} from '../../animistPractices';
import {hasScopedEffect,refreshScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';

/** What some spells let their caster do as part of casting or Sustaining them,
 * at no further cost. The free action itself is the ordinary one: an open gift
 * pays for it where every action is paid (combatActionDebit.ts). */
export const SUSTAINED_GIFT='Sustained Gift' as const;
export const RIVER='spells:ew4ToaTU3o8ahKio',ANEMOS='spells:x2Gf3lt64eoMocMd',DARK_FORM='spells:wTldMJx0vyBAehrI',PROPHETS='spells:h2DLv8TQV0Z83tQp',
 GARDEN='spells:w4M6Vqvq8k6MOFvj',EARTHS_BILE='spells:PrlR2sLWeiuTcPF2',STORE_TIME='spells:FZMVLL7HvasjiM6D',MIRRORS='spells:cuKVbWWNzJj1GDpZ',EMBODIMENT='spells:X4On99Nti8gjWywG',WORKSHOP='spells:rzcXUF5YmJYxgxEa',WHISPERS='spells:t1e3U2eluRsp2izf',FOREST_FORM='spells:BhJtCTLbngvZm8EA',AGILE_FEET='spells:cOjlzWerBwbPWVkX',UNIMPEDED_STRIDE='spells:gwOYh5zMVZB0HNcT';
export const GARDEN_PULSE=GARDEN+':pulse',TOXIC_PROPHECY=PROPHETS+':toxic-prophecy',BILE_BURST=EARTHS_BILE+':burst',CHANGE_SHAPE=FOREST_FORM+':change-shape';
interface GiftProfile {readonly name:string;/** Casting the spell gives it too. */readonly cast:boolean;/** Every Sustain, not only the first each round. */readonly each?:true;
 /** The actions it pays for; one of them. */readonly actions:readonly string[];/** What the caster is told they can do now. */readonly offer:string;/** What the caster has until the end of the turn. */readonly until?:Pick<ConditionInstance,'name'|'value'>}
const profiles:Readonly<Record<string,GiftProfile>>={
 [RIVER]:{name:'River Carving Mountains',cast:true,each:true,actions:['stride','climb','fly','swim'],offer:'Stride for free now, or Burrow, Climb, Fly or Swim with that Speed. The squares you enter become difficult terrain.'},
 [ANEMOS]:{name:'Gift of the Anemos',cast:true,each:true,actions:['step','shove','leap'],offer:'Step, jump 10 feet, or Shove a creature within 10 feet with your spell attack modifier, for free now.'},
 [DARK_FORM]:{name:'Devouring Dark Form',cast:false,actions:['grapple'],offer:'Grapple a creature within reach of your tentacle for free now.'},
 [PROPHETS]:{name:'Crown of Prophets',cast:true,actions:['recall-knowledge',TOXIC_PROPHECY],offer:'Recall Knowledge with Dubious Knowledge, or use Toxic Prophecy, for free now.'},
 [GARDEN]:{name:'Garden of Healing',cast:true,actions:[GARDEN_PULSE],offer:'The garden heals each creature in it.'},
 [EARTHS_BILE]:{name:'Earth’s Bile',cast:true,actions:[BILE_BURST],offer:'Choose a 10-foot burst within 30 feet.'},
 [FOREST_FORM]:{name:'Darkened Forest Form',cast:false,each:true,actions:[CHANGE_SHAPE],offer:'You can change to another of its shapes now.'},
 [STORE_TIME]:{name:'Store Time',cast:true,actions:[],offer:'You have a bonus reaction for an animist or apparition reaction.'},
 [AGILE_FEET]:{name:'Agile Feet',cast:true,actions:['stride','step','tumble','burrow','climb','fly','swim'],offer:'Stride, Step or Tumble Through for free now, or Burrow, Climb, Fly or Swim with that Speed. You ignore difficult terrain and have 5 more feet of Speed this turn.',until:{name:'Quick Footed',value:5}},
 [UNIMPEDED_STRIDE]:{name:'Unimpeded Stride',cast:true,actions:['stride'],offer:'Stride for free now, ignoring difficult terrain and any circumstance or status penalties to your Speed.'},
 [MIRRORS]:{name:'Trickster’s Mirrors',cast:true,each:true,actions:[],offer:''},
};
/** In a battle form of the spell, each Sustain gives a Strike instead. */
const darkStrike:GiftProfile={...profiles[DARK_FORM],each:true,actions:['strike'],offer:'Strike a creature within your reach for free now.'};
/** Pack Movement (beastmaster 8) owes the beastmaster and the companion a Stride each, then a Strike each. */
export const PACK_MOVEMENT='feats:QBOhIDAIvpHUGSji',PACK_STRIKE=PACK_MOVEMENT+':strike';
const pack:Readonly<Record<string,GiftProfile>>={
 [PACK_MOVEMENT]:{name:'Pack Movement',cast:true,actions:['stride','climb','fly','swim'],offer:'Move now. You and your companion both move, then may Strike.'},
 [PACK_STRIKE]:{name:'Pack Movement',cast:true,actions:['strike'],offer:'Once both have moved, make a melee Strike against a creature you can both reach.'},
};
/** `shared`: ways of moving besides Stride that both of them have. */
export const owePackMovement=(actor:Combatant,ownerId:string,shared:readonly string[]):Combatant=>({...closeGifts(actor),conditions:[...closeGifts(actor).conditions,
 {name:SUSTAINED_GIFT,sourceId:PACK_MOVEMENT,applicationId:'gift:'+PACK_MOVEMENT,note:['stride',...shared].join(),durationRounds:1,expiresOnId:ownerId,expiresAt:'end'}]});
const profileOf=(actor:Combatant,sourceId:string):GiftProfile|undefined=>pack[sourceId]??(sourceId===DARK_FORM&&actor.battleForm?.sourceId===DARK_FORM?darkStrike:profiles[sourceId]);
export const isVesselGift=(sourceId:string)=>sourceId in profiles;
const plain=(kind:string)=>kind.startsWith('basic:')?kind.slice(6):kind;
const isGift=(c:ConditionInstance)=>c.name===SUSTAINED_GIFT;
const mark=(ownerId:string,sourceId:string,option:string)=>({ownerId,sourceId,targetId:ownerId,option});
const has=(actor:Combatant,sourceId:string,option:string)=>hasScopedEffect(actor.sourceScopedEffects??[],mark(actor.id,sourceId,option));

/** The gift that is open now and not yet used. */
export function openGift(actor:Combatant):{sourceId:string;name:string;offer:string;actions:readonly string[]}|undefined{
 const sourceId=actor.conditions?.find(c=>isGift(c)&&c.value===undefined)?.sourceId,profile=sourceId===undefined?undefined:profileOf(actor,sourceId);
 return profile&&{sourceId:sourceId!,...profile};
}
/** The open gift that pays for this one-action activity. */
export function giftPaying(actor:Combatant,kind:string):string|undefined{
 const gift=openGift(actor),action=plain(kind);
 if(!gift?.actions.includes(action)||(gift.sourceId===RIVER||gift.sourceId===AGILE_FEET)&&(action==='climb'||action==='swim'||action==='fly')&&!actor.alternateSpeeds?.[action])return;
 if(gift.sourceId===PACK_MOVEMENT&&!actor.conditions.find(c=>isGift(c)&&c.sourceId===PACK_MOVEMENT)?.note?.split(',').includes(action))return;
 return gift.sourceId;
}
export const giftOpenFor=(actor:Combatant|undefined,sourceId:string)=>!!actor&&openGift(actor)?.sourceId===sourceId;
/** Actions the spell also changes: the gift stays marked in use until they are done. */
const shaped=(sourceId:string,action:string|undefined)=>sourceId===RIVER||sourceId===UNIMPEDED_STRIDE||sourceId===ANEMOS&&(action==='shove'||action==='leap')||sourceId===DARK_FORM&&action!=='strike';
/** Used, by this action when it paid for one. */
export function spendGift<T extends Combatant>(actor:T,sourceId:string,kind?:string):T{
 const action=kind===undefined?undefined:plain(kind);
 if(sourceId===PACK_MOVEMENT&&kind!==undefined)return {...actor,conditions:actor.conditions.map(c=>isGift(c)&&c.sourceId===sourceId?{...c,sourceId:PACK_STRIKE,applicationId:'gift:'+PACK_STRIKE,note:undefined}:c)};
 const next={...actor,conditions:actor.conditions.flatMap(c=>!isGift(c)||c.sourceId!==sourceId?[c]:kind!==undefined&&c.value===undefined&&shaped(sourceId,action)?[{...c,value:1}]:[])};
 return sourceId===PROPHETS&&action==='recall-knowledge'?{...next,sourceScopedEffects:refreshScopedEffect(next.sourceScopedEffects??[],mark(actor.id,PROPHETS,ADVICE),{kind:'turns',actorId:actor.id,boundary:'end',remaining:1})}:next;
}
/** Any paid action passes the moment by. */
export const closeGifts=<T extends Pick<Combatant,'conditions'>>(actor:T):T=>actor.conditions?.some(isGift)?{...actor,conditions:actor.conditions.filter(c=>!isGift(c))}:actor;
/** The action in progress is one that this spell pays for and changes. */
export const giftInUse=(actor:Combatant|undefined,sourceId:string):boolean=>!!actor?.conditions?.some(c=>isGift(c)&&c.sourceId===sourceId&&c.value===1);
/** This action is, or would be, the one the spell pays for and changes. */
export const giftShapes=(actor:Combatant,sourceId:string,kind:string):boolean=>giftInUse(actor,sourceId)||giftPaying(actor,kind)===sourceId&&shaped(sourceId,plain(kind));
/** This movement ignores difficult terrain and typed Speed penalties. */
export const stridesUnimpeded=(actor:Combatant,mode:string):boolean=>mode==='stride'&&!!actor.conditions?.some(isGift)&&giftShapes(actor,UNIMPEDED_STRIDE,'stride');
/** The gust carries its caster 10 feet, however far they could Leap themselves. */
export const gustLeapFt=(actor:Combatant):number|undefined=>giftShapes(actor,ANEMOS,'leap')?10:undefined;
/** The serpents' advice: Dubious Knowledge while they offer it, then until the end of the turn. */
export const serpentineAdvice=(actor:Combatant):boolean=>giftPaying(actor,'recall-knowledge')===PROPHETS||!!actor.sourceScopedEffects?.length&&has(actor,PROPHETS,ADVICE);
/** The spellcasting that vessel spells use. */
export const vesselPool=(actor:Combatant)=>actor.spellcasters?.find(c=>c.name===APPARITION_POOL)??actor.spellcasters?.[0];

const ADVICE='serpentine-advice',GIVEN='given-this-round',BONUS='bonus-reaction',REFLECTIONS='mirrors:';
/** Whether Sustaining the spell now would give something beyond its duration. */
export const sustainGives=(actor:Combatant,sourceId:string):boolean=>{
 const p=profileOf(actor,sourceId);
 return !!p&&(p.each?sourceId!==MIRRORS||mirrorCount(actor)<3:!has(actor,sourceId,GIVEN));
};
/** Casting or Sustaining the spell gives its caster what its text promises. */
export function giveGift(state:readonly Combatant[],actorId:string,sourceId:string,on:'cast'|'sustain'):Combatant[]{
 if(!isVesselGift(sourceId))return [...state];
 return state.map(actor=>{
  if(actor.id!==actorId)return actor;
  const profile=profileOf(actor,sourceId)!;
  let next=closeGifts(actor);
  if(on==='cast')next={...next,sourceScopedEffects:removeScopedSource(next.sourceScopedEffects??[],actorId,sourceId)};
  if(on==='cast'&&!profile.cast||on==='sustain'&&!sustainGives(next,sourceId))return next;
  const until=(option:string,rounds=1)=>{next={...next,sourceScopedEffects:refreshScopedEffect(next.sourceScopedEffects??[],mark(actorId,sourceId,option),{kind:'turns',actorId,boundary:'start',remaining:rounds})};};
  if(sourceId===MIRRORS){const count=on==='cast'?1:mirrorCount(next)+1;next=withMirrors(next,Math.min(3,count));}
  else if(!profile.each)until(GIVEN);
  if(sourceId===STORE_TIME)until(BONUS);
  if(profile.until)next={...next,conditions:[...next.conditions.filter(c=>c.name!==profile.until!.name),{...profile.until,sourceId:actorId,applicationId:sourceId,durationRounds:1,expiresOnId:actorId,expiresAt:'end'}]};
  if(profile.actions.length)next={...next,conditions:[...next.conditions,{name:SUSTAINED_GIFT,sourceId,applicationId:'gift:'+sourceId,durationRounds:1,expiresOnId:actorId,expiresAt:'end'}]};
  return next;
 });
}

// ---- Trickster's Mirrors
/** How many mirrors still stand around the caster. */
export function mirrorCount(actor:Combatant):number{
 if(!actor.sourceScopedEffects?.length||runningSpellRank(actor,MIRRORS)===undefined)return 0;
 return [3,2,1].find(n=>has(actor,MIRRORS,REFLECTIONS+n))??0;
}
export function withMirrors(actor:Combatant,count:number):Combatant{
 const rest=removeScopedSource(actor.sourceScopedEffects??[],actor.id,MIRRORS);
 return {...actor,sourceScopedEffects:count?refreshScopedEffect(rest,mark(actor.id,MIRRORS,REFLECTIONS+count),{kind:'turns',actorId:actor.id,boundary:'start',remaining:11}):rest};
}

// ---- Store Time
/** Store Time's extra reaction, for animist and apparition reactions only. */
export const hasStoredReaction=(actor:Combatant,actionId:string):boolean=>actionId==='reaction:reactive-strike'&&!!actor.sourceScopedEffects?.length&&has(actor,STORE_TIME,BONUS)&&runningSpellRank(actor,EMBODIMENT)!==undefined;
export function spendStoredReaction(actor:Combatant):Combatant{
 const id=JSON.stringify([actor.id,STORE_TIME,actor.id,BONUS]);
 return {...actor,sourceScopedEffects:(actor.sourceScopedEffects??[]).filter(e=>e.id!==id)};
}
