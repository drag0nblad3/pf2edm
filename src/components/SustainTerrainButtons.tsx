import React from 'react';
import type {Combatant,CombatEncounterData} from '../types/pf2e';
import type {AreaAbility} from '../lib/rules/integration/playerSaveAbilities';
import {repeats,squeezes,sustainableTerrain} from '../lib/rules/integration/terrainSustain';
import {areaMoves,terrainName} from '../lib/rules/integration/temporaryBattlefieldTerrain';

/** Sustain for each area the caster keeps up: where it is, or moved to a spot they aim on the map. */
export function SustainTerrainButtons({combatants,encounter,caster,disabled,onSustain,onAim}:{combatants:readonly Combatant[];encounter:CombatEncounterData;caster:Combatant;disabled:boolean;onSustain:(grantId:string)=>void;onAim:(ability:AreaAbility)=>void}){
 return <>{sustainableTerrain(combatants,encounter,caster.id).flatMap(zone=>{
  const name=terrainName(caster,zone)??'area spell',moves=areaMoves(zone);
  const button=(key:string,label:string,run:()=>void)=><button key={key+zone.id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={disabled} onClick={run}>{label} (1◆)</button>;
  return [
   ...(zone.sustain?[button('zone:','Sustain '+name+(squeezes(zone)?' (damage)':repeats(zone)?zone.sustain.spent?'':', new saves':zone.sustain.spent||zone.contact||zone.lens||zone.ward?'':' (repeat damage)'),()=>onSustain(zone.id))]:[]),
   ...(zone.place&&moves?[button('move:',zone.sustain?'Sustain and move '+name:'Move '+name,()=>onAim({kind:'moved-area',grantId:zone.id})),
    ...(moves.asks==='chosen'?[button('move-save:','Sustain and move '+name+', new save',()=>onAim({kind:'moved-area',grantId:zone.id,asks:true}))]:[])]:[]),
  ];
 })}</>;
}
