import {templateDamageBonus,type CreatureTemplate} from '../core/creatureTemplate';
import {ownsFastRecovery} from '../exploration/generalFeatRecovery';
import {exposeAffliction,advanceAffliction,repeatPoisonExposure,type AfflictionDefinition,type AfflictionState,type AfflictionTransition,type SaveDegree} from '../effects/afflictions';
import {validateEffectGroups,type EffectGroup} from '../effects/effectGroups';
import type {CharacterSheet} from '../../../types/pf2e';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {validSpellOutcomeCondition} from './spellSaveOutcomes';
import type {DieRoller} from '../resolution/checks';
import type {MovementSaveContext} from './deadweightMutagenRules';
import {heritageSourceFacts,ancestryIdentity} from '../../characterSourceFacts';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';

/** An exact reviewed mapping, not a new affliction store. The existing
 * lifecycle owns stages and timers; the caller owns checks, source acquisition,
 * stage effect execution and commit. Never infer effect lifetime from prose. */
export interface AfflictionEffectBinding {
 effectId:string;
 lifetime:'instant'|'stage-bound'|'independent'|'affliction-bound';
}
export interface ReviewedAffliction {
 definition:AfflictionDefinition;
 effects:readonly AfflictionEffectBinding[];
}
export interface AfflictionOccurrence {
 ownerId:string;
 recipientId:string;
 lifecycle:AfflictionState;
 /** Exact active group for stage-bound effects; independent effects are not
  * members of this group. The authoritative occurrence inventory supplies it. */
 stageGroupId?:string;
 /** One exact group for each condition locked until the affliction ends. */
 afflictionGroupIds?:Record<string,string>;
}
export type AfflictionBoundary =
 | {kind:'expose';instanceId:string;ownerId:string;recipientId:string;nowSeconds:number}
 | {kind:'advance';nowSeconds:number;occurrence:AfflictionOccurrence}
 | {kind:'repeat-poison';nowSeconds:number;occurrence:AfflictionOccurrence};
