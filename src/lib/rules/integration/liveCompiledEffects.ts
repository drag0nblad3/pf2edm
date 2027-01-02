import {giveGift,isVesselGift} from './sustainedGifts';
import {expireTimberTree} from './timberSentinelStock';
import {reconcileFreshProduceLinks} from '../../combatCarriedItems';
import {grantTemporaryImmunity,temporaryImmunityActivity} from '../effects/temporaryImmunity';
import {reduceLiveCondition} from '../combat/conditionState';
import {isLiving} from '../../spellEffects';
import {grantedStrikeIssue,reconcileMutagenWeapons} from './mutagenWeapons';
import {reconcileCombatInventoryBulk} from '../../inventoryEncumbrance';
import {reconcileCombatTemporaryHp,advanceFullHealthTemporaryHp} from './combatTemporaryHp';
import {availableHands} from '../../playerEquipmentRules';
import {lightHandCount} from './illumination';
import {grantCompiledTemporaryHp,grantCompiledSustainTemporaryHp,reconcileCompiledSustainTemporaryHp} from './compiledSustainTemporaryHp';
import {THICKET_SOURCE} from '../../compendium/basicTimedBuffSpells';
import {isEmotionCompiledSource,isTimedBuffSource} from '../../compendium/compiledSpells';
import {reactionSpellOf} from '../../compendium/reactionSpells';
import {advanceElapsedConditions} from './elapsedConditions';
import type {Combatant} from '../../../types/pf2e';
import {publishedRule} from '../imports/liveEffectRules';
import {baseSpeedSelector,baseSpeedSelectors,grantedFactSelectors,isCompiledGrantedFactMember,isCompiledItemDefenseMember,DEXTERITY_CAP,UNARMORED_DEFENSE,PUBLISHED_RULE,landSpeedShareSelector,DARKVISION_GRANT,type GrantedMovement,removeCompiledEffect,activateCompiledEffect,advanceCompiledEffects,compiledEffectModifiers,isCompiledBaseSpeedMember,isCompiledSpeedPenaltyMember,independentPenaltyGroup,independentWeaknessGroup,independentRelativeAttackGroup,isCompiledRelativeAttackMember,independentTimedPropertyGroup,isCompiledTimedPropertyMember,timedPropertySelectors,type TimedProperty,emptyCompiledEffects,validateCompiledEffect,chosenEffect,settleCompiledEffectAction,type CompiledEffectDefinition,type CompiledEffectState,type CompiledEffectClockContext,isCompiledSpellEventValueMember,INVISIBILITY_SIGHT,MAGIC_HIDE_SOURCE,BIT_OF_LUCK_SOURCE,SAVE_FORTUNE_GRANT,SOUND_SUPPRESSION,VEIL_OF_CONFIDENCE_SOURCE,VITALITY_HEALING_INCREMENT,FRIGHTENED_ACQUISITION_REDUCTION,isCompiledTargetingConcealmentMember,TARGETING_CONCEALMENT_DC} from '../effects/compiledEffects';
import {validCompiledRegenerationSuppression} from '../effects/compiledRecurringHealing';
import {validateEffectGroups} from '../effects/effectGroups';
import {advanceScopedEffects} from '../effects/sourceScopedEffects';
import {isValidDurationEvent,type DurationEvent} from '../effects/durations';
import type {EffectActionBinding,EffectActionRequest} from '../effects/effectActions';
import type {NumericModifier} from '../resolution/modifiers';
import type {DexterityCap} from '../resolution/armorClass';
import {actorVerifiedArmorClassBasis} from './stagedEquipmentModifiers';

const liveSelectors=new Set([...timedPropertySelectors,'attack-other-than-origin',INVISIBILITY_SIGHT,SAVE_FORTUNE_GRANT,SOUND_SUPPRESSION,VITALITY_HEALING_INCREMENT,FRIGHTENED_ACQUISITION_REDUCTION,TARGETING_CONCEALMENT_DC,...baseSpeedSelectors,...grantedFactSelectors,'land-speed','all-speeds','ac','attack','damage','fortitude','reflex','will','perception','acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery']);
/** An item bonus only where the gear it competes with is known; bounded untyped Speed penalties are supported;
 * no conditions until legacy condition ownership is unified. */
