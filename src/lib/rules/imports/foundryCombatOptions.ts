import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {compileRollOption,projectCheckOptions} from '../../../../experiments/foundry-compat/roll-options.mjs';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import catalog from '../../../data/compendium/runtime-combat-option-rules.json';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Result={active:boolean;mode:'native'|'translated'|'fallback'|'inactive';issue?:RuleIssue};
/** Only the caller's observed activation is authoritative. The option is
 * projected for this roll; never persisted, never allowed to grant effects. */
export function resolveObservedRollOption(ownerId:string,source:RuleSource,occurrence:string,rule:Record<string,unknown>,binding:{domain:'all'|'damage';option:string;toggleable:boolean},observed:boolean,explicit?:FoundryRiderMode):Result{
 if(foundryRiderMode(explicit)!=='translated')return {active:observed,mode:'native'};
 try{
   if(!ownerId||!occurrence||typeof observed!=='boolean'||rule.key!=='RollOption'||rule.option!==binding.option||(rule.domain??'all')!==binding.domain||
    (rule.toggleable===true)!==binding.toggleable||Object.keys(rule).some(k=>!['key','option','domain','toggleable'].includes(k)))throw Error('Unreviewed option binding');
   // An inactive constant source is absent, not a contribution with false.
   if(!binding.toggleable&&!observed)return {active:false,mode:'inactive'};
   const candidate=compileRollOption(rule,{domains:new Map([[binding.domain,binding.domain]]),options:new Map([[binding.option,binding.option]])});
   if(candidate.status!=='candidate'||!('predicate' in candidate)||!isPredicate(candidate.predicate))throw Error('Unsupported option projection');
   const id=JSON.stringify([ownerId,occurrence]);
   const result=projectCheckOptions(new Set<string>(),new Set([binding.domain]),[{...candidate,id,ownerId}],{
     ownerId,matches:(predicate:unknown,_id:string,_domain:string,options:Set<string>)=>{
       const ctx:RuleContext={actorId:ownerId,targetIds:[],source,actionId:'basic:strike',traits:{},options:[...options],facts:{}};
       return isPredicate(predicate)&&matchesPredicate(predicate,ctx);
     },
     toggleFor:(candidateId:string)=>candidateId===id?{ownerId,ruleInstanceId:id,confirmed:true,value:observed}:undefined
   });
   return {active:result.options.has(binding.option),mode:'translated'};
 }catch(error){return {active:observed,mode:'fallback',issue:{code:'foundry-roll-option-fallback',ruleId:occurrence,message:error instanceof Error?error.message:'Translation failed',source}};}
}
/** The existing native Raging condition owns its duration, temp HP and
 * initiation. Only the exact effect's literal RollOption is inherited. */
export function resolveRageRollOption(ownerId:string,raging:boolean,explicit?:FoundryRiderMode):Result{
 if(foundryRiderMode(explicit)!=='translated')return {active:raging,mode:'native'};
 if(!raging)return {active:false,mode:'inactive'};
 const record=catalog.records[0],occurrence='feat-effects:z3uyCMBddrPK5umr/rule:3';
 if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||catalog.revision!==revision||record?.id!=='feat-effects:z3uyCMBddrPK5umr'||record.type!=='effect'||record.parentId!==null||record.publication.license!=='ORC'||record.system.rules.length!==4){
   return {active:raging,mode:'fallback',issue:{code:'foundry-roll-option-fallback',ruleId:occurrence,message:'Unreviewed Rage source'}};
 }
 const source:RuleSource={id:record.id,name:record.name,kind:'condition',edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+record.file};
 return resolveObservedRollOption(ownerId,source,occurrence,record.system.rules[3],{domain:'all',option:'rage',toggleable:false},raging,explicit);
}
