import type {Json, RuleContext, RuleDegreeAdjustment, RuleElement, RuleElementHandler, RuleModifierAdjustment, RuleNote} from './contracts';
import {resolveFoundryFormula} from './foundryFormula';

/** General Foundry value fields: a safe integer, a pinned arithmetic formula
 * or inclusive brackets. Formulas read only the roll-local fact snapshot and
 * fail closed on a missing or nonnumeric fact. */
export function ruleNumber(raw:Json|undefined,context:Pick<RuleContext,'facts'>):number|undefined{
  if(raw===undefined||raw===null||typeof raw==='boolean'||Array.isArray(raw))return;
  const result=resolveFoundryFormula(raw,context.facts);
  return result.ok&&Number.isSafeInteger(result.value)?result.value:undefined;
}

export const invalid=(element:RuleElement,message:string)=>({
  issues:[{code:'invalid-element-data',ruleId:element.id,source:element.source,message}],
});
export const literalSlug=(value:unknown):value is string=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(value);
const only=(element:RuleElement,allowed:readonly string[])=>Object.keys(element.data).every(k=>allowed.includes(k));

export const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
type Degree=typeof degrees[number];
const isDegree=(value:unknown):value is Degree=>typeof value==='string'&&(degrees as readonly string[]).includes(value);
const shifts:Readonly<Record<string,Pick<RuleDegreeAdjustment,'shift'|'to'>>>={
  'one-degree-better':{shift:1},'one-degree-worse':{shift:-1},
  'two-degrees-better':{shift:2},'two-degrees-worse':{shift:-2},
  'to-critical-failure':{to:'criticalFailure'},'to-failure':{to:'failure'},
  'to-success':{to:'success'},'to-critical-success':{to:'criticalSuccess'},
};

/** Foundry `adjustment` maps (`all` or one key per degree). Each entry is one
 * candidate; the check owner applies only those whose `from` matches. */
export function degreeAdjustmentsFrom(element:RuleElement,adjustment:Json|undefined):RuleDegreeAdjustment[]|undefined{
  if(!adjustment||typeof adjustment!=='object'||Array.isArray(adjustment))return;
  const entries=Object.entries(adjustment);
  if(!entries.length||entries.length>4||(Object.hasOwn(adjustment,'all')&&entries.length!==1))return;
  const out:RuleDegreeAdjustment[]=[];
  for(const [from,change] of entries){
    const shift=typeof change==='string'&&Object.hasOwn(shifts,change)?shifts[change]:undefined;
    if(!shift||(from!=='all'&&!isDegree(from)))return;
    out.push({id:entries.length===1?element.id:element.id+':'+from,source:element.source,
      from:from==='all'?[...degrees]:[from as Degree],...shift});
  }
  return out;
}

const adjustmentModes=['add','subtract','multiply','upgrade','downgrade','override'] as const;
export const adjustModifier:RuleElementHandler={
  type:'AdjustModifier',
  collect(element,context){
    const {selector,slug,mode,value}=element.data;
    const resolved=ruleNumber(value,context);
    if(!only(element,['selector','slug','mode','value'])||typeof selector!=='string'||!selector||
       !literalSlug(slug)||typeof mode!=='string'||!(adjustmentModes as readonly string[]).includes(mode)||resolved===undefined)
      return invalid(element,'Expected one slugged statistic modifier adjustment');
    const result:RuleModifierAdjustment={id:element.id,source:element.source,selector,slug,
      mode:mode as RuleModifierAdjustment['mode'],value:resolved};
    return {modifierAdjustments:[result]};
  },
};

export const note:RuleElementHandler={
  type:'Note',
  collect(element,context){
    const {selector,text,title,outcome}=element.data;
    if(!only(element,['selector','text','title','outcome'])||typeof selector!=='string'||!selector||
       !context.roll||context.roll.selector!==selector||context.roll.subjectId!==context.actorId||
       typeof text!=='string'||!text.trim()||text.length>4096||(title!==undefined&&(typeof title!=='string'||!title.trim()))||
       (outcome!==undefined&&(!Array.isArray(outcome)||!outcome.length||new Set(outcome).size!==outcome.length||!outcome.every(isDegree))))
      return invalid(element,'Expected one scoped check note');
    const result:RuleNote={id:element.id,source:element.source,selector,text,
      ...(title===undefined?{}:{title:title as string}),...(outcome===undefined?{}:{outcomes:outcome as Degree[]})};
    return {notes:[result]};
  },
};

/** Damage types, conditions and effect traits share one slug domain. The
 * native mitigation or condition owner decides what the slug blocks. */
export const immunity:RuleElementHandler={
  type:'Immunity',
  collect(element,context){
    const {type,exceptions}=element.data;
    if(!only(element,['type','exceptions'])||!literalSlug(type)||
       !context.roll||!['damage-mitigation','immunity'].includes(context.roll.selector)||context.roll.subjectId!==context.actorId||
       (exceptions!==undefined&&(!Array.isArray(exceptions)||!exceptions.every(literalSlug))))
      return invalid(element,'Expected one bound immunity');
    return {immunities:[{id:element.id,source:element.source,type,
      ...(exceptions===undefined?{}:{exceptions:[...exceptions as string[]]})}]};
  },
};
