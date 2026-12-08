import React, { useState } from 'react';
import { Award, BookOpen, CheckCircle2, Layers, Plus, ScrollText, Sparkles } from 'lucide-react';
import type { AttributeKey, CharacterSheet, ProficiencyRank } from '../types/pf2e';
import { addLevelChoiceNote, resolveDisplayBuildRecord } from '../lib/characterBuildRecord';
import { ALL_SKILLS, formatMod, profRankLabel } from '../lib/pf2eRules';

interface RosterBuildHistoryPanelProps {
  selected: CharacterSheet;
  onUpdateCharacter: (char: CharacterSheet) => void;
}

const ATTR_ORDER: readonly AttributeKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SKILL_LABELS = new Map(ALL_SKILLS.map((s) => [s.key, s.label]));

function formatAttrList(attrs: readonly AttributeKey[] | undefined): string {
  if (!attrs || attrs.length === 0) return 'None';
  return attrs.map((a) => `+${a.toUpperCase()}`).join(', ');
}

function formatFlawList(attrs: readonly AttributeKey[] | undefined): string {
  if (!attrs || attrs.length === 0) return 'None';
  return attrs.map((a) => `-${a.toUpperCase()}`).join(', ');
}

function rankName(rank: ProficiencyRank): string {
  return ({ 0: 'Untrained', 2: 'Trained', 4: 'Expert', 6: 'Master', 8: 'Legendary' })[rank] ?? 'Trained';
}

