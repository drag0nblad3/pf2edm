import {activeCompanion,advanceCompanion,callCompanion,canAdvanceCompanion,companionChoices} from '../lib/activeCompanion';
import {companionOptionLabel} from '../lib/companionPresets';
import {supportMark} from '../lib/optionSupport';
import {bardedProfile,bardingOptions,changeBarding} from "../lib/barding";
import type {PartyStores} from './RosterInventoryExtras';
import {stock,buyMount} from '../lib/stable';
import React, { useMemo, useState } from 'react';
import { Grid2x2, ImagePlus, Trash2, Wand2 } from 'lucide-react';
import type { CharacterSheet, CompanionKind, CompanionProfile } from '../types/pf2e';
import { resolveRequestedTokenAsset } from '../data/tokenAssets';
import { resolveCompanionSpriteUri } from '../data/companionSpriteMetadata';
import { compressUploadedPortraitFile, getCharacterInitials, useTransparentTokenSrc } from '../lib/portraitRenderer';
import { formatMod } from '../lib/pf2eRules';
import { CompanionSheetFields } from './RosterCharacterFacts';
import { BuilderCompanionArtPicker } from './BuilderCompanionArtPicker';
import { parseCompanionSpriteUri } from '../data/companionSpriteMetadata';
import { CompanionSpritePicker } from './CompanionSpritePicker';
import {
  ANIMAL_COMPANION_PRESETS,
  EIDOLON_PRESETS,
  createAnimalCompanion,
  acquireNativeEidolon,
  canAcquireNativeEidolon,
  createFamiliar,
  hasMatureCompanionFeat,
} from '../lib/pf2eCompanions';

/** Draft state stays at roster scope so switching tabs does not reset it. */
export function useRosterCompanions(selected: CharacterSheet | undefined, stores: Pick<PartyStores,'goldGp'|'spend'> | undefined, onUpdateCharacter: (character: CharacterSheet) => void, setPortraitNote: (note: { tone: 'ok' | 'err'; text: string } | null) => void) {
  const [compKind, setCompKind] = useState<CompanionKind>('animal_companion');
  const [compSubtype, setCompSubtype] = useState<string>('Wolf');
  const [compName, setCompName] = useState<string>('');
  const [compMature, setCompMature] = useState<boolean>(false);
  const [compMount, setCompMount] = useState<boolean>(false);

  const handleRequestCompanionArt = (compId: string) => {
    if (!selected) return;
    onUpdateCharacter({
      ...selected,
      companions: (selected.companions ?? []).map(c => {
        if (c.id !== compId) return c;
        const pending = c.tokenArtRequest && !resolveRequestedTokenAsset(c.tokenArtRequest.id);
        return { ...c, tokenArtRequest: pending ? undefined : { id: crypto.randomUUID(), requestedAt: new Date().toISOString() } };
      }),
    });
  };

  const handleUploadCompanionPortrait = async (compId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selected) return;
    try {
      const compressed = await compressUploadedPortraitFile(file);
      onUpdateCharacter({
        ...selected,
        companions: (selected.companions ?? []).map((c) =>
          c.id === compId ? { ...c, portraitUrl: compressed, companionSpriteOverride:undefined, tokenArtRequest: undefined } : c
        ),
      });
    } catch (err) {
      setPortraitNote({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Could not import companion portrait.',
      });
    }
  };

  const [compArt,setCompArt]=useState<{scope:string;url:string}>();
  const artScope=JSON.stringify([selected?.id,compKind,compSubtype]);
  const companionPreview=useMemo(()=>{
    if (!selected) return undefined;
    const created =
      compKind === 'eidolon'
        ? acquireNativeEidolon(selected.className, compSubtype, selected.level, selected.maxHp, selected.companions, compName)
        : compKind === 'familiar'
        ? createFamiliar(selected.level, selected.ac, compName.trim() || 'Pip')
        : createAnimalCompanion(compSubtype, selected.level, {
            name: compName,
            isMature: hasMatureCompanionFeat(selected.feats, selected.level),
            isMount: compMount,
          });
    if(!created)return undefined;
    const url=compArt?.scope===artScope?compArt.url:undefined;
    return parseCompanionSpriteUri(url)?{...created,portraitUrl:url,companionSpriteOverride:true}:created;
  },[selected,compKind,compSubtype,compName,compMount,compArt,artScope]);
  const handleAddCompanion = () => {
    if (!selected || !companionPreview) return;
    onUpdateCharacter({
      ...selected,
      companions: [...(selected.companions ?? []), companionPreview],
    });
    setCompName('');
    setCompArt(undefined);
  };

  const handleRemoveCompanion = (compId: string) => {
    if (!selected) return;
    onUpdateCharacter({
      ...selected,
      companions: (selected.companions ?? []).filter((c) => c.id !== compId),
    });
  };

  const handleSelectCompanionSprite = (compId: string, portraitUrl: string, override=true) => {
    if (!selected) return;
    onUpdateCharacter({
      ...selected,
      companions: (selected.companions ?? []).map((c) =>
        c.id === compId ? { ...c, portraitUrl, companionSpriteOverride:override||undefined, tokenArtRequest: undefined } : c
      ),
    });
  };

  return {
    affords:(gp:number)=>!!stores&&stores.goldGp>=gp,
    armor:(pet:string,id:string)=>{stores?.spend(pc=>changeBarding(pc,pet,id));},
    buy:(id:string)=>{if(stores&&!stores.spend(pc=>buyMount(pc,id,compName)))setCompName('');},
    stable:(id:string)=>selected&&onUpdateCharacter({...selected,companions:selected.companions?.map(c=>c.id===id?{...c,stabled:!c.stabled}:c)}),
    call:(id:string)=>selected&&onUpdateCharacter(callCompanion(selected,id)),
    advance:(id:string,choice:'Nimble'|'Savage')=>selected&&onUpdateCharacter(advanceCompanion(selected,id,choice)),
    toggleRiding:(id:string)=>selected&&onUpdateCharacter({...selected,companions:selected.companions?.map(c=>({...c,startMounted:c.id===id&&!c.startMounted||undefined}))}),
    compKind,
    setCompKind,
    compSubtype,
    setCompSubtype,
    compName,
    setCompName,
    compMature,
    setCompMature,
    compMount,
    setCompMount,
    handleRequestCompanionArt,
    handleUploadCompanionPortrait,
    handleSelectCompanionSprite,
    companionPreview,
    selectNewCompanionArt:(url:string)=>setCompArt({scope:artScope,url}),
    resetNewCompanionArt:()=>setCompArt(undefined),
    handleAddCompanion,
    handleRemoveCompanion,
  };
}

