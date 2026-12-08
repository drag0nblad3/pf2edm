import {resolveCheck,type DieRoller} from '../resolution/checks';

type Rank=0|2|4|6|8;
type Statistic='perception'|'thievery'|'athletics';
type CheckEvidence={sourceId:string;statistic:Statistic;dc:number;minimumRank:Rank;clause:string};
export interface HazardCheckEvidence {
 sourceId:string;
 /** Initial hidden-hazard detection, independent of post-trigger Seek checks. */
 initialDetection?:CheckEvidence;
 additionalDetection:CheckEvidence[];
 disable:CheckEvidence[];
 /** Exact authored clauses retained for binding to target/routine state; no outcome inferred. */
 rawStealth:string;
 rawDisable:string;
 unresolved:string[];
}
type SourceRecord={id?:unknown;type?:unknown;system?:{attributes?:{stealth?:{value?:unknown;details?:unknown}};details?:{disable?:unknown}}};
const ranks:Record<string,Rank>={untrained:0,trained:2,expert:4,master:6,legendary:8};
const textOf=(value:unknown)=>typeof value==='string'?value.replace(/<\/?p>/g,'').trim():'';
const validDc=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
function extractChecks(sourceId:string,raw:string):CheckEvidence[]{
 const checks:CheckEvidence[]=[];
 const matches=[...raw.matchAll(/@Check\[(perception|thievery|athletics)\|dc:(\d+)(?:\|[^\]]*)?\](?:\s*\((untrained|trained|expert|master|legendary)\))?/g)];
 for(let i=0;i<matches.length;i++){
  const m=matches[i],dc=Number(m[2]);
  if(!validDc(dc))continue;
  const clause=raw.slice(m.index!,matches[i+1]?.index??raw.length).trim();
  checks.push({sourceId,statistic:m[1] as Statistic,dc,minimumRank:m[3]?ranks[m[3]]:0,clause});
 }
 return checks;
}
/** Extract source-backed numerical check requirements only. A token is
 * evidence, not permission to execute the surrounding prose. In particular,
 * opening a door is not equivalent to disabling a whole complex hazard. */
export function readHazardCheckEvidence(record:unknown,expectedSourceId:string):HazardCheckEvidence|undefined{
 if(!record||typeof record!=='object'||!expectedSourceId.startsWith('hazards:'))return undefined;
 const source=record as SourceRecord;
 if(source.id!==expectedSourceId||source.type!=='hazard')return undefined;
 const stealth=source.system?.attributes?.stealth;
 const rawStealth=textOf(stealth?.details),rawDisable=textOf(source.system?.details?.disable);
 const rank=rawStealth.match(/^\((untrained|trained|expert|master|legendary)\)(?:;|$)/);
 const stealthBonus=stealth?.value;
 const initialDetection=rank&&typeof stealthBonus==='number'&&validDc(10+stealthBonus)&&Number.isSafeInteger(stealthBonus)
  ?{sourceId:expectedSourceId,statistic:'perception' as const,dc:10+stealthBonus,minimumRank:ranks[rank[1]],clause:rank[0]}:undefined;
 const additionalDetection=extractChecks(expectedSourceId,rawStealth),disable=extractChecks(expectedSourceId,rawDisable);
 const unresolved=['trigger and effect settlement','disable targets, access and retry authority'];
 if(!initialDetection)unresolved.push('initial detection');
 if(!disable.length)unresolved.push('disable check requirements');
 return {sourceId:expectedSourceId,initialDetection,additionalDetection,disable,rawStealth,rawDisable,unresolved};
}
export interface HazardCheckActor {id:string;currentHp:number;statistic:Statistic;modifier:number;rank:Rank}
/** Native numerical resolver for a caller-bound check. The caller must
 * establish actual Search/Seek or Disable a Device eligibility, location,
 * tools, time, and target identity before invoking this boundary. No
 * hazard or actor state is changed and no XP is awarded here. */
export function resolveHazardCheck(evidence:CheckEvidence,actor:HazardCheckActor,eligible:boolean,roll:DieRoller){
 if(!eligible||!actor.id||!Number.isFinite(actor.currentHp)||actor.currentHp<=0||
  actor.statistic!==evidence.statistic||![0,2,4,6,8].includes(actor.rank)||
  ![0,2,4,6,8].includes(evidence.minimumRank)||actor.rank<evidence.minimumRank||
  !Number.isSafeInteger(actor.modifier)||!validDc(evidence.dc))return undefined;
 return resolveCheck({baseModifier:actor.modifier,dc:evidence.dc},roll);
}
