import {validateCompiledEntry} from './compiledEntryValidation';
import {nativeContextOptions} from './nativeRollOptions';
import type { ActionDefinition, RuleContext, RuleElement, RuleElementHandler, RuleException, RuleIssue, RuleModifier, RuleRequirement, RuleDegreeAdjustment, RuleRollOption, RuleDamageDice, RuleDiceSizeOverride, RuleDamageDefense, RuleActorValue, RuleItemGrant, Predicate } from './contracts';
import type {CompiledEntry} from './contracts';
import { matchesPredicate } from './predicates';
import { rollOptionDependencies, settleRollOptionDependencies } from './runtimeRollOptions';
import { validateActionDefinition, validElement, validModifier } from './definitionValidation';
import { adjustModifier, degreeAdjustmentsFrom, immunity, invalid, literalSlug, note, ruleNumber } from './ruleValueHandlers';
import type { RuleImmunity, RuleModifierAdjustment, RuleNote } from './contracts';

/** Production stat elements return ordinary typed candidates; the owning
 * statistic still decides its base, stacking and applicability. No state writes. */
const flatModifier: RuleElementHandler = {
  type: 'FlatModifier',
  collect(element, context) {
    const { selector, type, value, slug } = element.data;
    // Literal, formula or bracket values resolve against the roll-local facts.
    const resolved = ruleNumber(value, context);
    const candidate = { id: element.id, source: element.source, selector, type, value: resolved,
      ...(slug === undefined ? {} : { slug }) };
    if (Object.keys(element.data).some(k => !['selector', 'type', 'value', 'slug'].includes(k)) ||
        (slug !== undefined && !literalSlug(slug)) || !validModifier(candidate) || resolved === undefined)
      return invalid(element, 'Expected one typed statistic modifier with a resolvable value');
    return { modifiers: [candidate as RuleModifier] };
  },
};
const ephemeralOffGuard: RuleElementHandler = {
  type: 'EphemeralEffect',
  collect(element, context) {
    // Only this bounded target-local condition is supported. It is a
    // check-time contribution, not a persistent condition or an actor mutation.
    if (element.data.condition !== 'off-guard' || element.data.selector !== 'ac' ||
        Object.keys(element.data).length !== 2 || context.targetIds.length !== 1 ||
        context.targetIds[0] === context.actorId)
      return invalid(element, 'Expected a target-local off-guard AC contribution');
    return { modifiers: [{ id: element.id, source: element.source, selector: 'ac',
      type: 'circumstance', value: -2 }] };
  },
};

const degreeImprovement: RuleElementHandler = {
  type: 'AdjustDegreeOfSuccess',
  collect(element, context) {
    const { selector, from, adjustment } = element.data;
    const scoped = typeof selector === 'string' && !!context.roll && context.roll.selector === selector &&
      ['attack', 'skill', 'save', 'perception', 'flat'].includes(context.roll.kind) &&
      context.roll.subjectId === context.actorId;
    // General Foundry shape: one candidate per adjusted degree.
    if (Object.hasOwn(element.data, 'adjustment')) {
      const adjustments = Object.keys(element.data).length === 2 && scoped ? degreeAdjustmentsFrom(element, adjustment) : undefined;
      return adjustments ? { degreeAdjustments: adjustments } : invalid(element, 'Expected a scoped degree adjustment map');
    }
    if (Object.keys(element.data).length !== 2 || !scoped || !Array.isArray(from) || !from.length ||
        new Set(from).size !== from.length ||
        from.some(d => !['criticalFailure', 'failure', 'success', 'criticalSuccess'].includes(d)))
      return invalid(element, 'Expected an exact scoped one-step degree improvement');
    return { degreeAdjustments: [{ id: element.id, source: element.source,
      from: from as RuleDegreeAdjustment['from'], shift: 1 }] };
  },
};

