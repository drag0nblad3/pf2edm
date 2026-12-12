import { AUTHORED_CAMPAIGN_DEFINITIONS } from '../data/campaigns/definitions';
import {
  ArrowRight,
  Check,
  Pencil,
  Play,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { validatePartyForSession } from '../lib/pf2eRules';
import {
  formatGpAmount,
} from '../lib/campaignEngine';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect } from './InspectOverlay';
import type { CampaignHubViewContext, NewCampaignSlotOptions } from './CampaignHub';

export function CampaignHubLibrary({context}: {context:CampaignHubViewContext}) {
  const { campaign, allCampaigns, onSelectCampaignSlot, onRenameCampaignSlot, onSetFreeArchetype, onSetAmmunitionTracking, onDeleteCampaignSlot, onStartSession, onGoToRoster, showNewSlotCreator, setShowNewSlotCreator, newPartyName, setNewPartyName, newDefinitionId, setNewDefinitionId, newPartyMode, setNewPartyMode, selectedIconicIds, setSelectedIconicIds, includeReserveIconics, setIncludeReserveIconics, newFreeArchetype, setNewFreeArchetype, editingSlotId, setEditingSlotId, editingSlotName, setEditingSlotName, confirmDeleteSlotId, setConfirmDeleteSlotId, iconicPregens, campaignLibrary, openNewPlaythrough, longPressProps, treasuryGp, handleToggleIconicPick, handlePickRandomFour, handleCreateSlotSubmit } = context;
  return (<>
      {/* ==================== FRONT-PAGE CAMPAIGN SAVE SLOTS ==================== */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 md:p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-base md:text-lg font-bold text-[#F3F4F6]">
              Campaign Library
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Choose a campaign story, then resume or create an independent playthrough.
            </p>
          </div>
          <span className="text-xs text-[#9CA3AF] tabular-nums">
            {campaignLibrary.length} stories · {allCampaigns.length} {allCampaigns.length === 1 ? 'save' : 'saves'}
          </span>
        </div>

        {/* Inline New Campaign Slot Creator */}
        {showNewSlotCreator && (
          <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/45 p-3.5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-display text-sm md:text-base font-bold text-[#E5B85C]">
                Create New Playthrough
              </div>
              <button
                type="button"
                onClick={() => setShowNewSlotCreator(false)}
                className="text-xs text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-[#B4BAC6] font-medium">Campaign</span>
              <select value={newDefinitionId} onChange={e => setNewDefinitionId(e.target.value)} className="w-full px-3 py-2 rounded-md bg-[#1A1F2B] border border-white/15 text-sm text-[#F3F4F6]">
                {AUTHORED_CAMPAIGN_DEFINITIONS.map(def => <option key={def.id} value={def.id}>{def.title}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-[#B4BAC6] font-medium">Playthrough / Party Name</span>
              <input
                type="text"
                value={newPartyName}
                onChange={(e) => setNewPartyName(e.target.value)}
                placeholder="e.g. The Bronze Wayfinders, Absalom Irregulars..."
                className="w-full px-3 py-2 min-h-[38px] rounded-md bg-[#1A1F2B] border border-white/15 text-sm text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-[#D4A24C]"
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
              {(
                [
                  {
                    id: 'pick_iconics',
                    title: 'Select from Iconic Pregens',
                    desc: 'Manually choose up to 4 heroes from 14 Pathfinder Iconics (no forced default four).',
                  },
                  {
                    id: 'custom_empty',
                    title: 'Start Empty (Custom / Pathbuilder)',
                    desc: 'Begin with a blank party slot and open the Character Builder & Pathbuilder 2e Importer.',
                  },
                  {
                    id: 'clone_roster',
                    title: 'Reuse Current Slot’s Heroes',
                    desc: 'Reuse your roster. New Starstone runs require level-one heroes.',
                  },
                ] as Array<{ id: NewCampaignSlotOptions['mode']; title: string; desc: string }>
              ).map((opt) => {
                const selected = newPartyMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewPartyMode(opt.id)}
                    className={`text-left rounded-lg p-3 border transition-colors cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-[#D4A24C]/15 border-[#D4A24C]/60'
                        : 'bg-[#1A1F2B] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className={`font-semibold ${selected ? 'text-[#E5B85C]' : 'text-[#F3F4F6]'}`}>
                      {opt.title}
                    </div>
                    <p className="text-[11px] text-[#9CA3AF] leading-snug">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Manual Iconic Pregen Picker */}
            {newPartyMode === 'pick_iconics' && (
              <div className="space-y-2.5 pt-1 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-[#F3F4F6]">
                      Choose Your Starting Party ({selectedIconicIds.length}/4 selected)
                    </span>
                    <span className="text-[11px] text-[#9CA3AF] ml-2">
                      Tap to select · Long-press to inspect stats
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePickRandomFour}
                      className="px-2.5 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[11px] font-medium text-[#E5B85C] cursor-pointer"
                    >
                      Random 4
                    </button>
                    {selectedIconicIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedIconicIds([])}
                        className="px-2.5 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#9CA3AF] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {iconicPregens.map((pc) => {
                    const isPicked = selectedIconicIds.includes(pc.id);
                    const disabled = !isPicked && selectedIconicIds.length >= 4;
                    return (
                      <button
                        key={pc.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleToggleIconicPick(pc.id)}
                        {...longPressProps(() => buildCharacterInspect(pc))}
                        className={`text-left rounded-lg p-2.5 border transition-colors cursor-pointer space-y-1 ${
                          isPicked
                            ? 'bg-[#D4A24C]/18 border-[#D4A24C]/75'
                            : disabled
                            ? 'bg-[#1A1F2B]/50 border-white/5 opacity-45 cursor-not-allowed'
                            : 'bg-[#1A1F2B] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            {pc.portraitUrl ? (
                              <img
                                src={pc.portraitUrl}
                                alt={pc.name}
                                referrerPolicy="no-referrer"
                                className="w-7 h-7 rounded-full object-cover object-top ring-1 ring-[#D4A24C]/55 shrink-0"
                              />
                            ) : (
                              <div
                                className="w-7 h-7 rounded-full flex items-center justify-center font-display font-bold text-[10px] text-[#F3F4F6] ring-1 ring-white/20 shrink-0"
                                style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                              >
                                {getCharacterInitials(pc.name)}
                              </div>
                            )}
                            <span className="text-xs font-semibold text-[#F3F4F6] truncate">
                              {pc.name}
                            </span>
                          </div>
                          {isPicked && <Check className="w-3.5 h-3.5 text-[#62C38E] shrink-0" />}
                        </div>
                        <div className="text-[11px] text-[#D1D5DB] truncate tabular-nums">
                          Lvl {pc.level} {pc.ancestry} {pc.className}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF] truncate">
                          {pc.subclass || pc.faction}
                          {pc.companions?.length ? ` · +${pc.companions[0].name}` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#B4BAC6] cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={includeReserveIconics}
                    onChange={(e) => setIncludeReserveIconics(e.target.checked)}
                    className="rounded border-white/20 bg-[#1A1F2B] accent-[#D4A24C]"
                  />
                  <span>Also keep unselected Iconics in this campaign’s Lodge reserve</span>
                </label>
              </div>
            )}

            {/* Variant Rules */}
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-xs font-semibold text-[#F3F4F6]">Variant Rules</div>
              <label className="flex items-start gap-2 text-xs text-[#B4BAC6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newFreeArchetype}
                  onChange={(e) => setNewFreeArchetype(e.target.checked)}
                  className="mt-0.5 rounded border-white/20 bg-[#1A1F2B] accent-[#D4A24C]"
                />
                <span>
                  <span className="font-medium text-[#E5B85C]">Free Archetype</span>
                  <span className="block text-[11px] text-[#9CA3AF] leading-snug">
                    Every character gets an extra archetype feat at 2nd level and every even level after. Imports and the builder check
                    for it. Iconics don’t use it.
                  </span>
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[#9CA3AF]">
                {newPartyMode === 'pick_iconics'
                  ? selectedIconicIds.length === 4
                    ? 'Full 4-character squad selected and ready for Session 1.'
                    : selectedIconicIds.length > 0
                    ? `${selectedIconicIds.length} selected — you can add remaining custom heroes in Roster right after.`
                    : 'Pick 1–4 Iconics above, or switch to Start Empty to build a fully custom party.'
                  : newPartyMode === 'custom_empty'
                  ? 'Opens Roster & Pathbuilder 2e Importer right after creating the save slot.'
                  : 'Clones your current roster into a fresh Session 1 campaign save slot.'}
              </span>
              <button
                type="button"
                disabled={newPartyMode === 'pick_iconics' && selectedIconicIds.length === 0}
                onClick={handleCreateSlotSubmit}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {newPartyMode === 'pick_iconics' && selectedIconicIds.length > 0
                    ? `Create Playthrough (${selectedIconicIds.length} ${selectedIconicIds.length === 1 ? 'Hero' : 'Heroes'})`
                    : 'Create Playthrough'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Story library: independent saves nested under their authored story. */}
        {campaignLibrary.map(group => (
          <section key={group.key} className="rounded-lg border border-white/10 p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-[#F3F4F6]">{group.title}</h3>
                <p className="text-xs text-[#9CA3AF]">{group.saves.length} {group.saves.length === 1 ? 'playthrough' : 'playthroughs'}{!group.authored && ' · Imported story'}</p>
              </div>
              {group.authored && (
                <button type="button" onClick={() => openNewPlaythrough(group.definitionId)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold">
                  <Plus className="w-3.5 h-3.5" /> New Playthrough
                </button>
              )}
            </div>
            {group.saves.length === 0 && <p className="text-xs text-[#9CA3AF]">No saves yet. Start your first playthrough.</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {group.saves.map((slot) => {
            const isLoaded = slot.id === campaign.id;
            const slotParty = slot.roster.filter((c) => slot.activePartyIds.includes(c.id));
            const slotActiveSession =
              slot.sessions.find((s) => s.id === slot.activeSessionId) ??
              slot.sessions[slot.sessions.length - 1];
            const slotGate = slotActiveSession
              ? validatePartyForSession(slotParty, slotActiveSession.levelRange)
              : { valid: false, reasons: [] as string[], outOfRangeIds: [] as string[], averageLevel: 1 };
            const isEditing = editingSlotId === slot.id;
            const isConfirmingDelete = confirmDeleteSlotId === slot.id;
            const hasInProgressSession = Boolean(slot.activeSessionId);

            return (
              <div
                key={slot.id}
                {...longPressProps(() => ({
                  title: slot.partyName || slot.campaignTitle,
                  subtitle: `Campaign Save Slot · Act ${slot.currentAct}`,
                  badge: isLoaded ? 'Loaded' : 'Saved',
                  accent: isLoaded ? 'gold' : 'blue',
                  stats: [
                    { label: 'Treasury', value: formatGpAmount(slot.treasuryGp ?? 24) },
                    { label: 'Chronicles', value: `${slot.completedSessions.length}` },
                    { label: 'World Flags', value: `${slot.worldFlags.length}` },
                    { label: 'Roster', value: `${slot.roster.length} Agents` },
                  ],
                  sections: [
                    {
                      heading: 'Deployed Party',
                      body:
                        slotParty.length > 0
                          ? slotParty.map((p) => `${p.name} (Lvl ${p.level} ${p.className})`).join('\n')
                          : 'No active squad deployed.',
                    },
                  ],
                }))}
                className={`rounded-lg bg-[#11141B] border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                  isLoaded ? 'border-[#D4A24C]/65' : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="space-y-2.5">
                  {/* Slot Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingSlotName}
                            onChange={(e) => setEditingSlotName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                onRenameCampaignSlot(slot.id, editingSlotName);
                                setEditingSlotId(null);
                              } else if (e.key === 'Escape') {
                                setEditingSlotId(null);
                              }
                            }}
                            autoFocus
                            className="w-full px-2 py-1 rounded bg-[#1A1F2B] border border-[#D4A24C]/55 text-xs text-[#F3F4F6] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onRenameCampaignSlot(slot.id, editingSlotName);
                              setEditingSlotId(null);
                            }}
                            className="p-1.5 rounded bg-[#62C38E] text-[#11141B] cursor-pointer"
                            title="Save name"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display text-sm md:text-base font-bold text-[#F3F4F6] truncate">
                            {slot.partyName || slot.campaignTitle}
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSlotId(slot.id);
                              setEditingSlotName(slot.partyName || slot.campaignTitle);
                            }}
                            className="p-1 text-[#9CA3AF] hover:text-[#E5B85C] cursor-pointer shrink-0"
                            title="Rename campaign slot"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      <div className="text-[11px] text-[#9CA3AF] tabular-nums">
                        Act {slot.currentAct} · {slot.completedSessions.length} Completed ·{' '}
                        <span className="text-[#E5B85C]">{formatGpAmount(slot.treasuryGp ?? 24)}</span>
                        {hasInProgressSession ? ' · Session Active' : ''}
                      </div>
                      {(slot.variantRules?.freeArchetype || (isLoaded && onSetFreeArchetype)) && (
                        <button
                          type="button"
                          disabled={!isLoaded || !onSetFreeArchetype}
                          onClick={() => onSetFreeArchetype?.(slot.id, !slot.variantRules?.freeArchetype)}
                          title={
                            isLoaded
                              ? 'Toggle the Free Archetype variant rule for this campaign'
                              : 'This campaign uses the Free Archetype variant rule'
                          }
                          className={`mt-1 inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-medium ${
                            slot.variantRules?.freeArchetype
                              ? 'border-[#D4A24C]/60 bg-[#D4A24C]/15 text-[#E5B85C]'
                              : 'border-white/15 text-[#6B7280]'
                          } ${isLoaded && onSetFreeArchetype ? 'cursor-pointer hover:border-[#D4A24C]/80' : 'cursor-default'}`}
                        >
                          Free Archetype: {slot.variantRules?.freeArchetype ? 'On' : 'Off'}
                        </button>
                      )}
                      {(slot.variantRules?.ammunitionTracking || (isLoaded && onSetAmmunitionTracking)) && (
                        <button
                          type="button"
                          disabled={!isLoaded || !onSetAmmunitionTracking}
                          onClick={() => onSetAmmunitionTracking?.(slot.id, !slot.variantRules?.ammunitionTracking)}
                          title={
                            slot.variantRules?.ammunitionTracking
                              ? 'Ranged Strikes spend carried arrows, bolts and sling bullets'
                              : 'Player ammunition is always sufficient and never spent'
                          }
                          className={`mt-1 ml-1 inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-medium ${
                            slot.variantRules?.ammunitionTracking
                              ? 'border-[#D4A24C]/60 bg-[#D4A24C]/15 text-[#E5B85C]'
                              : 'border-white/15 text-[#6B7280]'
                          } ${isLoaded && onSetAmmunitionTracking ? 'cursor-pointer hover:border-[#D4A24C]/80' : 'cursor-default'}`}
                        >
                          Ammo Tracking: {slot.variantRules?.ammunitionTracking ? 'On' : 'Off'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isLoaded && (
                        <span className="text-[11px] font-semibold text-[#E5B85C]">Selected</span>
                      )}
                      {allCampaigns.length > 1 && !isConfirmingDelete && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlotId(slot.id)}
                          className="p-1 text-[#6B7280] hover:text-[#E26A66] cursor-pointer"
                          title="Delete save slot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isConfirmingDelete && (
                    <div className="rounded bg-[#E26A66]/10 border border-[#E26A66]/40 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#E26A66] font-medium">Delete this save slot?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCampaignSlot(slot.id);
                            setConfirmDeleteSlotId(null);
                          }}
                          className="px-2 py-1 rounded bg-[#E26A66] text-[#11141B] font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlotId(null)}
                          className="px-2 py-1 rounded bg-white/10 text-[#D1D5DB] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Party Members Strip */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {slotParty.map((pc) => (
                      <div
                        key={pc.id}
                        className="flex items-center gap-1.5 rounded bg-[#1A1F2B] px-2 py-1.5 border border-white/5 min-w-0"
                      >
                        {pc.portraitUrl ? (
                          <img
                            src={pc.portraitUrl}
                            alt={pc.name}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover object-top ring-1 ring-[#D4A24C]/50 shrink-0"
                          />
                        ) : (
                          <div
                            className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-[#F3F4F6] shrink-0"
                            style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                          >
                            {getCharacterInitials(pc.name)}
                          </div>
                        )}
                        <div className="min-w-0 leading-tight">
                          <div className="text-[11px] font-semibold text-[#F3F4F6] truncate">{pc.name}</div>
                          <div className="text-[10px] text-[#9CA3AF] truncate tabular-nums">
                            L{pc.level} {pc.className}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Slot Primary Action Row */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                  {isLoaded ? (
                    <>
                      <button
                        type="button"
                        onClick={onGoToRoster}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/5 hover:bg-white/10 text-xs font-medium text-[#D1D5DB] cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5 text-[#D4A24C]" />
                        <span>Edit Party</span>
                      </button>
                      {slotActiveSession && (
                        <button
                          type="button"
                          disabled={!slotGate.valid}
                          onClick={() => onStartSession(slotActiveSession.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>
                            {hasInProgressSession
                              ? `Resume Session ${slotActiveSession.sessionNumber}`
                              : `Continue Session ${slotActiveSession.sessionNumber}`}
                          </span>
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="text-[11px] text-[#9CA3AF] truncate">
                        {slot.worldFlags.length} flags · {slot.roster.length} roster
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectCampaignSlot(slot.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-md bg-white/10 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#F3F4F6] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Load Save</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}

            </div>
          </section>
        ))}
      </section>
  </>);
}
