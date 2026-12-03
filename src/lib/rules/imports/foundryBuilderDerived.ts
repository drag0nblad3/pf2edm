import type {ImportedFeat,ProficiencyRank,SaveKey} from '../../../types/pf2e';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import {compileValue} from '../../../../experiments/foundry-compat/dynamic-value.mjs';
import {compileDerived,resolveDerived} from '../../../../experiments/foundry-compat/derived-state.mjs';
import {translateRule} from './foundryTranslation.mjs';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';
import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import dyingCatalog from '../../../data/compendium/runtime-dying-derived-rules.json';
import catalog from '../../../data/compendium/runtime-builder-derived-rules.json';

export type CannyAcumenChoice=SaveKey|'perception';
export const cannyAcumenChoices:readonly CannyAcumenChoice[]=['fortitude','reflex','will','perception'];
export function isCannyAcumenChoice(value:unknown):value is CannyAcumenChoice{return cannyAcumenChoices.includes(value as CannyAcumenChoice);}
export const isCannyAcumen=(name:string)=>name.trim().toLowerCase()==='canny acumen';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Bases={hp:number;ranks:Record<CannyAcumenChoice,ProficiencyRank>};
type BuilderFeat=Pick<ImportedFeat,'id'|'name'|'category'|'actions'|'sourceBook'|'level'|'ruleStatus'>;
const sourceMatches=(f:BuilderFeat,name:string,title:string,level:number)=>f.name.trim().toLowerCase()===name.toLowerCase()&&f.category==='General'&&f.level<=level&&f.level>=1&&f.ruleStatus!=='custom'&&(!f.sourceBook||f.sourceBook===title)&&(f.actions===undefined||f.actions==='passive');
const catalogVerified=(c:{schemaVersion:number;upstream:string;revision:string})=>c.schemaVersion===1&&c.upstream==='foundryvtt/pf2e'&&c.revision===revision;
const pathFor=(choice:CannyAcumenChoice)=>choice==='perception'?'system.perception.rank':'system.saves.'+choice+'.rank';
const context=(r:{id:string;name:string;file:string}):RuleContext=>{
 const source:RuleSource={id:r.id,kind:'feat',name:r.name,edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+r.file};
 return {actorId:'builder-draft',targetIds:[],source,actionId:'builder:derived',traits:{},options:[],facts:{}};
};
/** Only fresh builder-owned class ranks and HP are eligible. Do not call on
 * imported or saved final stats. Missing choices are never inferred. */
export function resolveFreshBuilderDerived(bases:Bases,feats:readonly BuilderFeat[],level:number,choice?:CannyAcumenChoice,explicit?:FoundryRiderMode){
 const legacyHp=bases.hp+(feats.some(f=>f.name.toLowerCase()==='toughness')?level:0);
 const mode=foundryRiderMode(explicit),issues:RuleIssue[]=[];
 let hp=legacyHp,ranks={...bases.ranks},hpTranslated=false,cannyApplied=false;
 if(mode!=='translated')return {hp,ranks,hpTranslated,cannyApplied,issues};
 if(!Number.isSafeInteger(level)||level<1||level>20||!Number.isSafeInteger(bases.hp)||Object.values(bases.ranks).some(r=>![0,2,4,6,8].includes(r)))return {hp,ranks,hpTranslated,cannyApplied,issues:[{code:'foundry-builder-base',ruleId:'builder',message:'Invalid fresh builder base'}]};
 if(feats.some(f=>f.name.toLowerCase()==='toughness')){
  const r=dyingCatalog.records.find(r=>r.id==='feats:AmP0qu7c5dlBSath')!;
  try{
   if(!catalogVerified(dyingCatalog)||!r||r.parentId!==null||r.publication.license!=='ORC'||r.system.actionType.value!=='passive'||!feats.some(f=>sourceMatches(f,r.name,r.publication.title,level)))throw Error('Unreviewed Toughness ownership');
   const rule=r.system.rules[0],value=compileValue(rule.value).evaluate(new Map([['@actor.level',level]]));
   const translated=translateRule(r,{...rule,value},0,{selectors:new Map([['hp','hp']]),options:new Map()} as any);
   if(translated.status!=='candidate'||!('modifier' in translated)||!translated.modifier||!isPredicate(translated.modifier.predicate))throw Error('Unsupported Toughness HP rule');
   const m=translated.modifier;
   if(!['item','status','circumstance','untyped'].includes(m.type)||!Number.isSafeInteger(m.value))throw Error('Unsupported HP modifier');
   const numeric:NumericModifier={source:m.id,type:m.type as NumericModifier['type'],value:m.value,applicable:matchesPredicate(m.predicate,context(r))};
   hp=bases.hp+stackModifiers([numeric]).total;hpTranslated=true;
  }catch(error){issues.push({code:'foundry-builder-hp-fallback',ruleId:r?.id??'toughness',message:error instanceof Error?error.message:'Translation failed'});}
 }
 if(feats.some(f=>isCannyAcumen(f.name))){
  const r=catalog.records[0];
  try{
   if(!catalogVerified(catalog)||r.id!=='feats:i4yRvVwvXbGZDsD1'||r.parentId!==null||r.publication.license!=='ORC'||r.system.actionType.value!=='passive'||!feats.some(f=>sourceMatches(f,r.name,r.publication.title,level)))throw Error('Unreviewed Canny Acumen ownership');
   if(!isCannyAcumenChoice(choice))throw Error('Choose Fortitude, Reflex, Will or Perception explicitly');
   const choices=r.system.rules[0],raw=r.system.rules[1],path=pathFor(choice);
   if(choices.key!=='ChoiceSet'||choices.flag!=='cannyAcumen'||!Array.isArray(choices.choices)||!choices.choices.some(c=>c.value===path)||raw.path!=='{item|flags.system.rulesSelections.cannyAcumen}')throw Error('Unverified Canny Acumen choice binding');
   const contribution=compileDerived({...raw,path},new Map([[path,{slot:choice,kind:'rank',phases:['applyAEs'],modes:['upgrade']}]]));
   if(contribution.status!=='candidate'||!('predicate' in contribution)||!isPredicate(contribution.predicate))throw Error('Unsupported Canny Acumen rank contribution');
   const result=resolveDerived(new Map(Object.entries(bases.ranks)),[{...contribution,id:r.id+'/rule:1'}],{phase:'applyAEs',factsFor:()=>new Map([['@actor.level',level]]),matches:(p:unknown)=>isPredicate(p)&&matchesPredicate(p,context(r))});
   const rank=result.values.get(choice);
   if(![0,2,4,6,8].includes(rank))throw Error('Invalid derived proficiency');
   ranks[choice]=rank as ProficiencyRank;cannyApplied=true;
  }catch(error){issues.push({code:'foundry-builder-choice-blocked',ruleId:r.id+'/rule:1',message:error instanceof Error?error.message:'Translation failed'});}
 }
 return {hp,ranks,hpTranslated,cannyApplied,issues};
}
