import staticRanks from '../../../data/compendium/class-static-ranks.json';
import {characterSourceRevision} from '../../characterSourceFacts';
import type {ProficiencyRank} from '../../../types/pf2e';
import type {RuleContext} from '../core/contracts';
import {resolveFoundryFormula} from '../core/foundryFormula';
import {reviewedDerivedSlot,type DefenseRankCategory} from '../core/ownedDerivedAlterations';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {translatePredicate} from './foundryTranslation.mjs';
import {ownedRecord} from './ownedChoiceGrants';
import type {SourceRecord} from './runtimeModifiers';

type Ranks=Readonly<Record<DefenseRankCategory,ProficiencyRank>>;
const categories=['unarmored','light','medium','heavy'] as const;
const validRank=(n:unknown):n is ProficiencyRank=>typeof n==='number'&&[0,2,4,6,8].includes(n);
const active=(r:SourceRecord)=>r.system.rules.filter(rule=>rule.ignored!==true);
const source=(id:string)=>{const r=ownedRecord(id);return r&&!r.parentId&&['ORC','OGL'].includes(r.publication.license)?r:undefined;};
const choiceFlag=(r:SourceRecord,rule:Record<string,unknown>)=>typeof rule.flag==='string'?rule.flag:r.name.replace(/[^a-zA-Z0-9 ]/g,'').split(/ +/).filter(Boolean).map((w,i)=>i?w[0].toUpperCase()+w.slice(1):w.toLowerCase()).join('');
const rankPath=(path:string)=>reviewedDerivedSlot(path)?.startsWith('rank:');
function rankContext(r:SourceRecord,level:number,defenses?:Ranks,selection?:string){
 if(!Number.isSafeInteger(level)||level<1||level>20||defenses&&!categories.every(k=>validRank(defenses[k])))return;
 const options=new Map<string,string>(),held:string[]=[];
 const facts:Record<string,number>={'self:level':level};
 for(const key of categories){
  if(!defenses)continue;
  const rank=defenses[key]/2;
  facts['self:defense:'+key+':rank']=rank;
  for(let n=0;n<=4;n++){
   const option='defense:'+key+':rank:'+n;options.set(option,option);
   if(n===rank)held.push(option);
  }
 }
 const choices=publishedChoices(r);
 if(selection!==undefined){
  if(!choices||choices.rows.filter(row=>row.value===selection).length!==1)return;
  if(choices.rollOption)for(const row of choices.rows){
   const option=choices.rollOption+':'+row.value;
   options.set(option,option);if(row.value===selection)held.push(option);
  }
 }
 const context:RuleContext={actorId:'preparation',targetIds:[],source:{id:r.id,name:r.name,kind:'feat'},actionId:'prepare-rank',traits:{},options:held,facts};
 return {context,options};
}
function holds(raw:unknown,prepared:NonNullable<ReturnType<typeof rankContext>>):boolean|undefined{
 if(raw===undefined)return true;
 const numeric=new Map(Object.keys(prepared.context.facts).map(k=>[k,k]));
 const translated=translatePredicate(raw,prepared.options,numeric);
 if(translated.status!=='candidate'||!isPredicate(translated.predicate))return;
 return matchesPredicate(translated.predicate,prepared.context);
}
function publishedChoices(r:SourceRecord){
 // Only the ChoiceSet consumed by rank upgrades, not unrelated saved choices
 // on the same feat (for example deity or class DC ability).
 const upgrades=active(r).filter(rule=>rule.key==='ActiveEffectLike'&&rule.mode==='upgrade'&&typeof rule.path==='string');
 const choices=active(r).filter(rule=>rule.key==='ChoiceSet'&&upgrades.some(upgrade=>
  String(upgrade.path).includes('{item|flags.system.rulesSelections.'+choiceFlag(r,rule)+'}')||
  typeof rule.rollOption==='string'&&Array.isArray(upgrade.predicate)&&upgrade.predicate.some(p=>typeof p==='string'&&p.startsWith(rule.rollOption+':'))));
 if(choices.length!==1||Object.keys(choices[0]).some(k=>!['key','choices','flag','ignored','adjustName','prompt','rollOption'].includes(k)))return;
 const rule=choices[0],configured=!Array.isArray(rule.choices);let rows:unknown[];
 if(Array.isArray(rule.choices))rows=rule.choices;
 else {
  // Configured save choices are validated on acquisition by the published
  // choice walker. On an existing sheet, only reapply its explicit selection;
  // never reconstruct the pre-acquisition rank from its now-upgraded value.
  const config=rule.choices as {config?:unknown;predicate?:unknown}|undefined;
  if(config?.config!=='saves'||Object.keys(config).some(k=>k!=='config'&&k!=='predicate')||!Array.isArray(config.predicate))return;
  rows=['fortitude','reflex','will'].map(value=>({value,predicate:JSON.parse(JSON.stringify(config.predicate).replaceAll('{choice|value}',value))}));
 }
 if(!rows.length||!rows.every(row=>row&&typeof row==='object'&&!Array.isArray(row)&&Object.keys(row).every(k=>['value','label','predicate'].includes(k))&&typeof (row as {value?:unknown}).value==='string'))return;
 return {flag:choiceFlag(r,rule),configured,rollOption:typeof rule.rollOption==='string'?rule.rollOption:undefined,rows:rows as {value:string;predicate?:unknown}[]};
}
/** Forced rank choices only: select exactly one candidate based on fresh
 * acquisition-time rank facts. Never select a genuinely optional choice. */