/** Explicit native actor domains only; no raw actor path mutation. */
const actorValue: RuleElementHandler = {
  type: 'ActiveEffectLike',
  collect(element, context) {
    const {selector,mode,valueFrom,value}=element.data;
    if(selector==='versatile-vials-max'){
      const taken=context.facts['item:times-taken'],resolved=ruleNumber(value,context);
      if(Object.keys(element.data).length!==3||mode!=='upgrade'||value!=='4 + @item.timesTaken'||context.roll?.selector!==selector||
         context.roll.kind!=='other'||context.roll.subjectId!==context.actorId||context.targetIds.length!==0||
         typeof taken!=='number'||!Number.isSafeInteger(taken)||taken<1||taken>3||resolved===undefined)
        return invalid(element,'Expected a bound acquired daily resource maximum');
      return {actorValues:[{id:element.id,source:element.source,selector,mode,value:resolved}]};
    }
    if(selector==='breath-capacity'){
      if(Object.keys(element.data).length!==3||mode!=='override'||context.roll?.selector!==selector||context.roll.kind!=='other'||context.roll.subjectId!==context.actorId||context.targetIds.length!==0||typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>3000)
        return invalid(element,'Expected a bound breath capacity upgrade');
      return {actorValues:[{id:element.id,source:element.source,selector,mode,value}]};
    }
    if(selector==='dying-maximum'){
      if(Object.keys(element.data).length!==3||mode!=='override'||value!==5||context.roll?.selector!==selector||context.roll.kind!=='other'||context.roll.subjectId!==context.actorId||context.targetIds.length!==0)
        return invalid(element,'Expected a bound literal maximum Dying threshold');
      return {actorValues:[{id:element.id,source:element.source,selector,mode,value}]};
    }
    if(selector==='recovery-dc-base'){
      if(Object.keys(element.data).length!==3||mode!=='subtract'||context.roll?.selector!==selector||
         context.roll.kind!=='other'||context.roll.subjectId!==context.actorId||context.targetIds.length!==0||
         typeof value!=='number'||!Number.isSafeInteger(value)||value<1||value>10)
        return invalid(element,'Expected a bound literal recovery DC reduction');
      return {actorValues:[{id:element.id,source:element.source,selector,mode,value}]};
    }
    if(selector==='flanking-gang-up'){
      // Foundry `flanking.canGangUp` add `true`: any ally counts as a
      // flanking partner. Narrower partner lists stay unbound.
      if(Object.keys(element.data).length!==3||mode!=='add'||value!==1&&value!==2||context.roll?.selector!==selector||
         context.roll.kind!=='other'||context.roll.subjectId!==context.actorId||context.targetIds.length!==0)
        return invalid(element,'Expected a bound any-ally Gang Up projection');
      return {actorValues:[{id:element.id,source:element.source,selector,mode,value}]};
    }
    const level=context.facts['actor-level'];
    if(Object.keys(element.data).length!==3||selector!=='off-guard-protection-level'||mode!=='override'||
       valueFrom!=='actor-level'||context.roll?.selector!==selector||context.roll.subjectId!==context.actorId||
       typeof level!=='number'||!Number.isSafeInteger(level)||level<0||level>30)
      return invalid(element,'Expected a bound actor-level protection projection');
    return {actorValues:[{id:element.id,source:element.source,selector,mode,value:level}]};
  },
};
const damageTypes = new Set(['acid','bleed','poison','bludgeoning','piercing','slashing','cold',
  'electricity','fire','force','mental','sonic','spirit','vitality','void']);
const damageDice: RuleElementHandler = {
  type: 'DamageDice',
  collect(element, context) {
    const { selector, count, sides, type, category, criticalOnly, doubleOnCritical } = element.data;
    if(Object.hasOwn(element.data,'overrideSides')){
      const overrideSides=element.data.overrideSides;
      if(Object.keys(element.data).some(k=>!['selector','overrideSides'].includes(k))||
         typeof selector!=='string'||!context.roll||context.roll.selector!==selector||
         !['damage','other'].includes(context.roll.kind)||context.roll.subjectId!==context.actorId||
         typeof overrideSides!=='number'||![4,6,8,10,12].includes(overrideSides))
        return invalid(element,'Expected one bound base die-size override');
      return {diceSizeOverrides:[{id:element.id,source:element.source,selector,sides:overrideSides}]};
    }
    if (Object.keys(element.data).some(k => !['selector','count','sides','type','category','criticalOnly','doubleOnCritical'].includes(k)) ||
        !context.roll || context.roll.kind !== 'damage' || context.roll.selector !== selector ||
        context.roll.subjectId !== context.actorId || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1 || count > 10 ||
        typeof sides !== 'number' || ![4,6,8,10,12].includes(sides) ||
        typeof type !== 'string' || !damageTypes.has(type) ||
        (category !== 'ordinary' && category !== 'precision' && category !== 'persistent') ||
        (type === 'bleed' && category !== 'persistent') || typeof criticalOnly !== 'boolean' ||
        (doubleOnCritical !== undefined && typeof doubleOnCritical !== 'boolean') ||
        (criticalOnly && doubleOnCritical === true))
      return invalid(element, 'Expected a scoped bounded damage dice term');
    return { damageDice: [{ id: element.id, source: element.source, count, sides, type, category,
      criticalOnly, ...(doubleOnCritical === undefined ? {} : { doubleOnCritical }) }] };
  },
};

