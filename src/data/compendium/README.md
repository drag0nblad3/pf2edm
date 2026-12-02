# Committed PF2e databases

Normal builds, tests and the installed app consume the seven checked-in JSON snapshots, not Foundry. The offline integrity check verifies counts and SHA-256 hashes. Feats, spells, familiar abilities, staves and tactics are existing snapshots; their exact upstream revision is unknown until deliberately refreshed. Creatures and equipment are ORC-tagged data from a pinned Foundry revision, excluding art and public/private creature lore. The equipment catalog covers physical items, magical gear, consumables, treasure and containers, not merely weapons and armor. Reference text and structured statistics are not a guarantee of automated effects.

Explicit maintainer commands: npm run bestiary:generate; npm run equipment:generate; npm run compendium:refresh (five existing rules datasets); npm run compendium:refresh-all. Update the upstream pin in scripts/build-pf2e-bestiary.mjs intentionally, inspect diffs, and commit generated data and snapshots.json together. Normal builds fail on missing or partial snapshots rather than downloading them.

Source: https://github.com/foundryvtt/pf2e ; original rules by Paizo Inc., ORC and legacy OGL as applicable. Preserve applicable original notices; legacy creature/equipment packs are deferred for licensing review. Session creature references use {compendiumId,id,spawnX,spawnY,name?,template?,portraitUrl?,falseRecallFact?}; full statblocks remain unchanged. Manual review required for unautomated abilities.

## Source fidelity

The normalized projections are not authoritative for unsupported rules. Explicit refreshes retain mechanical source records (including original structured rule elements, damage identifiers and alternate printings), and reference-only variants remain outside ordinary character choice lists. Creature lore and art are excluded. Generic rules remain manual until implemented. The migration must regenerate all seven snapshots and pass the existing integrity checks before deployment; do not merge a code-only refresh if the new snapshots are absent.

Damage resolution targets Player Core Spring 2026 errata (https://paizo.com/pathfinder/faq): aggregate same-type damage, apply independent weaknesses once per effect, and assign broad resistance once to the most beneficial damage type. Unknown exception predicates remain manual. Persistent/splash riders and complex spell effects still need dedicated handlers.

Persistent strike components now become independent conditions with critical scaling; all types tick and recover independently. Unsupported on-hit effects and spell persistent triggers are surfaced for manual adjudication. Unconditional name-matched Fast Healing is supported; regeneration and conditional healing remain manual.

Enemy spellcasting imports embedded published prepared slots, spontaneous rank pools, explicit innate uses, and cantrip heightening. An explicit spell allowlist prevents generic spell descriptions from masquerading as fully executable rules. Focus spells, flexible casting, higher force barrage, ambiguous innate uses and other spells remain manual. No external service is contacted.
