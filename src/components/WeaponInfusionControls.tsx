import type {Combatant} from '../types/pf2e';
import {infusionDamageTypes,infusionShapes,ownsWeaponInfusion,type WeaponInfusion} from '../lib/rules/integration/weaponInfusion';

/** Weapon Infusion: the blast's shape, for the melee or ranged blast it is set to, and an optional damage type. */
export function WeaponInfusionControls({actor,mode,pick,onPick,className}:{actor:Combatant;mode:'melee'|'ranged';pick:WeaponInfusion|undefined;onPick:(pick:WeaponInfusion|undefined)=>void;className:string}){
 if(!ownsWeaponInfusion(actor))return null;
 const set=(key:keyof WeaponInfusion,value:string)=>{const next={...pick};delete next[key];const all={...next,...(value?{[key]:value}:{})} as WeaponInfusion;onPick(all.shape||all.damageType?all:undefined);};
 return <>
  <select aria-label="Weapon Infusion shape" className={className} value={pick?.shape??''} onChange={e=>set('shape',e.target.value)}><option value="">No infusion shape</option>{Object.entries(infusionShapes[mode]).map(([k,label])=><option key={k} value={k}>Infuse: {label}</option>)}</select>
  <select aria-label="Infused damage type" className={className} value={pick?.damageType??''} onChange={e=>set('damageType',e.target.value)}><option value="">Usual damage</option>{infusionDamageTypes.map(t=><option key={t} value={t}>Infuse: {t}</option>)}</select>
 </>;
}
