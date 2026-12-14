import type {DamageComponent,DamageEffect,DamageDefenses,DamageDefense,ValuedDefense,ResistanceIgnore} from './damage';
import {mergeResistanceIgnores,matchingResistanceIgnores,validateResistanceIgnores,maximumResistanceAssignment} from './damageResistance';

const physical = new Set(['bludgeoning', 'piercing', 'slashing', 'bleed']);
function tokens(component: DamageComponent, effect: DamageEffect): Set<string> {
  return new Set(['all-damage', component.type, ...(physical.has(component.type) ? ['physical'] : []),
    ...(component.category ? [component.category] : []), ...(effect.tags ?? []), ...(component.tags ?? [])]);
}
function matches(defense: DamageDefense, options: Set<string>): boolean {
  return defense.require.length > 0 && defense.require.every(t => options.has(t)) && !(defense.except ?? []).some(t => options.has(t));
}
function valueFor(defense: ValuedDefense, options: Set<string>): number {
  return defense.value * (defense.doubleIf?.length && defense.doubleIf.every(t => options.has(t)) ? 2 : 1);
}
interface DamagePart {amount:number;options:Set<string>;defenseOptions?:Set<string>;ignores:readonly ResistanceIgnore[]}
interface Bucket { type: string; amount: number; parts: DamagePart[] }
export interface DefenseApplication { id: string; type: string; amount: number }
export interface ResistanceChoice { id: string; type: string; amount: number }

/** Spring 2026 Player Core p408: one application per weakness/resistance per
 * effect, multiple distinct weaknesses stack, at most one resistance per type.
 * A Strike/spell is one effect; activity caller determines combined effects.
 * Explicit weakness destination can resolve ambiguous multi-type effects.
 */
export function mitigateDamage(effect: DamageEffect, defenses: DamageDefenses,
  weaknessDestinations: Readonly<Record<string, string>> = {},
  resistanceDestinations: Readonly<Record<string, string>> = {}) {
  return mitigateDamageInternal(effect,defenses,weaknessDestinations,resistanceDestinations);
}

/** A homogeneous physical damage component can use another physical type
 * solely for immunity and resistance. Choose by the actual defense severity,
 * not by damage after weaknesses or by capped rolled damage. Preserve the
 * original damage type and all source/category facts, including inherited precision. No mixed-packet or
 * contact policy is implied by this primitive. */
export function mitigateAlternativePhysicalDefense(effect:DamageEffect,defenses:DamageDefenses,alternate:string){
  const part=effect.components.find(p=>p.category!=='precision')??effect.components[0];
  const allowed=new Set(['piercing','bludgeoning','slashing']);
  // Precision inherits the attack's type; its own immunity remains in force.
  // One ordinary component and one precision component may share this source.
  if(!part||effect.components.length>2||
     !allowed.has(part.type)||!allowed.has(alternate)||part.type===alternate||effect.contactWeaknesses?.length||
     new Set(effect.components.map(p=>p.category==='precision'?'precision':'normal')).size!==effect.components.length||
     effect.components.some(p=>p.type!==part.type||p.category&&p.category!=='normal'&&p.category!=='precision'||
       [...(p.tags??[]),...(effect.tags??[])].some(t=>allowed.has(t))))throw Error('Invalid alternative physical defense scope');
  const ignores=mergeResistanceIgnores(effect.resistanceIgnores,part.resistanceIgnores);
  const score=(type:string)=>{
    const options=tokens({...part,type,category:undefined},effect);
    const immune=(defenses.immunities??[]).some(d=>matches(d,options));
    const resistance=Math.max(0,...(defenses.resistances??[]).filter(d=>matches(d,options)&&!matchingResistanceIgnores(d,ignores).length).map(d=>valueFor(d,options)));
    return immune?Infinity:resistance;
  };
  const selected=score(alternate)<score(part.type)?alternate:part.type;
  return {...mitigateDamageInternal(effect,defenses,{}, {},selected),mitigationType:selected};
}

