import type {Combatant,DailyResources,DegreeOfSuccess,ProficiencyRank,ConditionInstance} from '../types/pf2e';
import {ancestryKey} from './ancestryRules';
import {hasAncestryFeat} from './ancestryFeats';
import {lookupCompendiumSpell,normalizeRulesName} from './pf2eRulesCompendium';
export type DailyAncestryAction='Jinx'|'Fruit Leshy'|'Energized Font';
export type MagicDefense='Call on Ancient Blood'|'Orc Superstition';
export function hasDailyAncestryAction(heritage:string|undefined,action:DailyAncestryAction){
 const h=ancestryKey(heritage??'');return action==='Jinx'?h==='jinxed halfling':action==='Fruit Leshy'?h==='fruit leshy':false;
}
export function ancestryActionReady(heritage:string|undefined,daily:DailyResources|undefined,action:DailyAncestryAction){return hasDailyAncestryAction(heritage,action)&&!daily?.ancestryActionsUsed?.includes(action);}
export function spendAncestryAction(daily:DailyResources|undefined,action:DailyAncestryAction):DailyResources{return {...daily,ancestryActionsUsed:[...new Set([...(daily?.ancestryActionsUsed??[]),action])]};}
export function fruitHealingDice(level:number){return Math.max(1,Math.ceil(level/2));}
export function goblinSongLimit(rank:ProficiencyRank|number){return rank>=8?8:rank>=6?4:rank>=4?2:1;}
export function goblinSongOutcome(degree:DegreeOfSuccess,sourceId:string):ConditionInstance|undefined{
 if(degree==='success'||degree==='criticalSuccess')return {name:'Goblin Song',value:1,durationRounds:degree==='criticalSuccess'?10:1,sourceId,expiresOnId:sourceId,expiresAt:'start'};
 if(degree==='criticalFailure')return {name:'Goblin Song Immunity',durationRounds:600};
}
export function jinxOutcome(degree:DegreeOfSuccess,sourceId:string):ConditionInstance{
 if(degree==='failure'||degree==='criticalFailure')return {name:'Clumsy',value:degree==='criticalFailure'?2:1,durationRounds:10,sourceId};
 return {name:'Jinx Immunity',durationRounds:14400};
}
export function jinxDC(c:Pick<Combatant,'classDC'|'spellcasters'>){return Math.max(c.classDC??0,...(c.spellcasters??[]).map(s=>s.spellDC));}
export function magicDefenseOptions(c:Pick<Combatant,'heritage'|'feats'>):MagicDefense[]{
 const out:MagicDefense[]=[];
 if(ancestryKey(c.heritage??'')==='ancient blooded dwarf')out.push('Call on Ancient Blood');
 if(hasAncestryFeat(c.feats,'Orc Superstition'))out.push('Orc Superstition');
 return out;
}
export function magicDefenseReady(c:Pick<Combatant,'heritage'|'feats'|'reactionAvailable'|'defeated'|'conditions'|'armedMagicDefense'>,magical:boolean){
 return magical&&!!c.armedMagicDefense&&magicDefenseOptions(c).includes(c.armedMagicDefense)&&c.reactionAvailable&&!c.defeated&&!c.conditions.some(k=>['Unconscious','Dying','Paralyzed','Petrified','Confused','Stunned'].includes(k.name));
}
export const explicitMagicalTraits=(traits:readonly string[])=>traits.some(t=>['magical','arcane','divine','occult','primal'].includes(t.toLowerCase()));

/** Source names used by the native builder; do not mistake unrelated innate magic for Gnome magic. */
export function energizedFontPrerequisite(c:Pick<Combatant,'focusPointsMax'|'focusSpells'|'spellcasters'>){
 if(!(c.focusPointsMax??0))return false;
 const traditions=new Set((c.focusSpells??[]).flatMap(s=>['arcane','divine','occult','primal'].includes(s.tradition)?[s.tradition]:lookupCompendiumSpell(s.name)?.tr??[]));
 return (c.spellcasters??[]).some(sc=>sc.castingType==='innate'&&sc.spells.length>0&&['first world magic (innate)','fey-touched gnome (innate)','wellspring gnome (innate)'].includes(normalizeRulesName(sc.name))&&traditions.has(sc.tradition));
}
export function energizedFontReady(c:Pick<Combatant,'feats'|'focusPointsMax'|'focusPointsCurrent'|'focusSpells'|'spellcasters'|'daily'>){
 return hasAncestryFeat(c.feats,'Energized Font')&&energizedFontPrerequisite(c)&&(c.focusPointsCurrent??0)<(c.focusPointsMax??0)&&!c.daily?.ancestryActionsUsed?.includes('Energized Font');
}

export type AncestryStepReaction='Goblin Scuttle'|'Step Lively';
/** Distances come from the board's movement geometry; no inferred enemy size. */
export function ancestryStepReaction(reactor:Combatant,mover:Combatant,distanceFt:number):AncestryStepReaction|undefined{
 if(reactor.id===mover.id||reactor.defeated||mover.defeated||!reactor.reactionAvailable||!Number.isFinite(distanceFt)||distanceFt!==5||reactor.mountedOnId||reactor.mountedRiderId||reactor.conditions.some(c=>['Unconscious','Dying','Paralyzed','Petrified','Stunned','Confused','Prone','Immobilized','Grabbed','Restrained'].includes(c.name)))return;
 if(reactor.side===mover.side&&hasAncestryFeat(reactor.feats,'Goblin Scuttle'))return 'Goblin Scuttle';
 if(reactor.side!==mover.side&&['Large','Huge','Gargantuan'].includes(mover.size??'')&&hasAncestryFeat(reactor.feats,'Step Lively'))return 'Step Lively';
}
export function ancestryStepDestination(reaction:AncestryStepReaction,distanceToMover:number){
 return reaction==='Goblin Scuttle'||distanceToMover===5;
}
