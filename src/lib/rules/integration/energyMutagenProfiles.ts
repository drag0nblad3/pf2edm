import {compiledMutagen,type Mutagen} from '../effects/compiledMutagens';

export const ENERGY_TYPES=['acid','cold','electricity','fire'] as const;
export type MutagenEnergy=typeof ENERGY_TYPES[number];
export type EnergyProfile=Mutagen&{readonly damage:string};
export function energyProfile(id:string|undefined):EnergyProfile|undefined{
 const m=compiledMutagen(id);
 return m?.family==='energy'&&m.damage!==undefined?{...m,damage:m.damage}:undefined;
}
export interface EnergyChoice {sourceId:string;itemId:string;energy:MutagenEnergy;selectedAt:'creation'}
export interface EnergyGrant extends EnergyChoice {recipientId:string}
export function createdEnergyChoice(sourceId:string,itemId:string,energy:unknown):EnergyChoice|undefined{
 if(!energyProfile(sourceId)||!itemId||!ENERGY_TYPES.some(x=>x===energy))return;
 return {sourceId,itemId,energy:energy as MutagenEnergy,selectedAt:'creation'};
}
export function validEnergyChoice(sourceId:string|undefined,itemId:string,choice:EnergyChoice|undefined){
 if(!sourceId||!choice||choice.sourceId!==sourceId||choice.itemId!==itemId||choice.selectedAt!=='creation')return;
 return createdEnergyChoice(sourceId,itemId,choice.energy);
}
