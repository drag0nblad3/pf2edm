const norm = s => String(s).trim().toLowerCase().replace(/[ _]+/g,'-');
const canonical = s => ({'fear-effects':'fear','death-effects':'death','sleep-effects':'sleep','flat-footed':'off-guard','grappled':'grabbed'}[norm(s)] ?? norm(s));
const swarmConditions = new Set(['grabbed','prone','restrained']);
function explicit(target, key) {
  const source = target.rawRules?.system?.attributes?.immunities;
  const raw = Array.isArray(source) ? source.filter(d => d && typeof d.type === 'string' && canonical(d.type) === key) : [];
  if (target.immunities !== undefined && !target.immunities.some(s => canonical(s) === key)) return false;
  if (target.immunities === undefined && !raw.length) return false;
  return !raw.some(d => d.exceptions != null && (!Array.isArray(d.exceptions) || d.exceptions.length));
}
export function effectImmunity(target, traits = [], area = undefined) {
  const keys = new Set(traits.map(canonical));
  if (keys.has('fear') || keys.has('emotion')) keys.add('mental');
  const creatureTraits = new Set((target.traits ?? []).map(norm));
  if (keys.has('mental')) {
    if (creatureTraits.has('mindless')) return 'mindless';
    if (area === false && explicit(target,'swarm-mind')) return 'swarm-mind';
  }
  for (const key of keys) if (explicit(target,key)) return key;
  return undefined;
}
export function conditionImmunity(target, condition, traits = [], area = undefined) {
  const name = canonical(condition.name);
  if (explicit(target,name)) return name;
  if ((target.traits ?? []).some(t => norm(t) === 'swarm') && swarmConditions.has(name)) return 'swarm';
  if (name === 'persistent-damage' && condition.damageType) {
    const type = canonical(condition.damageType);
    if (explicit(target,type)) return type;
    if (type === 'mental') return effectImmunity(target,['mental'],area);
  }
  return effectImmunity(target,traits,area);
}
