import React, { useState } from 'react';
import { COMPANION_SPRITE_SHEETS } from '../../data/companionSpriteAtlas';
import { SIDE_CAMPAIGN_BANNER_SRCS, SIDE_CAMPAIGN_SHEET_SRCS } from '../../data/sideCampaignArtAtlas';
import { SIDE_CAMPAIGN_EXPANSION_SHEET_SRCS } from '../../data/sideCampaignExpansionArtAtlas';
import { SIDE_CAMPAIGN_BATTLE_MAPS } from '../../data/sideCampaignBattleMaps';
import { TOURNAMENT_RIVAL_SPRITE_SHEETS } from '../../data/tournamentRivalSpriteAtlas';
import { readAllQuickResumeDigests } from '../../lib/campaigns/sideCampaignSaveManager';
import { BlankArtworkFrame } from './BlankArtworkFrame';
import { FrontierAtlasCanvas } from './FrontierAtlasCanvas';
import { TournamentBroadcastDesk } from './TournamentBroadcastDesk';
import { TournamentLivePlayDeck } from './TournamentLivePlayDeck';
import { WorldBeneathStrataAtlas } from './WorldBeneathStrataAtlas';

type CampaignTab = 'frontier' | 'tournament' | 'world-beneath';
type StudioMode = 'interactive-layers' | 'art-inventory';

interface ArtSlotManifest {
  campaign: CampaignTab;
  campaignTitle: string;
  rationale: string;
  slots: Array<{
    slotType: string;
    title: string;
    aspectLabel: string;
    countLabel: string;
    note: string;
    previewSrc?: string;
    previewBgWhite?: boolean;
    statusLabel?: string;
  }>;
}

