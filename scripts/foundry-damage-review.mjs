// Damage review only: exact pinned DamageDice and DamageAlteration source
// fields; E's typed term alteration contract at 507adfbd8abbf8cc2e0a2cefc6f672410e55ef5e.
// No base damage modification, roll, or term-selection authority.
import {createHash} from 'node:crypto';
import {parseContextualNumber,bindContextualNumber} from './foundry-contextual-number.mjs';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(x,k)=>Object.hasOwn(x,k);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const literal=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const selectors=x=>Array.isArray(x)&&x.length>0&&x.length<=32&&x.every(literal)&&new Set(x).size===x.length;
const sides=[4,6,8,10,12],dies=sides.map(n=>'d'+n);
const types=['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'];
const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=99;
export const damageSchemas={
 DamageDice:['selector','diceNumber','dieSize','damageType','category','critical','override','tags','hideIfDisabled','battleForm','priority'],
 DamageAlteration:['selectors','mode','property','value','relabel','priority']
};
export const damageNeeds={
 DamageDice:['owner-lifecycle','damage-selector','damage-packet-timing','dice-stacking','critical-degree-damage-semantics'],
 DamageAlteration:['owner-lifecycle','damage-selector','exact-dice-term-selection','damage-alteration-order','damage-packet-timing']
};
export function inspectDamage(raw){
 const issues=[],numbers={},need=(ok,code)=>{if(!ok)issues.push(code);};
 if(!obj(raw)||!own(damageSchemas,raw.key))return {issues:['unsupported-damage-family'],numbers};
 for(const k of Object.keys(raw))need(['key','ignored','label','slug','predicate',...damageSchemas[raw.key]].includes(k),'unhandled-field:'+k);
 need(raw.ignored===undefined||raw.ignored===false,'invalid-ignored-flag');
 need(raw.priority===undefined||Number.isSafeInteger(raw.priority),'invalid-damage-priority');
 need(raw.slug===undefined||literal(raw.slug),'dynamic-slug');
 need(raw.label===undefined||typeof raw.label==='string','invalid-label');
 function numeric(field,value){
  if(typeof value==='number'){need(count(value),'invalid-dice-count:'+field);return value;}
  if(typeof value!=='string'){issues.push('invalid-dice-count:'+field);return null;}
  const p=parseContextualNumber(value,{reviewConditionals:true});
  if(p.status==='blocked'||p.nativeGrammar==='unsupported-conditional'){issues.push('unsupported-damage-number:'+field);return null;}
  numbers[field]=p;return value;
 }
 let candidate;
 if(raw.key==='DamageDice'){
  const ss=Array.isArray(raw.selector)?raw.selector:[raw.selector];
  need(selectors(ss),'literal-damage-selectors');
  need(raw.dieSize===undefined||raw.dieSize===null||dies.includes(raw.dieSize),'literal-die-size');
  need(raw.damageType===undefined||raw.damageType===null||types.includes(raw.damageType),'literal-damage-type');
  need(raw.category===undefined||raw.category===null||['precision','persistent','splash'].includes(raw.category),'literal-damage-category');
  need(raw.critical===undefined||raw.critical===null||typeof raw.critical==='boolean','critical-shape');
  need(raw.hideIfDisabled===undefined||typeof raw.hideIfDisabled==='boolean','invalid-hide-if-disabled');
  if(raw.tags!==undefined&&!(Array.isArray(raw.tags)&&raw.tags.length===0))issues.push('damage-tags-context');
  if(raw.battleForm!==undefined&&raw.battleForm!==false)issues.push('battle-form-damage-context');
  const diceNumber=raw.diceNumber===undefined||raw.diceNumber===null?0:numeric('diceNumber',raw.diceNumber);
  const override=raw.override;
  let baseOverride;
  if(override!==undefined&&override!==null){
   if(!obj(override)||Object.keys(override).length===0||!Object.keys(override).every(k=>['upgrade','downgrade','diceNumber','dieSize','damageType'].includes(k)))issues.push('invalid-base-dice-override');
   else{
    need(!(own(override,'upgrade')&&own(override,'downgrade')),'conflicting-base-die-steps');
    for(const k of ['upgrade','downgrade'])if(own(override,k))need(override[k]===true,'invalid-base-die-step');
    if(own(override,'dieSize'))need(dies.includes(override.dieSize)&&!own(override,'upgrade')&&!own(override,'downgrade'),'conflicting-base-die-size');
    if(own(override,'damageType'))need(types.includes(override.damageType),'invalid-base-damage-type');
    baseOverride={...override};
    if(own(override,'diceNumber'))baseOverride.diceNumber=numeric('override.diceNumber',override.diceNumber);
   }
  }
  need(diceNumber!==0||!!baseOverride,'empty-damage-dice-contribution');
  candidate={kind:'damage-dice',selectors:ss,diceNumber,dieSize:raw.dieSize??null,damageType:raw.damageType??null,category:raw.category??null,
    criticalPolicy:raw.critical===true?'critical-only-undoubled':raw.critical===false?'normal-and-critical-undoubled':'normal-and-critical-doubled',
    ...(baseOverride?{baseOverride,baseDiceOverrideReviewRequired:true}:{}),
    inheritedDieSize:raw.dieSize===undefined||raw.dieSize===null,inheritedDamageType:raw.damageType===undefined||raw.damageType===null};
 }else{
  need(selectors(raw.selectors),'literal-damage-selectors');
  const mode=raw.mode===undefined?'add':raw.mode,property=raw.property;
  let value=raw.value;
  if(property==='dice-number'){
   need(['add','subtract','multiply','upgrade','downgrade','override'].includes(mode),'unsupported-dice-number-mode');
   value=numeric('value',value);
  }else if(property==='dice-faces'){
   need(['upgrade','downgrade','override'].includes(mode),'unsupported-dice-faces-mode');
   need(value===null?mode!=='override':sides.includes(value),'invalid-dice-faces-operand');
  }else if(property==='damage-type'){
   need(mode==='override'&&types.includes(value),'unsupported-damage-type-override');
   // The native damage handler cannot safely turn ordinary dice into bleed
   // without a distinct persistent category and lifecycle decision.
   if(value==='bleed')issues.push('bleed-alteration-timing-context');
  }else issues.push('unsupported-damage-alteration-property');
  if(raw.relabel!==undefined&&raw.relabel!==null)issues.push('damage-relabel-context');
  candidate={kind:'damage-alteration',selectors:raw.selectors,property,mode,value,exactTermSelectionRequired:true};
 }
 return {issues:[...new Set(issues)].sort(cmp),candidate,numbers};
}
// Bind only E's actual term-local operations. Selectors may match several
// terms; each exact selected term needs a separate reviewed native mapping.
// This returns a draft, not a DamageDiceAlteration accepted by combat.
export function buildDamageAlterationDraft(document,row,binding){
 const reject=code=>({status:'blocked',code});
 if(!document||!row||!binding||!hash(document.sourceFingerprint)||binding.sourceFingerprint!==document.sourceFingerprint||
  !hash(row.rawFingerprint)||binding.rawFingerprint!==row.rawFingerprint||digest(row.raw)!==row.rawFingerprint||
  row.sourceId!==document.id||row.id!==document.id+'/rule:'+row.index||!document.occurrenceIds?.includes(row.id)||
  row.key!=='DamageAlteration'||row.reviewOperation?.status!=='lowered-review')return reject('stale-damage-alteration-binding');
 const raw=row.raw,c=inspectDamage(raw);
 if(c.issues.length)return reject('unsupported-damage-alteration');
 if(!Number.isSafeInteger(binding.priority)||raw.priority!==undefined&&binding.priority!==raw.priority||
  !literal(binding.termId)||!(binding.selectorMap instanceof Map)||!selectors(binding.nativeSelectors)||
  binding.selectorMap.size!==raw.selectors.length||raw.selectors.some(s=>!literal(binding.selectorMap.get(s))||!binding.nativeSelectors.includes(binding.selectorMap.get(s)))||
  new Set(raw.selectors.map(s=>binding.selectorMap.get(s))).size!==binding.nativeSelectors.length)return reject('explicit-damage-term-selector-and-order-required');
 if(!(binding.options instanceof Map)||binding.numericFacts!==undefined&&!(binding.numericFacts instanceof Map))return reject('explicit-damage-predicate-map-required');
 const p=translatePredicate(raw.predicate??[],binding.options,binding.numericFacts??new Map());
 if(p.status!=='candidate')return reject(p.code);
 let value=c.candidate.value;
 if(c.numbers.value){
  const bound=bindContextualNumber(value,binding.contextualFacts);
  if(bound.status!=='native-shape-review')return reject(bound.code);
  value=bound.expression;
 }
 return {status:'native-damage-alteration-shape-review',sourceId:document.id,revision:document.revision,path:'system.rules.'+row.index,
  rawFingerprint:row.rawFingerprint,phase:'damage-assembly',termId:binding.termId,nativeSelectors:[...binding.nativeSelectors],
  contribution:{property:c.candidate.property,mode:c.candidate.mode,value,priority:binding.priority,predicate:p.predicate},
  reviewRequired:[...damageNeeds.DamageAlteration,'complete-root-inventory','selector-and-term-census','contextual-value-domain','native-overlap','ownership']};
}
