import type { CharacterSheet } from '../types/pf2e';
import { resolveRequestedTokenAsset } from '../data/tokenAssets';

export const TOKEN_ART_FORMAT = 'wayfinder-token-art-v1';

export function pendingTokenArtRequests(roster: CharacterSheet[]) {
  const pending = (request: CharacterSheet['tokenArtRequest']) =>
    request && /^[a-z0-9-]{1,80}$/i.test(request.id) && !resolveRequestedTokenAsset(request.id) ? request : undefined;
  return roster.flatMap(pc => {
    const requests = [];
    const request = pending(pc.tokenArtRequest);
    const gear = pc.weapons.slice(0, 3).map(w => w.name).join(', ');
    const style = 'Match existing painted Wayfinder Chronicle tokens. Full figure visible, generous margin, crisp silhouette, transparent PNG alpha, no text, frame, base, or shadow.';
    if (request) requests.push({
      requestId: request.id, characterId: pc.id, requestedAt: request.requestedAt,
      name: pc.name, ancestry: pc.ancestry, heritage: pc.heritage, className: pc.className,
      subclass: pc.subclass, faction: pc.faction, physicalDescription: pc.physicalDescription,
      backgroundSummary: pc.backgroundSummary, gear,
      outputPath: `src/assets/images/requested/${request.id}.png`,
      prompt: [`Full-body tabletop fantasy RPG combat standee of ${pc.name}, a ${pc.ancestry} ${pc.heritage} ${pc.className} ${pc.subclass ?? ''}.`, pc.physicalDescription, pc.backgroundSummary, `Pathfinder Society faction: ${pc.faction}. Gear: ${gear || 'as appropriate'}.`, style].filter(Boolean).join(' '),
    });
    for (const comp of pc.companions ?? []) {
      const compRequest = pending(comp.tokenArtRequest);
      if (!compRequest) continue;
      requests.push({
        requestId: compRequest.id, characterId: pc.id, companionId: comp.id,
        requestedAt: compRequest.requestedAt, name: comp.name, kind: comp.kind,
        subtype: comp.subtype, size: comp.size,
        outputPath: `src/assets/images/requested/${compRequest.id}.png`,
        prompt: `Full-body tabletop fantasy RPG combat standee of ${comp.name}, a ${comp.size} ${comp.subtype} ${comp.kind.replace('_', ' ')} accompanying ${pc.name}. ${style}`,
      });
    }
    return requests;
  });
}

export function buildTokenArtExport(roster: CharacterSheet[]) {
  return {
    format: TOKEN_ART_FORMAT,
    instructions: 'Generate only the requested images, using each exact outputPath in the PF2EDM repository. Preserve character and request IDs. Commit the PNG assets and rebuild the app; the saved character or companion automatically receives its image on next launch. Do not rewrite character data or generate unrequested art.',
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
