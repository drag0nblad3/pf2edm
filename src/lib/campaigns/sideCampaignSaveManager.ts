/**
 * Unified 5-slot named save manager and Quick-Resume summary reader for the
 * three standalone side campaigns. Strictly isolated from main Starstone saves.
 */

export type SideCampaignId = 'frontier' | 'tournament' | 'world-beneath' | 'bells' | 'chains';
export type SaveSlotId = 'slot-1' | 'slot-2' | 'slot-3' | 'slot-4' | 'slot-5';

export const SIDE_CAMPAIGN_SLOTS: readonly SaveSlotId[] = [
  'slot-1',
  'slot-2',
  'slot-3',
  'slot-4',
  'slot-5',
];

export interface SideCampaignSlotMeta {
  readonly slotId: SaveSlotId;
  readonly label: string;
  readonly summary: string;
  readonly updatedAtIso: string | null;
  readonly hasData: boolean;
}

export interface QuickResumeDigest {
  readonly campaignId: SideCampaignId;
  readonly activeSlotId: SaveSlotId;
  readonly headline: string;
  readonly subline: string;
  readonly alertText: string | null;
}

const SLOT_INDEX_PREFIX = 'pf2edm.sideCampaigns.activeSlot.v1';
const SLOT_DATA_PREFIX = 'pf2edm.sideCampaigns.save.v1';
const SLOT_META_PREFIX = 'pf2edm.sideCampaigns.meta.v1';

const DEFAULT_LABELS: Record<SaveSlotId, string> = {
  'slot-1': 'Slot 1',
  'slot-2': 'Slot 2',
  'slot-3': 'Slot 3',
  'slot-4': 'Slot 4',
  'slot-5': 'Slot 5',
};

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function getActiveSideSlot(campaignId: SideCampaignId): SaveSlotId {
  if (!canUseStorage()) return 'slot-1';
  try {
    const saved = window.localStorage.getItem(`${SLOT_INDEX_PREFIX}.${campaignId}`);
    if (SIDE_CAMPAIGN_SLOTS.includes(saved as SaveSlotId)) return saved as SaveSlotId;
  } catch {
    // Ignore storage read errors
  }
  return 'slot-1';
}

export function setActiveSideSlot(campaignId: SideCampaignId, slotId: SaveSlotId): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(`${SLOT_INDEX_PREFIX}.${campaignId}`, slotId);
  } catch {
    // Ignore storage write errors
  }
}

