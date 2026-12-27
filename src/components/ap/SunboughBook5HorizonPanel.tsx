import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Dice5,
  Flame,
  Fuel,
  Plane,
  Radio,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { CharacterSheet, SkillKey } from '../../types/pf2e';
import {
  BOOK5_IOBANI_RELIC_GIFTS,
  BOOK5_PREP_TOPICS,
  BOOK5_RACE_LEGS,
  BOOK5_SELDA_DISTRICTS,
  BOOK5_SEMESTER_EVENTS,
  computeAlertReinforcementWaves,
  computeBoardingTier,
  computeFlightOutcome,
  computeIobaniGiftBonus,
  computeSeldaIntelTier,
  computeTotalPrepRp,
  computeTotalRacePoints,
  computeTotalSeldaRp,
} from '../../data/campaigns/sunbough/book5RedHorizon';
import { ALL_SUNBOUGH_BOOK5_MAPS } from '../../data/campaigns/sunbough/maps';
import type {
  Book5RedHorizonState,
  Book5SeldaResolution,
} from '../../data/campaigns/sunbough/types';

type Book5ActView = 'act1' | 'act2' | 'act3';

interface SunboughBook5HorizonPanelProps {
  b5: Book5RedHorizonState;
  displayFont: string;
  selectedPc: CharacterSheet | undefined;
  party: readonly CharacterSheet[];
  onDispatch: (action: { readonly type: string; readonly [key: string]: unknown }) => void;
}

const rollD20 = () => Math.floor(Math.random() * 20) + 1;

function skillMod(pc: CharacterSheet | undefined, skill: string): number {
  if (!pc) return 24;
  const key = skill.toLowerCase().replace(/\s+/g, '') as SkillKey;
  const direct = pc.skills[key];
  if (direct && typeof direct.modifier === 'number') return direct.modifier;
  const lore = pc.lores?.find((l) =>
    l.name.toLowerCase().includes(skill.toLowerCase()),
  );
  if (lore && typeof lore.modifier === 'number') return lore.modifier;
  return Math.max(20, pc.level + 9);
}

/** The best skill a secondary caster can lend to a divination. */
function ritualSkill(pc: CharacterSheet): { skill: string; modifier: number } {
  return (['arcana', 'nature', 'occultism', 'religion'] as const)
    .map((skill) => ({ skill, modifier: skillMod(pc, skill) }))
    .reduce((best, next) => (next.modifier > best.modifier ? next : best));
}

