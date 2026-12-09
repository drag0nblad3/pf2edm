import {hasIncapacitatingCondition,sessionSkillModifiers} from './campaigns/challengeChecks';
import {stackModifiers} from './rules/resolution/modifiers';
import {resolveCheck,evaluateCheckDegree,type DieRoller} from './rules/resolution/checks';
import {assuranceResult} from './rules/exploration/medicineFeats';
import {explorationSkillModifier} from './rules/exploration/untrainedImprovisation';
import {resolveContextualFeatCheck} from './rules/imports/runtimeModifiers';
import {loreAssuranceResult} from './rules/exploration/skillTrainingFeats';
import type { SqueezeProgress } from './rules/exploration/squeeze';
import type { CharacterSheet, ExplorationHotspot, ExplorationScene, OptionalPuzzle, DialogueOption } from '../types/pf2e';
export const normalizeLore = (name: string) => name.trim().toLowerCase().replace(/\s+lore$/, '').replace(/^lore[: ]+/, '');
export type ExplorationCheck = { actor: CharacterSheet; label: string; modifier: number; dc: number };
export const requiresExplorationCheck=(hotspot:ExplorationHotspot)=>!!(hotspot.skill||hotspot.alternateLore||hotspot.animalEmpathy||hotspot.isSecret||hotspot.checkAction);
/** Only the explicitly supported action/statistic pair is admitted. */
const validActionContext=(h:ExplorationHotspot)=>h.checkAction===undefined||
  (h.checkAction==='climb'&&h.skill==='athletics'&&!h.alternateLore&&!h.animalEmpathy&&!h.squeeze&&!h.utilitySpell);
const validDc=(dc:number|undefined):dc is number=>Number.isSafeInteger(dc)&&dc!>0;
/** The Ranger feat permits Diplomacy with animals, not arbitrary animal
 * control, hostile-combat pacification, or advanced conversation. */
export function hasRangerAnimalEmpathy(actor:CharacterSheet):boolean{
 return actor.className?.trim().toLowerCase()==='ranger'&&actor.level>=2&&
  actor.feats?.some(f=>f.category==='Class'&&f.level<=actor.level&&/^animal empathy(?: \(ranger\))?$/i.test(f.name.trim()))===true;
}
export function resolveExplorationCheck(hotspot: ExplorationHotspot, party: CharacterSheet[], selectedPcId: string): ExplorationCheck | undefined {
  if(!validActionContext(hotspot))return undefined;
  const actors = selectedPcId === 'auto' ? party : party.filter(pc => pc.id === selectedPcId);
  const checks: ExplorationCheck[] = [];
  for (const actor of actors) {
    if(actor.currentHp<=0||hasIncapacitatingCondition(actor))continue;
    if(hotspot.animalEmpathy){
      const context=hotspot.animalEmpathy;
      if(hasRangerAnimalEmpathy(actor)&&hotspot.skill==='diplomacy'&&!!actor.skills?.diplomacy&&validDc(hotspot.dc)&&
        Number.isFinite(context.minutes)&&context.minutes>=1&&['make-impression','simple-request'].includes(context.action))
        checks.push({actor,label:'Diplomacy · Animal Empathy',modifier:explorationSkillModifier(actor,'diplomacy')+stackModifiers(sessionSkillModifiers(actor,'diplomacy')).total,dc:hotspot.dc!});
      continue; // Lore and unqualified Diplomacy cannot bypass the permission.
    }
    if (hotspot.skill && actor.skills?.[hotspot.skill] && validDc(hotspot.dc)) {
      const base=explorationSkillModifier(actor,hotspot.skill);
      if(Number.isSafeInteger(base)){
        const modifiers=sessionSkillModifiers(actor,hotspot.skill);
        const modifier=hotspot.checkAction?resolveContextualFeatCheck(actor,hotspot.checkAction,hotspot.skill,base,modifiers).total:base+stackModifiers(modifiers).total;
        checks.push({actor,label:hotspot.checkAction?'Athletics · Climb':hotspot.skill,modifier,dc:hotspot.dc});
      }
    }
    if (hotspot.alternateLore&&validDc(hotspot.alternateLore.dc)) for (const lore of actor.lores ?? []) {
      if (lore.profRank > 0 && Number.isSafeInteger(lore.modifier)&&hotspot.alternateLore.names.some(name => normalizeLore(name) === normalizeLore(lore.name))) checks.push({ actor, label: lore.name.toLowerCase().endsWith('lore') ? lore.name : lore.name + ' Lore', modifier: lore.modifier+stackModifiers(sessionSkillModifiers(actor,'lore')).total, dc: hotspot.alternateLore.dc });
    }
  }
  return checks.sort((a,b) => hotspot.isSecret?b.modifier-a.modifier:(b.modifier-b.dc)-(a.modifier-a.dc))[0];
}
/** Fixed-result choices include eligible alternate Lore. Secret checks
 * select a candidate without consulting hidden DCs, preventing the choice
 * label from leaking which actor would succeed. */
