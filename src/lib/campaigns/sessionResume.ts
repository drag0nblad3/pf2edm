import {portableCompiledIssue} from '../rules/integration/portableCompiledEffects';
import {complexHazardCheckpointIssue} from './complexHazardCampaign';
import {frozenCheckpointIssue} from './frozenCampaign';
import {nooseCheckpointIssue} from './nooseCampaign';
import type {CharacterSheet,SessionModule} from '../../types/pf2e';
import {pitCheckpointIssue} from './pitCampaign';
import {explorationCheckpointIssue} from './explorationAttempts';
import {restClockValid} from './chapterRecovery';
import {companionVitalityIssue} from './companionVitality';
import type {SavedSessionProgress} from './sessionProgress';

const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const strings=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(x=>typeof x==='string');
const nonnegative=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
/** Validate the expedition-owned envelope before mounting any autosaving UI.
 * Legacy checkpoints have no explicit partyIds: their HP map supplies identity.
 * Detailed spell, hazard and combat state remains with its specialized owner. */
export function sessionResumeIssue(saved:SavedSessionProgress,session:SessionModule,party:readonly CharacterSheet[]):string|undefined{
 if(!record(saved)||!Object.hasOwn(session.nodes,saved.currentNodeId))return 'Invalid saved scene';
 for(const key of ['visitedNodes','visitedLeadIds','sessionFlags','noticedSeeds','adjudicationNotes','askedOptionIds'] as const)
  if(!strings(saved[key]))return 'Invalid checkpoint field: '+key;
 if(!record(saved.partyHp)||!record(saved.partyFocus)||!record(saved.hotspotResults)||!record(saved.consumablesUsedByPc)||!Array.isArray(saved.lootFound)||!Array.isArray(saved.convTranscript))return 'Malformed expedition resources';
 const ids=party.map(p=>p.id),owners=new Set(ids),stored=saved.partyIds??Object.keys(saved.partyHp);
 if(!strings(stored)||stored.length!==ids.length||new Set(stored).size!==ids.length||stored.some(id=>!owners.has(id)))return 'Deployed party differs from the saved expedition';
 for(const p of party){
  const hp=saved.partyHp[p.id],focus=saved.partyFocus[p.id];
  if(!nonnegative(hp)||hp>p.maxHp||!nonnegative(focus)||focus>p.focusPointsMax)return 'Invalid saved vitality or focus: '+p.id;
  const conditions=saved.partyConditions?.[p.id];
  if(conditions!==undefined&&(!Array.isArray(conditions)||conditions.some(c=>!record(c)||typeof c.name!=='string')))return 'Invalid saved conditions: '+p.id;
  if(conditions?.some(c=>c.name==='Dead')&&hp!==0)return 'Dead character cannot have positive HP: '+p.id;
 }
 for(const key of ['partyHp','partyFocus','consumablesUsedByPc','purchasedConsumablesByPc','partyCasters','partyDaily','partyConditions','partyHeroPoints','partyShieldHp','partyShieldPatches'] as const){
  const value=saved[key];
  if(value!==undefined&&(!record(value)||Object.keys(value).some(id=>!owners.has(id))))return 'Unexpected resource owner: '+key;
 }
 if(saved.partyCompiledEffects!==undefined){const issue=portableCompiledIssue(saved.partyCompiledEffects,party);if(issue)return issue;}
 const explorationIssue=explorationCheckpointIssue(session,saved,ids);if(explorationIssue)return explorationIssue;
 const pitIssue=pitCheckpointIssue(session,saved,ids);if(pitIssue)return pitIssue;
 const frozenIssue=frozenCheckpointIssue(session,saved,ids);if(frozenIssue)return frozenIssue;
 const nooseIssue=nooseCheckpointIssue(session,saved,ids);if(nooseIssue)return nooseIssue;
 const complexIssue=complexHazardCheckpointIssue(session,saved,ids);if(complexIssue)return complexIssue;
 if(saved.partyCompanionHp!==undefined){const issue=companionVitalityIssue(party,saved.partyCompanionHp);if(issue)return issue;}
 if(saved.partyHeroPoints!==undefined&&Object.values(saved.partyHeroPoints).some(v=>!nonnegative(v)||v>3))return 'Invalid saved Hero Points';
 if(Object.values(saved.consumablesUsedByPc).some(v=>!strings(v)))return 'Malformed consumable expenditures';
 if(saved.goldPurseGp!==undefined&&(!Number.isFinite(saved.goldPurseGp)||saved.goldPurseGp<0))return 'Invalid saved purse';
 if(saved.restClock!==undefined&&(!restClockValid(saved.restClock)||(saved.restClock.awakeMinutesByPc&&(Object.keys(saved.restClock.awakeMinutesByPc).length!==ids.length||ids.some(id=>!Object.hasOwn(saved.restClock!.awakeMinutesByPc!,id))))))return 'Invalid saved recovery clock';
 if(!nonnegative(saved.timeSegmentsUsed)||typeof saved.convCompleted!=='boolean')return 'Invalid scene progression';
 return undefined;
}
