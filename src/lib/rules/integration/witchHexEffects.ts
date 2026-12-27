import {noteCast} from './recentCasts';
import type {StateChange} from '../core/contracts';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import type {Combatant,ConditionInstance,ConditionName,DegreeOfSuccess} from '../../../types/pf2e';
import {settleConditionRecurringHealing} from './conditionRecurringHealing';
import {planSustainCondition,sustainConditionChoices,refreshSustainApplication,isSustainedSpellCondition,canRenewSustainCondition,canSustainCombatEffect,summonSustainReady,renewSummonSustain,refreshLiveCompiledSustain,eligibleAuraSustain,refreshAuraSustain,type CompiledSustainChoice} from './combatSustain';
import {cannotAct,hasCondition} from '../../combatEngine';
import {canOfferReaction} from '../../playerRules';
import {rollSpellDisruption} from './spellDisruption';
import {combatActionRestrictions} from './combatConditionProjection';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {startTurnSustainClock} from '../effects/durations';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {resolveRolledEffectSave} from '../combat/statistics';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {applyCombatDamage} from './combatDamage';
import {evaluateCheckDegree,type DieRoller} from '../resolution/checks';

export type SustainedHexName='Clinging Ice'|'Stoke the Heart'|'Evil Eye'|'Shroud of Night'|'Wilding Word'|'Discern Secrets'|'Veil of Dreams'|'Elemental Betrayal'|'Blood Ward'|'Needle of Vengeance';
export function sustainedHexCondition(name:SustainedHexName,value:number,casterId:string,extra?:Partial<ConditionInstance>):ConditionInstance{
 return {name,value,refreshValue:'replace',sourceId:casterId,expiresOnId:casterId,expiresAt:'end',durationRounds:2,sustainClock:startTurnSustainClock(casterId,10),sustainSourceKind:'spell',sustainPatronTrigger:true,...extra};
}
export function lifeBoostCondition(rank:number,casterId:string):ConditionInstance{
 return {name:'Life Boost',value:2*rank,refreshValue:'replace',sourceId:casterId,durationRounds:4,expiresAt:'start'};
}
export function witchConditionValue(actor:Pick<Combatant,'conditions'>,name:ConditionName):number{
 return Math.max(0,...actor.conditions.filter(c=>c.name===name).map(c=>c.value??1));
}
export const sustainHexChoices=sustainConditionChoices;
export const planSustainHex=planSustainCondition;
/** Fast healing is an HP recovery effect, not a new cast. One highest value
 * per creature, before the target's start-of-turn duration tick. */
export function applyLifeBoostAtTurnStart(state:Combatant[],ids:readonly string[]):Combatant[]{
 return settleConditionRecurringHealing(state,ids,'before-duration','life-boost');
}