function damageDefense(kind: RuleDamageDefense['kind']): RuleElementHandler {
  return {
    type: kind === 'resistance' ? 'Resistance' : 'Weakness',
    collect(element, context) {
      const { type, value, exceptions, doubleVs } = element.data;
      const resolved = ruleNumber(value, context);
      const slugs = (list: unknown) => list === undefined || Array.isArray(list) && list.length <= 16 && list.every(literalSlug);
      if (Object.keys(element.data).some(k => !['type', 'value', 'exceptions', 'doubleVs'].includes(k)) ||
          context.roll?.kind !== 'damage' || context.roll.selector !== 'damage-mitigation' ||
          context.roll.subjectId !== context.actorId ||
          typeof type !== 'string' || (!damageTypes.has(type) && !['physical','all-damage','precision','all','persistent-damage'].includes(type)) ||
          resolved === undefined || resolved < 0 || !slugs(exceptions) || !slugs(doubleVs) ||
          (kind === 'weakness' && doubleVs !== undefined))
        return invalid(element, 'Expected one bound damage defense with a resolvable value');
      return { damageDefenses: [{ id: element.id, source: element.source, kind,
        require: [type === 'all' ? 'all-damage' : type], value: resolved,
        ...(exceptions === undefined ? {} : { exceptions: [...exceptions as string[]] }),
        ...(doubleVs === undefined ? {} : { doubleVs: [...doubleVs as string[]] }) }] };
    },
  };
}

const itemGrant: RuleElementHandler = {
  type: 'GrantItem',
  collect(element, context) {
    const { targetId } = element.data;
    if (Object.keys(element.data).length !== 1 || typeof targetId !== 'string' ||
        !/^(feats|class-features|actions):[A-Za-z0-9]+$/.test(targetId) || targetId === element.source.id ||
        context.actionId !== 'owned:acquisition' || context.roll || context.targetIds.length !== 0)
      return invalid(element, 'Expected a pinned feat, class-feature or action grant in acquisition scope');
    return { itemGrants: [{ id: element.id, source: element.source, targetId }] };
  },
};

// The derived namespace is reserved for registry output, never for raw
// activation facts. Derived dependencies use the shared scheduler.
const ownedOptionPrefix = 'owned-option:';
const derivedDependencies=(p:Predicate|undefined)=>rollOptionDependencies(p).filter(o=>o.startsWith(ownedOptionPrefix));
const rollOption: RuleElementHandler = {
  type: 'RollOption',
  collect(element, context) {
    const { option, selector } = element.data;
    if (Object.keys(element.data).length !== 2 || typeof option !== 'string' ||
        !/^owned-option:[a-z0-9][a-z0-9:_-]*$/.test(option) ||
        typeof selector !== 'string' || !context.roll ||
        context.roll.selector !== selector || context.roll.subjectId !== context.actorId)
      return invalid(element, 'Expected a scoped literal option');
    return { rollOptions: [{ id: element.id, source: element.source, option }] };
  },
};

/** Stable comparison of the validated mechanical fields, not object insertion order. */
function occurrenceSignature(element:RuleElement):string {
  const {id,kind,name,edition,origin}=element.source;
  return JSON.stringify([element.type,{id,kind,name,edition,origin},element.predicate,element.data],(_key,value)=>
    value&&typeof value==='object'&&!Array.isArray(value)
      ?Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])):value);
}

/** Construct per ruleset/version; duplicate registrations are configuration errors. */
export class RuleRegistry {
  private readonly actions = new Map<string, ActionDefinition>();
  private readonly handlers = new Map<string, RuleElementHandler>();

  constructor() {
    this.registerElement(flatModifier);
    this.registerElement(ephemeralOffGuard);
    this.registerElement(degreeImprovement);
    this.registerElement(rollOption);
    this.registerElement(damageDice);
    this.registerElement(damageDefense('resistance'));
    this.registerElement(damageDefense('weakness'));
    this.registerElement(itemGrant);
    this.registerElement(actorValue);
    this.registerElement(adjustModifier);
    this.registerElement(note);
    this.registerElement(immunity);
  }

