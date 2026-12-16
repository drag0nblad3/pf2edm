import {explorationCompiledModifiers} from '../rules/integration/portableCompiledEffects';
import {timedConsumablePerceptionModifiers} from '../rules/integration/timedConsumableEffects';
import {wildernessSpotterInitiative} from '../rules/exploration/lowLevelSkillFeats';
import {explorationSkillModifier} from '../rules/exploration/untrainedImprovisation';
import {effectiveExplorationSkillRank} from '../rules/integration/temporaryMutagenSkills';
import {ancestryHauntBenefit} from '../ancestryCombatPassives';
import {classFeatHazardSearch,classFeatTrapDisableRank} from '../rules/combat/classFeatPassives';
import {ownedArchetypeGrant} from '../rules/imports/archetypeGrants';
import {conditionModifiers,conditionRestrictions,effectiveConditions} from '../rules/effects/conditions';
import {projectCombatConditions} from '../rules/integration/combatConditionProjection';
import {stackModifiers} from '../rules/resolution/modifiers';
import type {CharacterSheet,ExplorationScene,ConditionInstance} from '../../types/pf2e';
import archive from '../../data/compendium/source-databases/hazards-001.json';
import {STARSTONE_SIMPLE_HAZARD_BINDINGS,STARSTONE_BASIC_SAVE_HAZARD_BINDINGS,legacyHazardSearchArea} from '../../data/campaigns/starstone/hazardPlacements';
import {bindSimpleStrikeHazard,detectSimpleHazard,disableSimpleHazard,initialSimpleHazardState,restoreSimpleHazardState,type SimpleHazardState} from '../rules/exploration/hazardState';
import {bindBasicSaveHazard} from '../rules/exploration/hazardBasicSave';
import {hazardPerceptionRank,readHazardCheckEvidence} from '../rules/exploration/hazardChecks';
import type {DieRoller,DegreeAdjustment} from '../rules/resolution/checks';
import {ownsActionSource} from '../rules/exploration/authoredSkillActions';
import {isDniFeat} from '../compendium/contentDni';
import type {NumericModifier} from '../rules/resolution/modifiers';
import {EXPLORATION_TIME} from './explorationTime';
import {resolveWornItemModifier} from '../rules/imports/wornItemModifiers';

type SearchState={states:Readonly<Record<string,SimpleHazardState>>;flags:readonly string[]};
type SearchActor=Pick<CharacterSheet,'id'|'name'|'source'|'className'|'level'|'pathbuilderBlueprint'|'currentHp'|'perception'|'explorationActivity'>&Partial<Pick<CharacterSheet,'persistentConditions'|'explorationCompiledEffects'|'subclass'|'specials'|'feats'|'skills'|'ancestry'|'heritage'|'equipment'|'inventory'|'passiveItemBase'|'wornItemRules'|'attributes'|'daily'>>;
function hazardEffects(pc:SearchActor,conditions:Readonly<Record<string,readonly ConditionInstance[]>>){
 return projectCombatConditions({conditions:[...(conditions[pc.id]??pc.persistentConditions??[])],side:'pc',className:pc.className,playerSubclass:pc.subclass,playerSpecials:pc.specials});
}
/** The search area has no authored sensory modality. Reject checks needing
 * sensory/fascination adjudication rather than silently ignoring penalties. */
function searchModifier(pc:SearchActor,conditions:Readonly<Record<string,readonly ConditionInstance[]>>,traits?:readonly string[],extra:readonly NumericModifier[]=[]){
 const effects=hazardEffects(pc,conditions),names=effectiveConditions(effects);
 if(['blinded','deafened','fascinated','confused','fleeing','controlled','grabbed','immobilized','restrained'].some(name=>names.has(name))||
 conditionRestrictions(effects,{id:'search',traits:['concentrate','move']}).length)return;
 const candidates=[...conditionModifiers(effects,{kind:'check',selector:'perception',attribute:'wis'}),...classFeatHazardSearch({...pc,side:'pc'},traits,pc.skills?.thievery?.profRank).modifiers,...timedConsumablePerceptionModifiers(conditions[pc.id]??pc.persistentConditions??[],traits?.includes('trap')===true),...explorationCompiledModifiers(pc,'perception'),...extra];
 // Search uses Seek checks; automatic detection from a feat does not by
 // itself establish a Seek action or a sensory/target-distance predicate.
 if(pc.passiveItemBase==='pathbuilder-skill-perception-v1'&&pc.equipment&&pc.wornItemRules?.length){
  return resolveWornItemModifier({...pc,equipment:pc.equipment},'perception',pc.perception,candidates,{action:pc.explorationActivity==='Search'?'seek':undefined}).total;
 }
 return pc.perception+stackModifiers(candidates).total;
}
const searchFeats={thorough:'feats:9QQnv7nFpsNCGE89',expeditious:'feats:GdZLxDtFXaQI3Fop'} as const;
type SearchPlan={thorough:boolean;minutes:number;modifiers:NumericModifier[];degreeAdjustments:DegreeAdjustment[]};
/** Explicit Search activity choices; passive trap detection does not spend time
 * or receive the benefits of an elective slow search. */