export interface AfflictionBoundaryPlan {
 next:AfflictionOccurrence|null;
 reason:AfflictionTransition['reason'];
 removeGroup?:{groupId:string;ownerId:string};
 apply:readonly AfflictionEffectBinding[];
 /** Only needed when the applying transaction creates stage-bound members.
  * It must register the group and all members atomically and bind this ID. */
 stageGroupId?:string;
 /** New cure-bound groups to create, and exact groups to remove on cure. */
 afflictionGroups?:readonly {effectId:string;groupId:string}[];
 removeAfflictionGroups?:readonly {groupId:string;ownerId:string}[];
}
const id=(x:unknown):x is string=>typeof x==='string'&&x.trim()===x&&x.length>0;
const time=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const positive=(x:unknown):x is number=>time(x)&&x>0;
const degrees:readonly SaveDegree[]=['criticalSuccess','success','failure','criticalFailure'];
const stageIds=(d:AfflictionDefinition,stage:number)=>d.stages[stage-1].effectIds;
const groupId=(instanceId:string,nowSeconds:number,kind:string)=>JSON.stringify(['affliction-stage',instanceId,nowSeconds,kind]);
function validateDefinition(review:ReviewedAffliction):void{
 const d=review?.definition;
 if(!d||!id(d.id)||!['poison','disease','curse','other'].includes(d.kind)||!Array.isArray(d.stages)||!d.stages.length||d.stages.length>20||
   d.onsetSeconds!==undefined&&!time(d.onsetSeconds)||d.maximumSeconds!==undefined&&!positive(d.maximumSeconds)||
   d.virulent!==undefined&&typeof d.virulent!=='boolean'||d.repeatExposure!==undefined&&(d.repeatExposure!=='ignored'||d.kind!=='poison')||!Array.isArray(review.effects))throw Error('Invalid reviewed affliction');
 const effects=review.effects as readonly AfflictionEffectBinding[];
 if(effects.some(e=>!e||!id(e.effectId)||!['instant','stage-bound','independent','affliction-bound'].includes(e.lifetime))||new Set(effects.map(e=>e.effectId)).size!==effects.length)throw Error('Invalid affliction effect binding');
 const known=new Set(effects.map(e=>e.effectId));
 const used=new Set<string>();
 for(const [index,stage] of (d.stages as readonly AfflictionDefinition['stages'][number][]).entries()){
   if(!stage||(stage.terminal===true?(index!==d.stages.length-1||index<2||stage.intervalSeconds!==0||stage.intervalDie!==undefined):!positive(stage.intervalSeconds)||stage.intervalDie!==undefined&&![4,6,8,10,12].includes(stage.intervalDie))||!Array.isArray(stage.effectIds)||new Set(stage.effectIds).size!==stage.effectIds.length||stage.effectIds.some((e:string)=>!known.has(e)))throw Error('Incomplete stage effects');
   for(const e of stage.effectIds)used.add(e);
 }
 if(used.size!==known.size)throw Error('Unused stage effect binding');
}
function validateOccurrence(review:ReviewedAffliction,occ:AfflictionOccurrence,groups:readonly EffectGroup[]){
 const d=review.definition,s=occ?.lifecycle;
 if(!id(occ?.ownerId)||!id(occ?.recipientId)||!s||!id(s.instanceId)||s.definitionId!==d.id||!positive(s.stage)||s.stage>d.stages.length||
   typeof s.onsetPending!=='boolean'||!time(s.startedAt)||!positive(s.nextSaveAt)||s.nextSaveAt<=s.startedAt||
   ![0,1].includes(s.consecutiveSuccesses)||!d.virulent&&s.consecutiveSuccesses!==0||
   s.onsetPending&&(!d.onsetSeconds||s.nextSaveAt!==s.startedAt+d.onsetSeconds||s.consecutiveSuccesses!==0))throw Error('Invalid affliction occurrence');
 if(d.stages[s.stage-1].terminal)throw Error('Terminal stage cannot remain active');
 const locked=Object.entries(occ.afflictionGroupIds??{});
 if(s.onsetPending&&locked.length||new Set(locked.map(([,g])=>g)).size!==locked.length||locked.some(([effectId,g])=>!review.effects.some(e=>e.effectId===effectId&&e.lifetime==='affliction-bound')||!id(g)||g===occ.stageGroupId||!groups.some(x=>x.id===g&&x.ownerId===occ.ownerId&&x.sourceId===d.id&&x.members.length>0&&x.members.every(m=>m.entityId===occ.recipientId))))throw Error('Unbound cure-locked affliction group');
 const stageBound=!s.onsetPending&&stageIds(d,s.stage).some(e=>review.effects.find(b=>b.effectId===e)!.lifetime==='stage-bound');
 if(stageBound!==!!occ.stageGroupId)throw Error('Missing or unexpected stage group');
 if(occ.stageGroupId){
   const g=groups.find(g=>g.id===occ.stageGroupId);
   if(!g||g.ownerId!==occ.ownerId||g.sourceId!==d.id||!g.members.length||g.members.some(m=>m.entityId!==occ.recipientId))throw Error('Unbound affliction stage group');
 }
}
function prepare(review:ReviewedAffliction,command:AfflictionBoundary,groups:readonly EffectGroup[]){
 validateDefinition(review);
 const groupIssue=validateEffectGroups(groups);
 if(groupIssue)throw Error(groupIssue);
 if(!time(command.nowSeconds))throw Error('Invalid affliction boundary clock');
 const d=review.definition,now=command.nowSeconds;
 if(command.kind==='expose'){
   if(![command.instanceId,command.ownerId,command.recipientId].every(id))throw Error('Invalid exposure binding');
   return {requiresSave:true};
 }
 if(command.kind!=='advance'&&command.kind!=='repeat-poison')throw Error('Unknown affliction boundary');
 validateOccurrence(review,command.occurrence,groups);
 const s=command.occurrence.lifecycle;
 if(now<s.startedAt)throw Error('Reversed affliction clock');
 const expires=d.maximumSeconds===undefined?Infinity:s.startedAt+(d.onsetSeconds??0)+d.maximumSeconds;
 const nextBoundary=Math.min(expires,s.nextSaveAt);
 if(now>nextBoundary)throw Error('Earlier affliction boundary must settle first');
 if(command.kind==='repeat-poison'){
   if(d.kind!=='poison'||now>=nextBoundary)throw Error('Resolve scheduled boundary before repeat exposure');
   return {requiresSave:true};
 }
 return {requiresSave:now===nextBoundary&&now<expires&&!s.onsetPending};
}
/** Check whether the trusted scheduled boundary requires a save before drawing
 * randomness. Overdue boundaries reject rather than skipping stage ticks.
 * The scheduler must process missed boundaries in chronological order. */
export function afflictionBoundaryRequiresSave(review:ReviewedAffliction,command:AfflictionBoundary,groups:readonly EffectGroup[]):boolean{
 return prepare(review,command,groups).requiresSave;
}
/** Given an already-resolved save degree (when required), return a private
 * transition plan. No action resources, RNG, effects or clocks are committed.
 * Remove only the exact previous stage group; independent effects survive. */
