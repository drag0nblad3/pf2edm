import type {StoryChoiceRecord} from '../../types/pf2e';
import {isChoiceDecided} from '../storyChoices';
import type {CharacterSheet,ExplorationInlineDialogueOption} from '../../types/pf2e';
import {resolveDialogueCheck,resolveDialogueNarration} from '../campaignExploration';
import type {CheckPlace} from '../rules/exploration/courteousComeback';
import {canParticipate} from './challengeChecks';
import type {DieRoller} from '../rules/resolution/checks';

export interface InlineDialogueEntry {
 sceneId:string; markerId:string; speaker:string; question:string; pcName:string;
 text:string; isSecret?:boolean; gmDetail?:string;
}
export type InlineDialogueResults=Record<string,InlineDialogueEntry>;
export function inlineDialogueKey(sceneId:string,markerId:string,opt:ExplorationInlineDialogueOption,actor:Pick<CharacterSheet,'id'>){
 return JSON.stringify([sceneId,markerId,opt.id,opt.choice?.scope==='character'?actor.id:null]);
}
export function inlineDialogueActor(opt:ExplorationInlineDialogueOption,party:CharacterSheet[],selectedPcId:string){
 const eligible=party.filter(canParticipate);
 if(opt.skill||opt.checkAction||opt.isSecret||opt.dc!==undefined)return resolveDialogueCheck(opt,eligible,selectedPcId)?.actor;
 return selectedPcId==='auto'?eligible[0]:eligible.find(p=>p.id===selectedPcId);
}
export function resolveInlineDialogue(opt:ExplorationInlineDialogueOption,party:CharacterSheet[],selectedPcId:string,roll:DieRoller,place?:CheckPlace){
 const actor=inlineDialogueActor(opt,party,selectedPcId);
 if(!actor)return;
 const outcome=resolveDialogueNarration(opt,actor,party.filter(canParticipate),selectedPcId,roll,place);
 return outcome?{actor,...outcome}:undefined;
}

/** Filter already answered characters before the ordinary check resolver
 * picks its best speaker. A party-scoped question has only one result. */
export function inlineDialogueSpeakers(sceneId:string,markerId:string,opt:ExplorationInlineDialogueOption,party:CharacterSheet[],results:InlineDialogueResults,choices:StoryChoiceRecord[]){
 return party.filter(p=>canParticipate(p)&&!results[inlineDialogueKey(sceneId,markerId,opt,p)]&&(!opt.choice||!isChoiceDecided(opt.choice,choices,p.id)));
}
