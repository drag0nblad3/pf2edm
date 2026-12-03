import type {Combatant,EnemyAbility,SaveKey} from '../../../types/pf2e';
import type {RuleContext,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import type {NumericModifier} from '../resolution/modifiers';
import {effectTraitScope} from './effectTraitScope';
import {translatePredicate} from './foundryTranslation.mjs';
import catalog from '../../../data/compendium/runtime-monster-save-rules.json';

const byId=new Map(catalog.records.map(r=>[r.id,r]));
const byParent=new Map<string,typeof catalog.records>();
for(const r of catalog.records){
 const list=byParent.get(r.parentId)??[];
 list.push(r);byParent.set(r.parentId,list);
}
/** Exact archived occurrence crosswalk for new compendium instances only.
 * Duplicate or unverified names never grant a source identity. */
export function publishedMonsterSaveSource(parentId:string,ability:{name:string;action:string;actions:number|null;text:string;slug?:string}):string|undefined{
 if(ability.action!=='passive'||ability.actions!==null||ability.text!=='')return;
 const matches=(byParent.get(parentId)??[]).filter(r=>r.name===ability.name&&r.slug===(ability.slug??null));
 return matches.length===1?matches[0].id:undefined;
}
/** Content binding to the existing effect-trait and typed modifier stages.
 * An old save or a custom monster with no archived occurrence is unchanged.
 * Never infer magical/tradition/origin context from a creature or damage type. */
export function monsterEffectSaveModifiers(actor:Pick<Combatant,'id'|'side'|'abilities'>,save:SaveKey,traits?:readonly string[]):NumericModifier[]{
 if(actor.side!=='enemy'||traits===undefined)return [];
 const scope=effectTraitScope(traits,catalog.domain);
 const candidates:NumericModifier[]=[];
 for(const ability of actor.abilities??[]){
  const id=ability.publishedSaveSourceId;
  if(!id||ability.type!=='passive'||ability.actions!=='free')continue;
  if((actor.abilities??[]).filter(a=>a.publishedSaveSourceId===id).length!==1)continue;
  const r=byId.get(id);
  if(!r||r.name!==ability.name||ability.description!=='Published rule (manual unless separately automated): '+r.name)continue;
  const rule=r.rule;
  if(rule.selector!=='saving-throw'&&rule.selector!==save)continue;
  if(rule.type!=='status'&&rule.type!=='circumstance')continue;
  const translated=translatePredicate(rule.predicate,scope.options);
  if(translated.status!=='candidate'||!isPredicate(translated.predicate))continue;
  const source:RuleSource={id:r.id,kind:'creature',name:r.name,edition:r.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+r.file};
  const ctx:RuleContext={actorId:actor.id,targetIds:[],source,actionId:'check:save',traits:{},facts:{},options:scope.activeOptions};
  if(!matchesPredicate(translated.predicate,ctx))continue;
  candidates.push({source:r.id+'/rule:0',type:rule.type,value:rule.value});
 }
 return candidates;
}
