import type {CharacterSheet,Combatant,DailyResources} from '../types/pf2e';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Owner=Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>;
type PreparedResistance={feat:string;sourceId:string;trait:string;minimumLevel:number;options:readonly string[];randomDaily?:true};
const resistanceChoices:readonly PreparedResistance[]=[
 {feat:'Planar Resilience',sourceId:'feats:29lo48f8TrU5kdwh',trait:'jotunborn',minimumLevel:5,options:['cold','fire']},
 {feat:'Proteankin',sourceId:'feats:gNFPwTHDygxdf9pw',trait:'nephilim',minimumLevel:1,options:['acid','electricity','sonic'],randomDaily:true},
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
/** Resolve random daily choices only at the actual daily refresh boundary.
 * Repeated sheet normalization and modal rendering must never reroll. */
export function refreshAncestryPreparationChoices(pc:Owner,choices:DailyResources['ancestryPreparationChoices'],random:()=>number=Math.random):Record<string,string>{
 const next=validAncestryPreparationChoices(pc,choices);
 for(const row of ancestryPreparedResistanceOptions(pc)){
  if(!row.randomDaily)continue;
  const roll=random();
  if(!Number.isFinite(roll)||roll<0||roll>=1)throw RangeError('Invalid daily ancestry random choice');
  next[row.sourceId]=row.options[Math.floor(roll*row.options.length)];
 }
 return next;
}
export function preparedAncestryResistances(pc:Owner&Pick<CharacterSheet,'daily'>):NonNullable<Combatant['resistances']>{
 return Object.values(validAncestryPreparationChoices(pc,pc.daily?.ancestryPreparationChoices)).map(type=>({type,value:Math.max(1,Math.floor(pc.level/2))}));
}