function freeHexCaster(state:readonly Combatant[],casterId:string,turnOwnerId:string,name:string){
 const caster=state.find(c=>c.id===casterId);
 if(!caster||casterId!==turnOwnerId||caster.hexCastThisTurn||(caster.focusPointsCurrent??0)<1||
  cannotAct(caster)||hasCondition(caster,'Confused')||hasCondition(caster,'Fleeing'))return;
 const spell=caster.focusSpells?.find(s=>s.isFocus&&!s.isCantrip&&s.actions==='free'&&s.name.replace(/[’']/g,'').toLowerCase()===name);
 if(!spell||combatActionRestrictions(caster,{id:spell.id,traits:spell.traits??[]}).length||
  hasCondition(caster,'Raging')&&spell.traits?.includes('concentrate'))return;
 return {caster,spell};
}
export function planFreeWitchHex(state:readonly Combatant[],casterId:string,turnOwnerId:string,kind:'puppet'|'cackle',targetId:string,name:ConditionName|undefined,natural:number,applicationId?:string|null){
 const found=freeHexCaster(state,casterId,turnOwnerId,kind==='puppet'?'patrons puppet':'cackle');
 if(!found||!Number.isInteger(natural)||natural<1||natural>20)return null;
 const {caster,spell}=found;
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated)return null;
 if(kind==='puppet'){
  if(!caster.witchPuppetWindow||target.masterCombatantId!==casterId||target.companionKind!=='familiar'||target.commandedThisTurn||target.matureFreeActionUsed||cannotAct(target))return null;
 }else if(!canSustainCombatEffect(caster,turnOwnerId)||!(name?refreshSustainApplication(state,casterId,targetId,name,applicationId,c=>canRenewSustainCondition(c)&&isSustainedSpellCondition(c)):summonSustainReady(target,casterId)))return null;
 const disrupted=!rollSpellDisruption(caster,spell,()=>natural).success;
 const next=state.map(c=>{
  if(c.id===casterId)c={...c,focusPointsCurrent:(caster.focusPointsCurrent??0)-1,hexCastThisTurn:true,witchPuppetWindow:false};
  if(disrupted||c.id!==targetId)return c;
  if(kind==='puppet')return {...c,actionsRemaining:2,commandedThisTurn:true};
  return name?c:renewSummonSustain(c,casterId)??c;
 });
 return {state:!disrupted&&kind==='cackle'&&name?refreshSustainApplication(next,casterId,targetId,name,applicationId,c=>canRenewSustainCondition(c)&&isSustainedSpellCondition(c))??next:next,disrupted};
}

/** Cackle is a spell cast followed by a free Sustain, not a second
 * debit. If the casting itself is disrupted, the Sustain never begins. */
function planCackleBenefit(state:readonly Combatant[],casterId:string,turnOwnerId:string,natural:number,renew:(state:readonly Combatant[])=>Combatant[]|null){
 const found=freeHexCaster(state,casterId,turnOwnerId,'cackle');
 if(!found||!Number.isInteger(natural)||natural<1||natural>20||!canSustainCombatEffect(found.caster,turnOwnerId)||!renew(state))return null;
 const disrupted=!rollSpellDisruption(found.caster,found.spell,()=>natural).success;
 const paid=state.map(c=>c.id===casterId?{...c,focusPointsCurrent:(c.focusPointsCurrent??0)-1,hexCastThisTurn:true,witchPuppetWindow:false}:c);
 return {state:disrupted?paid:renew(paid)??paid,disrupted};
}
export function planCompiledCackle(state:readonly Combatant[],casterId:string,turnOwnerId:string,choice:CompiledSustainChoice,natural:number){
 return planCackleBenefit(state,casterId,turnOwnerId,natural,s=>refreshLiveCompiledSustain(s,casterId,choice));
}
export function planAuraCackle(state:readonly Combatant[],casterId:string,turnOwnerId:string,name:ConditionName,round:number,natural:number,affectedIds?:string[]){
 const caster=state.find(c=>c.id===casterId),aura=caster&&eligibleAuraSustain(caster,name,round);
 if(!aura||aura.sustainSourceKind!=='spell')return null;
 return planCackleBenefit(state,casterId,turnOwnerId,natural,s=>refreshAuraSustain(s,casterId,name,round,affectedIds));
}

/** The reaction belongs to the witch, not the familiar. Its resistance is
 * applied to the triggering damage only, via the shared damage resolver. */
export function phaseFamiliarCandidate(state:readonly Combatant[],targetId:string){
 const familiar=state.find(c=>c.id===targetId);
 if(!familiar||familiar.defeated||familiar.companionKind!=='familiar')return;
 const caster=state.find(c=>c.id===familiar.masterCombatantId);
 if(!caster||!canOfferReaction(caster)||cannotAct(caster)||caster.hexCastThisTurn||(caster.focusPointsCurrent??0)<1||creatureDistanceFt(caster,familiar)>60)return;
 const spell=caster.focusSpells?.find(s=>s.name.toLowerCase()==='phase familiar'&&s.isFocus&&!s.isCantrip&&s.actions==='reaction');
 if(!spell||!combatReactionEligible(caster,{id:spell.id,traits:spell.traits??['manipulate']}))return;
 return {caster,spell,resistance:5+2*(Math.max(1,Math.ceil(caster.level/2))-1)};
}
export function planPhaseFamiliar(state:Combatant[],targetId:string,reactorId:string,natural:number){
 const candidate=phaseFamiliarCandidate(state,targetId);
 if(!candidate||candidate.caster.id!==reactorId||!Number.isInteger(natural)||natural<1||natural>20)return null;
 const disrupted=!rollSpellDisruption(candidate.caster,candidate.spell,()=>natural).success;
 return {state:noteCast(state.map(c=>c.id===reactorId?{...spendCombatReaction(c),focusPointsCurrent:(c.focusPointsCurrent??0)-1,hexCastThisTurn:true}:c),reactorId),resistance:disrupted?0:candidate.resistance,disrupted};
}

/** Reuse the existing paid response in transaction preview and replay. */
export function phaseFamiliarReactionChange(state:readonly Combatant[],targetId:string,reactorId:string,natural:number,id:string):StateChange{
 const candidate=phaseFamiliarCandidate(state,targetId);
 const plan=planPhaseFamiliar([...state],targetId,reactorId,natural);
 if(!candidate||!plan)throw Error('Phase Familiar unavailable');
 return {id,type:'strike.phase-familiar',entityId:reactorId,source:{id:candidate.spell.id,kind:'spell',name:candidate.spell.name},
  data:{targetId,natural,resistance:plan.resistance}};
}
export function applyPhaseFamiliarReactionChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {targetId,natural,resistance}=change.data;
 if(typeof targetId!=='string'||typeof natural!=='number')throw Error('Invalid Phase Familiar response');
 const plan=planPhaseFamiliar([...state],targetId,change.entityId,natural);
 if(!plan||plan.resistance!==resistance)throw Error('Phase Familiar response changed');
 return plan.state;
}

/** Evil Eye prevents Sickened from dropping below 1 only while a source
 * can actually see the recipient. The caller supplies authoritative vision. */
export function evilEyeSickenedFloor(state:readonly Combatant[],targetId:string,canSee:(caster:Combatant,target:Combatant)=>boolean):number{
 const target=state.find(c=>c.id===targetId);
 if(!target)return 0;
 return Number(target.conditions.some(k=>k.name==='Evil Eye'&&k.sourceId&&state.some(c=>c.id===k.sourceId&&!c.defeated&&!hasCondition(c,'Blinded')&&!hasCondition(c,'Unconscious')&&canSee(c,target))));
}

/** Nudge Fate (Spinner of Threads): casting ends any previous Nudge Fate by this caster. */
export function castNudgeFate(state:readonly Combatant[],casterId:string,targetId:string):Combatant[]{
 return state.map(c=>{
  const stripped=c.conditions.filter(k=>!(k.name==='Nudge Fate'&&k.sourceId===casterId));
  if(c.id!==targetId)return stripped.length===c.conditions.length?c:{...c,conditions:stripped};
  return applyCombatConditionGrants({...c,conditions:stripped},[{name:'Nudge Fate',value:1,sourceId:casterId,durationRounds:10,expiresOnId:casterId,expiresAt:'start'}]);
 });
}
/** Retroactively applies Nudge Fate's +1 status bonus if it upgrades a failure or critical failure, then consumes it. */
export function applyNudgeFate(state:readonly Combatant[],actorId:string,natural:number,totalWithoutBonus:number,dc:number,existingStatusBonus=0):{state:Combatant[];degree:DegreeOfSuccess;used:boolean}{
 const before=evaluateCheckDegree(natural,totalWithoutBonus,dc);
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!actor.conditions.some(k=>k.name==='Nudge Fate')||existingStatusBonus>=1||(before!=='failure'&&before!=='criticalFailure')){
  return {state:[...state],degree:before,used:false};
 }
 const after=evaluateCheckDegree(natural,totalWithoutBonus+1,dc);
 if(after===before)return {state:[...state],degree:before,used:false};
 return {
  state:state.map(c=>c.id===actorId?{...c,conditions:c.conditions.filter(k=>k.name!=='Nudge Fate')}:c),
  degree:after,
  used:true,
 };
}

