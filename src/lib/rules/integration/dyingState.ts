import {hasActorHeritage} from '../../ancestryHeritageRules';
import {isPrototypeConstruct} from './constructCompanion';
import {settleConstructZeroHp} from './constructVitality';
import {settleDailyDyingPrevention,spendCombatDailyOwnedResource} from './dailyOwnedResources';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {scopedClassDyingMaximum} from '../imports/scopedClassRules';
import {compiledRegenerationPreventsDeath} from './compiledRegeneration';
import {TOUGH_TO_KILL,guardianDiehardGrant,toughToKillProtection} from './guardianVitality';
import {timedConsumableRecoveryDCDecrease} from './timedConsumableEffects';
import {reviewedRecoveryLock} from './reviewedMutagenLifecycle';
import {ownedRecoveryDcReduction} from '../imports/ownedVitalityRuntime';
import {heritageRecoveryCheckDC} from '../../ancestryHeritageRules';
import {deathThreshold as vitalityDeathThreshold,settleZeroHpDamage,resolveRecovery,effectiveMaxHp,setDrained,setDoomed,stabilizeVitality,type Vitality} from '../effects/vitality';
import {ownsHeritageDiehard} from './ancestryAuthority';
import type {CharacterSheet,Combatant,DailyResources,DegreeOfSuccess,DiehardAcquisition} from '../../../types/pf2e';
import {addOrUpdateCondition,getConditionValue,hasCondition,removeCondition} from '../../combatEngine';

import {generalFeatSlots} from '../../generalFeatSlots';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';

