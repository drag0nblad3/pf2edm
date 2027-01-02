import {checkDegreeFor} from '../combat/unhurriedCheck';
import {distractingShadowsCover} from '../../ancestryCombatPassives';
import {creatureCoverBonus} from '../combat/defensiveGeometry';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {selectedTerrainShelter} from '../combat/terrainStalker';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {effectiveCombatSkillRank,untrainedIn} from './temporaryMutagenSkills';
import {waterSenseReaches} from './impreciseWaterSense';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {rollSkillDie,spendCheckMisfortune} from '../combat/attackMisfortune';
import type {NumericModifier} from '../resolution/modifiers';
import {ownedSkillDegree} from '../imports/ownedCheckRules';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {combatActionRestrictions} from './combatConditionProjection';
import {dieRollerFromRandom} from '../resolution/checks';
import {combatEffectClock} from './reviewedAuraBoundary';
import {skillGuidanceBonus,consumeSkillGuidance} from '../../playerRules';
import {ancestryStealthActionModifiers} from '../../ancestryCombatPassives';
import {wornPerceptionDefense} from '../imports/wornItemModifiers';
import {bestCommanderWarfareCheck} from './commanderWarfareLore';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import type {Combatant} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {getEffectiveAC} from '../combat/statistics';
import {checkCreatureLine,getTargetVisibilityState,footprintInCastShadow} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';
import {resolveCombatSkillCheck,resolveStealthPerceptionDC} from '../combat/statistics';
import {coverStealthBonus,detectionFor,hideOutcome,setDetectionFor,sheltered,type StealthShelter} from '../combat/stealthDetection';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';

/** Exact owned passive; no general concealment or cover bonus is granted. */
export function ownsSlinkInShadows(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot,rows=actor.abilities?.filter(a=>a.name==='Slink in Shadows'||a.ruleSlug==='slink-in-shadows')??[];
 return rows.length===1&&actor.side==='enemy'&&(root?.parentId==='pathfinder-monster-core:VotlWUsFKdOrHWF6'||root?.parentId==='pathfinder-monster-core:clzHAfegb9Rn6DOe')&&root.actorId===actor.id&&root.placementId===actor.sourceEnemyId&&
 root.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&rows.filter(a=>a.name==='Slink in Shadows'&&a.type==='passive'&&a.actions==='free'&&a.ruleSlug==='slink-in-shadows'&&a.description==="Published rule (manual unless separately automated): The shadow can [[/act hide]] or end its [[/act sneak]] in a creature's or object's shadow.").length===1;
}
export type ShelterFrom=(observer:Combatant)=>StealthShelter;
/** Distracting Shadows: a creature at least one size larger, standing between, is cover enough to Hide and Sneak. */
/** Pride Hunter (catfolk): an ally in the way is lesser cover enough to Hide. It gives no bonus to the check, and none of it helps with Sneak. */
const PRIDE_HUNTER='feats:uQGo33E4haaFNg6u';
const behindAlly=(state:readonly Combatant[],actor:Combatant,observer:Combatant)=>ownsPublishedFeat(actor,PRIDE_HUNTER,['Ancestry'])&&
 state.some(c=>c.id!==actor.id&&c.id!==observer.id&&c.side===actor.side&&!c.defeated&&!c.mountedOnId&&creatureCoverBonus(observer,actor,[c])>0);
const behindLargerCreature=(state:readonly Combatant[],actor:Combatant,observer:Combatant)=>
 state.some(c=>c.id!==actor.id&&c.id!==observer.id&&!c.defeated&&!c.mountedOnId&&distractingShadowsCover(actor,c.size)&&creatureCoverBonus(observer,actor,[c])>0);
