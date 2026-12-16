import type {CampaignState,CharacterSheet,CompletedSessionRecord} from '../../types/pf2e';
import type {RestClock} from '../restTracking';
import {campaignElapsedSeconds} from './campaignElapsedTime';
import {portableCompiledIssue,transferPortableCompiledInventory,portableRecipients,type PortablePartyMember,type PartyCompiledEffects} from '../rules/integration/portableCompiledEffects';

/** Completion is a game-time boundary, not an effect refresh. Use committed
 * history plus this chapter's elapsed time (before its subsequent downtime). */
function chronicleEnd(campaign:Pick<CampaignState,'completedSessions'>,record:CompletedSessionRecord):number|undefined{
 const start=campaignElapsedSeconds({completedSessions:campaign.completedSessions,activeSessionId:null});
 const elapsed=record.gameTime?.elapsedSeconds;
 if(start===undefined||elapsed===undefined||!Number.isSafeInteger(elapsed)||elapsed<0||!Number.isSafeInteger(start+elapsed))return;
 return start+elapsed;
}
export function settleChapterCompiledEffects(campaign:Pick<CampaignState,'completedSessions'|'roster'>,record:CompletedSessionRecord):PartyCompiledEffects|undefined{
 const inventory=record.partyCompiledEffects;if(inventory===undefined)return;
 const party=record.partyIds.map(id=>{const pc=campaign.roster.find(p=>p.id===id);if(!pc)throw Error('Missing chronicle recipient');return pc;});
 const issue=portableCompiledIssue(inventory,party);if(issue)throw Error(issue);
 const now=chronicleEnd(campaign,record);
 // Legacy history cannot activate an absolute-time effect.
 if(now===undefined)return {};
 return transferPortableCompiledInventory(inventory,party,party,now);
}
/** Record the identity of physical companions alongside the chronicle;
 * later rebuilds or changes to the roster cannot rewrite historical identity. */
export function chapterEffectCompanions(campaign:Pick<CampaignState,'roster'>,record:CompletedSessionRecord):Record<string,string[]>{
 return Object.fromEntries(record.partyIds.map(id=>[id,(campaign.roster.find(p=>p.id===id)?.companions??[]).map(c=>c.id)]));
}
function historicalParty(record:CompletedSessionRecord):PortablePartyMember[]{
 const companions=record.partyCompiledEffectCompanions??{};
 if(Object.keys(companions).some(id=>!record.partyIds.includes(id))||Object.values(companions).some(ids=>!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!id.trim())))throw Error('Invalid historical companion identities');
 return record.partyIds.map(id=>({id,companions:(companions[id]??[]).map(id=>({id}))}));
}
export function chapterEntryCompiledEffects(campaign:Pick<CampaignState,'completedSessions'|'activeSessionId'>,sessionId:string,party:readonly PortablePartyMember[],clock:Pick<RestClock,'totalMinutes'>):PartyCompiledEffects{
 const now=campaignElapsedSeconds(campaign,{sessionId,clock});
 if(now===undefined)return {};
 const remaining=new Set(portableRecipients(party).map(r=>r.key)),result:PartyCompiledEffects={};
 // The last deployed chronicle is authoritative for each recipient. A
 // chapter that did not deploy that recipient is not a termination event.
 for(let i=campaign.completedSessions.length-1;i>=0&&remaining.size;i--){
  const record=campaign.completedSessions[i],source=historicalParty(record);
  const covered=portableRecipients(source).filter(r=>remaining.has(r.key));
  if(!covered.length)continue;
  for(const r of covered)remaining.delete(r.key);
  const inventory=record.partyCompiledEffects;if(inventory===undefined)continue;
  const end=chronicleEnd({completedSessions:campaign.completedSessions.slice(0,i)},record);
  if(end===undefined)continue;
  const issue=portableCompiledIssue(inventory,source);if(issue)throw Error(issue);
  if(Object.values(inventory).some(r=>r.settledAtSeconds!==end))throw Error('Invalid committed chapter effect clock');
  const carried=transferPortableCompiledInventory(inventory,source,party,now);
  for(const {key} of covered)if(carried[key])result[key]=carried[key];
 }
 return result;
}