/** Compare full applicable resistance values (including zero), without rewriting damage or weakness type. */
function componentDefenseOptions(component:DamageComponent,effect:DamageEffect,defenses:DamageDefenses):Set<string>|undefined{
 const policy=component.defenseAlternative;if(!policy)return;
 if(!policy.types.length||new Set(policy.types).size!==policy.types.length||policy.types.some(t=>t!=='piercing'&&t!=='bludgeoning')||policy.includesImmunity!==undefined&&policy.includesImmunity!==true)throw Error('Invalid component defense alternatives');
 if(policy.includesImmunity&&component.type!=='piercing'&&component.type!=='bludgeoning')throw Error('Invalid physical immunity alternative');
 const ignores=mergeResistanceIgnores(effect.resistanceIgnores,component.resistanceIgnores);
 const candidates=[component.type,...policy.types.filter(t=>t!==component.type)].map(type=>tokens({...component,type},effect));
 const score=(options:Set<string>)=>policy.includesImmunity&&(defenses.immunities??[]).some(d=>matches(d,options))?Infinity:Math.max(0,...(defenses.resistances??[]).filter(d=>matches(d,options)&&!matchingResistanceIgnores(d,ignores).length).map(d=>valueFor(d,options)));
 return candidates.reduce((best,options)=>score(options)<score(best)?options:best);
}

