import {SPELL_RETALIATION,spellRetaliationReady,spellRetaliationOwnerReady,CAPTURE_MAGIC,captureMagicOwnerReady,captureMagicAmplificationReady,amplifyCapturedMagic} from './magusFollowups';
import {PUT_OFF_CHOICE,type PutOffEffect} from '../combat/suppressedEffects';
import {AMPED_GUIDANCE,ampedGuidanceBonus,ampedGuidanceCasters,payAmpedGuidance} from './ampedGuidance';
import {SAVE_AID,paySaveAid,planSkillAid,saveAidSkill,saveAiders} from './preparedAid';
import {spendNextSave} from './monsterHunter';
import {openVessel} from './emptyVessel';
import {applyCombatConditionGrants,settleCombatConditionGrants} from './combatConditionGrants';
import {NANITE_SURGE} from './skillSurge';
import {absoluteActionReady,spendAbsoluteAction} from './timedActionCooldown';
import {cannotAct} from '../combat/conditionState';
import {canConcentrateWhileRaging} from '../../playerBarbarianRules';
import {canRecognizeSpell,quickRecognitionAvailable,paySpellRecognition,resolveSpellRecognition,RECOGNIZE_SPELL,type SpellRecognitionContext} from './spellRecognition';
import {rootMagicSaveBonus,spendRootMagicWard} from '../exploration/rootMagic';
import {BIT_OF_LUCK_SOURCE,compiledBitOfLuckAvailable,removeCompiledEffect} from '../effects/compiledEffects';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {tenaciousActive} from './fighterStances';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {hasActionGrant} from '../imports/actionGrants';
import {grantTemporaryPanache} from './swashbucklerReactions';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import type {Combatant,ConditionInstance,DegreeOfSuccess,GridTile,SaveKey} from '../../../types/pf2e';
import type {Json} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import {evaluateCheckDegree,type DieRoller} from '../resolution/checks';
import {counteract} from '../effects/counteract';
import {ownsReactionItem} from './reactionItems';
import {applyCombatDamage} from './combatDamage';
import {classOrSpellDC,resolveRolledEffectSave} from '../combat/statistics';
import {isMagicalSaveEffect,ancestryLuckOptions,ancestryMagicSaveReactions,applyAncestryMagicSaveReaction,applySpellSurvivor,hasSpentAncestryDailyUse,ownsAncestryAbility,bolsterUnwaveringResilience,selectAncestryLuckRoll,spendAncestryDailyUse,type AncestryLuckName,type AncestryMagicSaveReaction} from '../../ancestryReactions';
import {createDamageWindows,paySaveHeroPoint} from './nativeDamageWindows';
import {bloodRisingChoices,settleBloodRising} from './sorcererBloodMagic';
import {formationTraining} from '../../ancestryCombatPassives';
import {hasCondition} from '../combat/conditionState';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {isNear} from '../combat/gridGeometry';
import {hasScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';

/** spell: the save is against a spell (not merely a magical effect). */
/** turnOwnerId: whose turn it is, for effects lasting "until the end of your next turn". */
/** spellTradition/targeted/originId/encounterId: facts about a triggering spell (Blood Rising). */
/** sourceKind: a haunt (Root Magic); spells use spell:true. recognition: Recognize Spell facts. */
export interface SaveResponseContext {save:SaveKey;traits:readonly string[];magical:boolean;spell?:boolean;harmful?:boolean;sourceKind?:'haunt';fromUndead?:boolean;/** Every condition some result of the save would give. */inflicts?:readonly string[];recognition?:SpellRecognitionContext;turnOwnerId?:string;spellTradition?:'arcane'|'divine'|'occult'|'primal';targeted?:boolean;originId?:string;encounterId?:string;/** Campaign time, for a benefit once an hour or a minute; without it none is offered. */nowSeconds?:number;/** Set when the effect can wait until the target's next turn. */putOff?:PutOffEffect}
/** Root Magic wards against spells and haunts only. */
const rootMagicKind=(c:SaveResponseContext)=>c.spell===true?'spell' as const:c.sourceKind;
type Check={natural:number;rollTotal:number;dc:number;degree:DegreeOfSuccess};
export interface SaveResponseReceipt {
 heroPointSpent:boolean;
 resounding?:true;
 spellRetaliationDegree?:'success'|'criticalSuccess';
 captureMagicDegree?:'success'|'criticalSuccess';
 rootMagicSpent?:true;
 bitOfLuckSpent?:true;
 stalwartSong?:true;
 recognizeSpellSpent?:true;
 recognizeSpellQuick?:true;
 divineGrace?:true;
 charmedLife?:true;
 divineAegis?:true;
 inspiringResilience?:true;
 /** The ally who Aided this save, and what that was worth. */
 saveAid?:{aiderId:string;value:number};
 bloodRising?:string;
 ancestrySaveReaction?:AncestryMagicSaveReaction;
 ancestrySaveLuck?:AncestryLuckName;
 ancestryFirstDegree?:DegreeOfSuccess;
 saveReroll?:{reactorId:string;feat:string;first:DegreeOfSuccess};
 /** The benefit chosen before the roll (SAVE_PREPARATIONS). */
 savePrepared?:string;
 /** The psychic whose amped Guidance turned the final result. */
 ampedGuidance?:string;
 /** The effect put off until the start of the next turn; it then counts as critically failed. */
 putOff?:PutOffEffect;
 /** An item that struck back at the effect's source once the save was settled. */
 saveAnswer?:{item:string;natural:number;dice:number[]};
 /** The d20 of an item's attempt to counteract the effect. */
 counteractNatural?:number;
}
/** Reactions that reroll a failed save with +1 circumstance, or the bonus the row names. `ally`: used by
 * someone within 30 feet of the creature that failed, which is then immune to
 * that feat for 10 minutes. */
/** `settles`: changes that result without another roll, and leaves the effect's source off-guard to the owner if `exposes`.
 * `inflicts`: only against an effect that would give one of these conditions. */
/** `critical`: only a critical failure. `plain`: no bonus to the reroll. `luck`: free, but it spends the owner's Halfling Luck for the day.
 * `widenedBy`: with this feat, the limits on what the save is against fall away. */
interface SaveReroll {/** The reaction of an item in its place (reactionItems.ts). */item?:true;/** Once an hour. */hourly?:true;/** Attempts to counteract the effect instead of rolling the save again. */counteracts?:{rank:number;modifier:number};critical?:true;plain?:true;luck?:'Halfling Luck';widenedBy?:string;settles?:{from:DegreeOfSuccess;to:DegreeOfSuccess;exposes?:true};inflicts?:readonly string[];id:string;name:string;ally?:true;will?:true;against?:string;keepsHigher?:true;daily?:true;bonus?:'status';traits:readonly string[]}
export const SAVE_REROLLS:readonly SaveReroll[]=[
 {id:'equipment:dlnAvDH2frZF23l8',item:true,name:'Restitch Time',plain:true,keepsHigher:true,daily:true,traits:['fortune','manipulate']},
 {id:'equipment:E5EtHYETRbRXg4uE',item:true,name:'Dragons See the Truth',against:'illusion',hourly:true,counteracts:{rank:9,modifier:31},traits:['concentrate']},
 {id:'feats:ACVze8hUm9L5Slrg',name:'Such a Disgrace!',ally:true,will:true,against:'mental',keepsHigher:true,traits:['archetype','fortune']},
 {id:'feats:13bMIkqXpKt9pxAm',name:"You're an Embarrassment!",ally:true,will:true,against:'incapacitation',traits:['archetype','fortune']},
 {id:'feats:3aG0gkHulBIHqqGE',name:'Turn Back the Clock',daily:true,traits:['archetype','concentrate','fortune']},
 {id:'feats:Un8aEKnVULYAzP5L',name:'All This Will Happen Again',will:true,against:'emotion',daily:true,bonus:'status',widenedBy:'feats:9nkcjb63ibLJrzRV',traits:['fortune','mental','samsaran']},
 {id:'feats:Z6SRAuZta7JlOKuy',name:'Astral Insight',ally:true,critical:true,plain:true,daily:true,traits:['fortune','nymph','primal']},
 {id:'feats:f5Vkk2rM6tCe2zQn',name:'Shared Luck',ally:true,plain:true,luck:'Halfling Luck',traits:['fortune','halfling']},
 {id:'feats:shp63QZvw9xvkVvC',name:'Know Oneself',against:'emotion',daily:true,settles:{from:'criticalFailure',to:'failure'},traits:['fortune','human']},
 {id:'feats:qT68NpouO667sUMA',name:'Sudden Mindfulness',inflicts:['Fascinated','Dazzled'],settles:{from:'success',to:'criticalSuccess',exposes:true},traits:['vanara']},
];
/** An ally's reroll without a daily limit of its own leaves the ally immune to it for 10 minutes. */
const limitsEach=(feat:SaveReroll)=>feat.ally&&!feat.daily&&!feat.luck;
const rerollId=(r:SaveReroll)=>'fortune:save-reroll:'+r.id;
const IMMUNE_ROUNDS=100;
export function saveRerolls(state:readonly Combatant[],targetId:string,c:SaveResponseContext,degree:DegreeOfSuccess):{reactor:Combatant;feat:SaveReroll}[]{
 const target=state.find(a=>a.id===targetId);
 if(!target||target.side!=='pc'||target.defeated)return [];
 const traits=new Set(c.traits.map(t=>t.trim().toLowerCase()));
 return state.flatMap(reactor=>reactor.side!==target.side||reactor.masterCombatantId||reactor.defeated?[]:SAVE_REROLLS.filter(feat=>
  (feat.ally?reactor.id!==target.id&&isNear(reactor,target,30):reactor.id===target.id)&&
  (feat.settles?feat.settles.from===degree:degree==='failure'||degree==='criticalFailure')&&(!feat.inflicts||feat.inflicts.some(n=>c.inflicts?.includes(n)))&&
  (!feat.critical||degree==='criticalFailure')&&(feat.widenedBy&&ownsPublishedFeat(reactor,feat.widenedBy,['Ancestry'])||(!feat.will||c.save==='will')&&(!feat.against||traits.has(feat.against)))&&(feat.item?ownsReactionItem(reactor,feat.id):ownsPublishedFeat(reactor,feat.id,['Class','Archetype','Ancestry']))&&
  (feat.luck?!cannotAct(reactor)&&ownsAncestryAbility(reactor,feat.luck)&&!hasSpentAncestryDailyUse(reactor.daily,feat.luck):combatReactionEligible(reactor,{id:feat.id,traits:[...feat.traits],reaction:true}))&&
  !(feat.hourly&&!(c.nowSeconds!==undefined&&absoluteActionReady(reactor.daily,feat.id,c.nowSeconds,3600)))&&
  !(feat.daily&&reactor.daily?.classFeatureDailyUses?.includes(feat.id))&&
  !(limitsEach(feat)&&state.some(o=>hasScopedEffect(o.sourceScopedEffects??[],{ownerId:o.id,targetId,sourceId:feat.id,option:'immune'})))).map(feat=>({reactor,feat})));
}
function paySaveReroll(state:readonly Combatant[],targetId:string,reactorId:string,feat:SaveReroll,nowSeconds:number|undefined):Combatant[]{
 return state.map(a=>{
  if(a.id!==reactorId)return a;
  if(feat.luck)return {...a,daily:spendAncestryDailyUse(a.daily,feat.luck)};
  const paid=spendCombatReaction(a,{id:feat.id,traits:[...feat.traits],reaction:true});
  return {...paid,...(feat.hourly?{daily:spendAbsoluteAction(paid.daily,feat.id,nowSeconds!,3600)}:{}),...(feat.daily?{daily:{...paid.daily,classFeatureDailyUses:[...paid.daily?.classFeatureDailyUses??[],feat.id]}}:{}),
   ...(limitsEach(feat)?{sourceScopedEffects:refreshScopedEffect(paid.sourceScopedEffects??[],{ownerId:a.id,targetId,sourceId:feat.id,option:'immune'},{kind:'turns',actorId:targetId,boundary:'start',remaining:IMMUNE_ROUNDS})}:{})};
 });
}
/** Chosen before the save is rolled: a bonus, or two dice and the better one. */
interface SavePreparation {id:string;name:string;text:string;traits:readonly string[];
 /** Costs no reaction. */
 free?:true;
 /** Once a day, or once in this many seconds. A feat that spends another feat's use names it. */
 per?:'day'|number;spends?:string;
 /** A class feat, and the one save it helps. */
 classFeat?:true;save?:SaveKey;
 /** The reaction of an item in its place (reactionItems.ts). */
 item?:true;
 /** Attempts to counteract the spell that targets its owner. */
 counteracts?:{rank:number;modifier:number};
 against?:string;magical?:true;
 /** What the bonus becomes against a curse. */
 curse?:number;bonus?:Omit<NumericModifier,'source'>;twice?:true;
 /** Roll with the best modifier among adjacent allies. A fortune effect, so nothing rerolls the result. */
 borrows?:true;
 leaves?(actor:Combatant):ConditionInstance[]}
export const SAVE_PREPARATIONS:readonly SavePreparation[]=[
 {id:'equipment:La9qYc5NHsg423Jb',item:true,name:'Reflect Spell',text:'attempt to counteract the spell (+30, once per day)',traits:['concentrate'],per:'day',counteracts:{rank:9,modifier:30}},
 {id:'feats:DP5VVZHERQlYuYTa',name:'Protective Subroutine',text:'+2 to this save, spending Nanite Surge',traits:['android','concentrate'],per:3600,spends:NANITE_SURGE,bonus:{type:'status',value:2},
  leaves:a=>[{name:'Nanite Glow',sourceId:a.id,durationRounds:1,expiresOnId:a.id,expiresAt:'start'}]},
 {id:'feats:TvVqZHp7qvkPakKf',name:'Mistaken Identity',text:'roll twice and keep the higher; you become frightened 1',traits:['concentrate','fortune','mental','reflection'],per:60,against:'mental',twice:true,
  leaves:a=>[{name:'Frightened',value:1,sourceId:a.id}]},
 {id:'feats:j0mlvJcuYGFuMG2S',name:"Ally's Shelter",text:'use an adjacent ally’s modifier for this save (once per day)',traits:['fortune','kobold'],per:'day',borrows:true},
 {id:'feats:s1swBWSqtfrXTJHK',name:'Guided by the Stars',text:'roll twice and keep the better (free, once per day)',traits:['fortune','lizardfolk'],free:true,per:'day',twice:true},
 {id:'actions:7pdG8l9POMK76Lf2',name:'Warding Sign',text:'+2 to this save, or +3 against a curse (once per minute)',traits:['concentrate'],per:60,magical:true,curse:3,bonus:{type:'circumstance',value:2}},
 // The 10-foot Stride after a success is not played.
 {id:'feats:F6ZAceuDpiM9bUiF',classFeat:true,name:'Nimble Roll',text:'+2 to this Reflex save (Nimble Dodge)',traits:['rogue'],save:'reflex',bonus:{type:'circumstance',value:2}},
];
const PREPARED='reaction:save-prepared:';
export const savePreparation=(actionId:string)=>SAVE_PREPARATIONS.find(p=>PREPARED+p.id===actionId);
/** Allies whose saves `a` could copy: beside it, on their feet, and with that save. */
const shelterers=(a:Combatant,save:SaveKey,around:readonly Combatant[])=>around.filter(o=>o.id!==a.id&&o.side===a.side&&!o.defeated&&o.currentHp>0&&Number.isFinite(o.saves?.[save])&&isNear(a,o,5));
/** `around` is missing where only the possibility matters. */
const preparations=(a:Combatant,c:SaveResponseContext,around?:readonly Combatant[])=>a.side!=='pc'||a.masterCombatantId||a.defeated?[]:SAVE_PREPARATIONS.filter(p=>
 (!p.borrows||!around||shelterers(a,c.save,around).length>0)&&(!p.against||c.traits.some(t=>t.trim().toLowerCase()===p.against))&&(!p.magical||isMagicalSaveEffect(c.traits,c.magical===true||c.spell===true))&&(!p.counteracts||c.spell===true&&c.targeted===true)&&(p.item?ownsReactionItem(a,p.id):ownsPublishedFeat(a,p.id,p.classFeat?['Class','Archetype']:['Ancestry','Feature']))&&(!p.save||p.save===c.save)&&(!p.classFeat||!hasCondition(a,'Encumbered'))&&
 (p.free?!cannotAct(a):combatReactionEligible(a,{id:p.id,traits:[...p.traits],reaction:true}))&&canConcentrateWhileRaging(a,p.traits,p.id)&&
 (!p.per||(p.per==='day'?!a.daily?.classFeatureDailyUses?.includes(p.id):c.nowSeconds!==undefined&&absoluteActionReady(a.daily,p.spends??p.id,c.nowSeconds,p.per))));
/** The price of a preparation. What it leaves behind comes after the save, so it cannot weigh on that save. */
function payPreparation(a:Combatant,p:SavePreparation,c:SaveResponseContext):Combatant{
 const paid=p.free?a:spendCombatReaction(a,{id:p.id,traits:[...p.traits],reaction:true}),key=p.spends??p.id;
 if(!p.per)return paid;
 const used={...paid,daily:p.per==='day'?{...paid.daily,classFeatureDailyUses:[...paid.daily?.classFeatureDailyUses??[],p.id]}:spendAbsoluteAction(paid.daily,key,c.nowSeconds!,p.per)};
 return used;
}
const reactionId=(n:AncestryMagicSaveReaction)=>'reaction:ancestry-save:'+n;
const luckId=(n:AncestryLuckName)=>'fortune:ancestry-save:'+n;
const heroId='fortune:hero-point';
const degrees=['criticalSuccess','success','failure','criticalFailure'] as const;
const reactionOptions=(a:Combatant,c:SaveResponseContext)=>ancestryMagicSaveReactions(a,c.traits,c.magical,c.save,c.originId);
const luckOptions=(a:Combatant,c:SaveResponseContext,d:DegreeOfSuccess)=>ancestryLuckOptions(a,{kind:'save',save:c.save},d);
const canHero=(a:Combatant)=>a.side==='pc'&&!a.defeated&&Number.isSafeInteger(a.heroPoints)&&a.heroPoints>0;
const SONG='reaction:stalwart-song',RECOGNITION='reaction:recognize-spell';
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
/** Inspiring Resilience (feats:AbsqV1P8OAhChcRl, bard/champion L4 reaction):
 * +1 circumstance (+2 vs undead) to a saving throw against an emotion, fear, or mental effect. */
export const INSPIRING_RESILIENCE='reaction:inspiring-resilience';
function canInspiring(a:Combatant,c:SaveResponseContext){
 return c.traits.some(t=>['emotion','fear','mental'].includes(t.toLowerCase()))&&a.side==='pc'&&!a.masterCombatantId&&!a.defeated&&(acquiredClassFeat(a,'bard','inspiring resilience',4)||acquiredClassFeat(a,'champion','inspiring resilience',4))&&combatReactionEligible(a);
}
const RISING='reaction:blood-rising:';
export function risingOptions(a:Combatant,c:SaveResponseContext){
 if(c.spell!==true||c.targeted!==true||!c.originId||!c.encounterId||!c.turnOwnerId||a.masterCombatantId||a.defeated||!combatReactionEligible(a))return [];
 return bloodRisingChoices(a,c.spellTradition).filter(o=>o.recipient==='self'||c.originId!==a.id);
}
function canSing(a:Combatant,c:SaveResponseContext){
 return c.traits.some(t=>t.toLowerCase()==='fear')&&tenaciousActive(a)&&
  !!ownedArchetypeGrant(a,'stalwartSong')&&combatReactionEligible(a);
}
/** A reaction to a failed save that puts the effect off until the start of the
 * creature's next turn. It then takes hold as if critically failed, unless the
 * creature is out of its reach by then. */
export const PUT_OFF_SAVE={id:'feats:Zgau1J17u6WOzNfV',name:'Double Take',against:'visual'} as const;
export const canPutOffSave=(a:Combatant,traits:readonly string[]):boolean=>a.side==='pc'&&!a.masterCombatantId&&!a.defeated&&traits.some(t=>t.trim().toLowerCase()===PUT_OFF_SAVE.against)&&
 ownsPublishedFeat(a,PUT_OFF_SAVE.id)&&!a.daily?.classFeatureDailyUses?.includes(PUT_OFF_SAVE.id)&&combatReactionEligible(a);
export function putOffSave(a:Combatant,effect:PutOffEffect):Combatant{
 const paid=spendCombatReaction(a);
 return {...paid,daily:{...paid.daily,classFeatureDailyUses:[...paid.daily?.classFeatureDailyUses??[],PUT_OFF_SAVE.id]},
  conditions:[...paid.conditions,{name:'Suppressed Effect',putOff:{...effect},suppressed:[],note:PUT_OFF_SAVE.name,sourceId:a.id,applicationId:'put-off:'+effect.castId,durationRounds:1,expiresOnId:a.id,expiresAt:'start'}]};
}
/** What an item does to the source of an effect once its owner's save is settled. */
interface SaveAnswer {id:string;name:string;text:string;traits:readonly string[];rangeFt:number;dc:number|((owner:Combatant)=>number);save:SaveKey;per?:'day'|'hour'|'source-hour';/** An ancestry feat rather than an item. */feat?:true;
 when(c:SaveResponseContext,degree:DegreeOfSuccess):boolean;
 basic?:{count:number|((owner:Combatant)=>number);die:number;type:string};
 gives?(owner:Combatant,degree:DegreeOfSuccess):ConditionInstance[]}
export const SAVE_ANSWERS:readonly SaveAnswer[]=[
 {id:'equipment:KFWi1lxXJi46VDmz',name:'Mirror Goggles',text:'the creature makes a DC 30 Fortitude save or is sickened',traits:['manipulate'],rangeFt:60,dc:30,save:'fortitude',per:'source-hour',
  when:c=>c.traits.some(t=>t.trim().toLowerCase()==='visual'),
  gives:(a,degree)=>degree==='failure'||degree==='criticalFailure'?[{name:'Sickened',value:degree==='failure'?1:2,spellDC:30,sourceId:a.id}]:[]},
 {id:'equipment:f13q3i96zu2AfjJ8',name:'Crackling Arc',text:'4d12 electricity to the source of the effect, DC 28 basic Reflex (once per day)',traits:['concentrate','electricity','manipulate'],rangeFt:120,dc:28,save:'reflex',per:'day',
  when:(c,degree)=>c.save==='reflex'&&(c.magical||c.spell===true)&&(degree==='success'||degree==='criticalSuccess'),basic:{count:4,die:12,type:'electricity'}},
 {id:'feats:rdvwYaVN1Cnlm52A',feat:true,name:'Ferocious Will',text:'mental damage to the source of the effect, 1d6 for every two levels (basic Will save; slowed 1 on a critical failure)',traits:['dragonet'],rangeFt:10000,dc:a=>classOrSpellDC(a),save:'will',per:'hour',
  when:(c,degree)=>(c.magical||c.spell===true)&&c.traits.some(t=>t.trim().toLowerCase()==='mental')&&(degree==='success'||degree==='criticalSuccess'),basic:{count:a=>Math.ceil(a.level/2),die:6,type:'mental'},
  gives:(a,degree)=>degree==='criticalFailure'?[{name:'Slowed',value:1,sourceId:a.id,durationRounds:1,expiresOnId:a.id,expiresAt:'start'}]:[]},
];
const ownsAnswer=(a:Combatant,r:SaveAnswer)=>r.feat?ownsPublishedFeat(a,r.id,['Ancestry']):ownsReactionItem(a,r.id);
const answerDice=(a:Combatant,r:SaveAnswer)=>!r.basic?0:typeof r.basic.count==='number'?r.basic.count:r.basic.count(a);
const ANSWER='reaction:save-answer:';
export const saveAnswer=(actionId:string)=>SAVE_ANSWERS.find(r=>ANSWER+r.id===actionId);
function saveAnswers(state:readonly Combatant[],ownerId:string,c:SaveResponseContext,degree:DegreeOfSuccess):SaveAnswer[]{
 const a=state.find(x=>x.id===ownerId),foe=state.find(x=>x.id===c.originId);
 return !a||!foe||a.defeated||a.currentHp<=0||foe.defeated||foe.side===a.side?[]:SAVE_ANSWERS.filter(r=>r.when(c,degree)&&ownsAnswer(a,r)&&isNear(a,foe,r.rangeFt)&&
  combatReactionEligible(a,{id:r.id,traits:[...r.traits],reaction:true})&&canConcentrateWhileRaging(a,r.traits,r.id)&&!(r.per==='day'&&a.daily?.classFeatureDailyUses?.includes(r.id))&&
  !(r.per!==undefined&&r.per!=='day'&&hasScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId:r.per==='hour'?a.id:foe.id,sourceId:r.id,option:'immune'})));
}
const basicShare={criticalSuccess:0,success:.5,failure:1,criticalFailure:2} as const;
function settleSaveAnswer(state:readonly Combatant[],ownerId:string,c:SaveResponseContext,degree:DegreeOfSuccess,answer:NonNullable<SaveResponseReceipt['saveAnswer']>):Combatant[]{
 const r=saveAnswers(state,ownerId,c,degree).find(x=>x.id===answer.item),owner=state.find(a=>a.id===ownerId),foe=state.find(a=>a.id===c.originId);
 if(!r||!owner||!foe||!Number.isSafeInteger(answer.natural)||answer.natural<1||answer.natural>20||!Array.isArray(answer.dice)||answer.dice.length!==answerDice(owner,r)||!answer.dice.every(n=>Number.isSafeInteger(n)&&n>=1&&n<=r.basic!.die))throw Error('Invalid save answer receipt');
 const result=resolveRolledEffectSave(foe,r.save,answer.natural,typeof r.dc==='number'?r.dc:r.dc(owner),[...r.traits,'magical'],[],undefined,r.basic?{damaging:true,magical:true}:{magical:true}).degree;
 const paid=state.map(a=>{
  if(a.id!==ownerId)return a;
  const spent=spendCombatReaction(a,{id:r.id,traits:[...r.traits],reaction:true});
  return {...spent,...(r.per==='day'?{daily:{...spent.daily,classFeatureDailyUses:[...spent.daily?.classFeatureDailyUses??[],r.id]}}:{}),
   ...(r.per==='source-hour'||r.per==='hour'?{sourceScopedEffects:refreshScopedEffect(spent.sourceScopedEffects??[],{ownerId:a.id,targetId:r.per==='hour'?a.id:foe.id,sourceId:r.id,option:'immune'},{kind:'turns',actorId:r.per==='hour'?a.id:foe.id,boundary:'start',remaining:600})}:{})};
 });
 const given=r.gives?.(owner,result)??[],marked=given.length?settleCombatConditionGrants(paid,foe.id,given,undefined,false,c.nowSeconds):paid;
 const amount=Math.floor(answer.dice.reduce((n,x)=>n+x,0)*basicShare[result]);
 return r.basic&&amount>0?applyCombatDamage(marked,{targetId:foe.id,rawDamage:amount,damageType:r.basic.type,extra:{attackerId:ownerId,magical:true,damageSource:{magical:true}}},c.turnOwnerId??foe.id,()=>{throw Error('A save answer rolls no more dice');}).state:marked;
}
/** Counteracting an effect of unknown rank goes by half its source's level. */
function counteracts({rank,modifier}:{rank:number;modifier:number},natural:number,dc:number,origin:Combatant|undefined):boolean{
 return counteract(rank,{kind:'spell',rank:Math.min(10,Math.max(1,Math.ceil((origin?.level??20)/2))),dc},evaluateCheckDegree(natural,natural+modifier,dc)).counteracted;
}
export function saveResponsePossible(a:Combatant,c:SaveResponseContext){
 return c.spell===true&&typeof c.originId==='string'&&c.originId!==a.id&&(c.harmful||!!c.inflicts?.length)&&captureMagicOwnerReady(a)||c.spell===true&&typeof c.originId==='string'&&c.originId!==a.id&&spellRetaliationOwnerReady(a)||SAVE_ANSWERS.some(r=>ownsAnswer(a,r)&&(r.when(c,'success')||r.when(c,'failure'))&&combatReactionEligible(a,{id:r.id,traits:[...r.traits],reaction:true}))||SAVE_REROLLS.some(r=>r.item&&ownsReactionItem(a,r.id))||!!c.putOff&&canPutOffSave(a,c.traits)||preparations(a,c).length>0||compiledBitOfLuckAvailable(a)||canSing(a,c)||canGrace(a,c)||canRecognizeSpell(a,c.recognition)||canCharm(a,c)||canAegis(a,c)||canInspiring(a,c)||risingOptions(a,c).length>0||canHero(a)||reactionOptions(a,c).length>0||luckOptions(a,c,'failure').length>0;
}
/** One native pre-check reaction window and one mutually exclusive fortune
 * window. The original save owner still computes modifiers, degree changes,
 * incapacitation and outcome; this adapter owns only choices and expenditure. */
