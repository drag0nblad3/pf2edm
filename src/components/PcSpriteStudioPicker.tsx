import React, { useEffect, useMemo, useState } from 'react';
import { Check, Sparkles, Wand2 } from 'lucide-react';
import type { CharacterSheet } from '../types/pf2e';
import {
  PC_SPRITE_ANCESTRIES,
  PC_SPRITE_ARCHETYPES,
  resolvePcSpriteDataUrl,
  usePcSprite,
} from '../data/pcSpriteAtlas';
import {
  inferPcSpriteSelection,
  matchPcSpriteArchetype,
  type PcSpriteAncestry,
  type PcSpriteArchetypeId,
  type PcSpriteGender,
  type PcSpriteSelection,
} from '../lib/pcSpriteMatcher';
import { SKIN_PALETTES, type SkinPaletteId } from '../lib/pcSpritePaletteSwap';

const ARCHETYPE_GROUPS = ['Frontline', 'Agile & Ranged', 'Specialists', 'Spell Traditions'] as const;

function variantLabel(ancestry: PcSpriteAncestry, gender: PcSpriteGender, compact = false): string {
  if (ancestry === 'leshy') {
    if (compact) return gender === 'male' ? 'Leaf' : 'Fungus';
    return gender === 'male' ? 'Leaf / Root' : 'Fungus / Vine';
  }
  if (ancestry === 'automaton') {
    if (compact) return gender === 'male' ? 'Van' : 'Art';
    return gender === 'male' ? 'Vanguard' : 'Artisan';
  }
  if (ancestry === 'skeleton') {
    if (compact) return gender === 'male' ? 'Brd' : 'Lth';
    return gender === 'male' ? 'Broad' : 'Lithe';
  }
  if (ancestry === 'poppet') {
    if (compact) return gender === 'male' ? 'Stitch' : 'Windup';
    return gender === 'male' ? 'Stitched' : 'Clockwork';
  }
  if (ancestry === 'conrasu') {
    if (compact) return gender === 'male' ? 'Oak' : 'Willow';
    return gender === 'male' ? 'Corrector (Oak)' : 'Shaper (Willow)';
  }
  if (ancestry === 'awakened_animal') {
    if (compact) return gender === 'male' ? 'Set A' : 'Set B';
    return gender === 'male' ? 'Wild Set A' : 'Wild Set B';
  }
  if (compact) return gender === 'male' ? 'M' : 'F';
  return gender === 'male' ? 'Male' : 'Female';
}

function selectionFromSheet(sheet: Pick<CharacterSheet, 'ancestry' | 'heritage' | 'className' | 'subclass' | 'equipment' | 'shield' | 'weapons' | 'spellcasters' | 'pcSprite'>): PcSpriteSelection {
  if (sheet.pcSprite) return sheet.pcSprite;
  const inferred = inferPcSpriteSelection({
    ancestry: sheet.ancestry,
    heritage: sheet.heritage,
    className: sheet.className,
    subclass: sheet.subclass,
    equipment: sheet.equipment,
    hasShield: Boolean(sheet.shield),
    weapons: sheet.weapons,
    spellTradition: sheet.spellcasters[0]?.tradition,
  });
  if (inferred) return inferred;
  return {
    ancestry: 'human',
    gender: 'male',
    archetype: matchPcSpriteArchetype({
      className: sheet.className,
      subclass: sheet.subclass,
      equipment: sheet.equipment,
      hasShield: Boolean(sheet.shield),
      weapons: sheet.weapons,
      spellTradition: sheet.spellcasters[0]?.tradition,
    }),
    skinTone: 'default',
  };
}

