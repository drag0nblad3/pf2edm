import type {CampaignState,CharacterSheet,CompletedSessionRecord} from '../../types/pf2e';
import type {RestClock} from '../restTracking';
import {campaignElapsedSeconds} from './campaignElapsedTime';
import {portableCompiledIssue,transferPortableCompiledInventory,type PartyCompiledEffects} from '../rules/integration/portableCompiledEffects';

/** Completion is a game-time boundary, not an effect refresh. Use committed
 * history plus this chapter's elapsed time (before its subsequent downtime). */
function chronicleEnd(campaign:Pick<CampaignState,'completedSessions'>,record:CompletedSessionRecord):number|undefined{
 const start=campaignElapsedSeconds({completedSessions:campaign.completedSessions,activeSessionId:null});
 const elapsed=record.gameTime?.elapsedSeconds;
 if(start===undefined||elapsed===undefined||!Number.isSafeInteger(elapsed)||elapsed<0||!Number.isSafeInteger(start+elapsed))return;
 return start+elapsed;
}
export function settleChapterCompiledEffects(campaign:Pick<CampaignState,'completedSessions'>,record:CompletedSessionRecord):PartyCompiledEffects|undefined{
 const inventory=record.partyCompiledEffects;if(inventory===undefined)return;
 const party=record.partyIds.map(id=>({id}));
 const issue=portableCompiledIssue(inventory,party);if(issue)throw Error(issue);
 const now=chronicleEnd(campaign,record);
 // Legacy history cannot activate an absolute-time effect.
 if(now===undefined)return {};
 return transferPortableCompiledInventory(inventory,party,party,now);
}
export function chapterEntryCompiledEffects(campaign:Pick<CampaignState,'completedSessions'|'activeSessionId'>,sessionId:string,party:readonly Pick<CharacterSheet,'id'>[],clock:Pick<RestClock,'totalMinutes'>):PartyCompiledEffects{
 const prior=campaign.completedSessions.at(-1),inventory=prior?.partyCompiledEffects;
 if(!prior||inventory===undefined)return {};
 const sourceParty=prior.partyIds.map(id=>({id}));
 const issue=portableCompiledIssue(inventory,sourceParty);if(issue)throw Error(issue);
 const end=chronicleEnd({completedSessions:campaign.completedSessions.slice(0,-1)},prior);
 if(end===undefined)return {};
 if(Object.values(inventory).some(r=>r.settledAtSeconds!==end))throw Error('Invalid committed chapter effect clock');
 const now=campaignElapsedSeconds(campaign,{sessionId,clock});
 return transferPortableCompiledInventory(inventory,sourceParty,party,now);
}