export function encounterHideShelter(state:readonly Combatant[],actor:Combatant,g:StrikeGeometry,mode:'hide'|'sneak'='hide'):ShelterFrom{
 // Concealment a spell wraps around a creature is obvious, which is not enough to Hide.
 const seen={...actor,conditions:actor.conditions.filter(c=>c.name!=='Hidden'&&c.name!=='Undetected'&&!(c.name==='Concealed'&&c.counteractTarget?.kind==='spell'))};
 const lights=combatLightsForState(g.lightSources,state);
 const specialShelter=ownsSlinkInShadows(actor)&&footprintInCastShadow(actor,state,g.encounter,g.tileMap,lights)||selectedTerrainShelter(actor,state,g.encounter,g.tileMap);
 const waterShelter=mode==='hide'&&(effectiveCombatSkillRank(actor,'stealth')??0)>=4&&!!ownedArchetypeGrant(actor,'stealthyAsAnOctopus');
 return observer=>mode==='hide'&&checkCreatureLine(observer,seen,g.tileMap).blocked?{cover:0,concealed:false}:{
  specialShelter:specialShelter||mode==='hide'&&behindAlly(state,actor,observer)||waterShelter&&creatureDistanceFt(observer,actor)>=20&&waterSenseReaches(observer,actor,g.tileMap,creatureDistanceFt(observer,actor)),
  cover:Math.max(getEffectiveAC(seen,observer,[...state],g.tileMap,{ranged:true}).coverBonus,behindLargerCreature(state,actor,observer)?2:0),
  concealed:getTargetVisibilityState(observer,seen,g.encounter,g.tileMap,lights,g.darknessZones,false,true,g.nowSeconds).state!=='observed'
 };
}
export function hideObservers(state:readonly Combatant[],actor:Combatant,shelterFrom:ShelterFrom){
 return state.filter(c=>c.side!==actor.side&&!c.defeated&&detectionFor(actor.conditions,c.id)==='observed'&&sheltered(shelterFrom(c)));
}
/** One secret die against each eligible observer's DC, with observer-specific
 * cover. Both the board Hide and subordinate Hide use this same calculation. */
export function resolveCombatHide(state:readonly Combatant[],actor:Combatant,shelterFrom:ShelterFrom,natural:number,fixed?:number,effectClock?:CompiledEffectClockContext,lift?:NumericModifier){
 if(!Number.isSafeInteger(natural)||natural<1||natural>20||fixed!==undefined&&(!Number.isFinite(fixed)||natural!==10))throw Error('Invalid Hide die');
 const observers=hideObservers(state,actor,shelterFrom),foeIds=state.filter(c=>c.side!==actor.side&&!c.defeated).map(c=>c.id);
 let conditions=actor.conditions;
 const checks=observers.map(observer=>{
  const extra=[{source:'Cover',type:'circumstance' as const,value:coverStealthBonus(shelterFrom(observer))},...ancestryStealthActionModifiers(actor,'hide'),{source:'guidance',type:'status' as const,value:skillGuidanceBonus(actor.conditions)},...(lift?[lift]:[])];
  const modifier=fixed===undefined?bestCommanderWarfareCheck(actor,'hide',{skill:'stealth',total:resolveCombatSkillCheck(actor,'stealth',extra,'rolled-skill','hide',{traits:observer.traits},effectClock).total},extra).total:0;
  const total=fixed??natural+modifier,dc=resolveStealthPerceptionDC(observer,actor,wornPerceptionDefense(observer,'hide').candidates).dc;
  const rolled=(fixed===undefined?checkDegreeFor(actor,natural,total,dc):evaluateDegreeOfSuccess(natural,total,dc)),degree=fixed===undefined?ownedSkillDegree(actor,'stealth','hide',rolled,rolled,observer):rolled;
  conditions=setDetectionFor(conditions,observer.id,hideOutcome(detectionFor(conditions,observer.id),degree),foeIds);
  return {observer,natural,modifier,total,dc,degree};
 });
 if(fixed===undefined&&checks.length)conditions=consumeSkillGuidance(conditions,untrainedIn(actor,'stealth'));
 return {conditions,checks,hiddenFrom:observers.filter(o=>detectionFor(conditions,o.id)!=='observed').length};
}

/** Ordinary Hide is content-neutral. The same check resolver is used by
 * subordinate Hide and the existing player secret-check presentation. */
