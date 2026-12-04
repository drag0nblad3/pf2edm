import {eligibleEidolonWeapon,ownedEidolonHandwraps} from '../lib/rules/imports/eidolonWeaponLink';
import { ownedWornItemSources, setWornItemRule, resolveWornItemModifier, reviewedInvestmentUsage, setEidolonInvestment } from '../lib/rules/imports/wornItemModifiers';
import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  Eye,
  FileJson,
  FileText,
  Hammer,
  ImagePlus,
  Link2,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  UserPlus,
  Wand2,
} from 'lucide-react';
import { CharacterBuilder } from './CharacterBuilder';
import { resolveRequestedTokenAsset } from '../data/tokenAssets';
import { CharacterJournal } from './CharacterJournal';
import {
  CharacterDiffItem,
  CharacterSheet,
  ClericDoctrineChoice,
  CompanionKind,
  ImportedFeat,
  PfsFaction,
  SpellEntry,
  CharacterNote,
  StoryChoiceRecord,
  WeaponGroup,
} from '../types/pf2e';
import { ALL_SKILLS, formatMod, profRankLabel } from '../lib/pf2eRules';
import { FIGHTER_WEAPON_GROUPS, isFighterWeaponGroup } from '../lib/pf2eClassProgression';
import {
  computePathbuilderUpdateMerge,
  createStarterRoster,
  parsePathbuilderJson,
  sliceCharacterFromBlueprint,
} from '../lib/pathbuilderParser';
import { classifyImportedFeat } from '../lib/pf2eCompendium';
import { previewIconicLevelPlan } from '../lib/campaignEngine';
import { getIconicPlan, ICONIC_LEVEL_CAP } from '../lib/iconicLevelPlans';
import { applyExternalRuleResults, queueExternalRule, buildExternalRulesExport, pendingExternalRules } from '../lib/externalRules';
import { contextFromCharacter, matchesActionQuery } from '../lib/rulesFilter';
import { ensurePreparedSlots, slotRanks } from '../lib/spellcasting';
import { normalizeRulesName } from '../lib/pf2eRulesCompendium';
import { DailyPreparationsPanel } from './DailyPreparationsPanel';
import { FeatBrowser, FilterChip } from './RulesBrowser';
import {
  ANIMAL_COMPANION_PRESETS,
  EIDOLON_PRESETS,
  createAnimalCompanion,
  acquireNativeEidolon,
  canAcquireNativeEidolon,
  createFamiliar,
} from '../lib/pf2eCompanions';
import {
  compressUploadedPortraitFile,
  getCharacterInitials,
  useTransparentTokenSrc,
} from '../lib/portraitRenderer';
import {
  buildOpeningPartyExportPacket,
  buildPartyJsonExport,
  downloadTextFile,
} from '../lib/handoffPacket';
import {
  buildCharacterInspect,
  buildFeatInspect,
  buildSpellInspect,
  buildWeaponInspect,
  useInspect,
} from './InspectOverlay';

import type {ReviewedFeatAcquisition} from '../lib/rules/integration/persistedFeatSources';
import type {CharacterBuilderDraft} from '../lib/pf2eBuilderData';
import type {RestrictedSpellSelection} from '../lib/rules/integration/reviewedRestrictedSpellAcquisition';

interface RosterManagerProps {
  roster: CharacterSheet[];
  activePartyIds: string[];
  campaignTitle?: string;
  targetPartyLevel?: number;
  /** Campaign uses the Free Archetype variant rule. */
  freeArchetype?: boolean;
  defaultShowImport?: boolean;
  onCloseDefaultImport?: () => void;
  onAddCharacter: (char: CharacterSheet, approvals?:readonly ReviewedFeatAcquisition[]) => void;
  onCreateRestricted?: (draft:CharacterBuilderDraft,pick:RestrictedSpellSelection)=>{ok:true;id:string}|{ok:false;reason:string};
  onUpdateCharacter: (char: CharacterSheet) => void;
  onDeleteCharacter: (id: string) => void;
  onTogglePartyMember: (id: string) => void;
  /** Reflection answers, downtime moments and choice notes from play */
  characterNotes?: CharacterNote[];
  choiceLog?: StoryChoiceRecord[];
}

const FACTIONS: PfsFaction[] = [
  "Envoy's Alliance",
  'Grand Archive',
  'Horizon Hunters',
  'Radiant Oath',
  'Verdant Wheel',
  'Vigilant Seal',
];

