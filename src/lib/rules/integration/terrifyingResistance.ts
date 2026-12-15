import type {Combatant,DegreeOfSuccess,ConditionInstance} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {applyCombatConditionGrants} from './combatConditionGrants';

const source='feats:iDimfGmQHacwxeh2';
const duration=24*60*60;
const validTime=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const owns=(actor:Combatant)=>actor.side==='pc'&&ownsLowLevelSource(actor,source,2,'Skill')&&(effectiveCombatSkillRank(actor,'intimidation')??0)>=4;
function grant(c:ConditionInstance){
 return c.name==='Terrifying Resistance'&&c.sourceId===source&&typeof c.vsId==='string'&&!!c.vsId&&c.applicationId===source+':'+c.vsId&&c.value===1&&validTime(c.expiresAtSeconds)&&c.durationRounds===undefined;
}
/** Only a settled successful Demoralize produces this recipient-owned grant.
 * The board supplies the actual creature ID and the authoritative game clock. */
export function recordTerrifyingResistance(actor:Combatant,target:Combatant,degree:DegreeOfSuccess,nowSeconds:number|undefined):Combatant{
 if(!owns(actor)||target.side!=='enemy'||target.defeated||target.id===actor.id||!target.id||!['success','criticalSuccess'].includes(degree)||!validTime(nowSeconds)||!validTime(nowSeconds+duration))return actor;
 const c:ConditionInstance={name:'Terrifying Resistance',sourceId:source,vsId:target.id,applicationId:source+':'+target.id,value:1,expiresAtSeconds:nowSeconds+duration};
 return applyCombatConditionGrants({...actor,conditions:actor.conditions.filter(k=>!grant(k)||k.expiresAtSeconds!>nowSeconds)},[c],undefined,undefined,false,nowSeconds);
}
/** Actual spell saves only. No contribution to AC, nonspell ability saves,
 * ordinary save DCs or saves against a different source. */
export function terrifyingResistanceModifiers(actor:Combatant,casterId:string|undefined,nowSeconds:number|undefined):NumericModifier[]{
 if(!casterId||!validTime(nowSeconds)||!owns(actor))return [];
 return actor.conditions.some(c=>grant(c)&&c.vsId===casterId&&c.expiresAtSeconds!>nowSeconds&&c.expiresAtSeconds!-nowSeconds<=duration)?[{source,type:'circumstance',value:1}]:[];
}
