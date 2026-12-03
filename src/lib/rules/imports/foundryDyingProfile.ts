import {heritageGrantsDiehard,heritageRecoveryDC} from './foundryHeritageRecovery';
import type {Combatant} from '../../../types/pf2e';
import type {RuleIssue,RuleContext} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import {compileDerived,resolveDerived} from '../../../../experiments/foundry-compat/derived-state.mjs';
import catalog from '../../../data/compendium/runtime-dying-derived-rules.json';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const toughness='feats:AmP0qu7c5dlBSath',diehard='feats:I0BhPWqYf1bbzEYg';
const bindings=new Map([
 ['system.attributes.dying.recoveryDC',{slot:'recoveryBase',kind:'integer',phases:['applyAEs'],modes:['subtract']}],
 ['system.attributes.dying.max',{slot:'dyingMax',kind:'integer',phases:['applyAEs'],modes:['upgrade']}]
]);
type Owner=Pick<Combatant,'id'|'feats'|'foundryHeritageId'>;
/** Fresh base, never imported sheet totals. Toughness HP is intentionally
 * excluded. Diehard is a new opt-in behavior, not a native parity claim. */
export function resolveDyingProfile(owner:Owner,dying:number,doomed:number,explicit?:FoundryRiderMode){
 const legacyToughness=owner.feats?.some(f=>f.name.toLowerCase()==='toughness')??false;
 const legacy={recoveryDC:10+dying-Number(legacyToughness),deathAt:Math.max(1,4-doomed),dyingMax:4};
 const issues:RuleIssue[]=[],mode=foundryRiderMode(explicit);
 if(mode==='native')return {...legacy,mode,translated:0,issues};
 if(!Number.isSafeInteger(dying)||dying<0||!Number.isSafeInteger(doomed)||doomed<0)return {...legacy,mode,translated:0,issues:[{code:'foundry-dying-pilot-fallback',ruleId:owner.id,message:'Invalid condition value'}]};
 try{
  if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||catalog.revision!==revision)throw Error('Unreviewed dying catalog');
  const candidates=[],contexts=new Map<string,RuleContext>();
  for(const record of catalog.records){
   const index=record.id===toughness?1:record.id===diehard?0:-1;
   if(index<0||record.type!=='feat'||record.parentId!==null||record.publication.license!=='ORC'||record.system.actionType.value!=='passive')throw Error('Unreviewed source');
   const owned=owner.feats?.filter(f=>f.name.trim().toLowerCase()===record.name.toLowerCase()&&f.category==='General'&&f.ruleStatus!=='custom'&&(!f.sourceBook||f.sourceBook===record.publication.title)&&(f.actions===undefined||f.actions==='passive'))??[];
   if(!owned.length&&!(record.id===diehard&&heritageGrantsDiehard(owner)))continue;
   // Duplicate acquisition records for a nonrepeatable general feat never stack.
   const c=compileDerived(record.system.rules[index],bindings);
   if(c.status!=='candidate'||!('predicate' in c)||!isPredicate(c.predicate))throw Error('Unsupported dying contribution');
   const id=JSON.stringify([owner.id,record.id,index]);
   candidates.push({...c,id});
   contexts.set(id,{actorId:owner.id,targetIds:[],source:{id:record.id,name:record.name,kind:'feat',edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+record.file},actionId:'stat:dying',traits:{},options:[],facts:{}});
  }
  const result=resolveDerived(new Map([['recoveryBase',10],['dyingMax',4]]),candidates,{phase:'applyAEs',factsFor:()=>new Map(),matches:(p:unknown,id:string)=>{
   const ctx=contexts.get(id);
   if(!ctx||!isPredicate(p))throw Error('Unverified dying predicate');
   return matchesPredicate(p,ctx);
  }});
  const max=result.values.get('dyingMax'),base=result.values.get('recoveryBase');
  if((max!==4&&max!==5)||(base!==9&&base!==10))throw Error('Unexpected derived dying values');
  // Preserve old recovery semantics for saves with insufficient source metadata.
  const recoveryDC=heritageRecoveryDC(owner,legacyToughness&&base===10?9:base,dying);
  if(legacyToughness&&base===10)issues.push({code:'foundry-dying-pilot-fallback',ruleId:toughness+'/rule:1',message:'Legacy Toughness ownership lacks reviewed metadata'});
  return {recoveryDC,deathAt:Math.max(1,max-doomed),dyingMax:max,mode,translated:result.trace.length,issues};
 }catch(error){
  issues.push({code:'foundry-dying-pilot-fallback',ruleId:owner.id,message:error instanceof Error?error.message:'Translation failed'});
  return {...legacy,mode,translated:0,issues};
 }
}
