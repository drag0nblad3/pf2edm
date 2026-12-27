import type {CampaignState,CharacterSheet} from '../../types/pf2e';
import {offeredSkillKits,pickedSkillKits,withSkillKits} from '../skillKits';
import {combatProgressKey,readSessionProgressRaw,sessionProgressKey} from './storageKeys';

/** The kits a character's trained skills use, unless its builder choices declined them. */
export const withMissingSkillKits=(pc:CharacterSheet):CharacterSheet=>
 withSkillKits(pc,pickedSkillKits(offeredSkillKits(pc),pc.creationRecord?.builderDraft?.skillKits));

/** A saved fight checks what its characters carry, so nothing is added to them until it is over. */
function fightInProgress(campaign:CampaignState,storage:Pick<Storage,'getItem'>|undefined):boolean{
 const session=campaign.sessions.find(s=>s.id===campaign.activeSessionId);
 if(!session)return false;
 try{
  const source=storage??(typeof localStorage==='undefined'?undefined:localStorage),raw=source&&readSessionProgressRaw(source,campaign.id,session.id);
  const node:unknown=raw?JSON.parse(raw).currentNodeId:undefined;
  return typeof node==='string'&&source!.getItem(combatProgressKey(sessionProgressKey(campaign.id,session.id),node,session.schemaVersion))!==null;
 }catch{return true;}
}
/** Saves from before kits came with their skills get them once. A kit sold or dropped later stays gone. */
export function addSkillKitsOnce(campaign:CampaignState,storage?:Pick<Storage,'getItem'>):CampaignState{
 if(campaign.skillKitsAdded||fightInProgress(campaign,storage))return campaign;
 return {...campaign,skillKitsAdded:true,roster:campaign.roster.map(withMissingSkillKits)};
}
