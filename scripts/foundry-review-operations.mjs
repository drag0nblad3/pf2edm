// Review IR, not a second runtime. Every accepted operation retains the
// original source fields; no default, predicate or injected property executes.
import {inspectChoiceQuery} from './foundry-choice-query-review.mjs';
import {lifecycleSchemas,lifecycleNeeds,inspectLifecycle} from './foundry-lifecycle-review.mjs';
import {preparationSchemas,preparationNeeds,inspectPreparation} from './foundry-preparation-handoff.mjs';
import {predicateShape} from './foundry-predicate-shape.mjs';
import {parseContextualNumber} from './foundry-contextual-number.mjs';
import {reviewTarget,pinnedTarget} from './foundry-reference-review.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const lit=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const int=x=>Number.isSafeInteger(x);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sort=x=>[...new Set(x)].sort(cmp);
const own=(x,k)=>Object.hasOwn(x,k);
const scalar=x=>x===null||typeof x==='boolean'||lit(x)||typeof x==='number'&&Number.isFinite(x);
const stringList=x=>Array.isArray(x)&&x.length>0&&x.every(lit)&&new Set(x).size===x.length;
const types=['item','status','circumstance','untyped'];
const common=['key','ignored','label','slug','predicate'];
const schemas={
 ...preparationSchemas,...lifecycleSchemas,
 FlatModifier:['selector','type','value','min','max','fromEquipment','hideIfDisabled','force','removeAfterRoll'],
 RollOption:['option','domain','toggleable','value','disabledIf','disabledValue','suboptions','selection','alwaysActive','mergeable','phase','placement','count','removeAfterRoll'],
 ActiveEffectLike:['mode','path','value','priority','phase','testDomains','merge'],
 ItemAlteration:['mode','property','itemType','value','priority'],
 DamageDice:['selector','diceNumber','dieSize','damageType','category','critical'],
 GrantItem:['uuid','flag','allowDuplicate','inMemoryOnly','onDeleteActions','reevaluateOnUpdate','nestFeat','preselectChoices'],
 Aura:['radius','effects','traits','level','appearance','mergeExisting'],
 ChoiceSet:['choices','flag','prompt','adjustName','allowNoSelection','rollOption','selection'],
 AdjustModifier:['selector','selectors','mode','value','suppress','priority','damageType','maxApplications','relabel'],
 AdjustDegreeOfSuccess:['selector','affects','adjustment'],
 RollTwice:['selector','keep','removeAfterRoll'],
 SubstituteRoll:['selector','value','effectType','required','removeAfterRoll']
};
const modes=new Set(['add','subtract','multiply','override','upgrade','downgrade','remove']);
const requirements={
 ...preparationNeeds,...lifecycleNeeds,
 FlatModifier:['owner-lifecycle','statistic-selector','modifier-stacking','base-stat-provenance'],
 RollOption:['owner-lifecycle','roll-option-domain','option-activation'],
 ActiveEffectLike:['owner-lifecycle','typed-derived-path','mutation-order','base-stat-provenance'],
 ItemAlteration:['owner-lifecycle','typed-item-property','item-selection','mutation-order'],
 DamageDice:['owner-lifecycle','damage-selector','damage-packet-timing','dice-stacking'],
 GrantItem:['owner-lifecycle','grant-ownership','grant-removal','source-reference'],
 Aura:['owner-lifecycle','spatial-membership','effect-lifecycle','source-reference'],
 ChoiceSet:['owner-lifecycle','choice-ownership','choice-persistence'],
 AdjustModifier:['owner-lifecycle','statistic-selector','modifier-identity','modifier-adjustment-order','base-stat-provenance'],
 AdjustDegreeOfSuccess:['owner-lifecycle','statistic-selector','opposing-roll-role','degree-adjustment-selection'],
 RollTwice:['owner-lifecycle','statistic-selector','fortune-selection','post-roll-removal'],
 SubstituteRoll:['owner-lifecycle','statistic-selector','substitution-selection','fortune-selection','post-roll-removal']
};
export function lowerReviewOperation(raw,syntax,refs=[]){
 if(!obj(raw)||!own(schemas,raw.key)||syntax.status==='disabled')return null;
 const issues=new Set(syntax.issues??[]);
 if(syntax.code)issues.add(syntax.code);
 const key=raw.key,allowed=new Set([...common,...schemas[key]]);
 for(const field of Object.keys(raw))if(!allowed.has(field))issues.add('unhandled-field:'+field);
 if(own(raw,'slug')&&!lit(raw.slug))issues.add('dynamic-slug');
 if(own(raw,'label')&&typeof raw.label!=='string')issues.add('invalid-label');
 const need=(condition,issue)=>{if(!condition)issues.add(issue);};
 const op={kind:key,fields:Object.fromEntries(Object.entries(raw).filter(([k])=>k!=='key'&&k!=='ignored'&&k!=='predicate')),predicate:syntax.predicate?.ast??{all:[]},requiredOptions:syntax.predicate?.requiredOptions??[],requiredNumericDomains:syntax.predicate?.requiredNumericDomains??[]};
 const contextual=(field)=>{
  const parsed=parseContextualNumber(raw[field],{reviewConditionals:true});
  if(parsed.status==='blocked'){issues.add('contextual-'+field+':'+parsed.code);return false;}
  op.contextualNumbers??={};op.contextualNumbers[field]=parsed;return true;
 };
 // All fields remain explicit. Missing values whose upstream defaults matter
 // are not invented. The operation is a handoff, not an engine command.
 switch(key){
  case 'TempHP':case 'FastHealing':case 'LoseHitPoints':case 'SpecialResource':case 'EphemeralEffect':case 'Resistance':case 'Weakness':case 'Immunity':{
   const p=inspectLifecycle(raw,refs);
   for(const issue of p.issues)issues.add(issue);
   op.lifecycle=p.candidate;
   if(Object.keys(p.numbers).length)op.contextualNumbers=p.numbers;
   break;
  }
  case 'BaseSpeed':case 'Sense':case 'CreatureSize':case 'DexterityModifierCap':case 'MartialProficiency': {
   const p=inspectPreparation(raw);
   for(const issue of p.issues)issues.add(issue);
   op.preparation=p.candidate;
   if(Object.keys(p.numbers).length)op.contextualNumbers=p.numbers;
   if(p.definition?.status==='syntax-only'){
    op.itemDefinition={ast:p.definition.ast,requiredOptions:p.definition.requiredOptions,requiredNumericDomains:p.definition.requiredNumericDomains};
   }
   break;
  }
  case 'FlatModifier':
   need(!!syntax.selectors,'literal-selector');need(int(raw.value)&&raw.value!==0||typeof raw.value==='string'&&contextual('value'),'integer-or-contextual-modifier');
   need(raw.type===undefined||types.includes(raw.type),'modifier-type');
   for(const f of ['min','max'])need(raw[f]===undefined||int(raw[f]),'modifier-bound:'+f);
   need(raw.min===undefined||raw.max===undefined||raw.min<=raw.max,'modifier-bound-order');
   for(const f of ['fromEquipment','hideIfDisabled'])need(raw[f]===undefined||typeof raw[f]==='boolean','modifier-flag:'+f);
   if(raw.force!==undefined&&raw.force!==false)issues.add('forced-modifier-stacking-context');
   if(raw.removeAfterRoll!==undefined&&raw.removeAfterRoll!==false)issues.add('modifier-removal-context');
   break;
  case 'RollOption':
   need(lit(raw.option),'literal-option');
   need(raw.domain===undefined||lit(raw.domain),'literal-option-domain');
   need(raw.toggleable===undefined||typeof raw.toggleable==='boolean','toggle-shape');
   need(raw.value===undefined||typeof raw.value==='boolean','option-value-shape');
   // A owns explicit toggle state, selection and option availability. We only
   // inventory the complete finite output family and syntax of its predicates.
   for(const f of ['disabledIf','disabledValue','alwaysActive','count','removeAfterRoll'])if(own(raw,f))issues.add('option-context:'+f);
   if(raw.mergeable!==undefined&&raw.mergeable!==false)issues.add('option-context:mergeable');
   if(raw.phase!==undefined&&raw.phase!=='beforeRoll')issues.add('option-context:phase');
   if(raw.placement!==undefined&&!lit(raw.placement))issues.add('option-placement-shape');
   if(own(raw,'suboptions')){
    need(raw.toggleable===true&&Array.isArray(raw.suboptions)&&raw.suboptions.length>0&&raw.suboptions.length<=128,'literal-toggle-suboptions');
    if(Array.isArray(raw.suboptions)&&raw.suboptions.length<=128){
     const values=new Set(),suboptions=[];
     for(const [index,sub] of raw.suboptions.entries()){
      if(!obj(sub)||!Object.keys(sub).every(k=>['value','label','predicate'].includes(k))||
        typeof sub.value!=='string'||!/^[a-z0-9][a-z0-9-]*$/.test(sub.value)||
        typeof sub.label!=='string'||!sub.label.trim()||values.has(sub.value)){
       issues.add('suboption-shape:'+index);continue;
      }
      values.add(sub.value);
      const p=predicateShape(own(sub,'predicate')?sub.predicate:[]);
      if(p.status!=='syntax-only'){issues.add('suboption-predicate:'+index+':'+p.code);continue;}
      suboptions.push({value:sub.value,predicate:p.ast,requiredOptions:p.requiredOptions,requiredNumericDomains:p.requiredNumericDomains});
      op.requiredOptions=sort([...op.requiredOptions,...p.requiredOptions]);
      op.requiredNumericDomains=sort([...op.requiredNumericDomains,...p.requiredNumericDomains]);
     }
     op.suboptions=suboptions;
     if(own(raw,'selection'))need(typeof raw.selection==='string'&&values.has(raw.selection),'invalid-source-suboption-selection');
    }
   }else if(own(raw,'selection'))issues.add('selection-without-suboptions');
   break;
  case 'ActiveEffectLike':
  case 'ItemAlteration':
   need(modes.has(raw.mode),'mutation-mode');
   need(typeof raw.value==='string'&&(/[@{}]/.test(raw.value)||/^(?:floor|ceil|abs|min|max|ternary|match|clamp)\(/.test(raw.value))?contextual('value'):scalar(raw.value),'literal-or-contextual-mutation-value');
   if(key==='ActiveEffectLike'){
    need(lit(raw.path)&&raw.path.split('.').every(x=>/^[A-Za-z0-9_-]+$/.test(x)&&!['__proto__','constructor','prototype'].includes(x)),'typed-path-required');
    need(raw.phase===undefined||['applyAEs','beforeDerived'].includes(raw.phase),'mutation-phase-context');
    if(raw.testDomains!==undefined)issues.add('mutation-test-domains-context');
    if(raw.merge!==undefined&&raw.merge!==false)issues.add('mutation-merge-context');
   }
   else {need(lit(raw.property),'literal-property');need(lit(raw.itemType),'literal-item-type');}
   need(raw.priority===undefined||int(raw.priority),'mutation-priority');break;
  case 'DamageDice':
   need(!!syntax.selectors,'literal-selector');
   need(raw.diceNumber===undefined||int(raw.diceNumber)&&raw.diceNumber>0&&raw.diceNumber<=100||typeof raw.diceNumber==='string'&&contextual('diceNumber'),'literal-or-contextual-dice-number');
   need(['d4','d6','d8','d10','d12'].includes(raw.dieSize),'literal-die-size');
   need(raw.damageType===undefined||lit(raw.damageType),'literal-damage-type');
   need(raw.category===undefined||lit(raw.category),'literal-damage-category');
   need(raw.critical===undefined||typeof raw.critical==='boolean','critical-shape');break;
  case 'GrantItem':
   need(lit(raw.uuid),'literal-grant');
   need(refs.length===1&&reviewTarget(refs[0]),'unresolved-grant-reference');
   for(const f of ['allowDuplicate','inMemoryOnly','reevaluateOnUpdate','nestFeat'])need(raw[f]===undefined||typeof raw[f]==='boolean','grant-flag:'+f);
   if(own(raw,'flag'))need(lit(raw.flag),'literal-grant-flag');
   if(own(raw,'preselectChoices'))need(obj(raw.preselectChoices)&&Object.keys(raw.preselectChoices).length<=128&&Object.entries(raw.preselectChoices).every(([flag,v])=>/^[A-Za-z0-9_-]+$/.test(flag)&&!['__proto__','prototype','constructor'].includes(flag)&&scalar(v)&&v!==null&&!(typeof v==='string'&&v.startsWith('Compendium.'))),'literal-grant-preselection');
   if(own(raw,'onDeleteActions'))need(obj(raw.onDeleteActions)&&Object.keys(raw.onDeleteActions).length>0&&Object.entries(raw.onDeleteActions).every(([k,v])=>['granter','grantee'].includes(k)&&['cascade','detach','restrict'].includes(v)),'grant-deletion-policy-shape');
   break;
  case 'Aura':
   need(int(raw.radius)&&raw.radius>0&&raw.radius%5===0||typeof raw.radius==='string'&&contextual('radius'),'literal-or-contextual-aura-radius');
   need(Array.isArray(raw.effects)&&raw.effects.length>0,'aura-effect-list');
   if(Array.isArray(raw.effects))for(const e of raw.effects){
    need(obj(e)&&lit(e.uuid)&&Object.keys(e).every(k=>['uuid','affects','events','removeOnExit','includesSelf'].includes(k)),'aura-effect-shape');
    if(obj(e)){
     need(e.affects===undefined||['all','allies','enemies'].includes(e.affects),'aura-affects');
     need(e.events===undefined||stringList(e.events)&&e.events.every(v=>['enter','turn-start','turn-end'].includes(v)),'aura-events');
     for(const f of ['removeOnExit','includesSelf'])need(e[f]===undefined||typeof e[f]==='boolean','aura-flag:'+f);
    }
   }
   need(refs.length===raw.effects?.length&&refs.every(reviewTarget),'unresolved-aura-references');
   for(const f of ['level','appearance','mergeExisting'])if(own(raw,f))issues.add('aura-context:'+f);
   need(raw.traits===undefined||stringList(raw.traits),'aura-traits');break;
  // Review-only combat shapes, based on the pinned upstream schemas.
  // Do not turn selector strings, source slugs, or outcome alternatives into
  // native selections. Those require A/E's scoped ownership and arbitration.
  case 'AdjustModifier': {
   const single=lit(raw.selector),multiple=stringList(raw.selectors);
   need(single!==multiple&&(!own(raw,'selector')||single)&&(!own(raw,'selectors')||multiple),'unambiguous-literal-adjustment-selectors');
   need(modes.has(raw.mode)&&raw.mode!=='remove','modifier-adjustment-mode');
   need(raw.suppress===undefined||typeof raw.suppress==='boolean','modifier-suppression-shape');
   need(raw.priority===undefined||int(raw.priority),'modifier-adjustment-priority');
   need(lit(raw.slug),'explicit-modifier-identity');
   if(raw.suppress===true)need(raw.value===undefined||raw.value===null,'suppression-value-combination');
   else need(int(raw.value)||typeof raw.value==='string'&&contextual('value'),'integer-or-contextual-adjustment');
   for(const f of ['damageType','relabel','maxApplications'])if(own(raw,f)&&raw[f]!==null)issues.add('modifier-adjustment-context:'+f);
   break;
  }
  case 'AdjustDegreeOfSuccess': {
   const outcomes=['all','criticalFailure','failure','success','criticalSuccess'];
   const shifts=['one-degree-better','one-degree-worse','two-degrees-better','two-degrees-worse','to-critical-failure','to-failure','to-success','to-critical-success'];
   need(lit(raw.selector),'literal-degree-selector');
   need(raw.affects===undefined||['self','origin','target'].includes(raw.affects),'degree-roll-role');
   need(obj(raw.adjustment)&&Object.keys(raw.adjustment).length>0&&Object.entries(raw.adjustment).every(([k,v])=>outcomes.includes(k)&&shifts.includes(v)),'degree-adjustment-record');
   // Preserve a record of alternatives; never flatten "all" plus a specific
   // degree into sequential adjustments or choose an opposing actor here.
   break;
  }
  case 'RollTwice':
   need(!!syntax.selectors,'literal-selector');
   need(['higher','lower'].includes(raw.keep),'roll-twice-keep');
   if(raw.removeAfterRoll!==undefined&&raw.removeAfterRoll!==false)issues.add('roll-twice-removal-context');
   break;
  case 'SubstituteRoll':
   need(raw.selector===undefined||lit(raw.selector),'literal-substitution-selector');
   need(int(raw.value)&&raw.value>=1&&raw.value<=20,'bounded-literal-substitution');
   need(raw.required===undefined||typeof raw.required==='boolean','substitution-required-shape');
   need(raw.effectType===undefined||['fortune','misfortune'].includes(raw.effectType),'substitution-effect-type');
   if(raw.removeAfterRoll!==undefined&&raw.removeAfterRoll!==false)issues.add('substitution-removal-context');
   break;
  case 'ChoiceSet':
   if(obj(raw.choices)){
    const q=inspectChoiceQuery(raw);
    for(const issue of q.issues)issues.add(issue);
    op.choiceQuery=q;
   }else need(Array.isArray(raw.choices)&&raw.choices.length>0,'explicit-choice-list');
   if(Array.isArray(raw.choices)){
    const seen=new Set();
    for(const c of raw.choices){
     const value=obj(c)?c.value:c;
     need(scalar(value)&&value!==null,'literal-choice-value');
     if(obj(c)){
      need(Object.keys(c).every(k=>['value','label','img','predicate'].includes(k))&&(c.label===undefined||typeof c.label==='string'),'choice-entry-shape');
      if(own(c,'predicate')){
       const p=predicateShape(c.predicate);
       if(p.status!=='syntax-only')issues.add('choice-alternative-predicate:'+p.code);
       else{
        op.requiredOptions=sort([...op.requiredOptions,...p.requiredOptions]);
        op.requiredNumericDomains=sort([...op.requiredNumericDomains,...p.requiredNumericDomains]);
       }
      }
     }
     const identity=JSON.stringify(value);need(!seen.has(identity),'duplicate-choice-value');seen.add(identity);
    }
   }
   need(refs.every(reviewTarget),'unresolved-choice-references');
   if(own(raw,'flag'))need(lit(raw.flag),'literal-choice-flag');
   if(own(raw,'rollOption'))need(lit(raw.rollOption),'literal-choice-roll-option');
   for(const f of ['adjustName','allowNoSelection'])need(raw[f]===undefined||typeof raw[f]==='boolean','choice-flag:'+f);
   if(own(raw,'selection'))issues.add('choice-preselection-review');
   break;
 }
 const capabilityNeeds=sort([...requirements[key],...(key==='FlatModifier'&&(own(raw,'min')||own(raw,'max'))?['modifier-clamping']:[]),...(key==='FlatModifier'&&own(raw,'fromEquipment')?['equipment-stat-provenance']:[]),...(key==='RollOption'&&own(raw,'suboptions')?['literal-option-output-inventory','explicit-suboption-selection']:[]),...(key==='GrantItem'&&own(raw,'preselectChoices')?['exact-grantee-choice-inventory','literal-grant-preselection']:[]),...(op.choiceQuery?.reviewRequired??[]),...(op.requiredOptions.length?['authoritative-predicate-domain']:[]),...(op.requiredNumericDomains.length?['authoritative-numeric-predicate-domain','numeric-domain-and-rounding']:[]),...(op.contextualNumbers?['authoritative-contextual-value','numeric-domain-and-rounding']:[]),...(Object.values(op.contextualNumbers??{}).some(x=>x.nativeGrammar==='unsupported-conditional')?['conditional-value-semantics','conditional-value-runtime-contract']:[]),...(Object.values(op.contextualNumbers??{}).some(x=>x.nativeGrammar==='native-ternary')?['conditional-value-source-parity','eager-conditional-fact-completeness']:[])]);
 return {status:issues.size?'blocked':'lowered-review',operation:op,capabilityNeeds,issues:sort(issues),dependencyIds:refs.map(x=>x.id).sort(cmp),referenceReviewRequired:refs.filter(x=>x.status==='name-review'&&!pinnedTarget(x)).map(x=>x.id).sort(cmp)};
}
