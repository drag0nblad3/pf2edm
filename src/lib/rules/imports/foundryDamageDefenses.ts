import type {CharacterSheet} from '../../../types/pf2e';
import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {compileDamageDefense,materializeDamageDefense} from '../../../../experiments/foundry-compat/damage-defense.mjs';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import catalog from '../../../data/compendium/runtime-damage-defense-rules.json';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const reviewedHeritages=[
 {id:'heritages:5CqsBKCZuGON53Hk',ancestry:'dwarf',heritage:'forge dwarf',index:0,type:'fire',siblings:1},
 {id:'heritages:32oX6hHUY6K8N70Q',ancestry:'goblin',heritage:'charhide goblin',index:0,type:'fire',siblings:2},
 {id:'heritages:gQyPU441J3rGt8mD',ancestry:'goblin',heritage:'snow goblin',index:0,type:'cold',siblings:1},
 {id:'heritages:UV2sABrTC5teOXTE',ancestry:'dwarf',heritage:'strong-blooded dwarf',index:1,type:'poison',siblings:2},
 {id:'heritages:1dYDucCIaZpCJqBc',ancestry:'elf',heritage:'arctic elf',index:0,type:'cold',siblings:1},
 {id:'heritages:kiKxnKd7Dfegk9dM',ancestry:'elf',heritage:'desert elf',index:0,type:'fire',siblings:1}
] as const;
type RecordType=typeof catalog.records[number];
const verified=()=>catalog.schemaVersion===1&&catalog.upstream==='foundryvtt/pf2e'&&catalog.revision===revision&&new Set(catalog.records.map(r=>r.id)).size===catalog.records.length;
const norm=(s:string)=>s.trim().toLowerCase();
function materialize(record:RecordType,index:number,kind:'weakness'|'resistance',type:string,ownerId:string,fact:string,value:number){
 const rule=record.system.rules[index];
 if(!rule||rule.key!==(kind==='weakness'?'Weakness':'Resistance')||!('type' in rule)||rule.type!==type||!('value' in rule)||Object.keys(rule).some(k=>!['key','type','value'].includes(k)))throw Error('Unreviewed damage defense occurrence');
 const compiled=compileDamageDefense(rule,{types:new Set([type])});
 if(compiled.status!=='candidate'||!('predicate' in compiled)||!isPredicate(compiled.predicate)||compiled.kind!==kind||compiled.value?.references.length!==1||compiled.value.references[0]!==fact)throw Error('Unsupported damage defense translation');
 const source:RuleSource={id:record.id,name:record.name,kind:record.type==='heritage'?'ancestry':'condition',edition:record.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+revision+':'+record.file};
 const context:RuleContext={actorId:ownerId,targetIds:[],source,actionId:'damage:defense',traits:{},options:[],facts:{}};
 const entries=materializeDamageDefense(compiled,{ownerId,id:record.id+'/rule:'+index,facts:new Map([[fact,value]]),applicable:matchesPredicate(compiled.predicate,context)});
 const entry=entries[0];
 if(entries.length!==1||entry.kind!==kind||entry.type!==type||typeof entry.value!=='number'||!Number.isSafeInteger(entry.value)||entry.value<1||entry.value>20)throw Error('Unreviewed defense result');
 return {entry:{type:entry.type,value:entry.value},source,occurrenceId:entry.id};
}
/** Recompute a heritage resistance from a fresh sheet's exact selected
 * ancestry and heritage. Do not project on a restored combatant or infer
 * acquisition from prose. PC sheets have no baked resistance totals. */
export function resolveHeritageResistance(pc:Pick<CharacterSheet,'id'|'ancestry'|'heritage'|'level'>,mode?:FoundryRiderMode){
 const issues:RuleIssue[]=[];
 const inactive={resistances:[] as {type:string;value:number}[],issues};
 if(foundryRiderMode(mode)!=='translated'||typeof pc.ancestry!=='string'||typeof pc.heritage!=='string')return inactive;
 const binding=reviewedHeritages.find(r=>r.ancestry===norm(pc.ancestry)&&r.heritage===norm(pc.heritage));
 if(!binding)return inactive;
 try{
  const record=catalog.records.find(r=>r.id===binding.id);
  if(!verified()||!record||record.type!=='heritage'||record.parentId!==null||!['ORC','OGL'].includes(record.publication.license)||norm(record.name)!==binding.heritage||record.system.ancestry?.slug!==binding.ancestry||record.system.rules.length!==binding.siblings||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)throw Error('Unverified heritage resistance');
  const r=materialize(record,binding.index,'resistance',binding.type,pc.id,'@actor.level',pc.level);
  return {resistances:[r.entry],issues,source:r.source,occurrenceId:r.occurrenceId};
 }catch(error){issues.push({code:'foundry-heritage-defense-blocked',ruleId:binding.id,message:error instanceof Error?error.message:'Translation failed'});return inactive;}
}
/** Existing Frostbite Weakness condition already owns its duration and
 * rank. Only its literal Weakness contribution is translated. */
export function resolveFrostbiteWeakness(ownerId:string,rank:number,mode?:FoundryRiderMode){
 const entry={type:'bludgeoning',value:rank},issues:RuleIssue[]=[];
 if(foundryRiderMode(mode)!=='translated')return {entry,mode:'native' as const,issues};
 try{
  const record=catalog.records.find(r=>r.id==='spell-effects:DdqWMj7cuf4S1bgr');
  if(!verified()||!record||record.type!=='effect'||record.parentId!==null||record.publication.license!=='ORC'||record.system.rules.length!==1||!Number.isSafeInteger(rank)||rank<1||rank>10)throw Error('Unverified Frostbite effect');
  const r=materialize(record,0,'weakness','bludgeoning',ownerId,'@item.level',rank);
  return {...r,mode:'translated' as const,issues};
 }catch(error){issues.push({code:'foundry-weakness-fallback',ruleId:'spell-effects:DdqWMj7cuf4S1bgr/rule:0',message:error instanceof Error?error.message:'Translation failed'});return {entry,mode:'fallback' as const,issues};}
}
