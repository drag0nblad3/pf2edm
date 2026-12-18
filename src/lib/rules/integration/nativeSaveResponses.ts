import {BIT_OF_LUCK_SOURCE,compiledBitOfLuckAvailable,removeCompiledEffect} from '../effects/compiledEffects';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {tenaciousActive} from './fighterStances';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {hasActionGrant} from '../imports/actionGrants';
import {grantTemporaryPanache} from './swashbucklerReactions';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import type {Combatant,DegreeOfSuccess,SaveKey} from '../../../types/pf2e';
import type {Json} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import type {DieRoller} from '../resolution/checks';
import {ancestryLuckOptions,ancestryMagicSaveReactions,applyAncestryMagicSaveReaction,selectAncestryLuckRoll,spendAncestryDailyUse,type AncestryLuckName,type AncestryMagicSaveReaction} from '../../ancestryReactions';
import {createDamageWindows,paySaveHeroPoint} from './nativeDamageWindows';

/** spell: the save is against a spell (not merely a magical effect). */
/** turnOwnerId: whose turn it is, for effects lasting "until the end of your next turn". */
export interface SaveResponseContext {save:SaveKey;traits:readonly string[];magical:boolean;spell?:boolean;turnOwnerId?:string}
type Check={natural:number;rollTotal:number;dc:number;degree:DegreeOfSuccess};
export interface SaveResponseReceipt {
 heroPointSpent:boolean;
 bitOfLuckSpent?:true;
 stalwartSong?:true;
 divineGrace?:true;
 charmedLife?:true;
 divineAegis?:true;
 ancestrySaveReaction?:AncestryMagicSaveReaction;
 ancestrySaveLuck?:AncestryLuckName;
 ancestryFirstDegree?:DegreeOfSuccess;
}
const reactionId=(n:AncestryMagicSaveReaction)=>'reaction:ancestry-save:'+n;
const luckId=(n:AncestryLuckName)=>'fortune:ancestry-save:'+n;
const heroId='fortune:hero-point';
const degrees=['criticalSuccess','success','failure','criticalFailure'] as const;
const reactionOptions=(a:Combatant,c:SaveResponseContext)=>ancestryMagicSaveReactions(a,c.traits,c.magical);
const luckOptions=(a:Combatant,c:SaveResponseContext,d:DegreeOfSuccess)=>ancestryLuckOptions(a,{kind:'save',save:c.save},d);
const canHero=(a:Combatant)=>a.side==='pc'&&!a.defeated&&Number.isSafeInteger(a.heroPoints)&&a.heroPoints>0;
const SONG='reaction:stalwart-song';
/** Divine Grace (feats:tJduF6N83l5khRow, champion L2 reaction): before
 * rolling a save against a spell, +2 circumstance to that save. */
export const DIVINE_GRACE='reaction:divine-grace';
function canGrace(a:Combatant,c:SaveResponseContext){
 return c.spell===true&&a.side==='pc'&&!a.masterCombatantId&&!a.defeated&&hasActionGrant(a,DIVINE_GRACE)&&combatReactionEligible(a);
}
/** Charmed Life (Player Core 2 swashbuckler L2, feats:DkoxNw9tsFFXrfJY):
 * before rolling any save, +2 circumstance; on a success, panache until the
 * end of your next turn. Needs the turn owner to time that panache. */
export const CHARMED_LIFE='reaction:charmed-life';
function canCharm(a:Combatant,c:SaveResponseContext){
 return typeof c.turnOwnerId==='string'&&a.side==='pc'&&!a.masterCombatantId&&!a.defeated&&hasActionGrant(a,CHARMED_LIFE)&&combatReactionEligible(a);
}
/** Divine Aegis (Player Core 2 oracle L2, feats:xoIxiRtBVHV27Rvd): before
 * rolling a save against a nondivine magical effect, +1 circumstance. Only
 * the triggering save is modeled; the lasting +1/-1 until the oracle's next
 * turn is not (partial). It is never offered against divine effects. */
