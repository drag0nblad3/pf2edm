import type {RuleContext,RuleElement,RuleSource} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {expandGrantGraph,type GrantSource} from './grantGraph';
import {defaultCombatOwnedRules,type FeatOwner,type SourceRecord} from './runtimeModifiers';
import {translateOwnedGrant,translateUntrainedProficiency} from './ownedGrantTranslation';

const registry=new RuleRegistry();
const sourceOf=(r:SourceRecord,revision:string):RuleSource=>({id:r.id,kind:'feat',name:r.name,
 edition:r.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+revision+':'+r.file});
const occurrence=(r:SourceRecord,i:number)=>r.id+'/rule:'+i;
/** Read-only acquisition projection: removing the parent removes its grant.
 * Exact duplicate roots and multiple grant paths contribute once. The graph
 * remains the authority for ownership and never edits the imported sheet. */
export function ownedUntrainedProficiency(owner:FeatOwner){
 const empty={value:0,contributions:[] as ReturnType<RuleRegistry['collect']>['modifiers'],grants:[] as ReturnType<typeof expandGrantGraph>['grants']};
 if(!owner.id||!Number.isSafeInteger(owner.level)||owner.level!<1||owner.level!>20)return empty;
 const level=owner.level!,automatic=defaultCombatOwnedRules(owner);
 const records=new Map(automatic.records.map(r=>[r.id,r]));
 const elements:RuleElement[]=[];
 for(const r of automatic.records)for(const [i,raw] of r.system.rules.entries()){
  if(!automatic.ruleIds.has(occurrence(r,i))||raw.key!=='GrantItem')continue;
  const t=translateOwnedGrant(r,raw);
  if('code' in t)continue;
  records.set(t.target.id,t.target);
  elements.push({id:JSON.stringify([owner.id,r.id,i]),source:sourceOf(r,automatic.revision),type:'GrantItem',data:{targetId:t.target.id}});
 }
 const ctx:RuleContext={actorId:owner.id,targetIds:[],actionId:'owned:acquisition',
  source:{id:'owned:acquisition',kind:'basic',name:'Owned acquisition'},traits:{},facts:{},options:[]};
 const grantResult=registry.collect(elements,ctx);
 if(grantResult.issues.length)return empty;
 const nodes:GrantSource[]=[...records.values()].map(r=>({id:r.id,name:r.name,kind:'feat',source:sourceOf(r,automatic.revision),
  grants:grantResult.itemGrants.filter(g=>g.source.id===r.id).map(g=>({id:g.id,targetId:g.targetId,minLevel:records.get(g.targetId)!.level??0}))}));
 const graph=expandGrantGraph(owner.id,automatic.records.map(r=>({sourceId:r.id,level})),nodes);
 if(graph.issues.length)return empty;
 const modifiers:RuleElement[]=[],ownedIds=new Set(automatic.records.map(r=>r.id));
 for(const grant of graph.grants){
  const r=records.get(grant.sourceId)!;
  for(const [i,raw] of r.system.rules.entries()){
   if(raw.ignored===true||ownedIds.has(r.id)&&!automatic.ruleIds.has(occurrence(r,i)))continue;
   const value=translateUntrainedProficiency(raw,level);
   if(value===undefined)continue;
   modifiers.push({id:JSON.stringify([owner.id,r.id,i]),source:sourceOf(r,automatic.revision),type:'FlatModifier',
    data:{selector:'untrained-skill-proficiency',type:'proficiency',value}});
  }
 }
 const result=registry.collect(modifiers,{...ctx,actionId:'check:untrained-skill',source:{id:'check:untrained-skill',kind:'skill',name:'Untrained skill check'},
  roll:{id:'untrained-skill',kind:'skill',selector:'untrained-skill-proficiency',subjectId:owner.id}});
 if(result.issues.length)return empty;
 return {value:Math.max(0,...result.modifiers.map(m=>m.value)),contributions:result.modifiers,grants:graph.grants};
}
