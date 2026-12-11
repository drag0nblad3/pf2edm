/** Pinned Treasure Vault remastered source, all common doses. Greater/Major
 * also require a paid, duration-scaled cone; keep them unavailable until bound. */
export const energyProfiles={
 'equipment:mbrwudO35tItsldq':{level:1,dc:15,seconds:60,value:5,damage:'1',effectId:'equipment-effects:C9Tnl6Q7Z5Sbw5EY'},
 'equipment:SLJTJwyIRjuWjfuK':{level:3,dc:18,seconds:600,value:10,damage:'1d4',effectId:'equipment-effects:na2gf5mSkilFoHXk'},
 'equipment:xVtyaEnYZ1aJT4ki':{level:11,dc:28,seconds:3600,value:15,damage:'1d6',effectId:'equipment-effects:JbJykktAYMR4BRav',burst:{dicePerInterval:2,maxDice:8,dc:25}},
 'equipment:34MbgwW1SGlowyk2':{level:17,dc:36,seconds:3600,value:20,damage:'2d6',effectId:'equipment-effects:RIozNOntRJok5ZJt',burst:{dicePerInterval:3,maxDice:12,dc:32}},
} as const;
export const ENERGY_TYPES=['acid','cold','electricity','fire'] as const;
export type MutagenEnergy=typeof ENERGY_TYPES[number];
export type EnergyProfile=(typeof energyProfiles)[keyof typeof energyProfiles];
export function energyProfile(id:string|undefined):EnergyProfile|undefined{
 return id&&Object.hasOwn(energyProfiles,id)?energyProfiles[id as keyof typeof energyProfiles]:undefined;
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
