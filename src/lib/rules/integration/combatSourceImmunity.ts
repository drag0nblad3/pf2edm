import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {verifiedOwnedRecord} from '../imports/ownedRuleAdmission';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {adoptedFeatAccess} from '../../generalAncestryAccess';
import type {Combatant} from '../../../types/pf2e';
import type {StateChange,RuleSource} from '../core/contracts';
import {temporaryImmunityActivity,grantTemporaryImmunity,type ImmunityBinding} from '../effects/temporaryImmunity';
import type {DurationClockContext,EffectDuration} from '../effects/durations';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';

export const SOURCE_IMMUNITY_EFFECT='source.immunity';
export const COMBAT_ASSESSMENT_IMMUNITY='feats:5FyvwI24mnROzh61';
export const GOBLIN_SONG_IMMUNITY='feats:QZb0Utg0WFPf2Qg0';
export const CRINGE_IMMUNITY='feats:WoKiYMCXV27szBdy';
export const WARPED_REFLECTION_IMMUNITY='feats:yaoekizcgPIlqVcC';
export const SQUAWK_IMMUNITY='feats:CCmiEmS7ZgyQUfhn';
export const SUDDEN_TERROR_IMMUNITY='feats:tXn6fJO3Q2dAvCZC';
export const DANCE_OF_THE_MOUSEDEER_IMMUNITY='feats:1sojLNzisrsw0dhW';
export const PEARL_DRAGONET_BREATH_IMMUNITY='feats:RaqjaXp2miOq4Bis';
import {ALARM_IMMUNITY,EMPATHETIC_PLEA_IMMUNITY,REASSURING_PRESENCE,THINK_TWICE_IMMUNITY} from './socialSkillSourceIds';
export {ALARM_IMMUNITY,EMPATHETIC_PLEA_IMMUNITY,REASSURING_PRESENCE} from './socialSkillSourceIds';
const policies:ReadonlyMap<string,{seconds:number;ancestry?:string;name:string;scope?:ImmunityBinding['scope']}>=new Map([
 [COMBAT_ASSESSMENT_IMMUNITY,{seconds:86400,name:'Combat Assessment',scope:'all-casters'}],
 [GOBLIN_SONG_IMMUNITY,{seconds:3600,ancestry:'goblin',name:'Goblin Song'}],
 [CRINGE_IMMUNITY,{seconds:86400,ancestry:'kobold',name:'Cringe'}],
 [WARPED_REFLECTION_IMMUNITY,{seconds:86400,ancestry:'reflection',name:'Warped Reflection'}],
 [EMPATHETIC_PLEA_IMMUNITY,{seconds:86400,ancestry:'gnome',name:'Empathetic Plea'}],
 [SQUAWK_IMMUNITY,{seconds:86400,ancestry:'tengu',name:'Squawk!'}],
 ['feats:ByqxxJkJiNFtjghh',{seconds:86400,ancestry:'orc',name:'Mask of Pain'}],
 [REASSURING_PRESENCE,{seconds:3600,ancestry:'anadi',name:'Reassuring Presence'}],
 [SUDDEN_TERROR_IMMUNITY,{seconds:86400,ancestry:'poppet',name:'Sudden Terror'}],
 [DANCE_OF_THE_MOUSEDEER_IMMUNITY,{seconds:86400,ancestry:'wayang',name:'Dance of the Mousedeer'}],
 [PEARL_DRAGONET_BREATH_IMMUNITY,{seconds:3600,ancestry:'dragonet',name:'Dragonet Breath'}],
 [THINK_TWICE_IMMUNITY,{seconds:86400,name:'Think Twice'}],
 ['feats:hkSuxXOc9qBleJbd',{seconds:86400,name:'Disturbing Knowledge',scope:'all-casters'}],
 ['feats:7LB00jkh6JaJr3vS',{seconds:3600,name:'Fascinating Performance'}],
 [ALARM_IMMUNITY,{seconds:3600,name:'No Cause for Alarm',scope:'all-casters'}],
]);
/** Preserve acquisition prerequisites; use pinned identity rather than names. */
export function ownsSourceImmunity(actor:Combatant,sourceId:string):boolean{
 const policy=policies.get(sourceId);
 if(sourceId===COMBAT_ASSESSMENT_IMMUNITY)return ownsPublishedFeat(actor,sourceId)||['fighter','commander'].some(className=>ownsReviewedClassFeat(actor,{source:sourceId,name:'Combat Assessment',className,level:1},true));
 if(sourceId==='feats:hkSuxXOc9qBleJbd')return actor.side==='pc'&&ownsLowLevelSource(actor,sourceId,7,'Skill')&&(effectiveCombatSkillRank(actor,'occultism')??0)>=6;
 if(sourceId==='feats:7LB00jkh6JaJr3vS')return actor.side==='pc'&&ownsLowLevelSource(actor,sourceId,1,'Skill')&&(effectiveCombatSkillRank(actor,'performance')??0)>=2;
 if(sourceId===ALARM_IMMUNITY)return actor.side==='pc'&&ownsLowLevelSource(actor,sourceId,1,'Skill')&&(effectiveCombatSkillRank(actor,'diplomacy')??0)>=2;
 if(sourceId===THINK_TWICE_IMMUNITY)return actor.side==='pc'&&!!actor.feats?.some(f=>{const found=verifiedOwnedRecord(actor,f);return !!found&&!('code' in found)&&found.id===sourceId;});
 return !!policy?.ancestry&&actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&(matchesAncestryFeat([policy.ancestry],actor.playerAncestry,actor.playerHeritage)||adoptedFeatAccess(actor.feats??[],actor.level,sourceId,[policy.ancestry]))&&
  !!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.level<=actor.level&&
   (f.sourceLink?f.sourceLink.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&
     f.sourceLink.documentId===sourceId&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===sourceId):
    f.publishedFeatSourceId?f.publishedFeatSourceId===sourceId:f.id===sourceId||'feats:'+f.id===sourceId));
}
const binding=(sourceId:string):ImmunityBinding=>({sourceId,scope:policies.get(sourceId)?.scope??'same-caster'});
/** Unknown clock or malformed matching record cannot authorize repeat exposure. */
export function sourceImmunityBlocks(target:Combatant,sourceId:string,originId:string,clock?:DurationClockContext):boolean{
 return temporaryImmunityActivity(target.sourceScopedEffects??[],binding(sourceId),target.id,originId,clock)!==false;
}
export function combatImmunityClock(g:{encounter:{id:string};nowSeconds?:number}):DurationClockContext{
 return {encounterId:g.encounter.id,...(g.nowSeconds!==undefined?{nowSeconds:g.nowSeconds}:{})};
}
type Clock={encounterId:string;nowSeconds?:number};
function checkedClock(clock:DurationClockContext):Clock{
 if(typeof clock.encounterId!=='string'||!clock.encounterId.trim()||
   clock.nowSeconds!==undefined&&(!Number.isSafeInteger(clock.nowSeconds)||clock.nowSeconds<0))throw Error('Invalid immunity clock');
 return {encounterId:clock.encounterId,...(clock.nowSeconds!==undefined?{nowSeconds:clock.nowSeconds}:{})};
}
export function sourceImmunityChange(id:string,source:RuleSource,originId:string,targetId:string,clock:DurationClockContext):StateChange{
 return {id,type:SOURCE_IMMUNITY_EFFECT,source,entityId:targetId,data:{originId,...checkedClock(clock)}};
}
/** Both ordinary actions and reaction children use the same recipient-owned
 * lifetime store. The source policy supplies lifetime, never request
 * choices. Without an absolute clock retain only encounter semantics. */
