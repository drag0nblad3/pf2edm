import archive from '../../../data/compendium/source-databases/hazards-001.json';
import {readHazardCheckEvidence} from './hazardChecks';
import {compilePublishedSimpleHazard} from '../integration/publishedSimpleHazardCompilation';
type Evidence=NonNullable<ReturnType<typeof readHazardCheckEvidence>>['disable'][number];
export type AreaDisableSkill='survival'|'thievery'|'crafting';
const records=archive.records as Record<string,unknown>;
/** Match the complete source clause, including alternative skills and
 * printed ranks. Numerical evidence alone never grants disable authority. */
export function publishedAreaDisableChecks(sourceId:string):Evidence[]{
 const source=records[sourceId],compiled=compilePublishedSimpleHazard(sourceId,source),e=readHazardCheckEvidence(source,sourceId);
 if(!compiled||!e)return [];
 const raw=e.rawDisable;
 const web=/^Survival \(trained\) or Thievery \(expert\) DC (\d+) to rearrange the webbing\.$/.exec(raw);
 if(compiled.trigger.kind==='tripwire-entry'&&web&&Number.isSafeInteger(Number(web[1]))&&Number(web[1])>0)
  return [{sourceId,statistic:'survival',dc:Number(web[1]),minimumRank:2,clause:raw},{sourceId,statistic:'thievery',dc:Number(web[1]),minimumRank:4,clause:raw}];
 const steam=/^@Check\[thievery\|dc:(\d+)\|name:Disconnect the trip wire\|traits:mechanical,trap,hazard\]\{Thievery \(trained\)\} to disconnect the trip wire or a @Check\[crafting\|dc:(\d+)\|name:Reduce the pressure\|traits:mechanical,trap,hazard\]\{Crafting \(expert\)\} to carefully reduce the pressure and prevent the blast$/.exec(raw);
 if(compiled.trigger.kind==='tripwire-pull-or-sever'&&steam&&[steam[1],steam[2]].every(v=>Number.isSafeInteger(Number(v))&&Number(v)>0))
  return [{sourceId,statistic:'thievery',dc:Number(steam[1]),minimumRank:2,clause:raw},{sourceId,statistic:'crafting',dc:Number(steam[2]),minimumRank:4,clause:raw}];
 return [];
}
