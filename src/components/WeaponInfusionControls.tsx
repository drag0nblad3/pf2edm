import type {Combatant} from '../types/pf2e';
import {infusionDamageTypes,infusionShapes,ownsWeaponInfusion,type InfusionPick} from '../lib/rules/integration/weaponInfusion';

/** Weapon Infusion: the shape for a melee blast, for a ranged blast, and an optional damage type. */
export function WeaponInfusionControls({actor,pick,onPick}:{actor:Combatant;pick:InfusionPick|undefined;onPick:(pick:InfusionPick|undefined)=>void}){
 if(!ownsWeaponInfusion(actor))return null;
 const set=(key:keyof InfusionPick,value:string)=>{const next={...pick,[key]:value||undefined} as InfusionPick;onPick(next.melee||next.ranged?next:next.damageType?next:undefined);};
 const box='bg-black/30 border rounded px-1 py-1';
 return <div className="flex flex-wrap items-center gap-1 w-full">
  <span>Weapon Infusion</span>
  <select aria-label="Melee blast shape" className={box} value={pick?.melee??''} onChange={e=>set('melee',e.target.value)}><option value="">Melee: none</option>{Object.entries(infusionShapes.melee).map(([k,label])=><option key={k} value={k}>Melee: {label}</option>)}</select>
  <select aria-label="Ranged blast shape" className={box} value={pick?.ranged??''} onChange={e=>set('ranged',e.target.value)}><option value="">Ranged: none</option>{Object.entries(infusionShapes.ranged).map(([k,label])=><option key={k} value={k}>Ranged: {label}</option>)}</select>
  <select aria-label="Infused damage type" className={box} value={pick?.damageType??''} onChange={e=>set('damageType',e.target.value)}><option value="">Usual damage</option>{infusionDamageTypes.map(t=><option key={t} value={t}>{t}</option>)}</select>
 </div>;
}