export function liveCompiledEffectIssue(def:CompiledEffectDefinition):string|undefined{
 if(def.choices)return validateCompiledEffect(def)??def.choices.map(c=>liveCompiledEffectIssue(chosenEffect(def,c.key)!)).find(issue=>issue);
 const issue=validateCompiledEffect(def);
 if(issue)return issue;
 if(def.duration.kind!=='origin-start-or-elapsed'&&!(def.duration.kind==='next-turn-boundary'&&def.duration.subject==='origin'&&def.duration.boundary==='end')&&!(def.duration.kind==='next-turn-boundary'&&def.duration.subject==='recipient'&&def.duration.boundary==='start'&&def.members.every(m=>m.kind==='damage-defense'))&&!(def.duration.kind==='next-turn-boundary'&&def.duration.subject==='recipient'&&def.duration.boundary==='end'&&def.members.length===1&&isCompiledRelativeAttackMember(def.members[0]))&&!(def.duration.kind==='sustained'&&Number.isSafeInteger(def.duration.maximumSeconds/6))&&!(def.duration.kind==='actor-boundary'&&def.duration.subject==='origin'&&def.duration.boundary==='end'&&def.members.every(m=>m.kind==='recurring-healing'&&m.family==='regeneration')))return 'Only finite origin-start or encounter-round sustained durations are migrated';
 if(def.members.some(m=>m.kind!=='damage-defense'&&m.kind!=='recurring-healing'&&(m.kind!=='modifier'||!['status','circumstance'].includes(m.type)&&!isCompiledSpeedPenaltyMember(m)&&!isCompiledBaseSpeedMember(m)&&!isCompiledGrantedFactMember(m)&&!isCompiledItemDefenseMember(m)&&!isCompiledTimedPropertyMember(m)&&!isCompiledTargetingConcealmentMember(m)&&!isCompiledSpellEventValueMember(m)||!m.selectors.every(s=>liveSelectors.has(s)))))return 'Unsupported live effect member';
}
/** Validate checkpoint state as a closed set of exact group/member bindings.
 * The recipient owns persistence, the origin owns expiration. */
