import type { CharacterSheet } from '../../../../types/pf2e';
import { createAmiri } from './amiri';
import { createSeelah } from './seelah';
import { createLem } from './lem';
import { createLini } from './lini';
import { createSeoni } from './seoni';
import { createSajan } from './sajan';
import { createFumbus } from './fumbus';
import { createFeiya } from './feiya';

export function createExtendedIconics(): CharacterSheet[] {
  const now = new Date().toISOString();
  return [createAmiri(now), createSeelah(now), createLem(now), createLini(now), createSeoni(now), createSajan(now), createFumbus(now), createFeiya(now)];
}
