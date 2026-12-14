import {cannyRankFloor} from '../../generalProficiencyFeats';
import {resolveCheck,type DieRoller,type DegreeAdjustment} from '../resolution/checks';
import type {CharacterSheet} from '../../../types/pf2e';
import {classSourceFacts} from '../../characterSourceFacts';
import {computeProfAtLevel,getClassProgressionProfile} from '../../pf2eClassProgression';

type Rank=0|2|4|6|8;
type Statistic='perception'|'thievery'|'athletics'|'religion'|'survival'|'crafting';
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
type SourceRecord={id?:unknown;type?:unknown;system?:{attributes?:{stealth?:{value?:unknown;details?:unknown}};details?:{disable?:unknown;isComplex?:unknown}}};
const ranks:Record<string,Rank>={untrained:0,trained:2,expert:4,master:6,legendary:8};
const textOf=(value:unknown)=>typeof value==='string'?value.replace(/<\/?p>/g,'').trim():'';
const validDc=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
function extractChecks(sourceId:string,raw:string):CheckEvidence[]{
 const checks:CheckEvidence[]=[];
 const matches=[...raw.matchAll(/@Check\[(perception|thievery|athletics|religion)\|dc:(\d+)(?:\|[^\]]*)?\](?:\s*\((untrained|trained|expert|master|legendary)\))?/g)];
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
 // Some legacy simple hazards print an explicit Stealth DC with no rank
 // requirement. Admit only the entire token and agreement with the bonus;
 // an additional Seek clause or mismatched DC is not initial detection.
 const explicit=rawStealth.match(/^@Check\[stealth\|dc:(\d+)\]$/);
 const initialDetection=typeof stealthBonus==='number'&&validDc(10+stealthBonus)&&Number.isSafeInteger(stealthBonus)
  ?rank?{sourceId:expectedSourceId,statistic:'perception' as const,dc:10+stealthBonus,minimumRank:ranks[rank[1]],clause:rank[0]}:
   (explicit&&Number(explicit[1])===10+stealthBonus||stealth?.details===''&&source.system?.details?.isComplex===false)?{sourceId:expectedSourceId,statistic:'perception' as const,dc:10+stealthBonus,minimumRank:0 as const,clause:explicit?.[0]??''}:undefined:undefined;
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
export function resolveHazardCheck(evidence:CheckEvidence,actor:HazardCheckActor,eligible:boolean,roll:DieRoller,degreeAdjustments:readonly DegreeAdjustment[]=[]){
 if(!eligible||!actor.id||!Number.isFinite(actor.currentHp)||actor.currentHp<=0||
  actor.statistic!==evidence.statistic||![0,2,4,6,8].includes(actor.rank)||
  ![0,2,4,6,8].includes(evidence.minimumRank)||actor.rank<evidence.minimumRank||
  !Number.isSafeInteger(actor.modifier)||!validDc(evidence.dc))return undefined;
 return resolveCheck({baseModifier:actor.modifier,dc:evidence.dc,degreeAdjustments},roll);
}

/** Conservative proficiency authority for hazard eligibility at all published class levels.
 * A source-level Pathbuilder export can supply an exact explicit rank.
 * A sliced import uses the existing progression/cap contract. Native sheets
 * use the known class minimum; additional feat-based rank increases are not
 * inferred from a total modifier. Unknown/ambiguous sources fail closed. */
export function hazardPerceptionRank(pc:Pick<CharacterSheet,'source'|'className'|'level'|'pathbuilderBlueprint'>&Partial<Pick<CharacterSheet,'feats'>>):Rank|undefined{
 if(!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)return;
 const source=classSourceFacts(pc.className);
 if(!source)return;
 const profile=getClassProgressionProfile(source.name);
 const start=source.perception*2;
 if(![0,2,4,6,8].includes(start))return;
 if(pc.source==='pathbuilder'){
  const bp=pc.pathbuilderBlueprint,raw=bp?.rawBuild;
  if(!bp||!raw||typeof raw.class!=='string'||classSourceFacts(raw.class)?.id!==source.id||
   !Number.isSafeInteger(bp.sourceLevel)||bp.sourceLevel<pc.level||bp.sourceLevel>20||
   !raw.proficiencies||typeof raw.proficiencies!=='object')return;
  const rank=(raw.proficiencies as Record<string,unknown>).perception;
  if(typeof rank!=='number'||![0,2,4,6,8].includes(rank))return;
  if(pc.level===bp.sourceLevel)return rank as Rank;
  if(profile.startProf.perception!==start)return;
  return computeProfAtLevel(profile.startProf.perception,profile.perceptionBumpLevels,pc.level,rank as Rank);
 }
 if(!['builder','iconic'].includes(pc.source)||profile.startProf.perception!==start)return;
 return Math.max(computeProfAtLevel(profile.startProf.perception,profile.perceptionBumpLevels,pc.level),cannyRankFloor(pc.feats??[],pc.level,'perception')) as Rank;
}
