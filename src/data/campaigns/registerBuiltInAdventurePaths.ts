import {
  getAdventurePathModule,
  registerAdventurePathModule,
} from '../../lib/campaigns/apFramework/registry';
import { SUNBOUGH_AP_MODULE } from './sunbough/module';

/**
 * Idempotently register built-in Adventure Path modules at application startup.
 * Kept out of `apFramework/registry.ts` so framework unit tests remain isolated
 * and zero placeholder campaigns ever enter the core registry automatically.
 */
export function registerBuiltInAdventurePaths(): void {
  if (!getAdventurePathModule(SUNBOUGH_AP_MODULE.id)) {
    registerAdventurePathModule(SUNBOUGH_AP_MODULE);
  }
}
