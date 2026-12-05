// Typed, offline candidates for D's actor preparation and martial contracts.
// Pinned source schemas at 7d3884d3ef447afbb4434ec4d0802cceaa615ac7;
// native contract inspected at 78f439d8749e86047568460d37540047850c6d3d.
// No actor mutation, selection, equipment resize, or activation here.
import {createHash} from 'node:crypto';
import {parseContextualNumber,bindContextualNumber} from './foundry-contextual-number.mjs';
import {predicateShape} from './foundry-predicate-shape.mjs';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
const own=(v,k)=>Object.hasOwn(v,k);
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const text=v=>typeof v==='string'&&v.trim().length>0;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const speeds=['land','fly','swim','climb','burrow'];
const senses=['bloodsense','darkvision','echolocation','electromagnetic-sense','greater-darkvision','infrared-vision','lifesense','low-light-vision','magicsense','motion-sense','scent','see-invisibility','spiritsense','thoughtsense','tremorsense','truesight','wavesense'];
const precise=new Set(['darkvision','echolocation','greater-darkvision','infrared-vision','low-light-vision','see-invisibility','truesight']);
const unlimited=new Set(['darkvision','greater-darkvision','low-light-vision','see-invisibility']);
const sizes=new Map([['tiny','Tiny'],['small','Small'],['sm','Small'],['medium','Medium'],['med','Medium'],['large','Large'],['lg','Large'],['huge','Huge'],['gargantuan','Gargantuan'],['grg','Gargantuan']]);
const sizeOrder=['Tiny','Small','Medium','Large','Huge','Gargantuan'];
const categories={attack:['simple','martial','advanced','unarmed'],defense:['unarmored','light','medium','heavy']};
const capRanks=new Map([['trained',2],['expert',4],['master',6],['legendary',8]]);
export const preparationSchemas={
 BaseSpeed:['selector','value','force','priority'],
 Sense:['selector','force','acuity','range','priority'],
 CreatureSize:['value','reach','resizeEquipment','minimumSize','maximumSize','priority'],
 DexterityModifierCap:['value','priority'],
 MartialProficiency:['kind','definition','sameAs','maxRank','value','visible','priority']
};
export const preparationNeeds={
 BaseSpeed:['owner-lifecycle','fresh-actor-speed-base','speed-candidate-arbitration'],
 Sense:['owner-lifecycle','complete-native-senses','sense-candidate-arbitration'],
 CreatureSize:['owner-lifecycle','fresh-size-and-reach-base','polymorph-provenance','geometry-and-inventory-resize'],
 DexterityModifierCap:['owner-lifecycle','fresh-native-dexterity-cap','native-armor-consumer'],
 MartialProficiency:['owner-lifecycle','fresh-category-rank-base','exact-item-definition-domain','synthetic-proficiency-slug-order']
};
const common=['key','ignored','label','slug','predicate'];
export function inspectPreparation(raw){
 if(!obj(raw)||!own(preparationSchemas,raw.key))return {issues:['unsupported-preparation-family']};
 const issues=[],numbers={},need=(ok,code)=>{if(!ok)issues.push(code);};
 for(const k of Object.keys(raw))need([...common,...preparationSchemas[raw.key]].includes(k),'unhandled-field:'+k);
 need(raw.ignored===undefined||raw.ignored===false,'invalid-ignored-flag');
 need(raw.label===undefined||typeof raw.label==='string','invalid-label');
 need(raw.slug===undefined||typeof raw.slug==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(raw.slug),'dynamic-slug');
 need(raw.priority===undefined||Number.isSafeInteger(raw.priority),'invalid-priority');
 const pred=predicateShape(own(raw,'predicate')?raw.predicate:[]);
 need(pred.status==='syntax-only','preparation-predicate:'+pred.code);
 function number(field,value,min,max,staticLevel=false){
  if(typeof value==='number'){need(integer(value,min,max),'invalid-preparation-number:'+field);return value;}
  const p=parseContextualNumber(value,{reviewConditionals:true});
  if(p.status==='blocked'||p.nativeGrammar==='unsupported-conditional'){issues.push('unsupported-preparation-number:'+field);return null;}
  if(staticLevel&&p.requiredReferences.some(r=>r!=='@actor.level')){issues.push('cross-speed-or-dynamic-base:'+field);return null;}
  numbers[field]=p;return value;
 }
 let candidate,definition;
 const force=()=>{need(raw.force===undefined||typeof raw.force==='boolean','invalid-force');return raw.force===true;};
 switch(raw.key){
  case 'BaseSpeed':
   need(speeds.includes(raw.selector),'literal-speed-selector');
   candidate={kind:'base-speed',selector:raw.selector,value:number('value',raw.value,0,10000,true),force:force()};break;
  case 'Sense':{
   need(senses.includes(raw.selector),'literal-sense-selector');
   need(raw.acuity===undefined||['precise','imprecise','vague'].includes(raw.acuity),'invalid-sense-acuity');
   need(precise.has(raw.selector)||raw.acuity!==undefined,'explicit-sense-acuity');
   // Even a redundant range on an unlimited sense needs review; don't silently
   // erase an unrecognized source formula. Absent range has pinned unlimited default.
   if(own(raw,'range')&&raw.range===null)issues.push('null-source-sense-range');
   const range=raw.range===undefined?null:number('range',raw.range,0,10000);
   candidate={kind:'sense',selector:raw.selector,acuity:precise.has(raw.selector)?'precise':raw.acuity,range:unlimited.has(raw.selector)?null:range,force:force()};
   break;
  }
  case 'CreatureSize':{
   const value=typeof raw.value==='number'?raw.value:sizes.get(raw.value);
   need(value===1||value===-1||sizeOrder.includes(value),'literal-size-or-single-step');
   need(raw.resizeEquipment===undefined||raw.resizeEquipment===false,'equipment-resize-unsupported');
   const minimumSize=sizes.get(raw.minimumSize),maximumSize=sizes.get(raw.maximumSize);
   need(raw.minimumSize===undefined||minimumSize!==undefined,'invalid-minimum-size');
   need(raw.maximumSize===undefined||maximumSize!==undefined,'invalid-maximum-size');
   need(!minimumSize||!maximumSize||sizeOrder.indexOf(minimumSize)<=sizeOrder.indexOf(maximumSize),'inverted-size-bounds');
   candidate={kind:'creature-size',value,resizeEquipment:false,...(minimumSize?{minimumSize}:{}),...(maximumSize?{maximumSize}:{})};
   if(raw.reach!==undefined&&raw.reach!==null){
    if(!obj(raw.reach)||Object.keys(raw.reach).length!==1||!['add','upgrade','override'].includes(Object.keys(raw.reach)[0]))issues.push('unsupported-reach-record');
    else{const [mode,operand]=Object.entries(raw.reach)[0];candidate.reach={mode,value:number('reach',operand,-10000,10000)};}
   }
   break;
  }
  case 'DexterityModifierCap':
   candidate={kind:'dex-cap',value:number('value',raw.value,-100,100)};break;
  case 'MartialProficiency':{
   const kind=raw.kind===undefined?'attack':raw.kind,cats=own(categories,kind)?categories[kind]:[];
   need(cats.length>0,'invalid-martial-kind');
   // A generated/default slug can collide with native proficiency definitions.
   need(typeof raw.slug==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(raw.slug)&&!cats.includes(raw.slug)&&!raw.slug.startsWith('weapon-base-')&&!raw.slug.startsWith('weapon-group-'),'explicit-distinct-martial-slug');
   definition=predicateShape(raw.definition);
   need(definition.status==='syntax-only','martial-definition:'+definition.code);
   need(raw.sameAs===undefined||cats.includes(raw.sameAs),'unsupported-martial-category-link');
   need(raw.maxRank===undefined||raw.sameAs!==undefined&&capRanks.has(raw.maxRank),'unsupported-martial-cap');
   need(raw.visible===undefined||typeof raw.visible==='boolean','invalid-martial-visibility');
   candidate={kind,slug:raw.slug,...(raw.value===undefined?{}:{value:number('value',raw.value,0,4)}),...(raw.sameAs===undefined?{}:{sameAs:raw.sameAs}),...(raw.maxRank===undefined?{}:{maxRank:capRanks.get(raw.maxRank)})};
   break;
  }
 }
 return {issues:[...new Set(issues)].sort(cmp),candidate,numbers,predicate:pred,...(definition?{definition}:{})};
}
export function buildPreparationHandoff(document,row,binding){
 const reject=code=>({status:'blocked',code});
 if(!document||!row||!binding||!hash(document.sourceFingerprint)||document.sourceFingerprint!==binding.sourceFingerprint||
  !hash(row.rawFingerprint)||row.rawFingerprint!==binding.rawFingerprint||row.rawFingerprint!==digest(row.raw)||
  row.sourceId!==document.id||!Number.isSafeInteger(row.index)||row.index<0||row.id!==document.id+'/rule:'+row.index||
  !document.occurrenceIds?.includes(row.id)||row.reviewOperation?.status!=='lowered-review')return reject('stale-preparation-binding');
 const raw=row.raw,checked=inspectPreparation(raw);
 if(checked.issues.length)return reject('unsupported-preparation-shape');
 const phase=raw.key==='MartialProficiency'?'applyAEs':'beforeDerived';
 if(binding.phase!==phase||!Number.isSafeInteger(binding.priority)||!integer(binding.order,0,Number.MAX_SAFE_INTEGER)||
  raw.priority!==undefined&&binding.priority!==raw.priority)return reject('explicit-preparation-phase-order-required');
 if(!(binding.options instanceof Map)||binding.numericFacts!==undefined&&!(binding.numericFacts instanceof Map))return reject('explicit-preparation-predicate-mapping-required');
 const p=translatePredicate(raw.predicate??[],binding.options,binding.numericFacts??new Map());
 if(p.status!=='candidate')return reject(p.code);
 const value={...checked.candidate};
 for(const [field,parsed] of Object.entries(checked.numbers)){
  // Runtime speed evaluator only accepts self:level, not other final speeds.
  if(raw.key==='BaseSpeed'&&parsed.requiredReferences.some(r=>!(binding.contextualFacts instanceof Map)||binding.contextualFacts.get(r)!=='self:level'))return reject('unmapped-static-speed-fact');
  const n=bindContextualNumber(field==='reach'?value.reach.value:raw[field],binding.contextualFacts);
  if(n.status!=='native-shape-review')return reject(n.code);
  if(field==='reach')value.reach={...value.reach,value:n.expression};
  else if(!(raw.key==='Sense'&&field==='range'&&unlimited.has(raw.selector)))value[field]=n.expression;
 }
 if(raw.key==='CreatureSize'){
  // Polymorph must be proved from the exact source's traits, not its name.
  if(typeof binding.polymorph!=='boolean')return reject('explicit-source-polymorph-provenance-required');
  value.polymorph=binding.polymorph;
 }
 if(raw.key==='MartialProficiency'){
  if(!(binding.definitionOptions instanceof Map)||binding.definitionNumericFacts!==undefined&&!(binding.definitionNumericFacts instanceof Map))return reject('explicit-item-definition-domain-required');
  const d=translatePredicate(raw.definition,binding.definitionOptions,binding.definitionNumericFacts??new Map());
  if(d.status!=='candidate')return reject(d.code);
  value.definition=d.predicate;
 }
 if(!text(document.id)||!text(document.revision)||!text(document.file)||!text(document.name))return reject('missing-preparation-provenance');
 return {status:'native-preparation-shape-review',sourceId:document.id,revision:document.revision,path:'system.rules.'+row.index,rawFingerprint:row.rawFingerprint,
  phase,contribution:{...value,priority:binding.priority,order:binding.order,predicate:p.predicate},
  reviewRequired:[...preparationNeeds[raw.key],'complete-root-inventory','source-prose','native-overlap','ownership']};
}
