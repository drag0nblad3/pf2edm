import type {Combatant} from '../../../types/pf2e';
import type {RuleSource,RuleIssue} from '../core/contracts';
import {expandGrantGraph,type GrantSource} from './grantGraph';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import catalog from '../../../data/compendium/runtime-acquired-feat-grants.json';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const rootId='feats:r72qcTupGzyRDiGe',targetId='feats:qFt6zyWVX1njJf1l';
const ruleId=rootId+'/rule:0',reference='Compendium.pf2e.feats-srd.Item.Quick Draw';
type Owner=Pick<Combatant,'id'|'feats'>&Partial<Pick<Combatant,'side'|'level'>>;
const canonical=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
export type ReviewedFeatActionGrant={actionId:'activity:quick-draw';source:RuleSource;occurrenceId:string;parentIds:readonly string[];ruleId:string};
/** Recompute action access from owned roots. No item creation, name-based
 * target lookup, saved child, or bypass of the native action resolver. */
export function resolveAcquiredFeatGrants(owner:Owner,explicit?:FoundryRiderMode){
 const grants:ReviewedFeatActionGrant[]=[],issues:RuleIssue[]=[];
 if(foundryRiderMode(explicit)!=='translated'||owner.side!=='pc')return {grants,issues};
 const owned=(owner.feats??[]).filter(f=>canonical(f.name)==='duelist dedication');
 if(!owned.length)return {grants,issues};
 try{
  if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||catalog.revision!==revision||catalog.records.length!==2)throw Error('Unreviewed acquired grant catalog');
  const root=catalog.records.find(r=>r.id===rootId),target=catalog.records.find(r=>r.id===targetId);
  if(!root||!target||root.type!=='feat'||target.type!=='feat'||root.parentId!==null||target.parentId!==null||root.publication.license!=='ORC'||target.publication.license!=='ORC'||root.system.actionType.value!=='passive'||target.system.actionType.value!=='action'||root.system.rules.length!==1||target.system.rules.length!==0)throw Error('Unreviewed grant source or target');
  const raw=root.system.rules[0];
  if(raw.key!=='GrantItem'||raw.uuid!==reference||Object.keys(raw).some(k=>!['key','uuid'].includes(k)))throw Error('Unreviewed grant policy');
  const level=owner.level;
  if(typeof level!=='number'||!Number.isSafeInteger(level)||level<2||level>20)throw Error('Unverified owner level');
  const parents=[...new Set(owned.filter(f=>typeof f.id==='string'&&f.id.length>0&&f.category==='Archetype'&&f.ruleStatus!=='custom'&&f.level>=2&&f.level<=level&&(!f.sourceBook||f.sourceBook===root.publication.title)&&(f.actions===undefined||f.actions==='passive')).map(f=>f.id))].sort();
  if(!parents.length)throw Error('Unverified Duelist Dedication acquisition');
  const node=(r:typeof root):GrantSource=>({id:r.id,name:r.name,kind:'feat',source:{id:r.id,name:r.name,kind:'feat',edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+r.file},grants:r.id===rootId?[{id:ruleId,targetId,minLevel:2}]:[]});
  const expanded=expandGrantGraph(owner.id,[{sourceId:rootId,level}],[node(root),node(target)]);
  if(expanded.issues.length)throw Error('Grant graph rejected source');
  const child=expanded.grants.find(g=>g.sourceId===targetId);
  if(!child)throw Error('Missing reviewed grant target');
  grants.push({actionId:'activity:quick-draw',source:child.source,occurrenceId:JSON.stringify([owner.id,'activity:quick-draw',targetId]),parentIds:parents,ruleId});
 }catch(error){issues.push({code:'foundry-acquired-grant-blocked',ruleId,message:error instanceof Error?error.message:'Unverified grant'});}
 return {grants,issues};
}
