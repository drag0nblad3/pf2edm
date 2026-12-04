import React from 'react';
import { AlertCircle, Check, Download, FileJson, Upload } from 'lucide-react';
import type { CharacterSheet, PfsFaction } from '../types/pf2e';
import { FIGHTER_WEAPON_GROUPS, isFighterWeaponGroup } from '../lib/pf2eClassProgression';
import type { RosterPathbuilderWorkflow } from './useRosterPathbuilder';

const FACTIONS: PfsFaction[] = [
  "Envoy's Alliance",
  'Grand Archive',
  'Horizon Hunters',
  'Radiant Oath',
  'Verdant Wheel',
  'Vigilant Seal',
];

export function PathbuilderImportPanel({ workflow, targetPartyLevel, onCloseDefaultImport }: {
  workflow: RosterPathbuilderWorkflow;
  targetPartyLevel: number;
  onCloseDefaultImport?: () => void;
}) {
  const { setShowImport, importMethod, setImportMethod, pbIdInput, setPbIdInput, rawJsonInput, setRawJsonInput, newFaction, setNewFaction, newDescription, setNewDescription, newBackground, setNewBackground, newHooks, setNewHooks, importFighterGroup, setImportFighterGroup, autoScaleToPartyLevel, setAutoScaleToPartyLevel, importDoctrine, setImportDoctrine, importBusy, importError, handleImportNew, handleFileUpload } = workflow;
  return (
  <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/35 p-4 md:p-5 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="font-display text-base md:text-lg font-semibold text-[#F3F4F6]">
          Import Pathbuilder 2e Character (All Rulebooks)
        </h2>
        <p className="text-xs text-[#9CA3AF]">
          Imports character mechanics from exported JSON. Review the import report for unsupported rules and choices. Add your character’s look &amp; story so sessions can weave them in.
        </p>
      </div>
      <div className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setImportMethod('id')}
          className={`px-3 py-1.5 min-h-[36px] rounded-md font-medium ${
            importMethod === 'id' ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-white/5 text-[#B4BAC6]'
          }`}
        >
          Export JSON ID
        </button>
        <button
          type="button"
          onClick={() => setImportMethod('json')}
          className={`px-3 py-1.5 min-h-[36px] rounded-md font-medium ${
            importMethod === 'json' ? 'bg-[#D4A24C] text-[#11141B]' : 'bg-white/5 text-[#B4BAC6]'
          }`}
        >
          File / Paste JSON
        </button>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="space-y-3">
        {importMethod === 'id' ? (
          <div>
            <label className="block text-xs font-medium text-[#B4BAC6] mb-1">
              Pathbuilder 2e Export JSON ID (Menu → Export Character → Export JSON)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={pbIdInput}
              onChange={(e) => setPbIdInput(e.target.value)}
              placeholder="e.g. 123456"
              className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
            />
            {/^[0-9]{1,10}$/.test(pbIdInput.trim()) && (
              <a href={`https://pathbuilder2e.com/json.php?id=${pbIdInput.trim()}`} target="_blank" rel="noopener noreferrer" className="text-xs text-[#E5B85C] underline inline-block mt-2">Open raw JSON in Pathbuilder</a>
            )}
            <p className="text-xs text-[#9CA3AF] mt-2">If automatic import fails, open the raw JSON link, copy or save the JSON, and select File / Paste JSON.</p>
          </div>
        ) : (
          <div className="space-y-2">
            <label className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#E5B85C] cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Upload .json File</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => handleFileUpload(e, 'new')}
                className="hidden"
              />
            </label>
            <p className="text-xs text-[#9CA3AF]">In Pathbuilder: Menu → Export Character → Export JSON. Open its JSON link if only an ID is shown, then copy or save the complete JSON.</p>
            <textarea
              rows={4}
              value={rawJsonInput}
              onChange={(e) => setRawJsonInput(e.target.value)}
              placeholder='Paste raw Pathbuilder 2e JSON here ({"success":true,"build":{...}})'
              className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-xs font-mono text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
            />
          </div>
        )}

        <label className="block text-xs text-[#B4BAC6]">
            Cleric doctrine (confirm only if this export is a Cleric)
            <select value={importDoctrine} onChange={e => { const v = e.target.value; setImportDoctrine(v === 'Warpriest' || v === 'Cloistered Cleric' ? v : ''); }} className="w-full mt-1 px-3 py-2 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
              <option value="">Not confirmed / not applicable</option>
              <option value="Warpriest">Warpriest</option>
              <option value="Cloistered Cleric">Cloistered Cleric</option>
            </select>
          </label>
        <div>
          <label className="block text-xs font-medium text-[#B4BAC6] mb-1">
            Pathfinder Society Faction
          </label>
          <select
            value={newFaction}
            onChange={(e) => setNewFaction(e.target.value as PfsFaction)}
            className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
          >
            {FACTIONS.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>

        <label className="block text-xs text-[#B4BAC6]">
          Confirm Fighter mastery group (optional, level 5+ source build)
          <select value={importFighterGroup} onChange={e=>{const v=e.target.value; setImportFighterGroup(isFighterWeaponGroup(v)?v:'');}}
            className="w-full mt-1 px-3 py-2 min-h-[42px] rounded-md bg-[#1A1F2B] border border-white/15 text-xs text-[#F3F4F6]">
            <option value="">Unconfirmed — category rank only when resliced</option>
            {FIGHTER_WEAPON_GROUPS.map(g=><option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label className="flex items-start gap-2.5 rounded-lg bg-[#11141B] border border-[#D4A24C]/30 p-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={autoScaleToPartyLevel}
            onChange={(e) => setAutoScaleToPartyLevel(e.target.checked)}
            className="mt-0.5 accent-[#D4A24C] w-4 h-4 shrink-0"
          />
          <span className="text-xs leading-relaxed">
            <span className="font-semibold text-[#E5B85C] block">
              Auto-scale to party level (Level {targetPartyLevel}) &amp; audit equipment wealth
            </span>
            <span className="text-[#9CA3AF]">
              Higher-level builds (e.g. Level 20) slice down to Level {targetPartyLevel}, unlock planned feats/boosts/spells as you level up, and swap out-of-band gear for PF2e starting cash in your Campaign Treasury.
            </span>
          </span>
        </label>
      </div>

      {/* Player-Authored Story Identity */}
      <div className="space-y-2.5">
        <div>
          <label className="block text-xs font-medium text-[#B4BAC6] mb-1">
            Physical Description (incorporated into story &amp; NPC reactions)
          </label>
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Appearance, armor, distinctive gear, mannerisms..."
            className="w-full px-3 py-2 min-h-[42px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#B4BAC6] mb-1">
            Short Background Summary
          </label>
          <textarea
            rows={2}
            value={newBackground}
            onChange={(e) => setNewBackground(e.target.value)}
            placeholder="Where they came from on Golarion and why they joined the Pathfinder Society..."
            className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#B4BAC6] mb-1">
            Personal Story Hooks (optional)
          </label>
          <input
            type="text"
            value={newHooks}
            onChange={(e) => setNewHooks(e.target.value)}
            placeholder="Rivals, mentors, unanswered mysteries..."
            className="w-full px-3 py-2 min-h-[42px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
          />
        </div>
      </div>
    </div>

    {importError && (
      <div className="flex items-center gap-2 text-xs text-[#E26A66] bg-[#E26A66]/10 border border-[#E26A66]/30 rounded-md px-3 py-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{importError}</span>
      </div>
    )}

    <div className="flex justify-end gap-2">
      <button
        type="button"
        onClick={() => {
          setShowImport(false);
          onCloseDefaultImport?.();
        }}
        className="px-4 py-2 min-h-[44px] rounded-md bg-white/5 hover:bg-white/10 text-xs font-medium text-[#B4BAC6]"
      >
        Cancel
      </button>
      <button
        type="button"
        disabled={importBusy}
        onClick={handleImportNew}
        className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold disabled:opacity-50"
      >
        <Download className="w-4 h-4" />
        <span>{importBusy ? 'Importing…' : 'Add Agent to Lodge'}</span>
      </button>
    </div>
  </section>
  );
}

export function PathbuilderUpdatePanel({ workflow, selected }: {
  workflow: RosterPathbuilderWorkflow;
  selected: CharacterSheet;
}) {
  const { setShowUpdateMerge, updatePbId, setUpdatePbId, updateRawJson, setUpdateRawJson, updateFighterGroup, setUpdateFighterGroup, updateDoctrine, setUpdateDoctrine, updateBusy, updateError, pendingMerge, setPendingMerge, handleFileUpload, handlePreviewUpdateMerge, handleConfirmUpdateMerge } = workflow;
  return (
    <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/40 p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#E5B85C]">
          Update {selected.name} from Pathbuilder 2e (Preserves Bio &amp; History)
        </h3>
        <button
          type="button"
          onClick={() => setShowUpdateMerge(false)}
          className="text-xs text-[#9CA3AF] hover:text-white"
        >
          Close
        </button>
      </div>

      {!pendingMerge ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              inputMode="numeric"
              value={updatePbId}
              onChange={(e) => setUpdatePbId(e.target.value)}
              placeholder="Pathbuilder Export ID (e.g. 123456)"
              className="px-3 py-2 min-h-[42px] rounded-md bg-[#1A1F2B] border border-white/15 text-xs text-[#F3F4F6]"
            />
            <label className="inline-flex items-center justify-center gap-2 px-3 py-2 min-h-[42px] rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#B4BAC6] cursor-pointer">
              <FileJson className="w-4 h-4 text-[#D4A24C]" />
              <span>Or Upload Updated .json</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => handleFileUpload(e, 'update')}
                className="hidden"
              />
            </label>
          </div>
          {/^[0-9]{1,10}$/.test(updatePbId.trim()) && (
            <a href={`https://pathbuilder2e.com/json.php?id=${updatePbId.trim()}`} target="_blank" rel="noopener noreferrer" className="text-xs text-[#E5B85C] underline">Open raw Pathbuilder JSON to copy or save</a>
          )}
          <textarea
            rows={2}
            value={updateRawJson}
            onChange={(e) => setUpdateRawJson(e.target.value)}
            placeholder="Or paste updated Pathbuilder JSON..."
            className="w-full px-3 py-2 rounded-md bg-[#1A1F2B] border border-white/15 text-xs font-mono text-[#F3F4F6]"
          />
          {selected.className==='Fighter' && (<label className="block text-xs text-[#B4BAC6]">
      Confirm Fighter mastery group (optional, level 5+ source build)
      <select value={updateFighterGroup} onChange={e=>{const v=e.target.value; setUpdateFighterGroup(isFighterWeaponGroup(v)?v:'');}}
        className="w-full mt-1 px-3 py-2 min-h-[42px] rounded-md bg-[#1A1F2B] border border-white/15 text-xs text-[#F3F4F6]">
        <option value="">Unconfirmed — category rank only when resliced</option>
        {FIGHTER_WEAPON_GROUPS.map(g=><option key={g} value={g}>{g}</option>)}
      </select>
    </label>)}
          <label className="block text-xs text-[#B4BAC6]">
        Cleric doctrine (confirm only if this export is a Cleric)
        <select value={updateDoctrine} onChange={e => { const v = e.target.value; setUpdateDoctrine(v === 'Warpriest' || v === 'Cloistered Cleric' ? v : ''); }} className="w-full mt-1 px-3 py-2 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
          <option value="">Not confirmed / not applicable</option>
          <option value="Warpriest">Warpriest</option>
          <option value="Cloistered Cleric">Cloistered Cleric</option>
        </select>
      </label>
          {updateError && <p className="text-xs text-[#E26A66]">{updateError}</p>}
          <button
            type="button"
            disabled={updateBusy}
            onClick={handlePreviewUpdateMerge}
            className="px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold"
          >
            {updateBusy ? 'Comparing…' : 'Preview Before → After Diff'}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            {pendingMerge.diffs.map((d, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between text-xs bg-[#1A1F2B] px-3 py-2 rounded border border-white/10">
                <span className="font-medium text-[#B4BAC6]">{d.field}</span>
                <span className="tabular-nums">
                  <span className="text-[#9CA3AF]">{d.before}</span>
                  <span className="mx-2 text-[#D4A24C]">→</span>
                  <span className="text-[#62C38E] font-semibold">{d.after}</span>
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#9CA3AF]">
            Physical description, background, personal hooks, faction, and campaign history will remain intact.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleConfirmUpdateMerge}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md bg-[#62C38E] text-[#11141B] text-xs font-semibold"
            >
              <Check className="w-4 h-4" />
              <span>Apply Merged Update</span>
            </button>
            <button
              type="button"
              onClick={() => setPendingMerge(null)}
              className="px-3 py-2 min-h-[40px] rounded-md bg-white/5 text-xs text-[#B4BAC6]"
            >
              Back
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