const guardianDiehard='feats:I0BhPWqYf1bbzEYg';
const toughToKill='class-features:U9t3cmF4eXFiF7oI';
type DiehardOwner=Partial<Pick<Combatant,'className'|'level'|'feats'>>;
function classDiehardGrant(owner:DiehardOwner){
 if(owner.className!=='Guardian'||typeof owner.level!=='number'||owner.level<3||owner.level>20||characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')return;
 const edge=classLevelFeatureRequirements('Guardian',3)?.find(g=>g.sourceId===toughToKill);
 if(!edge||edge.choices.length||edge.grants.length!==1||edge.grants[0].uuid!=='Compendium.pf2e.feats-srd.Item.Diehard')return;
 const parent='class-edge:'+edge.classId+':'+edge.edge;
 const child='class-grant:'+edge.classId+':'+edge.edge+':'+guardianDiehard;
 const matches=(owner.feats??[]).filter(f=>f.id===child&&f.name==='Diehard'&&f.publishedFeatSourceId===guardianDiehard&&f.actions==='passive'&&f.level===3&&f.category==='Feature'&&!f.isFreeArchetype&&!f.dailyChoice&&(!f.sourceLink||f.sourceLink.documentId===guardianDiehard&&f.sourceLink.revision===characterSourceRevision));
 if(matches.length!==1||owner.feats?.filter(f=>f.id===parent&&f.publishedFeatSourceId===toughToKill&&f.level===3&&f.actions==='passive'&&f.category==='Feature').length!==1)return;
 return {featId:child,slotLabel:parent};
}
/** Native builder selection or an exact mandatory class grant. A legal
 * general slot or source-bound acquisition edge owns the benefit. */
export function nativeDiehardAcquisition(sheet:CharacterSheet):DiehardAcquisition|undefined{
 if(sheet.source!=='builder'||!sheet.id||!Number.isSafeInteger(sheet.level)||sheet.level<1||sheet.level>20)return;
 const source=lookupCompendiumFeat('Diehard');
 if(!source?.rm||source.n!=='Diehard'||source.l!==1||source.c!=='general'||source.a!=='p'||source.pre||source.ra)return;
 const classGrant=classDiehardGrant(sheet);
 if(classGrant)return {characterId:sheet.id,...classGrant};
 const matches=sheet.feats.filter(f=>f.name.trim().toLowerCase()==='diehard');
 if(matches.length!==1)return;
 const feat=matches[0];
 if(guardianDiehardGrant(sheet)===feat)return {characterId:sheet.id,featId:feat.id,slotLabel:TOUGH_TO_KILL};
 // Returned (background) gives the feat itself.
 if(feat.slot==='Background grant'&&sheet.background==='Returned'&&feat.category==='General'&&feat.level===1&&feat.sourceBook===source.src)return {characterId:sheet.id,featId:feat.id,slotLabel:feat.slot};
 const slot=generalFeatSlots({level:sheet.level,ancestryName:sheet.ancestry,heritageName:sheet.heritage??'',selectedFeats:[]}).find(s=>s.label===feat.slot);
 if(!slot||feat.level!==slot.level||feat.category!=='General'||feat.sourceBook!==source.src||feat.actions!=='passive'||!feat.id||feat.isFreeArchetype||feat.dailyChoice||
    sheet.feats.filter(f=>f.slot===slot.label).length!==1)return;
 return {characterId:sheet.id,featId:feat.id,slotLabel:slot.label};
}
export function expectedDiehardAcquisitions(party:readonly CharacterSheet[]):ReadonlyMap<string,DiehardAcquisition>{
 return new Map(party.flatMap(sheet=>{
  const acquisition=nativeDiehardAcquisition(sheet);
  return acquisition?[[`comb-pc-${sheet.id}`,acquisition] as const]:[];
 }));
}
export function diehardCheckpointIssue(actor:Combatant,authority?:ReadonlyMap<string,DiehardAcquisition>):string|undefined{
 const expected=authority?.get(actor.id),actual=actor.diehardAcquisition;
 if(!expected&&!actual)return;
 if(!expected||!actual||actor.side!=='pc'||actor.masterCombatantId||
    actor.id!==`comb-pc-${expected.characterId}`||actor.sourceCharacterId!==expected.characterId||
    actual.characterId!==expected.characterId||actual.featId!==expected.featId||actual.slotLabel!==expected.slotLabel||
    Object.keys(actual).length!==3||!hasProvenDiehard(actor))return 'Diehard acquisition differs from authoritative encounter input';
}
type DeathOwner=Pick<Combatant,'id'>&Partial<Pick<Combatant,'side'|'sourceCharacterId'|'masterCombatantId'|'diehardAcquisition'|'feats'|'playerAncestry'|'playerHeritage'|'heritageDiehard'|'className'|'level'|'sourceScopedEffects'>>;
function hasProvenDiehard(actor:DeathOwner):boolean{
 const proof=actor.diehardAcquisition;
 if(!proof||actor.side!=='pc'||actor.masterCombatantId||actor.sourceCharacterId!==proof.characterId||actor.id!==`comb-pc-${proof.characterId}`)return false;
 if(proof.slotLabel===TOUGH_TO_KILL)return guardianDiehardGrant(actor)?.id===proof.featId;
 if(proof.slotLabel.startsWith('class-edge:')){
  const grant=classDiehardGrant(actor);
  return !!grant&&grant.featId===proof.featId&&grant.slotLabel===proof.slotLabel;
 }
 return actor.feats?.filter(f=>f.id===proof.featId&&f.name==='Diehard'&&f.slot===proof.slotLabel&&f.category==='General').length===1;
}
/** One native death threshold for damage and recovery. Every increase must
 * be from a validated heritage, feat, class grant or live scoped rule. */
export function dyingMaximum(actor:DeathOwner):number {
 return ownsHeritageDiehard(actor)||scopedClassDyingMaximum(actor)===5||hasProvenDiehard(actor)?5:4;
}
/** A Vivacious Gnome (heritages:ViKRoVgog172r163) feels doomed as 1 lower than it is. */
const feltDoomed=(actor:Combatant):number=>Math.max(0,getConditionValue(actor,'Doomed')-(hasActorHeritage(actor,'Gnome','Vivacious Gnome')?1:0));
export function deathThreshold(actor:Combatant):number {
 return vitalityDeathThreshold({doomed:feltDoomed(actor)},dyingMaximum(actor));
}
/** A source-owned daily cap is settled before lethal threshold evaluation.
 * The original vitality transition owns the resulting debit and condition. */
function preventDyingIncrease(actor:Combatant,before:Vitality,after:Vitality):{vitality:Vitality;daily?:DailyResources}{
 if(classDiehardGrant(actor))return settleDailyDyingPrevention(before,after,dyingMaximum(actor),()=>spendCombatDailyOwnedResource(actor,toughToKill,'tough-to-kill',1));
 const daily=toughToKillProtection(actor,after.dying,deathThreshold(actor),before.dying);
 return daily?{vitality:{...after,dying:2,dead:false},daily}:{vitality:after};
}
export function dyingAfterDamage(actor:Combatant,critical:boolean,regenerating=false):{value:number;dead:boolean;wasDying:boolean;daily?:DailyResources} {
 const wasDying=hasCondition(actor,'Dying');
 const before=combatVitality(actor);
 const settled=settleZeroHpDamage({...before,hp:0},critical,true,dyingMaximum(actor),regenerating);
 const {vitality,daily}=preventDyingIncrease(actor,before,settled);
 return {value:Math.min(deathThreshold(actor),vitality.dying),dead:vitality.dead,wasDying,...(daily?{daily}:{})};
}
/** Authoritative damage knockout condition projection. Used by damage and
 * checkpoint receipt validation; no second vitality transition or dice roll.
 * Keep the established storage order for deterministic receipt comparison. */
export function damageKnockoutConditions(conditions:Combatant['conditions'],dying:number):Combatant['conditions']{
 const withDying=addOrUpdateCondition(removeCondition(conditions,'Dying'),{name:'Dying',value:dying});
 const prone=addOrUpdateCondition(withDying,{name:'Prone'});
 return addOrUpdateCondition(removeCondition(prone,'Raging'),{name:'Unconscious'});
}
/** Nonlethal knockout uses the same vitality-owned storage semantics. */
export function nonlethalKnockoutConditions(conditions:Combatant['conditions']):Combatant['conditions']{
 return addOrUpdateCondition(addOrUpdateCondition(removeCondition(conditions,'Raging'),{name:'Unconscious'}),{name:'Prone'});
}
/** Wounded increments are vitality transitions, not incoming effects. */
export function vitalityWoundedConditions(conditions:Combatant['conditions'],value:number):Combatant['conditions']{
 return addOrUpdateCondition(conditions,{name:'Wounded',value});
}
/** Apply healing's resolved vitality result, not an incoming condition. */
export function healingVitalityConditions(conditions:Combatant['conditions'],before:Vitality,healed:Vitality,preserveWoundedOnRecovery=false,regeneration=false):Combatant['conditions']{
 if(healed.hp<=0)return conditions;
 if(before.dying>0&&healed.dying===0){
  conditions=removeCondition(conditions,'Dying');
  if(healed.wounded>0&&!preserveWoundedOnRecovery)conditions=vitalityWoundedConditions(conditions,healed.wounded);
 }
 return regeneration&&healed.wounded>=4?addOrUpdateCondition(conditions,{name:'Unconscious'}):removeCondition(conditions,'Unconscious');
}
/** Replace rather than max-stack Dying: a successful recovery must actually
 * decrease the condition. Wounded increases only when Dying is removed. */
export function settleDyingRecovery(actor:Combatant,degree:DegreeOfSuccess,regenerating=false):{actor:Combatant;value:number} {
 const old=getConditionValue(actor,'Dying');
 if(!hasCondition(actor,'Dying')||actor.defeated)return {actor,value:old};
 const limit=deathThreshold(actor);
 const before=combatVitality(actor);
 const {vitality:recovered,daily}=preventDyingIncrease(actor,before,resolveRecovery(before,degree,dyingMaximum(actor),regenerating||compiledRegenerationPreventsDeath(actor)));
 const value=Math.min(limit,recovered.dying);
 const without=removeCondition(actor.conditions,'Dying');
 let conditions=value===0
  ?addOrUpdateCondition(without,{name:'Wounded',value:recovered.wounded})
  :addOrUpdateCondition(without,{name:'Dying',value});
 if(actor.currentHp===0&&!recovered.dead&&!conditions.some(c=>c.name==='Unconscious'))conditions=addOrUpdateCondition(conditions,{name:'Unconscious'});
 return {actor:{...actor,...(daily?{daily}:{}),conditions,defeated:recovered.dead,...(recovered.dead?{actionsRemaining:0,quickenedAction:false,reactionAvailable:false}:{})},value};
}

/** Ordinary removal of Dying without restoring HP (e.g. Stabilize).
 * Losing Dying increases Wounded; heroic recovery is a distinct exception.
 * The casting/medicine caller owns eligibility and costs. */
export function settleOrdinaryStabilization(actor:Combatant):Combatant|null{
 if(actor.defeated||actor.currentHp!==0||!hasCondition(actor,'Dying'))return null;
 const before=combatVitality(actor),after=stabilizeVitality(before);
 if(after.dying!==0)return null;
 let conditions=addOrUpdateCondition(removeCondition(actor.conditions,'Dying'),{name:'Wounded',value:before.wounded+1});
 if(!conditions.some(c=>c.name==='Unconscious'))conditions=addOrUpdateCondition(conditions,{name:'Unconscious'});
 return {...actor,conditions};
}

/** All remaining Hero Points are paid only on a live Dying actor.
 * The caller owns the timing window (turn start or impending Dying increase). */
export function settleHeroicRecovery(actor:Combatant):Combatant|null{
 if(actor.defeated||!Number.isSafeInteger(actor.heroPoints)||actor.heroPoints<=0||!hasCondition(actor,'Dying'))return null;
 const recovered=stabilizeVitality(combatVitality(actor));
 let conditions=removeCondition(actor.conditions,'Dying');
 if(recovered.hp===0&&!conditions.some(c=>c.name==='Unconscious'))conditions=addOrUpdateCondition(conditions,{name:'Unconscious'});
 return {...actor,heroPoints:0,currentHp:recovered.hp,conditions};
}

/** Live combat stores base max HP; the universal vitality record uses effective max HP. */
export function combatVitality(actor:Combatant):Vitality{
 const drained=getConditionValue(actor,'Drained');
 return {hp:actor.currentHp,maxHp:effectiveMaxHp(actor.maxHp,drained,actor.level??1),unrecoverableHp:reviewedRecoveryLock(actor.conditions)||undefined,temporaryHp:actor.tempHp,temporarySource:actor.temporaryHpSource,dying:getConditionValue(actor,'Dying'),wounded:getConditionValue(actor,'Wounded'),doomed:feltDoomed(actor),drained,dead:actor.defeated};
}

/** Resolve the unique encounter-local linked HP partner. Defeated/unmanifested
 * eidolons do not impose a cap on an active summoner. */
export function sharedHpPartner(state:readonly Combatant[],actor:Combatant):Combatant|undefined{
 const partners=state.filter(c=>c.id!==actor.id&&(actor.companionKind==='eidolon'?c.id===actor.masterCombatantId:c.companionKind==='eidolon'&&c.masterCombatantId===actor.id));
 return partners.length===1?partners[0]:undefined;
}
export function sharedEffectiveMaxHp(actor:Combatant,peer?:Combatant):number{
 const own=combatVitality(actor).maxHp;
 return peer&&!peer.defeated?Math.min(own,combatVitality(peer).maxHp):own;
}

/** Use the same active shared pool baseline for damage, healing and HP loss.
 * A stale higher mirror cannot create HP; inactive partners are not recipients. */
export function sharedCurrentHp(actor:Combatant,peer?:Combatant):number{
 return peer&&!peer.defeated?Math.min(actor.currentHp,peer.currentHp,sharedEffectiveMaxHp(actor,peer)):Math.min(actor.currentHp,sharedEffectiveMaxHp(actor));
}
/** A primary PC knocked to zero moves just before the turn in which it fell.
 * If that is already its own turn, or no encounter owner is supplied, do not reorder. */
export function shiftKnockedOutInitiative(state:Combatant[],actorId:string,turnOwnerId:string|undefined):{state:Combatant[];shift?:{ownerIndex:number;actorId:string;actorName:string;detail:string}}{
 const actor=state.find(c=>c.id===actorId),owner=state.find(c=>c.id===turnOwnerId);
 if(!actor||!owner||actor.id===owner.id||actor.side!=='pc'||actor.masterCombatantId||actor.defeated||actor.currentHp!==0)return {state};
 const next=state.filter(c=>c.id!==actorId),index=next.findIndex(c=>c.id===owner.id);
 next.splice(index,0,{...actor,initiative:owner.initiative});
 return {state:next,shift:{ownerIndex:index+1,actorId:actor.id,actorName:actor.name,detail:`${actor.name} was knocked out and moves in Initiative directly before ${owner.name} (PF2e RAW).`}};
}

/** A first knockout from non-damage HP loss uses the ordinary zero-HP
 * policy, but never damage mitigation, reactions or repeated Dying increases. */
function settleVitalityKnockout(actor:Combatant,v:Vitality,regenerating=false):Combatant{
 if(actor.companionKind==='familiar'&&actor.immunities?.includes('unconscious'))
  return {...actor,currentHp:0,defeated:true,actionsRemaining:0,quickenedAction:false,reactionAvailable:false};
 if(isPrototypeConstruct(actor))return settleConstructZeroHp(actor,false);
 const {vitality:dying,daily}=preventDyingIncrease(actor,v,settleZeroHpDamage({...v,hp:0},false,true,dyingMaximum(actor),regenerating));
 let conditions=addOrUpdateCondition(addOrUpdateCondition(actor.conditions,{name:'Unconscious'}),{name:'Prone'});
 const defeated=actor.side==='enemy'&&!regenerating||!!actor.isSummoned||actor.companionKind==='eidolon'||actor.companionKind==='familiar'||dying.dead;
 if(!defeated&&dying.dying>0)conditions=addOrUpdateCondition(conditions,{name:'Dying',value:dying.dying});
 return {...actor,...(daily?{daily}:{}),conditions,currentHp:0,defeated,actionsRemaining:0,quickenedAction:false,reactionAvailable:false};
}

/** Apply consequences of a condition-list mutation exactly once, after immunity
 * and stacking. Base maximum HP is unchanged; the effective cap is derived. */
export function settleVitalityConditions(actor:Combatant,conditions:Combatant['conditions'],peer?:Combatant,regenerating=false):Combatant{
 const next={...actor,conditions};
 if(actor.defeated)return next;
 const before=combatVitality(actor);
 const drained=getConditionValue(next,'Drained'),doomed=feltDoomed(next);
 if(drained===before.drained&&doomed===before.doomed)return next;
 const oldCap=sharedEffectiveMaxHp(actor,peer),newCap=sharedEffectiveMaxHp(next,peer);
 const changed=peer&&!peer.defeated
  ? {...before,drained,maxHp:newCap,hp:Math.min(newCap,Math.max(0,sharedCurrentHp(actor,peer)-Math.max(0,oldCap-newCap)))}
  : setDrained(before,drained,actor.level??1);
 const adjusted=setDoomed(changed,doomed,dyingMaximum(actor),regenerating);
 if(adjusted.dead)return {...next,currentHp:0,defeated:true,actionsRemaining:0,quickenedAction:false,reactionAvailable:false};
 // Losing HP to Drained is not damage and cannot trigger damage reactions.
 // Zero HP still incapacitates a creature; ordinary dying policy is explicit.
 if(adjusted.hp===0&&actor.currentHp>0)return settleVitalityKnockout(next,adjusted,regenerating);
 const settledConditions=adjusted.dying!==getConditionValue(next,'Dying')?adjusted.dying>0?addOrUpdateCondition(removeCondition(next.conditions,'Dying'),{name:'Dying',value:adjusted.dying}):removeCondition(next.conditions,'Dying'):next.conditions;
 return {...next,conditions:settledConditions,currentHp:adjusted.hp};
}
/** One recipient application; linked pool mirrors HP loss, not condition values. */
export function settleLinkedVitality(state:readonly Combatant[],targetId:string,apply:(actor:Combatant,peer?:Combatant)=>Combatant):Combatant[]{
 const target=state.find(a=>a.id===targetId);if(!target)return [...state];
 const peer=sharedHpPartner(state,target);
 const settled=apply(target,peer);
 const partner=peer?.id;
 return state.map(a=>{
  if(a.id===targetId)return settled;
  if(a.id!==partner||a.defeated||settled.currentHp===target.currentHp)return a;
  const hp=Math.min(a.currentHp,settled.currentHp);
  if(hp>0)return {...a,currentHp:hp};
  if(a.currentHp===0)return a;
  const dying=dyingAfterDamage(a,false);
  // The eidolon unmanifesting is not the summoner's death. Evaluate the
  // partner's own death threshold and never copy the recipient's defeated flag.
  const defeated=a.companionKind==='eidolon'||a.defeated||dying.dead;
  const conditions=defeated?a.conditions:addOrUpdateCondition(addOrUpdateCondition(addOrUpdateCondition(a.conditions,{name:'Unconscious'}),{name:'Prone'}),{name:'Dying',value:dying.value});
  return {...a,...(dying.daily?{daily:dying.daily}:{}),currentHp:0,conditions,defeated,actionsRemaining:0,quickenedAction:false,reactionAvailable:false};
 });
}

/** Authorized direct HP loss, not damage. No temporary HP absorption,
 * resistance, weakness, massive damage, on-hit trigger or damage reaction.
 * The enclosing transaction establishes source, target, amount and replay
 * identity. A source with a minimum HP cost must validate that separately. */
export function settleCombatHpLoss(state:readonly Combatant[],targetId:string,amount:number,turnOwnerId?:string,regenerating=false){
 if(!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid direct HP loss');
 if(new Set(state.map(c=>c.id)).size!==state.length)throw Error('Duplicate vitality actor identity');
 const target=state.find(c=>c.id===targetId);
 if(!target)throw Error('Unknown HP loss recipient');
 const peer=sharedHpPartner(state,target);
 const baseline=sharedCurrentHp(target,peer);
 const hpLost=target.defeated?0:Math.min(baseline,amount);
 if(!hpLost)return {state:[...state],hpLost:0,shift:undefined};
 const next=settleLinkedVitality(state,targetId,(actor)=>{
  const hp=baseline-hpLost;
  return hp===0&&actor.currentHp>0?settleVitalityKnockout(actor,combatVitality(actor),regenerating):{...actor,currentHp:hp};
 });
 const knockedOut=next.find(c=>c.side==='pc'&&!c.masterCombatantId&&!c.defeated&&c.currentHp===0&&state.some(old=>old.id===c.id&&old.currentHp>0));
 const shifted=knockedOut?shiftKnockedOutInitiative(next,knockedOut.id,turnOwnerId):{state:next};
 return {...shifted,hpLost};
}

/** Native and compatibility rolls share this calculation; heritage owns the dying addend. */
export function ownedRecoveryCheckDC(actor:Combatant,dying:number):number{
 return Math.max(1,heritageRecoveryCheckDC(actor,dying,false)-ownedRecoveryDcReduction(actor)-timedConsumableRecoveryDCDecrease(actor.conditions));
}

/** Record only observed lethal Dying transitions on primary PCs. A generic
 * defeated token (nonlethal enemies, removed summons, massive damage, or old
 * saves) does not establish a recent, intact death for a revival action. */
export function recordOrdinaryCombatDeaths(before:readonly Combatant[],after:Combatant[],nowSeconds:number|undefined):Combatant[]{
 if(typeof nowSeconds!=='number'||!Number.isSafeInteger(nowSeconds)||nowSeconds<0)return after;
 return after.map(actor=>{
  const old=before.find(c=>c.id===actor.id);
  if(!old||old.defeated||!actor.defeated||actor.side!=='pc'||actor.masterCombatantId||actor.companionKind||actor.isSummoned||
   actor.currentHp!==0||getConditionValue(actor,'Dying')<deathThreshold(actor)||actor.conditions.some(c=>c.name==='Dead'))return actor;
  return {...actor,conditions:[...actor.conditions,{name:'Dead',deathAtSeconds:nowSeconds}]};
 });
}
/** Only the authoritative ordinary-death record can qualify for the three
 * round Resuscitate time window. This is not authority to revive a body. */
export function recentOrdinaryDeath(actor:Combatant,nowSeconds:number|undefined):boolean{
 if(!actor.defeated||actor.currentHp!==0||typeof nowSeconds!=='number'||!Number.isSafeInteger(nowSeconds))return false;
 const markers=actor.conditions.filter(c=>c.name==='Dead');
 const at=markers[0]?.deathAtSeconds;
 return markers.length===1&&typeof at==='number'&&Number.isSafeInteger(at)&&at>=0&&nowSeconds>=at&&nowSeconds-at<=18;
}
