import type {CampaignState,InfluenceScene,ChaseScene,InfiltrationScene} from '../../types/pf2e';
import {STARSTONE_CAMPAIGN_ID} from '../../data/campaigns/definitions';
import {actionMinutes} from './explorationTime';

type Challenge=InfluenceScene|ChaseScene|InfiltrationScene;
// Compatibility for active Starstone chapters saved before explicit XP fields.
const legacyMajor=new Set(['node-s3-dock-influence','node-s3-witness-hearing','node-s4-caravan-influence','node-s4-hound-chase','node-s5-baron-salon','node-s5-skiff-chase']);
const xp=(value:number|undefined,fallback:number)=>Number.isSafeInteger(value)&&value!>=0?value!:fallback;
export function challengeReward(campaign:Pick<CampaignState,'campaignDefinitionId'>,scene:Challenge,clean=false){
 const starstone=(campaign.campaignDefinitionId??STARSTONE_CAMPAIGN_ID)===STARSTONE_CAMPAIGN_ID;
 if(scene.type==='infiltration')return {id:'xp-infil-'+scene.id,xp:xp(clean?scene.cleanXpReward:scene.blownXpReward,clean?100:60),label:scene.title+' ('+(clean?'Clean Infiltration':'Cover Blown')+')',category:'accomplishment' as const};
 const amount=xp(scene.xpReward,starstone&&legacyMajor.has(scene.id)?80:30);
 return {id:starstone&&scene.id==='node-teahouse-influence'?'xp-lead-teahouse':'xp-'+scene.type+'-'+scene.id,xp:amount,label:scene.title,category:'accomplishment' as const};
}
export function challengeMinutes(scene:InfluenceScene|ChaseScene){
 return actionMinutes(scene.durationMinutes,scene.type==='influence'?30:10);
}
export function infiltrationMinutes(scene:InfiltrationScene,beat:number){
 const duration=actionMinutes(scene.beatMinutes,10);
 return Math.max(1,Number.isSafeInteger(beat)?beat:1)*duration;
}
