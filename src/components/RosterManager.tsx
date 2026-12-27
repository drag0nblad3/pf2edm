import type { FreeArchetypeRule } from '../lib/rules/core/campaignArchetypePolicy';
import { RosterCharacterHeader, useRosterPortraitStudio } from './RosterCharacterHeader';
import {RosterOverview} from './RosterOverview';
import { RosterVitalStrip } from './RosterCharacterFacts';
import type { PartyStores } from './RosterInventoryExtras';
import { RosterInventoryPanel } from './RosterInventoryPanel';
import { RosterBuildHistoryPanel } from './RosterBuildHistoryPanel';
import { RosterRulesInspector, useRosterRulesInspector } from './RosterRulesInspector';
import { RosterCompanionsPanel, useRosterCompanions } from './RosterCompanionsPanel';
import { useRosterPathbuilder } from './useRosterPathbuilder';
import { PathbuilderImportPanel, PathbuilderUpdatePanel } from './RosterPathbuilderPanels';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronLeft, Copy, Download, Edit3, FileJson, FileText, Hammer, Sparkles, UserPlus, Users } from 'lucide-react';
import { PlayMenuRow } from './PlayBar';
import { Sheet } from './Sheet';
import { CharacterBuilder } from './CharacterBuilder';
import { characterEdit, type CharacterEdit } from '../lib/editCharacter';
import { CharacterJournal } from './CharacterJournal';
import {
  CharacterSheet,
  ImportedFeat,
  SpellEntry,
  CharacterNote,
  StoryChoiceRecord,
} from '../types/pf2e';
import {
  createStarterRoster,
} from '../lib/pathbuilderParser';
import { applyExternalRuleResults, queueExternalRule, buildExternalRulesExport, pendingExternalRules } from '../lib/externalRules';
import {
  getCharacterInitials,
} from '../lib/portraitRenderer';
import {
  buildOpeningPartyExportPacket,
  buildPartyJsonExport,
  downloadTextFile,
} from '../lib/handoffPacket';
import { buildCharacterInspect, useInspect } from './InspectOverlay';

import type {ReviewedFeatAcquisition} from '../lib/rules/integration/persistedFeatSources';
import type {CharacterBuilderDraft} from '../lib/pf2eBuilderData';
import type {RestrictedSpellSelection} from '../lib/rules/integration/reviewedRestrictedSpellAcquisition';
import {RosterGateImpulsePanel} from './KineticGateFields';
import {RosterDniRechoicePanel} from './RosterDniRechoicePanel';

interface RosterManagerProps {
  roster: CharacterSheet[];
  activePartyIds: string[];
  campaignTitle?: string;
  targetPartyLevel?: number;
  /** Campaign uses the Free Archetype variant rule. */
  freeArchetype?: FreeArchetypeRule;
  defaultShowImport?: boolean;
  onCloseDefaultImport?: () => void;
  onAddCharacter: (char: CharacterSheet, approvals?:readonly ReviewedFeatAcquisition[]) => void;
  onCreateRestricted?: (draft:CharacterBuilderDraft,pick:RestrictedSpellSelection)=>{ok:true;id:string}|{ok:false;reason:string};
  onUpdateCharacter: (char: CharacterSheet) => void;
  /** The party's gold, vault and trading partners, as one hero reaches them. */
  storesFor: (pcId: string) => PartyStores;
  onDeleteCharacter: (id: string) => void;
  /** Save a level 1 character reopened in the builder; returns why it could not be saved. */
  onEditCharacter: (id: string, draft: CharacterBuilderDraft, pick: RestrictedSpellSelection | undefined, keepArt: boolean) => string | undefined;
  expeditionActive: boolean;
  onTogglePartyMember: (id: string) => void;
  /** Reflection answers, downtime moments and choice notes from play */
  characterNotes?: CharacterNote[];
  choiceLog?: StoryChoiceRecord[];
}

