import shard0 from './feats-01.json';
import shard1 from './feats-02.json';
import shard2 from './feats-03.json';
import shard3 from './feats-04.json';
import shard4 from './feats-05.json';
import shard5 from './feats-06.json';
import shard6 from './feats-07.json';
import shard7 from './feats-08.json';
import shard8 from './feats-09.json';
import candidates from './source-candidates.json';
export interface ArchivedFeatMechanics {name:string;system:Record<string,unknown>;sourceReferences?:string[]}
const feats:Readonly<Record<string,ArchivedFeatMechanics>>=Object.assign({},shard0.records,shard1.records,shard2.records,shard3.records,shard4.records,shard5.records,shard6.records,shard7.records,shard8.records);
export function lookupArchivedFeatMechanics(sourceId:string):ArchivedFeatMechanics|undefined{return Object.hasOwn(feats,sourceId)?feats[sourceId]:undefined;}
const evidence=candidates.records as Record<string,string[]>;
/** Review candidates, not authoritative source identities or permission to execute. */
export function featSourceCandidates(compactKey:string):readonly string[]{return Object.hasOwn(evidence,compactKey)?evidence[compactKey]:[];}