export function hazardSearchPlans(pc:SearchActor):SearchPlan[]{
 const rank=hazardPerceptionRank(pc)??0,active=pc.explorationActivity==='Search';
 const owns=(source:string,level:number)=>!isDniFeat(undefined,source)&&ownsActionSource(pc,source,level);
 const fast=active&&rank>=6&&owns(searchFeats.expeditious,7);
 const minutes=active?EXPLORATION_TIME.search/(fast?(rank>=8?4:2):1):0;
 const ordinary:SearchPlan={thorough:false,minutes,modifiers:[],degreeAdjustments:[]};
 if(!active||rank<4||!owns(searchFeats.thorough,3))return [ordinary];
 return [ordinary,{thorough:true,minutes:minutes*2,modifiers:[{source:searchFeats.thorough,type:'circumstance',value:2}],
  degreeAdjustments:[{source:searchFeats.thorough,from:'success',to:'criticalSuccess'}]}];
}
const searchArea=(scene:ExplorationScene,placement:NonNullable<ExplorationScene['hazardPlacements']>[number])=>placement.searchArea??legacyHazardSearchArea(scene.id,placement);
export function hazardSearchArea(scene:ExplorationScene){
 const placement=scene.hazardPlacements?.find(h=>searchArea(scene,h)?.sceneId===scene.id&&STARSTONE_SIMPLE_HAZARD_BINDINGS[h.id]);
 if(!placement)return;
 const binding=STARSTONE_SIMPLE_HAZARD_BINDINGS[placement.id];
 const source=(archive.records as Record<string,unknown>)[placement.sourceId];
 const hazard=bindSimpleStrikeHazard(placement,source,binding);
 return hazard?{placementId:placement.id,label:searchArea(scene,placement)!.label,hazard,placement}:undefined;
}
/** Ordinary published hazard families share detection and disable admission.
 * Keep the original Strike-specific lookup for its existing callers. */
export function campaignHazardArea(scene:ExplorationScene){
 const strike=hazardSearchArea(scene);
 if(strike)return strike;
 const placement=scene.hazardPlacements?.find(h=>searchArea(scene,h)?.sceneId===scene.id&&STARSTONE_BASIC_SAVE_HAZARD_BINDINGS[h.id]);
 if(!placement)return;
 const hazard=bindBasicSaveHazard(placement,(archive.records as Record<string,unknown>)[placement.sourceId],STARSTONE_BASIC_SAVE_HAZARD_BINDINGS[placement.id]);
 return hazard?{placementId:placement.id,label:searchArea(scene,placement)!.label,hazard,placement}:undefined;
}
/** Detection requires an authored search location and source-backed check,
 * not a supported trigger/routine. Never infer disable or trigger capability
 * from the presence of detection evidence. Current authored scenes have one
 * search area each. Ambiguous future scenes fail closed. */
export function hazardDetectionArea(scene:ExplorationScene){
 const placements=scene.hazardPlacements?.filter(h=>searchArea(scene,h)?.sceneId===scene.id)??[];
 if(placements.length!==1)return;
 const placement=placements[0];
 const source=(archive.records as Record<string,unknown>)[placement.sourceId];
 const detection=readHazardCheckEvidence(source,placement.sourceId)?.initialDetection;
 if(!detection)return;
 return {placementId:placement.id,label:searchArea(scene,placement)!.label,placement,hazard:{placementId:placement.id,sourceId:placement.sourceId,detection}};
}
/** Actual Search uses the better legal statistic. Slow Thorough Search is
 * explicitly a Perception check and cannot upgrade a Survival result. */
