import type { FeatRuleCatalog } from '../../lib/rules/imports/runtimeModifiers';

/** A pinned deity or pantheon that grants a divine font. */
export interface PinnedDeity {
  id: string;
  name: string;
  skills: string[];
  sanctification: string[];
  font: string[];
  weapons: string[];
  domains: string[];
  spells: { rank: number; uuid: string }[];
}

declare const data: FeatRuleCatalog & { deities: PinnedDeity[] };
export default data;
