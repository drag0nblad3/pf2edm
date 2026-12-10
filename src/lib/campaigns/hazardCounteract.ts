import type {CharacterSheet,ExplorationScene} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import {campaignHazardArea} from './hazardSearch';
import {restoreSimpleHazardState} from '../rules/exploration/hazardState';
import {canParticipate} from './challengeChecks';
import {buildCastOptions} from '../spellcasting';
import {preparePaidHazardDispel,resolvePaidHazardDispel} from '../rules/exploration/paidHazardDispel';
import type {DieRoller} from '../rules/resolution/checks';

const canonical=(name:string)=>name.toLowerCase().trim();
/** Paid cast against the exact discovered magical hazard. The caller owns
 * access, clear line of effect, and the complete critical-failure response.
 * No free generic cast of a manual-only spell; only this reviewed effect. */
export function prepareHazardCounteract(scene:ExplorationScene,progress:SavedSessionProgress,pc:CharacterSheet,key:string,rank:number){
 const area=campaignHazardArea(scene);
 if(!area||'strike' in area.hazard||progress.currentNodeId!==scene.id||
    !Number.isSafeInteger(rank)||rank<2||rank>10||
    Object.values(progress.squeezeProgress??{}).some(s=>s.stuck)||
    Object.values(progress.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending')||
    progress.simpleHazardReceipts?.[area.placementId])return;
 const state=restoreSimpleHazardState(area.hazard,progress.simpleHazardStates?.[area.placementId]);
 const casters=progress.partyCasters?.[pc.id];
 const conditions=progress.partyConditions?.[pc.id]??[];
 const live={...pc,currentHp:progress.partyHp[pc.id],persistentConditions:conditions};
 if(state?.phase!=='discovered'||!casters||!canParticipate(live)||
    conditions.some(c=>['Fascinated','Raging','Dazzled','Blinded','Confused','Fleeing','Controlled','Grabbed'].includes(c.name)||c.name==='Slowed'&&(c.value??1)>=2))return;
 const prepared=preparePaidHazardDispel({...live,spellcasters:casters,focusSpells:[],conditions,defeated:false},key,rank);
 return prepared?{area,state,...prepared}:undefined;
}
export function hazardCounteractOptions(scene:ExplorationScene,progress:SavedSessionProgress,pc:CharacterSheet){
 const casters=progress.partyCasters?.[pc.id];
 if(!casters)return [];
 return buildCastOptions({...pc,spellcasters:casters,focusSpells:[]}).filter(o=>canonical(o.spell.name)==='dispel magic').flatMap(o=>
  o.ranks.filter(r=>r.free>0).flatMap(r=>prepareHazardCounteract(scene,progress,pc,o.key,r.rank)?[{key:o.key,rank:r.rank}]:[]));
}
export function resolveHazardCounteract(scene:ExplorationScene,progress:SavedSessionProgress,pc:CharacterSheet,key:string,rank:number,roll:DieRoller){
 const prepared=prepareHazardCounteract(scene,progress,pc,key,rank);
 if(!prepared)return;
 const {area,state}=prepared;
 if('strike' in area.hazard)return;
 return {area,state,...resolvePaidHazardDispel(prepared,area.hazard.counteract,roll)};
}
