import shard0 from './pathfinder-monster-core.json';
import shard1 from './pathfinder-monster-core-2.json';
import shard2 from './pathfinder-npc-core.json';
import shard3 from './strength-of-thousands-bestiary.json';
import shard4 from './pathfinder-bestiary.json';
import shard5 from './pathfinder-bestiary-2.json';
import shard6 from './pathfinder-bestiary-3.json';
import shard7 from './lost-omens-bestiary.json';
import shard8 from './feybound-bestiary.json';
export interface CreatureSourceFacts { attributes:Record<string,number>; alternateSpeeds:{type:string;value:number;[key:string]:unknown}[]; languages:string[]; sourceDefenses:{weaknesses:unknown[];resistances:unknown[];immunities:unknown[]};
 /** The shield it holds, as printed. */
 shield?:{equipmentSourceId:string;name:string;acBonus:number;hardness:number;maxHp:number};
 /** It wears metal armor or is made of metal. */
 metal?:true; }
export const creatureSourceFacts:Readonly<Record<string,CreatureSourceFacts>>=Object.assign({},shard0.records,shard1.records,shard2.records,shard3.records,shard4.records,shard5.records,shard6.records,shard7.records,shard8.records);