const ART_MANIFESTS: Record<CampaignTab, ArtSlotManifest> = {
  frontier: {
    campaign: 'frontier',
    campaignTitle: 'Beyond the Frontier',
    rationale:
      'A 90-site open hex/graph frontier sandbox with a 16-plot town builder and 7 concurrent threat clocks cannot live inside a linear session runner.',
    slots: [
      {
        slotType: 'Campaign Key Art',
        title: 'Ashwater Marches Overlook & Fort Wayfarer',
        aspectLabel: '16:9',
        countLabel: '1 banner',
        note: 'Top-of-screen strategic backdrop establishing timber frontier tone.',
        previewSrc: SIDE_CAMPAIGN_BANNER_SRCS.frontier,
        statusLabel: 'Generated & Wired',
      },
      {
        slotType: 'Territory Biome Plates',
        title: '8 Frontier Territory Landscapes',
        aspectLabel: '3:2 atlas',
        countLabel: '8 plates',
        note: 'Goldenfields, Greenveil, Southern Reach, Ironridge, Blackwater, Old Empire, Frostspine, Shattered Wastes.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.frontierBiomes,
        statusLabel: 'Generated & Wired (8/8)',
      },
      {
        slotType: 'Fort District Blueprints',
        title: '16 Fort Wayfarer Building Elevations',
        aspectLabel: '4:3 isometric',
        countLabel: '16 buildings',
        note: 'Isometric architectural cutouts for Council Hall, Garrison Keep, Iron Forge, River Granary, Leystone Spire, and more.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.frontierBuildings,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (16/16)',
      },
      {
        slotType: 'Siege Crisis Key Art',
        title: '7 Threat-Clock Siege Scenarios + Bastion Dawn',
        aspectLabel: '3:2 atlas',
        countLabel: '8 plates',
        note: 'Raid on Wayfarer, Night of Ash, Broken Gate, Assault from Below, Three Roads, Regent’s March, and The Last Rift.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.frontierSieges,
        statusLabel: 'Generated & Wired (7/7)',
      },
      {
        slotType: 'Specialist Portraits',
        title: '30 Fort Wayfarer Specialist Portraits (4 Sheets)',
        aspectLabel: '4:5 sliced',
        countLabel: '30 portraits',
        note: 'Recruitable artisans, surveyors, wardens, chroniclers, and alchemists stationed across the Ashwater Marches.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.frontierSpecialists1,
        statusLabel: 'Generated & Wired (30/30)',
      },
      {
        slotType: 'Regional Faction Emblems',
        title: '6 Ashwater Marches Faction Heraldic Crests',
        aspectLabel: '1:1 cutout',
        countLabel: '6 crests',
        note: 'Ironhold Consortium, Crosswater Free Company, Rootwatch Circle, Southgate Authority, Red Banner Company, Frostspine Clans.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.frontierFactions,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (6/6)',
      },
      {
        slotType: 'Threat Bosses & Finale Epilogues',
        title: '7 Threat Antagonists + 3 Frontier Finale Epilogues',
        aspectLabel: '4:3 sliced',
        countLabel: '12 plates',
        note: 'Black Briar, Greenveil Blight, Drowned Court, Ironridge Below, Frostspine, Brass Regent, Hollow Star, plus all 3 Ashwater endings.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.frontierThreatsEpilogues,
        statusLabel: 'Generated & Wired (10/10)',
      },
      {
        slotType: 'Top-Down Playable Battle Maps',
        title: '9 Ashwater Marches Tactical Maps (8/8 Territories + Fort Gate)',
        aspectLabel: '3:4 orthographic',
        countLabel: '9 battle maps',
        note: 'Playable 18×24 5-ft tactical grids for Fort Wayfarer Gate, Goldenfields, Greenveil, Southern Reach, Ironridge, Blackwater, Old Empire, Frostspine, and Hollow Star.',
        previewSrc: SIDE_CAMPAIGN_EXPANSION_SHEET_SRCS.frontierTerritoryBattleMaps,
        statusLabel: 'Generated & Wired (9/9)',
      },
    ],
  },
  tournament: {
    campaign: 'tournament',
    campaignTitle: "Fightin' 'Round the World",
    rationale:
      'A 10-city Golarion broadcast circuit needs a world flight-path map, live 8-seed knockout bracket trees, season trajectory charts, and 5-axis rival scouting radars.',
    slots: [
      {
        slotType: 'Broadcast Header',
        title: 'Grand Irorium World Circuit Banner',
        aspectLabel: '16:9',
        countLabel: '1 banner',
        note: 'Sports-desk broadcast frame for Absalom and touring arena stops.',
        previewSrc: SIDE_CAMPAIGN_BANNER_SRCS.tournament,
        statusLabel: 'Generated & Wired',
      },
      {
        slotType: 'Arena Cutaway Blueprints',
        title: '10 Iconic Golarion Stadium Plates (2 Sheets)',
        aspectLabel: '16:9 sliced',
        countLabel: '10 stadiums',
        note: 'Alkenstar Foundry, Shackles Tide Arena, Katapesh Sunstone, Oppara, Mammoth Tusk-Ring, Quantium, Mwangi, Goka, Mendev, Grand Irorium.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.tournamentArenasB,
        statusLabel: 'Generated & Wired (10/10)',
      },
      {
        slotType: 'Squad Crests & Broadcast Cards',
        title: '12 Rival Team Heraldic Emblems',
        aspectLabel: '1:1 cutout',
        countLabel: '12 crests',
        note: 'Transparent broadcast graphic badges for bracket trees, lower-thirds, and rival scouting desks.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.tournamentEmblems,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (12/12)',
      },
      {
        slotType: 'Fighter Standees',
        title: '48 Rival Squad Roster Standees (6 Sheets)',
        aspectLabel: '3:4 cutout',
        countLabel: '48 fighters',
        note: '4 named combatants across each of the 12 recurring championship squads.',
        previewSrc: TOURNAMENT_RIVAL_SPRITE_SHEETS.rivals_iron_scrapyard.src,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (48/48)',
      },
      {
        slotType: 'Circuit Sponsor Crests',
        title: '6 Championship Sponsor Medallions',
        aspectLabel: '1:1 cutout',
        countLabel: '6 crests',
        note: 'Ironmark Armories, Wayfarers’ Guild, Golden Chalice Alchemicals, Grand Arcane Consortium, People’s Champion Fund, Gilded Exchange.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.tournamentSponsors,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (6/6)',
      },
      {
        slotType: 'Hall of Fame Trophies',
        title: '12 Championship Trophies, Belts & Laurels',
        aspectLabel: '1:1 cutout',
        countLabel: '12 trophies',
        note: 'Golden Laurel, Clean-Ring Laurel, Gold-Seal Partner, Main-Eventers Championship Belt, World-Tourer Armillary, and rival cups.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.tournamentTrophies,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (12/12)',
      },
      {
        slotType: 'Corner Staff Portraits',
        title: '4 Switchable Tournament Corner Coaches',
        aspectLabel: '1:1 sliced',
        countLabel: '4 portraits',
        note: 'Coach Bramwell "Iron-Lung" Holt, Vex "Quick-Chalk" Talen, Maestra Sola Vance, and Ser Korrin Ashshield.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.tournamentCoaches,
        statusLabel: 'Generated & Wired (4/4)',
      },
      {
        slotType: 'Gilded Ledger Story Plates',
        title: '4-Act Conspiracy Storyline Key Art',
        aspectLabel: '3:2 sliced',
        countLabel: '4 act plates',
        note: 'Loaded Scales, Oppara Marble VIP Box, Night Pavilion Exchange, and Grand Irorium Reckoning.',
        previewSrc: SIDE_CAMPAIGN_EXPANSION_SHEET_SRCS.tournamentGildedLedger,
        statusLabel: 'Generated & Wired (4/4)',
      },
      {
        slotType: 'Drills & Press Stance Icons',
        title: '4 Focused Training Drills + 4 Press Stance Emblems',
        aspectLabel: '1:1 sliced',
        countLabel: '8 icons',
        note: 'Conditioning, Lane Sprints, Film-Room Study, Kit Calibration, Credit the Craft, Bold Callout, Crowd Showman, and Tactical Analyst.',
        previewSrc: SIDE_CAMPAIGN_EXPANSION_SHEET_SRCS.tournamentPaddockIcons,
        statusLabel: 'Generated & Wired (8/8)',
      },
      {
        slotType: 'Circuit Outfitter Gear Icons',
        title: '12 PF2e Potions, Elixirs & Fundamental Runes',
        aspectLabel: '1:1 cutout',
        countLabel: '12 item icons',
        note: 'All 12 purchasable healing potions, elixirs, weapon/armor potency, striking, and shield reinforcing runes.',
        previewSrc: SIDE_CAMPAIGN_EXPANSION_SHEET_SRCS.tournamentOutfitterGear,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (12/12)',
      },
      {
        slotType: 'Top-Down Playable Battle Maps',
        title: '10/10 Golarion Circuit Top-Down Arena Floors',
        aspectLabel: '3:4 orthographic',
        countLabel: '10/10 arena maps',
        note: 'Complete 90° top-down 18×24 tactical floors for every stop: Alkenstar, Shackles, Katapesh, Oppara, Mammoth Lords, Quantium, Mwangi, Goka, Nerosyan, and Grand Irorium.',
        previewSrc: SIDE_CAMPAIGN_BATTLE_MAPS['tournament-goka-pavilions'].src,
        statusLabel: 'Generated & Wired (10/10)',
      },
    ],
  },
  'world-beneath': {
    campaign: 'world-beneath',
    campaignTitle: 'The World Beneath',
    rationale:
      'A vertical 3-stratum Darklands megadungeon needs a depth cross-section with live shortest-route tether math, clickable shortcut shafts, ripple arcs, and an evidence deduction corkboard.',
    slots: [
      {
        slotType: 'Vertical Descent Key Art',
        title: 'Nar-Voth to Orv Geological Strata Panorama',
        aspectLabel: '16:9',
        countLabel: '1 banner',
        note: 'Vertical cutaway descending from Five Kings foothills through Sekamina to the Hollow Sun.',
        previewSrc: SIDE_CAMPAIGN_BANNER_SRCS['world-beneath'],
        statusLabel: 'Generated & Wired',
      },
      {
        slotType: 'Chamber Cross-Section Plates',
        title: '22 Unique Darklands Chamber Plates (3 Sheets)',
        aspectLabel: '16:9 sliced',
        countLabel: '22/22 unique chambers',
        note: 'Dedicated plates for every floor from Gateworks, Slag Quarries, and Sunken Belfry through Caligni Warrens, Lodestone Chasm, Alghollthu Trench, and Heart of the World.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.worldBeneathChambersC,
        statusLabel: 'Generated & Wired (22/22)',
      },
      {
        slotType: 'Cross-Floor Puzzle Schematics',
        title: '6 Multi-Floor Engineering Mechanism Plates',
        aspectLabel: '3:2 sliced',
        countLabel: '6/6 puzzle chains',
        note: 'Great Aqueduct Cascade, Five-Tone Silent Bell Choir, Veyran Rail Grid, Lodestone Polarity Array, Abyssal Biolume Conduit, and Vault-Seal Harmonic.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.worldBeneathCrossPuzzles,
        statusLabel: 'Generated & Wired (6/6)',
      },
      {
        slotType: 'Darklands Faction Crests',
        title: '8 Subterranean Faction Heraldic Emblems',
        aspectLabel: '1:1 cutout',
        countLabel: '8 crests',
        note: 'Lantern Company, Iron Compact, Sepulchral Court, Mycelial Concord, Free Houses of Veyr, Blackwater League, Keepers of the Seal, The Unbound.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.worldBeneathFactions,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (8/8)',
      },
      {
        slotType: 'Darklands NPC Portraits',
        title: '21 Named Contacts & Haven Wardens (2 Sheets)',
        aspectLabel: '1:1 sliced',
        countLabel: '21 portraits',
        note: 'Sella Marr, Jorek Slate, Moss-on-Stone, Speaker of Threads, Irena Sable, Warden Orr, Captain Nera, Privateer Lyss, Custodian Serat, and more.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.worldBeneathNpcsA,
        statusLabel: 'Generated & Wired (21/21)',
      },
      {
        slotType: 'Relic & Evidence Artifacts',
        title: '12 Wayfinder Deduction Board Relics',
        aspectLabel: '1:1 cutout',
        countLabel: '12 relic artifacts',
        note: 'Physical brass seals, hydraulic gauges, wax cylinders, prism lenses, and tuning forks pinned to the deduction web.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.worldBeneathRelics,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (12/12)',
      },
      {
        slotType: 'Ending Plates',
        title: '5 Heart of the Vault Ending Vignettes',
        aspectLabel: '3:2 atlas',
        countLabel: '5 endings + sanctum',
        note: 'Restoration, Severance, New Dominion, Descent, and Evacuation culminations.',
        previewSrc: SIDE_CAMPAIGN_SHEET_SRCS.worldBeneathEndings,
        statusLabel: 'Generated & Wired (5/5)',
      },
      {
        slotType: 'Darklands Leaders & Apex Bosses',
        title: '2 Missing Faction Leaders + 10 Signature Megadungeon Bosses',
        aspectLabel: '4:3 sliced',
        countLabel: '12 portraits',
        note: 'Regent Istrava, The Aperture, Furnace Automaton, Bourdon Leviathan, Banshee Choirmaster, Shadowdancer, Rift-Wyrm, Magnetite Colossus, Abyssal Sovereign, Corona Phoenix, Thulgant Qlippoth, and Prime Warden.',
        previewSrc: SIDE_CAMPAIGN_EXPANSION_SHEET_SRCS.worldBeneathLeadersBosses,
        statusLabel: 'Generated & Wired (12/12)',
      },
      {
        slotType: 'Top-Down Playable Battle Maps',
        title: '12 Darklands Stratum Encounter Maps (4 per Stratum)',
        aspectLabel: '3:4 orthographic',
        countLabel: '12 stratum maps',
        note: 'Gateworks, Slag Belfry, Ossuary, Under-Veyr, Sporewild, Inverted Keep, Lodestone Chasm, Engineworks, Blackwater Harbor, Alghollthu Trench, Hollow Sun, and Heart Sanctum.',
        previewSrc: SIDE_CAMPAIGN_EXPANSION_SHEET_SRCS.worldBeneathIconicBattleMaps,
        statusLabel: 'Generated & Wired (12/12)',
      },
      {
        slotType: 'Tactical Summon & Apparition Sprites',
        title: '32 Elementals, Undead Thralls, Planars & Animist Apparitions (2 Sheets)',
        aspectLabel: '1:1 cutout',
        countLabel: '32 tokens (128 total)',
        note: 'Wired directly into the live companion/summon sprite resolver across all campaigns.',
        previewSrc: COMPANION_SPRITE_SHEETS.summons_planars_apparitions.src,
        previewBgWhite: true,
        statusLabel: 'Generated & Wired (32/32)',
      },
    ],
  },
};

