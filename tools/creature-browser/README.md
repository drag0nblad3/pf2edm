# Standalone creature atlas

GitHub Pages URL (after successful main deployment): https://drag0nblad3.github.io/pf2edm/creature-browser/

No local server is required for the hosted page. The existing Pages workflow evaluates the actual authored sessions and reads the compact bestiary and artwork from the exact checked-out commit, then publishes the atlas alongside the site. The browser fetches this generated catalog at runtime (no hand-maintained copy) and displays its deployed commit. Changes become visible after the next successful Pages deployment; Refresh does not fetch undeployed main commits. The atlas is excluded from the game navigation, PWA precache, and downloadable PWA build artifact. Campaign spoilers are public like the source repository.

Local mode: after `bun install --frozen-lockfile`, run `node tools/creature-browser/server.mjs` and open http://127.0.0.1:4178. It reads the checkout each refresh, listens only on loopback, and uses no saved game state.

Choose **Used in any session** or a specific session to see actual encounter placements, including conditional and custom enemies. Linked published creatures and their campaign variants are distinct cards; placement overrides are shown. The published catalog is the game's compact bestiary, not every archived Foundry entry. Missing or ambiguous artwork is labeled rather than guessed. Cards are reference data, not proof of rules automation.

Checks: `node --test tools/creature-browser/model.test.mjs`; the existing Pages CI also builds and smoke-tests the static page, verifies actual art loads, opens a session card and refreshes the catalog.