export function resolveExplorationAssurance(hotspot:ExplorationHotspot,party:CharacterSheet[],selectedPcId:string){
 if(!validActionContext(hotspot)||hotspot.utilitySpell||hotspot.squeeze||hotspot.animalEmpathy)return undefined; // special permission path requires explicit reviewed fixed-check support
 const checks:Array<ExplorationCheck&{fixedTotal:number}>=[];
 for(const actor of party){
   if(selectedPcId!=='auto'&&actor.id!==selectedPcId||actor.currentHp<=0||hasIncapacitatingCondition(actor))continue;
   if(hotspot.skill&&validDc(hotspot.dc)){
     const fixedTotal=assuranceResult(actor,hotspot.skill,actor.level,actor.skills?.[hotspot.skill]?.profRank??0);
     if(fixedTotal!==undefined)checks.push({actor,label:hotspot.skill,modifier:0,dc:hotspot.dc,fixedTotal});
   }
   if(hotspot.alternateLore&&validDc(hotspot.alternateLore.dc))for(const lore of actor.lores??[]){
     if(!hotspot.alternateLore.names.some(n=>normalizeLore(n)===normalizeLore(lore.name)))continue;
     const fixedTotal=loreAssuranceResult(actor,lore.name);
     if(fixedTotal!==undefined)checks.push({actor,label:/ lore$/i.test(lore.name)?lore.name:lore.name+' Lore',modifier:0,dc:hotspot.alternateLore.dc,fixedTotal});
   }
 }
 return checks.sort((a,b)=>hotspot.isSecret?b.fixedTotal-a.fixedTotal:(b.fixedTotal-b.dc)-(a.fixedTotal-a.dc))[0];
}
/** Shared authored outcome resolution. An absent check never turns an
 * actual skill gate into an automatic success. Secret presentation receives
 * narrative separately from GM-only numerical details. */
export function resolveExplorationAttempt(hotspot:ExplorationHotspot,check:ExplorationCheck|undefined,roll:DieRoller,fixedTotal?:number){
 if(!validActionContext(hotspot)||hotspot.utilitySpell||hotspot.squeeze)return undefined;
 if(!check){
   if(requiresExplorationCheck(hotspot)||fixedTotal!==undefined)return undefined;
   return {succeeded:true,narrative:hotspot.outcomes.success,check:undefined};
 }
 if(check.actor.currentHp<=0||hasIncapacitatingCondition(check.actor)||!validDc(check.dc)||!Number.isSafeInteger(check.modifier))return undefined;
 if(fixedTotal!==undefined&&!Number.isSafeInteger(fixedTotal))return undefined;
 const result=fixedTotal===undefined?resolveCheck({baseModifier:check.modifier,dc:check.dc},roll):{natural:10,total:fixedTotal,degree:evaluateCheckDegree(10,fixedTotal,check.dc)};
 const succeeded=result.degree==='success'||result.degree==='criticalSuccess';
 const narrative=result.degree==='criticalSuccess'?(hotspot.outcomes.criticalSuccess??hotspot.outcomes.success):
  result.degree==='success'?hotspot.outcomes.success:
  result.degree==='criticalFailure'?(hotspot.outcomes.criticalFailure??hotspot.outcomes.failure??'The investigation reveals nothing conclusive.'):
  (hotspot.outcomes.failure??'The investigation reveals nothing conclusive.');
 return {succeeded,narrative,check:{natural:result.natural,total:result.total,degree:result.degree,modifier:check.modifier,dc:check.dc}};
}
export const APPROACH_UNAVAILABLE = 'Unavailable: the party already committed to another approach.';
export function hotspotAttempted(results: Record<string,string>, id: string) { return Boolean(results[id] && results[id] !== APPROACH_UNAVAILABLE); }
export function explorationLock(scene: ExplorationScene, results: Record<string,string>, squeezeProgress:Record<string,SqueezeProgress>={}) {
  if(scene.hotspots.some(h=>squeezeProgress[h.id]?.stuck))return 'Free the stuck Pathfinder before leaving this scene.';
  const resolved = scene.hotspots.filter(h => hotspotAttempted(results,h.id)).length;
  const missingGroups = (scene.requiredAttemptGroups ?? []).filter(group => !scene.hotspots.some(h => h.exclusiveGroup === group && hotspotAttempted(results,h.id)));
  if (missingGroups.length || resolved < (scene.minHotspotsRequired ?? 0)) return scene.minHotspotsHint ?? 'Complete the required investigations before continuing.';
  return null;
}
export function commitHotspotResult(scene: ExplorationScene, results: Record<string,string>, hotspot: ExplorationHotspot, result: string) {
  if(!scene.hotspots.some(h=>h.id===hotspot.id)||results[hotspot.id]||hotspot.exclusiveGroup&&scene.hotspots.some(h=>h.id!==hotspot.id&&h.exclusiveGroup===hotspot.exclusiveGroup&&hotspotAttempted(results,h.id)))return results;
  const next = {...results,[hotspot.id]:result};
  if (hotspot.exclusiveGroup) for (const other of scene.hotspots) if (other.id !== hotspot.id && other.exclusiveGroup === hotspot.exclusiveGroup && !next[other.id]) next[other.id] = APPROACH_UNAVAILABLE;
  return next;
}

