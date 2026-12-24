import shard0 from './equipment-01.json';
import shard1 from './equipment-02.json';
import shard2 from './equipment-03.json';
import shard3 from './equipment-04.json';
import shard4 from './equipment-05.json';
import shard5 from './equipment-06.json';
import shard6 from './equipment-07.json';
import shard7 from './equipment-08.json';
import shard8 from './equipment-09.json';
import shard9 from './equipment-10.json';
import shard10 from './equipment-11.json';
import shard11 from './equipment-12.json';
export interface EquipmentSourceMechanics {system:Record<string,unknown>;sourceReferences?:string[]}
const facts:Readonly<Record<string,EquipmentSourceMechanics>>=Object.assign({},shard0.records,shard1.records,shard2.records,shard3.records,shard4.records,shard5.records,shard6.records,shard7.records,shard8.records,shard9.records,shard10.records,shard11.records);
/** Source mechanics not already present in the compact record; not executable by themselves. */
export function lookupEquipmentSourceMechanics(sourceId:string):EquipmentSourceMechanics|undefined{return Object.hasOwn(facts,sourceId)?facts[sourceId]:undefined;}
