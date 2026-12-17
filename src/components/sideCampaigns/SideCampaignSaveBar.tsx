import React, { useState } from 'react';
import {
  listSideCampaignSlots,
  renameSideCampaignSlot,
  type SaveSlotId,
  type SideCampaignId,
} from '../../lib/campaigns/sideCampaignSaveManager';
import { playSideCampaignSfx, sideCampaignSfx } from '../../lib/campaigns/sideCampaignSfx';

interface SideCampaignSaveBarProps {
  campaignId: SideCampaignId;
  activeSlot: SaveSlotId;
  legacyKey?: string;
  onSelectSlot: (slotId: SaveSlotId) => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => { ok: boolean; message: string };
  onResetSlot: () => void;
}

export const SideCampaignSaveBar: React.FC<SideCampaignSaveBarProps> = ({
  campaignId,
  activeSlot,
  legacyKey,
  onSelectSlot,
  onExportJson,
  onImportJson,
  onResetSlot,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [jsonBuffer, setJsonBuffer] = useState('');
  const [slotNameInput, setSlotNameInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => sideCampaignSfx.isMuted());
  const [, setMetaVersion] = useState(0);

  const slots = listSideCampaignSlots(campaignId, legacyKey);
  const activeMeta = slots.find((s) => s.slotId === activeSlot) ?? slots[0];

  const handleOpenDrawer = () => {
    setSlotNameInput(activeMeta.label);
    setJsonBuffer(onExportJson());
    setFeedback(null);
    setDrawerOpen((prev) => !prev);
  };

  const handleCopyExport = async () => {
    const payload = onExportJson();
    setJsonBuffer(payload);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
        setFeedback('Copied save JSON to clipboard.');
      } else {
        setFeedback('Export JSON ready in the box below.');
      }
      playSideCampaignSfx('receiptStamp');
    } catch {
      setFeedback('Export JSON ready in the box below.');
    }
  };

  const handleImport = () => {
    const res = onImportJson(jsonBuffer);
    setFeedback(res.message);
    if (res.ok) {
      playSideCampaignSfx('receiptStamp');
      setMetaVersion((v) => v + 1);
    }
  };

  const handleRename = () => {
    renameSideCampaignSlot(campaignId, activeSlot, slotNameInput);
    setFeedback('Updated save slot name.');
    setMetaVersion((v) => v + 1);
  };

  return (
    <div className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[#9CA3AF] font-medium mr-1">Save Slot:</span>
          {slots.map((slot) => {
            const active = slot.slotId === activeSlot;
            return (
              <button
                key={slot.slotId}
                type="button"
                onClick={() => {
                  onSelectSlot(slot.slotId);
                  setDrawerOpen(false);
                }}
                className={`px-2.5 py-1 rounded border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-medium'
                    : 'border-white/10 bg-[#151A24] text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {slot.label}
              </button>
            );
          })}
          <span className="text-[#9CA3AF] hidden md:inline ml-1 truncate max-w-xs">
            {activeMeta.summary}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const nextMuted = sideCampaignSfx.toggleMute();
              setMuted(nextMuted);
              if (!nextMuted) playSideCampaignSfx('scoutPing');
            }}
            className="px-2.5 py-1 rounded border border-white/10 bg-[#151A24] text-[#CBD5E1] hover:border-white/25 whitespace-nowrap shrink-0"
          >
            {muted ? 'Audio: Muted' : 'Audio: On'}
          </button>
          <button
            type="button"
            onClick={handleOpenDrawer}
            className="px-2.5 py-1 rounded border border-white/15 bg-[#151A24] text-[#CBD5E1] hover:border-[#D4A24C] whitespace-nowrap shrink-0"
          >
            {drawerOpen ? 'Close Save Tools' : 'Manage / JSON'}
          </button>
          <button
            type="button"
            onClick={() => {
              onResetSlot();
              setDrawerOpen(false);
            }}
            className="px-2.5 py-1 rounded border border-white/10 bg-[#151A24] text-[#9CA3AF] hover:text-[#F87171] whitespace-nowrap shrink-0"
          >
            Reset Slot
          </button>
        </div>
      </div>

      {drawerOpen && (
        <div className="border-t border-white/10 pt-2.5 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={slotNameInput}
              onChange={(e) => setSlotNameInput(e.target.value)}
              maxLength={32}
              placeholder="Slot name..."
              aria-label="Save slot label"
              className="px-2.5 py-1 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6] text-xs w-48"
            />
            <button
              type="button"
              onClick={handleRename}
              className="px-2.5 py-1 rounded border border-white/15 bg-[#151A24] text-[#CBD5E1] hover:border-[#D4A24C] whitespace-nowrap shrink-0"
            >
              Rename Slot
            </button>
            <button
              type="button"
              onClick={() => void handleCopyExport()}
              className="px-2.5 py-1 rounded border border-[#52C28E]/50 bg-[#52C28E]/12 text-[#A7F3D0] hover:bg-[#52C28E]/20 whitespace-nowrap shrink-0"
            >
              Copy Export JSON
            </button>
            <button
              type="button"
              onClick={handleImport}
              className="px-2.5 py-1 rounded border border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] hover:bg-[#D4A24C]/30 whitespace-nowrap shrink-0"
            >
              Import JSON into Slot
            </button>
          </div>
          <textarea
            value={jsonBuffer}
            onChange={(e) => setJsonBuffer(e.target.value)}
            rows={3}
            aria-label="Save JSON payload"
            className="w-full rounded border border-white/10 bg-[#151A24] p-2 font-mono text-[11px] text-[#CBD5E1]"
          />
          {feedback && <p className="text-[11px] text-[#F5D38E]">{feedback}</p>}
        </div>
      )}
    </div>
  );
};
