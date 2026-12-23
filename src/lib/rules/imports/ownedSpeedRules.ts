import type {NumericModifier} from '../resolution/modifiers';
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
 const speed=part==='land'?landFt:part==='floor(land/2)'||part==='round(land/2)'?Math.floor(landFt/2):undefined;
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
/** Feats whose status bonus to Speed has no other route. The sheet total of
 * an imported character may already hold it, so only a native one adds it. */
const speedBonuses=new Set([
 'feats:TGFbFyv0AUi5gAGO', // Monk Moves
 'feats:0Gao1ez4dGH6dIZ2', // Expeditious Advance
 'feats:dwL0Y0P2x4pn2cft', // Bellflower Tiller Dedication
 'feats:Wo0HNBh6CCgPN3Co', // Swift Sower
 'feats:Qc1ffiQRocCUD1JH', // Reinforced Skeleton
]);
export function ownedRuleSpeedModifiers(owner:SpeedOwner&{nativeArchetypeSpeedBaseline?:true},land:boolean):NumericModifier[]{
 const creature=owner.side==='enemy';
 if(!creature&&(!owner.sourceCharacterId||!owner.nativeArchetypeSpeedBaseline))return [];
 return ownedStandingRules(owner,'FlatModifier',{kind:'skill',statistic:'athletics',body:true}).flatMap(({rule,id,selectors,number})=>{
  // A creature's printed Speed already holds what it always has.
  if(creature?!Array.isArray(rule.predicate)||!rule.predicate.length||rule.type!=='status'&&rule.type!=='circumstance':!speedBonuses.has(id)||rule.type!=='status')return [];
  if(!selectors.some(s=>s==='all-speeds'||s==='speed'||land&&s==='land-speed'))return [];
  const value=number(rule.value);
  return value?[{source:id,type:rule.type as 'status'|'circumstance',value}]:[];
 });
}
