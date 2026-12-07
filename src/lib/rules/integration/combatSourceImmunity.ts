import type {Combatant} from '../../../types/pf2e';
import type {StateChange,RuleSource} from '../core/contracts';
import {temporaryImmunityActivity,grantTemporaryImmunity,type ImmunityBinding} from '../effects/temporaryImmunity';
import type {DurationClockContext,EffectDuration} from '../effects/durations';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';

export const SOURCE_IMMUNITY_EFFECT='source.immunity';
export const GOBLIN_SONG_IMMUNITY='feats:QZb0Utg0WFPf2Qg0';
export const CRINGE_IMMUNITY='feats:WoKiYMCXV27szBdy';
const policies:ReadonlyMap<string,{seconds:number;ancestry:string;name:string}>=new Map([
 [GOBLIN_SONG_IMMUNITY,{seconds:3600,ancestry:'goblin',name:'Goblin Song'}],
 [CRINGE_IMMUNITY,{seconds:86400,ancestry:'kobold',name:'Cringe'}],
]);
const binding=(sourceId:string):ImmunityBinding=>({sourceId,scope:'same-caster'});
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
 if(!origin||!target||!ownsAncestryFeat(origin,p.ancestry,p.name))throw Error('Unbound immunity source or target');
 const clock=checkedClock({encounterId:d.encounterId,nowSeconds:d.nowSeconds as number|undefined});
 const expires=clock.nowSeconds===undefined?undefined:clock.nowSeconds+p.seconds;
 if(expires!==undefined&&!Number.isSafeInteger(expires))throw Error('Invalid immunity expiry');
 const duration:EffectDuration=expires===undefined?{kind:'encounter',encounterId:clock.encounterId}:{kind:'elapsed',expiresAtSeconds:expires};
 const sourceScopedEffects=grantTemporaryImmunity(target.sourceScopedEffects??[],binding(change.source.id),target.id,origin.id,duration,clock);
 return state.map(c=>c.id===target.id?{...c,sourceScopedEffects}:c);
}
