import type {Combatant,CombatEncounterData,GridTile,MapLightSource} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {combatWornLoreModifiers} from '../imports/wornLoreModifiers';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {loreIdentity} from '../exploration/skillTrainingFeats';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {combatTemporaryLores} from './temporaryMutagenSkills';
import {timedConsumableSkillModifiers} from './timedConsumableEffects';
import {warfareExpertiseInitiativeStatistic,warfareStatistics} from './commanderWarfareLore';

export const BATTLE_PLANNER='feats:qvLcZGsV0HP2O0CG',DUELING_ACUMEN='feats:Y2Tb87cd2P3WAa5j',DEVIL_YOU_KNOW='feats:DqPZCCbWzfMMGFI8';
const FEATS=['Skill','Archetype'];
/** A Lore that may take the place of Perception on the initiative roll. */
export interface LoreInitiative {
 readonly name:string;readonly lore:string;readonly base:number;readonly modifiers:readonly NumericModifier[];
 /** Rolled before the fight; its result may stand in for the initiative roll (fortune). */
 readonly planned?:true;
}
/** Lores that name the enemies a member of the Hellbreakers studied. */
export const DEVIL_YOU_KNOW_LORES=['devil','hellknight'] as const;
export const ownsDevilYouKnow=(actor:Combatant)=>ownsPublishedFeat(actor,DEVIL_YOU_KNOW,FEATS);
export function devilYouKnowLore(actor:Combatant,subject:string){
 const lores=combatTemporaryLores(actor).filter(l=>loreIdentity(l.name)===subject);
 return lores.length===1&&(lores[0].profRank??0)>=2&&Number.isSafeInteger(lores[0].modifier)?lores[0]:undefined;
}
function statistic(actor:Combatant,name:string,subject:string,planned?:true):LoreInitiative[]{
 const lore=subject==='warfare'?warfareStatistics(actor).sort((a,b)=>b.modifier-a.modifier)[0]:devilYouKnowLore(actor,subject);
 return lore?[{name,lore:lore.name,base:lore.modifier,modifiers:[...combatWornLoreModifiers(actor,loreIdentity(lore.name),lore),...timedConsumableSkillModifiers(actor.conditions,'lore','initiative')],...(planned?{planned}:{})}]:[];
}
const named=(c:Combatant,subject:string)=>[...c.traits??[],...c.recallLoreSubjects?.specific??[],...c.recallLoreSubjects?.unspecific??[]].some(t=>loreIdentity(t)===subject);
/** Every Lore this hero may roll for initiative against the creatures now in view.
 * `scouted`: somebody in the party Scouted, and nobody was ambushed, so number, place and kind of the foes are known. */
export function loreInitiatives(actor:Combatant,state:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,lights:MapLightSource[],scouted=false):LoreInitiative[]{
 if(actor.side!=='pc'||actor.masterCombatantId||actor.defeated||actor.currentHp<=0)return [];
 const foes=state.filter(c=>c.side==='enemy'&&!c.defeated&&c.currentHp>0&&!c.masterCombatantId);
 const seen=foes.filter(f=>!checkCreatureLine(actor,f,tiles).blocked&&getTargetVisibilityState(actor,f,encounter,tiles,lights,encounter.darknessZones??[]).state!=='hidden');
 const warfare=warfareExpertiseInitiativeStatistic(actor,state,encounter,tiles,lights);
 return [
  ...(warfare?[{name:'Warfare Expertise',...warfare}]:[]),
  ...(ownsDevilYouKnow(actor)?DEVIL_YOU_KNOW_LORES.flatMap(s=>seen.some(f=>named(f,s))?statistic(actor,'Devil You Know',s):[]):[]),
  ...(seen.length===1&&ownsPublishedFeat(actor,DUELING_ACUMEN,FEATS)?statistic(actor,'Dueling Acumen','dueling'):[]),
  ...(scouted&&foes.length&&ownsPublishedFeat(actor,BATTLE_PLANNER,FEATS)?statistic(actor,'Battle Planner','warfare',true):[]),
 ];
}
