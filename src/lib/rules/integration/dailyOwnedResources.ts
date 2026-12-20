import {CONSUME_THRALL} from './thrallSourceIds';
import {deathThreshold,type Vitality} from '../effects/vitality';
import type {CharacterSheet,Combatant,DailyResources} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {ownedResourceId,reconcileOwnedResources,spendOwnedResources,recoverOwnedResources,type OwnedResourceDefinition} from './ownedSpecialResources';

/** Reviewed source grants, not a parallel resource engine. Only the capacity
 * and recovery rule are admitted here; effect execution remains separate. */
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const grants=[{className:'Guardian',level:3,sourceId:'class-features:U9t3cmF4eXFiF7oI',slug:'tough-to-kill',maximum:1}] as const;
export {CONSUME_THRALL} from './thrallSourceIds';
function consumeThrallDefinition(sheet:Pick<CharacterSheet,'id'|'className'|'level'|'feats'>):OwnedResourceDefinition[]{
 if(sheet.className!=='Necromancer')return [];
 const edge=classLevelFeatureRequirements('Necromancer',1)?.find(e=>e.identityResolved&&e.sourceId==='class-features:lM2qUPIKrxDGp5HQ');
 if(!edge)return [];
 const parent='class-edge:'+edge.classId+':'+edge.edge;
 const owns=(id:string,sourceId:string,actions:import('../../../types/pf2e').ImportedFeat['actions'])=>sheet.feats.filter(f=>f.id===id&&f.publishedFeatSourceId===sourceId&&f.level===1&&f.category==='Feature'&&f.actions===actions&&!f.isFreeArchetype&&!f.dailyChoice&&(!f.sourceLink||f.sourceLink.documentId===sourceId&&f.sourceLink.revision===revision)).length===1;
 const instanceId=parent+':grant:'+CONSUME_THRALL;
 if(!owns(parent,'class-features:lM2qUPIKrxDGp5HQ','passive')||!owns(parent+':grant:class-features:vt0idZAV9EDD1UN1','class-features:vt0idZAV9EDD1UN1','passive')||!owns(instanceId,CONSUME_THRALL,'free'))return [];
 return [{ownerId:sheet.id,instanceId,sourceId:CONSUME_THRALL,slug:'consume-thrall',maximum:1,recovery:'daily-preparations'}];
}
function definitions(sheet:Pick<CharacterSheet,'id'|'className'|'level'|'feats'>):OwnedResourceDefinition[]{
 if(characterSourceRevision!==revision||!sheet.id||!Number.isSafeInteger(sheet.level)||sheet.level<1||sheet.level>20)return [];
 return [...consumeThrallDefinition(sheet),...grants.flatMap(g=>{
  if(sheet.className!==g.className||sheet.level<g.level)return [];
  const edge=classLevelFeatureRequirements(g.className,g.level)?.find(e=>e.sourceId===g.sourceId);
  if(!edge)return [];
  const instanceId='class-edge:'+edge.classId+':'+edge.edge;
  const matches=sheet.feats.filter(f=>f.id===instanceId&&f.publishedFeatSourceId===g.sourceId&&f.level===g.level&&f.category==='Feature'&&f.actions==='passive'&&!f.isFreeArchetype&&!f.dailyChoice&&(!f.sourceLink||f.sourceLink.documentId===g.sourceId&&f.sourceLink.revision===revision));
  return matches.length===1?[{ownerId:sheet.id,instanceId,sourceId:g.sourceId,slug:g.slug,maximum:g.maximum,recovery:'daily-preparations' as const}]:[];
 })];
}
export function dailyOwnedResourceDefinitions(sheet:CharacterSheet):OwnedResourceDefinition[]{
 return sheet.source==='builder'?definitions(sheet):[];
}
export function combatDailyOwnedResourceDefinitions(actor:Combatant):OwnedResourceDefinition[]{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||actor.id!=='comb-pc-'+actor.sourceCharacterId||!actor.className||!actor.feats)return [];
 return definitions({id:actor.sourceCharacterId,className:actor.className,level:actor.level,feats:actor.feats});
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
 return spendDailyPool(sheet.id,daily,dailyOwnedResourceDefinitions(sheet),sourceId,slug,amount);
}
function spendDailyPool(ownerId:string,daily:DailyResources,defs:readonly OwnedResourceDefinition[],sourceId:string,slug:string,amount:number):DailyResources|undefined{
 const matches=defs.filter(d=>d.sourceId===sourceId&&d.slug===slug);
 if(matches.length!==1||!Number.isSafeInteger(amount)||amount<1||!daily.ownedPools)return;
 const result=spendOwnedResources(daily.ownedPools,ownerId,defs,[{id:ownedResourceId(matches[0]),amount}]);
 return result.ok?{...daily,ownedPools:result.entries}:undefined;
}
/** Called by the existing committed daily preparation lifecycle only. */
export function recoverDailyOwnedResources(sheet:CharacterSheet,daily:DailyResources):DailyResources{
 const next=reconcileDailyOwnedResources(sheet,daily);
 if(!next.ownedPools)return next;
 return {...next,ownedPools:recoverOwnedResources(next.ownedPools,sheet.id,dailyOwnedResourceDefinitions(sheet),{kind:'daily-preparations',actorId:sheet.id})};
}

// Never create a missing pool at a trigger. The campaign-owned daily balance
// is carried by the primary actor, not regenerated at each encounter.
export function spendCombatDailyOwnedResource(actor:Combatant,sourceId:string,slug:string,amount:number):DailyResources|undefined{
 if(!actor.daily||!actor.sourceCharacterId)return;
 return spendDailyPool(actor.sourceCharacterId,actor.daily,combatDailyOwnedResourceDefinitions(actor),sourceId,slug,amount);
}

/** Only a genuine increase to Dying 3+ spends the daily source. The
 * existing transition still determines the actual death threshold. */
export function settleDailyDyingPrevention(before:Vitality,after:Vitality,baseDeath:number,spend:()=>DailyResources|undefined):{vitality:Vitality;daily?:DailyResources}{
 if(before.dead||after.dying<3||after.dying<=before.dying)return {vitality:after};
 const daily=spend();
 return daily?{daily,vitality:{...after,dying:2,dead:2>=deathThreshold(after,baseDeath)}}:{vitality:after};
}
export function settleSheetDailyDying(pc:CharacterSheet,daily:DailyResources|undefined,before:Vitality,after:Vitality,baseDeath:number){
 return settleDailyDyingPrevention(before,after,baseDeath,()=>daily&&spendDailyOwnedResource(pc,daily,'class-features:U9t3cmF4eXFiF7oI','tough-to-kill',1));
}