export function validateLiveCompiledEffects(state:CompiledEffectState,recipientId:string,actorIds:ReadonlySet<string>):string|undefined{
 return validateCompiledModifierState(state,recipientId,actorIds,false);
}
/** Headless lifecycle action fixtures only. Existing live checkpoint gate remains strict. */
export function validateCompiledActionState(state:CompiledEffectState,recipientId:string,actorIds:ReadonlySet<string>):string|undefined{
 return validateCompiledModifierState(state,recipientId,actorIds,true);
}
function validateCompiledModifierState(state:CompiledEffectState,recipientId:string,actorIds:ReadonlySet<string>,allowSustained:boolean):string|undefined{
 try{
  if(!state||!Array.isArray(state.groups)||!Array.isArray(state.modifiers)||!Array.isArray(state.conditions)||state.conditions.length||state.damageDefenses!==undefined&&!Array.isArray(state.damageDefenses)||state.recurringHealing!==undefined&&!Array.isArray(state.recurringHealing))return 'Unsupported compiled effect state';
  const issue=validateEffectGroups(state.groups);
  if(issue)return issue;
  const seen=new Set<string>(),sources=new Map<string,boolean>();
  for(const g of state.groups){
   if(g.auraParent||g.duration.kind!=='elapsed'&&!actorIds.has(g.ownerId)||!(g.duration.kind==='elapsed'||g.duration.kind==='turns'&&g.duration.actorId===g.ownerId&&(g.duration.boundary==='start'||g.duration.boundary==='end'&&(g.duration.remaining<=2||g.members.every(m=>m.kind==='recurring-healing')&&state.recurringHealing?.filter(r=>r.groupId===g.id).every(r=>r.member.family==='regeneration')))||g.duration.kind==='turns'&&g.duration.actorId===recipientId&&g.duration.boundary==='start'&&g.duration.remaining===1&&g.members.every(m=>m.kind==='damage-defense')||independentRelativeAttackGroup(state,g)||g.duration.kind==='sustained-turn'&&g.duration.ownerId===g.ownerId||allowSustained&&g.duration.kind==='sustained'&&g.duration.actorId===g.ownerId)||!g.members.length)return 'Invalid live group clock or source';
   const independent=independentPenaltyGroup(state,g)||independentWeaknessGroup(state,g)||independentRelativeAttackGroup(state,g)||independentTimedPropertyGroup(state,g);
   if(sources.has(g.sourceId)&&!(sources.get(g.sourceId)&&independent))return 'Invalid overlapping live source';
   sources.set(g.sourceId,independent);
   for(const link of g.members){
    if(!['modifier','damage-defense','recurring-healing'].includes(link.kind)||link.entityId!==recipientId||seen.has(link.occurrenceId))return 'Invalid live group membership';
    const matches=(link.kind==='modifier'?state.modifiers:link.kind==='damage-defense'?state.damageDefenses??[]:state.recurringHealing??[]).filter(m=>m.id===link.occurrenceId);
    if(matches.length!==1)return 'Missing or duplicate modifier';
    const m=matches[0];
    if(m.member.kind!==link.kind||m.groupId!==g.id||m.recipientId!==recipientId||m.source.id!==g.sourceId||m.id!==JSON.stringify([g.id,recipientId,m.member.id]))return 'Invalid modifier identity';
    const remaining=g.duration.kind==='turns'?g.duration.remaining:1;
    if(link.kind==='recurring-healing'&&g.duration.kind==='elapsed')return 'Unsupported elapsed recurring healing boundary';
    if(link.kind==='recurring-healing'&&!validCompiledRegenerationSuppression(m as import('../effects/compiledRecurringHealing').AppliedRecurringHealing))return 'Invalid regeneration suppression clock';
    if(m.member.kind==='recurring-healing'&&m.member.temporaryHpOnSustain!==undefined&&g.duration.kind!=='sustained-turn')return 'Invalid sustained temporary HP owner';
    if(liveCompiledEffectIssue({source:m.source,duration:g.duration.kind==='turns'&&g.duration.actorId!==g.ownerId?{kind:'next-turn-boundary',subject:'recipient',boundary:g.duration.boundary}:g.duration.kind==='sustained-turn'?{kind:'sustained',maximumSeconds:g.duration.maximumStartsRemaining*6}:g.duration.kind==='turns'&&g.duration.boundary==='end'&&m.member.kind==='recurring-healing'&&m.member.family==='regeneration'?{kind:'actor-boundary',subject:'origin',boundary:'end',occurrences:remaining}:g.duration.kind==='turns'&&g.duration.boundary==='end'?{kind:'next-turn-boundary',subject:'origin',boundary:'end'}:{kind:'origin-start-or-elapsed',rounds:remaining,seconds:remaining*6},members:[m.member]}))return 'Invalid live modifier';
    seen.add(m.id);
   }
  }
  if(seen.size!==state.modifiers.length+(state.damageDefenses?.length??0)+(state.recurringHealing?.length??0))return 'Orphan compiled member';
 }catch{return 'Malformed compiled effect state';}
}
/** Pure private transition for an authorized spell/effect application. The
 * transaction owner still owes resource payment, targeting and interruption.
 * Do not call after a legacy handler applied the same source. */
