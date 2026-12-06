import { createCampaignState } from '../src/data/campaigns/factory';
import { NPC_PORTRAITS } from '../src/data/campaigns/starstone/assets';

const camp = createCampaignState();

const shortAsset = (url) => {
  if (!url) return '(none)';
  const m = url.match(/([^/\\]+?)(?:_\d{10,})?\.(jpg|png|webp)/i);
  return m ? m[1] : url.slice(0, 60);
};

const combatMaps = new Map();
const tokenBySpecies = new Map();
const tokenTotal = new Map();
const missingBackdrops = [];

for (const session of camp.sessions) {
  for (const node of Object.values(session.nodes)) {
    if (node.type === 'combat') {
      const mapName = shortAsset(node.encounter.backgroundMapUrl);
      if (!combatMaps.has(mapName)) combatMaps.set(mapName, []);
      combatMaps.get(mapName).push(`S${session.sessionNumber}: ${node.encounter.title}`);
      for (const enemy of node.encounter.enemies) {
        const tok = shortAsset(enemy.tokenUrl || enemy.portraitUrl);
        tokenTotal.set(tok, (tokenTotal.get(tok) ?? 0) + 1);
        if (!tokenBySpecies.has(tok)) tokenBySpecies.set(tok, new Set());
        tokenBySpecies.get(tok).add(enemy.compendiumId || enemy.name);
      }
    } else if (['exploration', 'hub', 'chase', 'influence'].includes(node.type)) {
      const art = node.backdropUrl || node.mapConfig?.imageUrl || node.sceneImageUrl;
      if (!art) missingBackdrops.push(`S${session.sessionNumber}[${node.type}]: ${node.id} (${node.title})`);
    }
  }
}

const repeatedMaps = [...combatMaps.entries()]
  .filter(([, list]) => list.length > 1)
  .sort((a, b) => b[1].length - a[1].length);

const multiSpeciesTokens = [...tokenBySpecies.entries()]
  .filter(([, species]) => species.size >= 3)
  .sort((a, b) => b[1].size - a[1].size);

const sharedPortraits = new Map();
for (const [alias, url] of Object.entries(NPC_PORTRAITS)) {
  const asset = shortAsset(url);
  if (!sharedPortraits.has(asset)) sharedPortraits.set(asset, []);
  sharedPortraits.get(asset).push(alias);
}

console.log(
  JSON.stringify(
    {
      sessions: camp.sessions.length,
      uniqueCombatMaps: combatMaps.size,
      repeatedCombatMapGroups: repeatedMaps.length,
      repeatedCombatMaps: repeatedMaps.map(([map, uses]) => ({ map, count: uses.length, uses })),
      missingExplorationBackdrops: missingBackdrops,
      tokensUsedAcross3PlusSpecies: multiSpeciesTokens.map(([token, species]) => ({
        token,
        distinctSpecies: species.size,
        totalFoes: tokenTotal.get(token) ?? 0,
      })),
    },
    null,
    2,
  ),
);
