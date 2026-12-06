// Additional bounded source-composition handoffs, not runtime handlers.
// Keep the shared compiler's original status and issues intact. These
// declarations do not waive upstream defaults, predicates or actor binding.
import {predicateShape} from './foundry-predicate-shape.mjs';
import {parseContextualNumber} from './foundry-contextual-number.mjs';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(x,k)=>Object.hasOwn(x,k);
const lit=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&!/[{}@]/.test(x);
const bounded=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const list=x=>Array.isArray(x)&&x.every(lit)&&new Set(x).size===x.length;
const common=['key','slug','label','ignored','predicate'];
const fields=(x,keys)=>object(x)&&Object.keys(x).every(k=>keys.includes(k));
const valid=(r,keys)=>fields(r,[...common,...keys]);
const operation=(primitive,input)=>({primitive,input});
const sorted=x=>[...new Set(x)].sort();
const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','positive','negative','untyped','precision','good','evil','lawful','chaotic']);
function predicate(raw){return predicateShape(raw??[]);}
function sourcePath(value){
 if(typeof value!=='string')return null;
 const m=/^\{(item|actor)\|([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)\}$/.exec(value);
 if(!m||m[2].split('.').some(x=>['__proto__','constructor','prototype'].includes(x)))return null;
 return {owner:m[1],path:m[2].split('.'),binding:'authoritative-source-path-review'};
}
function result(family,steps,requirements,bindings,coverage='bounded-source-declaration'){
 return {family,coverage,status:'review-required',steps,requirements:sorted([...requirements,...steps.map(x=>x.primitive)]),bindings:sorted(bindings)};
}
export function structuredComposition(raw,shape,refs=[]){
 if(!object(raw)||shape.status==='disabled'||shape.code||raw.ignored!==undefined&&raw.ignored!==false)return null;
 const pred=predicate(raw.predicate);if(pred.status!=='syntax-only')return null;
 const owner={sourceOwner:'owning-rule-instance',predicate:pred.ast,requiredOptions:pred.requiredOptions,requiredNumericDomains:pred.requiredNumericDomains};
 if(raw.key==='Aura'&&valid(raw,['radius','effects','traits','appearance','level','mergeExisting','priority'])&&
    bounded(raw.radius,5,10000)&&raw.radius%5===0&&
    (raw.traits===undefined||list(raw.traits))&&
    (raw.slug===undefined||lit(raw.slug))){
  const zone=operation('composition.zone',{...owner,radiusFt:raw.radius,slug:raw.slug??null,traits:raw.traits??[],anchor:'origin',shape:'source-aura',rawPresentation:raw.appearance??null});
  const bindings=['aura-shape-and-membership','aura-activation-and-removal','aura-source-instance'];
  if(raw.level!==undefined)bindings.push('aura-level-binding');
  if(raw.mergeExisting!==undefined)bindings.push('aura-merge-policy');
  if(raw.priority!==undefined)bindings.push('aura-priority');
  if(raw.effects===undefined||Array.isArray(raw.effects)&&raw.effects.length===0){
   return result('aura-geometry',[zone],['effect.aura','composition.event-trigger','composition.target-history'],[...bindings,'effect-source-or-prose-binding'],'partial-source-declaration');
  }
  if(!Array.isArray(raw.effects)||raw.effects.length>128)return null;
  const effects=[];
  for(const [i,e] of raw.effects.entries()){
   if(!fields(e,['uuid','affects','events','save','predicate','removeOnExit','includesSelf','alterations','preselectChoices'])||!lit(e.uuid)||
      e.affects!==undefined&&!['all','allies','enemies'].includes(e.affects)||
      e.events!==undefined&&(!list(e.events)||!e.events.length||e.events.some(x=>!['enter','turn-start','turn-end'].includes(x)))||
      ['removeOnExit','includesSelf'].some(k=>e[k]!==undefined&&typeof e[k]!=='boolean'))return null;
   const ep=predicate(e.predicate);if(ep.status!=='syntax-only')return null;
   const ref=refs.find(r=>r.path?.[0]==='effects'&&r.path?.[1]===i&&r.path?.[2]==='uuid');
   let save=null;
   if(e.save!=null){
    if(!fields(e.save,['type','dc'])||!['fortitude','reflex','will'].includes(e.save.type))return null;
    const dc=parseContextualNumber(e.save.dc,{reviewConditionals:true});
    if(dc.status==='blocked')return null;
    save={statistic:e.save.type,dc,degreeBinding:'aura-save-policy-review'};
   }
   if(e.alterations!==undefined||e.preselectChoices!==undefined)bindings.push('aura-grantee-alteration-or-choice-review');
   effects.push({index:i,sourceReference:e.uuid,targetId:ref?.targetId??null,identity:ref?.identity?.disposition??ref?.status??'unresolved',affects:e.affects??null,events:e.events??null,removeOnExit:e.removeOnExit??null,includesSelf:e.includesSelf??null,predicate:ep.ast,requiredOptions:ep.requiredOptions,requiredNumericDomains:ep.requiredNumericDomains,save,alterations:e.alterations??null,preselectChoices:e.preselectChoices??null});
  }
  const event=operation('composition.event-trigger',{...owner,zoneBinding:'owning-zone',effectPolicies:effects});
  return result('aura-effect-policies',[zone,event],['effect.aura','composition.target-history','composition.source-reference','composition.grant','composition.instance-state',...(effects.some(e=>e.save)?['check.roll','check.dc','check.degree','composition.branch']:[])],[...bindings,'aura-effect-defaults-and-identity','aura-recipient-predicate-role']);
 }
 if(raw.key==='ItemAlteration'&&valid(raw,['itemId','mode','property','value','priority'])&&
    raw.itemId==='{item|id}'&&raw.property==='traits'&&['add','remove','subtract'].includes(raw.mode)){
  const path=sourcePath(raw.value),literal=lit(raw.value)?raw.value:null;
  if(!path&&!literal||raw.priority!==undefined&&!Number.isSafeInteger(raw.priority))return null;
  return result('owned-item-trait-mutation',[operation('composition.item-mutation',{...owner,selector:{kind:'exact-owning-item'},property:'traits',mode:raw.mode,value:literal,valueSource:path,priority:raw.priority??null})],['composition.instance-state','composition.predicate','composition.value-binding'],['owning-item-identity','trait-domain','mutation-order','source-value-binding']);
 }
 if(raw.key==='Strike'&&valid(raw,['attackModifier','category','group','baseType','traits','damage','range','img','handsHeld','otherTags','traitToggles'])&&
    lit(raw.slug)&&bounded(raw.attackModifier,-100,100)&&list(raw.traits??[])&&fields(raw.damage,['base'])&&
    fields(raw.damage.base,['damageType','dice','die','modifier'])){
  const d=raw.damage.base;
  if(!damageTypes.has(d.damageType)||!bounded(d.dice,1,100)||!/^d(?:4|6|8|10|12)$/.test(d.die)||!bounded(d.modifier??0,-1000,1000)||
     ['category','group','baseType'].some(k=>raw[k]!=null&&!lit(raw[k]))||
     raw.range!=null&&(!fields(raw.range,['increment','max'])||['increment','max'].some(k=>raw.range[k]!=null&&!bounded(raw.range[k],5,10000))))return null;
  return result('owned-strike-definition',[operation('action.strike',{...owner,policy:'grant-strike-definition',slug:raw.slug,attackModifier:raw.attackModifier,attackModifierBinding:'source-total-not-additive',category:raw.category??null,group:raw.group??null,baseType:raw.baseType??null,traits:raw.traits??[],range:raw.range??null,damage:{dice:d.dice,die:d.die,modifier:d.modifier??null,type:d.damageType},otherTags:raw.otherTags??null,traitToggles:raw.traitToggles??null,handsHeld:raw.handsHeld??null})],['damage.weapon','damage.combat-application','attack.map','check.roll','check.dc','check.degree','composition.grant','composition.instance-state'],['strike-owner-and-lifecycle','source-total-provenance','strike-native-defaults','strike-eligibility-and-traits']);
 }
 if(raw.key==='AdjustStrike'&&valid(raw,['mode','property','definition','value'])&&
    ['materials','property-runes','range-increment','traits','weapon-traits'].includes(raw.property)&&
    ['add','subtract','remove','override','upgrade','downgrade','multiply'].includes(raw.mode)){
  const def=predicate(raw.definition);if(def.status!=='syntax-only')return null;
  const value=raw.value,source=sourcePath(value);
  if(raw.property==='range-increment'?!(Number.isFinite(value)||source):!lit(value)&&!source)return null;
  return result('selected-strike-mutation',[operation('composition.item-mutation',{...owner,selector:{kind:'strike-item-definition',predicate:def.ast,requiredOptions:def.requiredOptions,requiredNumericDomains:def.requiredNumericDomains},property:raw.property,mode:raw.mode,value:source?null:value,valueSource:source})],['action.strike','composition.predicate','composition.value-binding','composition.instance-state'],['strike-item-selection','property-mode-and-value-domain','strike-mutation-order']);
 }
 if(raw.key==='RollOption'&&valid(raw,['option','domain','toggleable','value','suboptions','selection','alwaysActive','mergeable','priority','disabledIf','disabledValue','placement','requiresEquipped'])&&
    lit(raw.option)&&(raw.domain===undefined||lit(raw.domain))&&raw.toggleable==='totm'&&
    raw.suboptions===undefined&&raw.selection===undefined){
  return result('contextual-roll-option-toggle',[operation('composition.roll-option',{...owner,option:raw.option,domain:raw.domain??null,toggleMode:'theater-of-the-mind',sourceFlags:Object.fromEntries(Object.entries(raw).filter(([k])=>['value','alwaysActive','mergeable','priority','disabledIf','disabledValue','placement','requiresEquipped'].includes(k)))})],['composition.predicate','composition.instance-state'],['table-mode-authority','roll-option-domain','toggle-state-and-defaults']);
 }
 return null;
}
