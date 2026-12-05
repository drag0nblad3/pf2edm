/** The core rulebooks. The builder suggests only common feats from these unless the player asks for everything.
 * Kept in a leaf module so search vocabulary can read it without importing the
 * whole rules compendium (which would create an initialization cycle). */
export const CORE_FEAT_SOURCES = new Set(['Pathfinder Player Core', 'Pathfinder Player Core 2']);
