// Offline handoff to Agent A's pinned ReviewedDerivedBinding/ReviewedDerivedRoot
// contract. No native property writes, acquisition authority or ownership.
import {createHash} from 'node:crypto';
import {bindContextualNumber,parseContextualNumber} from './foundry-contextual-number.mjs';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const lit=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
// Offline review mirror of D's fixed slot whitelist at 78f439d8749e86047568460d37540047850c6d3d.
// Combined checkout should independently compare this whitelist against A's runtime function.
const slots=new Map([
 ['system.attributes.dying.recoveryDC','dying:recovery-base'],
 ['system.attributes.dying.max','dying:max'],
 ['system.perception.rank','rank:perception'],
 ['system.attributes.hp.recoveryMultiplier','hp:recovery-multiplier'],
 ...['simple','martial','advanced','unarmed'].map(k=>['system.proficiencies.attacks.'+k+'.rank','rank:attack:'+k]),
 ...['unarmored','light','medium','heavy'].map(k=>['system.proficiencies.defenses.'+k+'.rank','rank:defense:'+k]),
 ...['fortitude','reflex','will'].map(k=>['system.saves.'+k+'.rank','rank:'+k]),
 ...skills.map(k=>['system.skills.'+k+'.rank','rank:'+k])
]);
export const derivedSlotEntries=()=>[...slots.entries()];
const modes=new Set(['multiply','add','subtract','remove','downgrade','upgrade','override']);
const phaseAllowed=(phase,slots)=>phase==='applyAEs'||phase==='beforeDerived'&&slots.every(s=>s.startsWith('rank:'));
const allowed=new Set(['key','path','mode','value','phase','priority','predicate','ignored','label']);
const root=d=>d&&!d.parentId&&d.type==='feat'&&d.id.startsWith('feats:');
const validRow=(d,r)=>r?.sourceId===d.id&&r.id===d.id+'/rule:'+r.index&&d.occurrenceIds.includes(r.id)&&hash(r.rawFingerprint)&&digest(r.raw)===r.rawFingerprint;
function pathShape(d,row,choices){
 const path=row.raw.path;
 if(slots.has(path))return {path:{literal:path},slots:[slots.get(path)]};
 const m=typeof path==='string'&&/^\{item\|flags\.(?:pf2e|system)\.rulesSelections\.([A-Za-z0-9_-]+)\}$/.exec(path);
 if(!m)return null;
 const candidates=choices.filter(c=>c.flag===m[1]);
 if(candidates.length!==1)return null;
 const c=candidates[0];
 return {path:{choiceOccurrenceId:c.occurrenceId,injectedPath:path},slots:c.alternatives.map(a=>slots.get(a))};
}
function pathChoices(d,rows){
 const result=[];
 const flags=new Map();
 for(const r of rows.filter(r=>r.key==='ChoiceSet'&&r.stages.translation!=='disabled')){
  const x=r.raw;
  if(typeof x.flag==='string')flags.set(x.flag,(flags.get(x.flag)??0)+1);
  if(!validRow(d,r)||!lit(x.flag)||!/^[A-Za-z0-9_-]+$/.test(x.flag)||
    !Object.keys(x).every(k=>['key','flag','choices','prompt','label','ignored','predicate','allowNoSelection','adjustName'].includes(k))||
    x.predicate!==undefined&&(!Array.isArray(x.predicate)||x.predicate.length)||
    x.allowNoSelection!==undefined&&x.allowNoSelection!==false||x.adjustName!==undefined&&x.adjustName!==false||
    !Array.isArray(x.choices)||!x.choices.length||r.reviewOperation?.status!=='lowered-review')continue;
  const alternatives=x.choices.map(c=>obj(c)?c.value:c);
  if(alternatives.every(a=>slots.has(a))&&new Set(alternatives).size===alternatives.length)
   result.push({occurrenceId:r.id,rawFingerprint:r.rawFingerprint,flag:x.flag,alternatives});
 }
 return result.filter(c=>flags.get(c.flag)===1);
}
function classify(d,r,choices){
 const raw=r.raw;
 if(!root(d))return {code:'unsupported-derived-root'};
 if(!validRow(d,r)||!obj(raw)||raw.key!=='ActiveEffectLike'||!Object.keys(raw).every(k=>allowed.has(k))||
   raw.ignored!==undefined&&raw.ignored!==false||raw.label!==undefined&&typeof raw.label!=='string')return {code:'unsupported-derived-fields'};
 if(raw.phase!==undefined&&!['applyAEs','beforeDerived'].includes(raw.phase)||raw.priority!==undefined&&!Number.isSafeInteger(raw.priority))return {code:'unsupported-derived-phase-or-priority'};
 const path=pathShape(d,r,choices);
 if(!path)return {code:'unsupported-derived-path'};
 if(!phaseAllowed(raw.phase??'applyAEs',path.slots))return {code:'unsupported-derived-phase-or-priority'};
 if(!modes.has(raw.mode)||path.slots.some(s=>s.startsWith('rank:'))&&!['upgrade','downgrade','override'].includes(raw.mode))return {code:'unsupported-derived-mode'};
 if(raw.predicate!==undefined&&r.syntax?.predicate?.status!=='syntax-only')return {code:'unsupported-derived-predicate'};
 if(typeof raw.value==='number'){
  if(!Number.isSafeInteger(raw.value)||path.slots.some(s=>s.startsWith('rank:'))&&(raw.value<0||raw.value>4))return {code:'unsupported-derived-operand'};
 }else{
  const parsed=parseContextualNumber(raw.value,{reviewConditionals:true});
  if(parsed.status==='blocked'||parsed.nativeGrammar==='unsupported-conditional')return {code:'unsupported-derived-operand'};
 }
 return {candidate:{id:r.id,rawFingerprint:r.rawFingerprint,path:path.path,slots:path.slots,mode:raw.mode,
   sourcePhase:raw.phase??null,sourcePriority:raw.priority??null,value:raw.value}};
}
export function buildDerivedReviewIndex(documents,occurrences){
 const byDoc=new Map();
 for(const row of occurrences){const rows=byDoc.get(row.sourceId)??[];rows.push(row);byDoc.set(row.sourceId,rows);}
 const results=[];
 for(const doc of documents){
  const rows=byDoc.get(doc.id)??[],active=rows.filter(r=>r.stages.translation!=='disabled');
  if(!active.some(r=>r.key==='ActiveEffectLike'))continue;
  const choices=pathChoices(doc,active),candidates=[],issues=[];
  for(const r of active.filter(r=>r.key==='ActiveEffectLike')){
   const result=classify(doc,r,choices);
   if(result.candidate)candidates.push(result.candidate);else issues.push({occurrenceId:r.id,code:result.code});
  }
  const usedChoices=choices.filter(c=>candidates.some(x=>x.path.choiceOccurrenceId===c.occurrenceId));
  const candidateIds=new Set([...candidates.map(c=>c.id),...usedChoices.map(c=>c.occurrenceId)]);
  results.push({id:doc.id,revision:doc.revision,fingerprint:doc.sourceFingerprint,
   status:candidates.length&&!issues.length?'derived-shape-review':candidates.length?'partial-derived-review':'blocked',
   inventory:rows.map(r=>({id:r.id,rawFingerprint:r.rawFingerprint})),candidates,choices:usedChoices,issues,
   siblingIds:active.filter(r=>!candidateIds.has(r.id)).map(r=>r.id).sort(cmp),
   disabledIds:rows.filter(r=>r.stages.translation==='disabled').map(r=>r.id).sort(cmp),
   dependencyIds:[...doc.dependencyIds],inventoryComplete:false});
 }
 return results.sort((a,b)=>cmp(a.id,b.id));
}
export function buildDerivedHandoff(document,row,entry,binding){
 const reject=code=>({status:'blocked',code});
 if(!root(document)||!entry||!binding||entry.id!==document.id||entry.revision!==document.revision||
  entry.fingerprint!==document.sourceFingerprint||binding.sourceFingerprint!==document.sourceFingerprint||
  !hash(document.sourceFingerprint)||!validRow(document,row)||binding.rawFingerprint!==row.rawFingerprint)return reject('stale-derived-binding');
 const candidate=entry.candidates.find(c=>c.id===row.id);
 const checked=classify(document,row,entry.choices);
 if(!candidate||!checked.candidate||digest(candidate)!==digest(checked.candidate))return reject('unsupported-derived-candidate');
 if(!phaseAllowed(binding.phase,candidate.slots)||!Number.isSafeInteger(binding.priority)||!Number.isSafeInteger(binding.order)||binding.order<0||
  binding.phase!==(candidate.sourcePhase??'applyAEs')||
  candidate.sourcePriority!==null&&binding.priority!==candidate.sourcePriority)return reject('explicit-reviewed-phase-order-required');
 if(!(binding.options instanceof Map)||binding.numericFacts!==undefined&&!(binding.numericFacts instanceof Map))return reject('explicit-derived-predicate-mapping-required');
 const p=translatePredicate(row.raw.predicate??[],binding.options,binding.numericFacts??new Map());
 if(p.status!=='candidate')return reject(p.code);
 let value=candidate.value;
 if(typeof value!=='number'){
  const n=bindContextualNumber(value,binding.contextualFacts);
  if(n.status!=='native-shape-review')return reject(n.code);
  value=n.expression;
 }
 return {status:'native-derived-shape-review',id:row.id,rawFingerprint:row.rawFingerprint,
  binding:{path:candidate.path,phase:binding.phase,priority:binding.priority,order:binding.order,mode:candidate.mode,value,predicate:p.predicate},
  reviewRequired:['complete-root-inventory','source-prose','phase-and-priority-parity','fresh-base','ownership','native-overlap','acquisition','choice-decision']};
}
