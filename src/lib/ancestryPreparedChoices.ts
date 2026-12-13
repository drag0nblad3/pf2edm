import type {CharacterSheet,Combatant,DailyResources} from '../types/pf2e';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Owner=Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>;
type PreparedResistance={feat:string;sourceId:string;trait:string;minimumLevel:number;options:readonly string[]};
const resistanceChoices:readonly PreparedResistance[]=[
 {feat:'Planar Resilience',sourceId:'feats:29lo48f8TrU5kdwh',trait:'jotunborn',minimumLevel:5,options:['cold','fire']},
];
/** Daily selection belongs to the published root, not a permanently selected
 * feat parameter or a cumulative resistance on the sheet. */
export function ancestryPreparedResistanceOptions(pc:Owner){
 return resistanceChoices.filter(row=>matchesAncestryFeat([row.trait],pc.ancestry,pc.heritage)&&
  (ownedFixedAncestrySource(pc.feats,pc.level,row,revision)?.level??0)>=row.minimumLevel);
}
export function validAncestryPreparationChoices(pc:Owner,choices:DailyResources['ancestryPreparationChoices']):Record<string,string>{
 return Object.fromEntries(ancestryPreparedResistanceOptions(pc).flatMap(row=>{
  const selected=choices?.[row.sourceId];
  return selected&&row.options.includes(selected)?[[row.sourceId,selected] as const]:[];
 }));
}
export function preparedAncestryResistances(pc:Owner&Pick<CharacterSheet,'daily'>):NonNullable<Combatant['resistances']>{
 return Object.values(validAncestryPreparationChoices(pc,pc.daily?.ancestryPreparationChoices)).map(type=>({type,value:Math.max(1,Math.floor(pc.level/2))}));
}
