// Item alteration source declarations, using the pinned property handlers.
// The property-specific runtime handler is still required; generic object
// mutation is never performed. Description changes are presentation only.
import {predicateShape} from './foundry-predicate-shape.mjs';
import {parseContextualNumber} from './foundry-contextual-number.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const lit=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&!/[{}@]/.test(x);
const fields=(x,keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k));
const sorted=x=>[...new Set(x)].sort();
const numberProperties=new Set(['ac-bonus','area-size','badge-max','badge-value','capacity','check-penalty','damage-dice-faces','damage-dice-number','dex-cap','focus-point-cost','hardness','hp-max','pd-recovery-dc','range-increment','range-max','frequency-max','runes-potency','runes-resilient','runes-striking','speed-penalty','strength']);
const literalProperties=new Set(['category','damage-type','defense-passive','grade','group','material-type','rarity','frequency-per','other-tags','name','traits']);
const allowed=['key','label','slug','ignored','predicate','itemId','itemType','mode','property','value','priority','battleForm','requiresEquipped','fromEquipment'];
const modes=['add','subtract','multiply','override','upgrade','downgrade','remove'];
function path(value){
 if(typeof value!=='string')return null;
 const m=/^\{(item|actor)\|([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)\}$/.exec(value);
 if(!m||m[2].split('.').some(x=>['constructor','prototype','__proto__'].includes(x)))return null;
 return {owner:m[1],path:m[2].split('.'),binding:'authoritative-source-path-review'};
}
const template=x=>typeof x==='string'&&x.length<=2048&&x.includes('{')&&/^(?:[^{}]|\{(?:item|actor)\|[A-Za-z0-9_.-]+\})+$/.test(x)&&!/\b(?:__proto__|constructor|prototype)\b/.test(x);
function pred(x){const p=predicateShape(x??[]);return p.status==='syntax-only'?{predicate:p.ast,requiredOptions:p.requiredOptions,requiredNumericDomains:p.requiredNumericDomains}:null;}
export function itemComposition(raw,shape){
 if(!fields(raw,allowed)||raw.key!=='ItemAlteration'||shape.status==='disabled'||shape.code||
    raw.ignored!==undefined&&raw.ignored!==false||!modes.includes(raw.mode)||
    raw.priority!==undefined&&!Number.isSafeInteger(raw.priority)||
    ['battleForm','requiresEquipped','fromEquipment'].some(k=>raw[k]!==undefined&&typeof raw[k]!=='boolean'))return null;
 const p=pred(raw.predicate);if(!p)return null;
 if(raw.itemType!==undefined&&!lit(raw.itemType))return null;
 if(raw.itemId===undefined&&raw.itemType===undefined)return null;
 const selectorPath=path(raw.itemId);
 if(raw.itemId!==undefined&&!selectorPath&&!lit(raw.itemId))return null;
 const selector=raw.itemId==='{item|id}'?{kind:'exact-owning-item'}:selectorPath?{kind:'item-id-from-source-path',source:selectorPath}:raw.itemId!==undefined?{kind:'literal-item-id-review',id:raw.itemId}:{kind:'owned-item-type',itemType:raw.itemType};
 if(raw.itemId!==undefined&&raw.itemType!==undefined)selector.alternateType=raw.itemType;
 const bindings=['item-selection-and-context','property-mode-and-value-domain','mutation-order-and-source-provenance','item-instance-lifecycle'];
 if(selectorPath)bindings.push('source-item-id-binding');
 if(selector.alternateType)bindings.push('id-or-type-selection-policy');
 if(raw.battleForm)bindings.push('battle-form-activation');
 if(raw.requiresEquipped||raw.fromEquipment)bindings.push('equipment-activation-and-provenance');
 let value,coverage='bounded-source-declaration',primitive='composition.item-mutation';
 const v=raw.value,property=raw.property,requirements=['composition.instance-state','composition.predicate'];
 if(numberProperties.has(property)){
  if(Number.isFinite(v))value={kind:'literal-number',value:v};
  else if(path(v))value={kind:'source-path',source:path(v)};
  else{
   const parsed=parseContextualNumber(v,{reviewConditionals:true});
   if(parsed.status==='blocked')return null;
   value={kind:'contextual-number',source:parsed};
  }
  requirements.push('composition.value-binding');
  if(property==='pd-recovery-dc')requirements.push('damage.persistent-recovery');
  if(property==='hp-max')requirements.push('vitality.damage','vitality.healing');
  if(property==='hardness')requirements.push('damage.shield-block');
  if(property==='area-size')requirements.push('target.area');
  if(property.startsWith('runes-'))requirements.push('equipment.rune-transfer');
  if(property.startsWith('frequency-')||property.startsWith('badge-'))requirements.push('composition.counter');
 }else if(literalProperties.has(property)){
  if(lit(v))value={kind:'literal-value',value:v};
  else if(path(v))value={kind:'source-path',source:path(v)};
  else if(template(v))value={kind:'unresolved-source-template',source:v};
  else return null;
  requirements.push('composition.value-binding');
 }else if(property==='description'&&Array.isArray(v)&&v.length>0&&v.length<=64){
  const paragraphs=[];
  for(const x of v){
   if(!fields(x,['text','title','divider','predicate'])||typeof x.text!=='string'||!x.text.trim()||x.text.length>32000||
      x.title!==undefined&&typeof x.title!=='string'||x.divider!==undefined&&typeof x.divider!=='boolean')return null;
   const pp=pred(x.predicate);if(!pp)return null;
   paragraphs.push({textSource:x.text,titleSource:x.title??null,divider:x.divider??null,...pp});
  }
  value={kind:'description-entries',paragraphs};coverage='presentation-source-declaration';primitive='composition.prose-review';
  bindings.push('description-alteration-content-review','no-automatic-mechanics-from-description');
 }else return null;
 return {family:property==='description'?'item-description-alteration':'typed-item-property-alteration',coverage,status:'review-required',steps:[{primitive,input:{sourceOwner:'owning-rule-instance',...p,selector,property,mode:raw.mode,value,priority:raw.priority??null,battleForm:raw.battleForm??null,requiresEquipped:raw.requiresEquipped??null,fromEquipment:raw.fromEquipment??null}}],requirements:sorted([primitive,...requirements]),bindings:sorted(bindings)};
}
