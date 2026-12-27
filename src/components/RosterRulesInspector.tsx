import { ReadMore } from './ReadMore';
import { useState } from 'react';
import { useStatePerKey } from './useStatePerKey';
import { Sparkles } from 'lucide-react';
import type { CharacterSheet, ImportedFeat, SpellEntry } from '../types/pf2e';
import { formatMod } from '../lib/pf2eRules';
import { classifyImportedFeat } from '../lib/pf2eCompendium';
import { contextFromCharacter, matchesActionQuery } from '../lib/rulesFilter';
import { slotRanks } from '../lib/spellcasting';
import { recordedPreparation, recordedRankResource, recordedInnateResourceText, sheetRankText } from '../lib/characterSheetPresentation';
import { normalizeRulesName } from '../lib/pf2eRulesCompendium';
import { DailyPreparationsPanel } from './DailyPreparationsPanel';
import { FeatBrowser, FilterChip } from './RulesBrowser';
import { buildFeatInspect, buildSpellInspect, type useInspect } from './InspectOverlay';

/** Each character keeps their own search and filters while the roster stays open. */
export function useRosterRulesInspector(selected: CharacterSheet | undefined) {
  const owner = selected?.id ?? '';
  const [sheetSearch, setSheetSearch] = useStatePerKey(owner, '');
  const [sheetRankFilter, setSheetRankFilter] = useStatePerKey<number[]>(owner, []);
  const [sheetFeatCats, setSheetFeatCats] = useStatePerKey<string[]>(owner, []);
  const [sheetActiveOnly, setSheetActiveOnly] = useStatePerKey(owner, false);
  const [showPrepPanel, setShowPrepPanel] = useState(false);
  const [showFeatBrowser, setShowFeatBrowser] = useState(false);
  const allSpells = selected
    ? [...selected.spellcasters.flatMap((sc) => sc.spells), ...selected.focusSpells]
    : [];
  return { sheetSearch, setSheetSearch, sheetRankFilter, setSheetRankFilter, sheetFeatCats, setSheetFeatCats, sheetActiveOnly, setSheetActiveOnly, showPrepPanel, setShowPrepPanel, showFeatBrowser, setShowFeatBrowser, allSpells };
}