export const DIVINE_AEGIS='reaction:divine-aegis';
function canAegis(a:Combatant,c:SaveResponseContext){
 return (c.magical||c.spell===true)&&!c.traits.some(t=>t.toLowerCase()==='divine')&&!a.masterCombatantId&&!a.defeated&&acquiredClassFeat(a,'oracle','divine aegis',2)&&combatReactionEligible(a);
}
function canSing(a:Combatant,c:SaveResponseContext){
 return c.traits.some(t=>t.toLowerCase()==='fear')&&tenaciousActive(a)&&
  !!ownedArchetypeGrant(a,'stalwartSong')&&combatReactionEligible(a);
}
export function saveResponsePossible(a:Combatant,c:SaveResponseContext){
 return compiledBitOfLuckAvailable(a)||canSing(a,c)||canGrace(a,c)||canCharm(a,c)||canAegis(a,c)||canHero(a)||reactionOptions(a,c).length>0||luckOptions(a,c,'failure').length>0;
}
/** One native pre-check reaction window and one mutually exclusive fortune
 * window. The original save owner still computes modifiers, degree changes,
 * incapacitation and outcome; this adapter owns only choices and expenditure. */
export function resolveNativeSaveResponses<C extends Check>(target:Combatant,context:SaveResponseContext,
 resolve:(actor:Combatant,natural:number,extra:readonly NumericModifier[])=>C,roll:DieRoller,
 windows:ReturnType<typeof createDamageWindows>|undefined,enabled:boolean):C&SaveResponseReceipt{
 let actor=target;
 const extra:NumericModifier[]=[],receipt:SaveResponseReceipt={heroPointSpent:false};
 if(enabled&&windows){
  const options=reactionOptions(actor,context);
  const selected=windows.chooseSaveBeforeRoll(actor,[...options.map(reactionId),...(canSing(actor,context)?[SONG]:[]),...(canGrace(actor,context)?[DIVINE_GRACE]:[]),...(canCharm(actor,context)?[CHARMED_LIFE]:[]),...(canAegis(actor,context)?[DIVINE_AEGIS]:[])]);
  if(selected===SONG){
   actor=spendCombatReaction(actor);
   extra.push({source:SONG,type:'circumstance',value:2});
   receipt.stalwartSong=true;
  }
  if(selected===DIVINE_GRACE){
   actor=spendCombatReaction(actor);
   extra.push({source:DIVINE_GRACE,type:'circumstance',value:2});
   receipt.divineGrace=true;
  }
  if(selected===CHARMED_LIFE){
   actor=spendCombatReaction(actor);
   extra.push({source:CHARMED_LIFE,type:'circumstance',value:2});
   receipt.charmedLife=true;
  }
  if(selected===DIVINE_AEGIS){
   actor=spendCombatReaction(actor);
   extra.push({source:DIVINE_AEGIS,type:'circumstance',value:1});
   receipt.divineAegis=true;
  }
  const reaction=options.find(n=>reactionId(n)===selected);
  if(reaction){
   const paid=applyAncestryMagicSaveReaction(actor,reaction,context.traits,context.magical);
   actor=paid.actor;extra.push(paid.modifier);receipt.ancestrySaveReaction=reaction;
  }
 }
 // Bit of Luck is elected before the first die, not as an after-roll
 // reroll. It is exclusive with all later fortune choices.
 if(enabled&&windows&&compiledBitOfLuckAvailable(actor)&&windows.chooseSaveFortuneBeforeRoll(actor,'fortune:bit-of-luck')){
  const first=roll(20),second=roll(20);
  return {...resolve(actor,Math.max(first,second),extra),...receipt,bitOfLuckSpent:true};
 }
 const first=resolve(actor,roll(20),extra);
 if(!enabled||!windows)return {...first,...receipt};
 const luck=luckOptions(actor,context,first.degree);
 const selected=windows.chooseSaveAfterRoll(actor,first,[...(canHero(actor)?[heroId]:[]),...luck.map(luckId)]);
 if(selected===heroId)return {...resolve(actor,roll(20),extra),...receipt,heroPointSpent:true};
 const selectedLuck=luck.find(n=>luckId(n)===selected);
 if(!selectedLuck)return {...first,...receipt};
 const second=resolve(actor,roll(20),extra);
 const kept=selectAncestryLuckRoll(selectedLuck,first.natural,second.natural,n=>n===first.natural?first.degree:second.degree);
 return {...(kept===first.natural?first:second),...receipt,ancestrySaveLuck:selectedLuck,ancestryFirstDegree:first.degree};
}
export function saveResponseData(receipt:SaveResponseReceipt&{degree?:DegreeOfSuccess}):Record<string,Json>{
 const charmed=receipt.charmedLife?{charmedLife:true,...(receipt.degree==='success'||receipt.degree==='criticalSuccess'?{charmedLifePanache:true}:{})}:{};
 return {...charmed,...(receipt.bitOfLuckSpent?{bitOfLuckSpent:true}:{}),...(receipt.stalwartSong?{stalwartSong:true}:{}),...(receipt.divineGrace?{divineGrace:true}:{}),...(receipt.divineAegis?{divineAegis:true}:{}),...(receipt.heroPointSpent?{heroPointSpent:true}:{}),
  ...(receipt.ancestrySaveReaction?{ancestrySaveReaction:receipt.ancestrySaveReaction}:{}),
  ...(receipt.ancestrySaveLuck?{ancestrySaveLuck:receipt.ancestrySaveLuck,ancestryFirstDegree:receipt.ancestryFirstDegree!}:{})};
}
/** Shared mutation used for both private settlement and receipt replay. No
 * direct UI-provided choices: the root continuation re-derives every offer
 * from the authoritative actor and separately replays the recorded dice. */
