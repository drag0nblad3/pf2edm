import { listCompendiumFeats, normalizeRulesName } from './pf2eRulesCompendium';
import { featKind } from './compendium/featFiltering';

/** Voice of Nature grants Animal Empathy or Plant Empathy, and both are Do Not
 * Implement (content-dni.json). Until that ruling is revisited the grant is a
 * player-chosen common 1st-level druid feat with no order prerequisite. DNI
 * rows are already excluded from the compendium pool. */
export function druidVoiceOfNatureOptions(selectedFeats: readonly string[] = []): string[] {
  const taken = new Set(selectedFeats.map(normalizeRulesName));
  return listCompendiumFeats((f) => f.l === 1 && featKind(f) === 'class' && f.t.includes('druid') && !f.pre && !f.ra && f.rm === 1)
    .map((f) => f.n).filter((n) => !taken.has(normalizeRulesName(n))).sort();
}
/** The saved choice when it is still offered, else the first offered feat. */
export function resolveDruidVoiceOfNature(choice: string | undefined, selectedFeats: readonly string[] = []): string | undefined {
  const options = druidVoiceOfNatureOptions(selectedFeats);
  return options.find((n) => normalizeRulesName(n) === normalizeRulesName(choice ?? '')) ?? options[0];
}