/** Resounding Bravery (fighter 8): a critical success on a Will save against a foe's ability. */
const RESOUNDING_BRAVERY='feats:dTO1ShJovbzrKUY4';
const resounds=(a:Combatant,c:SaveResponseContext,around:readonly Combatant[])=>c.save==='will'&&ownsPublishedFeat(a,RESOUNDING_BRAVERY,['Class','Archetype'])&&
 around.some(o=>o.id===c.originId&&o.side!==a.side);
function feelResounding(a:Combatant,c:SaveResponseContext):Combatant{
 const twice=c.traits.some(t=>t.trim().toLowerCase()==='fear')?2:1,applicationId=RESOUNDING_BRAVERY+':'+a.id;
 const fresh={...a,conditions:a.conditions.filter(k=>k.applicationId!==applicationId)};
 const bold=applyCombatConditionGrants(fresh,[{name:'Resounding Bravery',value:twice,sourceId:a.id,applicationId,durationRounds:10,expiresOnId:a.id,expiresAt:'start',checkModifiers:[{kind:'check',selector:'save',type:'status',value:twice}]}]);
 return grantCombatTemporaryHp(bold,Math.floor(a.level/2)*twice,RESOUNDING_BRAVERY,undefined,{name:'Resounding Bravery'});
}
export function resolveNativeSaveResponses<C extends Check>(target:Combatant,context:SaveResponseContext,
 resolve:(actor:Combatant,natural:number,extra:readonly NumericModifier[])=>C,roll:DieRoller,
 windows:ReturnType<typeof createDamageWindows>|undefined,enabled:boolean,around:readonly Combatant[]=[],tileMap?:ReadonlyMap<string,GridTile>):C&SaveResponseReceipt{
 let result=settleResponses(target,context,resolve,roll,windows,enabled,around,tileMap);
 if(result.degree==='criticalSuccess'&&resounds(target,context,around))result={...result,resounding:true};
 if(enabled&&windows&&context.spell===true&&(result.degree==='success'||result.degree==='criticalSuccess')&&
  spellRetaliationReady(target,around.find(a=>a.id===context.originId))&&windows.chooseSaveFreeAction(target,result,SPELL_RETALIATION))
  result={...result,spellRetaliationDegree:result.degree};
 if(enabled&&windows&&context.spell===true&&(context.harmful||context.inflicts?.length)&&(result.degree==='success'||result.degree==='criticalSuccess')){
  const current=applyNativeSaveResponses(around.map(a=>a.id===target.id?target:a),target.id,context,saveResponseData(result),enabled),reactor=current.find(a=>a.id===target.id),origin=current.find(a=>a.id===context.originId);
  if(reactor&&captureMagicAmplificationReady(reactor,origin)&&windows.chooseSaveFreeAction(reactor,result,CAPTURE_MAGIC))result={...result,captureMagicDegree:result.degree};
 }
 if(!enabled||!windows||!SAVE_ANSWERS.some(r=>ownsAnswer(target,r)))return result;
 // Whatever answered the save first has already spent the reaction.
 const now=applyNativeSaveResponses(around.map(a=>a.id===target.id?target:a),target.id,context,saveResponseData(result),enabled);
 for(const r of saveAnswers(now,target.id,context,result.degree))if(windows.chooseSaveReroll(target,target,result,ANSWER+r.id)){
  const natural=roll(20);
  return {...result,saveAnswer:{item:r.id,natural,dice:Array.from({length:answerDice(target,r)},()=>roll(r.basic!.die))}};
 }
 return result;
}
function settleResponses<C extends Check>(target:Combatant,context:SaveResponseContext,
 resolve:(actor:Combatant,natural:number,extra:readonly NumericModifier[])=>C,roll:DieRoller,
 windows:ReturnType<typeof createDamageWindows>|undefined,enabled:boolean,
 /** The creatures as they are now: allies whose reaction can reroll the save. */
 around:readonly Combatant[]=[],
 /** Walls between them; without a board no ally's spell is offered. */
 tileMap?:ReadonlyMap<string,GridTile>):C&SaveResponseReceipt{
 let actor=target,twice=false,borrowed:NumericModifier|undefined;
 const extra:NumericModifier[]=formationTraining(actor,around),receipt:SaveResponseReceipt={heroPointSpent:false};
 if(enabled&&windows&&target.side==='pc')for(const aider of saveAiders(around,target,context.save)){
  if(windows.chooseSaveBeforeRoll(target,[SAVE_AID],aider)!==SAVE_AID)continue;
  const {value}=planSkillAid(around,aider,target,saveAidSkill(aider,target,context.save),()=>roll(20));
  extra.push({source:'Aid',type:'circumstance',value});receipt.saveAid={aiderId:aider.id,value};
  break;
 }
 const ward=rootMagicSaveBonus(actor,rootMagicKind(context));
 if(ward){extra.push({source:'feats:22P7IFyhrF7Fbw8B',type:'circumstance',value:ward});receipt.rootMagicSpent=true;}
 if(enabled&&windows){
  const options=reactionOptions(actor,context);
  const selected=windows.chooseSaveBeforeRoll(actor,[...preparations(actor,context,around).map(p=>PREPARED+p.id),...options.map(reactionId),...(canSing(actor,context)?[SONG]:[]),...(canRecognizeSpell(actor,context.recognition)?[RECOGNITION]:[]),...(canGrace(actor,context)?[DIVINE_GRACE]:[]),...(canCharm(actor,context)?[CHARMED_LIFE]:[]),...(canAegis(actor,context)?[DIVINE_AEGIS]:[]),...(canInspiring(actor,context)?[INSPIRING_RESILIENCE]:[]),...risingOptions(actor,context).map(o=>RISING+o.id)]);
  const prepared=selected?savePreparation(selected):undefined;
  if(prepared){
   actor=payPreparation(actor,prepared,context);receipt.savePrepared=prepared.id;
   if(prepared.bonus)extra.push({source:prepared.id,...prepared.bonus,...(prepared.curse&&context.traits.some(t=>t.trim().toLowerCase()==='curse')?{value:prepared.curse}:{})});
   twice=prepared.twice===true;
   if(prepared.borrows){
    const own=resolve(actor,10,extra).rollTotal,best=Math.max(...shelterers(actor,context.save,around).map(o=>resolve(o,10,[]).rollTotal));
    borrowed={source:prepared.id,type:'untyped',value:best-own};
   }
   if(prepared.counteracts){
    const natural=roll(20),dc=resolve(actor,10,extra).dc;
    receipt.counteractNatural=natural;
    // A spell that is counteracted does nothing to its target.
    if(counteracts(prepared.counteracts,natural,dc,around.find(a=>a.id===context.originId)))return {...resolve(actor,roll(20),extra),degree:'criticalSuccess',...receipt};
   }
  }
  if(selected===RECOGNITION&&context.recognition){
   const degree=resolveSpellRecognition(actor,context.recognition,roll);
   const quick=quickRecognitionAvailable(actor,context.recognition);
   actor=paySpellRecognition(actor,context.recognition,quick);receipt.recognizeSpellSpent=true;
   if(quick)receipt.recognizeSpellQuick=true;
   if(degree==='criticalSuccess')extra.push({source:RECOGNIZE_SPELL,type:'circumstance',value:1});
  }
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
  if(selected===INSPIRING_RESILIENCE){
   actor=spendCombatReaction(actor);
   extra.push({source:INSPIRING_RESILIENCE,type:'circumstance',value:context.fromUndead?2:1});
   receipt.inspiringResilience=true;
  }
  const rising=risingOptions(actor,context).find(o=>RISING+o.id===selected);
  if(rising){
   actor=spendCombatReaction(actor);
   // A bonus to this saving throw applies against the triggering spell.
   if(rising.recipient==='self'&&rising.value>0&&rising.selectors.includes(context.save))extra.push({source:'Blood Rising',type:'status',value:rising.value});
   receipt.bloodRising=rising.id;
  }
  const reaction=options.find(n=>reactionId(n)===selected);
  if(reaction){
   const paid=applyAncestryMagicSaveReaction(actor,reaction,context.traits,context.magical,context.save,context.originId);
   actor=paid.actor;extra.push(paid.modifier);receipt.ancestrySaveReaction=reaction;
  }
 }
 /** Last of all, an ally's amped Guidance may lift the result that stands. */
 const settled=(check:C,used:readonly NumericModifier[]=extra,reactor?:string):C&{ampedGuidance?:string;putOff?:PutOffEffect}=>{
  const stands=guided(check,used);
  // Losing interest in the effect is for whoever has just failed for good.
  return enabled&&windows&&context.putOff&&stands.degree==='failure'&&reactor!==actor.id&&canPutOffSave(actor,context.traits)&&windows.chooseSaveReroll(actor,actor,stands,PUT_OFF_CHOICE)
   ?{...stands,degree:'criticalFailure',putOff:{...context.putOff}}:stands;
 };
 const guided=(check:C,used:readonly NumericModifier[]):C&{ampedGuidance?:string}=>{
  if(!enabled||!windows||!tileMap||check.degree!=='failure'&&check.degree!=='criticalFailure')return check;
  for(const caster of ampedGuidanceCasters(around.map(a=>a.id===actor.id?actor:a),actor.id,tileMap)){
   const lifted=resolve(actor,check.natural,[...used,ampedGuidanceBonus(caster)]);
   if(degrees.indexOf(lifted.degree)<degrees.indexOf(check.degree)&&windows.chooseSaveReroll(caster,actor,check,AMPED_GUIDANCE))return {...lifted,ampedGuidance:caster.id};
  }
  return check;
 };
 if(borrowed)return {...settled(resolve(actor,roll(20),[...extra,borrowed]),[...extra,borrowed],actor.id),...receipt};
 // Bit of Luck is elected before the first die, not as an after-roll
 // reroll. It is exclusive with all later fortune choices.
 if(enabled&&windows&&compiledBitOfLuckAvailable(actor)&&windows.chooseSaveFortuneBeforeRoll(actor,'fortune:bit-of-luck')){
  const first=roll(20),second=roll(20);
  return {...settled(resolve(actor,Math.max(first,second),extra)),...receipt,bitOfLuckSpent:true};
 }
 // Two dice are a fortune effect as well, so nothing rerolls the result.
 if(twice){
  const one=roll(20),two=roll(20);
  return {...settled(resolve(actor,Math.max(one,two),extra),extra,actor.id),...receipt};
 }
 const first=resolve(actor,roll(20),extra);
 if(!enabled||!windows)return {...first,...receipt};
 const luck=luckOptions(actor,context,first.degree);
 const selected=windows.chooseSaveAfterRoll(actor,first,[...(canHero(actor)?[heroId]:[]),...luck.map(luckId)]);
 if(selected===heroId)return {...settled(resolve(actor,roll(20),extra)),...receipt,heroPointSpent:true};
 const selectedLuck=luck.find(n=>luckId(n)===selected);
 if(!selectedLuck){
  // One fortune effect at most: the first reroll taken closes the rest.
  for(const {reactor,feat} of saveRerolls(around.map(a=>a.id===actor.id?actor:a),actor.id,context,first.degree)){
   if(!windows.chooseSaveReroll(reactor,actor,first,rerollId(feat)))continue;
   const receiptOf={saveReroll:{reactorId:reactor.id,feat:feat.id,first:first.degree}};
   if(feat.counteracts){
    const natural=roll(20),ended=counteracts(feat.counteracts,natural,first.dc,around.find(a=>a.id===context.originId));
    return {...(ended?{...first,degree:'criticalSuccess' as const}:settled(first,extra,reactor.id)),...receipt,...receiptOf,counteractNatural:natural};
   }
   if(feat.settles)return {...settled({...first,degree:feat.settles.to}),...receipt,...receiptOf};
   const used:NumericModifier[]=feat.plain?extra:[...extra,{source:feat.id,type:feat.bonus??'circumstance',value:1}],again=resolve(actor,roll(20),used);
   const kept=feat.keepsHigher&&degrees.indexOf(again.degree)>degrees.indexOf(first.degree)?first:feat.keepsHigher&&again.degree===first.degree&&again.rollTotal<first.rollTotal?first:again;
   return {...settled(kept,kept===first?extra:used,reactor.id),...receipt,...receiptOf};
  }
  return {...settled(first),...receipt};
 }
 const second=resolve(actor,roll(20),extra);
 const kept=selectAncestryLuckRoll(selectedLuck,first.natural,second.natural,n=>n===first.natural?first.degree:second.degree);
 return {...settled(kept===first.natural?first:second),...receipt,ancestrySaveLuck:selectedLuck,ancestryFirstDegree:first.degree};
}
export function saveResponseData(receipt:SaveResponseReceipt&{degree?:DegreeOfSuccess}):Record<string,Json>{
 const charmed=receipt.charmedLife?{charmedLife:true,...(receipt.degree==='success'||receipt.degree==='criticalSuccess'?{charmedLifePanache:true}:{})}:{};
 return {...charmed,...(receipt.resounding?{resounding:true}:{}),...(receipt.spellRetaliationDegree?{spellRetaliationDegree:receipt.spellRetaliationDegree}:{}),...(receipt.captureMagicDegree?{captureMagicDegree:receipt.captureMagicDegree}:{}),...(receipt.savePrepared?{savePrepared:receipt.savePrepared}:{}),...(receipt.saveAid?{saveAid:{...receipt.saveAid}}:{}),...(receipt.saveAnswer?{saveAnswer:{...receipt.saveAnswer},saveAnswerDegree:receipt.degree!}:{}),...(receipt.counteractNatural?{counteractNatural:receipt.counteractNatural}:{}),...(receipt.putOff?{putOff:{castId:receipt.putOff.castId,...(receipt.putOff.rangeFt===undefined?{}:{rangeFt:receipt.putOff.rangeFt})}}:{}),...(receipt.ampedGuidance?{ampedGuidance:receipt.ampedGuidance}:{}),...(receipt.saveReroll?{saveReroll:{...receipt.saveReroll}}:{}),...(receipt.rootMagicSpent?{rootMagicSpent:true}:{}),...(receipt.recognizeSpellSpent?{recognizeSpellSpent:true}:{}),...(receipt.recognizeSpellQuick?{recognizeSpellQuick:true}:{}),...(receipt.bitOfLuckSpent?{bitOfLuckSpent:true}:{}),...(receipt.stalwartSong?{stalwartSong:true}:{}),...(receipt.divineGrace?{divineGrace:true}:{}),...(receipt.divineAegis?{divineAegis:true}:{}),...(receipt.inspiringResilience?{inspiringResilience:true}:{}),...(receipt.bloodRising?{bloodRising:receipt.bloodRising}:{}),...(receipt.heroPointSpent?{heroPointSpent:true}:{}),
  ...(receipt.ancestrySaveReaction?{ancestrySaveReaction:receipt.ancestrySaveReaction,...(receipt.ancestrySaveReaction==='Unwavering Resilience'&&receipt.degree==='criticalSuccess'?{ancestrySaveTempHp:true}:{}),...(receipt.ancestrySaveReaction==='Orc Superstition'&&receipt.degree==='criticalSuccess'?{spellSurvivor:true}:{})}:{}),
  ...(receipt.ancestrySaveLuck?{ancestrySaveLuck:receipt.ancestrySaveLuck,ancestryFirstDegree:receipt.ancestryFirstDegree!}:{})};
}
/** Shared mutation used for both private settlement and receipt replay. No
 * direct UI-provided choices: the root continuation re-derives every offer
 * from the authoritative actor and separately replays the recorded dice. */
