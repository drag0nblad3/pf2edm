import inventory from '../compendium/owned-rule-inventory.json';
import type { AttributeKey, SkillKey } from '../../types/pf2e';

export interface BackgroundDeity { id: string; name: string; skills: SkillKey[]; attributes: AttributeKey[] }
/** Every pinned deity with a Divine Skill and a Divine Attribute, for backgrounds that take both from it. */
export const BACKGROUND_DEITIES = (inventory.deities as unknown as BackgroundDeity[]).filter((d) => d.skills.length > 0 && d.attributes.length > 0);
const byId = new Map(BACKGROUND_DEITIES.map((d) => [d.id, d]));
export const backgroundDeity = (id: string | undefined) => (id ? byId.get(id) : undefined);
