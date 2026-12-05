// Offline review only: fixed item property candidates for Agent A's
// OwnedItemAlteration and exact Runic Weapon shadow contracts.
import {createHash} from 'node:crypto';
import {parseContextualNumber,bindContextualNumber} from './foundry-contextual-number.mjs';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const lit=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const commonModes=['add','subtract','remove','upgrade','downgrade','override'];
// Explicit pinned D contract (78f439d8749e86047568460d37540047850c6d3d). This is not a generic Foundry path registry.
const properties=new Map([
 ['check-penalty',{types:['armor'],modes:commonModes}],
 ['speed-penalty',{types:['armor','shield'],modes:commonModes}],
 ['dex-cap',{types:['armor'],modes:commonModes}],
 ['runes-potency',{types:['weapon'],modes:['upgrade'],min:0,max:3}],
 ['damage-dice',{types:['weapon'],modes:commonModes,min:1,max:64}],
 ['range-increment',{types:['weapon'],modes:['add','multiply','override','remove','subtract']}],
 ['strength',{types:['armor'],modes:commonModes,positive:true}],
 ['damage-dice-faces',{types:['weapon'],modes:['upgrade','downgrade','override'],faces:true}]
]);
const runicId='spell-effects:GnWkI3T3LYRlm3X8';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const runicValue='ternary(gte(@item.level,9),3,ternary(gte(@item.level,6),2,1))';
const expectedRunic=[
 {choices:{ownedItems:true,types:['weapon']},flag:'weapon',key:'ChoiceSet',prompt:'PF2E.SpecificRule.Prompt.Weapon'},
 ...['runes-potency','runes-striking'].map(property=>({fromEquipment:false,itemId:'{item|flags.system.rulesSelections.weapon}',key:'ItemAlteration',mode:'upgrade',property,value:runicValue}))
];
const sourceKinds=new Map([['feat','feat'],['equipment','item'],['weapon','item'],['armor','item'],['shield','item'],['consumable','item'],['effect','spell']]);
const validRow=(d,r)=>r?.sourceId===d.id&&Number.isSafeInteger(r.index)&&r.index>=0&&r.id===d.id+'/rule:'+r.index&&d.occurrenceIds.includes(r.id)&&hash(r.rawFingerprint)&&digest(r.raw)===r.rawFingerprint;
function classify(doc,row){
 const r=row.raw;
 if(doc.parentId||!sourceKinds.has(doc.type)||doc.type==='effect'&&doc.pack!=='spell-effects')return {code:'unsupported-item-source'};
 if(!validRow(doc,row)||!obj(r)||r.key!=='ItemAlteration'||r.ignored!==undefined&&r.ignored!==false||
  !Object.keys(r).every(k=>['key','itemType','property','mode','value','predicate','priority','ignored','label'].includes(k)))
  return {code:'unsupported-item-fields-or-selection'};
 const p=properties.get(r.property);
 if(!p||!p.types.includes(r.itemType)||!p.modes.includes(r.mode))return {code:'unsupported-item-property-kind-mode'};
 if(r.priority!==undefined&&!Number.isSafeInteger(r.priority)||r.predicate!==undefined&&row.syntax?.predicate?.status!=='syntax-only')return {code:'unsupported-item-priority-or-predicate'};
 if(p.faces){
  // A step is not a numeric threshold; preserve the explicit null source value.
  if(r.mode==='override'?![4,6,8,10,12].includes(r.value):r.value!==null)return {code:'unsupported-item-operand'};
 }else if(typeof r.value==='number'){
  if(!Number.isSafeInteger(r.value)||p.min!==undefined&&(r.value<p.min||r.value>p.max)||p.positive&&r.value<=0)return {code:'unsupported-item-operand'};
 }else{
  const n=parseContextualNumber(r.value,{reviewConditionals:true});
  if(n.status==='blocked'||n.nativeGrammar==='unsupported-conditional')return {code:'unsupported-item-operand'};
 }
 return {candidate:{id:row.id,rawFingerprint:row.rawFingerprint,sourceProperty:r.property,nativeProperty:r.property,
   itemType:r.itemType,mode:r.mode,value:r.value,sourcePriority:r.priority??null,selection:'reviewed-physical-instance-required'}};
}
function exactRunic(doc,rows){
 return doc.id===runicId&&doc.revision===revision&&doc.type==='effect'&&!doc.parentId&&hash(doc.archiveFingerprint)&&
  rows.length===3&&rows.every((r,i)=>validRow(doc,r)&&r.index===i&&digest(r.raw)===digest(expectedRunic[i]));
}
export function buildItemReviewIndex(documents,occurrences){
 const byDoc=new Map();
 for(const row of occurrences){const list=byDoc.get(row.sourceId)??[];list.push(row);byDoc.set(row.sourceId,list);}
 const out=[];
 for(const doc of documents){
  const rows=byDoc.get(doc.id)??[],active=rows.filter(r=>r.stages.translation!=='disabled');
  if(!active.some(r=>r.key==='ItemAlteration'))continue;
  const candidates=[],issues=[];
  const runic=exactRunic(doc,rows)?{choice:{id:rows[0].id,rawFingerprint:rows[0].rawFingerprint,flag:'weapon',selection:'owned-weapon-instance'},
   rows:rows.slice(1).map(r=>({id:r.id,rawFingerprint:r.rawFingerprint,property:r.raw.property,value:r.raw.value}))}:null;
  if(!runic)for(const row of active.filter(r=>r.key==='ItemAlteration')){
   const x=classify(doc,row);if(x.candidate)candidates.push(x.candidate);else issues.push({occurrenceId:row.id,code:x.code});
  }
  const ids=new Set([...candidates.map(x=>x.id),...(runic?[runic.choice.id,...runic.rows.map(x=>x.id)]:[])]);
  out.push({id:doc.id,revision:doc.revision,fingerprint:doc.sourceFingerprint,
   status:runic?'runic-root-shape-review':candidates.length&&!issues.length?'item-shape-review':candidates.length?'partial-item-review':'blocked',
   inventory:rows.map(r=>({id:r.id,rawFingerprint:r.rawFingerprint})),candidates,runic,issues,
   siblingIds:active.filter(r=>!ids.has(r.id)).map(r=>r.id).sort(cmp),dependencyIds:[...doc.dependencyIds],inventoryComplete:false});
 }
 return out.sort((a,b)=>cmp(a.id,b.id));
}
export function buildItemHandoff(doc,row,entry,binding){
 const reject=code=>({status:'blocked',code});
 if(!doc||!entry||!binding||entry.id!==doc.id||entry.revision!==doc.revision||entry.fingerprint!==doc.sourceFingerprint||
  binding.sourceFingerprint!==doc.sourceFingerprint||!hash(doc.sourceFingerprint)||!validRow(doc,row)||binding.rawFingerprint!==row.rawFingerprint)
  return reject('stale-item-binding');
 const c=entry.candidates.find(x=>x.id===row.id),checked=classify(doc,row).candidate;
 if(!c||!checked||digest(c)!==digest(checked))return reject('unsupported-item-candidate');
 // Even matching source/native property names require reviewed mapping.
 if(binding.sourceProperty!==c.sourceProperty||binding.nativeProperty!==c.nativeProperty||
  !binding.target||!lit(binding.target.ownerId)||!lit(binding.target.itemId)||binding.target.type!==c.itemType)
  return reject('explicit-item-property-and-instance-required');
 if(!Number.isSafeInteger(binding.priority)||!Number.isSafeInteger(binding.order)||binding.order<0||
  c.sourcePriority!==null&&binding.priority!==c.sourcePriority)return reject('explicit-reviewed-item-order-required');
 if(!(binding.options instanceof Map)||binding.numericFacts!==undefined&&!(binding.numericFacts instanceof Map))return reject('explicit-item-predicate-mapping-required');
 const p=translatePredicate(row.raw.predicate??[],binding.options,binding.numericFacts??new Map());
 if(p.status!=='candidate')return reject(p.code);
 let value=c.value;
 if(value!==null&&typeof value!=='number'){
  const n=bindContextualNumber(value,binding.contextualFacts);if(n.status!=='native-shape-review')return reject(n.code);
  value=n.expression;
 }
 const kind=sourceKinds.get(doc.type);
 if(!kind||!lit(doc.file)||!lit(doc.name))return reject('unsupported-item-provenance');
 const source={id:doc.id,kind,name:doc.name,origin:'foundryvtt/pf2e@'+doc.revision+':'+doc.file,
  ...(typeof doc.publication?.remaster==='boolean'?{edition:doc.publication.remaster?'remaster':'legacy'}:{})};
 return {status:'native-item-shape-review',occurrence:{source,revision:doc.revision,path:'system.rules.'+row.index},
  target:binding.target,property:c.nativeProperty,mode:c.mode,priority:binding.priority,order:binding.order,value,predicate:p.predicate,
  reviewRequired:['complete-root-inventory','physical-item-selection','fresh-native-item-base','property-semantics','priority-order','source-prose','ownership','acquisition','native-overlap']};
}
export function buildRunicHandoff(doc,rows,entry,binding){
 const reject=code=>({status:'blocked',code});
 if(!doc||!entry||!binding||!exactRunic(doc,rows)||entry.id!==doc.id||entry.revision!==doc.revision||
  entry.fingerprint!==doc.sourceFingerprint||binding.sourceFingerprint!==doc.sourceFingerprint||
  !hash(doc.sourceFingerprint)||!lit(doc.file)||!lit(doc.name)||!entry.runic)return reject('stale-or-unsupported-runic-root');
 if(!(binding.contextualFacts instanceof Map)||binding.contextualFacts.size!==1||
  binding.contextualFacts.get('@item.level')!=='effect:rank'||!(binding.orders instanceof Map)||binding.orders.size!==2)
  return reject('explicit-runic-rank-and-order-required');
 const choice={id:rows[0].id,rawFingerprint:rows[0].rawFingerprint,flag:'weapon',selection:'owned-weapon-instance'};
 if(binding.choiceRawFingerprint!==choice.rawFingerprint)return reject('stale-runic-choice');
 const out=[];
 for(const r of rows.slice(1)){
  const p=binding.orders.get(r.id);
  if(!p||p.rawFingerprint!==r.rawFingerprint||!Number.isSafeInteger(p.priority)||!Number.isSafeInteger(p.order)||p.order<0)
   return reject('stale-or-invalid-runic-order');
  const n=bindContextualNumber(r.raw.value,binding.contextualFacts);
  if(n.status!=='native-shape-review')return reject(n.code);
  out.push({id:r.id,rawFingerprint:r.rawFingerprint,property:r.raw.property,priority:p.priority,order:p.order,value:n.expression});
 }
 return {status:'native-runic-root-shape-review',draft:{source:{id:doc.id,kind:'spell',name:doc.name,origin:'foundryvtt/pf2e@'+doc.revision+':'+doc.file,
  ...(typeof doc.publication?.remaster==='boolean'?{edition:doc.publication.remaster?'remaster':'legacy'}:{})},
  revision:doc.revision,fingerprint:doc.sourceFingerprint,inventory:rows.map(r=>({id:r.id,rawFingerprint:r.rawFingerprint})),choice,rows:out},
  inventoryComplete:false,reviewRequired:['source-prose','effect-rank-binding','independent-application-proof','physical-weapon-identity','native-base','native-replacement','priority-order']};
}