function detectionStatistic(pc:SearchActor,area:NonNullable<ReturnType<typeof hazardDetectionArea>>,conditions:Readonly<Record<string,readonly ConditionInstance[]>>,traits:readonly string[]|undefined,plan?:SearchPlan){
 const perception=searchModifier(pc,conditions,traits,plan?.modifiers);
 if(perception===undefined)return;
 const rank=hazardPerceptionRank(pc);
 const normal=rank!==undefined&&rank>=area.hazard.detection.minimumRank&&Number.isSafeInteger(perception)?{statistic:'perception' as const,rank,modifier:perception}:undefined;
 if(plan?.thorough||pc.explorationActivity!=='Search'||!traits?.includes('trap')||!pc.skills||!pc.attributes||!pc.feats||!area.placement.naturalRegion)return normal;
 const live={...pc,persistentConditions:[...(conditions[pc.id]??pc.persistentConditions??[])]};
 if(!wildernessSpotterInitiative({...live,skills:pc.skills},area.placement.naturalRegion))return normal;
 const survivalRank=effectiveExplorationSkillRank({...live,skills:pc.skills},'survival');
 if(survivalRank===undefined||survivalRank<area.hazard.detection.minimumRank)return normal;
 const extra=conditionModifiers(hazardEffects(pc,conditions),{kind:'check',selector:'skill',attribute:'wis'});
 // Production Search receives complete CharacterSheets; the partial legacy
 // fixtures without an explicit Survival basis stay on ordinary Perception.
 const modifier=explorationSkillModifier(live as CharacterSheet,'survival','seek',{extra});
 return Number.isSafeInteger(modifier)&&(!normal||modifier>normal.modifier)?{statistic:'survival' as const,rank:survivalRank,modifier}:normal;
}
const attemptFlag=(placementId:string,actorId:string)=>'hazard-search:'+encodeURIComponent(placementId)+':'+encodeURIComponent(actorId);
function stateFor(area:NonNullable<ReturnType<typeof hazardDetectionArea>>,state:SearchState){
 const saved=state.states[area.placementId];
 return saved===undefined?initialSimpleHazardState(area.hazard):restoreSimpleHazardState(area.hazard,saved);
}
/** Live campaign search uses the actual exploration activity and current HP.
 * Unknown proficiency or unresolved sensory restrictions are not silently
 * treated as a legal unmodified check. One authored search
 * opportunity per actor is a campaign pacing choice, not a universal Seek rule. */
export function hazardSearchChoices(scene:ExplorationScene,state:SearchState,party:readonly SearchActor[],conditions:Readonly<Record<string,readonly ConditionInstance[]>>){
 const area=hazardDetectionArea(scene);
 if(!area)return;
 const current=stateFor(area,state);
 if(!current)return {label:area.label,unavailable:true as const,actors:[]};
 if(current.phase!=='hidden')return {label:area.label,phase:current.phase,discoveredName:area.placement.name,actors:[]};
 const traits=archive.records[area.placement.sourceId as keyof typeof archive.records]?.system.traits.value as readonly string[];
 const explorerGrants=[['trap','carefulExplorer'],['environmental','environmentalExplorer'],['haunt','spiritualExplorer']] as const;
 const actors=party.filter(pc=>pc.currentHp>0&&(pc.explorationActivity==='Search'||
  ancestryHauntBenefit(pc,traits).automatic||explorerGrants.some(([trait,key])=>traits?.includes(trait)&&ownedArchetypeGrant({...pc,side:'pc'},key))||classFeatHazardSearch({...pc,side:'pc'},traits,pc.skills?.thievery?.profRank).automatic)&&
  !!detectionStatistic(pc,area,conditions,traits)&&
  !state.flags.includes(attemptFlag(area.placementId,pc.id)));
 return {label:area.label,phase:current.phase,actors};
}
export function attemptHazardSearch(scene:ExplorationScene,state:SearchState,party:readonly SearchActor[],conditions:Readonly<Record<string,readonly ConditionInstance[]>>,actorId:string,roll:DieRoller,thorough=false){
 const area=hazardDetectionArea(scene),choices=hazardSearchChoices(scene,state,party,conditions);
 const pc=choices?.actors.find(a=>a.id===actorId);
 if(!area||!pc)return;
 const plan=hazardSearchPlans(pc).find(p=>p.thorough===thorough);
 if(!plan)return;
 const traits=archive.records[area.placement.sourceId as keyof typeof archive.records]?.system.traits.value as readonly string[];
 const current=stateFor(area,state),stat=detectionStatistic(pc,area,conditions,traits,plan);
 if(!current||!stat)return;
 const hazard={...area.hazard,detection:{...area.hazard.detection,statistic:stat.statistic}};
 const outcome=detectSimpleHazard(hazard,current,{id:pc.id,currentHp:pc.currentHp,...stat},true,roll,plan.degreeAdjustments);
 if(!outcome)return;
 return {placementId:area.placementId,state:outcome.state,flag:attemptFlag(area.placementId,pc.id),minutes:plan.minutes,
  gmCheck:outcome.check,statistic:stat.statistic,discovered:outcome.state.phase==='discovered'};
}

