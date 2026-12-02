import type { CharacterSheet } from '../types/pf2e';
import { resolveRequestedTokenAsset } from '../data/tokenAssets';

export const TOKEN_ART_FORMAT = 'wayfinder-token-art-v1';

export function pendingTokenArtRequests(roster: CharacterSheet[]) {
  return roster.flatMap(pc => {
    const request = pc.tokenArtRequest;
    if (!request || !/^[a-z0-9-]{1,80}$/i.test(request.id) || resolveRequestedTokenAsset(request.id)) return [];
    const gear = pc.weapons.slice(0, 3).map(w => w.name).join(', ');
    return [{
      requestId: request.id,
      characterId: pc.id,
      requestedAt: request.requestedAt,
      name: pc.name,
      ancestry: pc.ancestry,
      heritage: pc.heritage,
      className: pc.className,
      subclass: pc.subclass,
      faction: pc.faction,
      physicalDescription: pc.physicalDescription,
      backgroundSummary: pc.backgroundSummary,
      gear,
      outputPath: `src/assets/images/requested/${request.id}.png`,
      prompt: [
        `Full-body tabletop fantasy RPG combat standee of ${pc.name}, a ${pc.ancestry} ${pc.heritage} ${pc.className} ${pc.subclass ?? ''}.`,
        pc.physicalDescription, pc.backgroundSummary,
        `Pathfinder Society faction: ${pc.faction}. Gear: ${gear || 'as appropriate' }.`,
        'Match existing painted Wayfinder Chronicle tokens. Head to feet fully visible, generous margin, crisp silhouette, transparent PNG alpha, no text, frame, base, or shadow.'
      ].filter(Boolean).join(' '),
    }];
  });
}

export function buildTokenArtExport(roster: CharacterSheet[]) {
  return {
    format: TOKEN_ART_FORMAT,
    instructions: 'Generate only the requested images, using each exact outputPath in the PF2EDM repository. Preserve character and request IDs. Commit the PNG assets and rebuild the app; the saved character automatically receives its image on next launch. Do not rewrite character data or generate unrequested art.',
    requests: pendingTokenArtRequests(roster),
  };
}

export function tokenArtHandoff(roster: CharacterSheet[]): string[] {
  const packet = buildTokenArtExport(roster);
  return [
    '## Requested Combat Token Assets',
    packet.instructions,
    '',
    'Completed or cancelled requests are excluded. No live AI service is called.',
    '~~~json',
    JSON.stringify(packet, null, 2),
    '~~~',
    '',
  ];
}
