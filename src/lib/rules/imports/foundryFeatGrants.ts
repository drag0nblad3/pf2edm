import type {Combatant} from '../../../types/pf2e';
import type {RuleSource,RuleIssue} from '../core/contracts';
import {expandGrantGraph,type GrantSource} from './grantGraph';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import catalog from '../../../data/compendium/runtime-acquired-feat-grants.json';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// These are executable native bindings, not an inference from a feat name.
const targets={
 'activity:quick-draw':{id:'feats:qFt6zyWVX1njJf1l',reference:'Compendium.pf2e.feats-srd.Item.Quick Draw',activation:'action'},
 'reaction:reactive-shield':{id:'feats:w8Ycgeq2zfyshtoS',reference:'Compendium.pf2e.feats-srd.Item.Reactive Shield',activation:'reaction'},
 'reaction:reactive-strike':{id:'actions:KAVf7AmRnbCAHrkT',reference:'Compendium.pf2e.actionspf2e.Item.Reactive Strike',activation:'reaction'},
 'reaction:shield-block':{id:'feats:jM72TjJ965jocBV8',reference:'Compendium.pf2e.feats-srd.Item.Shield Block',activation:'reaction'}
} as const;
type ActionId=keyof typeof targets;
type Owner=Pick<Combatant,'id'|'feats'>&Partial<Pick<Combatant,'side'|'level'>>;
type RecordType=typeof catalog.records[number];
const canonical=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
export type ReviewedFeatActionGrant={actionId:ActionId;source:RuleSource;occurrenceId:string;parentIds:readonly string[];ruleId:string;ruleIds:readonly string[]};
/** Recompute access from owned sources. Every edge has an independently
 * verified target and explicit sibling policy. No item creation or bypass
 * of the native action resolver; non-grant siblings are not executed here. */
export function resolveAcquiredFeatGrants(owner:Owner,explicit?:FoundryRiderMode){
 const grants:ReviewedFeatActionGrant[]=[],issues:RuleIssue[]=[];
 if(foundryRiderMode(explicit)!=='translated'||owner.side!=='pc'||!owner.feats?.length)return {grants,issues};
 if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||catalog.revision!==revision||
   new Set(catalog.records.map(r=>r.id)).size!==catalog.records.length){
   return {grants,issues:[{code:'foundry-acquired-grant-blocked',ruleId:'catalog',message:'Unreviewed acquired grant catalog'}]};
 }
 const records=new Map(catalog.records.map(r=>[r.id,r]));
 const groups=new Map<ActionId,{source:RuleSource;parents:Set<string>;rules:Set<string>}>();
 const seen=new Set<string>();
 const node=(r:RecordType,edges:GrantSource['grants']):GrantSource=>({id:r.id,name:r.name,kind:r.type==='action'?'action':'feat',source:{id:r.id,name:r.name,kind:r.type==='action'?'basic':'feat',edition:r.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+revision+':'+r.file},grants:edges});
 for(const edge of catalog.edges){
  const ruleId=edge.sourceId+'/rule:'+edge.ruleIndex,root=records.get(edge.sourceId);
  if(!root) {issues.push({code:'foundry-acquired-grant-blocked',ruleId,message:'Missing source record'});continue;}
  const owned=owner.feats.filter(f=>canonical(f.name)===canonical(root.name));
  if(!owned.length)continue;
  try{
   if(seen.has(ruleId))throw Error('Duplicate grant rule');
   seen.add(ruleId);
   if(!Object.hasOwn(targets,edge.actionId)||!Number.isSafeInteger(edge.ruleIndex)||edge.ruleIndex<0||!Number.isSafeInteger(edge.minLevel)||edge.minLevel<1||edge.category!=='Archetype'||!['complete','grant-only'].includes(edge.siblingPolicy))throw Error('Unreviewed grant binding');
   const actionId=edge.actionId as ActionId,binding=targets[actionId],target=records.get(edge.targetId);
   if(!target||edge.targetId!==binding.id||root.type!=='feat'||!['feat','action'].includes(target.type)||root.parentId!==null||target.parentId!==null||
    !['ORC','OGL'].includes(root.publication.license)||!['ORC','OGL'].includes(target.publication.license)||
    root.system.actionType.value!=='passive'||target.system.actionType.value!==binding.activation||target.system.rules.length!==0||
    (edge.siblingPolicy==='complete'&&root.system.rules.length!==1)||(edge.siblingPolicy==='grant-only'&&root.system.rules.length<2))throw Error('Unreviewed grant source or target');
   const raw=root.system.rules[edge.ruleIndex];
   if(!raw||raw.key!=='GrantItem'||!('uuid' in raw)||raw.uuid!==binding.reference||Object.keys(raw).some(k=>!['key','uuid'].includes(k)))throw Error('Unreviewed grant rule');
   const level=owner.level;
   if(typeof level!=='number'||!Number.isSafeInteger(level)||level<edge.minLevel||level>20)throw Error('Unverified owner level');
   const parents=[...new Set(owned.filter(f=>typeof f.id==='string'&&f.id.length>0&&f.category===edge.category&&f.ruleStatus!=='custom'&&Number.isSafeInteger(f.level)&&f.level>=edge.minLevel&&f.level<=level&&(!f.sourceBook||f.sourceBook===root.publication.title)&&(f.actions===undefined||f.actions==='passive')).map(f=>f.id))];
   if(!parents.length)throw Error('Unverified feat acquisition');
   const expanded=expandGrantGraph(owner.id,[{sourceId:root.id,level}],[node(root,[{id:ruleId,targetId:target.id,minLevel:edge.minLevel}]),node(target,[])]);
   if(expanded.issues.length)throw Error('Grant graph rejected source');
   const child=expanded.grants.find(g=>g.sourceId===target.id);
   if(!child)throw Error('Missing reviewed grant target');
   const group=groups.get(actionId)??{source:child.source,parents:new Set<string>(),rules:new Set<string>()};
   parents.forEach(p=>group.parents.add(p));group.rules.add(ruleId);groups.set(actionId,group);
  }catch(error){issues.push({code:'foundry-acquired-grant-blocked',ruleId,message:error instanceof Error?error.message:'Unverified grant'});}
 }
 for(const [actionId,group] of groups){
  const ruleIds=[...group.rules].sort();
  grants.push({actionId,source:group.source,occurrenceId:JSON.stringify([owner.id,actionId,group.source.id]),parentIds:[...group.parents].sort(),ruleId:ruleIds[0],ruleIds});
 }
 return {grants,issues};
}