/**
 * Standalone visual architecture sandbox for the three side campaigns.
 * Strictly isolated from the main Starstone campaign shell (App.tsx, TopBar.tsx, definitions.ts).
 */
export const SideCampaignsStudio: React.FC = () => {
  const [activeTab, setActiveTab] = useState<CampaignTab>('frontier');
  const [mode, setMode] = useState<StudioMode>('interactive-layers');

  const manifest = ART_MANIFESTS[activeTab];
  const digests = readAllQuickResumeDigests();

  return (
    <div className="min-h-screen bg-[#0F131B] text-[#F3F4F6] px-4 py-6 md:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Studio Header */}
        <header className="rounded-xl border border-white/10 bg-[#151A24] p-5 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#D4A24C]">
              Standalone Side-Campaign Visual Prototypes · Unhooked from Main Campaign
            </p>
            <h1 className="text-2xl font-display font-semibold text-[#F3F4F6]">
              Bespoke Spatial UI Layers &amp; Side-Campaign Graphics Studio
            </h1>
            <p className="text-sm text-[#9CA3AF] max-w-3xl">
              Each campaign below uses its own domain-specific maps, blueprints, brackets, charts, and deduction webs
              rather than Starstone&apos;s linear session runner, paired with live banners, territory plates, emblems, and rival standees.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode('interactive-layers')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                mode === 'interactive-layers'
                  ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                  : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              Interactive Spatial Layers
            </button>
            <button
              type="button"
              onClick={() => setMode('art-inventory')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                mode === 'art-inventory'
                  ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                  : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              Art Asset Inventory
            </button>
          </div>
        </header>

        {/* Campaign Switcher with Live Quick-Resume Digest */}
        <nav aria-label="Side campaign visual prototypes" className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              ['frontier', 'Beyond the Frontier', 'Territory Map · Fort Blueprint · Threat Clocks'],
              ['tournament', "Fightin' 'Round the World", 'Golarion Tour Map · Bracket Tree · Rival Radar'],
              ['world-beneath', 'The World Beneath', '3-Stratum Cross-Section · Tether · Deduction Web'],
            ] as const
          ).map(([id, title, subtitle]) => {
            const active = activeTab === id;
            const digest = digests[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`text-left rounded-xl border p-4 transition-colors space-y-1 ${
                  active
                    ? 'bg-[#1A202D] border-[#D4A24C] text-[#F3F4F6]'
                    : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:border-white/25 hover:text-[#F3F4F6]'
                }`}
              >
                <p className="text-base font-display font-semibold text-[#F3F4F6]">{title}</p>
                <p className="text-xs text-[#9CA3AF]">{subtitle}</p>
                <p className="text-[11px] text-[#CBD5E1] pt-1 border-t border-white/10 truncate tabular-nums">
                  {digest.subline}
                </p>
                {digest.alertText && (
                  <p className="text-[11px] font-medium text-[#F59E0B] truncate">{digest.alertText}</p>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Canvas or Art Slot Inventory */}
        {mode === 'interactive-layers' ? (
          activeTab === 'frontier' ? (
            <FrontierAtlasCanvas />
          ) : activeTab === 'tournament' ? (
            <div className="space-y-8">
              <TournamentLivePlayDeck />
              <TournamentBroadcastDesk />
            </div>
          ) : (
            <WorldBeneathStrataAtlas />
          )
        ) : (
          <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-5">
            <div className="border-b border-white/10 pb-3 space-y-1">
              <p className="text-xs font-medium text-[#D4A24C]">Side-Campaign Art Asset Specification</p>
              <h2 className="text-xl font-display font-semibold text-[#F3F4F6]">
                {manifest.campaignTitle} — Complete Artwork Inventory
              </h2>
              <p className="text-sm text-[#9CA3AF]">{manifest.rationale}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {manifest.slots.map((slot) => (
                <div key={slot.title} className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
                  {slot.previewSrc ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#D4A24C]">{slot.slotType}</span>
                        <span className="text-[#52C28E] font-medium">
                          {slot.statusLabel ?? 'Generated'} · {slot.countLabel}
                        </span>
                      </div>
                      <div
                        className={`rounded-lg overflow-hidden border border-white/10 ${
                          slot.previewBgWhite ? 'bg-white p-1.5' : 'bg-[#0B0E14]'
                        }`}
                      >
                        <img
                          src={slot.previewSrc}
                          alt={slot.title}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-56 object-contain mx-auto block"
                        />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#F3F4F6]">{slot.title}</p>
                        <p className="text-xs text-[#9CA3AF] mt-0.5">{slot.note}</p>
                      </div>
                    </div>
                  ) : (
                    <BlankArtworkFrame
                      variant="card"
                      slotType={slot.slotType}
                      aspectLabel={`${slot.aspectLabel} · ${slot.countLabel}`}
                      title={slot.title}
                      note={slot.note}
                    />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
