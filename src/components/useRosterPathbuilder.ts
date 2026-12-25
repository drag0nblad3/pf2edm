import type { FreeArchetypeRule } from '../lib/rules/core/campaignArchetypePolicy';
import { useState, type ChangeEvent } from 'react';
import type { CharacterDiffItem, CharacterSheet, ClericDoctrineChoice, PfsFaction, WeaponGroup } from '../types/pf2e';
import { computePathbuilderUpdateMerge, parsePathbuilderJson } from '../lib/pathbuilderParser';

interface PathbuilderWorkflowOptions {
  selected: CharacterSheet | undefined;
  targetPartyLevel: number;
  freeArchetype: FreeArchetypeRule;
  defaultShowImport: boolean;
  onCloseDefaultImport?: () => void;
  onAddCharacter: (character: CharacterSheet) => void;
  onUpdateCharacter: (character: CharacterSheet) => void;
  setSelectedId: (id: string) => void;
}

/** Keep draft state mounted at the roster level even when either form is closed. */
export function useRosterPathbuilder({
  selected, targetPartyLevel, freeArchetype, defaultShowImport, onCloseDefaultImport,
  onAddCharacter, onUpdateCharacter, setSelectedId,
}: PathbuilderWorkflowOptions) {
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

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>, target: 'new' | 'update') => {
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

  return {
    showImport,
    setShowImport,
    importMethod,
    setImportMethod,
    pbIdInput,
    setPbIdInput,
    rawJsonInput,
    setRawJsonInput,
    newFaction,
    setNewFaction,
    newDescription,
    setNewDescription,
    newBackground,
    setNewBackground,
    newHooks,
    setNewHooks,
    importFighterGroup,
    setImportFighterGroup,
    autoScaleToPartyLevel,
    setAutoScaleToPartyLevel,
    importDoctrine,
    setImportDoctrine,
    importBusy,
    importError,
    importNotice,
    setImportNotice,
    showUpdateMerge,
    setShowUpdateMerge,
    updatePbId,
    setUpdatePbId,
    updateRawJson,
    setUpdateRawJson,
    updateFighterGroup,
    setUpdateFighterGroup,
    updateDoctrine,
    setUpdateDoctrine,
    updateBusy,
    updateError,
    setUpdateError,
    pendingMerge,
    setPendingMerge,
    handleImportNew,
    handleFileUpload,
    handlePreviewUpdateMerge,
    handleConfirmUpdateMerge,
  };
}

export type RosterPathbuilderWorkflow = ReturnType<typeof useRosterPathbuilder>;
