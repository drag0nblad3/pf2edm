# Standalone creature atlas

From a current checkout of this repository, install the existing dependencies (`bun install --frozen-lockfile`), then run:

```sh
node tools/creature-browser/server.mjs
```

Open http://127.0.0.1:4178 in a browser. Optional PORT environment variable. No game server, save, account, build or new dependency is needed. The tool listens on loopback only and is not included in the game's entry points, PWA or APK.

The browser reads the current checked-out compact creature compendium and evaluates the real authored campaign session modules on each load or **Refresh repository data**. Session modules named sessionOne.ts, sessionTwo.ts, etc. under src/data/campaigns are discovered dynamically. Pull changes into the checkout and refresh to see them; it does not fetch GitHub automatically or import new upstream compendiums. No extra static catalog is generated. The published catalog is the game's current compact compendium, not every archived Foundry creature.

Choose **Used in any session** or a specific session to see actual encounter placements (including conditional and custom enemies). Linked published creatures and their campaign variants are distinct cards; placement-level stats/overrides are shown. The default order places sessions first. Search and filter by name, source, encounter, level, trait and art. Open any card for stats, strikes, abilities, defenses, skills, spell references, source ID and session usage. Cards are reference data, not a claim of automation or verification.

Artwork uses the assigned campaign portrait where available; published entries may use a unique linked portrait or unique exact-name token filename. No remote artwork or invented images; missing or ambiguous art is labeled. The local art endpoint only serves existing repository assets.

Focused regression: `node --test tools/creature-browser/model.test.mjs`. For integration smoke testing, start the server and open the page, choose Session 1, inspect an encounter card, refresh and verify the source is current.