function mitigateDamageInternal(effect:DamageEffect,defenses:DamageDefenses,
  weaknessDestinations: Readonly<Record<string,string>>,resistanceDestinations: Readonly<Record<string,string>>,
  mitigationType?:string){
  const all = [...(defenses.immunities ?? []), ...(defenses.weaknesses ?? []), ...(defenses.resistances ?? [])];
  if (new Set(all.map(d => d.id)).size !== all.length) throw new Error('Duplicate defense IDs');
  for (const defense of [...(defenses.weaknesses ?? []), ...(defenses.resistances ?? [])]) {
    if (!Number.isSafeInteger(defense.value) || defense.value < 0) throw new RangeError('Invalid defense value');
  }
  validateResistanceIgnores(effect.resistanceIgnores);
  for(const p of [...effect.components,...(effect.contactWeaknesses??[])])mergeResistanceIgnores(effect.resistanceIgnores,p.resistanceIgnores);
  const buckets = new Map<string, Bucket>();
  const immunityTrace = effect.components.map(component => {
    if (!Number.isSafeInteger(component.amount) || component.amount < 0) throw new RangeError('Invalid damage amount');
    const options = tokens(component, effect);
    if(mitigationType&&component.defenseAlternative)throw Error('Conflicting alternative defense policies');
    const defenseOptions = mitigationType&&mitigationType!==component.type?tokens({...component,type:mitigationType},effect):componentDefenseOptions(component,effect,defenses);
    const immunityOptions=component.defenseAlternative&&!component.defenseAlternative.includesImmunity?options:defenseOptions??options;
    const immune = (defenses.immunities ?? []).filter(d => matches(d, immunityOptions)).map(d => d.id);
    if (!immune.length && component.amount > 0) {
      const bucket = buckets.get(component.type) ?? { type: component.type, amount: 0, parts: [] };
      bucket.amount += component.amount;
      bucket.parts.push({ amount: component.amount, options,defenseOptions,ignores:mergeResistanceIgnores(effect.resistanceIgnores,component.resistanceIgnores) });
      buckets.set(component.type, bucket);
    }
    return { source: component.source, type: component.type, amount: component.amount, immune,
      prevented: immune.length ? component.amount : 0 };
  });
  // Freeze the triggering damage parts before adding weakness damage. A
  // weakness cannot recursively create a trigger for another weakness.
  const triggering = Array.from(buckets.values()).map(bucket => ({ bucket, parts: [...bucket.parts] }));
  const contacts = new Map<string, { type: string; options: Set<string>; ignores:readonly ResistanceIgnore[] }[]>();
  for (const contact of effect.contactWeaknesses ?? []) {
    const defense = (defenses.weaknesses ?? []).find(d => d.id === contact.defenseId);
    if (!defense) throw new Error('Unknown contact weakness: ' + contact.defenseId);
    const options = tokens({ source: contact.defenseId, type: contact.damageType, amount: 0, tags: contact.tags }, effect);
    if (!matches(defense, options)) throw new Error('Inapplicable contact weakness: ' + contact.defenseId);
    if (!(defenses.immunities ?? []).some(d => matches(d, options))) {
      const existing = contacts.get(defense.id) ?? [];
      existing.push({ type: contact.damageType, options,ignores:mergeResistanceIgnores(effect.resistanceIgnores,contact.resistanceIgnores) });
      contacts.set(defense.id, existing);
    }
  }
  const weaknesses: DefenseApplication[] = [];
  const weaknessChoices: { id: string; types: string[]; chosen: string; explicit: boolean }[] = [];
  for (const defense of defenses.weaknesses ?? []) {
    const candidates = triggering.map(({ bucket, parts }) => ({ bucket,
      parts: parts.filter(p => matches(defense, p.options)) })).filter(c => c.parts.length);
    // A contact authorization does not trigger the same weakness twice.
    const authorized = contacts.get(defense.id) ?? [];
    if (!candidates.length && authorized.length) {
      const chosen = weaknessDestinations[defense.id];
      const eligible = chosen === undefined ? authorized : authorized.filter(c => c.type === chosen);
      if (!eligible.length) throw new Error('Invalid contact weakness destination: ' + defense.id);
      const contact = eligible.reduce((best, c) => valueFor(defense, c.options) > valueFor(defense, best.options) ? c : best);
      const types = [...new Set(authorized.map(c => c.type))];
      if (types.length > 1) weaknessChoices.push({ id: defense.id, types, chosen: contact.type, explicit: chosen !== undefined });
      const bucket = buckets.get(contact.type) ?? { type: contact.type, amount: 0, parts: [] };
      const amount = valueFor(defense, contact.options);
      bucket.amount += amount;
      bucket.parts.push({ amount, options: contact.options,ignores:contact.ignores });
      buckets.set(bucket.type, bucket);
      weaknesses.push({ id: defense.id, type: bucket.type, amount });
      continue;
    }
    if (!candidates.length) continue;
    const chosen = weaknessDestinations[defense.id];
    const candidate = chosen === undefined ? candidates[0] : candidates.find(c => c.bucket.type === chosen);
    if (!candidate) throw new Error('Invalid weakness destination: ' + defense.id);
    const part = candidate.parts.reduce((best, p) => valueFor(defense, p.options) > valueFor(defense, best.options) ? p : best);
    const amount = valueFor(defense, part.options);
    if (candidates.length > 1) weaknessChoices.push({ id: defense.id, types: candidates.map(c => c.bucket.type),
      chosen: candidate.bucket.type, explicit: chosen !== undefined });
    candidate.bucket.amount += amount;
    candidate.bucket.parts.push({ amount, options: part.options,defenseOptions:part.defenseOptions,ignores:part.ignores });
    weaknesses.push({ id: defense.id, type: candidate.bucket.type, amount });
  }
  // Find a maximum-weight one-to-one assignment in polynomial time.
  // Broad defenses can choose a type; no type gets two resistances.
  const groups = Array.from(buckets.values());
  const allResistances=defenses.resistances??[];
  const ignoreTrace=allResistances.flatMap(d=>{
    const matching=groups.flatMap(g=>g.parts.filter(p=>matches(d,p.defenseOptions??p.options)));
    const sources=[...new Set(matching.flatMap(p=>matchingResistanceIgnores(d,p.ignores)))].sort();
    return sources.length?[{id:d.id,sources,full:matching.every(p=>matchingResistanceIgnores(d,p.ignores).length>0)}]:[];
  });
  const ignoredResistances=ignoreTrace.filter(r=>r.full).map(({full,...r})=>r);
  const partiallyIgnoredResistances=ignoreTrace.filter(r=>!r.full).map(({full,...r})=>r);
  const resistances=allResistances.filter(d=>!ignoredResistances.some(i=>i.id===d.id));
  const choices: ResistanceChoice[] = [];
  const reductions = groups.map(bucket => resistances.map(defense => {
    const eligible = bucket.parts.filter(p => matches(defense, p.defenseOptions??p.options)&&!matchingResistanceIgnores(defense,p.ignores).length);
    const eligibleAmount = eligible.reduce((total, p) => total + p.amount, 0);
    const doubleAmount = eligible.filter(p => valueFor(defense, p.defenseOptions??p.options) > defense.value)
      .reduce((total, p) => total + p.amount, 0);
    const amount = Math.min(eligibleAmount, defense.value + Math.min(defense.value, doubleAmount));
    if (amount > 0) choices.push({ id: defense.id, type: bucket.type, amount });
    return amount;
  }));
  const reservedTypes = new Map<string, string>();
  for (const [id, type] of Object.entries(resistanceDestinations)) {
    if (!choices.some(c => c.id === id && c.type === type)) throw new Error('Invalid resistance destination: ' + id);
    if (reservedTypes.has(type)) throw new Error('Multiple resistances assigned to ' + type);
    reservedTypes.set(type, id);
  }
  const selected: DefenseApplication[] = [];
  const freeRows = groups.map((_, i) => i).filter(i => !reservedTypes.has(groups[i].type));
  const freeCols = resistances.map((_, i) => i).filter(i => !Object.prototype.hasOwnProperty.call(resistanceDestinations, resistances[i].id));
  for (const [type, id] of reservedTypes) {
    const row = groups.findIndex(g => g.type === type);
    const col = resistances.findIndex(r => r.id === id);
    selected.push({ id, type, amount: reductions[row][col] });
  }
  const optimal = maximumResistanceAssignment(freeRows.map(row => freeCols.map(col => reductions[row][col])));
  optimal.forEach(({ row, col }) => {
    const i = freeRows[row], j = freeCols[col];
    selected.push({ id: resistances[j].id, type: groups[i].type, amount: reductions[i][j] });
  });
  selected.sort((a,b) => groups.findIndex(g => g.type === a.type) - groups.findIndex(g => g.type === b.type));
  const byType = groups.map(bucket => ({ type: bucket.type, beforeResistance: bucket.amount,
    final: bucket.amount - (selected.find(r => r.type === bucket.type)?.amount ?? 0) }));
  const incoming = effect.components.reduce((n,p) => n + p.amount,0);
  const immunityPrevented = immunityTrace.reduce((n,p) => n + p.prevented,0);
  const weaknessAdded = weaknesses.reduce((n,p) => n + p.amount,0);
  const resistancePrevented = selected.reduce((n,p) => n + p.amount,0);
  const total = byType.reduce((a,b) => a + b.final,0);
  const resistanceTrace = resistances.map(defense => {
    const candidates = choices.filter(c => c.id === defense.id);
    const applied = selected.find(c => c.id === defense.id);
    return { id: defense.id, candidates, applied: applied ?? null,
      reason: applied ? 'applied' : candidates.length ? 'not-selected' : 'no-matching-positive-damage' };
  });
  return { immunityTrace, weaknesses, weaknessChoices, resistanceChoices: choices, resistances: selected, resistanceTrace,
    byType, total, ...(effect.resistanceIgnores?.length||effect.components.some(p=>p.resistanceIgnores?.length)||effect.contactWeaknesses?.some(p=>p.resistanceIgnores?.length)?{ignoredResistances,partiallyIgnoredResistances}:{}),
    accounting: { incoming, immunityPrevented, weaknessAdded, resistancePrevented, total } };
}
/** Explicit source-bound alternative, not inferred from packet type.
 * Empty effects have no damage to mitigate. Invalid nonempty scope remains
 * rejected by the alternative selector rather than silently converted. */
export function mitigateSourceDamage(effect:DamageEffect,defenses:DamageDefenses,alternate?:'piercing'|'bludgeoning'){
 if(alternate===undefined||effect.components.length===0)return mitigateDamage(effect,defenses);
 if(alternate!=='piercing'&&alternate!=='bludgeoning')throw Error('Invalid physical defense alternative');
 const type=effect.components[0].type;
 if(!((type==='piercing'&&alternate==='bludgeoning')||(type==='bludgeoning'&&alternate==='piercing')))throw Error('Invalid physical defense pair');
 return mitigateAlternativePhysicalDefense(effect,defenses,alternate);
}
