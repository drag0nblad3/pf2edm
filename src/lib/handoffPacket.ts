import { creatureHandoff, resolveCreatureReferences } from './bestiary';
import { buildExternalRulesExport, externalRulesHandoff } from './externalRules';
import { buildTokenArtExport, tokenArtHandoff } from './tokenArtRequests';
import { choiceFlag, isChoiceFlag, summarizeTraits } from './storyChoices';
import {
  CampaignState,
  CharacterSheet,
  CompletedSessionRecord,
  SessionModule,
} from '../types/pf2e';
import { campaignRoadmap, describeCampaignFlag } from '../data/campaigns/definitions';
import { formatGpAmount } from './campaignEngine';
import { formatSessionLevelLabel } from './pf2eRules';

/**
 * Generates an exportable Party Dossier + Portrait Art Prompt Packet
 * designed to paste back into chat to weave a created 4-PC party directly into
 * the opening session and generate bespoke painted character portraits.
 */
export function buildOpeningPartyExportPacket(
  party: CharacterSheet[],
  campaignTitle = 'Chronicles of the Starstone Echoes',
  artRoster = party
): string {
  const lines: string[] = [
    `# Wayfinder Chronicle — Created Party Export (Opening Session & Portrait Art)`,
    ``,
    `**Campaign:** ${campaignTitle}`,
    `**Party Size:** ${party.length} Pathfinder Society Initiates`,
    ``,
    `## Instructions for Opening Session Weaving & Character Art Generation`,
    `Please incorporate this created party directly into **Session 1 (The Absalom Confirmation)** using the party dossier below:`,
    `1. Weave each character’s ancestry, class, faction, physical appearance, background, and personal story hooks into opening narration, Venture-Captain Ambrus Valsin’s remarks, and dialogue callbacks.`,
    `2. Generate art only for the explicit requests in the Requested Combat Token Assets section; do not regenerate existing portraits.`,
    ``,
    `## Party Dossier`,
  ];

  for (const pc of party) {
    const primaryWeapons = pc.weapons.slice(0, 2).map((w) => w.name).join(', ') || 'Unarmed';
    const topSkills = Object.entries(pc.skills)
      .filter(([, v]) => v.profRank > 0)
      .sort((a, b) => b[1].modifier - a[1].modifier)
      .slice(0, 5)
      .map(([k, v]) => `${k} +${v.modifier}`)
      .join(', ');
    const spells = [
      ...pc.spellcasters.flatMap((s) => s.spells.map((sp) => sp.name)),
      ...pc.focusSpells.map((sp) => sp.name),
    ].slice(0, 6);

    lines.push(
      `### ${pc.name} — Level ${pc.level} ${pc.ancestry} (${pc.heritage}) ${pc.className}${pc.subclass ? ` · ${pc.subclass}` : ''}`,
      `- **Faction:** ${pc.faction} | **Background:** ${pc.background} | **Vision:** ${pc.vision}`,
      `- **Vitals:** HP ${pc.maxHp}, AC ${pc.ac}, Speed ${pc.speedFt} ft, Perception +${pc.perception}`,
      `- **Signature Gear / Strikes:** ${primaryWeapons}${pc.shield ? `, ${pc.shield.name}` : ''}`,
      `- **Trained Skills:** ${topSkills || 'Standard'}`,
      ...(spells.length > 0 ? [`- **Signature Spells:** ${spells.join(', ')}`] : []),
      `- **Physical Description:** ${pc.physicalDescription || 'Describe appearance in portrait generation based on ancestry and class.'}`,
      `- **Background Summary:** ${pc.backgroundSummary || 'Fresh Pathfinder Society initiate arriving at the Grand Lodge of Absalom.'}`,
      `- **Personal Story Hooks:** ${pc.personalHooks || 'Eager to earn full Field Agent Confirmation.'}`,
    );

    if (pc.companions && pc.companions.length > 0) {
      for (const comp of pc.companions) {
        lines.push(
          `- **Attached ${comp.kind.replace('_', ' ')}:** ${comp.name} (${comp.subtype}, Size ${comp.size}, HP ${comp.maxHp}, AC ${comp.ac})`
        );
      }
    }
    lines.push(``);
  }

  const compactJson = party.map((pc) => ({
    id: pc.id,
    name: pc.name,
    level: pc.level,
    ancestry: pc.ancestry,
    heritage: pc.heritage,
    className: pc.className,
    subclass: pc.subclass ?? '',
    background: pc.background,
    faction: pc.faction,
    vision: pc.vision,
    ac: pc.ac,
    maxHp: pc.maxHp,
    physicalDescription: pc.physicalDescription,
    backgroundSummary: pc.backgroundSummary,
    personalHooks: pc.personalHooks,
    companions: (pc.companions ?? []).map((c) => ({
      name: c.name,
      kind: c.kind,
      subtype: c.subtype,
    })),
  }));

  lines.push(
    `## Machine-Readable Party Snapshot (JSON)`,
    '```json',
    JSON.stringify({ campaignTitle, party: compactJson }, null, 2),
    '```'
  );

  lines.push('', ...tokenArtHandoff(artRoster), ...externalRulesHandoff(artRoster));
  return lines.join('\n');
}