export function readSideCampaignSlotRaw(
  campaignId: SideCampaignId,
  slotId: SaveSlotId,
  legacyKey?: string,
): string | null {
  if (!canUseStorage()) return null;
  try {
    const exact = window.localStorage.getItem(`${SLOT_DATA_PREFIX}.${campaignId}.${slotId}`);
    if (exact) return exact;
    if (slotId === 'slot-1' && legacyKey) {
      return window.localStorage.getItem(legacyKey);
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function writeSideCampaignSlotRaw(
  campaignId: SideCampaignId,
  slotId: SaveSlotId,
  rawJson: string,
  meta: { label?: string; summary: string; alertText?: string | null },
  legacyKey?: string,
): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(`${SLOT_DATA_PREFIX}.${campaignId}.${slotId}`, rawJson);
    if (slotId === 'slot-1' && legacyKey) {
      window.localStorage.setItem(legacyKey, rawJson);
    }
    const existingMeta = readSideCampaignSlotMeta(campaignId, slotId);
    const nextMeta = {
      slotId,
      label: meta.label?.trim() || existingMeta.label || DEFAULT_LABELS[slotId],
      summary: meta.summary,
      alertText: meta.alertText ?? null,
      updatedAtIso: new Date().toISOString(),
    };
    window.localStorage.setItem(`${SLOT_META_PREFIX}.${campaignId}.${slotId}`, JSON.stringify(nextMeta));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function renameSideCampaignSlot(
  campaignId: SideCampaignId,
  slotId: SaveSlotId,
  label: string,
): void {
  if (!canUseStorage()) return;
  const trimmed = label.trim().slice(0, 32) || DEFAULT_LABELS[slotId];
  try {
    const existing = readSideCampaignSlotMeta(campaignId, slotId);
    window.localStorage.setItem(
      `${SLOT_META_PREFIX}.${campaignId}.${slotId}`,
      JSON.stringify({
        slotId,
        label: trimmed,
        summary: existing.summary,
        updatedAtIso: existing.updatedAtIso,
      }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function clearSideCampaignSlot(
  campaignId: SideCampaignId,
  slotId: SaveSlotId,
  legacyKey?: string,
): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.removeItem(`${SLOT_DATA_PREFIX}.${campaignId}.${slotId}`);
    window.localStorage.removeItem(`${SLOT_META_PREFIX}.${campaignId}.${slotId}`);
    if (slotId === 'slot-1' && legacyKey) {
      window.localStorage.removeItem(legacyKey);
    }
  } catch {
    // Ignore storage errors
  }
}

export function readSideCampaignSlotMeta(
  campaignId: SideCampaignId,
  slotId: SaveSlotId,
  legacyKey?: string,
): SideCampaignSlotMeta & { alertText?: string | null } {
  if (!canUseStorage()) {
    return {
      slotId,
      label: DEFAULT_LABELS[slotId],
      summary: 'Empty slot',
      updatedAtIso: null,
      hasData: false,
      alertText: null,
    };
  }
  try {
    const rawData = readSideCampaignSlotRaw(campaignId, slotId, legacyKey);
    const metaRaw = window.localStorage.getItem(`${SLOT_META_PREFIX}.${campaignId}.${slotId}`);
    if (metaRaw) {
      const parsed = JSON.parse(metaRaw) as Partial<SideCampaignSlotMeta & { alertText?: string | null }>;
      return {
        slotId,
        label: parsed.label || DEFAULT_LABELS[slotId],
        summary: parsed.summary || (rawData ? 'Saved campaign' : 'Empty slot'),
        updatedAtIso: parsed.updatedAtIso ?? null,
        hasData: Boolean(rawData),
        alertText: parsed.alertText ?? null,
      };
    }
    return {
      slotId,
      label: DEFAULT_LABELS[slotId],
      summary: rawData ? 'Saved campaign' : 'Empty slot',
      updatedAtIso: null,
      hasData: Boolean(rawData),
      alertText: null,
    };
  } catch {
    return {
      slotId,
      label: DEFAULT_LABELS[slotId],
      summary: 'Empty slot',
      updatedAtIso: null,
      hasData: false,
      alertText: null,
    };
  }
}

export function listSideCampaignSlots(
  campaignId: SideCampaignId,
  legacyKey?: string,
): SideCampaignSlotMeta[] {
  return SIDE_CAMPAIGN_SLOTS.map((slotId) => readSideCampaignSlotMeta(campaignId, slotId, legacyKey));
}

export function readAllQuickResumeDigests(): Record<SideCampaignId, QuickResumeDigest> {
  const defaults: Record<SideCampaignId, { headline: string; subline: string; legacyKey: string }> = {
    frontier: {
      headline: 'Week 1 · Spring · Fort Wayfarer',
      subline: 'Lv 1 Charter · 90 sites across 8 territories',
      legacyKey: 'pf2edm.frontier.sandbox.v1',
    },
    tournament: {
      headline: 'Stop 1 · Alkenstar Smokeside',
      subline: 'Lv 1 Squad · 10-stop Golarion World Circuit',
      legacyKey: 'pf2edm.tournament.sandbox.v1',
    },
    'world-beneath': {
      headline: 'Nar-Voth · Gateworks Descent',
      subline: 'Lv 1 Delve · 22 floors & 14 puzzle machines',
      legacyKey: 'pf2edm.worldbeneath.sandbox.v1',
    },
    bells: {
      headline: 'Act I · Mist-Cedar Harbor',
      subline: 'Lv 1 Pilgrimage · 0/6 Ward-Bells · Spirit Harmony',
      legacyKey: 'pf2edm.bells.sandbox.v1',
    },
    chains: {
      headline: 'Act I · Sunken Proscenium',
      subline: 'Lv 1 Cell · Heat 1/6 (Ghost Cell) · 0/6 Loopholes',
      legacyKey: 'pf2edm.chains.sandbox.v1',
    },
  };

  const out = {} as Record<SideCampaignId, QuickResumeDigest>;
  (['frontier', 'tournament', 'world-beneath', 'bells', 'chains'] as const).forEach((cid) => {
    const activeSlotId = getActiveSideSlot(cid);
    const meta = readSideCampaignSlotMeta(cid, activeSlotId, defaults[cid].legacyKey);
    out[cid] = {
      campaignId: cid,
      activeSlotId,
      headline: meta.hasData ? `${meta.label}` : defaults[cid].headline,
      subline: meta.hasData ? meta.summary : defaults[cid].subline,
      alertText: meta.alertText ?? null,
    };
  });
  return out;
}
