import type {CharacterSheet,ExplorationScene,ConditionInstance} from '../../types/pf2e';
import archive from '../../data/compendium/source-databases/hazards-001.json';
import {STARSTONE_SIMPLE_HAZARD_BINDINGS} from '../../data/campaigns/starstone/hazardPlacements';
import {bindSimpleStrikeHazard,detectSimpleHazard,initialSimpleHazardState,restoreSimpleHazardState,type SimpleHazardState} from '../rules/exploration/hazardState';
import {hazardPerceptionRank} from '../rules/exploration/hazardChecks';
import type {DieRoller} from '../rules/resolution/checks';
import {EXPLORATION_TIME} from './explorationTime';

/** Explicit optional search areas. The visible label describes the location,
 * not the hazard. A search does not step onto the pressure tile. */
const areas:Readonly<Record<string,{placementId:string;label:string}>>={
 'node-s2-townhouse-entry':{placementId:'hazard-s2-vaelen-spear',label:'Search the side office threshold'},
};
type SearchState={states:Readonly<Record<string,SimpleHazardState>>;flags:readonly string[]};
type SearchActor=Pick<CharacterSheet,'id'|'name'|'source'|'className'|'level'|'pathbuilderBlueprint'|'currentHp'|'perception'|'explorationActivity'>;
export function hazardSearchArea(scene:ExplorationScene){
 const area=areas[scene.id];
 if(!area)return;
 const placement=scene.hazardPlacements?.find(h=>h.id===area.placementId);
 const binding=STARSTONE_SIMPLE_HAZARD_BINDINGS[area.placementId];
 if(!placement||!binding)return;
 const source=(archive.records as Record<string,unknown>)[placement.sourceId];
 const hazard=bindSimpleStrikeHazard(placement,source,binding);
 return hazard?{...area,hazard,placement}:undefined;
}
const attemptFlag=(placementId:string,actorId:string)=>'hazard-search:'+encodeURIComponent(placementId)+':'+encodeURIComponent(actorId);
function stateFor(area:NonNullable<ReturnType<typeof hazardSearchArea>>,state:SearchState){
 const saved=state.states[area.placementId];
 return saved===undefined?initialSimpleHazardState(area.hazard):restoreSimpleHazardState(area.hazard,saved);
}
/** Live campaign search uses the actual exploration activity and current HP.
 * Unknown proficiency or active conditions needing a modifier projection
 * are not silently treated as a legal unmodified check. One authored search
 * opportunity per actor is a campaign pacing choice, not a universal Seek rule. */
export function hazardSearchChoices(scene:ExplorationScene,state:SearchState,party:readonly SearchActor[],conditions:Readonly<Record<string,readonly ConditionInstance[]>>){
 const area=hazardSearchArea(scene);
 if(!area)return;
 const current=stateFor(area,state);
 if(!current)return {label:area.label,unavailable:true as const,actors:[]};
 if(current.phase!=='hidden')return {label:area.label,phase:current.phase,discoveredName:area.placement.name,actors:[]};
 const actors=party.filter(pc=>pc.currentHp>0&&pc.explorationActivity==='Search'&&
  Number.isSafeInteger(pc.perception)&&!(conditions[pc.id]?.length)&&
  !state.flags.includes(attemptFlag(area.placementId,pc.id))&&(hazardPerceptionRank(pc)??-1)>=area.hazard.detection.minimumRank);
 return {label:area.label,phase:current.phase,actors};
}
export function attemptHazardSearch(scene:ExplorationScene,state:SearchState,party:readonly SearchActor[],conditions:Readonly<Record<string,readonly ConditionInstance[]>>,actorId:string,roll:DieRoller){
 const area=hazardSearchArea(scene),choices=hazardSearchChoices(scene,state,party,conditions);
 const pc=choices?.actors.find(a=>a.id===actorId);
 if(!area||!pc)return;
 const current=stateFor(area,state),rank=hazardPerceptionRank(pc);
 if(!current||rank===undefined)return;
 const outcome=detectSimpleHazard(area.hazard,current,{id:pc.id,currentHp:pc.currentHp,statistic:'perception',modifier:pc.perception,rank},true,roll);
 if(!outcome)return;
 return {placementId:area.placementId,state:outcome.state,flag:attemptFlag(area.placementId,pc.id),minutes:EXPLORATION_TIME.search,
  gmCheck:outcome.check,discovered:outcome.state.phase==='discovered'};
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
 const handleHazardSearch=(actorId:string)=>{
  if(currentNode?.type!=='exploration'||currentNode.hotspots.some(h=>squeezeProgress[h.id]?.stuck))return;
  const key=currentNode.id+':'+actorId;
  if(hazardSearchRef.current.has(key)||hazardSearchRef.current.has(currentNode.id+':found'))return;
  const attempt=attemptHazardSearch(currentNode,{states:simpleHazardStates,flags:sessionFlags},searchParty,partyConditions,actorId,roll);
  if(!attempt)return;
  hazardSearchRef.current.add(key);
  if(attempt.discovered)hazardSearchRef.current.add(currentNode.id+':found');
  setSimpleHazardStates(prev=>prev[attempt.placementId]&&prev[attempt.placementId].phase!=='hidden'?prev:{...prev,[attempt.placementId]:attempt.state});
  addFlagsAndSeeds([attempt.flag],[]);
  advanceExplorationTime(attempt.minutes,'Search side area');
 };
 return {hazardSearch,handleHazardSearch};
}