const CompanionAvatarBadge: React.FC<{ comp: CompanionProfile }> = ({ comp }) => {
  const effectiveSrc = comp.portraitUrl ?? resolveCompanionSpriteUri(comp);
  const resolvedSrc = useTransparentTokenSrc(effectiveSrc);
  if (resolvedSrc) {
    return (
      <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-[#62C38E]/50 shrink-0 bg-[#1A1F2B] flex items-center justify-center p-0.5">
        <img
          src={resolvedSrc}
          alt={comp.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain"
        />
      </div>
    );
  }
  return (
    <div
      className="w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs text-[#F3F4F6] ring-2 ring-[#62C38E]/50 shrink-0"
      style={{ backgroundColor: comp.portraitColor || '#264438' }}
    >
      {getCharacterInitials(comp.name)}
    </div>
  );
};

export function RosterCompanionsPanel({ selected, workflow }: {
  selected: CharacterSheet;
  workflow: ReturnType<typeof useRosterCompanions>;
}) {
  const { compKind, setCompKind, compSubtype, setCompSubtype, compName, setCompName, compMount, setCompMount, handleRequestCompanionArt, handleUploadCompanionPortrait, handleSelectCompanionSprite, handleAddCompanion, handleRemoveCompanion } = workflow;
  const [openSpritePickerId, setOpenSpritePickerId] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <details className="rounded border border-white/15 p-2 text-xs">
        <summary>Stable · buy with the party’s gold</summary>
        <p className="my-2">Use the companion name below or leave it blank. Riding animals panic in battle. War mounts are trained for combat.</p>
        <div className="flex flex-wrap gap-2">{stock.map(m=><button type="button" key={m.id} disabled={!workflow.affords(m.gp)}
          onClick={()=>workflow.buy(m.id)} className="rounded border border-white/20 p-2 disabled:opacity-40">{m.name} · {m.gp} gp</button>)}</div>
      </details>
      {(selected.companions ?? []).length === 0 ? (
        <p className="text-xs md:text-sm text-[#9CA3AF]">
          No Animal Companion, Eidolon, or Familiar attached yet. Add one below—Pathbuilder exports with pets or Summoner/Beastmaster feats auto-attach here too!
        </p>
      ) : (
        <div className="space-y-2.5">
          {(selected.companions ?? []).map(bardedProfile).map((comp) => (
            <div
              key={comp.id}
              className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <CompanionAvatarBadge comp={comp} />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-[#F3F4F6]">
                      {comp.name}{' '}
                      <span className="font-sans text-xs font-normal text-[#E5B85C]">
                        · {comp.subtype} ({comp.kind === 'eidolon' ? 'Eidolon · Shared HP' : comp.kind === 'familiar' ? 'Familiar Minion' : comp.constructPrototype ? 'Construct Companion' : 'Animal Companion'})
                      </span>
                    </div>
                    <div className="text-[#9CA3AF] tabular-nums mt-0.5">
                      Size {comp.size} · {comp.kind === 'eidolon' ? `Shared HP ${selected.maxHp}` : `HP ${comp.maxHp}`} · AC {comp.ac} · Speed {comp.speedFt} ft · {comp.vision} vision
                      {comp.isMature ? ' · Mature (Free Action)' : ''}
                      <div className="flex flex-wrap gap-2">{bardingOptions(comp).map(g=><button type="button" key={g.id} disabled={!g.owned&&!workflow.affords(g.gp)} className="py-1 underline disabled:opacity-40" onClick={()=>workflow.armor(comp.id,g.id)}>{g.equipped?"Remove":g.owned?"Equip":"Buy"} {g.name} barding {!g.owned&&g.gp+" gp"}</button>)}</div>
                      {comp.purchasedMount&&<button type="button" className="ml-2 underline" onClick={()=>workflow.stable(comp.id)}>{comp.stabled?'Bring along':'Leave at stable'}</button>}
                      {comp.animalAdvancement?' · '+comp.animalAdvancement:''}
                      {companionChoices(selected).some(c=>c.id===comp.id)&&(activeCompanion(selected)?.id===comp.id?<span className="ml-2 text-[#E5B85C]">Active</span>
                        :<button type="button" className="ml-2 py-1 underline" title="Takes 1 minute. It comes along to the next fight." onClick={()=>workflow.call(comp.id)}>Call this companion</button>)}
                      {canAdvanceCompanion(selected,comp)&&<span className="block py-1 text-[#E5B85C]">It can grow further:{(['Nimble','Savage'] as const).map(choice=>
                        <button type="button" key={choice} className="ml-2 min-h-[44px] underline" onClick={()=>workflow.advance(comp.id,choice)}>{choice}</button>)}</span>}
                      {comp.isMount ? ' · Mount' : ''}
                      {comp.kind==='animal_companion'&&<label className="block py-1 text-[#E5B85C]">
                        <input type="checkbox" checked={!!comp.startMounted} onChange={()=>workflow.toggleRiding(comp.id)}/> Start mounted when space and size allow
                      </label>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setOpenSpritePickerId((prev) => (prev === comp.id ? null : comp.id))}
                    className={`inline-flex items-center gap-1 px-2 py-1.5 rounded text-[11px] cursor-pointer whitespace-nowrap ${
                      openSpritePickerId === comp.id
                        ? 'bg-[#D4A24C] text-[#11141B] font-semibold'
                        : 'bg-white/5 hover:bg-white/10 text-[#E5B85C]'
                    }`}
                    title="Choose from 96 companion, construct, eidolon, familiar & class sprites"
                  >
                    <Grid2x2 className="w-3.5 h-3.5" />
                    <span>Sprites</span>
                  </button>
                  <label
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#E5B85C] cursor-pointer whitespace-nowrap"
                    title="Import companion art token"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Art</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleUploadCompanionPortrait(comp.id, e)}
                      className="hidden"
                    />
                  </label>
                  <button type="button" onClick={() => handleRequestCompanionArt(comp.id)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#E5B85C] cursor-pointer"
                    title="Queue or cancel external companion token art">
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>{comp.tokenArtRequest && !resolveRequestedTokenAsset(comp.tokenArtRequest.id) ? 'Cancel request' : 'Request art'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveCompanion(comp.id)}
                    className="p-2 rounded bg-white/5 hover:bg-[#E26A66]/20 text-[#9CA3AF] hover:text-[#E26A66]"
                    title="Remove companion"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {openSpritePickerId === comp.id && (
                <CompanionSpritePicker
                  companion={comp}
                  onSelect={(url) => handleSelectCompanionSprite(comp.id, url)}
                  onAutoMatch={()=>handleSelectCompanionSprite(comp.id,resolveCompanionSpriteUri(comp),false)}
                  onClose={() => setOpenSpritePickerId(null)}
                />
              )}

              <CompanionSheetFields companion={comp} owner={selected}/>
              {comp.weapons.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {comp.weapons.map((w) => (
                    <span key={w.id} className="font-mono text-[11px] text-[#E5B85C] bg-[#1A1F2B] px-2 py-1 rounded">
                      {w.name} {formatMod(w.attackBonus)} ({w.damageDice}d{w.damageDie}+{w.damageBonus} {w.damageType})
                    </span>
                  ))}
                </div>
              )}
              {comp.supportBenefit && (
                <p className="text-[#62C38E]">
                  <strong>Support Benefit (1◆):</strong> {comp.supportBenefit}
                </p>
              )}
              {comp.specialAbilities && comp.specialAbilities.length > 0 && (
                <div className="text-[11px] text-[#9CA3AF]">
                  {comp.specialAbilities.join(' · ')}
                </div>
              )}
              {comp.dailyAbilities && comp.dailyAbilities.length > 0 && (
                <div className="text-[11px] text-[#9DB4FF]">Today: {comp.dailyAbilities.join(' · ')}</div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Companion / Eidolon / Familiar Form */}
      <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/35 p-3.5 space-y-3">
        <div className="text-xs font-semibold text-[#E5B85C]">
          Attach Animal Companion, Eidolon, or Familiar (Auto-Scaled to Level {selected.level})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={compKind}
            onChange={(e) => {
              const k = e.target.value as CompanionKind;
              setCompKind(k);
              if (k === 'eidolon') setCompSubtype(EIDOLON_PRESETS[0].subtype);
              else if (k === 'animal_companion') setCompSubtype(ANIMAL_COMPANION_PRESETS[0].subtype);
            }}
            className="px-2.5 py-2 min-h-[42px] rounded bg-[#1A1F2B] border border-white/15 text-xs text-[#F3F4F6]"
          >
            <option value="animal_companion">Animal Companion</option>
            <option value="eidolon" disabled={!canAcquireNativeEidolon(selected.className, selected.companions)}>Summoner Eidolon</option>
            <option value="familiar">Familiar (Tiny Minion)</option>
          </select>

          {compKind !== 'familiar' && (
            <select
              value={compSubtype}
              onChange={(e) => {
                setCompSubtype(e.target.value);
                const preset = ANIMAL_COMPANION_PRESETS.find((p) => p.subtype === e.target.value);
                if (preset) setCompMount(preset.isMount);
              }}
              className="px-2.5 py-2 min-h-[42px] rounded bg-[#1A1F2B] border border-white/15 text-xs text-[#F3F4F6]"
            >
              {(compKind === 'eidolon' ? EIDOLON_PRESETS : ANIMAL_COMPANION_PRESETS.filter(p=>(p.minLevel??1)<=selected.level)).map((p) => (
                <option key={p.subtype} value={p.subtype}>{supportMark('companion',companionOptionLabel(p))}{companionOptionLabel(p)}</option>
              ))}
            </select>
          )}

          <input
            type="text"
            value={compName}
            onChange={(e) => setCompName(e.target.value)}
            placeholder="Custom name (optional)"
            className="px-2.5 py-2 min-h-[42px] rounded bg-[#1A1F2B] border border-white/15 text-xs text-[#F3F4F6]"
          />
        </div>

        {compKind === 'animal_companion' && (
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#B4BAC6]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hasMatureCompanionFeat(selected.feats, selected.level)}
                disabled
                readOnly
                className="accent-[#D4A24C]"
              />
              <span>Mature Companion (from a Mature … Companion feat: 1 free Stride/Strike if not Commanded)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={compMount}
                onChange={(e) => setCompMount(e.target.checked)}
                className="accent-[#D4A24C]"
              />
              <span>Mount Trait (Rideable)</span>
            </label>
          </div>
        )}

        {workflow.companionPreview&&<BuilderCompanionArtPicker key={JSON.stringify([selected.id,compKind,compSubtype])} companion={workflow.companionPreview} onSelect={workflow.selectNewCompanionArt} onReset={workflow.resetNewCompanionArt}/>}

        <button
          type="button"
          disabled={compKind === 'animal_companion' && (ANIMAL_COMPANION_PRESETS.find(p=>p.subtype===compSubtype)?.minLevel??1)>selected.level ||
            compKind === 'eidolon' && !canAcquireNativeEidolon(selected.className, selected.companions)}
          onClick={handleAddCompanion}
          className="px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold"
        >
          Attach to {selected.name}
        </button>
      </div>
    </div>
  );
}