export function applyLiveCompiledEffect(actors:readonly Combatant[],definition:CompiledEffectDefinition,application:{id:string;originId:string;recipientId:string;encounterId:string;turnOwnerId:string;nowSeconds?:number;appendApplication?:boolean;independentPenalty?:boolean;allowDefeatedOrigin?:boolean;/** Asked in anyone's turn, by an area that stays. */offTurn?:true}):Combatant[]{
 const issue=definition.choices?'Choose what the spell grants':liveCompiledEffectIssue(definition);
 if(issue)throw Error(issue);
 const ids=new Set(actors.map(a=>a.id));
 if(ids.size!==actors.length||!ids.has(application.originId)||!ids.has(application.recipientId))throw Error('Invalid actor identity');
 const origin=actors.find(a=>a.id===application.originId)!,recipient=actors.find(a=>a.id===application.recipientId)!;
 const ownAnimal=definition.source.id===MAGIC_HIDE_SOURCE&&recipient.masterCombatantId===origin.id&&recipient.companionKind==='animal_companion'&&recipient.side===origin.side;
 if(origin.defeated&&!(application.allowDefeatedOrigin&&definition.members.every(m=>m.kind==='damage-defense'||m.kind==='modifier'&&m.value<0))||recipient.defeated||origin.masterCombatantId||definition.source.id===MAGIC_HIDE_SOURCE&&!ownAnimal)throw Error('Unsupported activation recipient or origin');
 if(definition.recipient==='eidolon'){if(recipient.companionKind!=='eidolon'||recipient.masterCombatantId!==origin.id)throw Error(definition.source.name+' requires your eidolon');}
 else if(definition.recipient&&!(definition.recipient==='living'?isLiving(recipient):recipient.traits?.some(t=>t.toLowerCase()==='undead')))throw Error(definition.source.name+' requires '+(definition.recipient==='living'?'a living':'an undead')+' recipient');
 // What competes with worn armor and its runes needs to know them.
 const touches=(selectors:readonly string[])=>definition.members.some(m=>m.kind==='modifier'&&(m.type==='item'||[DEXTERITY_CAP,UNARMORED_DEFENSE].includes(m.selectors[0]))&&m.selectors.some(s=>selectors.includes(s)));
 if(touches(['ac',DEXTERITY_CAP,UNARMORED_DEFENSE])&&(actorVerifiedArmorClassBasis(recipient)?.unarmoredRank===undefined||recipient.battleForm)||touches(['fortitude','reflex','will'])&&!recipient.wornSaveAcquisition&&actorVerifiedArmorClassBasis(recipient)?.resilient===undefined)throw Error(definition.source.name+' requires verified armor and saving throws');
 if(definition.source.id===VEIL_OF_CONFIDENCE_SOURCE&&origin.id!==recipient.id)throw Error('Veil of Confidence requires self');
 const bitOfLuck=definition.source.id===BIT_OF_LUCK_SOURCE;
 const immunityBinding={sourceId:BIT_OF_LUCK_SOURCE,scope:'all-casters' as const};
 const clock={nowSeconds:application.nowSeconds,encounterId:application.encounterId};
 if(bitOfLuck&&(!Number.isSafeInteger(application.nowSeconds)||application.nowSeconds!<0||!Number.isSafeInteger(application.nowSeconds!+86400)||temporaryImmunityActivity(recipient.sourceScopedEffects??[],immunityBinding,recipient.id,origin.id,clock)!==false))throw Error('Bit of Luck requires a game clock and a nonimmune recipient');
 const immunity=bitOfLuck?grantTemporaryImmunity(recipient.sourceScopedEffects??[],immunityBinding,recipient.id,origin.id,{kind:'elapsed',expiresAtSeconds:application.nowSeconds!+86400},clock):undefined;
 let state=recipient.compiledEffects??emptyCompiledEffects();
 // Reviewed aura children are owned and validated by the aura authority.
 const invalid=validateLiveCompiledEffects(withoutAuraChildren(state),recipient.id,ids);
 if(invalid)throw Error(invalid);
 // Recasting a reviewed simple timed buff replaces its prior application
 // rather than stacking it or rejecting a valid fresh cast.
 if((definition.source.kind==='item'||isTimedBuffSource(definition.source.id)||reactionSpellOf(definition.source.id)||application.originId===application.recipientId&&definition.members.length===1&&isCompiledBaseSpeedMember(definition.members[0]))&&!application.appendApplication){
  for(const group of state.groups.filter(g=>!g.auraParent&&g.sourceId===definition.source.id))state=removeCompiledEffect(state,group.id,group.ownerId).state;
 }
 const originTraits=new Set((origin.traits??[]).map(t=>t.toLowerCase()));
 const filteredMembers=definition.members.filter(m=>{
  if(m.kind!=='modifier'||m.selectors[0]!==PUBLISHED_RULE)return true;
  const index=Number(new RegExp('/rule:(\\d+)/'+PUBLISHED_RULE+'$').exec(m.id)?.[1]),rule=Number.isSafeInteger(index)?publishedRule(definition.source.id,m.value,index):undefined;
  const preds=Array.isArray(rule?.predicate)?rule.predicate:rule?.predicate!==undefined?[rule.predicate]:[];
  return preds.every(p=>{const t=typeof p==='string'?/^parent:origin:trait:([a-z-]+)$/.exec(p)?.[1]:undefined;return !t||originTraits.has(t);});
 });
 const settledDef=filteredMembers.length===definition.members.length?definition:{...definition,members:filteredMembers};
 const next=activateCompiledEffect(state,settledDef,{id:application.id,originId:origin.id,recipientId:recipient.id,...(application.offTurn?{offTurn:true as const}:{}),clock:{kind:'combat',encounterId:application.encounterId,turnOwnerId:application.turnOwnerId,phase:'during-turn',...(definition.duration.kind==='origin-start-or-elapsed'&&application.nowSeconds!==undefined?{nowSeconds:application.nowSeconds}:{turnCapOnly:true})}},application.appendApplication===true,application.independentPenalty===true);
 // Each caster can maintain only one blessing. Remove the old owned group
 // from any other recipient, without touching their temporary immunity.
 const priorRemoved=bitOfLuck?actors.map(a=>{
  if(a.id===recipient.id||!a.compiledEffects)return a;
  let effects=a.compiledEffects;
  for(const group of effects.groups.filter(g=>g.sourceId===BIT_OF_LUCK_SOURCE&&g.ownerId===origin.id&&!g.auraParent))effects=removeCompiledEffect(effects,group.id,group.ownerId).state;
  return effects===a.compiledEffects?a:{...a,compiledEffects:effects.groups.length?effects:undefined};
 }):actors;
 const strike=grantedStrikeIssue({...recipient,compiledEffects:next});
 if(strike)throw Error(strike);
 const given=origin.id===recipient.id&&isVesselGift(definition.source.id)?(next:Combatant[])=>giveGift(next,origin.id,definition.source.id,'cast'):(next:Combatant[])=>next;
 return given(priorRemoved.map(a=>a.id===recipient.id?grantCompiledSustainTemporaryHp(grantCompiledTemporaryHp(reconcileCompiledSustainTemporaryHp(reconcileMutagenWeapons({...a,compiledEffects:next,...(immunity?{sourceScopedEffects:immunity}:{}),...(definition.source.id===VEIL_OF_CONFIDENCE_SOURCE?{conditions:reduceLiveCondition(a.conditions,'Frightened',1,a)}:{})})),application.id),application.id):a));
}
/** The non-aura part of a recipient's compiled state. */
export function withoutAuraChildren(state:CompiledEffectState):CompiledEffectState{
 const aura=new Set(state.groups.filter(g=>g.auraParent).map(g=>g.id));
 return aura.size?{...state,groups:state.groups.filter(g=>!aura.has(g.id)),modifiers:state.modifiers.filter(m=>!aura.has(m.groupId)),damageDefenses:state.damageDefenses?.filter(d=>!aura.has(d.groupId)),recurringHealing:state.recurringHealing?.filter(d=>!aura.has(d.groupId))}:state;
}
export function liveCompiledModifiers(actor:Pick<Combatant,'id'|'compiledEffects'>&Partial<Pick<Combatant,'conditions'>>,selector:string,traits?:readonly string[],clock?:CompiledEffectClockContext,opposingId?:string):NumericModifier[]{
 if(!actor.compiledEffects||!liveSelectors.has(selector))return [];
 const calm=!!actor.conditions?.some(c=>c.name==='Calmed'||c.name==='Deeply Calmed');
 const mods=compiledEffectModifiers(actor.compiledEffects,actor.id,selector,traits,clock,opposingId);
 if(!calm)return mods;
 const emotionIds=new Set(actor.compiledEffects.modifiers.filter(m=>isEmotionCompiledSource(m.source.id)).map(m=>m.id));
 return emotionIds.size?mods.filter(m=>!emotionIds.has(m.source)):mods;
}
type Granted={readonly id?:string;readonly compiledEffects?:CompiledEffectState};
/** The clock removes an effect whose time is up, so a caller without one sees what is still there. */
const granted=({id,compiledEffects}:Granted,selector:string,nowSeconds=0)=>id?liveCompiledModifiers({id,compiledEffects},selector,undefined,{nowSeconds}).filter(m=>m.applicable!==false).map(m=>m.value):[];
/** The highest Speed in feet that live spells give for this kind of movement. */
export const liveGrantedSpeed=(actor:Granted,mode:GrantedMovement,nowSeconds?:number):number|undefined=>Math.max(0,...granted(actor,baseSpeedSelector(mode),nowSeconds))||undefined;
/** Whether a live spell makes this Speed equal to the land Speed. */
export const liveSpeedEqualsLand=(actor:Granted,mode:GrantedMovement,nowSeconds?:number):boolean=>granted(actor,landSpeedShareSelector(mode),nowSeconds).length>0;
/** The most feet a live spell's share of the land Speed may give. */
export const liveSpeedShareCap=(actor:Granted,mode:GrantedMovement,nowSeconds?:number):number=>Math.max(...granted(actor,landSpeedShareSelector(mode),nowSeconds).map(v=>v>1?v:Infinity));
export const hasLiveDarkvision=(actor:Granted):boolean=>granted(actor,DARKVISION_GRANT).length>0;
export const hasCannotDropWeapon=(actor:Granted,nowSeconds?:number):boolean=>granted(actor,'cannot-drop-weapon',nowSeconds).length>0;
export const hasHuntsByScent=(actor:Granted,nowSeconds?:number):boolean=>granted(actor,'hunts-by-scent',nowSeconds).length>0;
export const hasDoubleLeapDistance=(actor:Granted,nowSeconds?:number):boolean=>granted(actor,'double-leap-distance',nowSeconds).length>0;
export const liveBrightLightRadius=(actor:Granted,nowSeconds?:number):number=>Math.max(0,...granted(actor,'bright-light-radius',nowSeconds));
/** What live spells do to Armor Class beside a plain bonus: the most Dexterity
 * may add, whose proficiency counts, and whether an item bonus must compete
 * with the armor's own. Undefined when they do none of these. */