export type AfflictionPartyMember=Pick<CharacterSheet,'id'|'ancestry'|'heritage'|'level'>&Partial<Pick<CharacterSheet,'feats'>>;
/** Trusted party inventory is supplied by the scheduler, never by a serialized
 * action or affliction definition. Resolve the affected PC rather than the
 * source of the poison. Missing or ambiguous authority fails closed. */
// All three pinned heritages use the same ongoing poison recovery contract.
const enhancedPoisonRecoveryHeritages=new Set(['heritages:UV2sABrTC5teOXTE','heritages:Q5NrFWKDMCoVn9qR','heritages:OBxrlZKg0IC5n238']);
const recoveryFeats=[
 {feat:'Cleansing Subroutine',sourceId:'feats:EEJKztPOpy5utha9',ancestry:'android',minimumLevel:1,kind:'poison'},
 {feat:'Wash Out',sourceId:'feats:lwzspz4dktZLgqlY',ancestry:'poppet',minimumLevel:1,kind:'poison'},
 {feat:'Inoculation Subroutine',sourceId:'feats:rp3mjgFXBVZYCleU',ancestry:'android',minimumLevel:5,kind:'disease'},
] as const;
// Inured to Alchemy covers only poisons and drugs that come from alchemical items.
const ownsInured=(p:Pick<AfflictionPartyMember,'level'|'feats'>)=>!!p.feats?.some(f=>f.category==='Class'&&f.level<=p.level&&p.level>=4&&
 (f.publishedFeatSourceId?f.publishedFeatSourceId==='feats:gL7QZsSMldjwE6te':f.name.trim().toLowerCase()==='inured to alchemy'));
/** Same recovery contribution for campaign and native combat owners; only
 * ongoing affliction saves consume this, never initial exposure. */
