import shard0 from './spells-01.json';
import shard1 from './spells-02.json';
import shard2 from './spells-03.json';
import shard3 from './spells-04.json';
import shard4 from './spells-05.json';
import shard5 from './spells-06.json';
import candidates from './source-candidates.json';
export interface ArchivedSpellMechanics {name:string;system:Record<string,unknown>}
const spells:Readonly<Record<string,ArchivedSpellMechanics>>=Object.assign({},shard0.records,shard1.records,shard2.records,shard3.records,shard4.records,shard5.records);
export function lookupArchivedSpellMechanics(sourceId:string):ArchivedSpellMechanics|undefined{return Object.hasOwn(spells,sourceId)?spells[sourceId]:undefined;}
export type SpellSourceEvidence={status:string;candidateIds:string[]};
const evidence=candidates.records as Record<string,SpellSourceEvidence>;
/** Review evidence only: never treat a legacy name/publication match as authoritative. */
export function spellSourceEvidence(compactKey:string):SpellSourceEvidence|undefined{return Object.hasOwn(evidence,compactKey)?evidence[compactKey]:undefined;}
