import type {Combatant} from '../../../types/pf2e';
import {translatePredicate} from './foundryTranslation.mjs';
import {RuleRegistry} from '../core/ruleRegistry';
import {isPredicate} from '../core/predicates';
import type {RuleContext,RuleElement} from '../core/contracts';
import {sourceRecords} from './runtimeModifiers';
import {isDniFeat} from '../../compendium/contentDni';
import raw from '../../../data/compendium/runtime-resistance-feat-rules.json';

type Actor=Partial<Pick<Combatant,'id'|'side'|'className'|'level'|'feats'|'conditions'|'psychicPsyche'>>;
const registry=new RuleRegistry();
import {resistanceValue} from './ownedDefenseTranslation';
export {resistanceValue} from './ownedDefenseTranslation';
/** Authoritative actor state, shared by reviewed resistance rules.
 * Unknown state is unbound, not implicitly false. */
export function resistanceActorOptions(actor:Actor){
 const options=new Map<string,string>(),activeOptions:string[]=[];
 if(actor.conditions!==undefined){
  options.set('self:effect:rage','self:effect:rage');
  if(actor.conditions.some(c=>c.name==='Raging'))activeOptions.push('self:effect:rage');
 }
 if(actor.psychicPsyche!==undefined&&actor.conditions!==undefined){
  options.set('self:effect:unleash-psyche','self:effect:unleash-psyche');
  if(actor.psychicPsyche.activeTurns&&!actor.conditions.some(c=>c.name==='Unconscious'))activeOptions.push('self:effect:unleash-psyche');
 }
 return {options,activeOptions};
}
/** Acquired source identity or an unambiguous legacy class feat is the authority. The reviewed
 * class and level constraints are retained at this adapter boundary. */
export function inheritedResistance(actor:Actor,sourceId:string):number{
 const level=actor.level??0;
 if(actor.side!=='pc'||!Number.isSafeInteger(level)||level<1||level>20)return 0;
 const record=raw.records.find(r=>r.id===sourceId);
 if(!record||isDniFeat(record.name,sourceId))return 0;
 const sourceClasses=sourceId==='feats:UtRW3hYBTFG8HQLh'?['psychic']:sourceId==='feats:0lieFKdwgNVXep7u'?['alchemist','druid']:['druid'];
 const minLevel=sourceId==='feats:qbH9ns3HMYBxIvEQ'?4:sourceId==='feats:0lieFKdwgNVXep7u'?2:1;
 if(!sourceClasses.includes(actor.className?.trim().toLowerCase()??'')||level<minLevel||
    !actor.feats?.some(f=>f.category==='Class'&&f.level>=minLevel&&f.level<=level&&
      (f.actions===undefined||f.actions==='passive')&&
      (!f.publishedFeatSourceId||f.publishedFeatSourceId===sourceId)&&(!f.sourceLink||f.sourceLink.documentId===sourceId)&&
      (sourceRecords(f,raw,{requireCompendiumId:true}).some(r=>r.id===sourceId)||
       (!f.publishedFeatSourceId&&!f.sourceLink&&(!f.id.startsWith('feats:')||f.id===sourceId)&&f.name.trim().toLowerCase()===record.name.trim().toLowerCase()))))return 0;
 const scope=resistanceActorOptions(actor);
 const elements:RuleElement[]=[];
 for(const [index,rule] of record.system.rules.entries()){
  if(rule.key!=='Resistance'||Object.keys(rule).some(k=>!['key','type','value','predicate'].includes(k)))continue;
  const predicate=translatePredicate(rule.predicate??[],scope.options);
  if(predicate.status!=='candidate'||!('predicate' in predicate)||!isPredicate(predicate.predicate))continue;
  const value=resistanceValue(rule.value,level);
  if(value===undefined||typeof rule.type!=='string')continue;
  elements.push({id:JSON.stringify([actor.id??'resistance-owner',record.id,index]),type:'Resistance',
    source:{id:record.id,kind:'feat',name:record.name,edition:record.publication.remaster?'remaster':'legacy',
      origin:'foundryvtt/pf2e@'+raw.revision+':'+record.file},predicate:predicate.predicate,
    data:{type:rule.type,value}});
 }
 const subjectId=actor.id??'resistance-owner';
 const ctx:RuleContext={actorId:subjectId,targetIds:[],actionId:'damage:resistance',
   source:{id:'damage:resistance',kind:'basic',name:'Damage mitigation'},traits:{},facts:{},options:scope.activeOptions,
   roll:{id:'damage:mitigation',kind:'damage',selector:'damage-mitigation',subjectId}};
 const collected=registry.collect(elements,ctx);
 return Math.max(0,...collected.damageDefenses.map(d=>d.value));
}
export function druidFireResistance(actor:Actor):number{
 return inheritedResistance(actor,'feats:qbH9ns3HMYBxIvEQ');
}