export const SunboughBook5HorizonPanel: React.FC<SunboughBook5HorizonPanelProps> = ({
  b5,
  displayFont,
  selectedPc,
  party,
  onDispatch,
}) => {
  const [actView, setActView] = useState<Book5ActView>('act1');
  const [airshipDraft, setAirshipDraft] = useState<string>(b5.airshipName);
  const [seminarTone, setSeminarTone] = useState<'responsible' | 'standard' | 'reckless'>('responsible');
  const [useSpeedBoost, setUseSpeedBoost] = useState<boolean>(false);
  const [useDrivingLore, setUseDrivingLore] = useState<boolean>(true);
  const [showMapGuide, setShowMapGuide] = useState<boolean>(false);

  const [ritualHelperIds, setRitualHelperIds] = useState<readonly string[]>([]);
  const possibleHelpers = party.filter((pc) => pc.id !== selectedPc?.id);

  const pcName = selectedPc?.name ?? 'Lead Lore-Speaker';
  const totalPrepRp = computeTotalPrepRp(b5);
  const iobaniGiftBonus = computeIobaniGiftBonus(b5);
  const flightOutcome = computeFlightOutcome(b5.flightPoints);
  const totalSeldaRp = computeTotalSeldaRp(b5);
  const seldaTier = computeSeldaIntelTier(totalSeldaRp);
  const totalRaceRp = computeTotalRacePoints(b5);
  const boardingPreview = computeBoardingTier(totalRaceRp);
  const alertWaves = computeAlertReinforcementWaves(
    b5.alertReinforcementMinutes,
    b5.chitinQueenFreed,
  );

  return (
    <div className="space-y-6">
      {/* Book 5 Header Telemetry Strip */}
      <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-mono text-[#D96B43]">
            Book 5 · Doorway to the Red Horizon (Levels 15–18 · Sessions 16–19)
          </div>
          <h3
            className="text-lg font-semibold text-[#F4F1E8]"
            style={{ fontFamily: displayFont }}
          >
            Red Horizon Expedition Board — Semester, Crimson Gate, Akitra &amp; Airship
          </h3>
          <p className="text-xs text-[#A8B5AD] leading-relaxed">
            Track Preparatory Research, all nine Sunbough faculty semester commissions, Airship Maiden Flight &amp; Pranksters Seminar scores, Warder-Chief Mponda’s diplomacy &amp; Ten-Warriors relic gifts, Cathedral soul-page status, Akitra’s Hall of Clarity &amp; Selda 3-district intel, the four-leg Sand-Skimmer pursuit, and The Mandibles of Ruin High Alert clock.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs font-mono tabular-nums text-[#C7D1CB]">
            <span>
              Prep RP <strong className="text-[#D49226]">{totalPrepRp}/6</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Events <strong className="text-[#40B584]">{b5.semesterEventsCompleted.length}/9</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Iobani <strong className="text-[#F4F1E8]">{b5.iobaniAttitude}</strong> (+{iobaniGiftBonus})
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Selda Intel <strong className="text-[#D96B43]">{totalSeldaRp}/15</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Fuel <strong className={b5.fuelDaysRemaining <= 3 ? 'text-[#E05252]' : 'text-[#D49226]'}>{b5.fuelDaysRemaining}/14d</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Alert{' '}
              <strong className={b5.highAlertActive && !b5.chitinQueenFreed ? 'text-[#E05252]' : 'text-[#40B584]'}>
                {b5.chitinQueenFreed ? 'Queen Freed' : b5.highAlertActive ? 'HIGH ALERT' : 'Stealth'}
              </strong>
            </span>
          </div>
        </div>

        {/* Clean 3-Act Segmented Workspace Switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#141A17] border border-[#314239] shrink-0">
          {(
            [
              { id: 'act1', label: 'Act I · Semester & Gate', icon: Compass },
              { id: 'act2', label: 'Act II · Clarity & Selda', icon: Radio },
              { id: 'act3', label: 'Act III · Race & Airship', icon: Flame },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = actView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActView(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#233029] text-[#F4F1E8] border border-[#D96B43]/70'
                    : 'text-[#A8B5AD] hover:text-[#F4F1E8] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── ACT I: FACULTY SEMESTER, IOBANI DIPLOMACY & CATHEDRAL ─────────── */}
      {actView === 'act1' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Preparatory Research + 9 Faculty Events */}
          <div className="lg:col-span-7 space-y-5">
            {/* Preparatory Research */}
            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Tree-Stump Preparatory Research (3 Topics · 30 XP Each)
                </h4>
                <button
                  type="button"
                  disabled={b5.drivingLoreRetrained}
                  onClick={() =>
                    onDispatch({
                      type: 'RETRAIN_DRIVING_LORE',
                      characterName: pcName,
                    })
                  }
                  className="px-3 py-1.5 rounded-md border border-[#314239] bg-[#141A17] hover:border-[#D49226] disabled:opacity-50 text-xs font-medium text-[#D49226] cursor-pointer whitespace-nowrap"
                >
                  {b5.drivingLoreRetrained
                    ? 'Driving Lore Retrained (Free)'
                    : 'Free Driving Lore Retraining'}
                </button>
              </div>
              <div className="divide-y divide-[#314239]/70">
                {BOOK5_PREP_TOPICS.map((topic) => {
                  const rp = b5.prepResearch[topic.id];
                  const mastered = rp >= topic.maxRp;
                  return (
                    <div key={topic.id} className="py-3 first:pt-1 last:pb-0 flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#F4F1E8]">{topic.title}</span>
                          <span className={`font-mono tabular-nums ${mastered ? 'text-[#40B584]' : 'text-[#D49226]'}`}>
                            {rp}/{topic.maxRp} RP
                          </span>
                        </div>
                        <p className="text-[11px] text-[#A8B5AD] leading-relaxed">
                          {rp >= 2 ? topic.tier2Unlock : rp === 1 ? topic.tier1Unlock : topic.summary}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={mastered}
                          onClick={() =>
                            onDispatch({
                              type: 'LOG_PREP_RESEARCH',
                              topicId: topic.id,
                              characterName: pcName,
                              skill: topic.skills[0],
                              d20: rollD20(),
                              modifier: skillMod(selectedPc, topic.skills[0]),
                              useLoreDc: true,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#233029] hover:bg-[#2C3D34] disabled:opacity-40 border border-[#314239] text-xs font-mono tabular-nums text-[#F4F1E8] cursor-pointer whitespace-nowrap"
                        >
                          <Dice5 className="w-3.5 h-3.5 text-[#D49226]" />
                          Lore DC {topic.loreDc}
                        </button>
                        <button
                          type="button"
                          disabled={mastered}
                          onClick={() =>
                            onDispatch({
                              type: 'LOG_PREP_RESEARCH',
                              topicId: topic.id,
                              characterName: pcName,
                              skill: topic.skills[2],
                              d20: rollD20(),
                              modifier: skillMod(selectedPc, topic.skills[2]),
                              useLoreDc: false,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-md bg-[#141A17] hover:border-[#40B584] disabled:opacity-40 border border-[#314239] text-xs font-mono tabular-nums text-[#A8B5AD] cursor-pointer whitespace-nowrap"
                        >
                          DC {topic.standardDc}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 9 Faculty Semester Events Checklist */}
            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Nine Faculty Semester Events
                </h4>
                <span className="text-xs font-mono tabular-nums text-[#40B584]">
                  {b5.semesterEventsCompleted.length}/9 Complete
                </span>
              </div>
              <div className="divide-y divide-[#314239]/60">
                {BOOK5_SEMESTER_EVENTS.map((ev) => {
                  const done = b5.semesterEventsCompleted.includes(ev.id);
                  return (
                    <div key={ev.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
                          <span className={`font-semibold ${done ? 'text-[#40B584]' : 'text-[#F4F1E8]'}`}>
                            {ev.title}
                          </span>
                          <span className="text-[#A8B5AD]">· {ev.faculty}</span>
                          <span className="font-mono tabular-nums text-[#D49226]">+{ev.xpReward} XP</span>
                        </div>
                        <p className="text-[11px] text-[#A8B5AD]">{ev.rewardNote}</p>
                      </div>
                      <button
                        type="button"
                        disabled={done}
                        onClick={() =>
                          onDispatch({
                            type: 'COMPLETE_SEMESTER_EVENT',
                            eventId: ev.id,
                          })
                        }
                        className={`px-2.5 py-1 rounded-md text-xs font-medium shrink-0 cursor-pointer whitespace-nowrap border ${
                          done
                            ? 'bg-[#141A17] border-[#40B584]/50 text-[#40B584]'
                            : 'bg-[#233029] hover:border-[#D49226] border-[#314239] text-[#F4F1E8]'
                        }`}
                      >
                        {done ? 'Logged' : 'Complete'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Airship Trial, Pranksters Seminar, Iobani Diplomacy & Cathedral */}
          <div className="lg:col-span-5 space-y-5">
            {/* Airship Maiden Flight & Pranksters Seminar */}
            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#F4F1E8] inline-flex items-center gap-1.5">
                    <Plane className="w-4 h-4 text-[#D49226]" />
                    First Flight Trial ({b5.flightPoints} FP · Phase {b5.flightPhasesCompleted}/3)
                  </h4>
                  <span className="text-xs font-mono text-[#A8B5AD]">{b5.airshipName}</span>
                </div>
                <p className="text-[11px] text-[#A8B5AD]">{flightOutcome.label}</p>
                <div className="flex flex-wrap gap-2">
                  {([1, 2, 3] as const).map((phase) => (
                    <button
                      key={phase}
                      type="button"
                      onClick={() =>
                        onDispatch({
                          type: 'RUN_FLIGHT_PHASE',
                          phase,
                          characterName: pcName,
                          d20: rollD20(),
                          modifier: skillMod(selectedPc, 'crafting'),
                        })
                      }
                      className="px-2.5 py-1.5 rounded-md bg-[#233029] hover:border-[#D49226] border border-[#314239] text-xs font-mono text-[#F4F1E8] cursor-pointer"
                    >
                      Phase {phase}: {phase === 1 ? 'Takeoff' : phase === 2 ? 'Flight' : 'Landing'}
                    </button>
                  ))}
                </div>
                {b5.flightPoints >= 11 && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={airshipDraft}
                      onChange={(e) => setAirshipDraft(e.target.value)}
                      placeholder="Name the prototype airship..."
                      className="flex-1 min-w-0 rounded-md bg-[#141A17] border border-[#314239] px-2.5 py-1.5 text-xs text-[#F4F1E8]"
                    />
                    <button
                      type="button"
                      onClick={() => onDispatch({ type: 'NAME_AIRSHIP', name: airshipDraft })}
                      className="px-3 py-1.5 rounded-md bg-[#D49226] text-[#141A17] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Christen
                    </button>
                  </div>
                )}
              </div>

              <div className="border-t border-[#314239]/70 pt-3 space-y-2">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F4F1E8]">Pranksters Seminar &amp; Prism Ritual</span>
                  <span className="font-mono tabular-nums text-[#40B584]">
                    LP {b5.seminarLessonPoints}/3 · Prism {b5.prismRitualPoints}/3
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={seminarTone}
                    onChange={(e) =>
                      setSeminarTone(e.target.value as 'responsible' | 'standard' | 'reckless')
                    }
                    className="rounded-md bg-[#141A17] border border-[#314239] px-2 py-1.5 text-xs text-[#F4F1E8]"
                  >
                    <option value="responsible">Responsible (DC 34)</option>
                    <option value="standard">Standard (DC 36)</option>
                    <option value="reckless">Reckless (DC 38)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'RUN_SEMINAR_CHECK',
                        characterName: pcName,
                        tone: seminarTone,
                        d20: rollD20(),
                        modifier: skillMod(selectedPc, 'diplomacy'),
                      })
                    }
                    className="px-2.5 py-1.5 rounded-md bg-[#233029] hover:border-[#40B584] border border-[#314239] text-xs text-[#F4F1E8] cursor-pointer"
                  >
                    Roll Seminar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'RUN_PRISM_RITUAL',
                        characterName: pcName,
                        useLoreDc: false,
                        d20: rollD20(),
                        modifier: skillMod(selectedPc, 'arcana'),
                        secondaryCasters: possibleHelpers
                          .filter((pc) => ritualHelperIds.includes(pc.id))
                          .map((pc) => ({ casterId: pc.id, casterName: pc.name, d20: rollD20(), ...ritualSkill(pc) })),
                      })
                    }
                    className="px-2.5 py-1.5 rounded-md bg-[#141A17] hover:border-[#D96B43] border border-[#314239] text-xs text-[#F4F1E8] cursor-pointer"
                  >
                    Prism Ritual (DC 34)
                  </button>
                </div>
                {possibleHelpers.length > 0 && (
                  <fieldset className="text-xs text-[#C7D1CB] space-y-1">
                    <legend className="text-[#A8B5AD]">
                      Secondary casters roll first: a critical success adds +2, a failure costs –4.
                    </legend>
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {possibleHelpers.map((pc) => {
                        const best = ritualSkill(pc);
                        return (
                          <label key={pc.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ritualHelperIds.includes(pc.id)}
                              onChange={(e) => {
                                const { checked } = e.target;
                                setRitualHelperIds((ids) => (checked ? [...ids, pc.id] : ids.filter((id) => id !== pc.id)));
                              }}
                            />
                            {pc.name} ({best.skill} +{best.modifier})
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
              </div>
            </div>

            {/* Iobani Wardens Diplomacy & Relic Gifts */}
            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Warder-Chief Mponda &amp; Iobani Relic Gifts
                </h4>
                <span className="text-xs font-mono tabular-nums text-[#D49226]">
                  {b5.iobaniAttitude} (+{iobaniGiftBonus} Gifts)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BOOK5_IOBANI_RELIC_GIFTS.map((gift) => {
                  const presented = b5.iobaniRelicGifts.includes(gift.id);
                  return (
                    <button
                      key={gift.id}
                      type="button"
                      disabled={presented}
                      onClick={() =>
                        onDispatch({ type: 'PRESENT_IOBANI_GIFT', giftId: gift.id })
                      }
                      className={`text-left rounded-md border p-2.5 text-xs transition-colors cursor-pointer ${
                        presented
                          ? 'bg-[#141A17] border-[#40B584]/60 text-[#40B584]'
                          : 'bg-[#141A17] border-[#314239] hover:border-[#D49226] text-[#F4F1E8]'
                      }`}
                    >
                      <div className="font-semibold">{gift.name}</div>
                      <div className="text-[11px] text-[#A8B5AD]">
                        {presented ? 'Presented (+2 active)' : `+${gift.bonus} · ${gift.source}`}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#A8B5AD]">
                  {b5.korideTheftRevealed
                    ? 'Koride’s theft of the Caustic Egg confirmed!'
                    : 'Reach Friendly (DC 37) to unlock Crimson Plaza & Koride truth.'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'NEGOTIATE_IOBANI',
                      characterName: pcName,
                      d20: rollD20(),
                      modifier: skillMod(selectedPc, 'diplomacy'),
                    })
                  }
                  className="px-3 py-1.5 rounded-md bg-[#D49226] hover:bg-[#E0A136] text-xs font-semibold text-[#141A17] cursor-pointer whitespace-nowrap"
                >
                  Parley DC 37 (+{iobaniGiftBonus})
                </button>
              </div>
            </div>

            {/* Cathedral of the Hollow & Crimson Gate Ritual */}
            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Cathedral of the Hollow &amp; Crimson Gate
                </h4>
                <span className="text-xs font-mono text-[#40B584]">
                  {b5.gateOpened ? 'Gate Open' : b5.cathedralCleared ? 'Cleansed' : 'In Progress'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_CATHEDRAL_PROGRESS',
                      dwandorDefeated: true,
                    })
                  }
                  className={`px-2.5 py-1.5 rounded-md border text-xs cursor-pointer ${
                    b5.dwandorDefeated
                      ? 'border-[#40B584] text-[#40B584] bg-[#141A17]'
                      : 'border-[#314239] text-[#F4F1E8] bg-[#233029]'
                  }`}
                >
                  {b5.dwandorDefeated ? 'Dwandor Slain' : 'Mark Dwandor Slain'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_CATHEDRAL_PROGRESS',
                      dwandorDefeated: true,
                      dwandorSoulPageDestroyed: true,
                    })
                  }
                  className={`px-2.5 py-1.5 rounded-md border text-xs cursor-pointer ${
                    b5.dwandorSoulPageDestroyed
                      ? 'border-[#40B584] text-[#40B584] bg-[#141A17]'
                      : 'border-[#E05252]/70 text-[#F4F1E8] bg-[#233029]'
                  }`}
                >
                  {b5.dwandorSoulPageDestroyed ? 'Soul-Page Burned (+80 XP)' : 'Burn Grimoire Soul-Page'}
                </button>
                <button
                  type="button"
                  disabled={b5.gateOpened}
                  onClick={() =>
                    onDispatch({
                      type: 'OPEN_CRIMSON_GATE',
                      characterName: pcName,
                      d20: rollD20(),
                      modifier: skillMod(selectedPc, 'arcana'),
                    })
                  }
                  className="px-3 py-1.5 rounded-md bg-[#1E7F5C] hover:bg-[#23936B] disabled:opacity-50 text-xs font-semibold text-[#F8FAF8] cursor-pointer whitespace-nowrap"
                >
                  {b5.gateOpened ? 'Akitra Reached' : 'Cast Rite of the Crimson Gate (DC 40)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── ACT II: AKITRA ENVIRONMENT, HALL OF CLARITY & SELDA FEUD ──────── */}
      {actView === 'act2' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Akitra Rules & Hall of Clarity Sectors */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-lg bg-[#1B241F] border border-[#D96B43]/50 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Akitra (The Red Horizon) Environment
                </h4>
                <span className="text-xs font-mono text-[#D96B43]">
                  {b5.akitraAcclimated ? 'Acclimated' : 'Active'}
                </span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#C7D1CB]">
                <li>
                  <strong className="text-[#F4F1E8]">One-Third Gravity:</strong> Triple jump distance &amp; thrown range, +5 Bulk limit, and half falling damage.
                </li>
                <li>
                  <strong className="text-[#F4F1E8]">Thin Atmosphere:</strong> Fatigued after 1 hour (24 hours if Master Athletics; immune if Legendary).
                </li>
                <li>
                  <strong className="text-[#F4F1E8]">Red-Sand Cold:</strong> Mild-to-severe chill across nocturnal desert mesas; pack winter cloaks or Endure Elements.
                </li>
              </ul>
            </div>

            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Hall of Clarity Overward Sectors
                </h4>
                <span className="text-xs font-mono tabular-nums text-[#40B584]">
                  {b5.clarityWardsCleared}/4 Cleared
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'b2-bythos', label: 'B2 · Bythos Aeons' },
                    { id: 'b3-hatred', label: 'B3 · Hatred Stalker' },
                    { id: 'b5-maruts', label: 'B5 · Marut Wardens' },
                    { id: 'b6-ravager', label: 'B6 · Time-Ravager' },
                  ] as const
                ).map((sec, idx) => {
                  const done = b5.clarityWardsCleared > idx;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      disabled={done}
                      onClick={() =>
                        onDispatch({
                          type: 'CLEAR_CLARITY_WARD',
                          sector: sec.id,
                          echoesFreed: idx >= 2,
                        })
                      }
                      className={`p-2.5 rounded-md border text-left text-xs cursor-pointer ${
                        done
                          ? 'bg-[#141A17] border-[#40B584]/60 text-[#40B584]'
                          : 'bg-[#233029] hover:border-[#D49226] border-[#314239] text-[#F4F1E8]'
                      }`}
                    >
                      {sec.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#A8B5AD]">
                {b5.echoesFreed
                  ? 'An End to Echoes freed (+120 XP) — Greater Choker of Elocution & Akitran translation stones active!'
                  : 'Clear the Hall sectors to liberate elder Mind-Sage An End to Echoes and learn the First Sun-Mage’s trail.'}
              </p>
            </div>
          </div>

          {/* Right Column: Selda 3-District Research & Crime Feud */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Selda Three-District Intelligence Board (0–15 RP)
                </h4>
                <span className="text-xs font-mono tabular-nums text-[#D96B43]">
                  {totalSeldaRp}/15 RP · Tier {seldaTier.tier}/5
                </span>
              </div>
              <div className="rounded-md bg-[#141A17] border border-[#314239] px-3 py-2 text-xs text-[#F4F1E8]">
                {seldaTier.label}
              </div>
              <div className="divide-y divide-[#314239]/60">
                {BOOK5_SELDA_DISTRICTS.map((dist) => {
                  const cur = b5.seldaResearch[dist.id];
                  const maxed = cur >= dist.maxRp;
                  return (
                    <div key={dist.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#F4F1E8]">{dist.title}</span>
                          <span className={`font-mono tabular-nums ${maxed ? 'text-[#40B584]' : 'text-[#D49226]'}`}>
                            {cur}/{dist.maxRp} RP
                          </span>
                        </div>
                        <p className="text-[11px] text-[#A8B5AD]">{dist.summary}</p>
                      </div>
                      <button
                        type="button"
                        disabled={maxed}
                        onClick={() =>
                          onDispatch({
                            type: 'RESEARCH_SELDA_DISTRICT',
                            districtId: dist.id,
                            characterName: pcName,
                            skill: dist.skills[0],
                            d20: rollD20(),
                            modifier: skillMod(selectedPc, dist.skills[0]),
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#233029] hover:border-[#D96B43] disabled:opacity-40 border border-[#314239] text-xs font-mono tabular-nums text-[#F4F1E8] cursor-pointer whitespace-nowrap"
                      >
                        <Dice5 className="w-3.5 h-3.5 text-[#D96B43]" />
                        DC {dist.dc}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8]">
                  Selda Underworld Feud &amp; Sand-Skimmer Fleet
                </h4>
                <span className="text-xs font-mono tabular-nums text-[#40B584]">
                  {b5.sandSkimmersOwned}/4 Sand-Skimmers
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      id: 'skartik',
                      title: 'Route A · Boss Skartik',
                      desc: 'Assault Tan-Takna’s Ridge Camp & turrets for Skartik’s skimmers.',
                    },
                    {
                      id: 'tan-takna',
                      title: 'Route B · Sniper Tan-Takna',
                      desc: 'Raid Skartik’s Cantina & Garage (C1–C6) with Tan-Takna.',
                    },
                    {
                      id: 'truce',
                      title: 'Route C · Broker Truce',
                      desc: 'Diplomatic split/loan: 4 Sand-Skimmers + 120 XP stealth bonus!',
                    },
                  ] as const satisfies readonly {
                    id: Exclude<Book5SeldaResolution, 'unresolved'>;
                    title: string;
                    desc: string;
                  }[]
                ).map((opt) => {
                  const active = b5.seldaResolution === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onDispatch({
                          type: 'RESOLVE_SELDA_FEUD',
                          resolution: opt.id,
                          sandSkimmers: 4,
                        })
                      }
                      className={`text-left rounded-md border p-3 space-y-1 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#233029] border-[#40B584]'
                          : 'bg-[#141A17] border-[#314239] hover:border-[#D49226]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#F4F1E8]">{opt.title}</div>
                      <p className="text-[11px] text-[#A8B5AD] leading-relaxed">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── ACT III: 4-LEG SAND-SKIMMER RACE & THE MANDIBLES OF RUIN ──────── */}
      {actView === 'act3' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: 4-Leg Sand-Skimmer Pursuit Console */}
          <div className="lg:col-span-6 space-y-4 rounded-lg bg-[#1B241F] border border-[#314239] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#F4F1E8] inline-flex items-center gap-1.5">
                <Fuel className="w-4 h-4 text-[#D96B43]" />
                Four-Leg Sand-Skimmer Pursuit
              </h4>
              <span className="text-xs font-mono tabular-nums text-[#D49226]">
                Fuel {b5.fuelDaysRemaining}/14d · {totalRaceRp}/32 RP
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#C7D1CB]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useSpeedBoost}
                  onChange={(e) => setUseSpeedBoost(e.target.checked)}
                />
                <span>Speed Boost (−1 Fuel Day, +2 Check)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useDrivingLore}
                  onChange={(e) => setUseDrivingLore(e.target.checked)}
                />
                <span>Driving Lore (DC 30)</span>
              </label>
            </div>

            <div className="divide-y divide-[#314239]/60">
              {BOOK5_RACE_LEGS.map((leg) => {
                const rec = b5.raceLegs[leg.id];
                const activeDc = useDrivingLore ? leg.drivingDc : leg.regionalDc;
                return (
                  <div key={leg.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[#F4F1E8]">{leg.title}</span>
                        {rec.completed && (
                          <span className={`font-mono tabular-nums ${rec.combatBypassed ? 'text-[#40B584]' : 'text-[#D96B43]'}`}>
                            {rec.racingPoints} RP · {rec.daysSpent}d · {rec.combatBypassed ? 'Bypassed!' : 'Ambush'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#A8B5AD]">
                        {leg.summary} Threat: {leg.ambushLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onDispatch({
                          type: 'RUN_RACE_LEG',
                          legId: leg.id,
                          characterName: pcName,
                          skill: useDrivingLore ? 'Driving Lore' : leg.regionalSkills[0],
                          d20: rollD20(),
                          modifier: skillMod(selectedPc, useDrivingLore ? 'crafting' : leg.regionalSkills[0]),
                          useSpeedBoost,
                          useDrivingLoreDc: useDrivingLore,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#233029] hover:border-[#D96B43] border border-[#314239] text-xs font-mono tabular-nums text-[#F4F1E8] cursor-pointer whitespace-nowrap"
                    >
                      <Dice5 className="w-3.5 h-3.5 text-[#D96B43]" />
                      Run DC {activeDc}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="rounded-md bg-[#141A17] border border-[#314239] p-3 text-xs text-[#F4F1E8]">
              <div className="font-mono text-[#D49226] mb-0.5">Projected Boarding Tier</div>
              <div>{boardingPreview.label}</div>
            </div>
          </div>

          {/* Right Column: The Mandibles of Ruin Command Board */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1E8] inline-flex items-center gap-1.5">
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      b5.highAlertActive && !b5.chitinQueenFreed
                        ? 'text-[#E05252]'
                        : 'text-[#40B584]'
                    }`}
                  />
                  The Mandibles of Ruin — High Alert &amp; Hive Clock
                </h4>
                <span className="text-xs font-mono tabular-nums text-[#C7D1CB]">
                  {b5.alertReinforcementMinutes} min elapsed
                </span>
              </div>
              <div className="rounded-md bg-[#141A17] border border-[#314239] p-3 text-xs text-[#F4F1E8]">
                {alertWaves.statusLabel}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_AIRSHIP_STATE',
                      highAlertActive: !b5.highAlertActive,
                    })
                  }
                  className="px-3 py-1.5 rounded-md border border-[#314239] bg-[#233029] hover:border-[#E05252] text-xs font-medium text-[#F4F1E8] cursor-pointer"
                >
                  {b5.highAlertActive ? 'Stand Down Alert' : 'Trigger High Alert'}
                </button>
                <button
                  type="button"
                  disabled={b5.chitinQueenFreed}
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_AIRSHIP_STATE',
                      highAlertActive: true,
                      advanceAlertMinutes: 30,
                    })
                  }
                  className="px-3 py-1.5 rounded-md border border-[#E05252]/60 bg-[#141A17] hover:bg-[#233029] disabled:opacity-40 text-xs font-mono text-[#F6B4AE] cursor-pointer"
                >
                  +30 Min (+3 Mageslayers)
                </button>
              </div>
            </div>

            <div className="rounded-lg bg-[#1B241F] border border-[#314239] p-4 space-y-3">
              <h4 className="text-sm font-semibold text-[#F4F1E8] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#40B584]" />
                Lower Deck Objectives (D4–D8 Finale)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_AIRSHIP_STATE',
                      labSabotageDiscovered: true,
                    })
                  }
                  className={`p-3 rounded-md border text-left text-xs cursor-pointer ${
                    b5.labSabotageDiscovered
                      ? 'bg-[#141A17] border-[#40B584] text-[#40B584]'
                      : 'bg-[#233029] border-[#314239] text-[#F4F1E8]'
                  }`}
                >
                  <div className="font-semibold">D4 · Sabotage Schematics</div>
                  <div className="text-[11px] text-[#A8B5AD]">Proof of insider Soulshredder sabotage</div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_AIRSHIP_STATE',
                      rejuvenationPodsUsed: true,
                    })
                  }
                  className={`p-3 rounded-md border text-left text-xs cursor-pointer ${
                    b5.rejuvenationPodsUsed
                      ? 'bg-[#141A17] border-[#40B584] text-[#40B584]'
                      : 'bg-[#233029] border-[#314239] text-[#F4F1E8]'
                  }`}
                >
                  <div className="font-semibold">D5 · Rejuvenation Pods</div>
                  <div className="text-[11px] text-[#A8B5AD]">Full night’s rest in 10 minutes (1/mo)</div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_AIRSHIP_STATE',
                      firstSunMagePact: true,
                    })
                  }
                  className={`p-3 rounded-md border text-left text-xs cursor-pointer ${
                    b5.firstSunMagePact
                      ? 'bg-[#141A17] border-[#40B584] text-[#40B584]'
                      : 'bg-[#233029] border-[#D49226]/70 text-[#F4F1E8]'
                  }`}
                >
                  <div className="font-semibold">D6 · First Sun-Mage Pact</div>
                  <div className="text-[11px] text-[#A8B5AD]">D8 Ward collapse + lethal-hit deflection</div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_AIRSHIP_STATE',
                      chitinQueenFreed: true,
                    })
                  }
                  className={`p-3 rounded-md border text-left text-xs cursor-pointer ${
                    b5.chitinQueenFreed
                      ? 'bg-[#141A17] border-[#40B584] text-[#40B584]'
                      : 'bg-[#233029] border-[#D96B43]/70 text-[#F4F1E8]'
                  }`}
                >
                  <div className="font-semibold">D7 · Free Chitin Queen (+120 XP)</div>
                  <div className="text-[11px] text-[#A8B5AD]">Halts High Alert + Sickens enemy hive</div>
                </button>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#A8B5AD]">
                  Tip: Finish the Sovereign’s Discorporate swarm with area damage at 0 HP!
                </span>
                <button
                  type="button"
                  disabled={b5.sovereignDefeated && b5.returnedToSunbough}
                  onClick={() =>
                    onDispatch({
                      type: 'UPDATE_AIRSHIP_STATE',
                      sovereignDefeated: true,
                      returnedToSunbough: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#D49226] hover:bg-[#E0A136] disabled:opacity-50 text-xs font-semibold text-[#141A17] cursor-pointer whitespace-nowrap"
                >
                  {b5.sovereignDefeated ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Book 5 Cleared · Horizon Wardens!</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Vanquish Sovereign &amp; Return Home</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Book 5 Custom Gridless Battlemap Scale Reference Toggle */}
      <div className="rounded-lg bg-[#1B241F] border border-[#314239] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMapGuide((prev) => !prev)}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-medium text-[#C7D1CB] hover:bg-[#233029]/60 cursor-pointer"
        >
          <span>
            Book 5 Custom Gridless Battlemaps ({ALL_SUNBOUGH_BOOK5_MAPS.length} maps · 5-ft scale)
          </span>
          <span className="font-mono text-[#D49226]">
            {showMapGuide ? 'Hide Map Atlas' : 'Show Map Atlas'}
          </span>
        </button>
        {showMapGuide && (
          <div className="border-t border-[#314239] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141A17] text-[#A8B5AD] font-mono">
                <tr>
                  <th className="px-3 py-2 font-medium">Battlemap</th>
                  <th className="px-3 py-2 font-medium">5-ft Grid</th>
                  <th className="px-3 py-2 font-medium">Scale Conversion</th>
                  <th className="px-3 py-2 font-medium">Active Asset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#314239]/60 text-[#C7D1CB]">
                {ALL_SUNBOUGH_BOOK5_MAPS.map((m) => (
                  <tr key={m.id} className="hover:bg-[#233029]/40">
                    <td className="px-3 py-2 font-medium text-[#F4F1E8]">{m.label}</td>
                    <td className="px-3 py-2 font-mono tabular-nums text-[#D49226]">
                      {m.gridWidth}×{m.gridHeight}
                    </td>
                    <td className="px-3 py-2 text-[11px]">{m.originalGrid}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-[#40B584]">
                      {m.url.split('/').pop()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
