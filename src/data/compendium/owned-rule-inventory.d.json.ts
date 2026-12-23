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
  alternateDomains: string[];
  spells: { rank: number; uuid: string }[];
}

interface DomainSpell { name: string; sourceId: string }

declare const data: FeatRuleCatalog & { origins: { ancestryFeatures: Record<string, string[]>; classChoices: Record<string, string[]> }; deities: PinnedDeity[]; domains: Record<string, { initial: DomainSpell; advanced: DomainSpell }> };
export default data;
