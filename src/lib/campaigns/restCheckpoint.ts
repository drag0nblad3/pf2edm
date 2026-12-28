import type {CampaignState,CharacterSheet,SessionModule} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import {clearSessionProgress,loadSessionProgress,saveSessionProgress} from './sessionProgress';
import {challengeProgressKey,sessionProgressKey,SLOT_KEY,persistCampaignStore,type CampaignSlotStore} from './storageKeys';
import {replaceCampaignStorage} from './indexedSaveStorage';
import {challengeCheckpointValid} from './challengeCheckpoint';
import {sessionResumeIssue} from './sessionResume';
import {withMissingSkillKits} from './skillKitUpdate';
import {rewoundExpedition} from './itemDelivery';
import {validateRestrictedSpellCampaign} from '../rules/integration/restrictedSpellJournal';

type RestProgress=Omit<SavedSessionProgress,'restCheckpoint'>;
export interface RestCheckpoint {
 version:1;campaignId:string;sessionId:string;kind:'entry'|'long-rest';
 progress:RestProgress;party:CharacterSheet[];challenge?:unknown;
 /** Captured after the campaign's one-time kits were handed out. */
 skillKitsAdded?:true;
 /** What the party above had been handed already. */
 delivered?:string[];
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function restCheckpointIssue(value:unknown,campaign:CampaignState,session:SessionModule):string|undefined{
 if(!object(value)||value.version!==1||value.campaignId!==campaign.id||value.sessionId!==session.id||!['entry','long-rest'].includes(String(value.kind))||!object(value.progress)||!Array.isArray(value.party))return 'Invalid rest autosave identity';
 const checkpoint=value as unknown as RestCheckpoint,p=checkpoint.progress,party=checkpoint.party;
 if(Object.hasOwn(p,'restCheckpoint')||(p.schemaVersion??0)!==(session.schemaVersion??0)||!p.restClock||!Number.isSafeInteger(p.restClock.day)||p.restClock.day<1)return 'Invalid rest autosave version or clock';
 if(checkpoint.kind==='entry'&&p.currentNodeId!==session.startNodeId)return 'Invalid expedition entry autosave';
 const ids=campaign.activePartyIds;
 if(party.length!==ids.length||new Set(ids).size!==ids.length||new Set(party.map(pc=>pc?.id)).size!==ids.length||party.some(pc=>!pc||!ids.includes(pc.id)||!campaign.roster.some(current=>current.id===pc.id&&current.level===pc.level&&current.className===pc.className)||!Array.isArray(pc.spellcasters)||!Array.isArray(pc.consumables)||!Array.isArray(pc.equipment)||!Array.isArray(pc.feats)||!Array.isArray(pc.weapons)||!Array.isArray(pc.specials)||!object(pc.attributes)||!object(pc.skills)||!object(pc.saves)))return 'Rest autosave party differs from active expedition';
 const issue=sessionResumeIssue(p,session,party);if(issue)return issue;
 const node=session.nodes[p.currentNodeId];
 if(checkpoint.challenge!==undefined&&(!challengeProgressKey('parent',node)||!challengeCheckpointValid(node,checkpoint.challenge,p)))return 'Invalid rest autosave challenge';
 if(p.dailyPrep!==undefined&&p.dailyPrep!==null&&(!object(p.dailyPrep)||!Array.isArray(p.dailyPrep.summary)||p.dailyPrep.summary.some(s=>typeof s!=='string')))return 'Invalid rest autosave preparations';
 return undefined;
}
/** Immutable recovery anchor. Ordinary autosaves never replace it. Capture
 * the deployed roster too: daily prep and carried equipment can update it
 * before chapter settlement. A challenge child is retained only if present. */
export function captureRestCheckpoint(campaign:CampaignState,session:SessionModule,progress:RestProgress,party:CharacterSheet[],kind:RestCheckpoint['kind'],storage:Pick<Storage,'getItem'>):RestCheckpoint{
 const node=session.nodes[progress.currentNodeId],key=challengeProgressKey(sessionProgressKey(campaign.id,session.id),node);
 const raw=key?storage.getItem(key):null;
 const result:RestCheckpoint={version:1,campaignId:campaign.id,sessionId:session.id,kind,progress,party,...(campaign.skillKitsAdded?{skillKitsAdded:true as const}:{}),...(campaign.expedition?.sessionId===session.id?{delivered:campaign.expedition.deliveredIds}:{}),...(raw!==null?{challenge:JSON.parse(raw)}:{})};
 const issue=restCheckpointIssue(result,campaign,session);if(issue)throw Error(issue);
 return structuredClone(result);
}
/** Called inside the same durable storage transaction as the roster update.
 * Never retain child combat/challenge state from the discarded timeline. */
export function restoreRestCheckpoint(campaign:CampaignState,session:SessionModule,storage:Storage):CampaignState{
 if(campaign.activeSessionId!==session.id)throw Error('No active expedition to restore');
 const current=loadSessionProgress(campaign.id,session,storage),checkpoint=current?.restCheckpoint;
 if(!checkpoint)throw Error('No long-rest autosave is available. This expedition predates rest autosaves; explicitly restart to create an entry autosave.');
 const issue=restCheckpointIssue(checkpoint,campaign,session);if(issue)throw Error(issue);
 const byId=new Map(checkpoint.party.map(pc=>[pc.id,campaign.skillKitsAdded&&!checkpoint.skillKitsAdded?withMissingSkillKits(pc):pc]));
 const next=rewoundExpedition({...campaign,roster:campaign.roster.map(pc=>byId.get(pc.id)??pc)},checkpoint.delivered??[]);
 const checked=validateRestrictedSpellCampaign(next);if(!checked.ok)throw Error('Rest autosave roster rejected: '+checked.reason);
 clearSessionProgress(campaign.id,session.id,storage,true);
 saveSessionProgress(campaign.id,session,{...checkpoint.progress,restCheckpoint:checkpoint},storage);
 const child=challengeProgressKey(sessionProgressKey(campaign.id,session.id),session.nodes[checkpoint.progress.currentNodeId]);
 if(child&&checkpoint.challenge!==undefined)storage.setItem(child,JSON.stringify(checkpoint.challenge));
 return next;
}

export async function restoreExpeditionRest({store,campaign,session,busy,setSettling,onRestored}:{store:CampaignSlotStore;campaign:CampaignState;session:SessionModule|null;busy:{current:boolean};setSettling:(value:boolean)=>void;onRestored:(store:CampaignSlotStore)=>void}){
 if(busy.current||!session)return;
 busy.current=true;setSettling(true);
 try{
  let restored=store;
  await replaceCampaignStorage(draft=>{
   if(draft.getItem(SLOT_KEY)!==JSON.stringify(store))throw Error('Campaign changed during rest restore');
   const next=restoreRestCheckpoint(campaign,session,draft);
   restored={...store,campaigns:store.campaigns.map(c=>c.id===next.id?next:c)};
   persistCampaignStore(restored,draft);
  });
  onRestored(restored);
 }catch(error){window.alert('Rest autosave was not restored. The current checkpoint is retained. '+String(error));}
 finally{busy.current=false;setSettling(false);}
}
