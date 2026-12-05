import shard0 from './pathfinder-monster-core.json';
import shard1 from './pathfinder-monster-core-2.json';
import shard2 from './pathfinder-npc-core.json';
export interface CreatureSourceFacts { attributes:Record<string,number>; alternateSpeeds:{type:string;value:number;[key:string]:unknown}[]; languages:string[]; sourceDefenses:{weaknesses:unknown[];resistances:unknown[];immunities:unknown[]}; }
export const creatureSourceFacts:Readonly<Record<string,CreatureSourceFacts>>=Object.assign({},shard0.records,shard1.records,shard2.records);