export const RosterManager: React.FC<RosterManagerProps> = ({
  roster,
  activePartyIds,
  campaignTitle,
  targetPartyLevel = 1,
  freeArchetype = false,
  defaultShowImport = false,
  onCloseDefaultImport,
  onAddCharacter,
  onCreateRestricted,
  onUpdateCharacter,
  storesFor,
  onDeleteCharacter,
  onEditCharacter,
  expeditionActive,
  onTogglePartyMember,
  characterNotes = [],
  choiceLog = [],
}) => {
  const [selectedId, setSelectedId] = useState<string>(roster[0]?.id ?? '');
  const [sheetTab, setSheetTab] = useState<'overview' | 'inventory' | 'companions' | 'spells' | 'feats' | 'build' | 'bio'>('overview');
  const { longPressProps } = useInspect();

  // New Character Builder, Iconic Recruiter & Import Drawers
  const [showBuilder, setShowBuilder] = useState<boolean>(false);
  const [pendingRestrictedId,setPendingRestrictedId]=useState<string>();
  const [restrictedCreateError,setRestrictedCreateError]=useState('');
  useEffect(()=>{
    if(!pendingRestrictedId)return;
    if(roster.some(c=>c.id===pendingRestrictedId)){
      setSelectedId(pendingRestrictedId);setShowBuilder(false);setRestrictedCreateError('');
    }else setRestrictedCreateError('Campaign changed during character creation. No character was added; retry.');
    setPendingRestrictedId(undefined);
  },[pendingRestrictedId,roster]);
  const [showIconicPicker, setShowIconicPicker] = useState<boolean>(false);
  const [showIconicPlanFor, setShowIconicPlanFor] = useState<string | null>(null);
  const selected = roster.find((c) => c.id === selectedId) ?? roster[0];
  const [editing, setEditing] = useState<CharacterEdit>();
  const editable = useMemo(() => selected && characterEdit(selected), [selected]);
  const editorTop = useRef<HTMLDivElement>(null);
  useEffect(() => { if (editing) editorTop.current?.scrollIntoView({ block: 'start' }); }, [editing]);
  const rulesInspector = useRosterRulesInspector(selected);
  const { allSpells, setSheetSearch } = rulesInspector;
  const pathbuilder = useRosterPathbuilder({ selected, targetPartyLevel, freeArchetype, defaultShowImport,
    onCloseDefaultImport, onAddCharacter, onUpdateCharacter, setSelectedId });
  const { showImport, setShowImport, importNotice, setImportNotice, showUpdateMerge, setShowUpdateMerge, setPendingMerge } = pathbuilder;

  // Bio Inline Editor
  const [editingBio, setEditingBio] = useState(false);
  const [bioDesc, setBioDesc] = useState('');
  const [bioBg, setBioBg] = useState('');
  const [bioHooks, setBioHooks] = useState('');

  // On-Demand Rules Auto-Fill State
  const [ruleResultsText, setRuleResultsText] = useState('');
  const [resolveNote, setResolveNote] = useState<string | null>(null);

  const portrait = useRosterPortraitStudio(selected, onUpdateCharacter);
  const { setPortraitNote, setShowPortraitUrlBox } = portrait;
  const companions = useRosterCompanions(selected, selected && storesFor(selected.id), onUpdateCharacter, setPortraitNote);

  // Party Export Drawer & Collapsible Inspector Sections
  const [showPartyExport, setShowPartyExport] = useState(false);
  const [copiedPartyExport, setCopiedPartyExport] = useState(false);
  const [showStrikesSection, setShowStrikesSection] = useState(true);
  const [showSkillsSection, setShowSkillsSection] = useState(true);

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

  /** Building, importing, recruiting and exporting take the whole page on phones. */
  const busy = showBuilder || showImport || showIconicPicker || showPartyExport || !!editing;
  const [showAdd, setShowAdd] = useState(false);
  /** Phones show the party as a row of faces, or everyone in the Lodge when asked. */
  const [showEveryone, setShowEveryone] = useState(false);
  const stripHeroes = [...deployedParty, ...(selected && !activePartyIds.includes(selected.id) ? [selected] : [])];
  const pickHero = (id: string) => {
    setSelectedId(id);
    setShowEveryone(false);
    setShowUpdateMerge(false);
    setPendingMerge(null);
    setEditingBio(false);
    setPortraitNote(null);
    setShowPortraitUrlBox(false);
  };
  const openPanel = (panel?: 'build' | 'iconic' | 'import' | 'export') => {
    setShowAdd(false);
    setShowBuilder(panel === 'build');
    setShowIconicPicker(panel === 'iconic');
    setShowImport(panel === 'import');
    setShowPartyExport(panel === 'export');
    if (panel !== 'import') onCloseDefaultImport?.();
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

  return (
    <div className="max-w-[1440px] mx-auto px-2.5 md:px-5 py-2.5 md:py-3 pb-20 md:pb-8 space-y-2.5 md:space-y-3.5">
      {/* Phones: one row, with every way to add a hero behind one button. */}
      <div className="md:hidden flex items-center justify-between gap-2">
        {busy ? (
          <button type="button" onClick={() => { openPanel(); setEditing(undefined); }} className="min-h-[40px] pr-3 inline-flex items-center gap-1 text-sm font-semibold text-[#E5B85C] cursor-pointer">
            <ChevronLeft className="w-5 h-5" />{editing ? 'Discard changes' : showBuilder ? 'Close builder' : 'Back to the roster'}
          </button>
        ) : (<>
          <h1 className="font-display text-lg font-bold text-[#F3F4F6]">Roster</h1>
          <button type="button" aria-haspopup="dialog" onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-md bg-[#D4A24C] text-xs font-semibold text-[#11141B] cursor-pointer">
            <UserPlus className="w-4 h-4" />Add hero
          </button>
        </>)}
      </div>
      {showAdd && (
        <Sheet title="Heroes" onClose={() => setShowAdd(false)}>
          <PlayMenuRow icon={<Hammer className="w-4 h-4 text-[#E5B85C]" />} label="Build a character" note="Choose ancestry, class, feats and gear" onClick={() => openPanel('build')} />
          <PlayMenuRow icon={<UserPlus className="w-4 h-4 text-[#E5B85C]" />} label="Import from Pathbuilder 2e" onClick={() => openPanel('import')} />
          <PlayMenuRow icon={<Users className="w-4 h-4 text-[#E5B85C]" />} label="Recruit an iconic hero" note="Ready to play, with a plan through level 20" onClick={() => openPanel('iconic')} />
          <PlayMenuRow icon={<FileText className="w-4 h-4 text-[#E5B85C]" />} label="Export the party" onClick={() => openPanel('export')} />
        </Sheet>
      )}

      {/* Header Row */}
      <div className="max-md:hidden flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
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
            disabled={!!editing}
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
        const availableIconics = createStarterRoster(1).filter(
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
                  Add a Level 1 iconic agent with a default advancement plan through Level 20. Long-press any hero to inspect their full stats.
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
      {editing && <div ref={editorTop} className="scroll-mt-16">
        <CharacterBuilder
          key={editing.id}
          editing={editing}
          startingLevel={1}
          onCreate={() => undefined}
          onCreateRestricted={() => undefined}
          onSaveEdit={(draft, pick, keepArt) => {
            const issue = onEditCharacter(editing.id, draft, pick, keepArt);
            if (!issue) setEditing(undefined);
            return issue;
          }}
          onCancel={() => setEditing(undefined)}
          freeArchetype={freeArchetype}
        />
      </div>}
      {showBuilder && !editing && (
        <CharacterBuilder
          startingLevel={targetPartyLevel}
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
      {showImport && <PathbuilderImportPanel workflow={pathbuilder} targetPartyLevel={targetPartyLevel} onCloseDefaultImport={onCloseDefaultImport} />}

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
      <div className={`grid grid-cols-1 lg:grid-cols-12 gap-2.5 md:gap-3.5${busy ? ' max-md:hidden' : ''}`}>
        {/* Phones and tablets: the party in one row, then everyone else a tap away. */}
        <nav aria-label="Heroes" className="lg:hidden flex gap-1 overflow-x-auto no-scrollbar">
          {stripHeroes.map((pc) => {
            const current = selected?.id === pc.id && !showEveryone;
            return (
              <button key={pc.id} type="button" aria-pressed={current} onClick={() => pickHero(pc.id)} {...longPressProps(() => buildCharacterInspect(pc))}
                className={`flex-1 min-w-[60px] max-w-[96px] rounded-lg border px-0.5 py-1.5 text-center cursor-pointer ${current ? 'border-[#D4A24C] bg-[#D4A24C]/15' : 'border-white/10 bg-[#1A1F2B]'}`}>
                {pc.portraitUrl ? (
                  <img src={pc.portraitUrl} alt="" referrerPolicy="no-referrer" className="w-9 h-9 mx-auto rounded-full object-cover object-top bg-[#11141B]" />
                ) : (
                  <span className="w-9 h-9 mx-auto rounded-full grid place-items-center text-[11px] font-bold text-[#F3F4F6]" style={{ backgroundColor: pc.portraitColor || '#2A3347' }}>{getCharacterInitials(pc.name)}</span>
                )}
                <span className={`block mt-0.5 truncate text-[11px] font-semibold ${current ? 'text-[#E5B85C]' : 'text-[#D1D5DB]'}`}>{pc.name}</span>
              </button>
            );
          })}
          <button type="button" aria-expanded={showEveryone} onClick={() => setShowEveryone((v) => !v)}
            className={`flex-1 min-w-[60px] max-w-[96px] rounded-lg border px-0.5 py-1.5 text-center cursor-pointer ${showEveryone ? 'border-[#D4A24C] bg-[#D4A24C]/15 text-[#E5B85C]' : 'border-white/10 bg-[#1A1F2B] text-[#D1D5DB]'}`}>
            <span className="h-9 grid place-items-center"><Users className="w-5 h-5" /></span>
            <span className="block mt-0.5 text-[11px] font-semibold tabular-nums">All {roster.length}</span>
          </button>
        </nav>

        {/* Roster List */}
        <div className={`lg:col-span-4 space-y-2${showEveryone ? '' : ' max-lg:hidden'}`}>
          <p className="lg:hidden text-xs text-[#9CA3AF]">{activePartyIds.length} of 4 places in the party are filled.</p>
          {roster.map((pc) => {
            const isDeployed = activePartyIds.includes(pc.id);
            const isSelected = selected?.id === pc.id;
            const cannotAddMore = !isDeployed && activePartyIds.length >= 4;

            return (
              <div
                key={pc.id}
                {...longPressProps(() => buildCharacterInspect(pc))}
                onClick={() => pickHero(pc.id)}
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
                <div className="max-md:hidden mt-1.5 flex items-center justify-between text-[11px] text-[#9CA3AF]">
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
          <div className={`lg:col-span-8 rounded-xl bg-[#1A1F2B] border border-white/10 p-2.5 md:p-4 space-y-2.5 md:space-y-3${showEveryone ? ' max-lg:hidden' : ''}`}>
            <RosterCharacterHeader selected={selected} targetPartyLevel={targetPartyLevel}
              onUpdateCharacter={onUpdateCharacter} onDeleteCharacter={onDeleteCharacter}
              away={expeditionActive && activePartyIds.includes(selected.id)} onEdit={editable && !editing ? () => { setShowBuilder(false); setEditing(editable); } : undefined} pathbuilder={pathbuilder}
              deployed={activePartyIds.includes(selected.id)}
              onToggleDeployed={activePartyIds.includes(selected.id) || activePartyIds.length < 4 ? () => onTogglePartyMember(selected.id) : undefined}
              portrait={portrait} showIconicPlanFor={showIconicPlanFor} setShowIconicPlanFor={setShowIconicPlanFor} />

            {/* Update-Merge from Pathbuilder Panel */}
            {showUpdateMerge && <PathbuilderUpdatePanel workflow={pathbuilder} selected={selected} />}

            <RosterVitalStrip character={selected}/>

            {/* Sub-Tabs */}
            <div className="grid grid-cols-7 md:flex md:gap-1 border-b border-white/10 md:overflow-x-auto">
              {[
                { id: 'overview', label: 'Combat & Skills', short: 'Combat' },
                { id: 'spells', label: `Spellcasting (${allSpells.length})`, short: 'Spells' },
                { id: 'feats', label: `All Feats (${selected.feats.length})`, short: 'Feats' },
                { id: 'inventory', label: 'Inventory', short: 'Gear' },
                { id: 'build', label: 'Build & Advancement', short: 'Build' },
                { id: 'companions', label: `Companions (${selected.companions?.length ?? 0})`, short: 'Allies' },
                { id: 'bio', label: 'Story & Description', short: 'Story' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-label={t.label}
                  aria-pressed={sheetTab === t.id}
                  onClick={() => {
                    setSheetTab(t.id as typeof sheetTab);
                    setSheetSearch('');
                  }}
                  className={`max-md:min-h-[40px] md:px-3.5 md:py-2.5 text-[11px] md:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                    sheetTab === t.id
                      ? 'border-[#D4A24C] text-[#E5B85C]'
                      : 'border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]'
                  }`}
                >
                  <span className="md:hidden">{t.short}</span>
                  <span className="max-md:hidden">{t.label}</span>
                </button>
              ))}
            </div>

            {resolveNote && (
              <div className="text-xs text-[#E5B85C] bg-[#D4A24C]/10 border border-[#D4A24C]/30 rounded-md px-3 py-2">
                {resolveNote}
              </div>
            )}

            {selected && <RosterGateImpulsePanel key={'gate-'+selected.id} selected={selected} onUpdateCharacter={onUpdateCharacter}/>}
            {selected && <RosterDniRechoicePanel key={'dni-'+selected.id} selected={selected} onUpdateCharacter={onUpdateCharacter}/>}

            {/* Tab 1: Overview */}
            {sheetTab === 'overview' && <RosterOverview selected={selected} onUpdateCharacter={onUpdateCharacter} showStrikesSection={showStrikesSection} setShowStrikesSection={setShowStrikesSection} showSkillsSection={showSkillsSection} setShowSkillsSection={setShowSkillsSection} longPressProps={longPressProps}/>}

            {sheetTab === 'inventory' && <RosterInventoryPanel key={selected.id} selected={selected} stores={storesFor(selected.id)} onUpdateCharacter={onUpdateCharacter}/>}
            {sheetTab === 'build' && <RosterBuildHistoryPanel key={selected.id} selected={selected} onUpdateCharacter={onUpdateCharacter}/>}

            {/* Tab 1B: Companions, Eidolons & Familiars */}
            {sheetTab === 'companions' && <RosterCompanionsPanel selected={selected} workflow={companions} />}

            {/* Spells and feats share a single inspector workflow. */}
            {(sheetTab === 'spells' || sheetTab === 'feats') && (
              <RosterRulesInspector selected={selected} sheetTab={sheetTab} workflow={rulesInspector}
                onUpdateCharacter={onUpdateCharacter} handleAutoFillRule={handleAutoFillRule} longPressProps={longPressProps} />
            )}

            {/* Tab 4: Story Bio & Physical Description */}
            {sheetTab === 'bio' && (
              <div className="space-y-3">
                {!editingBio ? (
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[#D4A24C]" />
                        <span>Who they are</span>
                      </span>
                      <button
                        type="button"
                        onClick={startEditBio}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#E5B85C]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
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

            {selected && (['spells', 'feats', 'build'].includes(sheetTab) || pendingExternalRules(selected).length > 0) && (
              <details className="rounded-lg border border-white/10 px-3 py-2 space-y-2">
                <summary className="text-xs font-semibold text-[#E5B85C] cursor-pointer">External rules review ({pendingExternalRules(selected).length} pending)</summary>
                <p className="text-xs text-[#9CA3AF]">Request unsupported rules below, export for source-checked review, then paste the returned JSON. No live AI requests.</p>
                <button type="button" className="px-3 py-2 rounded bg-white/10 text-xs" onClick={() => downloadTextFile('wayfinder-rule-requests.json', JSON.stringify(buildExternalRulesExport(roster), null, 2), 'application/json')}>Download all rule requests</button>
                <textarea className="w-full bg-[#11141B] border border-white/15 rounded p-2 text-xs" rows={3} value={ruleResultsText} onChange={e => setRuleResultsText(e.target.value)} placeholder="Paste returned rules JSON" />
                <button type="button" className="px-3 py-2 rounded bg-[#D4A24C] text-[#11141B] text-xs" onClick={handleApplyRuleResults}>Validate &amp; apply to roster</button>
              </details>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
};