export function liveArmorChanges(actor:Pick<Combatant,'id'|'compiledEffects'>,clock?:CompiledEffectClockContext):{readonly caps:readonly DexterityCap[];readonly unarmored:boolean}|undefined{
 const read=(selector:string)=>liveCompiledModifiers(actor,selector,undefined,clock).filter(m=>m.applicable!==false),caps=read(DEXTERITY_CAP).map(({source,value})=>({source,value})),unarmored=read(UNARMORED_DEFENSE).length>0;
 return caps.length||unarmored||read('ac').some(m=>m.type==='item')?{caps,unarmored}:undefined;
}
export function hasLiveTimedProperty(actor:{id?:string;compiledEffects?:CompiledEffectState},property:TimedProperty,clock?:CompiledEffectClockContext):boolean{
 return !!actor.id&&liveCompiledModifiers({id:actor.id,compiledEffects:actor.compiledEffects},property,undefined,clock).some(m=>m.applicable!==false&&m.value===1);
}
export function liveSpeedLockPenalty(actor:Pick<Combatant,'id'|'compiledEffects'>,clock?:CompiledEffectClockContext):number|undefined{
 if(!actor.compiledEffects||!liveCompiledModifiers(actor,'speed-modifiers-locked',undefined,clock).some(m=>m.applicable!==false&&m.value===1))return;
 const lockedGroups=new Set(actor.compiledEffects.modifiers.filter(m=>m.recipientId===actor.id&&m.member.selectors.includes('speed-modifiers-locked')).map(m=>m.groupId));
 const penalties=actor.compiledEffects.modifiers.filter(m=>m.recipientId===actor.id&&lockedGroups.has(m.groupId)&&m.member.selectors.includes('all-speeds')&&m.member.value<0).map(m=>-m.member.value);
 return penalties.length?Math.max(...penalties):0;
}
function advanceLiveCompiledEvent(actor:Combatant,event:DurationEvent):Combatant{
 if(!actor.compiledEffects)return actor;
 const hadGentle=actor.compiledEffects.modifiers.some(m=>m.recipientId===actor.id&&m.member.selectors.includes('gentle-landing-on-end'));
 const next=advanceCompiledEffects(actor.compiledEffects,event);
 const landed=hadGentle&&!next.state.modifiers.some(m=>m.recipientId===actor.id&&m.member.selectors.includes('gentle-landing-on-end'))&&(actor.zFt>0||actor.conditions.some(c=>c.name==='Flying'));
 const updated=landed?{...actor,zFt:0,conditions:actor.conditions.filter(c=>c.name!=='Flying')}:actor;
 return reconcileCompiledSustainTemporaryHp({...updated,compiledEffects:next.state.groups.length?next.state:undefined});
}
export function tickLiveCompiledEffects(actor:Combatant,ownerIds:readonly string[],boundary:'start'|'end'):Combatant{
 return [...new Set(ownerIds)].reduce((state,actorId)=>advanceLiveCompiledEvent(state,{kind:'turn',actorId,boundary}),actor);
}
/** One owned-effects boundary adapter for both persisted stores. It accepts
 * explicit native events only; the caller supplies the authoritative time or
 * encounter identity and settles the surrounding transaction once. This does
 * not advance legacy condition clocks, or invent a campaign elapsed clock. */
