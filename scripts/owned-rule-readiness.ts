import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {defaultOwnedSourceIssues} from '../src/lib/rules/imports/ownedRuleAdmission';
import type {SourceRecord} from '../src/lib/rules/imports/runtimeModifiers';
import inventory from '../src/data/compendium/owned-rule-inventory.json';

const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0;
const registry=new RuleRegistry();
type Blocker={key:string;code:string;ruleId:string;message:string};
type HandlerCount={registered:boolean;occurrences:number;roots:number;admissibleOccurrences:number;admissibleRoots:number;lowLevelRoots:number;soleBlockingRoots:number};

/** Catalog-wide structural preflight, not a second admission policy and not
 * acquired character coverage. Every row comes from the same complete-root
 * preflight used by runtime. A registered key can still be unbound. */
export function summarizeOwnedRuleReadiness(records:readonly SourceRecord[]){
 const sorted=[...records].sort((a,b)=>cmp(a.id,b.id));
 if(new Set(sorted.map(r=>r.id)).size!==sorted.length)throw Error('Duplicate owned rule source');
 const handlers=new Map<string,HandlerCount>();
 const blockers=new Map<string,{key:string;code:string;roots:Set<string>;soleRoots:Set<string>;lowLevelRoots:Set<string>}>();
 const rowFor=(record:SourceRecord)=>{
  const active=record.system.rules.map((raw,i)=>({raw,i})).filter(x=>x.raw.ignored!==true);
  const issues=defaultOwnedSourceIssues(record);
  const rootBlockers:Blocker[]=issues.map(issue=>{
   const index=Number(issue.ruleId?.split('/rule:')[1]);
   const raw=Number.isSafeInteger(index)&&index>=0?record.system.rules[index]:undefined;
   return {key:typeof raw?.key==='string'?raw.key:'source',code:issue.code,ruleId:issue.ruleId??record.id,message:issue.message};
  }).sort((a,b)=>cmp(a.key,b.key)||cmp(a.code,b.code)||cmp(a.ruleId,b.ruleId));
  const uniqueKeys=new Set(active.map(x=>typeof x.raw.key==='string'?x.raw.key:'unknown'));
  const low=Number.isSafeInteger(record.level)&&record.level!<=5;
  for(const key of [...uniqueKeys].sort(cmp)){
   const count=active.filter(x=>(typeof x.raw.key==='string'?x.raw.key:'unknown')===key).length;
   const h=handlers.get(key)??{registered:registry.hasElementHandler(key),occurrences:0,roots:0,admissibleOccurrences:0,admissibleRoots:0,lowLevelRoots:0,soleBlockingRoots:0};
   h.occurrences+=count;h.roots++;if(low)h.lowLevelRoots++;
   if(!issues.length){h.admissibleOccurrences+=count;h.admissibleRoots++;}
   if(rootBlockers.length&&rootBlockers.every(x=>x.key===key))h.soleBlockingRoots++;
   handlers.set(key,h);
  }
  const uniqueBlockers=new Set(rootBlockers.map(x=>JSON.stringify([x.key,x.code])));
  for(const b of rootBlockers){
   const k=JSON.stringify([b.key,b.code]),entry=blockers.get(k)??{key:b.key,code:b.code,roots:new Set(),soleRoots:new Set(),lowLevelRoots:new Set()};
   entry.roots.add(record.id);if(low)entry.lowLevelRoots.add(record.id);
   if(uniqueBlockers.size===1)entry.soleRoots.add(record.id);
   blockers.set(k,entry);
  }
  return {sourceId:record.id,name:record.name,sourceType:record.type,publication:record.publication?.title??null,
   level:record.level??null,actionType:record.system.actionType.value,activeRuleCount:active.length,
   ignoredRuleCount:record.system.rules.length-active.length,keys:[...uniqueKeys].sort(cmp),
   shapeStatus:issues.length?'blocked':'admissible',blockers:rootBlockers};
 };
 const rows=sorted.map(rowFor);
 const byHandler=[...handlers].map(([key,h])=>({key,...h})).sort((a,b)=>b.soleBlockingRoots-a.soleBlockingRoots||b.roots-a.roots||cmp(a.key,b.key));
 const priorities=[...blockers.values()].map(b=>({key:b.key,code:b.code,rootCount:b.roots.size,soleRootCount:b.soleRoots.size,lowLevelRootCount:b.lowLevelRoots.size,rootIds:[...b.roots].sort(cmp)}))
  .sort((a,b)=>b.soleRootCount-a.soleRootCount||b.lowLevelRootCount-a.lowLevelRootCount||b.rootCount-a.rootCount||cmp(a.key,b.key)||cmp(a.code,b.code));
 const byStatus={admissible:rows.filter(r=>r.shapeStatus==='admissible').length,blocked:rows.filter(r=>r.shapeStatus==='blocked').length};
 return {rootCount:rows.length,activeRuleCount:rows.reduce((n,r)=>n+r.activeRuleCount,0),ignoredRuleCount:rows.reduce((n,r)=>n+r.ignoredRuleCount,0),
  byStatus,byHandler,priorities,rows};
}
export function ownedRuleReadinessReport(sourceCommit:string,archiveRevision:string){
 if(inventory.revision!==archiveRevision)throw Error('Owned-rule readiness archive revision mismatch');
 return {schemaVersion:1,sourceCommit,archiveRevision,
  scope:'All standalone rule-bearing roots in the pinned owned-rule inventory. Structural preflight only; no proof of acquisition, native execution, exception ownership, prose completeness or whole-entry verification.',
  ...summarizeOwnedRuleReadiness(inventory.records as unknown as SourceRecord[])};
}
