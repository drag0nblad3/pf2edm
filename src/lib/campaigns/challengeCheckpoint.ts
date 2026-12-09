import {challengeProgressKey} from './storageKeys';
import {campaignStorage} from './indexedSaveStorage';
import type {SavedSessionProgress} from './sessionProgress';

/** Shared durable campaign challenge checkpoint. */
export function readChallengeCheckpoint<T>(key:string|undefined,valid:(value:T)=>boolean):T|null {
 if(!key)return null;
 try{
  const raw=campaignStorage.getItem(key);
  if(!raw)return null;
  const value=JSON.parse(raw) as T;
  return value&&valid(value)?value:null;
 }catch{return null;}
}
export function saveChallengeCheckpoint<T>(key:string|undefined,value:T):void {
 if(!key)return;
 try{campaignStorage.setItem(key,JSON.stringify(value));}
 catch{/* campaign storage publishes durable write failures globally */}
}

const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const list=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(x=>typeof x==='string');
const numbers=(v:unknown)=>obj(v)&&Object.values(v).every(count);
const heroes=(v:unknown)=>obj(v)&&Object.values(v).every(n=>count(n)&&n<=3);
export function challengeHeroPointsValid(value:unknown,partyIds:readonly string[],parent?:Readonly<Record<string,number>>):boolean{
 if(!obj(value)||new Set(partyIds).size!==partyIds.length||Object.keys(value).length!==partyIds.length)return false;
 return partyIds.every(id=>Object.hasOwn(value,id)&&count(value[id])&&Number(value[id])<=Math.min(3,parent?.[id]??1));
}
type ParentResources=Pick<SavedSessionProgress,'partyIds'|'partyHp'|'partyHeroPoints'>;
/** Check the persisted envelope; subsystem mechanics still own adjudication. */
export function challengeCheckpointValid(node:import('../../types/pf2e').SessionNode,value:unknown,parent?:ParentResources):boolean{
 if(!obj(value)||!Array.isArray(value.logs)||!value.logs.every(l=>obj(l)&&typeof l.text==='string'))return false;
 const pending=value.pendingReroll;
 if(pending!=null&&(!obj(pending)||typeof pending.pcId!=='string'||typeof pending.skill!=='string'||!count(pending.dc)))return false;
 if(parent){
  if(!obj(parent.partyHp)||(parent.partyIds!==undefined&&!list(parent.partyIds))||(parent.partyHeroPoints!==undefined&&!heroes(parent.partyHeroPoints)))return false;
  const ids=parent.partyIds??Object.keys(parent.partyHp),acted=node.type==='influence'?value.actedThisRound:value.actedIds;
  if(ids.length!==Object.keys(parent.partyHp).length||ids.some(id=>!Object.hasOwn(parent.partyHp,id))||(parent.partyHeroPoints&&Object.keys(parent.partyHeroPoints).some(id=>!ids.includes(id))))return false;
  const points=node.type==='influence'?value.heroPointsByPc:value.heroPoints;
  if(!challengeHeroPointsValid(points,ids,parent.partyHeroPoints)||!list(acted)||new Set(acted).size!==acted.length||acted.some(id=>!ids.includes(id))||(obj(pending)&&!ids.includes(String(pending.pcId))))return false;
 }
 if(node.type==='influence')return count(value.round)&&value.round>=1&&list(value.actedThisRound)&&typeof value.selectedNpcId==='string'&&numbers(value.pointsByNpc)&&obj(value.discoveredNotes)&&Object.values(value.discoveredNotes).every(list)&&heroes(value.heroPointsByPc)&&typeof value.finished==='boolean';
 if(node.type==='chase')return count(value.round)&&value.round>=1&&count(value.obstacleIndex)&&value.obstacleIndex<=node.obstacles.length&&count(value.chasePoints)&&list(value.actedIds)&&heroes(value.heroPoints)&&['active','won','lost'].includes(String(value.outcome))&&(value.outcome!=='active'||value.obstacleIndex<node.obstacles.length);
 if(node.type==='infiltration'&&obj(pending)&&pending.originalDegree!==undefined){
  const obstacle=node.obstacles.find(o=>o.id===pending.obstacleId),approach=obstacle?.approaches.find(a=>a.id===pending.approachId);
  if(!approach||approach.skill!==pending.skill||approach.dc!==pending.dc||approach.awarenessDeltaOnCrit!==pending.awarenessDeltaOnCrit||!['failure','criticalFailure'].includes(String(pending.originalDegree))||typeof pending.originalTotal!=='number'||!Number.isSafeInteger(pending.originalTotal)||value.outcome!=='active'||!obj(value.heroPoints)||!count(value.heroPoints[String(pending.pcId)])||Number(value.heroPoints[String(pending.pcId)])<1||!list(value.actedIds)||value.actedIds.includes(String(pending.pcId)))return false;
 }
 if(node.type==='infiltration')return (value.vectorId===null||node.entryVectors.some(v=>v.id===value.vectorId))&&count(value.beat)&&value.beat>=1&&count(value.awareness)&&count(value.infiltrationPoints)&&numbers(value.obstacleProgress)&&list(value.clearedObstacleIds)&&list(value.actedIds)&&list(value.flagsEarned)&&Array.isArray(value.lootEarned)&&value.lootEarned.every(l=>obj(l)&&typeof l.name==='string'&&typeof l.description==='string'&&typeof l.gpValue==='number'&&Number.isFinite(l.gpValue)&&l.gpValue>=0)&&heroes(value.heroPoints)&&['active','clean','blown'].includes(String(value.outcome));
 return false;
}

/** Missing child means a challenge has not started. A corrupt child is not
 * equivalent to a new encounter: do not silently reset its spent resources. */
export function challengeResumeIssue(parentKey:string,node:import('../../types/pf2e').SessionNode,storage:Pick<Storage,'getItem'>=campaignStorage,parent?:ParentResources):string|undefined{
 const key=challengeProgressKey(parentKey,node);
 if(!key)return;
 try{
  const raw=storage.getItem(key);
  if(raw===null)return;
  if(!challengeCheckpointValid(node,JSON.parse(raw),parent))return 'Invalid saved challenge: '+node.id;
 }catch{return 'Unreadable saved challenge: '+node.id;}
}
