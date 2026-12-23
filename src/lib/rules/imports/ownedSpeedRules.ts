import {ownedStandingRules,type OwnedCheckOwner} from './ownedCheckRules';

export type OwnedSpeedKind='burrow'|'climb'|'fly'|'swim';
type SpeedOwner=OwnedCheckOwner&{speedFt?:number;sourceCharacterId?:string;battleForm?:object};

/** A published Speed: a number, or a plain function of the land Speed. One
 * source spells the land path with a stray zero. Anything else is unknown. */
function publishedSpeed(value:unknown,landFt:number|undefined):number|undefined{
 if(typeof value==='number')return Number.isSafeInteger(value)&&value>0?value:undefined;
 if(typeof value!=='string')return undefined;
 const text=value.replace(/\s+/g,'').replace(/@actor\.system\.movement\.speeds\.land\.value0?/g,'land');
 const [,atLeast,part]=/^max\((\d+),(.+)\)$/.exec(text)??[,'0',text];
 if(landFt===undefined||!Number.isSafeInteger(landFt)||landFt<0)return undefined;
 const speed=part==='land'?landFt:part==='floor(land/2)'?Math.floor(landFt/2):undefined;
 return speed===undefined?undefined:Math.max(Number(atLeast),speed)||undefined;
}
/** The fastest permanent Speed of this kind that the character's own feats
 * publish. A rule for a shape, form or terrain nobody states stays silent. */
export function ownedRuleSpeed(owner:SpeedOwner,kind:OwnedSpeedKind):number|undefined{
 // A battle form has only the Speeds it lists.
 if(!owner.sourceCharacterId||owner.battleForm)return undefined;
 const speeds=ownedStandingRules(owner,'BaseSpeed').flatMap(({rule,selectors})=>
  selectors.some(s=>s===kind||s===kind+'-speed')?publishedSpeed(rule.value,owner.speedFt)??[]:[]);
 return speeds.length?Math.max(...speeds):undefined;
}