export const RosterBuildHistoryPanel: React.FC<RosterBuildHistoryPanelProps> = ({
  selected,
  onUpdateCharacter,
}) => {
  const { creation, levels, isReconstructed } = resolveDisplayBuildRecord(selected);
  const [noteLevel, setNoteLevel] = useState<number | null>(null);
  const [noteText, setNoteText] = useState('');

  const handleSaveNote = (level: number) => {
    if (!noteText.trim()) return;
    onUpdateCharacter(addLevelChoiceNote(selected, level, noteText));
    setNoteText('');
    setNoteLevel(null);
  };

  const hasBoostDetails =
    creation.attributeBoosts.ancestryFixed.length > 0 ||
    creation.attributeBoosts.ancestryFree.length > 0 ||
    creation.attributeBoosts.backgroundFixed.length > 0 ||
    creation.attributeBoosts.backgroundFree.length > 0 ||
    creation.attributeBoosts.initialFree.length > 0;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-[#D4A24C]" />
          <div>
            <div className="font-semibold text-[#F3F4F6]">Complete Build &amp; Leveling Ledger</div>
            <div className="text-[#9CA3AF]">
              Tracks exact Level 1 character creation choices and every advancement decision through Level {selected.level}.
            </div>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold border ${
            isReconstructed
              ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              : 'bg-[#62C38E]/15 text-[#62C38E] border-[#62C38E]/30'
          }`}
        >
          <CheckCircle2 className="w-3 h-3" />
          {isReconstructed ? 'Reconstructed from Sheet' : `Recorded (${creation.source})`}
        </span>
      </div>

      {/* Level 1 Creation Record */}
      <section className="rounded-xl bg-[#11141B] border border-white/10 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#E5B85C]">
            <Award className="w-3.5 h-3.5" />
            <span>Character Creation Choices</span>
          </div>
          <span className="text-[11px] text-[#9CA3AF]">
            Key Ability: <strong className="text-[#F3F4F6] uppercase">{creation.keyAbility}</strong>
          </span>
        </div>

        {/* Core Identity Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">Ancestry &amp; Heritage</div>
            <div className="font-semibold text-[#F3F4F6] mt-0.5">{creation.ancestry}</div>
            <div className="text-[11px] text-[#B4BAC6]">{creation.heritage}</div>
          </div>
          <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">Background</div>
            <div className="font-semibold text-[#F3F4F6] mt-0.5">{creation.background}</div>
            <div className="text-[11px] text-[#B4BAC6]">
              {creation.startingLores[0] ?? 'Background Lore'}
            </div>
          </div>
          <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">Class &amp; Subclass</div>
            <div className="font-semibold text-[#F3F4F6] mt-0.5">{creation.className}</div>
            <div className="text-[11px] text-[#B4BAC6]">{creation.subclass || 'Standard Class'}</div>
          </div>
          <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">Current Totals</div>
            <div className="font-mono text-[#E5B85C] mt-0.5 tabular-nums">
              Lvl {selected.level} · HP {selected.maxHp} · DC {selected.classDC}
            </div>
            <div className="text-[11px] text-[#B4BAC6]">Speed {selected.speedFt} ft · {selected.vision}</div>
          </div>
        </div>

        {/* Attribute Boost Ledger */}
        <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Attribute Modifiers &amp; Boost Provenance
            </span>
            <div className="flex flex-wrap gap-1.5 font-mono text-[11px] tabular-nums">
              {ATTR_ORDER.map((attr) => (
                <span
                  key={attr}
                  className={`px-2 py-0.5 rounded border ${
                    attr === selected.keyAbility
                      ? 'bg-[#D4A24C]/15 border-[#D4A24C]/50 text-[#E5B85C] font-semibold'
                      : 'bg-[#11141B] border-white/10 text-[#F3F4F6]'
                  }`}
                >
                  {attr.toUpperCase()} {formatMod(selected.attributes[attr] ?? 0)}
                </span>
              ))}
            </div>
          </div>

          {hasBoostDetails ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs pt-1">
              <div className="rounded bg-[#11141B] px-2.5 py-1.5 border border-white/5">
                <div className="text-[10px] uppercase text-[#9CA3AF]">
                  Ancestry {creation.attributeBoosts.useAlternateAncestryBoosts ? '(Alternate 2 Free)' : ''}
                </div>
                <div className="text-[#F3F4F6] font-mono mt-0.5">
                  {formatAttrList([
                    ...creation.attributeBoosts.ancestryFixed,
                    ...creation.attributeBoosts.ancestryFree,
                  ])}
                </div>
                {creation.attributeBoosts.ancestryFlaws.length > 0 && (
                  <div className="text-[11px] text-rose-300 font-mono">
                    Flaw: {formatFlawList(creation.attributeBoosts.ancestryFlaws)}
                  </div>
                )}
              </div>
              <div className="rounded bg-[#11141B] px-2.5 py-1.5 border border-white/5">
                <div className="text-[10px] uppercase text-[#9CA3AF]">Background</div>
                <div className="text-[#F3F4F6] font-mono mt-0.5">
                  {formatAttrList([
                    ...creation.attributeBoosts.backgroundFixed,
                    ...creation.attributeBoosts.backgroundFree,
                  ])}
                </div>
              </div>
              <div className="rounded bg-[#11141B] px-2.5 py-1.5 border border-white/5">
                <div className="text-[10px] uppercase text-[#9CA3AF]">Class Key Boost</div>
                <div className="text-[#E5B85C] font-mono mt-0.5">
                  +{creation.attributeBoosts.classKey.toUpperCase()}
                </div>
              </div>
              <div className="rounded bg-[#11141B] px-2.5 py-1.5 border border-white/5">
                <div className="text-[10px] uppercase text-[#9CA3AF]">Level 1 Free Boosts (4)</div>
                <div className="text-[#F3F4F6] font-mono mt-0.5">
                  {formatAttrList(creation.attributeBoosts.initialFree)}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-[#9CA3AF]">
              Detailed per-step boost breakdown was not stored in this pre-existing sheet; current final modifiers are shown above.
            </p>
          )}
        </div>

        {/* Starting Skills, Lores & Languages */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
          <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF] mb-1">
              Starting Trained Skills ({creation.trainedSkills.length})
            </div>
            <div className="flex flex-wrap gap-1">
              {creation.trainedSkills.map((sk) => {
                const isLocked = creation.lockedSkills?.includes(sk);
                return (
                  <span
                    key={sk}
                    className={`px-2 py-0.5 rounded text-[11px] border ${
                      isLocked
                        ? 'bg-[#D4A24C]/10 border-[#D4A24C]/30 text-[#E5B85C]'
                        : 'bg-[#11141B] border-white/10 text-[#F3F4F6]'
                    }`}
                  >
                    {SKILL_LABELS.get(sk) ?? sk}
                    {isLocked ? ' · auto' : ''}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF] mb-1">
              Lores ({selected.lores.length})
            </div>
            <div className="space-y-1">
              {selected.lores.length > 0 ? (
                selected.lores.map((lore) => (
                  <div key={lore.name} className="flex items-center justify-between text-[#F3F4F6]">
                    <span>{lore.name}</span>
                    <span className="font-mono text-[#E5B85C] tabular-nums">
                      {formatMod(lore.modifier)} ({profRankLabel(lore.profRank)})
                    </span>
                  </div>
                ))
              ) : (
                <span className="text-[#9CA3AF]">None recorded</span>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF] mb-1">
              Languages ({creation.languages.length})
            </div>
            <div className="text-[#F3F4F6] leading-relaxed">
              {creation.languages.length > 0 ? creation.languages.join(', ') : 'Common'}
            </div>
          </div>
        </div>

        {/* Class & Heritage Specific Choices */}
        {creation.classChoices && Object.keys(creation.classChoices).length > 0 && (
          <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2.5 space-y-1.5 text-xs">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Class, Subclass &amp; Heritage Decisions
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {Object.entries(creation.classChoices).map(([label, value]) => (
                <div key={label} className="rounded bg-[#11141B] px-2.5 py-1.5 border border-white/5">
                  <span className="text-[#9CA3AF]">{label}: </span>
                  <span className="text-[#F3F4F6] font-medium">
                    {Array.isArray(value) ? value.join(', ') : value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Starting Gear */}
        {creation.startingGear && (
          <div className="rounded-lg bg-[#1A1F2B] border border-white/5 p-2.5 text-xs">
            <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF] mb-1">
              Starting Loadout
            </div>
            <div className="text-[#B4BAC6] space-y-0.5">
              {creation.startingGear.weapons.length > 0 && (
                <div>
                  <span className="text-[#9CA3AF]">Weapons: </span>
                  <span className="text-[#F3F4F6]">{creation.startingGear.weapons.join(', ')}</span>
                </div>
              )}
              {(creation.startingGear.armor || creation.startingGear.shield) && (
                <div>
                  <span className="text-[#9CA3AF]">Defenses: </span>
                  <span className="text-[#F3F4F6]">
                    {[creation.startingGear.armor, creation.startingGear.shield].filter(Boolean).join(' · ')}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Level-by-Level Progression Timeline */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#E5B85C]">
          <span className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            <span>Level-by-Level Choices (Levels 1 – {selected.level})</span>
          </span>
          <span className="text-[11px] font-normal text-[#9CA3AF]">{levels.length} level records</span>
        </div>

        <div className="space-y-2">
          {levels.map((entry) => (
            <div
              key={entry.level}
              className="rounded-xl bg-[#11141B] border border-white/10 p-3 space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#D4A24C]/20 border border-[#D4A24C]/40 text-[#E5B85C] font-mono font-bold">
                    Level {entry.level}
                  </span>
                  <span className="text-[11px] text-[#9CA3AF] capitalize">
                    {entry.source.replace(/-/g, ' ')}
                  </span>
                  {typeof entry.hpGain === 'number' && entry.hpGain > 0 && (
                    <span className="text-[11px] text-[#62C38E] font-mono tabular-nums">
                      +{entry.hpGain} HP{entry.maxHpAfter ? ` (Max ${entry.maxHpAfter})` : ''}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNoteLevel(noteLevel === entry.level ? null : entry.level);
                    setNoteText('');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#B4BAC6] cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Note</span>
                </button>
              </div>

              {/* Attribute Boosts */}
              {((entry.attributeBoosts && entry.attributeBoosts.length > 0) ||
                (entry.partialBoosts && entry.partialBoosts.length > 0)) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[#9CA3AF]">Ability Boosts:</span>
                  {entry.attributeBoosts?.map((attr, idx) => (
                    <span
                      key={`${attr}-${idx}`}
                      className="px-2 py-0.5 rounded bg-[#D4A24C]/15 border border-[#D4A24C]/40 text-[#E5B85C] font-mono"
                    >
                      +1 {attr.toUpperCase()}
                    </span>
                  ))}
                  {entry.partialBoosts?.map((attr, idx) => (
                    <span
                      key={`partial-${attr}-${idx}`}
                      className="px-2 py-0.5 rounded bg-white/5 border border-white/15 text-[#B4BAC6] font-mono"
                    >
                      ½ {attr.toUpperCase()} (partial)
                    </span>
                  ))}
                </div>
              )}

              {/* Skill Increases */}
              {entry.skillIncreases && entry.skillIncreases.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[#9CA3AF]">Skills:</span>
                  {entry.skillIncreases.map((inc, idx) => (
                    <span
                      key={`${inc.skill}-${idx}`}
                      className="px-2 py-0.5 rounded bg-sky-500/10 border border-sky-400/30 text-sky-200"
                    >
                      {inc.skill}
                      {inc.fromRank !== undefined ? ` ${rankName(inc.fromRank)} → ` : ' → '}
                      {rankName(inc.toRank)}
                    </span>
                  ))}
                </div>
              )}

              {/* Feats & Features */}
              {entry.featsGained && entry.featsGained.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[#9CA3AF]">Feats &amp; Features ({entry.featsGained.length}):</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {entry.featsGained.map((feat, idx) => (
                      <div
                        key={`${feat.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded bg-[#1A1F2B] border border-white/5 px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-[#F3F4F6]">{feat.name}</span>
                          {feat.extra && <span className="text-[#E5B85C] ml-1">({feat.extra})</span>}
                          {feat.slot && (
                            <div className="text-[10px] text-[#9CA3AF] truncate">{feat.slot}</div>
                          )}
                        </div>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            feat.isFreeArchetype
                              ? 'bg-purple-500/20 text-purple-200 border border-purple-400/30'
                              : 'bg-white/5 text-[#B4BAC6]'
                          }`}
                        >
                          {feat.isFreeArchetype ? 'Free Archetype' : feat.category}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Spells Gained */}
              {entry.spellsGained && entry.spellsGained.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[#9CA3AF] inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#D4A24C]" /> Spells:
                  </span>
                  {entry.spellsGained.map((sp, idx) => (
                    <span
                      key={`${sp.name}-${sp.rank}-${idx}`}
                      className="px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-400/25 text-indigo-200"
                    >
                      {sp.name}{' '}
                      <span className="text-[10px] text-indigo-300/80">
                        {sp.isFocus ? 'Focus' : sp.isCantrip || sp.rank === 0 ? 'Cantrip' : `R${sp.rank}`}
                      </span>
                    </span>
                  ))}
                </div>
              )}

              {/* Proficiency Changes */}
              {entry.proficiencyChanges && entry.proficiencyChanges.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[#9CA3AF]">Proficiencies &amp; Runes:</span>
                  {entry.proficiencyChanges.map((change, idx) => (
                    <span
                      key={`${change}-${idx}`}
                      className="px-2 py-0.5 rounded bg-[#62C38E]/10 border border-[#62C38E]/30 text-[#62C38E]"
                    >
                      {change}
                    </span>
                  ))}
                </div>
              )}

              {/* Notes */}
              {entry.notes && entry.notes.length > 0 && (
                <div className="space-y-0.5 pt-0.5 text-[#B4BAC6]">
                  {entry.notes.map((note, idx) => (
                    <div key={`${note}-${idx}`} className="flex items-start gap-1.5">
                      <BookOpen className="w-3 h-3 text-[#9CA3AF] mt-0.5 shrink-0" />
                      <span>{note}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Inline Add Note Form */}
              {noteLevel === entry.level && (
                <div className="flex flex-wrap gap-2 pt-1.5 border-t border-white/10">
                  <input
                    type="text"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder={`Record a Level ${entry.level} choice, retraining, or GM ruling...`}
                    className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-xs text-[#F3F4F6]"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveNote(entry.level)}
                    className="px-3 py-1.5 rounded bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setNoteLevel(null)}
                    className="px-2.5 py-1.5 rounded bg-white/5 text-[#B4BAC6] text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
