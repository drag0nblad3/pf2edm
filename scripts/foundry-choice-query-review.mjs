// Bounded ChoiceSet query review. No raw query execution, compendium
// enumeration, acquired-item reads, or automatic candidate authorization.
// Pinned ChoiceSet schema/query implementation 7d3884d3ef447afbb4434ec4d0802cceaa615ac7.
import {createHash} from 'node:crypto';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
import {predicateShape} from './foundry-predicate-shape.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(v,k)=>Object.hasOwn(v,k);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=xs=>[...new Set(xs)].sort(cmp);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const slug=x=>typeof x==='string'&&/^[a-z][a-z0-9-]*$/.test(x);
const flag=x=>typeof x==='string'&&/^[A-Za-z0-9_-]+$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const weaponCategories=['simple','martial','advanced'];
const featCategories=['class','ancestry','skill','general','bonus','archetype','classfeature','ancestryfeature','deity','pfsboon','curse'];
const rarities=['common','uncommon','rare','unique'];
const level=x=>Number.isSafeInteger(x)&&x>=1&&x<=20;
export function inspectChoiceQuery(raw){
 if(!obj(raw)||raw.key!=='ChoiceSet'||!obj(raw.choices))return {issues:['unsupported-choice-query-shape']};
 const q=raw.choices,issues=[],need=(ok,code)=>{if(!ok)issues.push(code);};
 const owned=q.ownedItems===true,kind=owned?'owned-weapon-cohort':'reviewed-feat-cohort';
 const allowed=owned?['ownedItems','types','predicate','includeHandwraps']:['itemType','pack','filter','slugsAsValues'];
 need(Object.keys(q).every(k=>allowed.includes(k)),'unhandled-query-fields');
 if(owned){
  need(Array.isArray(q.types)&&q.types.length===1&&q.types[0]==='weapon','owned-weapon-type-required');
  need(q.includeHandwraps===undefined||q.includeHandwraps===false,'handwraps-query-context');
 }else{
  need(q.itemType===undefined||q.itemType==='feat','feat-query-type-required');
  need(q.pack==='pf2e.feats-srd','exact-feat-query-pack-required');
  need(q.slugsAsValues===undefined||q.slugsAsValues===false,'slug-choice-value-context');
 }
 const source=owned?(q.predicate===undefined?[]:q.predicate):q.filter;
 if(!Array.isArray(source)||source.length>128||!owned&&!source.length)return {issues:[...issues,'unsupported-query-predicate']};
 const filter={kind},andTraits=[],notTraits=[],anyTraits=[];
 const categories=owned?weaponCategories:featCategories;
 const atom=(x)=>{
  if(typeof x!=='string')return null;
  const m=/^item:(category|trait|rarity):([a-z][a-z0-9-]*)$/.exec(x);
  if(!m)return null;
  const [,type,value]=m;
  if(type==='category'&&!categories.includes(value)||type==='rarity'&&(owned||!rarities.includes(value)))return null;
  return {type,value};
 };
 const setOne=(key,values)=>{
  if(own(filter,key)){issues.push('repeated-query-filter:'+key);return;}
  filter[key]=sorted(values);
 };
 const add=(type,values,any)=>{
  if(type==='trait'){
   if(any){if(anyTraits.length)issues.push('multiple-trait-disjunctions');else anyTraits.push(...values);}
   else andTraits.push(...values);
  }else setOne(type==='category'?'categories':'rarities',values);
 };
 // A top-level predicate array is AND. An OR may only combine homogeneous
 // atomic options that the native bounded filter can represent.
 const visit=(p,depth=0)=>{
  if(depth>8){issues.push('query-predicate-budget');return;}
  const a=atom(p);
  if(a){add(a.type,[a.value],false);return;}
  if(!obj(p)||Object.keys(p).length!==1){issues.push('unsupported-query-statement');return;}
  if(Array.isArray(p.and)&&p.and.length>0&&p.and.length<=128){p.and.forEach(x=>visit(x,depth+1));return;}
  if(Array.isArray(p.or)&&p.or.length>0&&p.or.length<=128){
   const items=p.or.map(atom);
   if(items.every(x=>x&&x.type===items[0].type)){add(items[0].type,items.map(x=>x.value),true);return;}
  }
  const neg=atom(p.not);
  if(neg?.type==='trait'){notTraits.push(neg.value);return;}
  if(!owned){
   // Feat level zero is omitted by the pinned upstream option provider;
   // level bounds require separate cohort evidence and a non-feature scope.
   if(Array.isArray(p.lte)&&p.lte.length===2&&p.lte[0]==='item:level'&&(level(p.lte[1])||p.lte[1]==='self:level')){
    if(own(filter,'maxLevel'))issues.push('repeated-query-filter:maxLevel');
    else filter.maxLevel=p.lte[1]==='self:level'?'actor-level':p.lte[1];return;
   }
   if(Array.isArray(p.gte)&&p.gte.length===2&&p.gte[0]==='item:level'&&level(p.gte[1])){
    if(own(filter,'minLevel'))issues.push('repeated-query-filter:minLevel');else filter.minLevel=p.gte[1];return;
   }
  }
  issues.push('unsupported-query-statement');
 };
 source.forEach(x=>visit(x));
 for(const [k,v] of [['allTraits',andTraits],['anyTraits',anyTraits],['excludedTraits',notTraits]])if(v.length)filter[k]=sorted(v);
 if(typeof filter.maxLevel==='number'&&filter.minLevel>filter.maxLevel)issues.push('inverted-query-level-range');
 if(!owned&&(filter.maxLevel!==undefined||filter.minLevel!==undefined||filter.rarities)&&
  (!filter.categories||filter.categories.some(c=>!['class','ancestry','skill','general','bonus','archetype'].includes(c))))issues.push('feature-level-or-rarity-context');
 return {issues:sorted(issues),filter,scope:owned?'current exact physical inventory review':'explicit independently reviewed feat cohort',
  reviewRequired:owned?['exact-native-weapon-inventory','pending-and-nested-inventory-parity','source-choice-value-parity','choice-consumer-binding']:
   ['exact-pinned-candidate-cohort','source-option-parity','maximum-feat-takability','pending-acquisition-parity','choice-consumer-binding']};
}
export function buildOwnedWeaponChoiceDraft(document,row,binding){
 const reject=code=>({status:'blocked',code});
 if(!document||!row||!binding||!hash(document.sourceFingerprint)||binding.sourceFingerprint!==document.sourceFingerprint||
  !hash(row.rawFingerprint)||binding.rawFingerprint!==row.rawFingerprint||row.rawFingerprint!==digest(row.raw)||row.sourceId!==document.id||
  !Number.isSafeInteger(row.index)||row.index<0||row.id!==document.id+'/rule:'+row.index||!document.occurrenceIds?.includes(row.id)||
  row.reviewOperation?.status!=='lowered-review')return reject('stale-choice-query-binding');
 const raw=row.raw,checked=inspectChoiceQuery(raw);
 if(checked.issues.length||checked.filter.kind!=='owned-weapon-cohort'||!flag(raw.flag)||
  !Object.keys(raw).every(k=>['key','flag','choices','predicate','ignored','label','prompt','adjustName','allowNoSelection'].includes(k))||
  raw.adjustName!==undefined&&raw.adjustName!==false||raw.allowNoSelection!==undefined&&typeof raw.allowNoSelection!=='boolean')return reject('unsupported-owned-weapon-choice-shape');
 if(!(binding.options instanceof Map)||binding.numericFacts!==undefined&&!(binding.numericFacts instanceof Map))return reject('explicit-choice-predicate-mapping-required');
 const pred=translatePredicate(raw.predicate??[],binding.options,binding.numericFacts??new Map());
 if(pred.status!=='candidate')return reject(pred.code);
 return {status:'native-owned-weapon-choice-shape-review',choice:{occurrenceId:row.id,rawFingerprint:row.rawFingerprint,flag:raw.flag,
  predicate:pred.predicate,...(raw.allowNoSelection===true?{allowNoSelection:true}:{}),ownedWeaponFilter:{...checked.filter,revision:document.revision}},
  inventoryComplete:false,reviewRequired:checked.reviewRequired};
}
