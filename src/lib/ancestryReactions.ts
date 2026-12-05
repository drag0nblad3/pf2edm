import type {Combatant,DailyResources,DegreeOfSuccess,SaveKey,SkillKey} from '../types/pf2e';
import {hasNativeAncestryFeat} from './ancestryFeatEffects';
import {dyingAfterDamage} from './rules/integration/dyingState';
import {matchesAncestryFeat} from './ancestryFeatSlots';
export type AncestryLuckName='Halfling Luck'|"Cat's Luck";
export type AncestryDailyUse=AncestryLuckName|'Orc Ferocity';
export type LuckContext={kind:'skill';skill:SkillKey}|{kind:'save';save:SaveKey};
const failed=(d:DegreeOfSuccess)=>d==='failure'||d==='criticalFailure';
const order:Record<DegreeOfSuccess,number>={criticalFailure:0,failure:1,success:2,criticalSuccess:3};
export function ownsAncestryAbility(actor:Combatant,name:AncestryDailyUse):boolean{
 const trait=name==='Halfling Luck'?'halfling':name==="Cat's Luck"?'catfolk':'orc';
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.id==='comb-pc-'+actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage)&&hasNativeAncestryFeat(actor.feats??[],name);
}
export function ancestryLuckOptions(actor:Combatant,context:LuckContext|undefined,degree:DegreeOfSuccess,fortune=false):AncestryLuckName[]{
 if(!context||fortune||!failed(degree)||actor.defeated||actor.conditions.some(c=>['Unconscious','Dying','Paralyzed','Petrified','Confused','Stunned'].includes(c.name)))return [];
 const ready=(n:AncestryLuckName)=>ownsAncestryAbility(actor,n)&&!(actor.daily?.ancestryUses??[]).includes(n);
 const out:AncestryLuckName[]=[];
 if(ready('Halfling Luck'))out.push('Halfling Luck');
 if(ready("Cat's Luck")&&context.kind==='save'&&context.save==='reflex')out.push("Cat's Luck");
 return out;
}
export function spendAncestryDailyUse(daily:DailyResources|undefined,name:AncestryDailyUse):DailyResources{
 return {...daily,ancestryUses:[...new Set([...(daily?.ancestryUses??[]),name])]};
}
export function selectAncestryLuckRoll(name:AncestryLuckName,first:number,second:number,degreeOf:(natural:number)=>DegreeOfSuccess):number{
 if(name==='Halfling Luck')return second;
 const a=order[degreeOf(first)],b=order[degreeOf(second)];
 return a>b||a===b&&first>second?first:second;
}

/** Damage must already include IWR, and temporary HP absorbs it first.
 * A lethal threshold (including Doomed/Wounded) never offers Ferocity. */
export function orcFerocityEligible(actor:Combatant,damage:number,critical:boolean,nonlethal=false):boolean{
 return ownsAncestryAbility(actor,'Orc Ferocity')&&actor.reactionAvailable&&!actor.defeated&&actor.currentHp>0&&
  !actor.daily?.ancestryUses?.includes('Orc Ferocity')&&!actor.conditions.some(c=>['Unconscious','Dying','Paralyzed','Petrified','Confused','Stunned'].includes(c.name))&&
  Number.isFinite(damage)&&damage>=actor.currentHp+actor.tempHp&&damage<actor.maxHp*2&&
  (nonlethal||!dyingAfterDamage(actor,critical).dead);
}