export function enhancedAfflictionRecovery(p:Pick<AfflictionPartyMember,'level'|'feats'>&Partial<Pick<AfflictionPartyMember,'ancestry'|'heritage'>>,kind:AfflictionDefinition['kind'],definitionId=''):'enhanced-poison'|'enhanced-disease'|undefined{
 if(!(kind==='poison'||kind==='disease')||!Number.isSafeInteger(p.level)||p.level<1||p.level>20)return;
 if(ownsFastRecovery(p))return kind==='poison'?'enhanced-poison':'enhanced-disease';
 if(kind==='poison'&&definitionId.startsWith('equipment:')&&ownsInured(p))return 'enhanced-poison';
 if(!p.ancestry||!p.heritage)return;
 if(kind==='poison'&&enhancedPoisonRecoveryHeritages.has(heritageSourceFacts(p.ancestry,p.heritage)?.id??''))return 'enhanced-poison';
 const acquired=recoveryFeats.some(r=>r.kind===kind&&ancestryIdentity(p.ancestry!)===r.ancestry&&
   (ownedFixedAncestrySource(p.feats??[],p.level,r,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=r.minimumLevel);
 return acquired?(kind==='poison'?'enhanced-poison':'enhanced-disease'):undefined;
}
function enhancedRecoveryRecipient(recipientId:string,party:readonly AfflictionPartyMember[],kind:AfflictionDefinition['kind'],definitionId:string){
 const matches=party.filter(p=>!!p.id&&recipientId==='comb-pc-'+p.id);
 return matches.length===1?enhancedAfflictionRecovery(matches[0],kind,definitionId):undefined;
}
export function planAfflictionBoundary(review:ReviewedAffliction,command:AfflictionBoundary,groups:readonly EffectGroup[],degree?:SaveDegree,authoritativeParty:readonly AfflictionPartyMember[]=[],roll?:DieRoller):AfflictionBoundaryPlan{
 const {requiresSave}=prepare(review,command,groups);
 if(requiresSave?(degree===undefined||!degrees.includes(degree)):degree!==undefined)throw Error('Unexpected or missing affliction save degree');
 const d=review.definition;
 const previous=command.kind==='expose'?undefined:command.occurrence;
 const ownerId=command.kind==='expose'?command.ownerId:command.occurrence.ownerId;
 const recipientId=command.kind==='expose'?command.recipientId:command.occurrence.recipientId;
 const result=command.kind==='expose'?exposeAffliction(d,command.instanceId,command.nowSeconds,degree!,roll):
   command.kind==='repeat-poison'?repeatPoisonExposure(d,command.occurrence.lifecycle,degree!):
   advanceAffliction(d,command.occurrence.lifecycle,command.nowSeconds,degree,
     enhancedRecoveryRecipient(recipientId,authoritativeParty,d.kind,d.id),roll);
 const held=previous?.afflictionGroupIds??{};
 const apply=result.applyStage===undefined?[]:stageIds(d,result.applyStage).map(e=>({...review.effects.find(b=>b.effectId===e)!})).filter(e=>e.lifetime!=='affliction-bound'||!held[e.effectId]);
 const added=result.state?apply.filter(e=>e.lifetime==='affliction-bound').map(e=>({effectId:e.effectId,groupId:JSON.stringify(['affliction-locked',result.state!.instanceId,e.effectId])})):[];
 if(added.some(e=>groups.some(g=>g.id===e.groupId)))throw Error('Duplicate cure-locked affliction group');
 const afflictionGroupIds={...held,...Object.fromEntries(added.map(e=>[e.effectId,e.groupId]))};
 const newGroup=result.state&&apply.some(e=>e.lifetime==='stage-bound')?groupId(result.state.instanceId,command.nowSeconds,command.kind):undefined;
 if(newGroup&&groups.some(g=>g.id===newGroup)&&!(result.removeStageEffects&&previous?.stageGroupId===newGroup))throw Error('Duplicate affliction boundary application');
 const keptGroup=result.removeStageEffects?undefined:previous?.stageGroupId;
 const next=result.state?{ownerId,recipientId,lifecycle:result.state,...(newGroup??keptGroup?{stageGroupId:newGroup??keptGroup}:{}),...(Object.keys(afflictionGroupIds).length?{afflictionGroupIds}:{})}:null;
 return {next,reason:result.reason,apply,...(result.removeStageEffects&&previous?.stageGroupId?{removeGroup:{groupId:previous.stageGroupId,ownerId}}:{}),...(newGroup?{stageGroupId:newGroup}:{}),...(added.length?{afflictionGroups:added}:{}),...(!result.state&&Object.keys(held).length?{removeAfflictionGroups:Object.values(held).map(groupId=>({groupId,ownerId}))}:{})};
}

const damageTypes=['poison','acid','cold','electricity','fire','sonic','spirit','void'] as const;
export type AfflictionDamageType=typeof damageTypes[number];
const lastingConditions=['Drained','Frightened','Sickened'] as const;
const bleedFormula=/^[1-9]\d*(?:d(?:4|6|8|10|12))?$/;
type LastingCondition=typeof lastingConditions[number];
/** Typed operations for the EXISTING affliction planner. No second stage
 * clock, exposure policy or condition store. The native transaction owner
 * still proves acquisition, damage/reaction authority and persistent groups. */
export type AfflictionStageOperation=
 | {effectId:string;kind:'damage';formula:string;damageType:AfflictionDamageType}
 /** Applied on entering the stage, then left to its own recovery. */
 | {effectId:string;kind:'condition';conditionId:string;name:LastingCondition;value:number;lasting:true}
 /** Blindness with a time of its own, which the stage does not cut short. */
 | {effectId:string;kind:'condition';conditionId:string;name:'Blinded';rounds:number;value?:never;lasting:true}
 /** Bleeding goes on until the creature recovers from it. `holdsSickened` keeps sickened at 1 for as long. */
 | {effectId:string;kind:'condition';conditionId:string;name:'Persistent Damage';formula:string;damageType:'bleed';holdsSickened?:true;value?:never;lasting:true}
 | {effectId:string;kind:'condition';conditionId:string;name:'Clumsy'|'Enfeebled'|'Stupefied'|'Slowed'|'Sickened';value:number;lasting?:never}
 | {effectId:string;kind:'condition';conditionId:string;name:'Unconscious'|'Paralyzed'|'Off-Guard'|'Fatigued'|'Confused'|'Blinded';value?:never;lasting?:never}
 /** Unconsciousness also knocks prone, which outlasts it. */
 | {effectId:string;kind:'condition';conditionId:string;name:'Prone';value?:never;lasting:true}
 | {effectId:string;kind:'condition';conditionId:string;name:'No Reactions';value?:never;lasting?:never}
 /** Added to the DC of the flat check that ends persistent bleed damage. */
 | {effectId:string;kind:'condition';conditionId:string;name:'Recovery Penalty';bleedDC:number;value?:never;lasting?:never}
 /** A status penalty in feet. */
 | {effectId:string;kind:'condition';conditionId:string;name:'Speed Penalty';feet:number;speeds:'all'|'land';value?:never;lasting?:never}
 | {effectId:string;kind:'death'};
export interface ReviewedAfflictionOperations extends ReviewedAffliction {
 readonly operations:readonly AfflictionStageOperation[];
}
/** The affliction, rather than its current stage, is the effect being resisted.
 * Only the reviewed stage operations establish which conditions it can inflict. */
export function afflictionSaveContext(review:ReviewedAfflictionOperations):MovementSaveContext{
 const operations=bindAfflictionStageOperations(review);
 return {inflictedConditions:[...new Set([...operations.values()].flatMap(o=>o.kind==='condition'?[o.name]:[]))].sort()};
}
export function bindAfflictionStageOperations(review:ReviewedAfflictionOperations){
 validateDefinition(review);
 if(!Array.isArray(review.operations)||review.operations.length!==review.effects.length||
    new Set(review.operations.map(o=>o.effectId)).size!==review.operations.length)throw Error('Incomplete affliction stage operations');
 const byId=new Map(review.operations.map(o=>[o.effectId,o]));
 for(const e of review.effects){
  const o=byId.get(e.effectId);
  if(!o||o.kind==='damage'&&(e.lifetime!=='instant'||!damageTypes.includes(o.damageType)||!isReviewedAmountFormula(o.formula))||
    o.kind==='condition'&&o.lasting&&(e.lifetime!=='independent'||!id(o.conditionId)||(o.name==='Prone'?o.value!==undefined:o.name==='Blinded'?!positive(o.rounds):o.name==='Persistent Damage'?o.damageType!=='bleed'||!bleedFormula.test(o.formula)||o.holdsSickened!==undefined&&o.holdsSickened!==true:!lastingConditions.includes(o.name)||!validSpellOutcomeCondition({name:o.name,value:o.value})))||
    o.kind==='condition'&&!o.lasting&&(!['stage-bound','affliction-bound'].includes(e.lifetime)||!id(o.conditionId)||!['Clumsy','Enfeebled','Stupefied','Slowed','Sickened','Unconscious','Paralyzed','Off-Guard','Fatigued','Confused','Blinded','No Reactions','Speed Penalty','Recovery Penalty'].includes(o.name)||(o.name==='Recovery Penalty'?o.value!==undefined||!positive(o.bleedDC)||o.bleedDC>9:o.name==='Speed Penalty'?o.value!==undefined||![5,10,15,20,25,30].includes(o.feet)||!['all','land'].includes(o.speeds):['No Reactions','Unconscious','Paralyzed','Off-Guard','Fatigued','Confused','Blinded'].includes(o.name)?o.value!==undefined:!validSpellOutcomeCondition({name:o.name,value:o.value})))||
    o.kind==='death'&&(e.lifetime!=='instant'||!review.definition.stages.some(s=>s.terminal&&s.effectIds.includes(e.effectId))||review.definition.stages.some(s=>!s.terminal&&s.effectIds.includes(e.effectId)))||
    !['damage','condition','death'].includes(o.kind))throw Error('Unsupported affliction operation binding');
 }
 return byId;
}
export function planAfflictionStageOperations(review:ReviewedAfflictionOperations,command:AfflictionBoundary,groups:readonly EffectGroup[],degree?:SaveDegree,party:readonly AfflictionPartyMember[]=[],roll?:DieRoller){
 const byId=bindAfflictionStageOperations(review);
 const plan=planAfflictionBoundary(review,command,groups,degree,party,roll);
 return {...plan,operations:plan.apply.map(e=>({...byId.get(e.effectId)!}))};
}
/** Roll stage-entry damage only after the native clock/save owner accepts
 * the boundary. The calling damage transaction records dice and settles
 * ordinary IWR; damage never becomes a persistent stage group member. */
export function rollAfflictionStageDamage(operations:readonly AfflictionStageOperation[],roll:DieRoller,template:CreatureTemplate='none'){
 const damages=operations.filter((o):o is Extract<AfflictionStageOperation,{kind:'damage'}>=>o.kind==='damage');
 if(new Set(damages.map(o=>o.effectId)).size!==damages.length||damages.some(o=>!isReviewedAmountFormula(o.formula)))throw Error('Invalid affliction damage operation');
 // One packet for each type; a template changes the first.
 return [...new Set(damages.map(o=>o.damageType))].map((type,i)=>{
  const base=damages.reduce((n,o)=>o.damageType===type?n+rollReviewedFormula(o.formula,roll):n,0);
  return {type,amount:template==='none'||i?base:Math.max(1,base+templateDamageBonus(template,false))};
 });
}