import type {SessionNode} from '../../types/pf2e';
import type {SqueezeProgress} from '../rules/exploration/squeeze';
import type {Dispatch,SetStateAction} from 'react';
type SearchActionsInput={
 currentNode:SessionNode|undefined;party:readonly CharacterSheet[];partyHp:Record<string,number>;partyConditions:Record<string,ConditionInstance[]>;
 squeezeProgress:Record<string,SqueezeProgress>;simpleHazardStates:Record<string,SimpleHazardState>;
 setSimpleHazardStates:Dispatch<SetStateAction<Record<string,SimpleHazardState>>>;sessionFlags:readonly string[];
 hazardSearchRef:{current:Set<string>};addFlagsAndSeeds:(flags:string[],seeds:string[])=>void;advanceExplorationTime:(minutes:number,label:string)=>void;roll:DieRoller;
};
export function createHazardSearchActions(i:SearchActionsInput){
 const {currentNode,party,partyHp,partyConditions,squeezeProgress,simpleHazardStates,setSimpleHazardStates,sessionFlags,hazardSearchRef,addFlagsAndSeeds,advanceExplorationTime,roll}=i;
 const searchParty=party.map(pc=>({...pc,currentHp:partyHp[pc.id]??pc.currentHp}));
 const hazardSearch=currentNode?.type==='exploration'?hazardSearchChoices(currentNode,{states:simpleHazardStates,flags:sessionFlags},searchParty,partyConditions):undefined;
 const handleHazardSearch=(actorId:string,thorough=false)=>{
  if(currentNode?.type!=='exploration'||currentNode.hotspots.some(h=>squeezeProgress[h.id]?.stuck))return;
  const key=currentNode.id+':'+actorId;
  if(hazardSearchRef.current.has(key)||hazardSearchRef.current.has(currentNode.id+':found'))return;
  const attempt=attemptHazardSearch(currentNode,{states:simpleHazardStates,flags:sessionFlags},searchParty,partyConditions,actorId,roll,thorough);
  if(!attempt)return;
  hazardSearchRef.current.add(key);
  if(attempt.discovered)hazardSearchRef.current.add(currentNode.id+':found');
  setSimpleHazardStates(prev=>prev[attempt.placementId]&&prev[attempt.placementId].phase!=='hidden'?prev:{...prev,[attempt.placementId]:attempt.state});
  addFlagsAndSeeds([attempt.flag],[]);
  if(attempt.minutes>0)advanceExplorationTime(attempt.minutes,'Search optional area');
 };
 return {hazardSearch,handleHazardSearch};
}

import {resolveEquipmentReference} from '../equipmentCompendium';
import {ownedToolkit,toolkitCheckModifier} from '../equipmentToolkits';
const ordinaryToolkit='equipment:zvLyCVD8g2PdHJAc';
const infiltratorToolkit='equipment:6nrCxNQFycUVFOV2';
/** Equipment strings are the existing inventory owner. Resolve the full
 * exact label to the published record; picks alone do not grant a toolkit.
 * Infiltrator-only loadouts need scoped item bonus stacking authority. */
