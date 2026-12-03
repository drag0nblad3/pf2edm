import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {compileActiveModifier} from '../../../../experiments/foundry-compat/active-modifier.mjs';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import catalog from '../../../data/compendium/runtime-active-modifier-rules.json';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const sources={
 bless:{id:'spell-effects:Gqy7K6FnbLtwGpud',index:1,count:2,selectors:['attack-roll'],slug:'bless',value:1},
 bane:{id:'spell-effects:UTLp7omqsiC36bso',index:0,count:1,selectors:['attack'],value:-1},
 courageous:{id:'spell-effects:beReeFroAx24hj83',index:0,count:4,selectors:['attack-roll','damage'],value:1},
 courageousFear:{id:'spell-effects:beReeFroAx24hj83',index:1,count:4,selectors:['saving-throw'],value:1},
} as const;
type Key=keyof typeof sources;
type Domain='attack'|'damage'|'save-fear';
type Result={value:number;mode:'native'|'inactive'|'translated'|'fallback';issues:RuleIssue[]};
/** Existing native effect observation controls applicability. A supplied
 * fear-save domain is explicit context, not a global saving throw buff. */
export function resolveObservedStatusModifier(key:Key,domain:Domain,observed:number,ownerId:string,mode?:FoundryRiderMode):Result{
 const original={value:observed,mode:'native' as const,issues:[] as RuleIssue[]};
 if(foundryRiderMode(mode)!=='translated')return original;
 if(observed===0)return {...original,mode:'inactive'};
 const spec=sources[key],ruleId=spec.id+'/rule:'+spec.index;
 try{
  const record=catalog.records.find(r=>r.id===spec.id);
  if(!ownerId||catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||catalog.revision!==revision||!record||record.type!=='effect'||record.parentId!==null||record.publication.license!=='ORC'||record.system.rules.length!==spec.count||observed!==spec.value)throw Error('Unreviewed observed status modifier');
  const expected=domain==='attack'?key==='bane'?'attack':'attack-roll':domain==='damage'?'damage':'saving-throw';
  if(!(spec.selectors as readonly string[]).includes(expected)||(domain==='save-fear')!==(key==='courageousFear'))throw Error('Unbound effect check domain');
  const rule=record.system.rules[spec.index],fear=key==='courageousFear';
  if(!rule||!('selector' in rule)||JSON.stringify(Array.isArray(rule.selector)?rule.selector:[rule.selector])!==JSON.stringify(spec.selectors)||JSON.stringify('predicate' in rule?rule.predicate:[])!==JSON.stringify(fear?['fear']:[]))throw Error('Unreviewed effect selector or predicate');
  const compiled=compileActiveModifier(rule,{selector:domain,selectors:new Map([[expected,domain]]),options:new Map(fear?[['fear','fear']]:[]),...('slug' in spec?{slug:spec.slug}:{})});
  if(compiled.status!=='candidate'||!('predicate' in compiled)||!isPredicate(compiled.predicate)||!compiled.value||compiled.value.references.length)throw Error('Unsupported status modifier');
  const source:RuleSource={id:record.id,name:record.name,kind:'condition',edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+record.file};
  const ctx:RuleContext={actorId:ownerId,targetIds:[],source,actionId:'check:'+domain,traits:{},options:fear?['fear']:[],facts:{}};
  if(!matchesPredicate(compiled.predicate,ctx))throw Error('Unmatched effect predicate');
  const value=compiled.value.evaluate(new Map());
  if(value!==spec.value)throw Error('Unexpected effect value');
  return {value,mode:'translated',issues:[]};
 }catch(error){return {...original,mode:'fallback',issues:[{code:'foundry-active-modifier-fallback',ruleId,message:error instanceof Error?error.message:'Translation failed'}]};}
}