/**
 * Full portable JSON export of the active party (excluding large base64 images if omitted).
 */
export function buildPartyJsonExport(party: CharacterSheet[], artRoster = party): string {
  return JSON.stringify(
    {
      format: 'wayfinder-chronicle-party-v1',
      exportedAt: new Date().toISOString(),
      party,
      tokenArt: buildTokenArtExport(artRoster),
      ruleRequests: buildExternalRulesExport(artRoster),
    },
    null,
    2
  );
}

/**
 * Triggers a clean browser file download for Markdown or JSON exports.
 */
export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generates the comprehensive Markdown + JSON Chat Handoff Packet
 * so the player can paste it back into chat to collaborate on the next session!
 */
export function buildChatHandoffPacket(
  campaign: CampaignState,
  latestRecord?: CompletedSessionRecord
): string {
  const rec = latestRecord ?? campaign.completedSessions[campaign.completedSessions.length - 1];
  const deployed = campaign.roster.filter((c) => campaign.activePartyIds.includes(c.id));

  const nextSessionNum = (rec?.sessionNumber ?? campaign.sessions.length) + 1;
  const arc = campaignRoadmap(campaign);
  const nextChapter = arc
    .flatMap((a) => a.chapters)
    .find((ch) => ch.sessionNumber === nextSessionNum);
  const activeVault = (campaign.vaultItems ?? []).filter((v) => !v.sold);

  const lines: string[] = [
    `# Wayfinder Chronicle — Next-Session Chat Handoff Packet`,
    ``,
    `**Campaign:** ${campaign.campaignTitle} (${campaign.arcTitle})`,
    `**Overarching Plot:** ${campaign.overarchingPlot}`,
    `**Next Session Number:** ${nextSessionNum}${nextChapter ? ` — Planned Chapter: *${nextChapter.title}* (${nextChapter.region}, ${formatSessionLevelLabel(nextChapter.levelRange)})` : ''}`,
    `**Campaign Treasury:** ${formatGpAmount(campaign.treasuryGp ?? 24)}`,
    `**Party Vault Items:** ${activeVault.length ? activeVault.map((v) => `${v.name} (${v.gpValue} gp)`).join(', ') : 'None'}`,
    `**World Flags Earned (${campaign.worldFlags.length}):** ${campaign.worldFlags.length ? campaign.worldFlags.join(', ') : 'None yet'}`,
    ``,
    ...(campaign.worldFlags.filter((f) => !isChoiceFlag(f)).length > 0
      ? [
          `## Key World Consequences & Ripples`,
          ...campaign.worldFlags.filter((f) => !isChoiceFlag(f)).map((f) => {
            const meta = describeCampaignFlag(campaign, f);
            return `- **${meta.title}** (\`${f}\`): ${meta.rippleEffect}`;
          }),
          ``,
        ]
      : []),
    ...(nextChapter
      ? [
          `## Planned Next Chapter Hook (Campaign Roadmap)`,
          `- **Chapter:** Session ${nextChapter.sessionNumber} — ${nextChapter.title} (${
            nextChapter.chapterKind === 'side'
              ? `Side Story${nextChapter.sideStoryTag ? ` · ${nextChapter.sideStoryTag}` : ''}`
              : 'Main Story'
          }, ${formatSessionLevelLabel(nextChapter.levelRange)})`,
          `- **Region & Venture-Captain:** ${nextChapter.region} · ${nextChapter.ventureCaptain}`,
          `- **Premise:** ${nextChapter.premise}`,
          ...nextChapter.continuityHooks.map((h) => `- **Continuity Hook:** ${h}`),
          ``,
        ]
      : []),
    `## Active 4-Character Party (Include Descriptions, Backgrounds & Personal Hooks)`,
  ];

  for (const pc of deployed) {
    lines.push(
      `- **${pc.name}** — Level ${pc.level} ${pc.ancestry} ${pc.className} (${pc.faction}, ${pc.vision} vision)`
    );
    if (pc.physicalDescription) lines.push(`  - *Appearance:* ${pc.physicalDescription}`);
    if (pc.backgroundSummary) lines.push(`  - *Background:* ${pc.backgroundSummary}`);
    if (pc.personalHooks) lines.push(`  - *Personal Hooks:* ${pc.personalHooks}`);
    const pcChoices = (campaign.choiceLog ?? []).filter((c) => c.characterId === pc.id && c.scope === 'character');
    const traits = summarizeTraits((campaign.choiceLog ?? []).filter((c) => c.characterId === pc.id));
    if (traits.length) lines.push(`  - *Shown in play:* ${traits.map((t) => `${t.trait}${t.count > 1 ? ` ×${t.count}` : ''}`).join(', ')}`);
    for (const c of pcChoices) lines.push(`  - *Personal choice (S${c.sessionNumber}):* ${c.summary}`);
    for (const n of (campaign.characterNotes ?? []).filter((note) => note.characterId === pc.id)) {
      lines.push(
        `  - *${n.kind === 'reflection' ? 'Reflection' : n.kind === 'downtime' ? 'Downtime' : 'Note'} (S${n.sessionNumber}${n.source ? `, ${n.source}` : ''}):* ${n.prompt ? `Asked “${n.prompt}” → ` : ''}“${n.text}”`
      );
    }
  }

  const partyChoices = (campaign.choiceLog ?? []).filter((c) => c.scope === 'party');
  if (partyChoices.length > 0) {
    lines.push(``, `## Role-Play Choices the Party Has Made (Pay These Off)`);
    for (const c of partyChoices) {
      lines.push(
        `- **S${c.sessionNumber} · ${c.sceneTitle}:** ${c.summary}${c.characterName ? ` (voiced by ${c.characterName})` : ''} — flag \`${choiceFlag(c.choiceId, c.value)}\`${c.dmHook ? `. GM hook: ${c.dmHook}` : ''}`
      );
    }
  }

  if (campaign.roster.length > deployed.length) {
    lines.push(``, `## Lodge Reserve Agents (Swappable Between Sessions)`);
    for (const r of campaign.roster.filter((c) => !campaign.activePartyIds.includes(c.id))) {
      lines.push(`- **${r.name}** — Level ${r.level} ${r.ancestry} ${r.className} (${r.faction})`);
    }
  }

  if (rec) {
    lines.push(
      ``,
      `## Last Completed Session (#${rec.sessionNumber}: ${rec.title})`,
      `- **Party Present:** ${rec.partyNames.join(', ')}`,
      `- **Visited Nodes:** ${rec.visitedNodes.join(', ')}`,
      `- **Skipped / Unexplored Surplus Leads:** ${rec.skippedLeads.length ? rec.skippedLeads.join(', ') : 'None'}`,
      `- **Chronicle Summary:** ${rec.chronicleSummary}`,
      ``
    );

    if (rec.perCharacterDeltas.length > 0) {
      lines.push(`### Per-Character Post-Session Changes (For Pathbuilder 2e Sync)`);
      for (const d of rec.perCharacterDeltas) {
        lines.push(
          `- **${d.characterName}**: +${d.xpGained} XP${d.leveledUp ? ` (LEVEL UP ${d.previousLevel} → ${d.newLevel}!)` : ''}, +${d.goldGained} gp, Loot: ${d.lootClaimed.length ? d.lootClaimed.join(', ') : 'None'}, Expended: ${d.consumablesUsed.length ? d.consumablesUsed.join(', ') : 'None'}, Rep: ${d.reputationChange}`
        );
      }
      lines.push(``);
    }

    if (rec.adjudicationNotes.length > 0) {
      lines.push(`### Table Adjudications / Edge-Case Rulings Logged`);
      for (const note of rec.adjudicationNotes) {
        lines.push(`- ${note}`);
      }
      lines.push(``);
    }
  }

  lines.push(`## Foreshadowing & Mystery Seeds Ledger`);
  for (const seed of campaign.foreshadowingLedger) {
    lines.push(`- **[${seed.status.toUpperCase()}] ${seed.title}** (Session ${seed.originSession}): ${seed.hintText}`);
  }

  lines.push(
    ``,
    `## Instructions for Preparing Next Session`,
    `Please author the next **Wayfinder Chronicle** \`SessionModule\` JSON (schemaVersion: 6) for our Golarion Pathfinder Society campaign:`,
    `1. Target **~2 hours of solo play content** and award **500 XP per session (2 sessions per level, 1,000 XP to level up)** with a specific enforced level \`levelRange: { min: L, max: L }\` matching the active squad.`,
    `2. Provide **rich, atmospheric prose**, **explorable map spaces** (\`mapConfig\` with a condensed single Party Token walking between conversations, events, skill checks, and exits on \`exploration\` and \`hub\` scenes), and **surplus non-linear leads** (e.g. a \`hub\` with 5–6 leads and 3 time segments) including a mix of **multi-topic hub conversations** (\`stayOnTurn: true\`) and **direct urgent conversations**, secret Sense Motive checks, character background callbacks, an Influence or Chase subsystem, and 1–2 optional skirmishes.`,
    `3. Match combat grid dimensions to the map artwork's exact aspect ratio (e.g. 24×32 portrait or 26×15 landscape) with **2.5-ft granular elevation** (\`elevationFt\`), **per-square lighting** only where localized sources/tall obstacles (\`blocksLight: true\`) exist, and \`falseRecallFact\` on every enemy for behind-the-screen Secret Recall Knowledge.`,
    `4. Gently weave in or pay off our Foreshadowing Seeds and introduce 1–2 subtle new hooks for future sessions.`,
    `5. **Respond to the players.** Have NPCs remember the role-play choices above, gate dialogue on them (\`requiresFlag: "choice:<id>:<value>"\`, \`requiresAnyFlag\`, \`hiddenIfAnyFlag\`), and reference each character's reflections and downtime notes. Include at least 6 new role-play decisions as \`choice: { id, value, summary, scope, traits, note, dmHook }\` on dialogue options (options sharing a choice id are mutually exclusive).`,
    `6. End with a \`downtime\` node (NPC vignettes, one per character, with \`responses\` that carry \`choice\` objects using \`scope: "character"\`) before the \`debrief\`, and add 3–4 \`reflectionQuestions\` gated on this session's flags plus one ungated fallback.`,
    ``,
    `## Bundled Pre-Generated Art Assets (Ready to Reference)`,
    `- **Battlemap Keys (\`backgroundMapUrl\` / \`backdropUrl\`):** \`tavern_commonroom\`, \`forest_camp\`, \`goblin_cave\`, \`precipice_townhouse\`, \`precipice_alley\` & \`lantern_alley\` (Session 2), \`puddles_transfer\`, \`smuggler_pier\` & \`clockwork_quarter\` (Session 3), \`cairnlands_watchroad\` & \`survey_stake\` (Session 4), \`diobel_docks\`, \`customs_lockup\`, \`diobel_cove\`, \`signal_cliff\` & \`salvage_brig\` (Session 5), \`fogfen_marsh\`, \`otari_reef\` & \`high_tide_reef\` (Session 6), \`aroden_beacon\`, \`sluice_gate_gearworks\` & \`aroden_vault\` (Session 7), \`escadar_fortress\` & \`escadar_semaphore\` (Session 8), \`alkenstar_gunworks\` (Session 9), \`alkenstar_rail\` (Session 10), \`mana_wastes_canyon\` (Session 11), \`alkenstar_gala\` (Session 12), \`sothis_spire\` (Session 13), \`wati_tomb\` (Session 14), \`pharaoh_observatory\` (Session 15), \`pillars_sun\` (Session 16), \`expedition_ship\` (Session 17), \`clockwork_library\` (Session 18), \`azlant_choir\` (Session 19), \`azlant_abyssal_sanctum\` (Session 20), \`vault_of_keys\` (Session 21), \`maze_open_road\` (Session 22), \`axis_conjunction\` (Session 23), \`ascendant_court\` (Session 24), \`starstone_chasm\` (Session 25), \`starstone_nexus\` (Session 26).`,
    `- **NPC Portraits:** Ambrus Valsin, Tessa Vane, Marcos Farabellus, Kreighton Shaine, Sorrina Westyr, Dalen Korr, Calisro Benarry, Stella Fane, Norden Balentiir, Decemvirate Envoy.`,
    `- **Auto-Matched Creature Standees:** Kobold Scout/Xulgath/Lizardfolk, Goblin Raider, Orc Brute/Ogre/Troll, Dire Wolf/Warg/Bear, Giant Spider, Giant Sewer Rat, Zombie Shambler/Ghoul/Wight, Skeleton Guard, Sewer Ooze/Slime, Undead Specter/Wraith/Ghost, Dark Fey/Leshy/Plant, Primal Elemental, Cairnlands Raider/Bandit, Aspis agents/assassins/infiltrators/arcanists/crossbowmen/alchemists/bruisers/captains, Factor Korvyn, Split-Astrolabe Overseer, Clockwork Warden/Enforcer/Siege Hound, Guard Mastiff, Smog-Ward Alchemist, Salvage Captain, Sea Devil/Brine Predator, Faceless Stalker, Alghollthu Master, Osirian Mummy/Cultist, Mana Wastes Rift Beast, Glass-Choir Golem, Veiled Choir Adept, Axiomite Herald, Planar Fiend, Starstone Drake/Dragon.`
  );

  lines.push('', ...creatureHandoff(nextChapter?.levelRange.min ?? deployed[0]?.level ?? 2, nextChapter?.premise ?? ''), ...tokenArtHandoff(campaign.roster), ...externalRulesHandoff(campaign.roster));
  return lines.join('\n');
}

