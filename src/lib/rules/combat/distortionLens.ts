import type {Combatant} from '../../../types/pf2e';
import {footprintCells,footprintCenter,footprintWidth,tileKey,type Footprint} from './gridGeometry';

/** A lens of warped space (Distortion Lens): a 5-foot burst its caster places within 30 feet. */
export interface LensPolicy {
 /** How much farther or shorter a ranged attack through it reaches. */readonly ft:number;
 /** Amped: it can't be moved, allies pass through it for free and it is difficult terrain for enemies. */readonly fixed?:true;
}
export const LENS_SIZE_FT=5,LENS_RANGE_FT=30;
export const validLens=(v:unknown):v is LensPolicy=>{
 if(typeof v!=='object'||v===null)return false;
 const l=v as Record<string,unknown>;
 return Object.keys(l).every(k=>k==='ft'||k==='fixed')&&Number.isSafeInteger(l.ft)&&Number(l.ft)>=10&&Number(l.ft)<=25&&Number(l.ft)%5===0&&(l.fixed===undefined||l.fixed===true);
};
type Zone=NonNullable<Combatant['temporaryTerrain']>[number];
const lenses=(state:readonly Combatant[])=>state.flatMap(owner=>(owner.temporaryTerrain??[]).flatMap(zone=>zone.lens?[{owner,zone,lens:zone.lens}]:[]));
type Sided=Footprint&Pick<Combatant,'side'>;
const allied=(a:Pick<Combatant,'side'>,b:Pick<Combatant,'side'>)=>(a.side==='enemy')===(b.side==='enemy');
const overlaps=(zone:Zone,at:Footprint)=>{const cells=new Set(footprintCells(at).map(c=>tileKey(c.x,c.y)));return zone.cells.some(c=>cells.has(tileKey(c.x,c.y)));};
/** Whether the straight line between two creatures' centers runs through the lens. */
function crosses(zone:Zone,from:Footprint,to:Footprint):boolean{
 const at=(p:Footprint)=>{const c=footprintCenter(p);return [c.x,c.y];},a=at(from),b=at(to);
 const low=[Math.min(...zone.cells.map(c=>c.x)),Math.min(...zone.cells.map(c=>c.y))],high=[Math.max(...zone.cells.map(c=>c.x))+1,Math.max(...zone.cells.map(c=>c.y))+1];
 let enter=0,leave=1;
 for(const i of [0,1]){
  const d=b[i]-a[i];
  if(!d){if(a[i]<=low[i]||a[i]>=high[i])return false;continue;}
  const s=(low[i]-a[i])/d,t=(high[i]-a[i])/d;
  enter=Math.max(enter,Math.min(s,t));leave=Math.min(leave,Math.max(s,t));
 }
 return enter<leave;
}
/** How many feet farther (or, below zero, nearer) a target counts for a ranged attack. The same
 * spell cast twice helps or hinders once. */
export function lensDistanceFt(state:readonly unknown[]|undefined,attacker:Sided,target:Footprint):number{
 let nearer=0,farther=0;
 for(const {owner,zone,lens} of lenses((state??[]) as readonly Combatant[])){
  const inside=overlaps(zone,attacker);
  if(allied(owner,attacker)){if(inside||crosses(zone,attacker,target))nearer=Math.max(nearer,lens.ft);}
  else if(!inside&&crosses(zone,attacker,target))farther=Math.max(farther,lens.ft);
 }
 return farther-nearer;
}
/** How far this spell reaches that target: a ranged spell attack is a ranged attack too. */
export const spellReachFt=(state:readonly unknown[],caster:Sided,target:Footprint,spell:{isSpellAttack?:boolean},rangeFt:number):number=>spell.isSpellAttack&&rangeFt>5?Math.max(0,rangeFt-lensDistanceFt(state,caster,target)):rangeFt;
export interface LensPassage {/** Squares that slow this creature. */readonly slow:ReadonlySet<string>;/** Squares it can cross for free, once in a move. */readonly free:ReadonlySet<string>}
/** What amped lenses do to this creature's movement. */
export function lensPassage(state:readonly Combatant[]|undefined,mover:Combatant):LensPassage|undefined{
 const fixed=lenses(state??[]).filter(l=>l.lens.fixed);
 if(!fixed.length)return;
 const keys=(zones:typeof fixed)=>new Set(zones.flatMap(l=>l.zone.cells.map(c=>tileKey(c.x,c.y))));
 return {slow:keys(fixed.filter(l=>!allied(l.owner,mover))),free:keys(footprintWidth(mover)===1?fixed.filter(l=>allied(l.owner,mover)):[])};
}