export const HIDE='basic:hide';
const hideSource={id:HIDE,kind:'basic' as const,name:'Hide'};
export const hideDefinition:ActionDefinition={id:HIDE,source:hideSource,automation:'automated',traits:{action:[{id:'secret'},{id:'skill'}]},costs:[{id:HIDE+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:HIDE+':check',type:HIDE,data:{}}]};
export const hideRequest=(id:string,actorId:string):ActionRequest=>({id,actorId,actionId:HIDE,targetIds:[]});
function hideActor(state:readonly Combatant[],actorId:string,g:StrikeGeometry){
 const a=state.find(c=>c.id===actorId);
 if(!a||a.defeated||a.currentHp<=0||a.mergedFamiliar||a.masterCombatantId||g.turnOwnerId!==a.id||!Number.isFinite(a.skills?.stealth)||
 combatActionRestrictions(a,{id:HIDE,traits:['secret','skill']}).length||a.conditions.some(c=>['Fleeing','Confused','Controlled'].includes(c.name)))return;
 const shelter=encounterHideShelter(state,a,g);
 if(!hideObservers(state,a,shelter).length)return;
 return {a,shelter};
}
export function nativeHideAvailable(state:readonly Combatant[],actor:Combatant,g:StrikeGeometry){return actor.actionsRemaining>0&&!!hideActor(state,actor.id,g);}
export function createHideHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 return {type:HIDE,validate(state,i){return hideActor(state,i.action.context.actorId,g)?[]:[{code:'hide-unavailable',ruleId:HIDE,message:'Hide requires cover, concealment or an owned special shelter',source:hideSource}];},
 begin(state,i,random){
  const p=hideActor(state,i.action.context.actorId,g);if(!p)throw Error('Hide unavailable');
  const natural=rollSkillDie(p.a,dieRollerFromRandom(random)),r=resolveCombatHide(state,p.a,p.shelter,natural,undefined,combatEffectClock(state,g));
  return {status:'continue',changes:[{id:i.occurrenceId,entityId:p.a.id,type:'stealth.hide',source:hideSource,data:{natural}}],events:r.checks.map(c=>({id:i.occurrenceId+':'+c.observer.id,type:'check.degree',transactionId:i.action.context.instance!.rootId,actorId:p.a.id,actionId:HIDE,targetIds:[c.observer.id],data:{degree:c.degree,secret:true}})),trace:[]};
 }};
}
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {settleCombatConditionGrants} from './combatConditionGrants';

const ALARMING_DISAPPEARANCE='feats:oGUF5vdAsrt3tjq2';
const ALARMING_REV='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
function ownsAlarmingDisappearance(actor:Combatant):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
  matchesAncestryFeat(['minotaur'],actor.playerAncestry,actor.playerHeritage)&&(actor.skillRanks?.stealth??0)>=4&&
  (ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Alarming Disappearance',sourceId:ALARMING_DISAPPEARANCE},ALARMING_REV)?.level??0)>=5;
}
function alarmingImmune(target:Combatant,nowSeconds:number|undefined):boolean{
 const traits=new Set((target.traits??[]).map(t=>t.trim().toLowerCase()));
 const imm=new Set((target.immunities??[]).map(i=>i.trim().toLowerCase()));
 if(traits.has('mindless')||imm.has('fear')||imm.has('emotion')||imm.has('mental'))return true;
 return target.conditions.some(c=>c.name==='Immune: Alarming Disappearance'&&(c.expiresAtSeconds===undefined||nowSeconds===undefined||nowSeconds<c.expiresAtSeconds));
}
export function applyAlarmingDisappearance(state:readonly Combatant[],hider:Combatant,hiddenFromIds:readonly string[],nowSeconds?:number):Combatant[]{
 if(!hiddenFromIds.length||!ownsAlarmingDisappearance(hider))return [...state];
 let next=[...state];
 for(const id of hiddenFromIds){
  const target=next.find(c=>c.id===id);
  if(!target||target.side===hider.side||target.defeated||alarmingImmune(target,nowSeconds))continue;
  next=settleCombatConditionGrants(next,id,[
   {name:'Frightened',value:1,sourceId:hider.id,applicationId:ALARMING_DISAPPEARANCE},
   {name:'Immune: Alarming Disappearance',sourceId:hider.id,applicationId:ALARMING_DISAPPEARANCE,...(nowSeconds!==undefined?{expiresAtSeconds:nowSeconds+3600}:{durationRounds:600})},
  ],{sourceId:hider.id,applicationId:ALARMING_DISAPPEARANCE});
 }
 return next;
}
export function applyNativeHideChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const natural=change.data.natural,p=g&&hideActor(state,change.entityId,g);
 if(change.type!=='stealth.hide'||change.source.id!==HIDE||change.source.kind!=='basic'||!p||!g||typeof natural!=='number'||!Number.isSafeInteger(natural)||natural<1||natural>20)throw Error('Invalid Hide receipt');
 const r=resolveCombatHide(state,p.a,p.shelter,natural,undefined,combatEffectClock(state,g));
 const next=state.map(a=>a.id===p.a.id?spendCheckMisfortune({...a,conditions:r.conditions}):a);
 const newlyHidden=r.checks.filter(c=>c.degree==='success'||c.degree==='criticalSuccess').map(c=>c.observer.id);
 return applyAlarmingDisappearance(next,p.a,newlyHidden,g.nowSeconds);
}
