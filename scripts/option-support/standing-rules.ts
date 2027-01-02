/** What the standing readers of published rules make of a combatant: its Speeds, senses, defenses, critical specialization
 * and every kind of check. Comparing an owner with the same combatant without one option shows whether that option's rules play. */
import {ownedCheckDegree, ownedCheckModifiers, type OwnedCheck} from '../../src/lib/rules/imports/ownedCheckRules';
import {ownedRuleDefenses} from '../../src/lib/rules/imports/ownedDefenseRules';
import {ownedRuleSenseRange} from '../../src/lib/rules/imports/ownedSenseRules';
import {ownedRuleSpeed} from '../../src/lib/rules/imports/ownedSpeedRules';
import {ownedCriticalSpecialization} from '../../src/lib/rules/imports/ownedStrikeRules';
import type {Combatant} from '../../src/types/pf2e';

const SPEEDS = ['burrow', 'climb', 'fly', 'swim'] as const, SENSES = ['bloodsense', 'echolocation', 'lifesense', 'scent', 'tremorsense'] as const;
const CHECKS: readonly Pick<OwnedCheck, 'kind' | 'statistic'>[] = [
  ...(['fortitude', 'reflex', 'will'] as const).map((statistic) => ({kind: 'save' as const, statistic})),
  ...(['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation', 'medicine', 'nature', 'occultism', 'performance', 'religion', 'society', 'stealth', 'survival', 'thievery'] as const)
    .map((statistic) => ({kind: 'skill' as const, statistic})),
  {kind: 'perception', statistic: 'perception'},
];
const bow = {id: 'bow', name: 'Longbow', group: 'bow', weaponCategory: 'martial', isRanged: true, traits: [], damageType: 'piercing'};
const fangs = {...bow, name: 'Fangs', group: 'brawling', weaponCategory: 'unarmed', isRanged: false, traits: ['unarmed']};

/** `rules` are the option's own, and say which traits and actions are worth asking about. `traits` adds effect traits to them. */
export function standingRules(rules: readonly unknown[], traits: readonly string[] = []): (o: Combatant) => string {
  const text = JSON.stringify(rules);
  const named = (prefix: string) => [...text.matchAll(new RegExp('"' + prefix + ':trait:([a-z-]+)"', 'g'))].map((m) => m[1]);
  const facts = [{}, {effectTraits: [...new Set([...named('item'), ...named('origin:item'), ...traits])], originTraits: named('origin'), targetTraits: named('target'), magical: true, spell: true, damaging: false}];
  const actions = [undefined, ...[...text.matchAll(/"action:([a-z-]+)"/g)].map((m) => m[1])];
  return (o) => JSON.stringify([SPEEDS.map((k) => ownedRuleSpeed(o, k)), SENSES.map((k) => ownedRuleSenseRange(o, k)), ownedRuleDefenses(o), [bow, fangs].map((w) => ownedCriticalSpecialization(o, w as never)),
    CHECKS.map((c) => facts.map((f) => actions.map((action) => [ownedCheckModifiers(o, {...c, ...f, action}).map((m) => m.value), ownedCheckDegree(o, {...c, ...f, action}, 'success').degree, ownedCheckDegree(o, {...c, ...f, action}, 'criticalFailure').degree])))]);
}