const ArchetypeThumb: React.FC<{
  ancestry: PcSpriteAncestry;
  gender: PcSpriteGender;
  archetype: PcSpriteArchetypeId;
  skinTone: SkinPaletteId;
  label: string;
  shortLabel: string;
  active: boolean;
  onSelect: () => void;
}> = ({ ancestry, gender, archetype, skinTone, label, shortLabel, active, onSelect }) => {
  const selection = useMemo(
    () => ({ ancestry, gender, archetype, skinTone }),
    [ancestry, gender, archetype, skinTone]
  );
  const src = usePcSprite(selection, 128);
  return (
    <button
      type="button"
      onClick={onSelect}
      title={label}
      className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border transition-colors cursor-pointer ${
        active
          ? 'border-[#D4A24C] bg-[#D4A24C]/18 text-[#F3F4F6]'
          : 'border-white/10 bg-[#11141B] hover:border-white/25 text-[#B4BAC6]'
      }`}
    >
      <div className="w-11 h-14 flex items-end justify-center overflow-hidden">
        {src ? (
          <img
            src={src}
            alt={label}
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain object-bottom drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
          />
        ) : (
          <div className="w-8 h-12 rounded bg-white/5 animate-pulse" />
        )}
      </div>
      <span className="text-[10px] leading-tight font-medium text-center truncate w-full">
        {shortLabel}
      </span>
    </button>
  );
};

export const PcSpriteStudioPicker: React.FC<{
  character: CharacterSheet;
  onApply: (portraitUrl: string, selection: PcSpriteSelection) => void;
  onClose?: () => void;
}> = ({ character, onApply, onClose }) => {
  const [selection, setSelection] = useState<PcSpriteSelection>(() => selectionFromSheet(character));
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    setSelection(selectionFromSheet(character));
  }, [character.id]);

  const previewSrc = usePcSprite(selection, 320);

  const handleAutoMatch = () => {
    const inferred = selectionFromSheet({ ...character, pcSprite: undefined });
    setSelection((prev) => ({ ...inferred, gender: prev.gender, skinTone: prev.skinTone }));
  };

  const handleApply = async () => {
    setApplying(true);
    try {
      const url = await resolvePcSpriteDataUrl(selection, 320);
      if (url) {
        onApply(url, selection);
        onClose?.();
      }
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#D4A24C]/35 bg-[#0F131B] p-3 space-y-3">
      <div className="flex flex-col sm:flex-row gap-3 items-start">
        <div className="w-24 h-32 rounded-lg border border-[#D4A24C]/40 bg-[#171C28] flex items-end justify-center p-1.5 shrink-0 mx-auto sm:mx-0">
          {previewSrc ? (
            <img
              src={previewSrc}
              alt="Selected character token preview"
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain object-bottom drop-shadow-[0_3px_6px_rgba(0,0,0,0.9)]"
            />
          ) : (
            <div className="w-14 h-24 rounded bg-white/5 animate-pulse" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2.5 w-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {PC_SPRITE_ANCESTRIES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelection((s) => ({ ...s, ancestry: a.id }))}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                    selection.ancestry === a.id
                      ? 'bg-[#D4A24C] text-[#11141B] border-[#D4A24C]'
                      : 'bg-[#171C28] text-[#D1D5DB] border-white/15 hover:border-white/30'
                  }`}
                >
                  {a.label}
                </button>
              ))}
              <div className="inline-flex rounded-md border border-white/15 overflow-hidden ml-1">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelection((s) => ({ ...s, gender: g }))}
                    className={`px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      selection.gender === g
                        ? 'bg-[#62C38E]/25 text-[#62C38E]'
                        : 'bg-[#171C28] text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    {variantLabel(selection.ancestry, g)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleAutoMatch}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] font-medium text-[#E5B85C] cursor-pointer"
            >
              <Wand2 className="w-3 h-3" />
              <span>Auto-Match Build</span>
            </button>
          </div>

          {/* Skin Tone Palette Swatches */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
              <span>Skin Tone Palette</span>
              <span className="text-[#E5B85C] font-medium">
                {SKIN_PALETTES.find((p) => p.id === selection.skinTone)?.label ?? 'Original'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {SKIN_PALETTES.map((pal) => {
                const active = selection.skinTone === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    title={pal.label}
                    aria-label={`Skin tone ${pal.label}`}
                    onClick={() => setSelection((s) => ({ ...s, skinTone: pal.id }))}
                    className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                      active
                        ? 'border-[#F5C563] scale-110 ring-2 ring-[#F5C563]/40'
                        : 'border-white/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: pal.swatch }}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#B4BAC6] cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={applying || !previewSrc}
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{applying ? 'Applying...' : 'Apply Character Token'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 16 Fighting Style & Spell School Grid */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        {ARCHETYPE_GROUPS.map((group) => (
          <div key={group} className="space-y-1">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-[#9CA3AF]">
              {group}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {PC_SPRITE_ARCHETYPES.filter((a) => a.group === group).map((arch) => (
                <ArchetypeThumb
                  key={arch.id}
                  ancestry={selection.ancestry}
                  gender={selection.gender}
                  archetype={arch.id}
                  skinTone={selection.skinTone}
                  label={arch.label}
                  shortLabel={arch.shortLabel}
                  active={selection.archetype === arch.id}
                  onSelect={() => setSelection((s) => ({ ...s, archetype: arch.id }))}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export function useBuilderPcSprite(livePreview: CharacterSheet) {
  const [selection, setSelection] = useState<PcSpriteSelection>(() => selectionFromSheet(livePreview));
  const [bakedUrl, setBakedUrl] = useState<string | undefined>(undefined);
  const [manualOverride, setManualOverride] = useState(false);

  const autoKey = `${livePreview.ancestry}|${livePreview.heritage}|${livePreview.className}|${livePreview.subclass ?? ''}|${livePreview.shield?.name ?? ''}|${livePreview.weapons[0]?.name ?? ''}|${livePreview.spellcasters[0]?.tradition ?? ''}`;
  useEffect(() => {
    if (manualOverride) return;
    const next = selectionFromSheet({ ...livePreview, pcSprite: undefined });
    setSelection((prev) =>
      prev.ancestry === next.ancestry && prev.archetype === next.archetype
        ? prev
        : { ...next, gender: prev.gender, skinTone: prev.skinTone }
    );
  }, [autoKey, manualOverride]);

  const updateSelection = (next: PcSpriteSelection, baked?: string, isManual = true) => {
    if (isManual) setManualOverride(true);
    setSelection(next);
    if (baked !== undefined) setBakedUrl(baked);
  };

  return { selection, bakedUrl, setBakedUrl, updateSelection, resetAuto: () => setManualOverride(false) };
}

/** Compact token appearance card rendered in the Character Builder live preview rail. */
export const PcSpriteBuilderCard: React.FC<{
  livePreview: CharacterSheet;
  selection: PcSpriteSelection;
  onChange: (next: PcSpriteSelection, bakedPortraitUrl?: string, isManual?: boolean) => void;
  onAutoReset?: () => void;
}> = ({ livePreview, selection, onChange, onAutoReset }) => {
  const previewSrc = usePcSprite(selection, 320);

  useEffect(() => {
    if (previewSrc) onChange(selection, previewSrc, false);
  }, [previewSrc]);

  const handleAutoStyle = () => {
    onAutoReset?.();
    const next = selectionFromSheet({ ...livePreview, pcSprite: undefined });
    onChange({ ...next, gender: selection.gender, skinTone: selection.skinTone }, undefined, false);
  };

  return (
    <div className="rounded-lg border border-white/10 bg-[#171C28] p-2.5 space-y-2">
      <div className="flex items-center gap-2.5">
        <div className="w-16 h-20 rounded-md border border-[#D4A24C]/35 bg-[#0F131B] flex items-end justify-center p-1 shrink-0">
          {previewSrc ? (
            <img
              src={previewSrc}
              alt={`${livePreview.name} combat token`}
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain object-bottom drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
            />
          ) : (
            <div className="w-10 h-16 rounded bg-white/5 animate-pulse" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E5B85C]">
              <Sparkles className="w-3 h-3" />
              <span>Combat Token</span>
            </span>
            <button
              type="button"
              onClick={handleAutoStyle}
              className="text-[10px] text-[#9CA3AF] hover:text-[#E5B85C] cursor-pointer"
            >
              Auto-match
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {PC_SPRITE_ANCESTRIES.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onChange({ ...selection, ancestry: a.id }, undefined)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium border cursor-pointer ${
                  selection.ancestry === a.id
                    ? 'bg-[#D4A24C] text-[#11141B] border-[#D4A24C]'
                    : 'bg-[#11141B] text-[#B4BAC6] border-white/10'
                }`}
              >
                {a.label}
              </button>
            ))}
            {(['male', 'female'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onChange({ ...selection, gender: g }, undefined)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium border cursor-pointer ${
                  selection.gender === g
                    ? 'bg-[#62C38E]/20 text-[#62C38E] border-[#62C38E]/40'
                    : 'bg-[#11141B] text-[#9CA3AF] border-white/10'
                }`}
              >
                {variantLabel(selection.ancestry, g, true)}
              </button>
            ))}
          </div>
          <select
            aria-label="Combat token fighting style"
            value={selection.archetype}
            onChange={(e) =>
              onChange({ ...selection, archetype: e.target.value as PcSpriteArchetypeId }, undefined)
            }
            className="w-full px-2 py-1 rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
          >
            {PC_SPRITE_ARCHETYPES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[10px] text-[#9CA3AF] shrink-0">Skin</span>
        <div className="flex flex-wrap items-center gap-1 justify-end">
          {SKIN_PALETTES.map((pal) => (
            <button
              key={pal.id}
              type="button"
              title={pal.label}
              aria-label={`Skin tone ${pal.label}`}
              onClick={() => onChange({ ...selection, skinTone: pal.id }, undefined)}
              className={`w-4 h-4 rounded-full border cursor-pointer ${
                selection.skinTone === pal.id
                  ? 'border-[#F5C563] scale-110 ring-1 ring-[#F5C563]'
                  : 'border-white/25'
              }`}
              style={{ backgroundColor: pal.swatch }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