/** Veil of Dreams (Lesson of Dreams): -1 status penalty to Perception, attack rolls, and Will saves (-2 vs sleep), and DC 5 concentrate flat check on failure. */
export function veilOfDreamsPenalty(actor:Pick<Combatant,'conditions'>,kind:'perception'|'attack'|'will',isSleep=false):number{
 const v=witchConditionValue(actor,'Veil of Dreams');
 if(v<=0)return 0;
 return kind==='will'&&isSleep?-2:-1;
}
export function veilOfDreamsConcentrateDc(actor:Pick<Combatant,'conditions'>):number{
 return witchConditionValue(actor,'Veil of Dreams')>=2?5:0;
}

/** Wilding Word (Wilding Steward): -2 status penalty to rolls that would harm the witch; Sickened 1/2 when damaging the witch. */
export function wildingWordAttackPenalty(attacker:Pick<Combatant,'conditions'>,targetId:string):number{
 return attacker.conditions.some(k=>k.name==='Wilding Word'&&k.sourceId===targetId)?-2:0;
}
export function wildingWordRetaliation(state:readonly Combatant[],attackerId:string,damagedTargetId:string):Combatant[]{
 const attacker=state.find(c=>c.id===attackerId);
 const word=attacker?.conditions.find(k=>k.name==='Wilding Word'&&k.sourceId===damagedTargetId&&(k.value??0)>=2);
 if(!attacker||!word)return [...state];
 const sickValue=(word.value??2)>=3?2:1;
 return state.map(c=>c.id===attackerId?applyCombatConditionGrants(c,[{name:'Sickened',value:sickValue,sourceId:damagedTargetId}]):c);
}

