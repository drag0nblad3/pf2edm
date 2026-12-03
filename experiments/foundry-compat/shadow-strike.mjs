// Shadow integration only: translate reviewed records and evaluate with the
// actual native predicate engine. Never mutates actors or replaces live riders.
import {compileDamageDice,materializeDamageDice} from './damage-dice.mjs';
import {matchesPredicate,isPredicate} from '../../src/lib/rules/core/predicates.ts';
const approved=new Set([
 'feats:AbgHCPWOKULeXrJ2/rule:0',
 'feats:JvTSfyCkG70bmY7f/rule:0',
 'feats:Mq6wjHaaqBnfScYe/rule:1',
 'feats:PFcg6OHheNy2dnoo/rule:0',
 'feats:hYu6XxARNJYdf8Qe/rule:0',
 'feats:oaqkhZ6c0Dbk78wi/rule:0',
 'feats:pr7e8xzrl8OLp6U9/rule:0'
]);
export function shadowStrikeRider(record,index,revision,scope){
 const id=record?.id+'/rule:'+index,skip=code=>({status:'skipped',code});
 if(revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||!approved.has(id)||
   record.type!=='feat'||record.parentId!==null||record.system?.actionType?.value!=='passive'||!['ORC','OGL'].includes(record.publication?.license))
   return skip('unreviewed-source');
 if(typeof scope?.ownerId!=='string'||!scope.ownerId||typeof scope?.targetId!=='string'||!scope.targetId||
    scope.acquisition?.ownerId!==scope.ownerId||scope.acquisition?.sourceId!==record.id||scope.acquisition?.active!==true||
    typeof scope.acquisition?.instanceId!=='string'||!scope.acquisition.instanceId||
    scope.baseIncludesRiders!==false||typeof scope.critical!=='boolean'||!(scope.options instanceof Map)||
    !(scope.facts instanceof Map)||!Array.isArray(scope.activeOptions)||!Array.isArray(scope.selectors))
   return skip('unverified-scope');
 const rule=record.system.rules[index];
 const selectors=new Map(scope.selectors.map(s=>[s,'strike-damage']));
 const c=compileDamageDice(rule,{selectors,selectedSelector:'strike-damage',options:scope.options});
 if(c.status!=='candidate')return skip(c.code??c.status);
 if(c.critical===true&&!scope.critical)return skip('critical-only');
 if(!isPredicate(c.predicate))return skip('invalid-native-predicate');
 const source={id:record.id,name:record.name,kind:'feat',edition:record.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+revision+':'+record.file};
 const context={actorId:scope.ownerId,targetIds:[scope.targetId],source,actionId:'basic:strike',traits:{},options:scope.activeOptions,facts:{}};
 if(!matchesPredicate(c.predicate,context))return skip('predicate-false');
 try{
   const rider=materializeDamageDice(c,{id:JSON.stringify([scope.ownerId,scope.acquisition.instanceId,id]),sourceId:record.id,facts:scope.facts,base:scope.base,applicable:true});
   if(!rider||rider.count>4||rider.category==='splash'||rider.criticalPolicy==='never-double')return skip('outside-native-rider-subset');
   return {status:'candidate',rider:{id:rider.id,source,count:rider.count,sides:rider.sides,type:rider.type,category:rider.category,criticalOnly:rider.criticalPolicy==='critical-only'}};
 }catch(e){if(e.code)return skip(e.code);throw e;}
}
