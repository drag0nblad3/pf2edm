import React, { useState } from 'react';
import { BlankArtworkFrame } from './BlankArtworkFrame';
import { FrontierAtlasCanvas } from './FrontierAtlasCanvas';
import { TournamentBroadcastDesk } from './TournamentBroadcastDesk';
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
        aspectLabel: '21:9',
        countLabel: '1 banner',
        note: 'Top-of-screen strategic backdrop establishing timber frontier tone.',
      },
      {
        slotType: 'Territory Biome Plates',
        title: '8 Frontier Territory Landscapes',
        aspectLabel: '16:9',
        countLabel: '8 plates',
        note: 'Goldenfields, Greenveil, Southern Reach, Ironridge, Blackwater, Old Empire, Frostspine, Shattered Wastes.',
      },
      {
        slotType: 'Fort District Blueprints',
        title: '16 Fort Wayfarer Building Elevations',
        aspectLabel: '4:3',
        countLabel: '16 tiles (Tier 1–3)',
        note: 'Architectural cutaway cards for Council Hall, Iron Forge, River Granary, Leystone Spire, and more.',
      },
      {
        slotType: 'Specialist & Faction Portraits',
        title: '22 Specialists + 6 Faction Emblems',
        aspectLabel: '4:5 & 1:1',
        countLabel: '28 portraits/crests',
        note: 'Recruitable artisans, surveyors, and frontier treaty councils.',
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
        aspectLabel: '21:9',
        countLabel: '1 banner',
        note: 'Sports-desk broadcast frame for Absalom and touring arena stops.',
      },
      {
        slotType: 'Arena Cutaway Blueprints',
        title: '10 Iconic Golarion Stadium Plates',
        aspectLabel: '16:9',
        countLabel: '10 stadiums',
        note: 'Alkenstar Foundry Ring, Shackles Pier Arena, Katapesh Sun-Pit, Quantium Floating Discs, Grand Irorium.',
      },
      {
        slotType: 'Squad Crests & Broadcast Cards',
        title: '12 Rival Team Emblems + 6 Sponsor Banners',
        aspectLabel: '1:1',
        countLabel: '18 crests',
        note: 'Broadcast graphic badges for bracket trees, standings curves, and paddock wire headlines.',
      },
      {
        slotType: 'Fighter Portraits',
        title: '48 Rival Squad Roster Portraits',
        aspectLabel: '4:5',
        countLabel: '48 portraits',
        note: '4 named combatants across each of the 12 recurring championship squads.',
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
        aspectLabel: '21:9',
        countLabel: '1 banner',
        note: 'Vertical cutaway descending from Five Kings foothills through Sekamina to the Hollow Sun.',
      },
      {
        slotType: 'Chamber Cross-Section Plates',
        title: '16 Interconnected Darklands Biomes',
        aspectLabel: '16:9',
        countLabel: '16 plates',
        note: 'Gateworks, Buried Waterways, Sporewild, Under-Veyr, Inverted Keep, Memory Vault, Engineworks, Heart.',
      },
      {
        slotType: 'Relic & Evidence Artifacts',
        title: 'Wayfinder Deduction Board Clues',
        aspectLabel: '1:1',
        countLabel: '14 relic cards',
        note: 'Physical brass seals, wax cylinders, prism lenses, and tuning forks pinned to the deduction web.',
      },
      {
        slotType: 'Ending Plates',
        title: '5 Heart of the Vault Ending Vignettes',
        aspectLabel: '16:9',
        countLabel: '5 plates',
        note: 'Restoration, Severance, New Dominion, Descent, and Evacuation culminations.',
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
              Bespoke Spatial UI Layers &amp; Blank Artwork Wireframes
            </h1>
            <p className="text-sm text-[#9CA3AF] max-w-3xl">
              Each campaign below uses its own domain-specific maps, blueprints, brackets, charts, and deduction webs
              rather than Starstone&apos;s linear session runner. All artwork slots remain clean blank wireframes.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode('interactive-layers')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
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
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                mode === 'art-inventory'
                  ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                  : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              Blank Art Slot Inventory
            </button>
          </div>
        </header>

        {/* Campaign Switcher */}
        <nav aria-label="Side campaign visual prototypes" className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              ['frontier', 'Beyond the Frontier', 'Territory Map · Fort Blueprint · Threat Clocks'],
              ['tournament', "Fightin' 'Round the World", 'Golarion Tour Map · Bracket Tree · Rival Radar'],
              ['world-beneath', 'The World Beneath', '3-Stratum Cross-Section · Tether · Deduction Web'],
            ] as const
          ).map(([id, title, subtitle]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`text-left rounded-xl border p-4 transition-colors ${
                  active
                    ? 'bg-[#1A202D] border-[#D4A24C] text-[#F3F4F6]'
                    : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:border-white/25 hover:text-[#F3F4F6]'
                }`}
              >
                <p className="text-base font-display font-semibold text-[#F3F4F6]">{title}</p>
                <p className="text-xs text-[#9CA3AF] mt-1">{subtitle}</p>
              </button>
            );
          })}
        </nav>

        {/* Active Canvas or Art Slot Inventory */}
        {mode === 'interactive-layers' ? (
          activeTab === 'frontier' ? (
            <FrontierAtlasCanvas />
          ) : activeTab === 'tournament' ? (
            <TournamentBroadcastDesk />
          ) : (
            <WorldBeneathStrataAtlas />
          )
        ) : (
          <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-5">
            <div className="border-b border-white/10 pb-3 space-y-1">
              <p className="text-xs font-medium text-[#D4A24C]">Wireframe Asset Specification</p>
              <h2 className="text-xl font-display font-semibold text-[#F3F4F6]">
                {manifest.campaignTitle} — Planned Blank Artwork Slots
              </h2>
              <p className="text-sm text-[#9CA3AF]">{manifest.rationale}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {manifest.slots.map((slot) => (
                <div key={slot.title} className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
                  <BlankArtworkFrame
                    variant="card"
                    slotType={slot.slotType}
                    aspectLabel={`${slot.aspectLabel} · ${slot.countLabel}`}
                    title={slot.title}
                    note={slot.note}
                  />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
