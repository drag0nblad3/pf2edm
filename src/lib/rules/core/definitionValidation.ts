import type { EffectOutcomeGate, EffectOutcomeTest, RuleIssue } from './contracts';
import { isJson, isNonemptyString as str, isPredicate, isRecord as record } from './predicates';

const kinds = new Set(['basic','skill','feat','spell','item','creature','condition','class','ancestry','hazard']);
const domains = new Set(['action','weapon','spell','effect','creature']);
const modifierTypes = new Set(['circumstance','status','item','untyped','proficiency']);
function source(v: unknown): boolean {
  return record(v) && str(v.id) && str(v.name) && typeof v.kind === 'string' && kinds.has(v.kind) &&
    (v.edition === undefined || v.edition === 'legacy' || v.edition === 'remaster') &&
    (v.origin === undefined || str(v.origin));
}
function parameter(v: unknown): boolean {
  return v === undefined || str(v) || (typeof v === 'number' && Number.isFinite(v));
}
function traits(v: unknown): boolean {
  return Array.isArray(v) && Array.from(v).every(t => record(t) && str(t.id) && parameter(t.parameter));
}
function data(v: unknown): boolean { return record(v) && isJson(v); }
function optionalPredicate(v: unknown): boolean { return v === undefined || isPredicate(v); }
export function validElement(v: unknown): boolean {
  return record(v) && str(v.id) && str(v.type) && source(v.source) && data(v.data) && optionalPredicate(v.predicate);
}
export function validModifier(v: unknown): boolean {
  return record(v) && str(v.id) && source(v.source) && str(v.selector) && typeof v.type === 'string' &&
    modifierTypes.has(v.type) && typeof v.value === 'number' && Number.isFinite(v.value) && optionalPredicate(v.predicate);
}
export function validRequirement(v: unknown): boolean {
  return record(v) && str(v.id) && isPredicate(v.predicate) && (v.source === undefined || source(v.source)) &&
    (v.message === undefined || str(v.message));
}
export function validException(v: unknown): boolean {
  return record(v) && str(v.id) && source(v.source) && typeof v.domain === 'string' &&
    ['restriction','cost','modifier','trigger'].includes(v.domain) && str(v.targetRuleId) &&
    typeof v.priority === 'number' && Number.isSafeInteger(v.priority) && optionalPredicate(v.predicate) && record(v.operation) &&
    ((v.operation.type === 'suppress' && Object.keys(v.operation).length === 1) ||
      (v.operation.type === 'replace' && Object.keys(v.operation).length === 2 && isJson(v.operation.value)));
}
function validOutcomeTest(v:unknown):v is EffectOutcomeTest {
  return record(v)&&str(v.effectId)&&Array.isArray(v.outcomes)&&v.outcomes.length>0&&v.outcomes.length<=64&&
    Array.from(v.outcomes).every(str)&&new Set(v.outcomes).size===v.outcomes.length;
}
export function validEffectOutcomeGate(v:unknown):v is EffectOutcomeGate {
  if(!validOutcomeTest(v)||!record(v)||Object.keys(v).some(k=>!['effectId','outcomes','and'].includes(k)))return false;
  if(!Object.hasOwn(v,'and'))return true;
  return Array.isArray(v.and)&&v.and.length>0&&v.and.length<=24&&
    v.and.every(t=>validOutcomeTest(t)&&Object.keys(t).length===2)&&
    new Set([v.effectId,...v.and.map(t=>t.effectId)]).size===v.and.length+1;
}
export function effectOutcomeTests(gate:EffectOutcomeGate):readonly EffectOutcomeTest[]{
  return [{effectId:gate.effectId,outcomes:gate.outcomes},...(gate.and??[])];
}
function integer(v: unknown): v is number { return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0; }

/** Structural validation, NOT a declaration of full mechanical support. Unknown element
 * and effect types are deliberately preserved for the appropriate handler/coverage audit.
 */
export function validateActionDefinition(input: unknown): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const id = record(input) && str(input.id) ? input.id : 'unknown-action';
  const fail = (field: string) => issues.push({ code: 'invalid-definition', ruleId: id, message: 'Invalid ' + field });
  if (!record(input)) { fail('action object'); return issues; }
  if (!str(input.id)) fail('action ID');
  if (!source(input.source)) fail('source');
  if (typeof input.automation !== 'string' || !['automated','partial','manual'].includes(input.automation)) fail('automation status');
  if (!record(input.traits) || !Object.entries(input.traits).every(([domain, entries]) => domains.has(domain) && traits(entries))) fail('trait sets');
  const t = input.target;
  if (!record(t) || !integer(t.min) || !integer(t.max) || t.min > t.max || !str(t.kind) ||
      (t.rangeFeet !== undefined && (typeof t.rangeFeet !== 'number' || !Number.isFinite(t.rangeFeet) || t.rangeFeet < 0))) fail('target');
  if(record(t)&&(t.groups!==undefined||t.groupOverlap!==undefined)){
    if(!Array.isArray(t.groups)||!t.groups.length||t.groups.length>32||!['allow','disjoint'].includes(String(t.groupOverlap))||
      !t.groups.every(g=>record(g)&&Object.keys(g).every(k=>['key','min','max','repeat'].includes(k))&&(g.repeat===undefined||g.repeat===true)&&typeof g.key==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(g.key)&&integer(g.min)&&integer(g.max)&&g.min<=g.max&&g.max<=128)||
      new Set(t.groups.map(g=>g.key)).size!==t.groups.length)fail('recipient groups');
  }
  const entries = (name: string, validate: (v: unknown) => boolean, optional = false) => {
    const v = input[name];
    if (v === undefined && optional) return;
    if (!Array.isArray(v)) { fail(name); return; }
    const seen = new Set<string>();
    for (const [i, entry] of Array.from(v).entries()) {
      if (!validate(entry)) { fail(name + '[' + i + ']'); continue; }
      if (record(entry) && str(entry.id)) {
        if (seen.has(entry.id)) fail(name + ' duplicate ID ' + entry.id);
        seen.add(entry.id);
      }
    }
  };
  entries('costs', c => record(c) && str(c.id) && str(c.resource) && integer(c.amount));
  entries('effects', e => record(e) && str(e.id) && str(e.type) && data(e.data) && (e.traits === undefined || traits(e.traits)) &&
    (e.when === undefined || validEffectOutcomeGate(e.when)) &&
    (e.read === undefined || record(e.read)&&Object.keys(e.read).length===2&&str(e.read.effectId)&&str(e.read.output)) &&
    (e.scope === undefined || e.scope === 'action' || e.scope === 'target') &&
    (e.recipientGroup===undefined||e.scope==='target'&&record(t)&&Array.isArray(t.groups)&&t.groups.some(g=>record(g)&&g.key===e.recipientGroup)) &&
    (e.selectedBy===undefined||e.scope==='target'&&str(e.selectedBy)));
  entries('elements', validElement, true);
  entries('requirements', r => validRequirement(r) || isPredicate(r), true);
  entries('exceptions', validException, true);
  return issues;
}