export function advanceCombatOwnedEffects(actor:Combatant,event:DurationEvent):Combatant{
 if(!isValidDurationEvent(event))throw Error('Invalid duration event');
 actor=expireTimberTree(actor,event);
 let timed=event.kind==='time'?advanceFullHealthTemporaryHp(reconcileCombatTemporaryHp({...actor,conditions:advanceElapsedConditions(actor.conditions,event.nowSeconds)}),event.nowSeconds):actor;
 if(timed!==actor&&actor.heldWeaponHands&&lightHandCount(actor.conditions)!==lightHandCount(timed.conditions))timed={...timed,freeHands:availableHands(timed)};
 const compiled=reconcileMutagenWeapons(reconcileCombatInventoryBulk(advanceLiveCompiledEvent(timed,event)));
 if(!compiled.sourceScopedEffects?.length)return compiled;
 const next=advanceScopedEffects(compiled.sourceScopedEffects,event);
 return reconcileFreshProduceLinks({...compiled,sourceScopedEffects:next.active});
}
export function tickCombatOwnedEffects(actor:Combatant,ownerIds:readonly string[],boundary:'start'|'end'):Combatant{
 return [...new Set(ownerIds)].reduce((state,actorId)=>advanceCombatOwnedEffects(state,{kind:'turn',actorId,boundary}),actor);
}