export function applyNativeSaveResponses(state:readonly Combatant[],targetId:string,context:SaveResponseContext,
 data:Readonly<Record<string,Json>>,enabled:boolean):readonly Combatant[]{
 const bit=data.bitOfLuckSpent,hero=data.heroPointSpent,reaction=data.ancestrySaveReaction,luck=data.ancestrySaveLuck,first=data.ancestryFirstDegree;
 if(bit===undefined&&data.stalwartSong===undefined&&data.divineGrace===undefined&&data.charmedLife===undefined&&data.divineAegis===undefined&&hero===undefined&&reaction===undefined&&luck===undefined&&first===undefined)return state;
 if(!enabled||bit!==undefined&&(bit!==true||hero!==undefined||luck!==undefined)||hero!==undefined&&hero!==true||hero===true&&luck!==undefined||(luck===undefined)!==(first===undefined))throw Error('Invalid save response receipt');
 let actor=state.find(a=>a.id===targetId);
 if(!actor||actor.side!=='pc'||actor.defeated)throw Error('Save response owner unavailable');
 if(data.stalwartSong!==undefined){
  if(data.stalwartSong!==true||reaction!==undefined||!canSing(actor,context))throw Error('Invalid Stalwart Song reaction');
  actor=spendCombatReaction(actor);
 }
 if(data.divineGrace!==undefined){
  if(data.divineGrace!==true||reaction!==undefined||data.stalwartSong!==undefined||!canGrace(actor,context))throw Error('Invalid Divine Grace reaction');
  actor=spendCombatReaction(actor);
 }
 if(data.charmedLife!==undefined||data.charmedLifePanache!==undefined){
  if(data.charmedLife!==true||data.charmedLifePanache!==undefined&&data.charmedLifePanache!==true||reaction!==undefined||data.stalwartSong!==undefined||data.divineGrace!==undefined||!canCharm(actor,context))throw Error('Invalid Charmed Life reaction');
  actor=spendCombatReaction(actor);
  if(data.charmedLifePanache===true)actor=grantTemporaryPanache(actor,context.turnOwnerId);
 }
 if(data.divineAegis!==undefined){
  if(data.divineAegis!==true||reaction!==undefined||data.stalwartSong!==undefined||data.divineGrace!==undefined||data.charmedLife!==undefined||!canAegis(actor,context))throw Error('Invalid Divine Aegis reaction');
  actor=spendCombatReaction(actor);
 }
 if(reaction!==undefined){
  const selected=reactionOptions(actor,context).find(n=>n===reaction);
  if(!selected)throw Error('Ancestry save reaction no longer available');
  actor=applyAncestryMagicSaveReaction(actor,selected,context.traits,context.magical).actor;
 }
 if(luck!==undefined){
  const degree=degrees.find(d=>d===first);
  const selected=degree&&luckOptions(actor,context,degree).find(n=>n===luck);
  if(!selected)throw Error('Ancestry fortune no longer available');
  actor={...actor,daily:spendAncestryDailyUse(actor.daily,selected)};
 }
 if(bit===true){
  if(!compiledBitOfLuckAvailable(actor)||!actor.compiledEffects)throw Error('Bit of Luck no longer available');
  const group=actor.compiledEffects.groups.find(g=>g.sourceId===BIT_OF_LUCK_SOURCE&&!g.auraParent);
  if(!group)throw Error('Missing Bit of Luck source group');
  const effects=removeCompiledEffect(actor.compiledEffects,group.id,group.ownerId).state;
  actor={...actor,compiledEffects:effects.groups.length?effects:undefined};
 }
 const next=state.map(a=>a.id===targetId?actor!:a);
 return paySaveHeroPoint(next,targetId,hero===true);
}
