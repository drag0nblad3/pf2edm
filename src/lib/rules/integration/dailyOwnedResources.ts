import type {CharacterSheet,DailyResources} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {ownedResourceId,reconcileOwnedResources,spendOwnedResources,recoverOwnedResources,type OwnedResourceDefinition} from './ownedSpecialResources';

/** Reviewed source grants, not a parallel resource engine. Only the capacity
 * and recovery rule are admitted here; effect execution remains separate. */
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const grants=[{className:'Guardian',level:3,sourceId:'class-features:U9t3cmF4eXFiF7oI',slug:'tough-to-kill',maximum:1}] as const;
export function dailyOwnedResourceDefinitions(sheet:CharacterSheet):OwnedResourceDefinition[]{
 if(characterSourceRevision!==revision||sheet.source!=='builder'||!sheet.id||!Number.isSafeInteger(sheet.level)||sheet.level<1||sheet.level>20)return [];
 return grants.flatMap(g=>{
  if(sheet.className!==g.className||sheet.level<g.level)return [];
  const edge=classLevelFeatureRequirements(g.className,g.level)?.find(e=>e.sourceId===g.sourceId);
  if(!edge)return [];
  const instanceId='class-edge:'+edge.classId+':'+edge.edge;
  const matches=sheet.feats.filter(f=>f.id===instanceId&&f.publishedFeatSourceId===g.sourceId&&f.level===g.level&&f.category==='Feature'&&f.actions==='passive'&&!f.isFreeArchetype&&!f.dailyChoice&&(!f.sourceLink||f.sourceLink.documentId===g.sourceId&&f.sourceLink.revision===revision));
  return matches.length===1?[{ownerId:sheet.id,instanceId,sourceId:g.sourceId,slug:g.slug,maximum:g.maximum,recovery:'daily-preparations' as const}]:[];
 });
}
export function reconcileDailyOwnedResources(sheet:CharacterSheet,daily:DailyResources):DailyResources{
 const defs=dailyOwnedResourceDefinitions(sheet);
 if(!defs.length&&!daily.ownedPools)return daily;
 const entries=reconcileOwnedResources(daily.ownedPools??[],sheet.id,defs);
 const next={...daily};if(entries.length)next.ownedPools=entries;else delete next.ownedPools;
 return next;
}
/** The caller owns the triggering transaction. Merely requesting a debit
 * cannot create a new resource or refresh a spent pool. */
export function spendDailyOwnedResource(sheet:CharacterSheet,daily:DailyResources,sourceId:string,slug:string,amount:number):DailyResources|undefined{
 const defs=dailyOwnedResourceDefinitions(sheet),matches=defs.filter(d=>d.sourceId===sourceId&&d.slug===slug);
 if(matches.length!==1||!Number.isSafeInteger(amount)||amount<1||!daily.ownedPools)return;
 const result=spendOwnedResources(daily.ownedPools,sheet.id,defs,[{id:ownedResourceId(matches[0]),amount}]);
 return result.ok?{...daily,ownedPools:result.entries}:undefined;
}
/** Called by the existing committed daily preparation lifecycle only. */
export function recoverDailyOwnedResources(sheet:CharacterSheet,daily:DailyResources):DailyResources{
 const next=reconcileDailyOwnedResources(sheet,daily);
 if(!next.ownedPools)return next;
 return {...next,ownedPools:recoverOwnedResources(next.ownedPools,sheet.id,dailyOwnedResourceDefinitions(sheet),{kind:'daily-preparations',actorId:sheet.id})};
}