/** Elemental Betrayal (Lesson of Elements): sustained weakness (2 + floor((rank-1)/2)) to chosen element. */
export const ELEMENTAL_BETRAYAL_ELEMENTS=['air','earth','fire','metal','water','wood'] as const;
export type ElementalBetrayalElement=typeof ELEMENTAL_BETRAYAL_ELEMENTS[number];
export function elementalBetrayalCondition(rank:number,casterId:string,element:ElementalBetrayalElement):ConditionInstance{
 return sustainedHexCondition('Elemental Betrayal',2+Math.floor((Math.max(1,rank)-1)/2),casterId,{note:element});
}
export function elementalBetrayalWeakness(target:Pick<Combatant,'conditions'>,damageType:string,effectTraits:readonly string[]=[]):number{
 const types=new Set([damageType.toLowerCase(),...effectTraits.map(t=>t.toLowerCase())]);
 return Math.max(0,...target.conditions.filter(k=>k.name==='Elemental Betrayal'&&k.note&&types.has(k.note.toLowerCase())).map(k=>k.value??2));
}

/** Blood Ward (Lesson of Protection): sustained +1 (+2 at rank 5+) status bonus to AC and saves vs creatures with the designated trait. */
export const BLOOD_WARD_TRAITS=['aberration','animal','beast','celestial','construct','dragon','elemental','fey','fiend','fungus','monitor','ooze','plant','undead'] as const;
export type BloodWardTrait=typeof BLOOD_WARD_TRAITS[number];
export function bloodWardCondition(rank:number,casterId:string,creatureTrait:BloodWardTrait):ConditionInstance{
 return sustainedHexCondition('Blood Ward',rank>=5?2:1,casterId,{note:creatureTrait});
}
export function bloodWardStatusBonus(target:Pick<Combatant,'conditions'>,attackerTraits:readonly string[]=[]):number{
 const traits=new Set(attackerTraits.map(t=>t.toLowerCase()));
 return Math.max(0,...target.conditions.filter(k=>k.name==='Blood Ward'&&k.note&&traits.has(k.note.toLowerCase())).map(k=>k.value??1));
}

/** Needle of Vengeance (Lesson of Vengeance): sustained hex dealing 2*rank mental damage (basic Will) when target uses a hostile action against the protected creature. */
export function needleOfVengeanceCondition(rank:number,casterId:string,protectedId:string):ConditionInstance{
 return sustainedHexCondition('Needle of Vengeance',2*Math.max(1,rank),casterId,{vsId:protectedId});
}
export function settleNeedleOfVengeance(state:readonly Combatant[],attackerId:string,hostileTargetId:string,roll:DieRoller=()=>10):{state:Combatant[];damage:number;degree?:DegreeOfSuccess}{
 const attacker=state.find(c=>c.id===attackerId);
 const needle=attacker?.conditions.find(k=>k.name==='Needle of Vengeance'&&k.vsId===hostileTargetId&&k.sourceId);
 if(!attacker||!needle||!needle.sourceId||attacker.defeated)return {state:[...state],damage:0};
 const caster=state.find(c=>c.id===needle.sourceId);
 const dc=caster?.spellcasters?.[0]?.spellDC??(10+(caster?.level??1)+4);
 const save=resolveRolledEffectSave(attacker,'will',roll(20),dc,['mental','hex']);
 const raw=scaleDamage(needle.value??2,basicSaveMultiplier(save.degree));
 if(raw<=0)return {state:[...state],damage:0,degree:save.degree};
 const applied=applyCombatDamage([...state],{targetId:attackerId,rawDamage:raw,damageType:'mental'},needle.sourceId,roll);
 return {state:applied.state,damage:applied.damage,degree:save.degree};
}