export function forcedPublishedRankChoice(id:string,level:number,defenses:Ranks):string|undefined{
 const r=source(id);if(!r)return;
 const prepared=rankContext(r,level,defenses),choices=publishedChoices(r);
 if(!prepared||!choices||choices.configured)return;
 const qualified=choices.rows.map(row=>({value:row.value,holds:holds(row.predicate,prepared)}));
 if(qualified.some(row=>row.holds===undefined))return;
 const eligible=qualified.filter(row=>row.holds);
 return eligible.length===1?eligible[0].value:undefined;
}
/** Shared projection of one already-resolved rank rule. The caller supplies
 * predicate truth from its acquisition/preparation context, not an assumed
 * truth value. Unrecognized properties and unknown facts fail closed. */
export function rankUpgradeOperand(rule:Readonly<Record<string,unknown>>,path:string,facts:RuleContext['facts'],holding:boolean|undefined):ProficiencyRank|undefined{
 if(!rankPath(path)||rule.key!=='ActiveEffectLike'||rule.mode!=='upgrade'||typeof rule.path!=='string'||rule.ignored===true||
  Object.keys(rule).some(k=>!['key','mode','path','predicate','priority','value','ignored'].includes(k))||
  rule.priority!==undefined&&!Number.isSafeInteger(rule.priority)||holding===undefined)return;
 const parts=rule.path.split(/\{item\|flags\.system\.rulesSelections\.[A-Za-z0-9]+\}/);
 if(rule.path!==path&&(parts.length!==2||!path.startsWith(parts[0])||!path.endsWith(parts[1])||path.length<=parts[0].length+parts[1].length))return;
 if(!holding)return 0;
 const result=resolveFoundryFormula(rule.value,facts);
 return result.ok&&validRank(result.value*2)?result.value*2 as ProficiencyRank:undefined;
}
/** One allowlisted rank floor, read from the owned pinned document. Caller
 * owns acquisition and determines the target and saved/forced selection.
 * Foundry stores rank 0..4; PF2EDM stores its proficiency modifier 0..8.
 * Do not interpret arbitrary actor properties or assume unknown predicates. */
export function publishedRankFloor(id:string,path:string,level:number,selection?:string,defenses?:Ranks):ProficiencyRank|undefined{
 const r=source(id);if(!r||!rankPath(path))return;
 const prepared=rankContext(r,level,defenses,selection);if(!prepared)return;
 const choices=publishedChoices(r);
 if(selection!==undefined&&(!choices||choices.rows.filter(row=>row.value===selection).length!==1))return;
 const upgrades=active(r).filter(rule=>rule.key==='ActiveEffectLike'&&rule.mode==='upgrade').filter(rule=>{
  if(typeof rule.path!=='string')return false;
  const resolved=selection!==undefined&&choices?rule.path.replace('{item|flags.system.rulesSelections.'+choices.flag+'}',selection):rule.path;
  return resolved===path;
 });
 if(!upgrades.length)return;
 let floor:ProficiencyRank=0;
 for(const rule of upgrades){
  const rank=rankUpgradeOperand(rule,path,prepared.context.facts,holds(rule.predicate,prepared));
  if(rank===undefined)return;
  floor=Math.max(floor,rank) as ProficiencyRank;
 }
 return floor;
}


/** Read one unconditional proficiency on an already acquired source. The
 * ownership caller still validates level, selection, grant edge and slot.
 * Rank-only roots have no Rule Element record to consult. */
export function publishedSubfeatureRank(id:string,path:string):ProficiencyRank|undefined{
 const slot=reviewedDerivedSlot(path);
 if(staticRanks.revision!==characterSourceRevision||!slot?.startsWith('rank:'))return;
 const selector=slot.split(':').at(-1);
 const rows=staticRanks.subfeatures.filter(row=>row.sourceId===id&&row.selector===selector);
 if(rows.length===1&&validRank(rows[0].rank))return rows[0].rank;
}

/** For sources requiring BOTH a training floor and a level-based upgrade.
 * A missing or unsupported upgrade must not look like a false predicate. */
export function publishedTrainingWithUpgrade(id:string,path:string,level:number):ProficiencyRank|undefined{
 const base=publishedSubfeatureRank(id,path),upgrade=publishedRankFloor(id,path,level);
 if(base===undefined||upgrade===undefined)return;
 return Math.max(base,upgrade) as ProficiencyRank;
}