/**
 * Validates an imported next-session JSON module before adding it to the Campaign State.
 */
export function parseImportedSessionJson(rawText: string): SessionModule {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '');

  const parsed = JSON.parse(cleaned) as Partial<SessionModule>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON must be a valid SessionModule object.');
  }
  if (!parsed.title || !parsed.startNodeId || !parsed.nodes || typeof parsed.nodes !== 'object') {
    throw new Error('Session JSON is missing required fields ("title", "startNodeId", or "nodes").');
  }
  if (!parsed.nodes[parsed.startNodeId]) {
    throw new Error(`startNodeId "${parsed.startNodeId}" does not match any node in "nodes".`);
  }
  const levelRange = parsed.levelRange ?? { min: 2, max: 2 };
  if (typeof levelRange.min !== 'number' || typeof levelRange.max !== 'number') {
    throw new Error('Session JSON must specify numeric levelRange { min, max }.');
  }

  resolveCreatureReferences(parsed.nodes);
  return {
    id: parsed.id || `session-imported-${Date.now()}`,
    schemaVersion: parsed.schemaVersion ?? 6,
    sessionNumber: typeof parsed.sessionNumber === 'number' ? parsed.sessionNumber : 2,
    title: parsed.title,
    subtitle: parsed.subtitle || 'Imported Pathfinder Society Expedition',
    golarionRegion: parsed.golarionRegion || 'Absalom & The Inner Sea',
    levelRange,
    subtierSplit: parsed.subtierSplit,
    ventureCaptain: parsed.ventureCaptain || 'Venture-Captain Ambrus Valsin',
    summary: parsed.summary || 'Custom imported Pathfinder Society session.',
    continuityNotes: parsed.continuityNotes || '',
    foreshadowingSeeds: Array.isArray(parsed.foreshadowingSeeds) ? parsed.foreshadowingSeeds : [],
    reflectionQuestions: Array.isArray(parsed.reflectionQuestions) ? parsed.reflectionQuestions : undefined,
    startNodeId: parsed.startNodeId,
    nodes: parsed.nodes,
    authoredBy: 'imported',
    createdAt: new Date().toISOString(),
  };
}
