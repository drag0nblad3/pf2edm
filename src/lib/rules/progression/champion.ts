/** Native Champion cause selection. An explicit subclass wins over stale legacy
 * grants; imported labels must identify exactly one cause. No Justice default. */
export const CHAMPION_REACTIONS = {
  justice: 'Retributive Strike',
  redemption: 'Glimpse of Redemption',
  liberation: 'Liberating Step',
  grandeur: 'Flash of Grandeur',
  obedience: 'Iron Command',
  desecration: 'Selfish Shield',
  iniquity: 'Destructive Vengeance',
} as const;
export type ChampionCause = keyof typeof CHAMPION_REACTIONS;
const causes = Object.keys(CHAMPION_REACTIONS) as ChampionCause[];
const normalize = (text: string) => text.trim().toLowerCase().replace(/[’‘]/g, "'");
export function championCauseFromLabel(value: string | undefined): ChampionCause | undefined {
  if (!value) return undefined;
  const text = normalize(value);
  const legacy: Record<string, ChampionCause> = {paladin:'justice', redeemer:'redemption', liberator:'liberation'};
  if (legacy[text]) return legacy[text];
  return causes.find(cause => text === cause || text === cause + ' cause' ||
    text.startsWith(cause + ' cause of ') || text === 'cause of ' + cause ||
    text === normalize(CHAMPION_REACTIONS[cause]) ||
    text === "champion's reaction (" + normalize(CHAMPION_REACTIONS[cause]) + ")");
}
export function resolveChampionCause(subclass: string | undefined, features: readonly string[]): ChampionCause | undefined {
  const explicit = championCauseFromLabel(subclass);
  if (explicit) return explicit;
  const matches = new Set(features.map(championCauseFromLabel).filter((c): c is ChampionCause => c !== undefined));
  return matches.size === 1 ? [...matches][0] : undefined;
}
export function championCauseGrant(subclass: string): string[] {
  const cause = championCauseFromLabel(subclass);
  return cause ? [CHAMPION_REACTIONS[cause]] : [];
}
export function supportedAllyChampionReaction(cause: string | undefined): boolean {
  return cause === 'justice' || cause === 'redemption' || cause === 'liberation';
}