const FullBodyStandeePreview: React.FC<{ src?: string; name: string; color: string }> = ({
  src,
  name,
  color,
}) => {
  const transparentSrc = useTransparentTokenSrc(src);
  if (!transparentSrc) {
    return (
      <div
        className="w-16 h-20 rounded-lg border border-white/10 flex items-center justify-center font-display font-bold text-base text-[#F3F4F6] shrink-0"
        style={{ backgroundColor: color || '#1F2636' }}
      >
        {getCharacterInitials(name)}
      </div>
    );
  }
  return (
    <div className="w-16 h-20 rounded-lg border border-[#D4A24C]/40 bg-[#11141B] flex items-end justify-center p-1 overflow-hidden shrink-0">
      <img
        src={transparentSrc}
        alt={`${name} combat token`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain object-bottom drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
      />
    </div>
  );
};

export const RosterManager: React.FC<RosterManagerProps> = ({
  roster,
  activePartyIds,
  campaignTitle,
  targetPartyLevel = 2,
  freeArchetype = false,
  defaultShowImport = false,
  onCloseDefaultImport,
  onAddCharacter,
  onCreateRestricted,
  onUpdateCharacter,
  onDeleteCharacter,
  onTogglePartyMember,
  characterNotes = [],
  choiceLog = [],
}) => {
  const [selectedId, setSelectedId] = useState<string>(roster[0]?.id ?? '');
  const [sheetTab, setSheetTab] = useState<'overview' | 'companions' | 'spells' | 'feats' | 'bio'>('overview');
  // Sheet list filters (spells & feats tabs)
  const [sheetSearch, setSheetSearch] = useState('');
  const [sheetRankFilter, setSheetRankFilter] = useState<number[]>([]);
  const [sheetFeatCats, setSheetFeatCats] = useState<string[]>([]);
  const [sheetActiveOnly, setSheetActiveOnly] = useState(false);
  const [showPrepPanel, setShowPrepPanel] = useState(false);
  const [showFeatBrowser, setShowFeatBrowser] = useState(false);
  const { longPressProps } = useInspect();

  // Companion / Eidolon / Familiar Builder State
  const [compKind, setCompKind] = useState<CompanionKind>('animal_companion');
  const [compSubtype, setCompSubtype] = useState<string>('Wolf');
  const [compName, setCompName] = useState<string>('');
  const [compMature, setCompMature] = useState<boolean>(false);
  const [compMount, setCompMount] = useState<boolean>(false);

  // New Character Builder, Iconic Recruiter & Import Drawers
  const [showBuilder, setShowBuilder] = useState<boolean>(false);
  const [pendingRestrictedId,setPendingRestrictedId]=useState<string>();
  const [restrictedCreateError,setRestrictedCreateError]=useState('');
  useEffect(()=>{
    if(!pendingRestrictedId)return;
    if(roster.some(c=>c.id===pendingRestrictedId)){
      setSelectedId(pendingRestrictedId);setShowBuilder(false);setRestrictedCreateError('');
    }else setRestrictedCreateError('Campaign changed during restricted character creation. No character was added; retry.');
    setPendingRestrictedId(undefined);
  },[pendingRestrictedId,roster]);
  const [showIconicPicker, setShowIconicPicker] = useState<boolean>(false);
  const [showIconicPlanFor, setShowIconicPlanFor] = useState<string | null>(null);
  const [showImport, setShowImport] = useState<boolean>(defaultShowImport);
  const [importMethod, setImportMethod] = useState<'id' | 'json'>('json');
  const [pbIdInput, setPbIdInput] = useState('');
  const [rawJsonInput, setRawJsonInput] = useState('');
  const [newFaction, setNewFaction] = useState<PfsFaction>('Grand Archive');
  const [newDescription, setNewDescription] = useState('');
  const [newBackground, setNewBackground] = useState('');
  const [newHooks, setNewHooks] = useState('');
  const [importFighterGroup, setImportFighterGroup] = useState<WeaponGroup | ''>('');
  const [autoScaleToPartyLevel, setAutoScaleToPartyLevel] = useState<boolean>(true);
  const [importDoctrine, setImportDoctrine] = useState<ClericDoctrineChoice | ''>('');
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Update Existing Character from Pathbuilder
  const [showUpdateMerge, setShowUpdateMerge] = useState(false);
  const [updatePbId, setUpdatePbId] = useState('');
  const [updateRawJson, setUpdateRawJson] = useState('');
  const [updateFighterGroup, setUpdateFighterGroup] = useState<WeaponGroup | ''>('');
  const [updateDoctrine, setUpdateDoctrine] = useState<ClericDoctrineChoice | ''>('');
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [pendingMerge, setPendingMerge] = useState<{
    merged: CharacterSheet;
    diffs: CharacterDiffItem[];
  } | null>(null);

  // Bio Inline Editor
  const [editingBio, setEditingBio] = useState(false);
  const [bioDesc, setBioDesc] = useState('');
  const [bioBg, setBioBg] = useState('');
  const [bioHooks, setBioHooks] = useState('');

  // On-Demand Rules Auto-Fill State
  const [ruleResultsText, setRuleResultsText] = useState('');
  const [resolveNote, setResolveNote] = useState<string | null>(null);

  // Portrait Studio State (Offline Token Request + Local Upload + Direct URL Import)
  const [portraitNote, setPortraitNote] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [showPortraitUrlBox, setShowPortraitUrlBox] = useState(false);
  const [portraitUrlDraft, setPortraitUrlDraft] = useState('');

  // Party Export Drawer & Collapsible Inspector Sections
  const [showPartyExport, setShowPartyExport] = useState(false);
  const [copiedPartyExport, setCopiedPartyExport] = useState(false);
  const [showPortraitStudio, setShowPortraitStudio] = useState(true);
  const [showStrikesSection, setShowStrikesSection] = useState(true);
  const [showSkillsSection, setShowSkillsSection] = useState(true);

  const selected = roster.find((c) => c.id === selectedId) ?? roster[0];
  const deployedParty = roster.filter((c) => activePartyIds.includes(c.id));
  const exportableParty = deployedParty.length > 0 ? deployedParty : roster.slice(0, 4);

  const handleCopyPartyExport = () => {
    const packet = buildOpeningPartyExportPacket(exportableParty, campaignTitle, roster);
    navigator.clipboard?.writeText(packet);
    setCopiedPartyExport(true);
    setTimeout(() => setCopiedPartyExport(false), 2500);
  };

  const handleDownloadPartyMd = () => {
    const packet = buildOpeningPartyExportPacket(exportableParty, campaignTitle, roster);
    downloadTextFile('wayfinder-party-opening-export.md', packet, 'text/markdown;charset=utf-8');
  };

  const handleDownloadPartyJson = () => {
    const json = buildPartyJsonExport(exportableParty, roster);
    downloadTextFile('wayfinder-party-export.json', json, 'application/json;charset=utf-8');
  };

  const handleRequestTokenArt = () => {
    if (!selected) return;
    const pending = selected.tokenArtRequest && !resolveRequestedTokenAsset(selected.tokenArtRequest.id);
    if (pending) {
      onUpdateCharacter({ ...selected, tokenArtRequest: undefined });
      setPortraitNote({ tone: 'ok', text: 'Token request cancelled. Existing art retained.' });
      return;
    }
    onUpdateCharacter({
      ...selected,
      tokenArtRequest: { id: crypto.randomUUID(), requestedAt: new Date().toISOString() },
    });
    setPortraitNote({ tone: 'ok', text: 'Token requested. Export your party or session handoff for external generation; existing art stays until the new asset is available.' });
  };

  const handleUploadPortraitFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selected) return;
    setPortraitNote(null);
    try {
      const compressed = await compressUploadedPortraitFile(file);
      onUpdateCharacter({ ...selected, portraitUrl: compressed, tokenArtRequest: undefined });
      setPortraitNote({ tone: 'ok', text: `Imported custom portrait for ${selected.name}.` });
    } catch (err) {
      setPortraitNote({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to import portrait image.',
      });
    }
  };

  const handleApplyPortraitUrl = () => {
    if (!selected) return;
    const clean = portraitUrlDraft.trim();
    if (!clean) return;
    if (!/^https?:\/\/|^data:image\//i.test(clean)) {
      setPortraitNote({ tone: 'err', text: 'Enter a valid https:// image URL or upload a local image file.' });
      return;
    }
    onUpdateCharacter({ ...selected, portraitUrl: clean, tokenArtRequest: undefined });
    setPortraitUrlDraft('');
    setShowPortraitUrlBox(false);
    setPortraitNote({ tone: 'ok', text: `Linked portrait URL for ${selected.name}.` });
  };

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
          c.id === compId ? { ...c, portraitUrl: compressed, tokenArtRequest: undefined } : c
        ),
      });
    } catch (err) {
      setPortraitNote({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Could not import companion portrait.',
      });
    }
  };

  const fetchPathbuilderJson = async (idStr: string) => {
    const clean = idStr.trim();
    if (!/^\d{1,10}$/.test(clean)) {
      throw new Error('Enter a numeric Pathbuilder 2e Export JSON ID (1–10 digits).');
    }
    const direct = `https://pathbuilder2e.com/json.php?id=${clean}`;
    // Direct browser import where the upstream permits CORS; optional same-origin
    // proxy for server-hosted deployments. Neither is necessary for file/paste.
    for (const url of [direct, ...(import.meta.env.BASE_URL === '/' ? [`/api/pathbuilder/${clean}`] : [])]) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(10000), credentials: 'omit' });
        const payload = await response.json();
        if (response.ok && payload?.success !== false && payload?.build && !payload.error) return payload;
      } catch { /* Try next route, then give manual instructions. */ }
    }
    throw new Error('Automatic ID import unavailable. Open the Pathbuilder JSON link, copy the complete JSON, then use File / Paste JSON (or paste into the update form).');
  };

  const handleImportNew = async () => {
    setImportError(null);
    setImportNotice(null);
    setImportBusy(true);
    try {
      let rawObj: unknown;
      let cleanId: string | undefined;
      if (importMethod === 'id') {
        cleanId = pbIdInput.trim();
        rawObj = await fetchPathbuilderJson(cleanId);
      } else {
        if (!rawJsonInput.trim()) throw new Error('Paste Pathbuilder 2e JSON or choose a .json file.');
        rawObj = JSON.parse(rawJsonInput);
      }
      const parsed = parsePathbuilderJson(
        rawObj,
        cleanId,
        {
          physicalDescription: newDescription,
          backgroundSummary: newBackground,
          personalHooks: newHooks,
        },
        {
          targetLevel: autoScaleToPartyLevel ? targetPartyLevel : undefined,
          autoSyncLevel: autoScaleToPartyLevel,
          fighterWeaponGroup: importFighterGroup || undefined,
          auditEquipmentWealth: true,
          clericDoctrine: importDoctrine || undefined,
          freeArchetype,
        }
      );
      parsed.faction = newFaction;
      onAddCharacter(parsed);

      const notes: string[] = [];
      if (parsed.pathbuilderBlueprint && parsed.pathbuilderBlueprint.sourceLevel > parsed.level) {
        notes.push(
          `${parsed.name} imported from a Level ${parsed.pathbuilderBlueprint.sourceLevel} Pathbuilder plan and auto-scaled to Level ${parsed.level} (future feats, boosts, and spells unlock automatically on level-up).`
        );
      }
      if (parsed.equipmentResetNote) {
        notes.push(parsed.equipmentResetNote);
      }
      const rep = parsed.importReport;
      if (rep) {
        if (rep.needsAdjudication.length > 0) {
          notes.push(
            `${rep.needsAdjudication.length} choice${rep.needsAdjudication.length === 1 ? ' has' : 's have'} no built-in rules and need external review or GM review: ${rep.needsAdjudication.join(', ')}.`
          );
        }
        if (rep.skipped.length > 0) {
          notes.push(`${rep.skipped.length} unreadable entr${rep.skipped.length === 1 ? 'y was' : 'ies were'} skipped.`);
        }
        notes.push(...rep.warnings);
      }
      if (notes.length > 0) {
        setImportNotice(notes.join(' '));
      }

      setSelectedId(parsed.id);
      setShowImport(false);
      onCloseDefaultImport?.();
      setPbIdInput('');
      setRawJsonInput('');
      setImportFighterGroup('');
      setImportDoctrine('');
      setNewDescription('');
      setNewBackground('');
      setNewHooks('');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse Pathbuilder character.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'new' | 'update') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      if (target === 'new') {
        setRawJsonInput(text);
        setImportMethod('json');
      } else {
        setUpdateRawJson(text);
      }
    };
    reader.readAsText(file);
  };

  const handlePreviewUpdateMerge = async () => {
    if (!selected) return;
    setUpdateError(null);
    setUpdateBusy(true);
    try {
      let rawObj: unknown;
      let cleanId = updatePbId.trim() || selected.pathbuilderId;
      if (updateRawJson.trim()) {
        rawObj = JSON.parse(updateRawJson);
      } else if (cleanId) {
        rawObj = await fetchPathbuilderJson(cleanId);
      } else {
        throw new Error('Provide a Pathbuilder ID or upload/paste updated JSON.');
      }
      const rootObj = rawObj as Record<string, unknown>;
      const rawBuild = (rootObj?.build && typeof rootObj.build === 'object' ? rootObj.build : rootObj) as Record<string, unknown>;
      const incomingSourceLevel =
        typeof rawBuild?.level === 'number' ? Math.max(1, Math.min(20, Math.trunc(rawBuild.level))) : selected.level;
      const keepActiveLevel =
        Boolean(selected.pathbuilderBlueprint?.autoSyncLevel) || selected.level < incomingSourceLevel;
      const incoming = parsePathbuilderJson(
        rawObj,
        cleanId,
        undefined,
        keepActiveLevel
          ? {
              targetLevel: selected.level,
              autoSyncLevel: selected.pathbuilderBlueprint?.autoSyncLevel ?? true,
              fighterWeaponGroup: updateFighterGroup || undefined,
              auditEquipmentWealth: false,
              clericDoctrine: updateDoctrine || undefined,
              freeArchetype,
            }
          : { auditEquipmentWealth: false, freeArchetype, fighterWeaponGroup: updateFighterGroup || undefined, clericDoctrine: updateDoctrine || undefined }
      );
      const preview = computePathbuilderUpdateMerge(selected, incoming);
      setPendingMerge(preview);
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Failed to compute Pathbuilder update.');
    } finally {
      setUpdateBusy(false);
    }
  };

  const handleConfirmUpdateMerge = () => {
    if (!pendingMerge) return;
    onUpdateCharacter(pendingMerge.merged);
    setPendingMerge(null);
    setShowUpdateMerge(false);
    setUpdatePbId('');
    setUpdateRawJson('');
    setUpdateFighterGroup('');
    setUpdateDoctrine('');
  };

  const handleAutoFillRule = (kind: 'spell' | 'feat', item: SpellEntry | ImportedFeat) => {
    if (!selected) return;
    const updated = queueExternalRule(selected, kind, item);
    onUpdateCharacter(updated);
    setResolveNote('Rule request updated. Export party or rules requests for external review; no AI call was made.');
  };

  const handleApplyRuleResults = () => {
    if (!selected) return;
    try {
      const results = roster.map(pc => applyExternalRuleResults(pc, ruleResultsText, true)).filter(r => r.applied > 0);
      const total = results.reduce((n,r) => n+r.applied,0);
      if (!total) throw new Error('No matching pending requests in this campaign roster.');
      if (!window.confirm(`Apply ${total} externally reviewed rules to ${results.length} characters? Verify sources and mechanics first.`)) return;
      for (const result of results) onUpdateCharacter(result.character);
      setResolveNote(`Applied ${total} reviewed rules across ${results.length} characters.`);
    } catch (error) {
      setResolveNote(error instanceof Error ? error.message : 'Invalid rules result.');
    }
  };

  const startEditBio = () => {
    if (!selected) return;
    setBioDesc(selected.physicalDescription);
    setBioBg(selected.backgroundSummary);
    setBioHooks(selected.personalHooks);
    setEditingBio(true);
  };

  const saveBio = () => {
    if (!selected) return;
    onUpdateCharacter({
      ...selected,
      physicalDescription: bioDesc.trim(),
      backgroundSummary: bioBg.trim(),
      personalHooks: bioHooks.trim(),
    });
    setEditingBio(false);
  };

  const handleAddCompanion = () => {
    if (!selected) return;
    const created =
      compKind === 'eidolon'
        ? acquireNativeEidolon(selected.className, compSubtype, selected.level, selected.maxHp, selected.companions, compName)
        : compKind === 'familiar'
        ? createFamiliar(selected.level, selected.ac, compName.trim() || 'Pip')
        : createAnimalCompanion(compSubtype, selected.level, {
            name: compName,
            isMature: compMature,
            isMount: compMount,
          });
    if (!created) return;
    onUpdateCharacter({
      ...selected,
      companions: [...(selected.companions ?? []), created],
    });
    setCompName('');
  };

  const handleRemoveCompanion = (compId: string) => {
    if (!selected) return;
    onUpdateCharacter({
      ...selected,
      companions: (selected.companions ?? []).filter((c) => c.id !== compId),
    });
  };

  const allSpells = selected
    ? [...selected.spellcasters.flatMap((sc) => sc.spells), ...selected.focusSpells]
    : [];

  return (
    <div className="max-w-[1440px] mx-auto px-3 md:px-5 py-3 pb-16 md:pb-8 space-y-3.5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div>
          <h1 className="font-display text-lg md:text-2xl font-bold text-[#F3F4F6]">
            Pathfinder Lodge Roster
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-0.5 tabular-nums">
            Deployed Squad: <span className={activePartyIds.length === 4 ? 'text-[#62C38E] font-semibold' : 'text-[#E5B85C] font-semibold'}>{activePartyIds.length} / 4</span> agents · {roster.length} in Lodge
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setShowBuilder((v) => !v);
              setShowImport(false);
              setShowIconicPicker(false);
              onCloseDefaultImport?.();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs md:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
          >
            <Hammer className="w-3.5 h-3.5 shrink-0" />
            <span>{showBuilder ? 'Close Builder' : 'Build Character'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowIconicPicker((v) => !v);
              setShowBuilder(false);
              setShowImport(false);
              setShowPartyExport(false);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md bg-white/5 hover:bg-white/10 border border-[#D4A24C]/40 text-xs md:text-sm font-semibold text-[#E5B85C] whitespace-nowrap transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span>{showIconicPicker ? 'Close Iconics' : 'Recruit Iconic'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowImport((v) => !v);
              setShowBuilder(false);
              setShowIconicPicker(false);
              setShowPartyExport(false);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#1A1F2B] hover:bg-white/10 border border-[#D4A24C]/45 text-[#E5B85C] text-xs md:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span>{showImport ? 'Close Import' : 'Import Pathbuilder 2e'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowPartyExport((v) => !v);
              setShowBuilder(false);
              setShowImport(false);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#1A1F2B] hover:bg-white/10 border border-white/15 text-[#F3F4F6] text-xs md:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />
            <span>{showPartyExport ? 'Close Export' : 'Export Party'}</span>
          </button>
        </div>
      </div>

      {importNotice && (
        <div className="rounded-lg bg-[#D4A24C]/12 border border-[#D4A24C]/45 px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs text-[#F3F4F6]">
          <div className="flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-[#E5B85C] shrink-0 mt-0.5" />
            <span className="leading-relaxed">{importNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="text-[#E5B85C] hover:text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Recruit Iconic Pregen Drawer (14 PF2e Heroes) */}
      {showIconicPicker && (() => {
        const existingNames = new Set(roster.map((r) => r.name.toLowerCase()));
        const existingIds = new Set(roster.map((r) => r.id));
        const availableIconics = createStarterRoster().filter(
          (ic) => !existingIds.has(ic.id) && !existingNames.has(ic.name.toLowerCase())
        );
        return (
          <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/40 p-4 md:p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base md:text-lg font-bold text-[#F3F4F6]">
                  Recruit Iconic Pregen ({availableIconics.length} available)
                </h2>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Add a Level 2 iconic agent with a default advancement plan through Level 20. Long-press any hero to inspect their full stats.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIconicPicker(false)}
                className="px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#D1D5DB] cursor-pointer"
              >
                Close
              </button>
            </div>
            {availableIconics.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">
                All 14 PF2e Iconic pregenerated characters are already in this campaign’s Lodge roster.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {availableIconics.map((ic) => (
                  <div
                    key={ic.id}
                    {...longPressProps(() => buildCharacterInspect(ic))}
                    className="rounded-lg bg-[#11141B] border border-white/10 hover:border-[#D4A24C]/45 p-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F3F4F6] truncate">{ic.name}</div>
                      <div className="text-[11px] text-[#9CA3AF] truncate">
                        Lvl {ic.level} · {ic.ancestry} {ic.className}
                        {ic.subclass ? ` · ${ic.subclass}` : ''}
                      </div>
                      <div className="text-[10px] text-[#6B7280] font-mono tabular-nums mt-0.5">
                        HP {ic.maxHp} · AC {ic.ac} · {ic.faction}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onAddCharacter(ic);
                        setSelectedId(ic.id);
                      }}
                      className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      Recruit
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* Export Created Party for Opening Session & Art Generation */}
      {showPartyExport && (
        <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/40 p-4 md:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base md:text-lg font-bold text-[#F3F4F6]">
                Export Party for Opening Session &amp; Custom Portrait Art
              </h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                Includes all {exportableParty.length} deployed agents ({exportableParty.map((p) => p.name).join(', ')}), their stories, hooks, companions, and pending token requests from the entire roster.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPartyExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs md:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              {copiedPartyExport ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedPartyExport ? 'Copied Party Dossier!' : 'Copy Party Dossier & Art Prompts'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPartyMd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-md bg-[#11141B] hover:bg-white/10 border border-white/15 text-xs md:text-sm font-medium text-[#E5B85C] whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Download Markdown (.md)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPartyJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-md bg-[#11141B] hover:bg-white/10 border border-white/15 text-xs md:text-sm font-medium text-[#F3F4F6] whitespace-nowrap cursor-pointer"
            >
              <FileJson className="w-4 h-4 text-[#D4A24C] shrink-0" />
              <span>Download Party JSON (.json)</span>
            </button>
          </div>
        </section>
      )}

      {/* Built-in PF2e Remastered Character Builder */}
      {showBuilder&&restrictedCreateError&&<p role="alert" className="text-sm text-red-300">{restrictedCreateError}</p>}
      {showBuilder && (
        <CharacterBuilder
          onCreate={(builtChar,approvals) => {
            onAddCharacter(builtChar,approvals);
            setSelectedId(builtChar.id);
            setShowBuilder(false);
          }}
          onCreateRestricted={onCreateRestricted?(draft,pick)=>{
            const result=onCreateRestricted(draft,pick);
            if(!result.ok)return result.reason;
            setRestrictedCreateError('');setPendingRestrictedId(result.id);
          }:undefined}
          restrictedCreationPending={Boolean(pendingRestrictedId)}
          onCancel={() => setShowBuilder(false)}
          freeArchetype={freeArchetype}
        />
      )}

      {/* Import New Character Panel */}
      {showImport && (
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
      )}

      {/* Main Split: Agent Strip / Grid + Selected Character Sheet */}
      {roster.length === 0 ? (
        <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-6 text-center space-y-3">
          <h2 className="font-display text-lg font-bold text-[#F3F4F6]">
            Your Lodge Roster is Empty
          </h2>
          <p className="text-xs text-[#9CA3AF] max-w-md mx-auto">
            Build custom PF2e characters, import agents from Pathbuilder 2e, or recruit from the 14 PF2e Remastered Iconics to assemble your 4-agent squad.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowIconicPicker(true);
                setShowBuilder(false);
                setShowImport(false);
              }}
              className="px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer"
            >
              Recruit Iconics
            </button>
            <button
              type="button"
              onClick={() => {
                setShowBuilder(true);
                setShowIconicPicker(false);
                setShowImport(false);
              }}
              className="px-4 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#F3F4F6] cursor-pointer"
            >
              Build Custom Hero
            </button>
            <button
              type="button"
              onClick={() => {
                setShowImport(true);
                setShowIconicPicker(false);
                setShowBuilder(false);
              }}
              className="px-4 py-2 min-h-[40px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#E5B85C] cursor-pointer"
            >
              Import Pathbuilder 2e
            </button>
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Roster List */}
        <div className="lg:col-span-4 space-y-2">
          {roster.map((pc) => {
            const isDeployed = activePartyIds.includes(pc.id);
            const isSelected = selected?.id === pc.id;
            const cannotAddMore = !isDeployed && activePartyIds.length >= 4;

            return (
              <div
                key={pc.id}
                {...longPressProps(() => buildCharacterInspect(pc))}
                onClick={() => {
                  setSelectedId(pc.id);
                  setShowUpdateMerge(false);
                  setPendingMerge(null);
                  setEditingBio(false);
                  setPortraitNote(null);
                  setShowPortraitUrlBox(false);
                }}
                className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#1F2636] border-[#D4A24C]/60'
                    : 'bg-[#1A1F2B] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {pc.portraitUrl ? (
                      <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-[#D4A24C]/50 shrink-0 bg-[#11141B]">
                        <img
                          src={pc.portraitUrl}
                          alt={pc.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    ) : (
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs text-[#F3F4F6] ring-2 ring-[#D4A24C]/50 shrink-0"
                        style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                      >
                        {getCharacterInitials(pc.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#F3F4F6] truncate">{pc.name}</div>
                      <div className="text-[11px] text-[#9CA3AF] truncate tabular-nums">
                        Lvl {pc.level} {pc.ancestry} {pc.className} · AC {pc.ac} · {pc.maxHp} HP
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={cannotAddMore}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePartyMember(pc.id);
                    }}
                    className={`px-2.5 py-1 min-h-[32px] rounded-md text-xs font-semibold shrink-0 transition-colors ${
                      isDeployed
                        ? 'bg-[#62C38E]/20 text-[#62C38E] border border-[#62C38E]/40'
                        : cannotAddMore
                        ? 'bg-white/5 text-[#6B7280] cursor-not-allowed'
                        : 'bg-white/10 text-[#F3F4F6] hover:bg-[#D4A24C] hover:text-[#11141B]'
                    }`}
                  >
                    {isDeployed ? 'Deployed' : 'Deploy'}
                  </button>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>{pc.faction} · {pc.vision}</span>
                  <span className="tabular-nums">
                    {pc.feats.length} feats · {pc.spellcasters.reduce((n, s) => n + s.spells.length, 0) + pc.focusSpells.length} spells
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Character Inspector */}
        {selected && (
          <div className="lg:col-span-8 rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 md:p-4 space-y-3">
            {/* Character Top Summary + Portrait Studio */}
            <div className="flex flex-col gap-2.5 pb-3 border-b border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <FullBodyStandeePreview
                    src={selected.portraitUrl}
                    name={selected.name}
                    color={selected.portraitColor}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">{selected.name}</h2>
                      <span className="text-xs text-[#E5B85C] font-medium tabular-nums">
                        Level {selected.level} · {selected.xp} XP
                      </span>
                      {getIconicPlan(selected) && (
                        <button type="button" className="text-[11px] font-medium text-[#62C38E] bg-[#62C38E]/10 border border-[#62C38E]/30 rounded px-1.5 py-0.5"
                          aria-expanded={showIconicPlanFor === selected.id}
                          onClick={() => setShowIconicPlanFor(showIconicPlanFor === selected.id ? null : selected.id)}>
                          {showIconicPlanFor === selected.id ? 'Hide' : 'View'} Level {ICONIC_LEVEL_CAP} Plan
                        </button>
                      )}
                      {selected.pathbuilderBlueprint && selected.pathbuilderBlueprint.sourceLevel > 1 && (
                        <span className="text-[11px] font-medium text-[#62C38E] bg-[#62C38E]/10 border border-[#62C38E]/30 rounded px-1.5 py-0.5 tabular-nums">
                          PB Lvl {selected.pathbuilderBlueprint.sourceLevel} Plan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#B4BAC6] mt-0.5">
                      {selected.ancestry} ({selected.heritage}) · {selected.className}
                      {selected.subclass ? ` — ${selected.subclass}` : ''} · {selected.background} · {selected.faction}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {selected.pathbuilderBlueprint && selected.pathbuilderBlueprint.sourceLevel > 1 && (
                    <>
                      <select
                        aria-label="Active blueprint level"
                        value={selected.level}
                        onChange={(e) => {
                          const nextLvl = Number(e.target.value);
                          if (!Number.isNaN(nextLvl) && nextLvl !== selected.level) {
                            onUpdateCharacter(sliceCharacterFromBlueprint(selected, nextLvl));
                          }
                        }}
                        className="px-2 py-1.5 min-h-[34px] rounded-md bg-[#11141B] border border-[#62C38E]/40 text-xs font-medium text-[#F3F4F6] tabular-nums cursor-pointer"
                      >
                        {Array.from(
                          { length: selected.pathbuilderBlueprint.sourceLevel },
                          (_, idx) => idx + 1
                        ).map((lvl) => (
                          <option key={lvl} value={lvl}>
                            Play at Lvl {lvl}
                          </option>
                        ))}
                      </select>
                      {selected.level !== targetPartyLevel &&
                        targetPartyLevel <= selected.pathbuilderBlueprint.sourceLevel && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCharacter(sliceCharacterFromBlueprint(selected, targetPartyLevel))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#62C38E]/20 hover:bg-[#62C38E] hover:text-[#11141B] border border-[#62C38E]/45 text-xs font-semibold text-[#62C38E] whitespace-nowrap cursor-pointer transition-colors"
                          >
                            <span>Sync to Lvl {targetPartyLevel}</span>
                          </button>
                        )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setUpdateFighterGroup('');
                      setShowUpdateMerge((v) => !v);
                      setUpdatePbId(selected.pathbuilderId ?? '');
                      setUpdateDoctrine(selected.pathbuilderBlueprint?.clericDoctrine ?? '');
                      setPendingMerge(null);
                      setUpdateError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-[#E5B85C] whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>Update Pathbuilder</span>
                  </button>
                  {roster.length > 4 && (
                    <button
                      type="button"
                      onClick={() => onDeleteCharacter(selected.id)}
                      className="inline-flex items-center gap-1 px-2 py-1.5 min-h-[34px] rounded-md bg-white/5 hover:bg-[#E26A66]/20 text-xs text-[#9CA3AF] hover:text-[#E26A66]"
                      title="Remove agent from Lodge"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {getIconicPlan(selected) && showIconicPlanFor === selected.id && (
                <section className="rounded-lg border border-[#62C38E]/30 bg-[#11141B] p-3 space-y-2">
                  <h3 className="text-sm font-semibold text-[#F3F4F6]">Default advancement plan</h3>
                  <p className="text-xs text-[#9CA3AF]">Future levels use your current choices and equipment. Only eligible compendium choices are added; unresolved slots and mechanics may need manual adjudication.</p>
                  {selected.level >= ICONIC_LEVEL_CAP ? <p className="text-xs text-[#62C38E]">Level cap reached.</p> :
                    <div className="max-h-[360px] overflow-y-auto space-y-2">
                      {previewIconicLevelPlan(selected).map(step => (
                        <div key={step.toLevel} className="border-t border-white/10 pt-2 text-xs">
                          <div className="font-semibold text-[#E5B85C]">Level {step.toLevel} · HP {step.newMaxHp} · AC {step.newAc}</div>
                          <div className="text-[#D1D5DB] leading-relaxed">{step.highlights.length ? step.highlights.join(' · ') : step.proficiencyNote}</div>
                        </div>
                      ))}
                    </div>}
                </section>
              )}
              {selected.equipmentResetNote && (
                <div className="rounded-lg bg-[#D4A24C]/10 border border-[#D4A24C]/35 px-3 py-2 flex items-start justify-between gap-2 text-xs text-[#E5B85C]">
                  <span className="leading-relaxed">{selected.equipmentResetNote}</span>
                  <button
                    type="button"
                    onClick={() => onUpdateCharacter({ ...selected, equipmentResetNote: undefined })}
                    className="text-[11px] font-semibold text-[#F3F4F6] hover:text-[#E5B85C] shrink-0 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Collapsible Portrait & Full-Body Token Studio */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setShowPortraitStudio((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-[#9CA3AF] hover:text-[#E5B85C]"
                >
                  {showPortraitStudio ? <ChevronDown className="w-3.5 h-3.5 text-[#D4A24C]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#D4A24C]" />}
                  <span>Full-Body Token &amp; Portrait Studio</span>
                </button>

                {showPortraitStudio && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleRequestTokenArt}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] border border-[#D4A24C]/50 text-xs font-semibold text-[#E5B85C] disabled:opacity-50 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{selected.tokenArtRequest && !resolveRequestedTokenAsset(selected.tokenArtRequest.id) ? 'Cancel Pending Token Request' : 'Request New Token Art'}</span>
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#11141B] hover:bg-white/10 border border-white/15 text-xs font-medium text-[#F3F4F6] whitespace-nowrap cursor-pointer transition-colors">
                        <ImagePlus className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />
                        <span>Import Token / Portrait</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleUploadPortraitFile}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowPortraitUrlBox((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#11141B] hover:bg-white/10 border border-white/15 text-xs font-medium text-[#B4BAC6] whitespace-nowrap cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                        <span>Paste Image URL</span>
                      </button>
                    </div>

                    {showPortraitUrlBox && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          value={portraitUrlDraft}
                          onChange={(e) => setPortraitUrlDraft(e.target.value)}
                          placeholder="https://example.com/character-token.png"
                          className="flex-1 px-3 py-1.5 min-h-[36px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPortraitUrl}
                          className="px-3.5 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold whitespace-nowrap"
                        >
                          Use Image URL
                        </button>
                      </div>
                    )}

                    {portraitNote && (
                      <div
                        className={`text-xs rounded-md px-3 py-1.5 border ${
                          portraitNote.tone === 'ok'
                            ? 'text-[#62C38E] bg-[#62C38E]/10 border-[#62C38E]/30'
                            : 'text-[#E26A66] bg-[#E26A66]/10 border-[#E26A66]/30'
                        }`}
                      >
                        {portraitNote.text}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Update-Merge from Pathbuilder Panel */}
            {showUpdateMerge && (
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
            )}

            {/* Vital Strip */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
              {[
                { label: 'HP', value: `${selected.currentHp}/${selected.maxHp}` },
                { label: 'AC', value: `${selected.ac}` },
                { label: 'Perception', value: formatMod(selected.perception) },
                { label: 'Fort', value: formatMod(selected.saves.fortitude) },
                { label: 'Ref', value: formatMod(selected.saves.reflex) },
                { label: 'Will', value: formatMod(selected.saves.will) },
              ].map((stat) => (
                <div key={stat.label} className="rounded-lg bg-[#11141B] border border-white/10 py-2 px-1">
                  <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">{stat.label}</div>
                  <div className="text-sm md:text-base font-bold text-[#F3F4F6] tabular-nums mt-0.5">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Sub-Tabs */}
            <div className="flex items-center gap-1 border-b border-white/10 overflow-x-auto">
              {[
                { id: 'overview', label: 'Combat & Skills' },
                { id: 'companions', label: `Companions (${selected.companions?.length ?? 0})` },
                { id: 'spells', label: `All Spells (${allSpells.length})` },
                { id: 'feats', label: `All Feats (${selected.feats.length})` },
                { id: 'bio', label: 'Story & Description' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSheetTab(t.id as typeof sheetTab);
                    setSheetSearch('');
                  }}
                  className={`px-3.5 py-2.5 text-xs md:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                    sheetTab === t.id
                      ? 'border-[#D4A24C] text-[#E5B85C]'
                      : 'border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {selected && (
              <details className="rounded-lg border border-white/15 bg-[#1A1F2B] p-3 space-y-2">
                <summary className="text-sm font-semibold text-[#E5B85C] cursor-pointer">External rules review ({pendingExternalRules(selected).length} pending)</summary>
                <p className="text-xs text-[#9CA3AF]">Request unsupported rules below, export for source-checked review, then paste the returned JSON. No live AI requests.</p>
                <button type="button" className="px-3 py-2 rounded bg-white/10 text-xs" onClick={() => downloadTextFile('wayfinder-rule-requests.json', JSON.stringify(buildExternalRulesExport(roster), null, 2), 'application/json')}>Download all rule requests</button>
                <textarea className="w-full bg-[#11141B] border border-white/15 rounded p-2 text-xs" rows={3} value={ruleResultsText} onChange={e => setRuleResultsText(e.target.value)} placeholder="Paste returned rules JSON" />
                <button type="button" className="px-3 py-2 rounded bg-[#D4A24C] text-[#11141B] text-xs" onClick={handleApplyRuleResults}>Validate &amp; apply to roster</button>
              </details>
            )}
            {resolveNote && (
              <div className="text-xs text-[#E5B85C] bg-[#D4A24C]/10 border border-[#D4A24C]/30 rounded-md px-3 py-2">
                {resolveNote}
              </div>
            )}

            {/* Tab 1: Overview */}
            {sheetTab === 'overview' && (
              <div className="space-y-4">
                {/* Weapons & Shield */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowStrikesSection((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] hover:text-[#F3F4F6] mb-2"
                  >
                    <span className="flex items-center gap-1.5">
                      {showStrikesSection ? <ChevronDown className="w-3.5 h-3.5 text-[#D4A24C]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#D4A24C]" />}
                      <Swords className="w-3.5 h-3.5 text-[#D4A24C]" />
                      <span>Strikes, Vision &amp; Defenses</span>
                    </span>
                    <span className="text-[11px] font-normal">{showStrikesSection ? 'Hide' : `${selected.weapons.length} weapons`}</span>
                  </button>
                  {showStrikesSection && (
                    <div className="space-y-2">
                      {selected.className.trim().toLowerCase()==='summoner'&&<label className="block text-xs text-[#B4BAC6]">
                        Invested weapon for eidolon (fundamental runes while held)
                        <span className="block text-[#9CA3AF]">Reviewed investments: {reviewedInvestmentUsage(selected).count}/10. A full budget or occupied glove slot blocks a conflicting selection.</span>
                        {reviewedInvestmentUsage(selected).issues.map(issue=><span key={issue} className="block text-amber-300">{issue}</span>)}
                        <select value={selected.eidolonInvestedWeaponId??''} onChange={e=>onUpdateCharacter(setEidolonInvestment(selected,'weapon',e.target.value||undefined))} className="w-full mt-1 px-3 py-2 rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]">
                          <option value="">No confirmed weapon (legacy stats)</option>
                          {selected.weapons.filter(eligibleEidolonWeapon).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}
                        </select>
                        <span className="block mt-2">Or confirm worn and invested handwraps (always active in encounter)</span>
                        <select value={selected.eidolonInvestedHandwraps??''} onChange={e=>onUpdateCharacter(setEidolonInvestment(selected,'handwraps',e.target.value||undefined))} className="w-full mt-1 px-3 py-2 rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]">
                          <option value="">No confirmed handwraps</option>
                          {ownedEidolonHandwraps(selected).map(n=><option key={n} value={n}>{n}</option>)}
                        </select>
                      </label>}
                      {selected.weapons.map((w) => (
                        <div
                          key={w.id}
                          {...longPressProps(() =>
                            buildWeaponInspect(w, w.attackBonus, [`Base ${formatMod(w.attackBonus)}`])
                          )}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 px-3 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-[#F3F4F6]">{w.name}</span>
                            <span className="text-[#9CA3AF] ml-2">
                              {w.group} · {w.isRanged ? `Range ${w.rangeIncrementFt ?? 60} ft` : `Reach ${w.reachFt} ft`}
                              {w.reload > 0 ? ` · Reload ${w.reload}` : ''}
                            </span>
                            {w.traits.length > 0 && (
                              <div className="text-[11px] text-[#9CA3AF] mt-0.5">{w.traits.join(' · ')}</div>
                            )}
                          </div>
                          <div className="font-mono text-[#E5B85C] tabular-nums">
                            {formatMod(w.attackBonus)} · {w.damageDice}d{w.damageDie}
                            {w.damageBonus >= 0 ? `+${w.damageBonus}` : w.damageBonus} {w.damageType}
                          </div>
                        </div>
                      ))}
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#B4BAC6] pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5 text-[#D4A24C]" /> Vision: <strong className="text-[#F3F4F6] capitalize">{selected.vision}</strong>
                        </span>
                        <span>Speed: <strong className="text-[#F3F4F6] tabular-nums">{selected.speedFt} ft</strong></span>
                        {selected.shield && (
                          <span className="inline-flex items-center gap-1">
                            <Shield className="w-3.5 h-3.5 text-[#D4A24C]" /> {selected.shield.name} (+{selected.shield.acBonus} AC, H{selected.shield.hardness}, {selected.shield.currentHp}/{selected.shield.maxHp} HP)
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Passive worn equipment is explicitly confirmed; inventory alone is not activation. */}
                <details className="rounded border border-white/10 p-2 text-xs">
                  <summary className="cursor-pointer font-semibold text-[#E5B85C]">Passive worn equipment ({selected.wornItemRules?.length??0}) · {reviewedInvestmentUsage(selected).count}/10 reviewed investments</summary>
                  {selected.passiveItemBase!=='pathbuilder-skill-perception-v1'?<p className="mt-2 text-[#9CA3AF]">Existing statistic provenance is unknown. Reimport a verified Pathbuilder build before enabling item bonuses.</p>:<>
                    <p className="mt-2 text-[#9CA3AF]">Confirm worn and invested items from your owned inventory. Reviewed bonuses apply to skills, Perception, and verified saving throws in encounters. Conditional save rules require the actual effect's traits. Other item effects remain manual. Reconfirm investment each day.</p>
                    {ownedWornItemSources(selected).map(item=><label key={item.id} className="flex items-start gap-2 mt-2 p-1 rounded border border-white/5">
                      <input type="checkbox" checked={selected.wornItemRules?.some(x=>x.sourceId===item.id)??false} onChange={event=>onUpdateCharacter(setWornItemRule(selected,item.id,event.target.checked))}/>
                      <span>{item.name} · {item.publication}{item.invested?' · Invested':''}<span className="block text-[#9CA3AF]">{[...item.modifiers.map(m=>formatMod(m.value)+' '+m.selector),...(item.saveModifiers??[]).map(m=>formatMod(m.value)+' '+m.type+' '+m.selectors.join('/')+(m.predicate.length?' (conditional)':''))].join(', ')}{item.unhandled?' · Other rules manual':''}</span></span>
                    </label>)}
                    {!ownedWornItemSources(selected).length&&<p className="mt-2 text-[#9CA3AF]">No supported owned worn items found.</p>}
                    <p className="mt-2">Encounter Perception: {formatMod(resolveWornItemModifier(selected,'perception',selected.perception).total)}</p>
                    {selected.passiveSaveBase!=='pathbuilder-resilient-v1'&&<p className="mt-2 text-[#9CA3AF]">Save bonus provenance unknown; reimport a verified build with explicit armor rune data to enable worn save bonuses.</p>}
                  </>}
                </details>

                {/* Skills Grid */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowSkillsSection((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] hover:text-[#F3F4F6] mb-2"
                  >
                    <span className="flex items-center gap-1.5">
                      {showSkillsSection ? <ChevronDown className="w-3.5 h-3.5 text-[#D4A24C]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#D4A24C]" />}
                      <span>Skills &amp; Lores</span>
                    </span>
                    <span className="text-[11px] font-normal">{showSkillsSection ? 'Hide' : `${ALL_SKILLS.length} skills`}</span>
                  </button>
                  {showSkillsSection && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                      {ALL_SKILLS.map((sk) => {
                        const entry = selected.skills[sk.key];
                        return (
                          <div
                            key={sk.key}
                            {...longPressProps(() => ({
                              title: `${sk.label} (${selected.name})`,
                              subtitle: `PF2e Skill · ${profRankLabel(entry.profRank)}`,
                              badge: formatMod(entry.modifier),
                              accent: 'gold',
                              stats: [
                                { label: 'Modifier', value: formatMod(entry.modifier) },
                                { label: 'Proficiency', value: profRankLabel(entry.profRank) },
                              ],
                              sections: [
                                {
                                  heading: 'Skill Usage',
                                  body: `Used for ${sk.label} checks during Exploration, Influence, Chases, and Tactical Combat actions.`,
                                },
                              ],
                            }))}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#11141B] border border-white/5"
                          >
                            <span className={entry.profRank > 0 ? 'text-[#F3F4F6]' : 'text-[#6B7280]'}>
                              {sk.label}
                            </span>
                            <span className="font-mono tabular-nums text-[#E5B85C]">
                              {formatMod(resolveWornItemModifier(selected,sk.key,entry.modifier).total)}{' '}
                              <span className="text-[10px] text-[#9CA3AF]">{profRankLabel(entry.profRank)}</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 1B: Companions, Eidolons & Familiars */}
            {sheetTab === 'companions' && (
              <div className="space-y-4">
                {(selected.companions ?? []).length === 0 ? (
                  <p className="text-xs md:text-sm text-[#9CA3AF]">
                    No Animal Companion, Eidolon, or Familiar attached yet. Add one below—Pathbuilder exports with pets or Summoner/Beastmaster feats auto-attach here too!
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(selected.companions ?? []).map((comp) => (
                      <div
                        key={comp.id}
                        className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            {comp.portraitUrl ? (
                              <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-[#62C38E]/50 shrink-0 bg-[#1A1F2B]">
                                <img
                                  src={comp.portraitUrl}
                                  alt={comp.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>
                            ) : (
                              <div
                                className="w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs text-[#F3F4F6] ring-2 ring-[#62C38E]/50 shrink-0"
                                style={{ backgroundColor: comp.portraitColor || '#264438' }}
                              >
                                {getCharacterInitials(comp.name)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-display text-sm font-bold text-[#F3F4F6]">
                                {comp.name}{' '}
                                <span className="font-sans text-xs font-normal text-[#E5B85C]">
                                  · {comp.subtype} ({comp.kind === 'eidolon' ? 'Eidolon · Shared HP' : comp.kind === 'familiar' ? 'Familiar Minion' : 'Animal Companion'})
                                </span>
                              </div>
                              <div className="text-[#9CA3AF] tabular-nums mt-0.5">
                                Size {comp.size} · {comp.kind === 'eidolon' ? `Shared HP ${selected.maxHp}` : `HP ${comp.maxHp}`} · AC {comp.ac} · Speed {comp.speedFt} ft · {comp.vision} vision
                                {comp.isMature ? ' · Mature (Free Action)' : ''}
                                {comp.isMount ? ' · Mount' : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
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
                        {(compKind === 'eidolon' ? EIDOLON_PRESETS : ANIMAL_COMPANION_PRESETS).map((p) => (
                          <option key={p.subtype} value={p.subtype}>{p.subtype}</option>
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
                          checked={compMature}
                          onChange={(e) => setCompMature(e.target.checked)}
                          className="accent-[#D4A24C]"
                        />
                        <span>Mature Companion (1 free Stride/Strike if not Commanded)</span>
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

                  <button
                    type="button"
                    disabled={compKind === 'eidolon' && !canAcquireNativeEidolon(selected.className, selected.companions)}
                    onClick={handleAddCompanion}
                    className="px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold"
                  >
                    Attach to {selected.name}
                  </button>
                </div>
              </div>
            )}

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
                {allSpells.length === 0 && selected.rituals.length === 0 ? (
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
                        {sc.castingType === 'prepared' && (() => {
                          const prepared = ensurePreparedSlots(sc);
                          return (
                            <div className="rounded-md border border-white/10 bg-[#11141B]/60 px-3 py-2 text-[11px] text-[#B4BAC6] space-y-0.5">
                              <div className="font-semibold text-[#9DB4FF]">Prepared spells</div>
                              {slotRanks(prepared).map((r) => (
                                <div key={r}>
                                  <span className="text-[#9CA3AF]">Rank {r}:</span>{' '}
                                  {(prepared.preparedSlots?.[r] ?? []).map((sl) => sl.spellName ?? '—').join(', ')}
                                </div>
                              ))}
                            </div>
                          );
                        })()}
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
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 p-3 text-xs"
                            >
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-[#F3F4F6]">{sp.name}</span>
                                  {sc.signatureSpells?.some((n) => normalizeRulesName(n) === normalizeRulesName(sp.name)) && (
                                    <span className="text-[#E5B85C]" title="Signature spell">✦ signature</span>
                                  )}
                                  <span className="text-[#9CA3AF]">
                                    {sp.isCantrip ? 'Cantrip' : `Rank ${sp.rank}`} · {sp.actions}◆ · {sp.rangeFt} ft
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
                                <p className="text-[#9CA3AF]">{sp.description}</p>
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
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 p-3 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-[#F3F4F6]">{sp.name}</span>
                              <span className="text-[#9CA3AF] ml-2">Rank {sp.rank} · {sp.actions}◆</span>
                              <p className="text-[#9CA3AF] mt-0.5">{sp.description}</p>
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
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 p-3 text-xs"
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
                      <p className="text-[#9CA3AF]">{ft.summary}</p>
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

            {/* Tab 4: Story Bio & Physical Description */}
            {sheetTab === 'bio' && (
              <div className="space-y-3">
                {!editingBio ? (
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#D4A24C]" />
                        <span>Character Identity (Used in Story Callbacks &amp; Session Handoffs)</span>
                      </span>
                      <button
                        type="button"
                        onClick={startEditBio}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#E5B85C]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Story Bio</span>
                      </button>
                    </div>
                    <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-2.5 text-xs md:text-sm">
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Physical Description</div>
                        <p className="text-[#F3F4F6] mt-0.5">
                          {selected.physicalDescription || 'No physical description added yet.'}
                        </p>
                      </div>
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Short Background</div>
                        <p className="text-[#F3F4F6] mt-0.5">
                          {selected.backgroundSummary || 'No background summary added yet.'}
                        </p>
                      </div>
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Personal Hooks</div>
                        <p className="text-[#E5B85C] mt-0.5">
                          {selected.personalHooks || 'No personal story hooks listed.'}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-[#B4BAC6] mb-1">Physical Description</label>
                      <textarea
                        rows={2}
                        value={bioDesc}
                        onChange={(e) => setBioDesc(e.target.value)}
                        className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#B4BAC6] mb-1">Short Background</label>
                      <textarea
                        rows={3}
                        value={bioBg}
                        onChange={(e) => setBioBg(e.target.value)}
                        className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#B4BAC6] mb-1">Personal Hooks</label>
                      <input
                        type="text"
                        value={bioHooks}
                        onChange={(e) => setBioHooks(e.target.value)}
                        className="w-full px-3 py-2 min-h-[42px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={saveBio}
                        className="px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold"
                      >
                        Save Character Identity
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingBio(false)}
                        className="px-3 py-2 min-h-[40px] rounded-md bg-white/5 text-xs text-[#B4BAC6]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
                {selected && (
                  <CharacterJournal
                    characterName={selected.name}
                    notes={characterNotes.filter((n) => n.characterId === selected.id)}
                    choices={choiceLog.filter((c) => c.characterId === selected.id)}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
};