export function applyNativeSaveResponses(state:readonly Combatant[],targetId:string,context:SaveResponseContext,
 data:Readonly<Record<string,Json>>,enabled:boolean):readonly Combatant[]{
 const {saveAnswer:answer,saveAnswerDegree,counteractNatural:_natural,spellRetaliationDegree,captureMagicDegree,resounding,...rest}=data;
 if(spellRetaliationDegree!==undefined){
  const target=state.find(a=>a.id===targetId);
  if(!enabled||context.spell!==true||!target||!spellRetaliationReady(target,state.find(a=>a.id===context.originId))||
   (spellRetaliationDegree!=='success'&&spellRetaliationDegree!=='criticalSuccess')||data.degree!==undefined&&data.degree!==spellRetaliationDegree)
   throw Error('Invalid spell defense recharge receipt');
  state=state.map(a=>a.id===targetId?{...a,spellstrikeSpent:false}:a);
 }
 let settled=applySaveResponses(state,targetId,context,rest,enabled);
 if(captureMagicDegree!==undefined){
  const target=settled.find(a=>a.id===targetId),origin=settled.find(a=>a.id===context.originId);
  if(!enabled||!context.spell||!(context.harmful||context.inflicts?.length)||!target||!origin||!captureMagicAmplificationReady(target,origin)||!['success','criticalSuccess'].includes(String(captureMagicDegree))||data.degree!==undefined&&data.degree!==captureMagicDegree)throw Error('Invalid Capture Magic receipt');
  settled=settled.map(a=>a.id===targetId?amplifyCapturedMagic(a,origin,context.turnOwnerId):a);
 }
 if(resounding!==undefined){
  const target=settled.find(a=>a.id===targetId);
  if(resounding!==true||!target||!resounds(target,context,settled)||data.degree!==undefined&&data.degree!=='criticalSuccess')throw Error('Invalid Resounding Bravery receipt');
  settled=settled.map(a=>a.id===targetId?feelResounding(a,context):a);
 }
 if(answer===undefined)return settled;
 const degree=degrees.find(d=>d===saveAnswerDegree);
 if(!enabled||!degree)throw Error('Invalid save answer receipt');
 return settleSaveAnswer(settled,targetId,context,degree,answer as unknown as NonNullable<SaveResponseReceipt['saveAnswer']>);
}
function applySaveResponses(state:readonly Combatant[],targetId:string,context:SaveResponseContext,
 data:Readonly<Record<string,Json>>,enabled:boolean):readonly Combatant[]{
 if(data.recognizeSpellQuick!==undefined&&(data.recognizeSpellQuick!==true||data.recognizeSpellSpent!==true))throw Error('Invalid quick recognition receipt');
 const bit=data.bitOfLuckSpent,hero=data.heroPointSpent,reaction=data.ancestrySaveReaction,luck=data.ancestrySaveLuck,first=data.ancestryFirstDegree;
 const spent=data.nextSaveSpentAgainst;
 if(spent!==undefined){
  if(typeof spent!=='string')throw Error('Invalid next-save receipt');
  state=state.map(a=>a.id===targetId?spendNextSave(a,spent):a);
 }
 if(data.saveAid!==undefined){
  if(!enabled)throw Error('Invalid Aid receipt');
  state=paySaveAid(state,(data.saveAid as {aiderId?:unknown}|null)?.aiderId,targetId,context.save);
 }
 const prepared=data.savePrepared;
 if(prepared!==undefined){
  const target=state.find(a=>a.id===targetId),row=target&&preparations(target,context,state).find(p=>p.id===prepared);
  const others=[data.recognizeSpellSpent,data.stalwartSong,data.divineGrace,data.charmedLife,data.divineAegis,data.inspiringResilience,data.bloodRising,reaction];
  if(!enabled||!target||!row||others.some(x=>x!==undefined)||(row.twice||row.borrows)&&[bit,hero,luck,data.saveReroll].some(x=>x!==undefined))throw Error('Invalid save preparation receipt');
  state=state.map(a=>{if(a.id!==targetId)return a;const paid=payPreparation(a,row,context);return row.leaves?applyCombatConditionGrants(paid,row.leaves(paid)):paid;});
 }
 const again=data.saveReroll as {reactorId?:unknown;feat?:unknown;first?:unknown}|undefined;
 if(again!==undefined){
  const degree=degrees.find(d=>d===again?.first),target=state.find(a=>a.id===targetId);
  // A reaction of the target's own before the roll is still unpaid here.
  const spentBefore=!!target&&again.reactorId===targetId&&[data.recognizeSpellQuick===true?undefined:data.recognizeSpellSpent,data.stalwartSong,data.divineGrace,data.charmedLife,data.divineAegis,data.inspiringResilience,data.bloodRising,reaction==='Theoretical Acumen'?undefined:reaction].some(x=>x!==undefined);
  const chosen=degree&&saveRerolls(state,targetId,context,degree).find(r=>r.reactor.id===again.reactorId&&r.feat.id===again.feat);
  if(!enabled||!chosen||spentBefore||bit!==undefined||hero!==undefined||luck!==undefined)throw Error('Invalid save reroll receipt');
  state=paySaveReroll(state,targetId,chosen.reactor.id,chosen.feat,context.nowSeconds);
  if(chosen.feat.settles?.exposes&&context.originId&&state.some(a=>a.id===context.originId&&a.id!==targetId))
   state=settleCombatConditionGrants(state,context.originId,[{name:'Off-Guard',vsId:targetId,sourceId:targetId,applicationId:chosen.feat.id+':'+targetId,durationRounds:context.turnOwnerId===targetId?2:1,expiresOnId:targetId,expiresAt:'end'}]);
 }
 if(data.ampedGuidance!==undefined){
  if(!enabled)throw Error('Invalid amped Guidance receipt');
  state=payAmpedGuidance(state,data.ampedGuidance,targetId);
 }
 const waits=data.putOff as unknown as PutOffEffect|undefined;
 if(waits!==undefined){
  const target=state.find(a=>a.id===targetId);
  // A reaction of the target's own before the roll would have used up this one.
  if(!enabled||!target||typeof waits.castId!=='string'||waits.rangeFt!==undefined&&!Number.isSafeInteger(waits.rangeFt)||!canPutOffSave(target,context.traits)||
   [data.recognizeSpellQuick===true?undefined:data.recognizeSpellSpent,data.stalwartSong,data.divineGrace,data.charmedLife,data.divineAegis,data.inspiringResilience,data.bloodRising,reaction].some(x=>x!==undefined))throw Error('Invalid put-off save receipt');
  state=state.map(a=>a.id===targetId?putOffSave(a,waits):a);
 }
 const root=data.rootMagicSpent;
 if(root!==undefined){
  const target=state.find(a=>a.id===targetId);
  if(root!==true||!target||!rootMagicSaveBonus(target,rootMagicKind(context)))throw Error('Invalid Root Magic receipt');
  state=state.map(a=>a.id===targetId?spendRootMagicWard(a):a);
 }
 if(bit===undefined&&data.recognizeSpellSpent===undefined&&data.stalwartSong===undefined&&data.divineGrace===undefined&&data.charmedLife===undefined&&data.divineAegis===undefined&&data.inspiringResilience===undefined&&data.bloodRising===undefined&&hero===undefined&&reaction===undefined&&luck===undefined&&first===undefined)return state;
 if(!enabled||bit!==undefined&&(bit!==true||hero!==undefined||luck!==undefined)||hero!==undefined&&hero!==true||hero===true&&luck!==undefined||(luck===undefined)!==(first===undefined))throw Error('Invalid save response receipt');
 let actor=state.find(a=>a.id===targetId);
 if(!actor||actor.side!=='pc'||actor.defeated)throw Error('Save response owner unavailable');
 if(data.recognizeSpellSpent!==undefined){
  if(data.recognizeSpellSpent!==true||data.stalwartSong!==undefined||data.divineGrace!==undefined||data.charmedLife!==undefined||data.divineAegis!==undefined||data.inspiringResilience!==undefined||data.bloodRising!==undefined||reaction!==undefined||!canRecognizeSpell(actor,context.recognition))throw Error('Invalid Recognize Spell reaction');
  actor=paySpellRecognition(actor,context.recognition,data.recognizeSpellQuick===true);
 }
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
 if(data.inspiringResilience!==undefined){
  if(data.inspiringResilience!==true||reaction!==undefined||data.stalwartSong!==undefined||data.divineGrace!==undefined||data.charmedLife!==undefined||data.divineAegis!==undefined||!canInspiring(actor,context))throw Error('Invalid Inspiring Resilience reaction');
  actor=spendCombatReaction(actor);
 }
 if(data.ancestrySaveTempHp!==undefined&&(data.ancestrySaveTempHp!==true||reaction!=='Unwavering Resilience'))throw Error('Invalid Unwavering Resilience receipt');
 let risen:string|undefined;
 if(data.bloodRising!==undefined){
  if(typeof data.bloodRising!=='string'||reaction!==undefined||data.stalwartSong!==undefined||data.divineGrace!==undefined||data.charmedLife!==undefined||data.divineAegis!==undefined||!risingOptions(actor,context).some(o=>o.id===data.bloodRising))throw Error('Invalid Blood Rising reaction');
  actor=spendCombatReaction(actor);risen=data.bloodRising;
 }
 if(reaction!==undefined){
  const selected=reactionOptions(actor,context).find(n=>n===reaction);
  if(!selected)throw Error('Ancestry save reaction no longer available');
  actor=applyAncestryMagicSaveReaction(actor,selected,context.traits,context.magical,context.save,context.originId).actor;
  if(selected==='Empty Vessel')actor=openVessel(actor,context.turnOwnerId);
  if(data.ancestrySaveTempHp===true)actor=bolsterUnwaveringResilience(actor);
  if(data.spellSurvivor===true)actor=applySpellSurvivor(actor,context.originId,context.turnOwnerId);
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
 const paid=state.map(a=>a.id===targetId?actor!:a);
 const next=risen?settleBloodRising(paid,targetId,risen,context.spellTradition,context.originId,{encounterId:context.encounterId!,turnOwnerId:context.turnOwnerId!,applicationId:'blood-rising:'+targetId+':'+context.encounterId+':'+context.originId}):paid;
 return paySaveHeroPoint(next,targetId,hero===true);
}
