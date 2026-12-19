import {canRecognizeSpell,resolveSpellRecognition,RECOGNIZE_SPELL,type SpellRecognitionContext} from './spellRecognition';
import {rootMagicSaveBonus,spendRootMagicWard} from '../exploration/rootMagic';
import {BIT_OF_LUCK_SOURCE,compiledBitOfLuckAvailable,removeCompiledEffect} from '../effects/compiledEffects';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {tenaciousActive} from './fighterStances';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import type {Combatant,DegreeOfSuccess,SaveKey} from '../../../types/pf2e';
import type {Json} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import type {DieRoller} from '../resolution/checks';
import {ancestryLuckOptions,ancestryMagicSaveReactions,applyAncestryMagicSaveReaction,selectAncestryLuckRoll,spendAncestryDailyUse,type AncestryLuckName,type AncestryMagicSaveReaction} from '../../ancestryReactions';
import {createDamageWindows,paySaveHeroPoint} from './nativeDamageWindows';

export interface SaveResponseContext {save:SaveKey;traits:readonly string[];magical:boolean;sourceKind?:'spell'|'haunt';recognition?:SpellRecognitionContext}
type Check={natural:number;rollTotal:number;dc:number;degree:DegreeOfSuccess};
export interface SaveResponseReceipt {
 heroPointSpent:boolean;
 rootMagicSpent?:true;
 bitOfLuckSpent?:true;
 stalwartSong?:true;
 recognizeSpellSpent?:true;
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
const SONG='reaction:stalwart-song',RECOGNITION='reaction:recognize-spell';
function canSing(a:Combatant,c:SaveResponseContext){
 return c.traits.some(t=>t.toLowerCase()==='fear')&&tenaciousActive(a)&&
  !!ownedArchetypeGrant(a,'stalwartSong')&&combatReactionEligible(a);
}
export function saveResponsePossible(a:Combatant,c:SaveResponseContext){
 return compiledBitOfLuckAvailable(a)||canSing(a,c)||canRecognizeSpell(a,c.recognition)||canHero(a)||reactionOptions(a,c).length>0||luckOptions(a,c,'failure').length>0;
}
/** One native pre-check reaction window and one mutually exclusive fortune
 * window. The original save owner still computes modifiers, degree changes,
 * incapacitation and outcome; this adapter owns only choices and expenditure. */
export function resolveNativeSaveResponses<C extends Check>(target:Combatant,context:SaveResponseContext,
 resolve:(actor:Combatant,natural:number,extra:readonly NumericModifier[])=>C,roll:DieRoller,
 windows:ReturnType<typeof createDamageWindows>|undefined,enabled:boolean):C&SaveResponseReceipt{
 let actor=target;
 const extra:NumericModifier[]=[],receipt:SaveResponseReceipt={heroPointSpent:false};
 const ward=rootMagicSaveBonus(actor,context.sourceKind);
 if(ward){extra.push({source:'feats:22P7IFyhrF7Fbw8B',type:'circumstance',value:ward});receipt.rootMagicSpent=true;}
 if(enabled&&windows){
  const options=reactionOptions(actor,context);
  const selected=windows.chooseSaveBeforeRoll(actor,[...options.map(reactionId),...(canSing(actor,context)?[SONG]:[]),...(canRecognizeSpell(actor,context.recognition)?[RECOGNITION]:[])]);
  if(selected===RECOGNITION&&context.recognition){
   const degree=resolveSpellRecognition(actor,context.recognition,roll);
   actor=spendCombatReaction(actor);receipt.recognizeSpellSpent=true;
   if(degree==='criticalSuccess')extra.push({source:RECOGNIZE_SPELL,type:'circumstance',value:1});
  }
  if(selected===SONG){
   actor=spendCombatReaction(actor);
   extra.push({source:SONG,type:'circumstance',value:2});
   receipt.stalwartSong=true;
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
export function saveResponseData(receipt:SaveResponseReceipt):Record<string,Json>{
 return {...(receipt.rootMagicSpent?{rootMagicSpent:true}:{}),...(receipt.bitOfLuckSpent?{bitOfLuckSpent:true}:{}),...(receipt.recognizeSpellSpent?{recognizeSpellSpent:true}:{}),...(receipt.stalwartSong?{stalwartSong:true}:{}),...(receipt.heroPointSpent?{heroPointSpent:true}:{}),
  ...(receipt.ancestrySaveReaction?{ancestrySaveReaction:receipt.ancestrySaveReaction}:{}),
  ...(receipt.ancestrySaveLuck?{ancestrySaveLuck:receipt.ancestrySaveLuck,ancestryFirstDegree:receipt.ancestryFirstDegree!}:{})};
}
/** Shared mutation used for both private settlement and receipt replay. No
 * direct UI-provided choices: the root continuation re-derives every offer
 * from the authoritative actor and separately replays the recorded dice. */
export function applyNativeSaveResponses(state:readonly Combatant[],targetId:string,context:SaveResponseContext,
 data:Readonly<Record<string,Json>>,enabled:boolean):readonly Combatant[]{
 const bit=data.bitOfLuckSpent,hero=data.heroPointSpent,reaction=data.ancestrySaveReaction,luck=data.ancestrySaveLuck,first=data.ancestryFirstDegree;
 const root=data.rootMagicSpent;
 if(root!==undefined){
  const target=state.find(a=>a.id===targetId);
  if(root!==true||!target||!rootMagicSaveBonus(target,context.sourceKind))throw Error('Invalid Root Magic receipt');
  state=state.map(a=>a.id===targetId?spendRootMagicWard(a):a);
 }
 if(bit===undefined&&data.recognizeSpellSpent===undefined&&data.stalwartSong===undefined&&hero===undefined&&reaction===undefined&&luck===undefined&&first===undefined)return state;
 if(!enabled||bit!==undefined&&(bit!==true||hero!==undefined||luck!==undefined)||hero!==undefined&&hero!==true||hero===true&&luck!==undefined||(luck===undefined)!==(first===undefined))throw Error('Invalid save response receipt');
 let actor=state.find(a=>a.id===targetId);
 if(!actor||actor.side!=='pc'||actor.defeated)throw Error('Save response owner unavailable');
 if(data.recognizeSpellSpent!==undefined){
  if(data.recognizeSpellSpent!==true||data.stalwartSong!==undefined||reaction!==undefined||!canRecognizeSpell(actor,context.recognition))throw Error('Invalid Recognize Spell reaction');
  actor=spendCombatReaction(actor);
 }
 if(data.stalwartSong!==undefined){
  if(data.stalwartSong!==true||reaction!==undefined||!canSing(actor,context))throw Error('Invalid Stalwart Song reaction');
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