export function hazardToolkitAvailability(pc:Pick<CharacterSheet,'equipment'>){
 const ids=new Set((pc.equipment??[]).map(label=>resolveEquipmentReference(undefined,[label],'equipment')?.id));
 return ids.has(ordinaryToolkit)?'ordinary':ids.has(infiltratorToolkit)?'infiltrator-unbound':'missing';
}
type DisableAuthority={
 /** Exact reachable mechanism and a usable, unbroken, accessible toolkit,
  * with required hands and action time available. */
 accessAndToolkitReady:boolean;
 /** A native owner has prepared the critical-failure trigger response path.
  * Do not allow even a successful attempt to gamble on missing settlement. */
 triggerSettlementReady:boolean;
};
export function prepareHazardDisable(scene:ExplorationScene,state:SearchState,pc:CharacterSheet,conditions:Readonly<Record<string,readonly ConditionInstance[]>>,authority:DisableAuthority){
 const area=campaignHazardArea(scene);
 if(!area||!authority.accessAndToolkitReady||!authority.triggerSettlementReady||pc.currentHp<=0)return;
 const effects=hazardEffects(pc,conditions),names=effectiveConditions(effects);
 if(['blinded','deafened','fascinated','confused','fleeing','controlled','grabbed','immobilized'].some(name=>names.has(name))||conditionRestrictions(effects,{id:'disable-a-device',traits:['manipulate']}).length)return;
 const current=stateFor(area,state),stat=pc.skills?.thievery;
 if(current?.phase!=='discovered'||!stat||![0,2,4,6,8].includes(stat.profRank)||
  area.hazard.disable.statistic!=='thievery')return;
 const traits=archive.records[area.placement.sourceId as keyof typeof archive.records]?.system.traits.value as readonly string[];
 const live={...pc,persistentConditions:[...(conditions[pc.id]??pc.persistentConditions??[])]};
 const rank=classFeatTrapDisableRank({...live,side:'pc'},traits,effectiveExplorationSkillRank(live,'thievery')??stat.profRank);
 if(rank<area.hazard.disable.minimumRank)return;
 const toolkit=ownedToolkit([pc],'thievery');if(!toolkit)return;
 const modifier=toolkitCheckModifier(live,'thievery',toolkit,ancestryHauntBenefit(pc,traits).disableModifiers,'disable-a-device');
 if(!Number.isSafeInteger(modifier))return;
 return {area,current,actor:{id:pc.id,currentHp:pc.currentHp,statistic:'thievery' as const,rank,modifier}};
}
/** Caller must publish resulting state with the elapsed action time and
 * critical-failure transaction. No live UI admission before the native
 * trigger owner and toolkit readiness are available. */
export function attemptCampaignHazardDisable(scene:ExplorationScene,state:SearchState,pc:CharacterSheet,conditions:Readonly<Record<string,readonly ConditionInstance[]>>,authority:DisableAuthority,transactionId:string,roll:DieRoller){
 const prepared=prepareHazardDisable(scene,state,pc,conditions,authority);
 if(!prepared)return;
 const result=disableSimpleHazard(prepared.area.hazard,prepared.current,prepared.actor,true,transactionId,roll);
 return result?{...result,placementId:prepared.area.placementId,minutes:0.1}:undefined;
}

import {useRef,useState} from 'react';
import type {SavedSessionProgress} from './sessionProgress';
import type {TransactionReceipt} from '../rules/core/transactions';
export function sessionHazardProgress(saved?:SavedSessionProgress|null){
 return {simpleHazardStates:saved?.simpleHazardStates??{},simpleHazardReceipts:saved?.simpleHazardReceipts??{}};
}
/** Preserve checkpoint receipts in the normal autosave, including on reload.
 * Future native commit callers must adopt the acknowledged state and receipt
 * together; this hook is not itself a damage executor. */
export function useSessionHazardProgress(saved?:SavedSessionProgress|null){
 const [simpleHazardStates,setSimpleHazardStates]=useState<Record<string,SimpleHazardState>>(()=>sessionHazardProgress(saved).simpleHazardStates);
 const [simpleHazardReceipts,setSimpleHazardReceipts]=useState<Record<string,TransactionReceipt>>(()=>sessionHazardProgress(saved).simpleHazardReceipts);
 const [pitEncounter,setPitEncounter]=useState(()=>saved?.pitEncounter);
 const [frozenEncounter,setFrozenEncounter]=useState(()=>saved?.frozenEncounter);
 const [nooseEncounter,setNooseEncounter]=useState(()=>saved?.nooseEncounter);
 const [complexHazardEncounter,setComplexHazardEncounter]=useState(()=>saved?.complexHazardEncounter);
 const adoptEncounters=(p:SavedSessionProgress)=>{setPitEncounter(p.pitEncounter);setFrozenEncounter(p.frozenEncounter);setNooseEncounter(p.nooseEncounter);setComplexHazardEncounter(p.complexHazardEncounter);};
 const hazardSearchRef=useRef(new Set<string>());
 const resetHazards=()=>{setSimpleHazardStates({});setSimpleHazardReceipts({});hazardSearchRef.current.clear();setPitEncounter(undefined);setFrozenEncounter(undefined);setNooseEncounter(undefined);setComplexHazardEncounter(undefined);};
 return {simpleHazardStates,setSimpleHazardStates,simpleHazardReceipts,setSimpleHazardReceipts,hazardSearchRef,resetHazards,pitEncounter,frozenEncounter,nooseEncounter,complexHazardEncounter,adoptEncounters};
}