  registerAction(action: ActionDefinition): void {
    this.registerActions([action]);
  }
  /** A reviewed source may expose multiple actions. Validate and clone the
   * complete batch before publishing any of them. */
  registerActions(actions: readonly ActionDefinition[]): void {
    const staged = new Map<string, ActionDefinition>();
    for (const action of actions) {
      const issues = validateActionDefinition(action);
      if (issues.length) throw new Error(issues.map(i => i.message).join('; '));
      if (this.actions.has(action.id) || staged.has(action.id)) throw new Error('Duplicate action: ' + action.id);
      staged.set(action.id, structuredClone(action));
    }
    for (const [id, action] of staged) this.actions.set(id, action);
  }
  /** Publishes the actions of Unified IR entries, all or none. Rules stay with
   * their owners and are passed to collect(); DNI and uncompiled entries are
   * validated to carry nothing. */
  registerEntries(entries: readonly CompiledEntry[]): void {
    const sources = new Set<string>();
    for (const entry of entries) {
      const issues = validateCompiledEntry(entry);
      if (issues.length) throw new Error(issues.map(i => i.message).join('; '));
      if (sources.has(entry.sourceId)) throw new Error('Duplicate entry: ' + entry.sourceId);
      sources.add(entry.sourceId);
      // An automated entry may not carry a passive rule nothing can read.
      const unhandled = entry.status === 'automated' && entry.rules.find(rule => !this.handlers.has(rule.type));
      if (unhandled) throw new Error('No handler for ' + unhandled.type + ' in automated entry ' + entry.sourceId);
    }
    this.registerActions(entries.flatMap(entry => entry.actions));
  }
  action(id: string): ActionDefinition | undefined {
    const action = this.actions.get(id);
    return action && structuredClone(action);
  }
  /** Diagnostic snapshot: callers cannot mutate registered definitions. */
  actionIds(): readonly string[] { return [...this.actions.keys()]; }
  actionDefinitions(): readonly ActionDefinition[] { return [...this.actions.values()].map(action=>structuredClone(action)); }
  hasElementHandler(type: string): boolean { return this.handlers.has(type); }
  registerElement(handler: RuleElementHandler): void {
    if (!handler.type || this.handlers.has(handler.type)) throw new Error('Invalid or duplicate rule element handler: ' + handler.type);
    this.handlers.set(handler.type, handler);
  }
  collect(elements: readonly RuleElement[], context: RuleContext, knownDerivedOptions: readonly string[] = []): {
    damageDice: readonly RuleDamageDice[]; diceSizeOverrides: readonly RuleDiceSizeOverride[]; damageDefenses: readonly RuleDamageDefense[];
    itemGrants: readonly RuleItemGrant[];
    actorValues: readonly RuleActorValue[];
    rollOptions: readonly RuleRollOption[]; options: readonly string[];
    degreeAdjustments: readonly RuleDegreeAdjustment[]; modifierAdjustments: readonly RuleModifierAdjustment[];
    notes: readonly RuleNote[]; immunities: readonly RuleImmunity[]; modifiers: readonly RuleModifier[]; exceptions: readonly RuleException[]; requirements: readonly RuleRequirement[]; issues: readonly RuleIssue[];
  } {
    const modifiers: RuleModifier[] = [], exceptions: RuleException[] = [], issues: RuleIssue[] = [], requirements: RuleRequirement[] = [];
    const degreeAdjustments: RuleDegreeAdjustment[] = [], dice: RuleDamageDice[] = [];
    const damageDefenses: RuleDamageDefense[] = [], diceSizeOverrides: RuleDiceSizeOverride[] = [], actorValues: RuleActorValue[] = [];
    const itemGrants: RuleItemGrant[] = [];
    const modifierAdjustments: RuleModifierAdjustment[] = [], notes: RuleNote[] = [], immunities: RuleImmunity[] = [];
    const seen = new Set<string>(), valid: RuleElement[] = [];
    const signatures=new Map<string,string|undefined>(), conflicts=new Set<string>();
    const rollOptions: RuleRollOption[] = [];
    // Strip any preinjected derived values. Every invocation recomputes them.
    const base = { ...context, options: nativeContextOptions(context).filter(o => !o.startsWith(ownedOptionPrefix)) };
    // Exact repeats are idempotent; conflicting or malformed competing
    // records have no authority, regardless of input order.
    for(const element of elements){
      if(typeof element?.id!=='string')continue;
      const signature=validElement(element)?occurrenceSignature(element):undefined;
      if(signatures.has(element.id)&&(signature===undefined||signatures.get(element.id)!==signature))
        conflicts.add(element.id);
      signatures.set(element.id,signature);
    }
    for (const element of elements) {
      if (!validElement(element)) {
        issues.push({ code: 'invalid-element', ruleId: element?.id ?? 'unknown-element', message: 'Malformed rule element' });
        continue;
      }
      if(conflicts.has(element.id)){
        if(!seen.has(element.id))issues.push({code:'conflicting-element',ruleId:element.id,source:element.source,message:'Conflicting occurrence copies excluded'});
        seen.add(element.id);continue;
      }
      if (seen.has(element.id)) {
        issues.push({ code: 'duplicate-element', ruleId: element.id, message: 'Rule element supplied more than once', source: element.source });
        continue;
      }
      seen.add(element.id);
      const handler = this.handlers.get(element.type);
      if (!handler) {
        issues.push({ code: 'unsupported-element', ruleId: element.id, message: 'No handler for ' + element.type, source: element.source });
        continue;
      }
      valid.push(element);
    }
    // Bound registry elements share the existing dependency scheduler.
    // Inventory includes known absent producers (e.g. an unowned feat).
    type BoundProducer={element:RuleElement;output:RuleRollOption};
    const groups=new Map<string,BoundProducer[]>();
    for(const option of knownDerivedOptions){
      if(!/^owned-option:[a-z0-9][a-z0-9:_-]*$/.test(option)){
        issues.push({code:'invalid-option-inventory',ruleId:context.actionId,message:'Invalid derived option inventory'});continue;
      }
      groups.set(option,[]);
    }
    for(const element of valid.filter(e=>e.type==='RollOption')){
      const result=rollOption.collect(element,base);
      issues.push(...(result.issues??[]));
      for(const output of result.rollOptions??[]){
        if(!groups.has(output.option))groups.set(output.option,[]);
        groups.get(output.option)!.push({element,output});
      }
    }
    const options=new Set(base.options),known=new Set(base.options);
    const optionIssues:RuleIssue[]=[];
    if(groups.size>1024||valid.length>4096)optionIssues.push({code:'invalid-option-inventory',ruleId:context.actionId,message:'Option inventory exceeds bounds'});
    if(issues.length&&groups.size)optionIssues.push({code:'invalid-option-producer',ruleId:context.actionId,message:'Producer inventory contains invalid elements'});
    settleRollOptionDependencies(groups,({element})=>derivedDependencies(element.predicate),({element,output})=>{
      if(derivedDependencies(element.predicate).some(o=>!known.has(o))){
        optionIssues.push({code:'unknown-option-predicate',ruleId:element.id,message:'Derived option inventory incomplete'});return new Set<string>();
      }
      if(!matchesPredicate(element.predicate,{...base,options:[...options]}))return new Set<string>();
      rollOptions.push(output);return new Set([output.option]);
    },options,known,optionIssues);
    issues.push(...optionIssues);
    if(optionIssues.length){rollOptions.length=0;options.clear();for(const o of base.options)options.add(o);}
    const effective={...base,options:[...options]};
    for(const element of valid.filter(e=>e.type!=='RollOption')){
      const deps=derivedDependencies(element.predicate);
      if(deps.length&&(optionIssues.length||deps.some(o=>!known.has(o)))){
        issues.push({code:'unknown-option-predicate',ruleId:element.id,message:'Derived option context incomplete'});continue;
      }
      if (!matchesPredicate(element.predicate, effective)) continue;
      const result = this.handlers.get(element.type)!.collect(element, effective);
      modifiers.push(...(result.modifiers ?? []));
      degreeAdjustments.push(...(result.degreeAdjustments ?? []));
      dice.push(...(result.damageDice ?? []));
      diceSizeOverrides.push(...(result.diceSizeOverrides ?? []));
      damageDefenses.push(...(result.damageDefenses ?? []));
      itemGrants.push(...(result.itemGrants ?? []));
      actorValues.push(...(result.actorValues ?? []));
      modifierAdjustments.push(...(result.modifierAdjustments ?? []));
      notes.push(...(result.notes ?? []));
      immunities.push(...(result.immunities ?? []));
      exceptions.push(...(result.exceptions ?? []));
      requirements.push(...(result.requirements ?? []));
      issues.push(...(result.issues ?? []));
    }
    return { actorValues, modifiers, modifierAdjustments, notes, immunities, degreeAdjustments, damageDice: dice, diceSizeOverrides, damageDefenses, itemGrants, exceptions, requirements, issues, rollOptions, options: effective.options };
  }
}
