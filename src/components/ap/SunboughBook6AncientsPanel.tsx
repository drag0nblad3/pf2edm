import React, { useState } from 'react';
import {
  Award,
  Crown,
  Dice5,
  Map as MapIcon,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import type { CharacterSheet } from '../../types/pf2e';
import {
  BOOK6_CAMPAIGN_REPERCUSSIONS,
  BOOK6_CLASSMATE_SHADOWS,
  BOOK6_DEFENSE_ZONES,
  BOOK6_DIGNITARIES,
  BOOK6_KORIDE_SHADOWS,
  BOOK6_LUCK_BEADS,
  BOOK6_MASK_FEATS,
  BOOK6_RESCUE_SITES,
  BOOK6_SOVEREIGN_ASPECTS,
  BOOK6_UNSHADOWED_TARGETS,
  computeBook6Phase,
  computeComingLateConsequence,
  computeDignitaryTier,
  computeEndlessTableShadowProgress,
  computeMercySummary,
  computeSovereignAspectStatus,
  computeWhistleTowerStatus,
} from '../../data/campaigns/sunbough/book6Ancients';
import { ALL_SUNBOUGH_BOOK6_MAPS } from '../../data/campaigns/sunbough/maps';
import type {
  Book6AncientsState,
  Book6AncientsSubsystemAction,
  Book6KorideJudgment,
} from '../../data/campaigns/sunbough/types';

type Book6SubView = 'ceremony' | 'table' | 'masks-defense' | 'finale';

interface Props {
  readonly b6: Book6AncientsState;
  readonly displayFont: string;
  readonly selectedPc?: CharacterSheet;
  readonly onDispatch: (action: Book6AncientsSubsystemAction) => void;
}

function rollD20(): number {
  return Math.floor(Math.random() * 20) + 1;
}

export const SunboughBook6AncientsPanel: React.FC<Props> = ({
  b6,
  displayFont,
  selectedPc,
  onDispatch,
}) => {
  const [subView, setSubView] = useState<Book6SubView>('ceremony');
  const [warriorNameInput, setWarriorNameInput] = useState(
    selectedPc ? b6.warriorNames[selectedPc.id] ?? '' : '',
  );
  const [hallNameInput, setHallNameInput] = useState(
    b6.namedCampusHall || 'Hall of the Ten Thousand Voices',
  );
  const [judgmentChoice, setJudgmentChoice] = useState<Exclude<Book6KorideJudgment, 'undecided'>>(
    b6.korideJudgment === 'undecided' ? 'civic-restitution' : b6.korideJudgment,
  );
  const [showMapLedger, setShowMapLedger] = useState(false);

  const pcId = selectedPc?.id ?? 'lead-paragon';
  const pcName = selectedPc?.name ?? 'Lead Sun-Warrior';
  const pcLevel = selectedPc?.level ?? 19;
  const phaseLabel = computeBook6Phase(b6);
  const mercy = computeMercySummary(b6);
  const shadowProgress = computeEndlessTableShadowProgress(b6);
  const towerStatus = computeWhistleTowerStatus(
    b6.whistleTowerDamageRounds,
    b6.alumniReinforcementsSummoned,
  );
  const aspectStatus = computeSovereignAspectStatus(b6);
  const liveMapsCount = ALL_SUNBOUGH_BOOK6_MAPS.filter((m) =>
    m.url.startsWith('/assets/aistudio/b6_'),
  ).length;

  return (
    <div className="space-y-6">
      {/* Book 6 Header & Compact Status Metrics */}
      <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#D49226]">
              Book 6 · Shadows of the Sovereign Hive (Levels 18–20 · Sessions 20–23)
            </div>
            <h3
              className="text-xl font-bold text-[#F4F1E8]"
              style={{ fontFamily: displayFont }}
            >
              Sun-Warrior Finale &amp; Ancient Legacy Ledger
            </h3>
            <p className="text-xs text-[#A8B5AD] max-w-2xl leading-relaxed">
              Active Phase: <strong className="text-[#40B584]">{phaseLabel}</strong> · Active Hero:{' '}
              <strong className="text-[#F4F1E8]">{pcName}</strong>
              {b6.warriorNames[pcId] ? ` ("${b6.warriorNames[pcId]}")` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowMapLedger((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#314239] bg-[#233029] hover:border-[#40B584] text-xs font-medium text-[#F4F1E8] cursor-pointer"
          >
            <MapIcon className="w-3.5 h-3.5 text-[#D49226]" />
            <span>
              Book 6 Maps ({liveMapsCount}/{ALL_SUNBOUGH_BOOK6_MAPS.length} Custom)
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-[#314239]/80 text-xs text-[#A8B5AD] tabular-nums">
          <span>
            Beads <strong className="text-[#D49226] ml-1">{b6.earnedBeads.length}/5</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Unshadowed Spared <strong className="text-[#40B584] ml-1">{mercy.sparedCount}/5</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Shadows <strong className="text-[#F4F1E8] ml-1">{shadowProgress.totalRecovered}/8</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Unfurling Zones{' '}
            <strong className="text-[#40B584] ml-1">{b6.defenseZonesCleared.length}/4</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Sun-Circle Waves{' '}
            <strong className="text-[#D49226] ml-1">{b6.circleWavesCleared}/3</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Aspects Purged{' '}
            <strong className="text-[#40B584] ml-1">{aspectStatus.defeatedCount}/3</strong>
          </span>
        </div>

        {/* Sub-view Switcher */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {(
            [
              { id: 'ceremony', label: 'Ceremony & Luncheon', icon: Award },
              { id: 'table', label: 'Pavilion & Endless Table', icon: Sparkles },
              { id: 'masks-defense', label: 'Level-20 Masks & Defense', icon: Shield },
              { id: 'finale', label: 'Sun-Circle & Epilogue', icon: Crown },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubView(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1E7F5C] text-[#F8FAF8]'
                    : 'bg-[#141A17] border border-[#314239] text-[#A8B5AD] hover:text-[#F4F1E8]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible 15-Map Readiness Ledger */}
      {showMapLedger && (
        <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#F4F1E8]">
              Book 6 Battlemap Pack ({ALL_SUNBOUGH_BOOK6_MAPS.length} Maps)
            </h4>
            <span className="text-xs text-[#A8B5AD] font-mono">
              {liveMapsCount} custom gridless live · {ALL_SUNBOUGH_BOOK6_MAPS.length - liveMapsCount}{' '}
              bundled fallback queued
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
            {ALL_SUNBOUGH_BOOK6_MAPS.map((m) => {
              const isCustom = m.url.startsWith('/assets/aistudio/b6_');
              return (
                <div
                  key={m.id}
                  className="rounded-lg bg-[#141A17] border border-[#314239] p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#F4F1E8] truncate">{m.title}</span>
                    <span
                      className={`text-[10px] font-mono shrink-0 ${
                        isCustom ? 'text-[#40B584]' : 'text-[#D49226]'
                      }`}
                    >
                      {isCustom ? 'LIVE' : 'QUEUED'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#A8B5AD] font-mono">
                    {m.gridWidth}×{m.gridHeight} · {m.originalGrid ?? 'gridless'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBVIEW 1: CEREMONY, BRACELET & BUILDING BRIDGES LUNCHEON */}
      {subView === 'ceremony' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Renaming Ritual & Beaded Bracelet */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Grand Ceremony &amp; Renaming Ritual
                </h4>
                <span className="text-xs font-mono text-[#D49226]">DC 28 Demo</span>
              </div>
              <p className="text-xs text-[#A8B5AD] leading-relaxed">
                Perform your House skill showcase before the campus crowd to claim Coach Mafika’s
                Sun Bead and Crimson Ceremony Bead, then seal your Sun-Warrior title with the First
                Sun-Mage.
              </p>
              <button
                type="button"
                onClick={() =>
                  onDispatch({
                    type: 'RUN_CEREMONY_DEMO',
                    characterName: pcName,
                    d20: rollD20(),
                    modifier: 28,
                  })
                }
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#D49226] hover:bg-[#E0A136] text-xs font-semibold text-[#141A17] cursor-pointer"
              >
                <Dice5 className="w-3.5 h-3.5" />
                <span>
                  {b6.ceremonyCompleted ? 'Re-Run Ceremony Showcase' : 'Perform Ceremony Showcase'}
                </span>
              </button>

              <div className="pt-2 border-t border-[#314239] space-y-2">
                <label className="block text-xs text-[#A8B5AD]" htmlFor="sun-warrior-name">
                  Sun-Warrior Name for {pcName}
                </label>
                <div className="flex gap-2">
                  <input
                    id="sun-warrior-name"
                    type="text"
                    value={warriorNameInput}
                    onChange={(e) => setWarriorNameInput(e.target.value)}
                    placeholder="e.g. Dawn-Speaker of the Golden Canopy"
                    className="flex-1 rounded-lg bg-[#141A17] border border-[#314239] px-3 py-1.5 text-xs text-[#F4F1E8] placeholder:text-[#6E7C74]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'SET_WARRIOR_NAME',
                        characterId: pcId,
                        warriorName: warriorNameInput,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#1E7F5C] hover:bg-[#23936B] text-xs font-semibold text-[#F8FAF8] cursor-pointer shrink-0"
                  >
                    Seal Name
                  </button>
                </div>
              </div>
            </div>

            {/* Beaded Bracelet */}
            <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <h4 className="text-sm font-semibold text-[#F4F1E8]">
                Beaded Bracelet ({b6.earnedBeads.length}/5 Earned)
              </h4>
              <div className="space-y-2">
                {BOOK6_LUCK_BEADS.map((bead) => {
                  const earned = b6.earnedBeads.includes(bead.id);
                  const spent = b6.spentBeads.includes(bead.id);
                  return (
                    <div
                      key={bead.id}
                      className="rounded-lg bg-[#141A17] border border-[#314239] p-3 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-[#F4F1E8]">{bead.name}</div>
                        <div className="text-[11px] text-[#A8B5AD]">{bead.effect}</div>
                        <div className="text-[10px] text-[#7D8C83]">{bead.source}</div>
                      </div>
                      <button
                        type="button"
                        disabled={!earned}
                        onClick={() =>
                          onDispatch({
                            type: 'TOGGLE_LUCK_BEAD',
                            beadId: bead.id,
                            spent: !spent,
                          })
                        }
                        className={`px-2.5 py-1 rounded text-[11px] font-medium shrink-0 cursor-pointer disabled:opacity-40 ${
                          !earned
                            ? 'bg-[#233029] text-[#A8B5AD]'
                            : spent
                              ? 'bg-[#D95B52]/20 text-[#F6B4AE] border border-[#D95B52]/40'
                              : 'bg-[#1E7F5C]/25 text-[#AEE8CD] border border-[#40B584]/40'
                        }`}
                      >
                        {!earned ? 'Locked' : spent ? 'Spent · Restore' : 'Ready · Use'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: 4-Dignitary Building Bridges Luncheon */}
          <div className="lg:col-span-7 rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Building Bridges Luncheon (4 Visiting Dignitaries)
                </h4>
                <p className="text-xs text-[#A8B5AD]">
                  4 social rounds — Discover Weakness/Resistance, then push Influence to Tier 3 &amp;
                  Tier 6 for legendary gear &amp; bonus beads.
                </p>
              </div>
              <span className="text-xs font-mono text-[#D49226] shrink-0">
                Round {b6.luncheonRound}/4
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {BOOK6_DIGNITARIES.map((dig) => {
                const st = b6.dignitaries[dig.id];
                const tier = computeDignitaryTier(st.influence);
                return (
                  <div
                    key={dig.id}
                    className="rounded-lg bg-[#141A17] border border-[#314239] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#F4F1E8]">{dig.name}</div>
                        <div className="text-[11px] text-[#A8B5AD]">{dig.origin}</div>
                      </div>
                      <span className="text-xs font-mono text-[#40B584] shrink-0">
                        {st.influence}/6
                      </span>
                    </div>

                    <div className="text-[11px] text-[#D49226]">{tier.label}</div>
                    <div className="text-[11px] text-[#A8B5AD]">
                      Best Skills: {dig.bestSkills.join(', ')}
                    </div>

                    {st.discovered ? (
                      <div className="text-[11px] text-[#AEE8CD] bg-[#1E7F5C]/15 border border-[#40B584]/30 rounded p-2 space-y-1">
                        <div>Weakness: {dig.weakness}</div>
                        <div>Resistance: {dig.resistance}</div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#7D8C83] italic">
                        Weakness &amp; Resistance hidden (Discovery DC {dig.discoveryDc})
                      </div>
                    )}

                    <div className="text-[11px] text-[#A8B5AD] space-y-0.5">
                      <div>Tier 3: {dig.tier3Reward}</div>
                      <div>Tier 6: {dig.tier6Reward}</div>
                    </div>

                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onDispatch({
                            type: 'INFLUENCE_LUNCHEON_DIGNITARY',
                            dignitaryId: dig.id,
                            mode: 'discover',
                            characterName: pcName,
                            skill: dig.bestSkills[0],
                            d20: rollD20(),
                            modifier: 28,
                          })
                        }
                        className="flex-1 px-2.5 py-1.5 rounded bg-[#233029] hover:bg-[#2C3D34] border border-[#314239] text-[11px] font-medium text-[#F4F1E8] cursor-pointer"
                      >
                        Discover (DC {dig.discoveryDc})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onDispatch({
                            type: 'INFLUENCE_LUNCHEON_DIGNITARY',
                            dignitaryId: dig.id,
                            mode: 'influence',
                            characterName: pcName,
                            skill: dig.bestSkills[0],
                            d20: rollD20(),
                            modifier: 30,
                            advanceRound: true,
                          })
                        }
                        className="flex-1 px-2.5 py-1.5 rounded bg-[#1E7F5C] hover:bg-[#23936B] text-[11px] font-semibold text-[#F8FAF8] cursor-pointer"
                      >
                        Influence (DC {dig.influenceDc})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: BARB, UNSHADOWED PAVILION & ENDLESS TABLE */}
      {subView === 'table' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: The Barb & Protea Pavilion Unshadowed Mercy */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  The Barb Rescues ({b6.barbPeersRescued.length}/3)
                </h4>
                <span className="text-xs font-mono text-[#D49226]">
                  Proteas {b6.driedProteasCollected}/3
                </span>
              </div>
              <div className="space-y-2">
                {(
                  [
                    { id: 'dario', label: 'Dario Cipher (A2 · Drained 3)' },
                    { id: 'ndali', label: 'Ndali Whisperbone (A4 · 4 Void Portals)' },
                    { id: 'zahir', label: 'Zahir Slypaw (A5 · Warded Cage)' },
                  ] as const
                ).map((peer) => {
                  const rescued = b6.barbPeersRescued.includes(peer.id);
                  return (
                    <div
                      key={peer.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#141A17] border border-[#314239] px-3 py-2 text-xs"
                    >
                      <span className="text-[#F4F1E8]">{peer.label}</span>
                      <button
                        type="button"
                        disabled={rescued}
                        onClick={() =>
                          onDispatch({ type: 'RESCUE_BARB_CLASSMATE', peerId: peer.id })
                        }
                        className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                          rescued
                            ? 'bg-[#1E7F5C]/20 text-[#40B584]'
                            : 'bg-[#D49226] text-[#141A17] font-semibold'
                        }`}
                      >
                        {rescued ? 'Rescued' : 'Rescue'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Protea Pavilion · Unshadowed Mercy
                </h4>
                <span className="text-xs font-mono text-[#40B584]">
                  +{mercy.mercyBonusXp} Mercy XP
                </span>
              </div>
              <div className="space-y-2">
                {BOOK6_UNSHADOWED_TARGETS.map((target) => {
                  const st = b6.unshadowedStatus[target.id];
                  return (
                    <div
                      key={target.id}
                      className="rounded-lg bg-[#141A17] border border-[#314239] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F4F1E8]">{target.name}</span>
                        <span className="text-[11px] font-mono text-[#A8B5AD] uppercase">{st}</span>
                      </div>
                      <p className="text-[11px] text-[#A8B5AD]">{target.summary}</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onDispatch({
                              type: 'RESOLVE_UNSHADOWED_ENCOUNTER',
                              targetId: target.id,
                              outcome: 'spared',
                            })
                          }
                          className="flex-1 py-1 rounded bg-[#1E7F5C] hover:bg-[#23936B] text-[11px] font-semibold text-[#F8FAF8] cursor-pointer"
                        >
                          Spare (+{target.mercyXp} XP)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDispatch({
                              type: 'RESOLVE_UNSHADOWED_ENCOUNTER',
                              targetId: target.id,
                              outcome: 'slain',
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#233029] hover:bg-[#D95B52]/30 text-[11px] text-[#F6B4AE] cursor-pointer"
                        >
                          Lethal
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({ type: 'APPROACH_CAUSTIC_EGG', withHumility: true })
                  }
                  className="flex-1 py-2 rounded-lg bg-[#D49226] hover:bg-[#E0A136] text-xs font-semibold text-[#141A17] cursor-pointer"
                >
                  Approach Egg w/ Humility (Enter Table)
                </button>
              </div>
            </div>
          </div>

          {/* Right: Endless Table Sandbox, Sandsailer, 8 Shadows & Stitch */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  The Endless Table · Sandbox Milestones &amp; Branch L20 Research
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'PERFORM_ENDLESS_TABLE_RESEARCH',
                      characterId: pcId,
                      characterName: pcName,
                      characterLevel: Math.max(19, pcLevel),
                      d20: rollD20(),
                      modifier: 33,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#1E7F5C] hover:bg-[#23936B] text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                >
                  Practical Research (DC 39 · #{b6.endlessTableResearchCount})
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-lg bg-[#141A17] border border-[#314239] p-3 space-y-2">
                  <div className="font-semibold text-[#F4F1E8]">
                    The Drum ({b6.drumDanceVp}/12 Dance VP)
                  </div>
                  <div className="text-[11px] text-[#A8B5AD]">
                    Assembly {b6.drumAssemblyVp}/5 · Dance {b6.drumDanceVp}/12
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'UPDATE_ENDLESS_TABLE_PROGRESS',
                        drumAssemblyVpDelta: 1,
                        drumDanceVpDelta: 3,
                      })
                    }
                    className="w-full py-1.5 rounded bg-[#233029] hover:bg-[#2C3D34] text-[11px] text-[#F4F1E8] cursor-pointer"
                  >
                    +1 Assembly / +3 Dance VP
                  </button>
                </div>

                <div className="rounded-lg bg-[#141A17] border border-[#314239] p-3 space-y-2">
                  <div className="font-semibold text-[#F4F1E8]">
                    Brass Sandsailer ({b6.sandsailerBuilt ? `${b6.sandsailerHullIntegrity}%` : 'Unbuilt'})
                  </div>
                  <div className="text-[11px] text-[#A8B5AD]">
                    Snuffbox vessel for Fiery Rain
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'UPDATE_ENDLESS_TABLE_PROGRESS',
                        sandsailerBuilt: true,
                      })
                    }
                    className="w-full py-1.5 rounded bg-[#233029] hover:bg-[#2C3D34] text-[11px] text-[#F4F1E8] cursor-pointer"
                  >
                    {b6.sandsailerBuilt ? 'Sandsailer Ready' : 'Rig Brass Sandsailer'}
                  </button>
                </div>

                <div className="rounded-lg bg-[#141A17] border border-[#314239] p-3 space-y-2">
                  <div className="font-semibold text-[#F4F1E8]">
                    Lioness Isha &amp; Nyanja
                  </div>
                  <div className="text-[11px] text-[#A8B5AD]">
                    Whiskers: {b6.ishaWhiskersRestored ? 'Restored (+60 XP)' : 'Lost in Ash'}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'UPDATE_ENDLESS_TABLE_PROGRESS',
                        nyanjaCalmed: true,
                        ishaWhiskersRestored: true,
                      })
                    }
                    className="w-full py-1.5 rounded bg-[#233029] hover:bg-[#2C3D34] text-[11px] text-[#F4F1E8] cursor-pointer"
                  >
                    {b6.ishaWhiskersRestored ? 'Blessing Active' : 'Restore Isha’s Whiskers'}
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Eight Stolen Shadows ({shadowProgress.totalRecovered}/8)
                </h4>
                <span className="text-xs font-mono text-[#40B584]">
                  Koride {shadowProgress.korideCount}/4 · Peers {shadowProgress.classmateCount}/4
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {BOOK6_KORIDE_SHADOWS.map((sh) => {
                  const recovered = b6.korideShadowsRecovered.includes(sh.id);
                  return (
                    <div
                      key={sh.id}
                      className="rounded-lg bg-[#141A17] border border-[#314239] p-3 flex items-start justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-[#F4F1E8]">{sh.title}</div>
                        <div className="text-[11px] text-[#A8B5AD]">{sh.landmark}</div>
                        <div className="text-[10px] text-[#7D8C83]">{sh.guardian}</div>
                      </div>
                      <button
                        type="button"
                        disabled={recovered}
                        onClick={() =>
                          onDispatch({
                            type: 'UPDATE_ENDLESS_TABLE_PROGRESS',
                            recoverKorideShadow: sh.id,
                          })
                        }
                        className={`px-2.5 py-1 rounded text-[11px] shrink-0 cursor-pointer ${
                          recovered
                            ? 'bg-[#1E7F5C]/20 text-[#40B584]'
                            : 'bg-[#D49226] text-[#141A17] font-semibold'
                        }`}
                      >
                        {recovered ? 'Recovered' : 'Recover'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-lg bg-[#141A17] border border-[#314239] p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-[#F4F1E8]">
                    Classmate Shadows ({b6.classmateShadowsRecovered.length}/4 · Scarlet Queen F4)
                  </div>
                  <div className="text-[11px] text-[#A8B5AD]">
                    {BOOK6_CLASSMATE_SHADOWS.map((c) => c.name).join(' · ')}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={b6.classmateShadowsRecovered.length >= 4}
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_ENDLESS_TABLE_PROGRESS',
                      recoverAllClassmateShadows: true,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-45 text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                >
                  {b6.classmateShadowsRecovered.length >= 4
                    ? 'All 4 Peer Shadows Freed'
                    : 'Claim All 4 Peer Shadows'}
                </button>
              </div>

              <button
                type="button"
                disabled={!shadowProgress.readyToStitch || b6.eggCrackedLevel20}
                onClick={() =>
                  onDispatch({
                    type: 'STITCH_SHADOWS_AND_CRACK_EGG',
                    beatRavelthreadAmbush: true,
                  })
                }
                className="w-full py-2.5 rounded-lg bg-[#D49226] hover:bg-[#E0A136] disabled:opacity-45 text-xs font-bold text-[#141A17] cursor-pointer"
              >
                {b6.eggCrackedLevel20
                  ? 'Caustic Egg Shattered — Level 20 & Masks Awakened!'
                  : 'Stitch All 8 Shadows w/ Norn Halaka & Shatter Caustic Egg (Level 20)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 3: LEVEL-20 MASKS, COMING LATE RESCUES & THE UNFURLING */}
      {subView === 'masks-defense' && (
        <div className="space-y-5">
          {/* 10 Level-20 Mask Feats */}
          <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#F4F1E8]">
                Level-20 Masks of the Sun-Warriors (Choose for {pcName})
              </h4>
              <span className="text-xs font-mono text-[#D49226]">
                Active Mask:{' '}
                {BOOK6_MASK_FEATS.find((f) => f.id === b6.chosenMaskFeats[pcId])?.featName ??
                  'None Selected'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {BOOK6_MASK_FEATS.map((feat) => {
                const chosen = b6.chosenMaskFeats[pcId] === feat.id;
                return (
                  <div
                    key={feat.id}
                    className={`rounded-lg border p-3 flex flex-col justify-between gap-2 ${
                      chosen
                        ? 'bg-[#1E7F5C]/20 border-[#40B584]'
                        : 'bg-[#141A17] border-[#314239]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4F1E8]">
                          {feat.featName}
                        </span>
                        <span className="text-[10px] font-mono text-[#D49226]">
                          {feat.frequency}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#40B584]">{feat.warriorName}</div>
                      <p className="text-[11px] text-[#A8B5AD] leading-relaxed">{feat.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onDispatch({
                          type: 'SELECT_MASK_FEAT',
                          characterId: pcId,
                          characterName: pcName,
                          maskFeatId: feat.id,
                        })
                      }
                      className={`w-full py-1.5 rounded text-[11px] font-semibold cursor-pointer ${
                        chosen
                          ? 'bg-[#40B584] text-[#141A17]'
                          : 'bg-[#233029] hover:bg-[#2C3D34] text-[#F4F1E8]'
                      }`}
                    >
                      {chosen ? 'Attuned to Spirit Mask' : 'Attune Mask Feat'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Coming Late Timed Rescues & The Unfurling Defense */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <h4 className="text-sm font-semibold text-[#F4F1E8]">
                Coming Late · Timed Rescue Order ({b6.rescueVisitOrder.length}/3)
              </h4>
              <p className="text-xs text-[#A8B5AD]">
                Visit order matters: 1st site is On Time, 2nd is Delayed, 3rd hits Critical Delay!
              </p>
              <div className="space-y-2.5">
                {BOOK6_RESCUE_SITES.map((site) => {
                  const res = computeComingLateConsequence(b6.rescueVisitOrder, site.id);
                  return (
                    <div
                      key={site.id}
                      className="rounded-lg bg-[#141A17] border border-[#314239] p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F4F1E8]">{site.title}</span>
                        <span className="text-[11px] font-mono text-[#D49226]">{res.label}</span>
                      </div>
                      <div className="text-[11px] text-[#A8B5AD]">{res.outcome}</div>
                      {res.position === 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onDispatch({ type: 'RESOLVE_TIMED_RESCUE', siteId: site.id })
                          }
                          className="w-full py-1.5 rounded bg-[#1E7F5C] hover:bg-[#23936B] text-[11px] font-semibold text-[#F8FAF8] cursor-pointer"
                        >
                          Sprint Here Next (#{b6.rescueVisitOrder.length + 1})
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  The Unfurling · 4 Campus Zones &amp; Whistle Tower Clock
                </h4>
                <span className="text-xs font-mono text-[#D49226]">{towerStatus.label}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {BOOK6_DEFENSE_ZONES.map((zone) => {
                  const cleared = b6.defenseZonesCleared.includes(zone.id);
                  return (
                    <div
                      key={zone.id}
                      className="rounded-lg bg-[#141A17] border border-[#314239] p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F4F1E8]">
                          {zone.code} · {zone.title}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#40B584]">{zone.allyLead}</div>
                      <p className="text-[11px] text-[#A8B5AD]">{zone.threatSummary}</p>
                      <button
                        type="button"
                        disabled={cleared}
                        onClick={() =>
                          onDispatch({
                            type: 'UPDATE_UNFURLING_DEFENSE',
                            clearZoneId: zone.id,
                          })
                        }
                        className={`w-full py-1.5 rounded text-[11px] font-semibold cursor-pointer ${
                          cleared
                            ? 'bg-[#1E7F5C]/25 text-[#40B584]'
                            : 'bg-[#D49226] text-[#141A17]'
                        }`}
                      >
                        {cleared ? 'Zone Secured' : 'Mark Zone Cleared'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_UNFURLING_DEFENSE',
                      whistleTowerRoundsDelta: 1,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#233029] hover:bg-[#2C3D34] border border-[#314239] text-xs text-[#F4F1E8] cursor-pointer"
                >
                  +1 Whistle Tower Damage Round ({b6.whistleTowerDamageRounds}/12)
                </button>
                <button
                  type="button"
                  disabled={b6.alumniReinforcementsSummoned}
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_UNFURLING_DEFENSE',
                      summonAlumni: true,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-45 text-xs font-semibold text-[#F8FAF8] cursor-pointer"
                >
                  {b6.alumniReinforcementsSummoned
                    ? 'Sunbough Alumni Rallied!'
                    : 'Sound Whistle Tower Horn (Rally Alumni)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 4: SUN-CIRCLE, MIND OF THE SOVEREIGN & GRAND EPILOGUE */}
      {subView === 'finale' && (
        <div className="space-y-5">
          {/* Sun-Circle Ritual & Rejuvenation Crown */}
          <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#F4F1E8]">
                The Sun-Circle Containment Ritual (3 Assault Waves)
              </h4>
              <span className="text-xs font-mono text-[#D49226]">
                Waves {b6.circleWavesCleared}/3 · Sustains {b6.circleSustainChecks}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {([1, 2, 3] as const).map((wave) => (
                <button
                  key={wave}
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'ADVANCE_SUN_CIRCLE_RITUAL',
                      waveCleared: wave,
                      sustainCheckPassed: true,
                    })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    b6.circleWavesCleared >= wave
                      ? 'bg-[#1E7F5C]/25 text-[#40B584] border border-[#40B584]/40'
                      : 'bg-[#233029] hover:bg-[#2C3D34] text-[#F4F1E8] border border-[#314239]'
                  }`}
                >
                  {b6.circleWavesCleared >= wave ? `Wave ${wave} Cleared` : `Clear Wave ${wave}`}
                </button>
              ))}
              <button
                type="button"
                disabled={b6.rejuvenationCrownUsed}
                onClick={() =>
                  onDispatch({
                    type: 'ADVANCE_SUN_CIRCLE_RITUAL',
                    useRejuvenationCrown: true,
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-[#D49226] hover:bg-[#E0A136] disabled:opacity-45 text-xs font-semibold text-[#141A17] cursor-pointer"
              >
                {b6.rejuvenationCrownUsed
                  ? 'Rejuvenation Crown Used (Full Rest Applied)'
                  : 'Activate Experimental Rejuvenation Crown'}
              </button>
            </div>
          </div>

          {/* Mind of the Sovereign: 3 Aspects */}
          <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#D49226]" />
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Mind of the Sovereign · Three Warring Aspects
                </h4>
              </div>
              <span className="text-xs font-mono text-[#40B584]">
                {b6.sovereignMindPurged ? 'SOVEREIGN PURGED!' : `${aspectStatus.defeatedCount}/3 Defeated`}
              </span>
            </div>
            <p className="text-xs text-[#A8B5AD]">
              Use Evaluate Aspect (DC 40) to expose tradition Weaknesses 20 (Crit inflicts -2
              AC/saves). Defeating one Aspect heals every surviving rival for +100 HP!
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {BOOK6_SOVEREIGN_ASPECTS.map((aspect) => {
                const st = b6.aspects[aspect.id];
                return (
                  <div
                    key={aspect.id}
                    className={`rounded-lg border p-3.5 space-y-2 ${
                      st.defeated
                        ? 'bg-[#1E7F5C]/15 border-[#40B584]/50'
                        : 'bg-[#141A17] border-[#314239]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F4F1E8]">{aspect.name}</span>
                      <span className="text-[11px] font-mono text-[#D49226]">
                        Lv {aspect.level}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A8B5AD]">{aspect.flavor}</p>
                    <div className="text-[11px] text-[#40B584]">
                      {st.evaluated
                        ? `${aspect.keyWeakness}${st.critDebuffed ? ' · -2 AC/Saves!' : ''}`
                        : `Weakness hidden (Evaluate DC ${aspect.evaluateDc})`}
                    </div>
                    {st.rivalHealsTriggered > 0 && (
                      <div className="text-[11px] text-[#F6B4AE]">
                        Rival Fury Heals Absorbed: +{st.rivalHealsTriggered * 100} HP
                      </div>
                    )}
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={st.defeated}
                        onClick={() =>
                          onDispatch({
                            type: 'EVALUATE_OR_DEFEAT_ASPECT',
                            aspectId: aspect.id,
                            mode: 'evaluate',
                            characterName: pcName,
                            d20: rollD20(),
                            modifier: 34,
                          })
                        }
                        className="flex-1 py-1.5 rounded bg-[#233029] hover:bg-[#2C3D34] disabled:opacity-40 text-[11px] text-[#F4F1E8] cursor-pointer"
                      >
                        Evaluate (DC 40)
                      </button>
                      <button
                        type="button"
                        disabled={st.defeated}
                        onClick={() =>
                          onDispatch({
                            type: 'EVALUATE_OR_DEFEAT_ASPECT',
                            aspectId: aspect.id,
                            mode: 'defeat',
                          })
                        }
                        className="flex-1 py-1.5 rounded bg-[#D95B52] hover:bg-[#E46B62] disabled:opacity-40 text-[11px] font-semibold text-[#141A17] cursor-pointer"
                      >
                        {st.defeated ? 'Purged' : 'Defeat Aspect'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Grand Campaign Epilogue */}
          <div className="rounded-xl bg-[#1B241F] border border-[#314239] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#F4F1E8]">
                Grand Campaign Epilogue · Books 1–6 Repercussions
              </h4>
              {b6.epilogueSealed && (
                <span className="text-xs font-mono text-[#40B584]">EPILOGUE SEALED</span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {BOOK6_CAMPAIGN_REPERCUSSIONS.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-lg bg-[#141A17] border border-[#314239] p-3 space-y-1"
                >
                  <div className="text-xs font-semibold text-[#D49226]">{rep.region}</div>
                  <div className="text-[11px] text-[#A8B5AD] leading-relaxed">{rep.legacy}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#314239]">
              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8B5AD]" htmlFor="koride-judgment">
                  Council Judgment for Contrite Instructor Koride
                </label>
                <select
                  id="koride-judgment"
                  value={judgmentChoice}
                  onChange={(e) =>
                    setJudgmentChoice(e.target.value as Exclude<Book6KorideJudgment, 'undecided'>)
                  }
                  className="w-full rounded-lg bg-[#141A17] border border-[#314239] px-3 py-2 text-xs text-[#F4F1E8]"
                >
                  <option value="enforced-sabbatical">
                    Enforced Sabbatical &amp; Supervised Restitution
                  </option>
                  <option value="civic-restitution">
                    Civic Restitution Rebuilding Sunbough &amp; Kafira
                  </option>
                  <option value="compassionate-leniency">
                    Compassionate Leniency Under High Sun-Warden Oversight
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-[#A8B5AD]" htmlFor="dedicated-hall">
                  Dedicate Rebuilt Sunbough Collegium Hall
                </label>
                <input
                  id="dedicated-hall"
                  type="text"
                  value={hallNameInput}
                  onChange={(e) => setHallNameInput(e.target.value)}
                  className="w-full rounded-lg bg-[#141A17] border border-[#314239] px-3 py-2 text-xs text-[#F4F1E8]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={!b6.sovereignMindPurged}
              onClick={() =>
                onDispatch({
                  type: 'SEAL_CAMPAIGN_EPILOGUE',
                  korideJudgment: judgmentChoice,
                  namedCampusHall: hallNameInput,
                })
              }
              className="w-full py-2.5 rounded-lg bg-[#D49226] hover:bg-[#E0A136] disabled:opacity-45 text-xs font-bold text-[#141A17] cursor-pointer"
            >
              {b6.epilogueSealed
                ? `Epilogue Sealed — "${b6.namedCampusHall}" Dedicated Forever`
                : b6.sovereignMindPurged
                  ? 'Seal Grand Campaign Epilogue (Complete Canopy of a Thousand Voices)'
                  : 'Purge All 3 Aspects in Mind of the Sovereign to Seal Epilogue'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
