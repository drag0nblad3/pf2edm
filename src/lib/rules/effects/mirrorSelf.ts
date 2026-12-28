import type {Combatant} from '../../../types/pf2e';
import type {EffectDuration} from './durations';
import {creatureDistanceFt} from '../combat/gridGeometry';

/** Mirror's Reflection: its user stands in two spaces at once. The user's own
 * position is the space it acts from; the other is kept here. Both trade places
 * whenever the user acts from the other one, so range, reach, cover and areas
 * need no second rule. */
export const MIRRORS_REFLECTION='actions:Mh4Vdg6gu8g8RAjh';
/** Outlives the reflection by one turn: until its user acts, it decides which image was real. */
const SETTLE=MIRRORS_REFLECTION+':settle';
interface Spot {x:number;y:number;zFt:number}
type Holder=Pick<Combatant,'id'>&Partial<Pick<Combatant,'sourceScopedEffects'|'defeated'>>&{conditions?:readonly {name:string}[]};
const spotOf=(c:Holder,sourceId:string):Spot|undefined=>{
 const option=c.sourceScopedEffects?.find(e=>e.ownerId===c.id&&e.sourceId===sourceId)?.option,at=option?.split(',').map(Number);
 return at?.length===3&&at.every(Number.isFinite)?{x:at[0],y:at[1],zFt:at[2]}:undefined;
};
/** The second space, while the reflection lasts. */
export function mirrorSpace(c:Holder):Spot|undefined{
 if(!c.sourceScopedEffects?.length||c.defeated||c.conditions?.some(k=>k.name==='Unconscious'))return;
 return spotOf(c,MIRRORS_REFLECTION);
}
/** Every body a creature has on the board, its own space first. */
export function bodiesOf<T extends Holder&{x:number;y:number;zFt?:number}>(c:T):T[]{
 const at=mirrorSpace(c);
 return at?[c,{...c,...at}]:[c];
}
/** After the reflection has ended: the space its user may still say it was in. */
export function mirrorSettleSpace(c:Holder):Spot|undefined{
 return mirrorSpace(c)?undefined:spotOf(c,SETTLE);
}
const withSpots=<T extends Combatant>(c:T,at:Spot|undefined,settle:Spot|undefined):T=>{
 const kept=(c.sourceScopedEffects??[]).filter(e=>e.sourceId!==MIRRORS_REFLECTION&&e.sourceId!==SETTLE);
 const row=(sourceId:string,p:Spot,duration:EffectDuration)=>{
  const option=[p.x,p.y,p.zFt].join(',');
  return {id:JSON.stringify([c.id,sourceId,c.id,option]),ownerId:c.id,sourceId,targetId:c.id,option,duration};
 };
 return {...c,sourceScopedEffects:[...kept,...(at?[row(MIRRORS_REFLECTION,at,{kind:'turns',actorId:c.id,boundary:'start',remaining:1})]:[]),
  ...(settle?[row(SETTLE,settle,{kind:'turns',actorId:c.id,boundary:'end',remaining:2})]:[])]};
};
export const reflectInto=<T extends Combatant>(c:T,at:Spot):T=>withSpots(c,at,at);
/** Voluntary movement ends the reflection; the user is where it moved. */
export const endReflection=<T extends Combatant>(c:T):T=>c.sourceScopedEffects?.some(e=>e.sourceId===MIRRORS_REFLECTION||e.sourceId===SETTLE)?withSpots(c,undefined,undefined):c;
/** Paying for an action settles which image was real. */
export const settleReflection=<T extends Combatant>(c:T):T=>mirrorSettleSpace(c)?endReflection(c):c;
/** Trade places: the user now acts from the other space. The clocks run on. */
export function actFromReflection<T extends Combatant>(c:T):T{
 const at=mirrorSpace(c);
 if(at){
  const option=[c.x,c.y,c.zFt].join(',');
  return {...c,...at,sourceScopedEffects:c.sourceScopedEffects!.map(e=>e.sourceId===MIRRORS_REFLECTION||e.sourceId===SETTLE?{...e,option,id:JSON.stringify([c.id,e.sourceId,c.id,option])}:e)};
 }
 const real=mirrorSettleSpace(c);
 return real?endReflection({...c,...real}):c;
}
/** Adept Benefit (Mirror) (L7 Thaumaturge, class-features:AEibGHmDzLiqGR0F):
 * when an enemy adjacent to one of your mirror spaces damages you while Mirror's Reflection
 * is active, shattering that image ends Mirror's Reflection (establishing the other space as
 * your real position) and deals min(2 + floor(level/2), incomingDamage) slashing damage to
 * all other creatures in a 5-foot emanation around the shattered space. */
export const MIRROR_ADEPT_ID='class-features:AEibGHmDzLiqGR0F';
export function ownsMirrorAdept(c:Pick<Combatant,'level'|'feats'>):boolean{
 return (c.level??0)>=7&&!!c.feats?.some(f=>f.publishedFeatSourceId===MIRROR_ADEPT_ID||f.name.trim().toLowerCase()==='adept benefit (mirror)');
}
export function mirrorShatterDamage(level:number,incomingDamage:number):number{
 return Math.min(2+Math.floor(Math.max(1,level)/2),Math.max(0,Math.floor(incomingDamage)));
}
const standingAt=(c:Combatant,at:Spot):Combatant=>({...c,...at,sourceScopedEffects:undefined});
/** Which of the two selves this enemy is next to. */
export function mirrorSelvesBeside(actor:Combatant,foe:Combatant):('self'|'reflection')[]{
 const at=mirrorSpace(actor);
 return !at?[]:([['self',{x:actor.x,y:actor.y,zFt:actor.zFt??0}],['reflection',at]] as const).filter(([,p])=>creatureDistanceFt(standingAt(actor,p),foe)<=5).map(([k])=>k);
}
/** Shatter the chosen mirror space ('self' = current position, 'reflection' = mirrorSpace).
 * Returns the updated combatants with Mirror's Reflection ended, the real position established,
 * and the list of creature IDs caught in the 5-foot emanation around the shattered space. */
export function planMirrorShatter(state:readonly Combatant[],actorId:string,shattered:'self'|'reflection',incomingDamage:number):{
 ok:true;damage:number;origin:Spot;targetIds:string[];updatedActor:Combatant;
}|{ok:false;reason:string}{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!ownsMirrorAdept(actor))return {ok:false,reason:'Adept Benefit (Mirror) required'};
 const other=mirrorSpace(actor);
 if(!other)return {ok:false,reason:"Mirror's Reflection is not active"};
 const damage=mirrorShatterDamage(actor.level,incomingDamage);
 if(damage<=0)return {ok:false,reason:'Triggering attack dealt no damage'};
 const origin:Spot=shattered==='self'?{x:actor.x,y:actor.y,zFt:actor.zFt??0}:other;
 const survivor:Spot=shattered==='self'?other:{x:actor.x,y:actor.y,zFt:actor.zFt??0};
 const targetIds=state.filter(c=>c.id!==actor.id&&!c.defeated&&!c.mergedFamiliar&&creatureDistanceFt(standingAt(actor,origin),c)<=5).map(c=>c.id);
 const updatedActor=endReflection({...actor,x:survivor.x,y:survivor.y,zFt:survivor.zFt});
 return {ok:true,damage,origin,targetIds,updatedActor};
}
