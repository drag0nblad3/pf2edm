# Campaign packs and modular rules

Campaign save-slot IDs identify playthroughs; `campaignDefinitionId` identifies the authored content pack. Missing IDs are legacy Starstone Echoes; unknown explicit IDs preserve their saved content and never inherit Starstone. Custom campaigns can import session modules independently. Only the Starstone pack uses its current specialized roadmap generator.

## Layout and extension
- `src/data/campaigns/definitions.ts`: metadata, roadmap, world-flag registry and isolation helpers.
- `src/data/campaigns/factory.ts`: initial state construction; register a new pack initializer here before adding a selectable pack.
- `src/data/campaigns/starstone/`: Starstone roadmap and flags; remaining authored session and NPC files can migrate incrementally behind compatibility exports.
- `src/lib/campaigns/saveMigration.ts`: save-slot upgrades and isolation, independent of React.
- `src/data/characterBuilder/`: independent authored ancestry, background, class, gear and spell-pool data.
- `src/lib/rules/combat/gridGeometry.ts`: shared geometry, re-exported by the existing combat engine.
- `src/lib/rules/`: preserve existing runtime context, imports, effects, resolution, composition and compiler contracts.

Keep session IDs and save keys stable; never inject another pack's NPCs, flags or authored sessions. Keep mechanically compiled data separate from campaign narrative data. Future generated compendium sharding must preserve stable IDs, generator reproducibility, and the current snapshot integrity checks. Add cross-pack migration and backup fixtures before expanding the registry.

Run `bun run campaign:test`, `bun run lint`, existing rules regressions and the normal build.

## Authored story library
The player first chooses an authored campaign story, then one of that story's independent playthrough saves. Register stories in AUTHORED_CAMPAIGN_DEFINITIONS and provide an initializer in factory.ts. Stories with no saves appear in the library too. The underlying save store remains flat for backward compatibility, grouped by campaign definition ID in library.ts. Custom and unknown imported saves remain readable but are not offered as authored new-playthrough choices. No placeholder campaign is presented as playable.
