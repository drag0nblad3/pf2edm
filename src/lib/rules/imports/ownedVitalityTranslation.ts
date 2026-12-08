import type {RuleElement,RuleIssue,RuleSource} from '../core/contracts';
import type {SourceRecord} from './runtimeModifiers';

/** Native vitality-domain translation. These are candidate elements, not
 * acquisition or execution authority. Keep whole roots blocked until both
 * HP ownership and recovery roll consumers are migrated. */
export function translateVitalityRule(raw:Record<string,unknown>,level:number):Pick<RuleElement,'type'|'data'>|undefined{
 if(!Number.isSafeInteger(level)||level<1||level>20||
    (raw.ignored!==undefined&&raw.ignored!==false))return;
 if(raw.key==='FlatModifier'&&raw.selector==='hp'&&raw.value==='@actor.level'&&
    (raw.type===undefined||raw.type==='untyped')&&
    Object.keys(raw).every(k=>['key','selector','value','type','ignored'].includes(k)))
  return {type:'FlatModifier',data:{selector:'maximum-hp',type:'untyped',value:level}};
 if(raw.key==='ActiveEffectLike'&&raw.path==='system.attributes.dying.recoveryDC'&&raw.mode==='subtract'&&
    typeof raw.value==='number'&&Number.isSafeInteger(raw.value)&&raw.value>=1&&raw.value<=10&&
    Object.keys(raw).every(k=>['key','path','mode','value','ignored'].includes(k)))
  return {type:'ActiveEffectLike',data:{selector:'recovery-dc-base',mode:'subtract',value:raw.value}};
}

/** Compile the entire source or return no candidate elements. This is
 * deliberately not a second admission registry: callers must still prove
 * exact acquisition, base inclusion and native consumer coverage. */
export function compileVitalityRoot(record:SourceRecord,revision:string,actorId:string,level:number):{
 elements:RuleElement[];issues:RuleIssue[]
}{
 const issues:RuleIssue[]=[],elements:RuleElement[]=[];
 const issue=(code:string,index:number,message:string)=>issues.push({code,ruleId:record.id+'/rule:'+index,message});
 if(record.type!=='feat'||record.parentId!==null||record.system.actionType.value!=='passive'||
    !['ORC','OGL'].includes(record.publication.license)||!actorId||!revision||
    !Number.isSafeInteger(record.level)||!Number.isSafeInteger(level)||level<1||level>20||record.level!>level){
  issue('unbound-vitality-root',-1,'Expected a level-eligible passive source candidate');return {elements:[],issues};
 }
 const source:RuleSource={id:record.id,name:record.name,kind:'feat',edition:record.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+revision+':'+record.file};
 for(const [i,raw] of record.system.rules.entries()){
  if(raw.ignored===true)continue;
  const translated=translateVitalityRule(raw,level);
  if(!translated){issue('unbound-vitality-occurrence',i,'Unbound vitality rule '+String(raw.key));continue;}
  elements.push({id:JSON.stringify([actorId,record.id+'/rule:'+i]),source,...translated});
 }
 if(!elements.length&&!issues.length)issue('empty-vitality-root',-1,'No vitality candidate elements');
 return {elements:issues.length?[]:elements,issues};
}
