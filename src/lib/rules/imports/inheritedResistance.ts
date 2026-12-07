import type {Combatant} from '../../../types/pf2e';
import {translatePredicate} from './foundryTranslation.mjs';
import {RuleRegistry} from '../core/ruleRegistry';
import {isPredicate} from '../core/predicates';
import type {RuleContext,RuleElement} from '../core/contracts';
import raw from '../../../data/compendium/runtime-resistance-feat-rules.json';

type Actor=Partial<Pick<Combatant,'id'|'side'|'className'|'level'|'feats'|'conditions'|'psychicPsyche'>>;
const norm=(s:string)=>s.trim().toLowerCase();
const registry=new RuleRegistry();
/** Closed expression vocabulary: no eval or general Foundry expression execution. */
export function resistanceValue(value:unknown,level:number):number|undefined{
 if(!Number.isSafeInteger(level)||level<1||level>20)return;
 if(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0)return value;
 switch(value){
 case 'floor(@actor.level/2)':return Math.floor(level/2);
 case 'max(1,floor(@actor.level/2))':return Math.max(1,Math.floor(level/2));
 case '@actor.level':return level;
 }
}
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
/** Ownership is established by the caller's acquired-feat gate. The adapter
 * executes only the exact reviewed source's Resistance occurrences. */
export function inheritedResistance(actor:Actor,sourceId:string):number{
 const level=actor.level??0;
 if(actor.side!=='pc'||!Number.isSafeInteger(level)||level<1||level>20)return 0;
 const record=raw.records.find(r=>r.id===sourceId);
 if(!record)return 0;
 const sourceClass=sourceId==='feats:UtRW3hYBTFG8HQLh'?'psychic':'druid';
 const minLevel=sourceId==='feats:qbH9ns3HMYBxIvEQ'?4:sourceId==='feats:0lieFKdwgNVXep7u'?2:1;
 if(actor.className?.trim().toLowerCase()!==sourceClass||level<minLevel||!actor.feats?.some(f=>f.category==='Class'&&norm(f.name)===norm(record.name)&&f.level<=level))return 0;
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
 const level=actor.level??0;
 if(actor.className?.trim().toLowerCase()!=='druid'||level<4)return 0;
 const record=raw.records.find(r=>r.id==='feats:qbH9ns3HMYBxIvEQ')!;
 const owns=actor.feats?.some(f=>f.category==='Class'&&norm(f.name)===norm(record.name)&&f.level>=4&&f.level<=level&&(!f.sourceBook||norm(f.sourceBook)===norm(record.publication.title)||norm(f.sourceBook)==='secrets of magic'));
 return owns?inheritedResistance(actor,record.id):0;
}
