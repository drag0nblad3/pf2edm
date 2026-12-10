import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import type {RuleContext,RuleElement,RuleSource} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {attackEphemeralScope,allEphemeralOptions,translateEphemeralOffGuard} from './ownedEphemeral';
import {lookupCreature} from '../../bestiary';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';
import saveCatalog from '../../../data/compendium/runtime-monster-save-rules.json';

type RecordRow={id:string;parentId:string;name:string;file:string;slug:string|null;actionType:string;publication:{remaster:boolean};rules:Record<string,unknown>[]};
const registry=new RuleRegistry();
const key=(name:string,slug?:string|null)=>slug??name.trim().toLowerCase().replace(/[\s_]+/g,'-');
const byRoot=new Map<string,{row:RecordRow;element:RuleElement}[]>();
// Admit the complete passive frightened-target family. Initiative-dependent
// rules and active/toggleable abilities have different lifetime owners.
if(catalog.revision===saveCatalog.revision)for(const row of catalog.records as unknown as RecordRow[]){
 if(row.actionType!=='passive'||row.rules.length!==1)continue;
 const rule=row.rules[0];
 if(!Array.isArray(rule.predicate)||rule.predicate.length!==1||rule.predicate[0]!=='target:condition:frightened')continue;
 const translated=translateEphemeralOffGuard(rule,allEphemeralOptions());
 if('code' in translated)continue;
 const source:RuleSource={id:row.id,kind:'creature',name:row.name,edition:row.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+row.file};
 const element:RuleElement={id:row.id+'/rule:0',source,type:'EphemeralEffect',predicate:translated.predicate,data:{selector:'ac',condition:'off-guard'}};
 const entries=byRoot.get(row.parentId)??[];
 entries.push({row,element});byRoot.set(row.parentId,entries);
}
export const isPublishedAttackEphemeralRoot=(id:string)=>byRoot.has(id);

function ownedElements(owner:Combatant):{ability:EnemyAbility;element:RuleElement}[]{
 const root=owner.monsterSaveRoot;
 if(owner.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==owner.id||!owner.sourceEnemyId||root.placementId!==owner.sourceEnemyId)return [];
 const source=lookupCreature(root.parentId);
 if(!source)return [];
 return (byRoot.get(root.parentId)??[]).flatMap(({row,element})=>{
  const slug=key(row.name,row.slug);
  const published=source.abilities.filter(a=>a.name===row.name&&key(a.name,a.slug)===slug&&a.action==='passive'&&a.actions===null);
  const owned=owner.abilities?.filter(a=>a.name===row.name&&key(a.name,a.ruleSlug)===slug)??[];
  if(published.length!==1||owned.length!==1)return [];
  const p=published[0],a=owned[0];
  if(a.type!=='passive'||a.actions!=='free'||a.description!=='Published rule (manual unless separately automated): '+(p.text||p.name)||
   (a.traits??[]).length!==p.traits.length||p.traits.some(t=>!a.traits?.includes(t)))return [];
  return [{ability:a,element}];
 });
}
export function ownsPublishedAttackEphemeral(owner:Combatant,ability:EnemyAbility):boolean{
 return ownedElements(owner).some(a=>a.ability===ability);
}
/** The same RuleRegistry EphemeralEffect handler and effective condition
 * options used for player-owned attack effects; no condition is persisted. */
export function monsterAttackTargetOffGuard(owner:Combatant,targetId:string,conditions:{has(name:string):boolean}):boolean{
 if(owner.id===targetId)return false;
 const bound=ownedElements(owner);
 if(!bound.length)return false;
 const scope=attackEphemeralScope(owner.id,targetId,conditions);
 const context:RuleContext={actorId:owner.id,targetIds:[targetId],source:bound[0].element.source,actionId:'check:attack',traits:{},options:scope.activeOptions,facts:scope.facts};
 const result=registry.collect(bound.map(x=>x.element),context);
 return result.issues.length===0&&result.modifiers.some(m=>m.selector==='ac'&&m.type==='circumstance'&&m.value===-2);
}