/** Single live compiled lifecycle transition for both transaction resolver and
 * board adapter. The caller owns action payment and explicit interruption. */
export function settleLiveCompiledLifecycle(state:readonly Combatant[],recipientId:string,sourceId:string,request:EffectActionRequest,binding:EffectActionBinding):Combatant[]|null{
 const target=state.find(a=>a.id===recipientId);
 const ids=new Set(state.map(a=>a.id));
 if(ids.size!==state.length||!target?.compiledEffects||validateCompiledActionState(target.compiledEffects,recipientId,ids))return null;
 const group=target.compiledEffects.groups.find(g=>g.id===binding.effectId);
 if(!group||group.ownerId!==binding.ownerId||group.sourceId!==sourceId)return null;
 const result=settleCompiledEffectAction(target.compiledEffects,request,binding);
 if(!result.ok||result.specialSustain)return null;
 return state.map(a=>{
  if(a.id!==recipientId)return a;
  const next=reconcileMutagenWeapons(reconcileCompiledSustainTemporaryHp({...a,compiledEffects:result.state.groups.length?result.state:undefined}));
  // remainingEnds=1 is the existing once-per-owner-turn renewal gate.
  // Repeated calls during an already renewed turn cannot refresh the pool.
  return request.action==='sustain'&&request.outcome==='completed'&&group.duration.kind==='sustained-turn'&&group.duration.remainingEnds===1?
   grantCompiledSustainTemporaryHp(next,group.id):next;
 });
}

/** Source-owned active compiled marker, not a feat-name or stale group test. */
export function hasActiveCompiledSource(actor:{id?:string;compiledEffects?:CompiledEffectState},sourceId:string,selector:string,clock?:CompiledEffectClockContext):boolean{
 if(!actor.id||!actor.compiledEffects)return false;
 const active=compiledEffectModifiers(actor.compiledEffects,actor.id,selector,undefined,clock).filter(m=>m.applicable!==false&&m.value>0);
 return actor.compiledEffects.modifiers.some(m=>m.source.id===sourceId&&active.some(a=>a.source===m.id));
}
export function thicketUntrainedDeception(actor:{id?:string;compiledEffects?:CompiledEffectState;skillRanks?:Partial<Record<string,number>>},clock?:CompiledEffectClockContext):boolean{
 return actor.skillRanks?.deception===0&&hasActiveCompiledSource(actor,THICKET_SOURCE,'deception',clock);
}
