import type { AncestryReactionName, Combatant, DailyResources, DegreeOfSuccess, SaveKey, SkillKey } from '../types/pf2e';
import { hasAncestryFeat } from './ancestryFeats';
import { evaluateDegreeOfSuccess } from './pf2eRules';
import { deathThreshold } from './ancestryProgression';
export const DAILY_ANCESTRY_REACTIONS:readonly AncestryReactionName[]=['Orc Ferocity','Halfling Luck',"Cat's Luck"];
export function ancestryReactionReady(c:Pick<Combatant,'feats'|'reactionAvailable'|'defeated'|'conditions'|'daily'>,name:AncestryReactionName){
 return (name!=='Orc Ferocity'||c.reactionAvailable)&&!c.defeated&&!c.conditions.some(k=>['Unconscious','Dying','Paralyzed','Petrified','Confused','Stunned'].includes(k.name))&&hasAncestryFeat(c.feats,name)&&!(c.daily?.ancestryReactionsUsed??[]).includes(name);
}
export function spendAncestryReaction(daily:DailyResources|undefined,name:AncestryReactionName):DailyResources{
 return {...daily,ancestryReactionsUsed:[...new Set([...(daily?.ancestryReactionsUsed??[]),name])]};
}
export function canFerocity(c:Combatant,remainingDamage:number,isCrit:boolean){
 if(c.armedAncestryReaction!=='Orc Ferocity'||!ancestryReactionReady(c,'Orc Ferocity')||c.currentHp<=0||remainingDamage<c.currentHp||remainingDamage>=2*c.maxHp)return false;
 const value=(name:string)=>c.conditions.find(k=>k.name===name)?.value??0;
 return !c.conditions.some(k=>k.name==='Dying')&&(isCrit?2:1)+value('Wounded')<deathThreshold(value('Doomed'),c.feats,c.heritage);
}
const order:Record<DegreeOfSuccess,number>={criticalFailure:0,failure:1,success:2,criticalSuccess:3};
export function luckEligible(c:Combatant,kind:'skill'|'save',degree:DegreeOfSuccess,save?:SaveKey,skill?:SkillKey):AncestryReactionName|undefined{
 const name=c.armedAncestryReaction;
 if(order[degree]>1||!name||!ancestryReactionReady(c,name))return;
 if(name==='Halfling Luck')return name;
 if(name==="Cat's Luck"){
  const luckyBreak=hasAncestryFeat(c.feats,'Lucky Break');
  const expanded=luckyBreak||hasAncestryFeat(c.feats,'Expanded Luck');
  if(kind==='save'&&(save==='reflex'||(expanded&&(save==='fortitude'||save==='will'))))return name;
  if(kind==='skill'&&luckyBreak&&(skill==='acrobatics'||skill==='athletics'))return name;
 }
}
export function chooseLuckRoll(name:AncestryReactionName,first:number,second:number,mod:number,dc:number){
 const a=evaluateDegreeOfSuccess(first,first+mod,dc),b=evaluateDegreeOfSuccess(second,second+mod,dc);
 return name==="Cat's Luck"&&(order[a]>order[b]||(a===b&&first>second))?first:second;
}

/** Shared Luck spends the provider's existing Halfling Luck, not the target's. */
export function sharedLuckReady(provider:Combatant,target:Combatant,degree:DegreeOfSuccess,distanceFt:number){
 return provider.id!==target.id&&provider.side===target.side&&Number.isFinite(distanceFt)&&distanceFt>=0&&distanceFt<=30&&order[degree]<=1&&provider.armedAncestryReaction==='Halfling Luck'&&hasAncestryFeat(provider.feats,'Shared Luck')&&ancestryReactionReady(provider,'Halfling Luck');
}
