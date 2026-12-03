import type {Combatant} from '../../../types/pf2e';
import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {compileRollTwice} from '../../../../experiments/foundry-compat/roll-twice.mjs';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import {checkedDie,resolveCheck,type DieRoller} from '../resolution/checks';
import catalog from '../../../data/compendium/runtime-combat-option-rules.json';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const sourceId='spell-effects:fpGDAz2v5PG0zUSl';
/** This only translates the existing active Sure Strike fortune component.
 * Concealment, penalties, immunity and consumption remain caller-owned.
 * Roll substitution precedence remains the existing Strike caller's policy. */
export function resolveSureStrikeFortune(ownerId:string,active:boolean,mode?:FoundryRiderMode){
 const legacy={active,mode:'native' as const,issues:[] as RuleIssue[]};
 if(foundryRiderMode(mode)!=='translated')return legacy;
 if(!active)return {...legacy,mode:'inactive' as const};
 try{
  const record=catalog.records.find(r=>r.id===sourceId);
  if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||catalog.revision!==revision||!record||record.type!=='effect'||record.parentId!==null||record.publication.license!=='ORC'||record.system.rules.length!==2)throw Error('Unreviewed Sure Strike source');
  const rule=compileRollTwice(record.system.rules[0],{selectors:new Map([['attack-roll','attack']])});
  if(rule.status!=='candidate'||!('predicate' in rule)||!isPredicate(rule.predicate)||rule.keep!=='higher'||rule.selector!=='attack')throw Error('Unsupported Sure Strike fortune');
  const source:RuleSource={id:record.id,kind:'condition',name:record.name,edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+record.file};
  const ctx:RuleContext={actorId:ownerId,targetIds:[],source,actionId:'check:attack',traits:{},options:[],facts:{}};
  if(!matchesPredicate(rule.predicate,ctx))throw Error('Unmatched Sure Strike predicate');
  return {active:true,mode:'translated' as const,sourceId:sourceId+'/rule:0',issues:[] as RuleIssue[]};
 }catch(error){return {...legacy,mode:'fallback' as const,issues:[{code:'foundry-fortune-fallback',ruleId:sourceId+'/rule:0',message:error instanceof Error?error.message:'Translation failed'}]};}
}
export function rollObservedAttackNatural(ownerId:string,active:boolean,roll:DieRoller,mode?:FoundryRiderMode){
 const fortune=resolveSureStrikeFortune(ownerId,active,mode);
 // Never catch after consuming dice: no accidental extra rolls on failure.
 if(fortune.mode==='translated'){
  const check=resolveCheck({baseModifier:0,dc:10,fortune:fortune.sourceId},roll);
  return {natural:check.natural,dice:check.dice,fortune};
 }
 const first=checkedDie(roll,20),dice=fortune.active?[first,checkedDie(roll,20)]:[first];
 return {natural:Math.max(...dice),dice,fortune};
}