export function applySourceImmunity(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,p=policies.get(change.source.id);
 if(change.type!==SOURCE_IMMUNITY_EFFECT||!p||change.source.kind!=='feat'||change.source.name!==p.name||
  Object.keys(d).length!==(d.nowSeconds===undefined?2:3)||typeof d.originId!=='string'||
  d.originId===change.entityId||typeof d.encounterId!=='string'||
  d.nowSeconds!==undefined&&typeof d.nowSeconds!=='number')throw Error('Invalid source immunity receipt');
 const origin=state.find(c=>c.id===d.originId),target=state.find(c=>c.id===change.entityId);
 if(!origin||!target||!ownsSourceImmunity(origin,change.source.id))throw Error('Unbound immunity source or target');
 const clock=checkedClock({encounterId:d.encounterId,nowSeconds:d.nowSeconds as number|undefined});
 const expires=clock.nowSeconds===undefined?undefined:clock.nowSeconds+p.seconds;
 if(expires!==undefined&&!Number.isSafeInteger(expires))throw Error('Invalid immunity expiry');
 const duration:EffectDuration=expires===undefined?{kind:'encounter',encounterId:clock.encounterId}:{kind:'elapsed',expiresAtSeconds:expires};
 const sourceScopedEffects=grantTemporaryImmunity(target.sourceScopedEffects??[],binding(change.source.id),target.id,origin.id,duration,clock);
 return state.map(c=>c.id===target.id?{...c,sourceScopedEffects}:c);
}
