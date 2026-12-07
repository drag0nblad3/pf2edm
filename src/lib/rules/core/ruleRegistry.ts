import type { ActionDefinition, RuleContext, RuleElement, RuleElementHandler, RuleException, RuleIssue, RuleModifier, RuleRequirement, RuleDegreeAdjustment, RuleRollOption, RuleDamageDice, RuleDamageDefense, Predicate } from './contracts';
import { matchesPredicate } from './predicates';
import { validateActionDefinition, validElement, validModifier } from './definitionValidation';

/** Production stat elements return ordinary typed candidates; the owning
 * statistic still decides its base, stacking and applicability. No state writes. */
const invalid = (element: RuleElement, message: string) => ({
  issues: [{ code: 'invalid-element-data', ruleId: element.id, source: element.source, message }],
});
const flatModifier: RuleElementHandler = {
  type: 'FlatModifier',
  collect(element) {
    const { selector, type, value } = element.data;
    const candidate = { id: element.id, source: element.source, selector, type, value };
    if (Object.keys(element.data).some(k => !['selector', 'type', 'value'].includes(k)) ||
        !validModifier(candidate) || !Number.isSafeInteger(value))
      return invalid(element, 'Expected one literal typed statistic modifier');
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
    const { selector, from } = element.data;
    if (Object.keys(element.data).length !== 2 || typeof selector !== 'string' ||
        !context.roll || context.roll.selector !== selector ||
        !['attack', 'skill', 'save'].includes(context.roll.kind) ||
        context.roll.subjectId !== context.actorId || !Array.isArray(from) || !from.length ||
        new Set(from).size !== from.length ||
        from.some(d => !['criticalFailure', 'failure', 'success', 'criticalSuccess'].includes(d)))
      return invalid(element, 'Expected an exact scoped one-step degree improvement');
    return { degreeAdjustments: [{ id: element.id, source: element.source,
      from: from as RuleDegreeAdjustment['from'], shift: 1 }] };
  },
};

const damageTypes = new Set(['acid','bleed','poison','bludgeoning','piercing','slashing','cold',
  'electricity','fire','force','mental','sonic','spirit','vitality','void']);
const damageDice: RuleElementHandler = {
  type: 'DamageDice',
  collect(element, context) {
    const { selector, count, sides, type, category, criticalOnly, doubleOnCritical } = element.data;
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
      const { type, value } = element.data;
      if (Object.keys(element.data).length !== 2 ||
          context.roll?.kind !== 'damage' || context.roll.selector !== 'damage-mitigation' ||
          context.roll.subjectId !== context.actorId ||
          typeof type !== 'string' || (!damageTypes.has(type) && !['physical','all-damage','precision','all'].includes(type)) ||
          typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
        return invalid(element, 'Expected one bound literal damage defense');
      return { damageDefenses: [{ id: element.id, source: element.source, kind,
        require: [type === 'all' ? 'all-damage' : type], value }] };
    },
  };
}

// The derived namespace is reserved for registry output, never for raw
// activation facts. Producers may only depend on the authoritative base.
const ownedOptionPrefix = 'owned-option:';
function usesDerivedOption(p: Predicate | undefined): boolean {
  if (!p) return false;
  if ('option' in p) return p.option.startsWith(ownedOptionPrefix);
  if ('all' in p) return p.all.some(usesDerivedOption);
  if ('any' in p) return p.any.some(usesDerivedOption);
  return 'not' in p && usesDerivedOption(p.not);
}
const rollOption: RuleElementHandler = {
  type: 'RollOption',
  collect(element, context) {
    const { option, selector } = element.data;
    if (Object.keys(element.data).length !== 2 || typeof option !== 'string' ||
        !/^owned-option:[a-z0-9][a-z0-9:_-]*$/.test(option) ||
        typeof selector !== 'string' || !context.roll ||
        context.roll.selector !== selector || context.roll.subjectId !== context.actorId ||
        usesDerivedOption(element.predicate))
      return invalid(element, 'Expected a scoped literal option from base context');
    return { rollOptions: [{ id: element.id, source: element.source, option }] };
  },
};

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
  action(id: string): ActionDefinition | undefined {
    const action = this.actions.get(id);
    return action && structuredClone(action);
  }
  registerElement(handler: RuleElementHandler): void {
    if (!handler.type || this.handlers.has(handler.type)) throw new Error('Invalid or duplicate rule element handler: ' + handler.type);
    this.handlers.set(handler.type, handler);
  }
  collect(elements: readonly RuleElement[], context: RuleContext): {
    damageDice: readonly RuleDamageDice[]; damageDefenses: readonly RuleDamageDefense[];
    rollOptions: readonly RuleRollOption[]; options: readonly string[];
    degreeAdjustments: readonly RuleDegreeAdjustment[]; modifiers: readonly RuleModifier[]; exceptions: readonly RuleException[]; requirements: readonly RuleRequirement[]; issues: readonly RuleIssue[];
  } {
    const modifiers: RuleModifier[] = [], exceptions: RuleException[] = [], issues: RuleIssue[] = [], requirements: RuleRequirement[] = [];
    const degreeAdjustments: RuleDegreeAdjustment[] = [], dice: RuleDamageDice[] = [];
    const damageDefenses: RuleDamageDefense[] = [];
    const seen = new Set<string>(), valid: RuleElement[] = [];
    const rollOptions: RuleRollOption[] = [];
    // Strip any preinjected derived values. Every invocation recomputes them.
    const base = { ...context, options: context.options.filter(o => !o.startsWith(ownedOptionPrefix)) };
    for (const element of elements) {
      if (!validElement(element)) {
        issues.push({ code: 'invalid-element', ruleId: element?.id ?? 'unknown-element', message: 'Malformed rule element' });
        continue;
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
    // Option producers precede every consumer irrespective of catalog order.
    // Reject chains/cycles (including negated dependencies) in this slice.
    let invalidProducer = false;
    for (const element of valid.filter(e => e.type === 'RollOption')) {
      const result = rollOption.collect(element, base);
      if (result.issues?.length) {
        issues.push(...result.issues);
        invalidProducer = true;
        continue;
      }
      if (matchesPredicate(element.predicate, base)) rollOptions.push(...(result.rollOptions ?? []));
    }
    const options = [...new Set([...base.options, ...rollOptions.map(o => o.option)])];
    const effective = { ...base, options };
    for (const element of valid.filter(e => e.type !== 'RollOption')) {
      if ((invalidProducer || issues.length > 0) && usesDerivedOption(element.predicate)) continue;
      if (!matchesPredicate(element.predicate, effective)) continue;
      const result = this.handlers.get(element.type)!.collect(element, effective);
      modifiers.push(...(result.modifiers ?? []));
      degreeAdjustments.push(...(result.degreeAdjustments ?? []));
      dice.push(...(result.damageDice ?? []));
      damageDefenses.push(...(result.damageDefenses ?? []));
      exceptions.push(...(result.exceptions ?? []));
      requirements.push(...(result.requirements ?? []));
      issues.push(...(result.issues ?? []));
    }
    return { modifiers, degreeAdjustments, damageDice: dice, damageDefenses, exceptions, requirements, issues, rollOptions, options };
  }
}