export function RosterRulesInspector({ selected, sheetTab, workflow, onUpdateCharacter, handleAutoFillRule, longPressProps }: {
  selected: CharacterSheet;
  sheetTab: 'spells' | 'feats';
  workflow: ReturnType<typeof useRosterRulesInspector>;
  onUpdateCharacter: (character: CharacterSheet) => void;
  handleAutoFillRule: (kind: 'spell' | 'feat', item: SpellEntry | ImportedFeat) => void;
  longPressProps: ReturnType<typeof useInspect>['longPressProps'];
}) {
  const { sheetSearch, setSheetSearch, sheetRankFilter, setSheetRankFilter, sheetFeatCats, setSheetFeatCats, sheetActiveOnly, setSheetActiveOnly, showPrepPanel, setShowPrepPanel, showFeatBrowser, setShowFeatBrowser, allSpells } = workflow;
  return (
    <>
      {/* Tab 2: 100% Spells Inspector */}
      {sheetTab === 'spells' && (
        <div className="space-y-3">
          {(selected.spellcasters.some((sc) => sc.castingType !== 'innate') ||
            ['alchemist', 'commander'].includes(selected.className.toLowerCase())) && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[#9CA3AF]">
                {selected.spellcasters
                  .filter((sc) => sc.castingType !== 'innate')
                  .map((sc) =>
                    sc.castingType === 'prepared'
                      ? `${sc.name}: prepared caster (memorizes spells into slots each day)`
                      : `${sc.name}: spontaneous caster (casts from a known repertoire${sc.signatureSpells?.length ? `, ${sc.signatureSpells.length} signature` : ''})`
                  )
                  .join(' · ')}
              </p>
              <button
                type="button"
                onClick={() => setShowPrepPanel((v) => !v)}
                className="px-3 py-1.5 min-h-[36px] rounded-md bg-[#7C8CF0]/15 border border-[#7C8CF0]/40 text-xs font-semibold text-[#9DB4FF]"
              >
                {selected.spellcasters.some((sc) => sc.castingType === 'prepared')
                  ? 'Prepare spells'
                  : selected.spellcasters.some((sc) => sc.castingType === 'spontaneous')
                  ? 'Signature spells'
                  : 'Daily choices'}
              </button>
            </div>
          )}
          {showPrepPanel && (
            <DailyPreparationsPanel
              key={selected.id}
              characters={[selected]}
              mode="manage"
              onSave={(patches) => {
                const patch = patches[selected.id];
                if (patch)
                  onUpdateCharacter({
                    ...selected,
                    spellcasters: patch.spellcasters,
                    feats: patch.feats,
                    companions: patch.companions ?? selected.companions,
                    daily: patch.daily ?? selected.daily,
                  });
                setShowPrepPanel(false);
              }}
              onClose={() => setShowPrepPanel(false)}
            />
          )}
          {allSpells.length > 6 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="search"
                value={sheetSearch}
                onChange={(e) => setSheetSearch(e.target.value)}
                placeholder="Search spells"
                className="flex-1 min-w-[10rem] px-3 py-1.5 min-h-[36px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
              />
              {Array.from(new Set(allSpells.filter((sp) => !sp.isFocus).map((sp) => (sp.isCantrip ? 0 : sp.rank))))
                .sort((a, b) => a - b)
                .map((r) => (
                  <FilterChip
                    key={r}
                    active={sheetRankFilter.includes(r)}
                    onClick={() =>
                      setSheetRankFilter((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]))
                    }
                  >
                    {r === 0 ? 'Cantrips' : `R${r}`}
                  </FilterChip>
                ))}
            </div>
          )}
          {selected.spellcasters.length === 0 && selected.focusSpells.length === 0 && selected.rituals.length === 0 ? (
            <p className="text-sm text-[#9CA3AF]">This character has no spellcasting entries or rituals.</p>
          ) : (
            <>
              {selected.spellcasters.map((sc, idx) => (
                <div key={idx} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between text-xs text-[#B4BAC6]">
                    <span className="font-semibold text-[#F3F4F6]">
                      {sc.name} ({sc.tradition} · {sc.castingType})
                    </span>
                    <span className="font-mono tabular-nums text-[#E5B85C]">
                      Spell Attack {formatMod(sc.attackBonus)} · DC {sc.spellDC}
                    </span>
                  </div>
                  <p className="text-xs text-[#B4BAC6]">Spellcasting proficiency: {sheetRankText(sc.proficiencyRank)} · Casting attribute: {sc.ability.toUpperCase()}</p>
                  <p className="text-xs text-[#B4BAC6]">Slot source: {sc.castingSource ?? 'Not recorded'}{sc.batterySlotRank !== undefined && ' · Spell Battery: rank ' + sc.batterySlotRank}</p>
                  {sc.castingType === 'prepared' && (() => {
                    const preparation = recordedPreparation(sc);
                    return (
                      <div className="rounded-md border border-white/10 bg-[#11141B]/60 px-3 py-2 text-[11px] text-[#B4BAC6] space-y-0.5">
                        <div className="font-semibold text-[#9DB4FF]">Recorded daily preparation</div>
                        <div>Cantrips: {preparation.cantrips === undefined ? 'Not recorded' : preparation.cantrips.join(', ') || 'None prepared'}</div>
                        {preparation.ranks.map(row => {
                          const resource = recordedRankResource(sc, row.rank);
                          return (
                          <div key={row.rank}>
                            <span className="text-[#9CA3AF]">Rank {row.rank} ({row.capacity} slots):</span>{' '}
                            {row.slots === undefined ? 'Preparation not recorded' : row.slots.map(sl => (sl.spellName ?? 'Empty') + (sl.expended ? ' (expended)' : '') + (sl.font ? ' [font]' : '') + (sl.curriculum ? ' [curriculum]' : '')).join(', ') || 'No slots recorded'}
                            <div>{resource.state === 'recorded' ? resource.available + ' prepared and unexpended · ' + resource.used + ' expended · ' + resource.empty + ' empty' : resource.state === 'conflict' ? 'Conflicting expenditure or slot record' : 'Complete slot availability not recorded'}</div>
                          </div>
                        ); })}
                      </div>
                    );
                  })()}
                  {sc.castingType === 'spontaneous' && <div className="text-xs text-[#B4BAC6]">Daily slots: {slotRanks(sc).map(rank => { const usage = recordedRankResource(sc, rank); return 'Rank ' + rank + ': ' + (usage.state === 'recorded' ? usage.available + ' unspent / ' + usage.capacity : usage.state === 'conflict' ? 'Conflicting slot counts' : 'Usage not recorded'); }).join(' · ') || 'None recorded'}</div>}
                  {sc.castingType === 'spontaneous' && <div className="text-xs text-[#B4BAC6]">Signature spells: {sc.signatureSpells === undefined ? 'Not recorded' : sc.signatureSpells.join(', ') || 'None recorded'}{sc.polymathPrepared && ' · Daily polymath choice: ' + sc.polymathPrepared.name + ' (rank ' + sc.polymathPrepared.rank + ')'}</div>}
                  <div className="text-xs font-semibold text-[#9CA3AF]">{sc.castingType === 'prepared' ? 'Recorded spell list (not necessarily prepared)' : sc.castingType === 'spontaneous' ? 'Repertoire' : 'Innate spells'}</div>
                  <div className="space-y-1.5">
                    {sc.spells
                      .filter(
                        (sp) =>
                          (!sheetRankFilter.length || sheetRankFilter.includes(sp.isCantrip ? 0 : sp.rank)) &&
                          matchesActionQuery(
                            { name: sp.name, actions: sp.actions, text: sp.description },
                            { text: sheetSearch, actions: [], usableOnly: false, ranks: [] }
                          )
                      )
                      .map((sp) => (
                      <div
                        key={sp.id}
                        {...longPressProps(() => buildSpellInspect(sp))}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 px-3 py-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-[#F3F4F6]">{sp.name}</span>
                            {sc.signatureSpells?.some((n) => normalizeRulesName(n) === normalizeRulesName(sp.name)) && (
                              <span className="text-[#E5B85C]" title="Signature spell">✦ signature</span>
                            )}
                            <span className="text-[#9CA3AF]">
                              {sp.isCantrip ? 'Cantrip' : `Rank ${sp.rank}`} · {sp.actions}◆ · {sp.rangeFt} ft
                              {sc.castingType === 'innate' && !sp.isCantrip && !sp.isFocus && sp.rank > 0 && ' · ' + recordedInnateResourceText(selected, idx, sp.id)}
                            </span>
                            <span
                              className={
                                sp.ruleStatus === 'custom'
                                  ? 'text-[#E5B85C]'
                                  : 'text-[#62C38E]'
                              }
                            >
                              · {sp.ruleStatus === 'custom' ? 'Needs External Review / Adjudication' : sp.ruleStatus === 'resolved' ? 'Resolved' : 'Automated RAW'}
                            </span>
                          </div>
                          <ReadMore lines={2} className="text-[#9CA3AF]">{sp.description}</ReadMore>
                        </div>
                        {sp.ruleStatus === 'custom' && (
                          <button
                            type="button"
                            onClick={() => handleAutoFillRule('spell', sp)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C]/15 hover:bg-[#D4A24C]/25 border border-[#D4A24C]/40 text-[#E5B85C] font-medium shrink-0"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Request / Cancel Review</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {selected.focusSpells.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  <div className="text-xs font-semibold text-[#E5B85C]">
                    Focus Spells ({selected.focusPointsCurrent}/{selected.focusPointsMax} Focus Points)
                  </div>
                  {selected.focusSpells.map((sp) => (
                    <div
                      key={sp.id}
                      {...longPressProps(() => buildSpellInspect(sp))}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[#F3F4F6]">{sp.name}</span>
                        <span className="text-[#9CA3AF] ml-2">Rank {sp.rank} · {sp.actions}◆</span>
                        <ReadMore lines={2} className="text-[#9CA3AF] mt-0.5">{sp.description}</ReadMore>
                      </div>
                      {sp.ruleStatus === 'custom' && (
                        <button
                          type="button"
                          onClick={() => handleAutoFillRule('spell', sp)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C]/15 border border-[#D4A24C]/40 text-[#E5B85C] font-medium shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Request / Cancel Review</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {selected.rituals.length > 0 && (
                <div className="text-xs text-[#B4BAC6] pt-2">
                  <strong className="text-[#F3F4F6]">Rituals (Adjudicated in Exploration):</strong>{' '}
                  {selected.rituals.join(' · ')}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 3: 100% Feats & Specials Inspector */}
      {sheetTab === 'feats' && (
        <div className="space-y-2">
          {selected.importReport &&
            (selected.importReport.warnings.length > 0 ||
              selected.importReport.skipped.length > 0 ||
              selected.importReport.needsAdjudication.length > 0) && (
              <div className="rounded-lg border border-[#E5B85C]/40 bg-[#E5B85C]/10 p-3 text-xs space-y-1">
                <div className="font-semibold text-[#E5B85C]">Import check</div>
                {selected.importReport.warnings.map((w) => (
                  <p key={w} className="text-[#D1D5DB]">{w}</p>
                ))}
                {selected.importReport.needsAdjudication.length > 0 && (
                  <p className="text-[#D1D5DB]">
                    No built-in rules (use external review or decide at the table):{' '}
                    {selected.importReport.needsAdjudication.join(', ')}
                  </p>
                )}
                {selected.importReport.skipped.length > 0 && (
                  <p className="text-[#D1D5DB]">Skipped: {selected.importReport.skipped.join('; ')}</p>
                )}
              </div>
            )}
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="search"
              value={sheetSearch}
              onChange={(e) => setSheetSearch(e.target.value)}
              placeholder="Search feats, traits & rules"
              className="flex-1 min-w-[10rem] px-3 py-1.5 min-h-[36px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
            />
            <button
              type="button"
              onClick={() => setShowFeatBrowser((v) => !v)}
              className="px-3 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C]/15 border border-[#D4A24C]/40 text-xs font-semibold text-[#E5B85C]"
            >
              {showFeatBrowser ? 'Close feat browser' : 'Add a feat'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {Array.from(new Set(selected.feats.map((f) => (f.isFreeArchetype ? 'Free Archetype' : f.category)))).map((c) => (
              <FilterChip
                key={c}
                active={sheetFeatCats.includes(c)}
                onClick={() => setSheetFeatCats((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))}
              >
                {c} ({selected.feats.filter((f) => (f.isFreeArchetype ? 'Free Archetype' : f.category) === c).length})
              </FilterChip>
            ))}
            <FilterChip active={sheetActiveOnly} onClick={() => setSheetActiveOnly((v) => !v)}>
              Actions &amp; reactions only
            </FilterChip>
          </div>
          {showFeatBrowser && (
            <FeatBrowser
              key={selected.id}
              title={`Add a feat to ${selected.name}`}
              context={contextFromCharacter(selected)}
              pickedNames={selected.feats.map((f) => f.name)}
              onPick={(f) => {
                const cat: ImportedFeat['category'] = f.t.includes('archetype')
                  ? 'Archetype'
                  : f.c === 'ancestry'
                  ? 'Ancestry'
                  : f.c === 'skill'
                  ? 'Skill'
                  : f.c === 'general'
                  ? 'General'
                  : 'Class';
                onUpdateCharacter({ ...selected, feats: [...selected.feats, classifyImportedFeat(f.n, cat, f.l)] });
              }}
              onClose={() => setShowFeatBrowser(false)}
            />
          )}
          {selected.feats
            .filter(
              (ft) =>
                (!sheetFeatCats.length || sheetFeatCats.includes(ft.isFreeArchetype ? 'Free Archetype' : ft.category)) &&
                (!sheetActiveOnly || (ft.actions && ft.actions !== 'passive')) &&
                matchesActionQuery(
                  { name: ft.name, actions: ft.actions, text: `${ft.summary} ${ft.rulesText ?? ''}`, traits: ft.traits },
                  { text: sheetSearch, actions: [], usableOnly: false, ranks: [] }
                )
            )
            .map((ft) => (
            <div
              key={ft.id}
              {...longPressProps(() => buildFeatInspect(ft))}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 px-3 py-2 text-xs"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-[#F3F4F6]">{ft.name}</span>
                  <span className="text-[#9CA3AF]">
                    {ft.category} · Lvl {ft.level}
                    {ft.actions && ft.actions !== 'passive' ? ` · ${ft.actions}` : ''}
                  </span>
                  {ft.isFreeArchetype && (
                    <span className="px-1.5 py-0.5 rounded-full border border-[#D4A24C]/50 text-[10px] text-[#E5B85C]">
                      Free Archetype
                    </span>
                  )}
                  {ft.dailyChoice && (
                    <span className="px-1.5 py-0.5 rounded-full border border-[#7C8CF0]/50 text-[10px] text-[#9DB4FF]">
                      Today only
                    </span>
                  )}
                  <span className={ft.ruleStatus === 'custom' ? 'text-[#E5B85C]' : 'text-[#62C38E]'}>
                    · {ft.ruleStatus === 'custom'
                      ? 'Needs External Review / Adjudication'
                      : ft.ruleStatus === 'automated'
                      ? 'Automated RAW'
                      : ft.rulesText
                      ? ft.actions && ft.actions !== 'passive'
                        ? 'Rules text · Usable in combat'
                        : 'Rules text'
                      : 'Resolved'}
                  </span>
                </div>
                <ReadMore lines={2} className="text-[#9CA3AF]">{ft.summary}</ReadMore>
              </div>
              {ft.ruleStatus === 'custom' && (
                <button
                  type="button"
                  onClick={() => handleAutoFillRule('feat', ft)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C]/15 hover:bg-[#D4A24C]/25 border border-[#D4A24C]/40 text-[#E5B85C] font-medium shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Request / Cancel Review</span>
                </button>
              )}
            </div>
          ))}
          {selected.specials.length > 0 && (
            <div className="pt-2 text-xs text-[#9CA3AF]">
              <span className="text-[#F3F4F6] font-semibold">Class Features &amp; Specials:</span>{' '}
              {selected.specials.join(' · ')}
            </div>
          )}
        </div>
      )}
    </>
  );
}