/** Puzzle bypasses are ordinary authored skill checks, not a separate dice
 * engine. Keep the authored DC and one-attempt policy in the puzzle owner. */
export function puzzleBypassHotspot(puzzle:OptionalPuzzle):ExplorationHotspot|undefined{
 if(!puzzle.bypassSkill||!validDc(puzzle.bypassDc))return undefined;
 return {id:puzzle.id,label:puzzle.title,description:puzzle.prompt,skill:puzzle.bypassSkill,dc:puzzle.bypassDc,
  outcomes:{success:puzzle.solveNarration,failure:puzzle.failNarration}};
}
export function puzzleBypassChoices(puzzle:OptionalPuzzle,party:CharacterSheet[]){
 const hotspot=puzzleBypassHotspot(puzzle);
 return hotspot?{rolled:resolveExplorationCheck(hotspot,party,'auto'),fixed:resolveExplorationAssurance(hotspot,party,'auto')}:{};
}
export function resolvePuzzleBypass(puzzle:OptionalPuzzle,party:CharacterSheet[],roll:DieRoller,useAssurance=false){
 const hotspot=puzzleBypassHotspot(puzzle);
 if(!hotspot)return undefined;
 const chosen=useAssurance?resolveExplorationAssurance(hotspot,party,'auto'):resolveExplorationCheck(hotspot,party,'auto');
 if(!chosen)return undefined;
 const result=resolveExplorationAttempt(hotspot,chosen,roll,'fixedTotal' in chosen?chosen.fixedTotal as number:undefined);
 return result?.check?{actor:chosen.actor,check:result.check}:undefined;
}

/** Dialogue skill checks use the same owned proficiency and check degree
 * logic as exploration. Background ties remain narrative, not a bonus. */
export function dialogueCheckHotspot(opt:DialogueOption):ExplorationHotspot{
 return {id:opt.id,label:opt.label,description:opt.label,skill:opt.skill,dc:opt.dc,isSecret:opt.isSecret,outcomes:opt.outcomes};
}
export function resolveDialogueCheck(opt:DialogueOption,party:CharacterSheet[],selectedPcId:string){
 return resolveExplorationCheck(dialogueCheckHotspot(opt),party,selectedPcId);
}
export function resolveDialogueAttempt(opt:DialogueOption,party:CharacterSheet[],selectedPcId:string,roll:DieRoller){
 const hotspot=dialogueCheckHotspot(opt);
 if(!opt.skill||!validDc(opt.dc))return undefined;
 const check=resolveExplorationCheck(hotspot,party,selectedPcId);
 if(!check)return undefined;
 const attempt=resolveExplorationAttempt(hotspot,check,roll);
 return attempt?.check?{actor:check.actor,...attempt,check:attempt.check}:undefined;
}

import {formatSecretRollText,degreeLabel} from './pf2eRules';
export function resolveDialogueNarration(opt:DialogueOption,actor:CharacterSheet,party:CharacterSheet[],selectedPcId:string,roll:DieRoller){
    let text = opt.outcomes.success;
    let succeeded = true;
    const secret = Boolean(opt.isSecret);
    let gmDetail: string | undefined;

    if (opt.skill || opt.isSecret || opt.dc!==undefined) {
      const attempt=resolveDialogueAttempt(opt,party,selectedPcId,roll);
      if(!attempt||attempt.actor.id!==actor.id)return;
      const check=attempt.check;
      succeeded=attempt.succeeded;
      text=attempt.narrative;
      if(secret)gmDetail=`${actor.name} · ${opt.skill}: ${formatSecretRollText(check)}${check.degree==='criticalFailure'?' (impression may be misleading)':''}`;
      else text=`[${actor.name}: ${opt.skill} ${check.total} vs DC ${check.dc} → ${degreeLabel(check.degree)}] ${text}`;
    }

 return {text,succeeded,secret,gmDetail};
}
