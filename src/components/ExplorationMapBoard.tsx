import { dialogueMinutes,mapTravelMinutes,hotspotMinutes } from '../lib/campaigns/explorationTime';
import {formatDuration} from '../lib/restTracking';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  DoorOpen,
  Eye,
  Feather,
  MessageSquare,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  CharacterSheet,
  ExplorationHotspot,
  ExplorationInlineDialogueOption,
  ExplorationMapConfig,
  ExplorationMapMarker,
  HubLead,
  SkillKey,
  StoryChoiceRecord,
  StoryChoiceSpec,
} from '../types/pf2e';
import { resolveExplorationCheck, resolveExplorationAssurance, requiresExplorationCheck } from '../lib/campaignExploration';
import { isChoiceDecided, meetsFlagGate } from '../lib/storyChoices';
import {
  degreeLabel,
  evaluateDegreeOfSuccess,
  formatMod,
  getBestPcForSkill,
  rollD20,
  rollSecretCheck,
  formatSecretRollText,
} from '../lib/pf2eRules';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { playSfx } from '../lib/sfx';
import { buildCharacterInspect, InspectDetail, useInspect } from './InspectOverlay';
import { DM_DIM_CLASS, DM_DIM_TEXT_CLASS, DmTag, useDmMode } from '../lib/dmMode';

interface ExplorationMapBoardProps {
  sceneId: string;
  sceneTitle: string;
  location: string;
  mapConfig: ExplorationMapConfig;
  party: CharacterSheet[];
  activePc: CharacterSheet;
  selectedPcId: string;
  onSelectPc: (pcId: string) => void;
  onAdvanceTime?: (minutes:number,label:string)=>void;
  hubTravel?:boolean;
  // Exploration hotspots (optional)
  hotspots?: ExplorationHotspot[];
  hotspotResults?: Record<string, string>;
  /** Raw secret-check details per hotspot, shown only in DM Mode */
  hotspotGmDetails?: Record<string, string>;
  onInspectHotspot?: (hsId: string,useAssurance?:boolean) => void;
  // Inline events & mini-conversations
  onGrantFlagsSeedsLoot: (payload: {
    flags?: string[];
    seeds?: string[];
    loot?: { name: string; gpValue: number; description: string; assignedToPcId: string };
  }) => void;
  resolveNpcPortrait: (npcId?: string, speakerName?: string) => string | null;
  // Hub leads (optional, used when rendering a Hub map)
  hubLeads?: HubLead[];
  visitedLeadIds?: string[];
  timeRemaining?: number;
  onSelectHubLead?: (lead: HubLead) => void;
  // Exits & Climax navigation
  onNavigateNode?: (targetNodeId: string) => void;
  climaxLockedReason?: string | null;
  exitLockedReason?: string | null;
  // Discoverable / unlockable waypoints
  sessionFlags?: string[];
  discoveredMarkerIds?: string[];
  onDiscoverMarker?: (markerId: string) => void;
  // Optional Outfitter Shop hook for provisioner waypoints
  partyGoldGp?: number;
  onOpenOutfitter?: () => void;
  // Role-play choices made on inline dialogue
  storyChoices?: StoryChoiceRecord[];
  onRecordChoice?: (spec: StoryChoiceSpec, actor: CharacterSheet, sourceName: string) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 2.6;

export const ExplorationMapBoard: React.FC<ExplorationMapBoardProps> = ({
  sceneId,
  sceneTitle,
  location,
  mapConfig,
  party,
  activePc,
  selectedPcId,
  onSelectPc,
  onAdvanceTime,
  hubTravel=false,
  hotspots = [],
  hotspotResults = {},
  hotspotGmDetails = {},
  onInspectHotspot,
  onGrantFlagsSeedsLoot,
  resolveNpcPortrait,
  hubLeads = [],
  visitedLeadIds = [],
  timeRemaining,
  onSelectHubLead,
  onNavigateNode,
  climaxLockedReason,
  exitLockedReason,
  sessionFlags = [],
  discoveredMarkerIds = [],
  onDiscoverMarker,
  partyGoldGp,
  onOpenOutfitter,
  storyChoices = [],
  onRecordChoice,
}) => {
  const [partyPos, setPartyPos] = useState<{ x: number; y: number }>({
    x: mapConfig.startXPct,
    y: mapConfig.startYPct,
  });
  const [prevPos, setPrevPos] = useState<{ x: number; y: number } | null>(null);
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
  const [visitedMarkerIds, setVisitedMarkerIds] = useState<string[]>([]);
  const [inlineOptionResults, setInlineOptionResults] = useState<
    Record<string, { speaker: string; question: string; pcName: string; text: string; isSecret?: boolean; gmDetail?: string }>
  >({});
  const [inlineDialogueOrder, setInlineDialogueOrder] = useState<Record<string, string[]>>({});
  const [showDirectory, setShowDirectory] = useState(false);
  const [localDiscoveredIds, setLocalDiscoveredIds] = useState<string[]>([]);
  const [discoveryToast, setDiscoveryToast] = useState<{
    marker: ExplorationMapMarker;
    reason: 'proximity' | 'unlocked';
  } | null>(null);
  const { longPressProps } = useInspect();
  const { dmMode } = useDmMode();
  const prevVisibleIdsRef = useRef<Set<string> | null>(null);

  // Pinch-zoom & wheel-zoom state
  const [zoomScale, setZoomScale] = useState<number>(1);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    startDist: number;
    startScale: number;
    anchorXRatio: number;
    anchorYRatio: number;
  } | null>(null);

  const isMarkerSecret = (m: ExplorationMapMarker): boolean =>
    Boolean(m.hiddenByDefault || (m.hiddenUntilAnyFlag && m.hiddenUntilAnyFlag.length > 0));

  const isMarkerVisible = (m: ExplorationMapMarker): boolean => {
    if (!isMarkerSecret(m)) return true;
    if (discoveredMarkerIds.includes(m.id) || localDiscoveredIds.includes(m.id)) return true;
    if (m.hiddenUntilAnyFlag && m.hiddenUntilAnyFlag.some((f) => sessionFlags.includes(f))) return true;
    if (m.hotspotId && hotspotResults[m.hotspotId]) return true;
    return false;
  };

  const visibleMarkers = useMemo(
    () => mapConfig.markers.filter((m) => isMarkerVisible(m)),
    [mapConfig.markers, discoveredMarkerIds, localDiscoveredIds, sessionFlags, hotspotResults]
  );
  // DM Mode: undiscovered secret waypoints, drawn as dimmed ghost pins the party cannot use
  const dmHiddenMarkers = useMemo(
    () => (dmMode ? mapConfig.markers.filter((m) => !isMarkerVisible(m)) : []),
    [dmMode, mapConfig.markers, discoveredMarkerIds, localDiscoveredIds, sessionFlags, hotspotResults]
  );
  const describeHiddenReveal = (m: ExplorationMapMarker): string => {
    const parts: string[] = [];
    if (m.hiddenUntilAnyFlag && m.hiddenUntilAnyFlag.length > 0) {
      parts.push(`appears when flag set: ${m.hiddenUntilAnyFlag.join(' or ')}`);
    }
    if (m.discoverRadiusPct) parts.push('found by walking close to it');
    if (m.hotspotId) parts.push('revealed by its linked investigation');
    return parts.length > 0 ? parts.join('; ') : 'hidden until discovered';
  };

  // Reset party position when switching to a different scene map
  useEffect(() => {
    setPartyPos({ x: mapConfig.startXPct, y: mapConfig.startYPct });
    setPrevPos(null);
    setActiveMarkerId(null);
    setZoomScale(1);
    setDiscoveryToast(null);
    prevVisibleIdsRef.current = null;
  }, [sceneId, mapConfig.startXPct, mapConfig.startYPct]);

  // Announce newly unlocked waypoints (e.g., unlocked by a story flag or conversation clue)
  useEffect(() => {
    const currentSet = new Set(visibleMarkers.map((m) => m.id));
    if (prevVisibleIdsRef.current === null) {
      prevVisibleIdsRef.current = currentSet;
      return;
    }
    for (const m of visibleMarkers) {
      if (!prevVisibleIdsRef.current.has(m.id) && isMarkerSecret(m)) {
        if (!localDiscoveredIds.includes(m.id)) {
          setDiscoveryToast({ marker: m, reason: 'unlocked' });
          playSfx('hit');
        }
        if (!discoveredMarkerIds.includes(m.id)) {
          onDiscoverMarker?.(m.id);
        }
      }
    }
    prevVisibleIdsRef.current = currentSet;
  }, [visibleMarkers]);

  const clampZoom = (val: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(val.toFixed(2))));

  const applyZoomAnchored = (nextScale: number, clientX?: number, clientY?: number) => {
    const clamped = clampZoom(nextScale);
    const wrap = scrollWrapRef.current;
    if (!wrap || clamped === zoomScale) {
      setZoomScale(clamped);
      return;
    }
    const rect = wrap.getBoundingClientRect();
    const focalX = clientX !== undefined ? clientX - rect.left : rect.width / 2;
    const focalY = clientY !== undefined ? clientY - rect.top : rect.height / 2;
    const ratioX = (wrap.scrollLeft + focalX) / Math.max(1, wrap.scrollWidth);
    const ratioY = (wrap.scrollTop + focalY) / Math.max(1, wrap.scrollHeight);

    setZoomScale(clamped);
    requestAnimationFrame(() => {
      if (!scrollWrapRef.current) return;
      scrollWrapRef.current.scrollLeft = Math.max(
        0,
        ratioX * scrollWrapRef.current.scrollWidth - focalX
      );
      scrollWrapRef.current.scrollTop = Math.max(
        0,
        ratioY * scrollWrapRef.current.scrollHeight - focalY
      );
    });
  };

  // Non-passive mouse-wheel / trackpad zoom
  useEffect(() => {
    const el = scrollWrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
        if (!e.ctrlKey && !e.metaKey && zoomScale <= 1 && e.deltaY > 0) return;
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const delta = e.deltaY > 0 ? -0.15 : 0.15;
          applyZoomAnchored(zoomScale + delta, e.clientX, e.clientY);
        }
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomScale]);

  const movePartyTo = (nextX: number, nextY: number, explicitMarkerId?: string) => {
    const cx = Math.max(4, Math.min(96, nextX));
    const cy = Math.max(6, Math.min(94, nextY));
    const pace=Math.min(...party.map(p=>p.speedFt).filter(speed=>Number.isFinite(speed)&&speed>0));
    const minutes=mapTravelMinutes(partyPos,{x:cx,y:cy},mapConfig,pace,hubTravel);
    if(minutes>0)onAdvanceTime?.(minutes,`Walk through ${sceneTitle}`);
    setPrevPos(partyPos);
    setPartyPos({ x: cx, y: cy });
    playSfx('move');

    if (explicitMarkerId) {
      setActiveMarkerId(explicitMarkerId);
      setVisitedMarkerIds((prev) =>
        prev.includes(explicitMarkerId) ? prev : [...prev, explicitMarkerId]
      );
      return;
    }

    // Check proximity discovery of hidden waypoints first
    const newlyRevealed: ExplorationMapMarker[] = [];
    for (const m of mapConfig.markers) {
      if (isMarkerVisible(m)) continue;
      if (m.discoverRadiusPct && m.discoverRadiusPct > 0) {
        const d = Math.hypot(m.xPct - cx, m.yPct - cy);
        if (d <= m.discoverRadiusPct) {
          newlyRevealed.push(m);
        }
      }
    }
    if (newlyRevealed.length > 0) {
      const revealIds = newlyRevealed.map((m) => m.id);
      setLocalDiscoveredIds((prev) => Array.from(new Set([...prev, ...revealIds])));
      revealIds.forEach((id) => onDiscoverMarker?.(id));
      setDiscoveryToast({ marker: newlyRevealed[0], reason: 'proximity' });
      playSfx('hit');
    }

    // Check proximity auto-trigger against visible + newly discovered markers
    const interactivePool = [...visibleMarkers, ...newlyRevealed];
    let closest: { marker: ExplorationMapMarker; dist: number } | null = null;
    for (const m of interactivePool) {
      const radius = m.triggerRadiusPct ?? 7.5;
      const d = Math.hypot(m.xPct - cx, m.yPct - cy);
      if (d <= radius && (!closest || d < closest.dist)) {
        closest = { marker: m, dist: d };
      }
    }
    if (closest) {
      setActiveMarkerId(closest.marker.id);
      setVisitedMarkerIds((prev) =>
        prev.includes(closest!.marker.id) ? prev : [...prev, closest!.marker.id]
      );
    }
  };

  // Keyboard navigation (Arrow keys / WASD) when not focused inside an input/select
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const step = 4.5;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        movePartyTo(partyPos.x, partyPos.y - step);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        movePartyTo(partyPos.x, partyPos.y + step);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        movePartyTo(partyPos.x - step, partyPos.y);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        movePartyTo(partyPos.x + step, partyPos.y);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [partyPos, visibleMarkers, mapConfig.markers]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (pinchStateRef.current) return;
    const stage = mapStageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    movePartyTo(xPct, yPct);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 2 && scrollWrapRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const wrap = scrollWrapRef.current;
      const rect = wrap.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      pinchStateRef.current = {
        startDist: Math.max(10, dist),
        startScale: zoomScale,
        anchorXRatio: (wrap.scrollLeft + midX) / Math.max(1, wrap.scrollWidth),
        anchorYRatio: (wrap.scrollTop + midY) / Math.max(1, wrap.scrollHeight),
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 2 && pinchStateRef.current && scrollWrapRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextScale = clampZoom(
        pinchStateRef.current.startScale * (dist / pinchStateRef.current.startDist)
      );
      const wrap = scrollWrapRef.current;
      const rect = wrap.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      setZoomScale(nextScale);
      requestAnimationFrame(() => {
        if (!scrollWrapRef.current || !pinchStateRef.current) return;
        scrollWrapRef.current.scrollLeft = Math.max(
          0,
          pinchStateRef.current.anchorXRatio * scrollWrapRef.current.scrollWidth - midX
        );
        scrollWrapRef.current.scrollTop = Math.max(
          0,
          pinchStateRef.current.anchorYRatio * scrollWrapRef.current.scrollHeight - midY
        );
      });
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }
  };

  const renderAvatar = (
    src: string | null | undefined,
    name: string,
    color: string,
    className: string
  ) =>
    src ? (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${className} object-cover object-top bg-[#11141B]`}
      />
    ) : (
      <div
        className={`${className} flex items-center justify-center font-display font-bold text-[10px] text-[#F3F4F6]`}
        style={{ backgroundColor: color || '#2A3347' }}
      >
        {getCharacterInitials(name)}
      </div>
    );

  /** Character-scoped choices can be answered once per PC, so their results are keyed per speaker. */
  const inlineResultKey = (opt: ExplorationInlineDialogueOption, actor: CharacterSheet) =>
    opt.choice?.scope === 'character' ? `${opt.id}:${actor.id}` : opt.id;

  const isInlineOptionAvailable = (opt: ExplorationInlineDialogueOption): boolean => {
    const actor = resolveSkillActor(opt.skill);
    if (inlineOptionResults[inlineResultKey(opt, actor)]) return false;
    if (!meetsFlagGate(opt, sessionFlags)) return false;
    if (opt.choice && isChoiceDecided(opt.choice, storyChoices, actor.id)) return false;
    return true;
  };

  const isMarkerResolved = (m: ExplorationMapMarker): boolean => {
    if (m.hotspotId && hotspotResults[m.hotspotId]) return true;
    if (m.hubLeadId && visitedLeadIds.includes(m.hubLeadId)) return true;
    if (m.kind === 'event' && visitedMarkerIds.includes(m.id) && !m.inlineDialogue) return true;
    if (m.inlineDialogue) {
      const opts = m.inlineDialogue.options;
      if (opts.length > 0 && opts.every((o) => !isInlineOptionAvailable(o))) return true;
    }
    return false;
  };

  const isAutoBest = selectedPcId === 'auto';

  const resolveSkillActor = (skill?: SkillKey): CharacterSheet => {
    if (isAutoBest && skill) {
      return getBestPcForSkill(party, skill) ?? activePc;
    }
    return activePc;
  };

  const handleInlineDialogueOption = (
    marker: ExplorationMapMarker,
    opt: ExplorationInlineDialogueOption
  ) => {
    const actor = resolveSkillActor(opt.skill);
    const resultKey = inlineResultKey(opt, actor);
    if (inlineOptionResults[resultKey]) return;
    onAdvanceTime?.(dialogueMinutes(opt),`Conversation: ${marker.npcName||marker.label}`);
    let text = opt.outcomes.success;
    let succeeded = true;
    let gmDetail: string | undefined;

    if (opt.skill && opt.dc) {
      const mod = actor.skills?.[opt.skill]?.modifier ?? 0;
      if (opt.isSecret) {
        const secretRoll = rollSecretCheck(mod, opt.dc);
        const { degree } = secretRoll;
        gmDetail = `${actor.name} · ${opt.skill}: ${formatSecretRollText(secretRoll)}${
          degree === 'criticalFailure' ? ' (impression may be misleading)' : ''
        }`;
        succeeded = degree === 'success' || degree === 'criticalSuccess';
        text =
          (degree === 'criticalSuccess' && opt.outcomes.criticalSuccess) ||
          (degree === 'success' && opt.outcomes.success) ||
          (degree === 'criticalFailure' && opt.outcomes.criticalFailure) ||
          opt.outcomes.failure ||
          opt.outcomes.success;
      } else {
        const nat = rollD20();
        const deg = evaluateDegreeOfSuccess(nat, nat + mod, opt.dc);
        succeeded = deg === 'success' || deg === 'criticalSuccess';
        const narrative =
          (deg === 'criticalSuccess' && opt.outcomes.criticalSuccess) ||
          (deg === 'success' && opt.outcomes.success) ||
          (deg === 'criticalFailure' && opt.outcomes.criticalFailure) ||
          opt.outcomes.failure ||
          opt.outcomes.success;
        text = `[${actor.name}: ${opt.skill} ${nat + mod} vs DC ${opt.dc} → ${degreeLabel(deg)}] ${narrative}`;
      }
    }

    if (opt.choice) {
      onRecordChoice?.(opt.choice, actor, marker.npcName || marker.label);
    }

    if (succeeded) {
      playSfx('hit');
      onGrantFlagsSeedsLoot({
        flags: opt.setsFlag ? [opt.setsFlag] : undefined,
        seeds: opt.noticesSeedId ? [opt.noticesSeedId] : undefined,
        loot: opt.lootFound ? { ...opt.lootFound, assignedToPcId: actor.id } : undefined,
      });
    } else {
      playSfx('miss');
    }

    setInlineOptionResults((prev) => ({
      ...prev,
      [resultKey]: {
        speaker: opt.isSecret ? 'Impression' : marker.npcName || marker.label,
        question: opt.label,
        pcName: actor.name,
        text,
        isSecret: opt.isSecret,
        gmDetail,
      },
    }));
    setInlineDialogueOrder((prev) => ({
      ...prev,
      [marker.id]: prev[marker.id]?.includes(resultKey)
        ? prev[marker.id]
        : [...(prev[marker.id] ?? []), resultKey],
    }));
  };

  const activeMarker = useMemo(
    () => visibleMarkers.find((m) => m.id === activeMarkerId) ?? null,
    [visibleMarkers, activeMarkerId]
  );

  const activeHotspot = activeMarker?.hotspotId
    ? hotspots.find((h) => h.id === activeMarker.hotspotId) ?? null
    : null;

  const activeHubLead = activeMarker?.hubLeadId
    ? hubLeads.find((l) => l.id === activeMarker.hubLeadId) ?? null
    : null;

  const discoveredCount = visibleMarkers.filter((m) => isMarkerResolved(m)).length;

  const renderMarkerIcon = (m: ExplorationMapMarker, resolved: boolean) => {
    const iconCls = 'w-3 h-3 md:w-3.5 md:h-3.5 text-[#11141B]';
    if (resolved) return <Check className={iconCls} />;
    if (isMarkerSecret(m) && m.kind !== 'exit' && m.kind !== 'climax') {
      return <Eye className={iconCls} />;
    }
    switch (m.kind) {
      case 'conversation':
        return <MessageSquare className={iconCls} />;
      case 'skill_check':
        return <Search className={iconCls} />;
      case 'exit':
        return <DoorOpen className={iconCls} />;
      case 'climax':
        return <Swords className={iconCls} />;
      case 'hub_lead': {
        const lead = m.hubLeadId ? hubLeads.find((l) => l.id === m.hubLeadId) : undefined;
        if (lead?.category === 'Optional Combat') return <Swords className={iconCls} />;
        if (lead?.category === 'Conversation' || lead?.category === 'Influence')
          return <MessageSquare className={iconCls} />;
        if (lead?.category === 'Investigation') return <Search className={iconCls} />;
        return <Compass className={iconCls} />;
      }
      default:
        return <Sparkles className={iconCls} />;
    }
  };

  const markerToneClass = (m: ExplorationMapMarker, resolved: boolean, isActive: boolean) => {
    const ring = isActive ? 'ring-2 ring-white/90 scale-110' : 'ring-1 ring-[#11141B]';
    if (resolved) return `bg-[#62C38E] ${ring}`;
    if (isMarkerSecret(m)) return `bg-[#67D5E8] ${ring}`;
    if (m.kind === 'exit' || m.kind === 'climax') return `bg-[#E5B85C] ${ring}`;
    if (m.kind === 'conversation') return `bg-[#E5B85C] ${ring}`;
    if (m.kind === 'hub_lead') return `bg-[#D4A24C] ${ring}`;
    return `bg-[#F3D18A] ${ring}`;
  };

  const buildMarkerInspect = (m: ExplorationMapMarker): InspectDetail => {
    const resolved = isMarkerResolved(m);
    const isSecret = isMarkerSecret(m);
    const linkedHotspot = m.hotspotId ? hotspots.find((h) => h.id === m.hotspotId) : undefined;
    const linkedLead = m.hubLeadId ? hubLeads.find((l) => l.id === m.hubLeadId) : undefined;
    const stats: Array<{ label: string; value: string }> = [
      { label: 'Type', value: m.kind.replace('_', ' ') },
      { label: 'Status', value: resolved ? 'Explored' : isSecret ? 'Discovered Secret' : 'Unexplored' },
    ];
    if (linkedHotspot?.skill) {
      stats.push({
        label: 'Check',
        value: linkedHotspot.isSecret
          ? `${linkedHotspot.skill} (Secret)`
          : `${linkedHotspot.skill} DC ${linkedHotspot.dc ?? '—'}`,
      });
    }
    if (linkedLead) {
      stats.push({ label: 'Category', value: linkedLead.category });
      stats.push({ label: 'Time Cost', value: `${linkedLead.timeCostSegments} Segment` });
    }
    const sections: Array<{ heading?: string; body: string }> = [];
    if (m.eventText) sections.push({ heading: 'Overview', body: m.eventText });
    if (linkedHotspot) sections.push({ heading: 'Investigation', body: linkedHotspot.description });
    if (linkedLead) sections.push({ heading: 'Lead Brief', body: linkedLead.description });
    if (m.discoveryNote) sections.push({ heading: 'Discovery Note', body: m.discoveryNote });
    if (sections.length === 0) {
      sections.push({
        heading: 'Waypoint',
        body: m.subtitle || 'Tap to move your party medallion here and interact.',
      });
    }
    return {
      title: m.label,
      subtitle: m.npcName
        ? `${m.npcName}${m.npcRole ? ` · ${m.npcRole}` : ''}`
        : m.subtitle || location,
      badge: resolved ? 'Done' : isSecret ? 'Secret' : undefined,
      accent: resolved ? 'green' : isSecret ? 'blue' : 'gold',
      stats,
      sections,
    };
  };

  return (
    <div className="rounded-xl bg-[#1A1F2B] border border-white/10 overflow-hidden">
      <div className="explore-split">
        {/* Map Column (Top on Portrait, Left on Landscape & Desktop) */}
        <div className="explore-map-col flex flex-col">
          {/* Slim Map Header & Zoom Controls */}
          <div className="px-2.5 sm:px-3 py-1.5 border-b border-white/10 flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-baseline gap-1.5 truncate">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#F3F4F6] truncate">
                {sceneTitle}
              </h2>
              <span className="text-[11px] text-[#E5B85C] font-medium shrink-0 tabular-nums">
                {discoveredCount}/{visibleMarkers.length}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => applyZoomAnchored(zoomScale - 0.25)}
                disabled={zoomScale <= MIN_ZOOM}
                className="w-7 h-7 rounded-md bg-[#11141B] hover:bg-white/10 disabled:opacity-40 border border-white/15 flex items-center justify-center text-[#F3F4F6] cursor-pointer"
                title="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono tabular-nums text-[#E5B85C] w-9 text-center">
                {Math.round(zoomScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => applyZoomAnchored(zoomScale + 0.25)}
                disabled={zoomScale >= MAX_ZOOM}
                className="w-7 h-7 rounded-md bg-[#11141B] hover:bg-white/10 disabled:opacity-40 border border-white/15 flex items-center justify-center text-[#F3F4F6] cursor-pointer"
                title="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              {zoomScale > 1 && (
                <button
                  type="button"
                  onClick={() => applyZoomAnchored(1)}
                  className="px-2 h-7 rounded-md bg-[#11141B] hover:bg-white/10 border border-white/15 text-[11px] font-medium text-[#B4BAC6] whitespace-nowrap cursor-pointer"
                >
                  Fit
                </button>
              )}
            </div>
          </div>

          {/* Interactive Pinch-Zoomable Painted Map Viewport */}
          <div
            ref={scrollWrapRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            className={`relative overflow-auto bg-[#0D1016] select-none explore-map-scroll ${
              zoomScale > 1 ? 'overscroll-contain' : ''
            }`}
            style={{
              touchAction: zoomScale > 1 ? 'pan-x pan-y' : 'pan-y',
            }}
          >
            <div
              ref={mapStageRef}
              onClick={handleStageClick}
              className="relative mx-auto cursor-crosshair"
          style={{
            width: `${zoomScale * 100}%`,
            aspectRatio: mapConfig.aspectRatio || '16 / 9',
          }}
        >
          <img
            src={mapConfig.mapImageUrl}
            alt={sceneTitle}
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-fill block pointer-events-none"
          />

          {/* Subtle Footstep Trail Line */}
          {prevPos && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <line
                x1={prevPos.x}
                y1={prevPos.y}
                x2={partyPos.x}
                y2={partyPos.y}
                stroke="#E5B85C"
                strokeWidth="0.45"
                strokeDasharray="1.2 1.2"
                strokeOpacity="0.65"
              />
            </svg>
          )}

          {/* Compact Map Waypoint Pins (Only Visible / Discovered Waypoints) */}
          {visibleMarkers.map((m) => {
            const resolved = isMarkerResolved(m);
            const isActive = activeMarkerId === m.id;
            const isSecret = isMarkerSecret(m);
            const lead = m.hubLeadId ? hubLeads.find((l) => l.id === m.hubLeadId) : undefined;
            const outOfTime = Boolean(
              lead &&
                !visitedLeadIds.includes(lead.id) &&
                timeRemaining !== undefined &&
                lead.timeCostSegments > timeRemaining
            );

            return (
              <button
                key={m.id}
                type="button"
                {...longPressProps(() => buildMarkerInspect(m))}
                onClick={(e) => {
                  e.stopPropagation();
                  movePartyTo(m.xPct, m.yPct, m.id);
                }}
                style={{
                  left: `${m.xPct}%`,
                  top: `${m.yPct}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 p-1.5 group z-10 flex flex-col items-center focus-visible:outline-none cursor-pointer ${
                  outOfTime ? 'opacity-50' : ''
                }`}
                title={`${m.label} (hold to inspect)`}
              >
                <span
                  className={`w-6 h-6 md:w-7 md:h-7 rounded-full shadow-md flex items-center justify-center transition-transform duration-150 group-hover:scale-110 ${markerToneClass(
                    m,
                    resolved,
                    isActive
                  )}`}
                >
                  {renderMarkerIcon(m, resolved)}
                </span>
                <span
                  className={`mt-0.5 px-1.5 py-[1px] rounded border text-[9px] md:text-[10px] leading-tight font-semibold whitespace-nowrap shadow max-w-[104px] md:max-w-[138px] truncate transition-colors ${
                    isSecret && !resolved
                      ? 'bg-[#0E2430]/90 border-[#67D5E8]/55 text-[#B6F0FA]'
                      : isActive
                      ? 'bg-[#11141B]/95 border-[#E5B85C]/65 text-[#F3F4F6]'
                      : 'bg-[#11141B]/80 group-hover:bg-[#11141B]/95 border-white/15 text-[#E5E7EB]'
                  }`}
                >
                  {m.label}
                </span>
              </button>
            );
          })}

          {/* DM Mode: undiscovered secret waypoints as dimmed, non-interactive ghost pins */}
          {dmHiddenMarkers.map((m) => (
            <div
              key={`dm-${m.id}`}
              style={{ left: `${m.xPct}%`, top: `${m.yPct}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 p-1.5 z-[9] flex flex-col items-center pointer-events-none opacity-50"
              title={`DM: ${m.label} (${describeHiddenReveal(m)})`}
            >
              <span className="w-6 h-6 md:w-7 md:h-7 rounded-full border-2 border-dashed border-[#A78BFA] bg-[#A78BFA]/15 flex items-center justify-center text-[#DDD6FE]">
                {renderMarkerIcon(m, false)}
              </span>
              <span className="mt-0.5 px-1.5 py-[1px] rounded border border-dashed border-[#A78BFA]/70 bg-[#1B1530]/90 text-[9px] md:text-[10px] leading-tight font-semibold whitespace-nowrap text-[#DDD6FE] max-w-[120px] md:max-w-[150px] truncate">
                DM · {m.label}
              </span>
            </div>
          ))}

          {/* Condensed Single Party Token (4 Agents Represented as One Medallion) */}
          <div
            style={{
              left: `${partyPos.x}%`,
              top: `${partyPos.y}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none transition-[left,top] duration-300 ease-out"
          >
            <div className="relative flex flex-col items-center">
              <div className="w-9 h-9 md:w-10 md:h-10 rounded-full p-0.5 bg-gradient-to-br from-[#F3D18A] via-[#D4A24C] to-[#8C6423] shadow-[0_4px_14px_rgba(0,0,0,0.75)] ring-2 ring-[#11141B] overflow-hidden">
                {renderAvatar(
                  activePc.portraitUrl,
                  `${activePc.name} leading party`,
                  activePc.portraitColor,
                  'w-full h-full rounded-full'
                )}
              </div>
              <div className="flex items-center -space-x-1.5 -mt-1.5">
                {party.map((pc) => (
                  <div
                    key={pc.id}
                    className={`w-3.5 h-3.5 rounded-full overflow-hidden ring-1 ${
                      pc.id === activePc.id
                        ? 'ring-[#E5B85C] z-10'
                        : 'ring-[#11141B] opacity-90'
                    }`}
                  >
                    {renderAvatar(pc.portraitUrl, pc.name, pc.portraitColor, 'w-full h-full')}
                  </div>
                ))}
              </div>
              <span className="mt-0.5 px-1.5 py-[1px] rounded bg-[#11141B]/90 text-[9px] font-semibold text-[#E5B85C] whitespace-nowrap shadow">
                Party ({party.length})
              </span>
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Active Point-of-Interest Interaction Panel (Bottom on Portrait, Right on Landscape & Desktop) */}
      <div className="explore-panel-col p-2.5 sm:p-3 space-y-2.5 bg-[#1A1F2B] border-t lg:border-t-0 lg:border-l border-white/10">
        {/* Compact Single-Row Point Agent Picker */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-[#9CA3AF] shrink-0">
            Agent:
          </span>
          <button
            type="button"
            {...longPressProps(() => ({
              title: 'Auto (Best Bonus)',
              subtitle: 'Smart Skill Routing',
              accent: 'gold',
              sections: [
                {
                  heading: 'How Auto Works',
                  body: 'Automatically assigns whichever Pathfinder agent has the highest modifier for each out-of-combat skill check or perception roll.',
                },
              ],
            }))}
            onClick={() => onSelectPc('auto')}
            className={`inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isAutoBest
                ? 'bg-[#D4A24C] text-[#11141B]'
                : 'bg-[#11141B] text-[#F3F4F6] border border-white/10 hover:bg-white/5'
            }`}
            title="Automatically use the party member with the highest bonus for each skill check"
          >
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>Auto</span>
          </button>
          {party.map((pc) => (
            <button
              key={pc.id}
              type="button"
              {...longPressProps(() => buildCharacterInspect(pc))}
              onClick={() => onSelectPc(pc.id)}
              className={`inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                !isAutoBest && activePc.id === pc.id
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'bg-[#11141B] text-[#F3F4F6] border border-white/10 hover:bg-white/5'
              }`}
              title={`${pc.name} (hold to inspect sheet)`}
            >
              {renderAvatar(pc.portraitUrl, pc.name, pc.portraitColor, 'w-4 h-4 rounded-full shrink-0')}
              <span>{pc.name}</span>
            </button>
          ))}
        </div>

        {/* Newly Discovered / Unlocked Waypoint Banner */}
        {discoveryToast && (
          <div className="rounded-lg bg-[#0E2430] border border-[#67D5E8]/45 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <Eye className="w-4 h-4 text-[#67D5E8] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#B6F0FA]">
                  {discoveryToast.reason === 'unlocked'
                    ? `Waypoint Unlocked: ${discoveryToast.marker.label}`
                    : `Hidden Waypoint Discovered: ${discoveryToast.marker.label}`}
                </div>
                {discoveryToast.marker.discoveryNote && (
                  <p className="text-[11px] text-[#9CC9D4] leading-snug">
                    {discoveryToast.marker.discoveryNote}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const target = discoveryToast.marker;
                  setDiscoveryToast(null);
                  movePartyTo(target.xPct, target.yPct, target.id);
                }}
                className="px-2.5 py-1 min-h-[30px] rounded bg-[#67D5E8] hover:bg-[#8CE4F2] text-[#0D1016] text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Inspect
              </button>
              <button
                type="button"
                onClick={() => setDiscoveryToast(null)}
                className="p-1 rounded text-[#9CC9D4] hover:text-white cursor-pointer"
                aria-label="Dismiss discovery notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Selected Landmark Panel */}
        {activeMarker && (
          <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/40 p-3 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                {(activeMarker.npcId || activeMarker.npcName) &&
                  (() => {
                    const src = resolveNpcPortrait(activeMarker.npcId, activeMarker.npcName);
                    return renderAvatar(
                      src,
                      activeMarker.npcName || activeMarker.label,
                      '#3B4A66',
                      'w-10 h-10 rounded-full ring-2 ring-[#D4A24C]/65 shrink-0'
                    );
                  })()}
                <div className="min-w-0">
                  <div className="text-[11px] text-[#E5B85C] font-medium">
                    {activeMarker.npcName
                      ? `${activeMarker.npcName}${activeMarker.npcRole ? ` · ${activeMarker.npcRole}` : ''}`
                      : activeMarker.subtitle || activeMarker.kind.replace('_', ' ')}
                  </div>
                  <h3 className="font-display text-base font-bold text-[#F3F4F6]">
                    {activeMarker.label}
                  </h3>
                </div>
              </div>
              {isMarkerResolved(activeMarker) && (
                <span className="text-[11px] font-medium text-[#62C38E] shrink-0">Explored</span>
              )}
            </div>

            {activeMarker.eventText && (
              <p className="text-xs md:text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line">
                {activeMarker.eventText}
              </p>
            )}

            {onOpenOutfitter &&
              (activeMarker.id === 'hub-mk-outfitter' || activeMarker.npcId === 'npc-bramble') && (
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={onOpenOutfitter}
                    className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Browse Provisioner &amp; Buy Supplies
                      {partyGoldGp !== undefined ? ` (${partyGoldGp} gp)` : ''}
                    </span>
                  </button>
                </div>
              )}

            {/* Case 1: Linked Exploration Hotspot (Skill Check / Loot) */}
            {activeHotspot && (() => {
              const hsCheck = resolveExplorationCheck(activeHotspot, party, selectedPcId);
              const hsActor = hsCheck?.actor ?? resolveSkillActor(activeHotspot.skill);
              const assurance=resolveExplorationAssurance(activeHotspot,party,selectedPcId);
              return (
                <div className="space-y-2 pt-0.5">
                  <p className="text-xs md:text-sm text-[#B4BAC6] leading-relaxed">
                    {activeHotspot.description}
                  </p>
                  {hotspotResults[activeHotspot.id] ? (
                    <div className="text-xs md:text-sm text-[#E5B85C] bg-[#D4A24C]/10 border border-[#D4A24C]/25 rounded-md p-2.5 leading-relaxed">
                      {hotspotResults[activeHotspot.id]}
                      {dmMode && hotspotGmDetails[activeHotspot.id] && (
                        <div className={`mt-1 text-[11px] ${DM_DIM_TEXT_CLASS}`}>
                          <DmTag /> {hotspotGmDetails[activeHotspot.id]}
                        </div>
                      )}
                    </div>
                  ) : activeHotspot.squeeze ? (
                    <p className="text-xs text-[#E5B85C]">Use the Tight passages panel to choose a Pathfinder and resolve Squeeze.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1"><button
                      type="button"
                      {...longPressProps(() => ({
                        title: activeHotspot.label,
                        subtitle: activeHotspot.skill
                          ? `${(hsCheck?.label ?? activeHotspot.skill).toUpperCase()} Check${activeHotspot.isSecret ? ' (Secret)' : ''}`
                          : 'Exploration Inspection',
                        badge: activeHotspot.skill
                          ? formatMod(hsCheck?.modifier ?? 0)
                          : undefined,
                        accent: 'gold',
                        stats: [
                          { label: 'Point Agent', value: hsActor.name },
                          ...(activeHotspot.skill
                            ? [
                                {
                                  label: 'Skill Bonus',
                                  value: formatMod(hsCheck?.modifier ?? 0),
                                },
                                {
                                  label: 'Difficulty',
                                  value: activeHotspot.isSecret ? 'Secret DC' : `DC ${(hsCheck?.dc ?? activeHotspot.dc) ?? '—'}`,
                                },
                                ...(activeHotspot.isSecret
                                  ? [{ label: 'True DC', value: `DC ${(hsCheck?.dc ?? activeHotspot.dc) ?? '—'}`, dmOnly: true }]
                                  : []),
                              ]
                            : []),
                        ],
                        sections: [
                          { heading: 'Investigation', body: activeHotspot.description },
                          ...(activeHotspot.isSecret
                            ? [
                                {
                                  heading: 'Secret Check Rule',
                                  body: 'The GM rolls secretly behind the screen. On a Critical Failure, you may receive plausible misinformation.',
                                },
                              ]
                            : []),
                        ],
                      }))}
                      disabled={requiresExplorationCheck(activeHotspot)&&!hsCheck}
                      onClick={() => onInspectHotspot?.(activeHotspot.id)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {activeHotspot.animalEmpathy&&!hsCheck?'Requires Ranger Animal Empathy':activeHotspot.skill
                          ? `${hsActor.name}: ${hsCheck?.label ?? activeHotspot.skill} (${formatMod(
                              hsCheck?.modifier ?? 0
                            )}${activeHotspot.isSecret ? '' : ` vs DC ${(hsCheck?.dc ?? activeHotspot.dc)}`})`
                          : `Inspect with ${hsActor.name}`} · {formatDuration(hotspotMinutes(activeHotspot))}
                        {dmMode && activeHotspot.isSecret && (
                          <span className="ml-1 opacity-60 italic">[DM: DC {(hsCheck?.dc ?? activeHotspot.dc)}]</span>
                        )}
                      </span>
                    </button>{assurance&&<button type="button" onClick={()=>onInspectHotspot?.(activeHotspot.id,true)} className="px-3 py-2 rounded-md border border-[#D4A24C]/45 text-xs text-[#E5B85C]">{assurance.actor.name} · {assurance.label} Assurance {assurance.fixedTotal}{activeHotspot.isSecret?' (Secret)':''}</button>}</div>
                  )}
                </div>
              );
            })()}

            {/* Case 2: Unified Inline Multi-Topic Chat Log + Remaining Choices */}
            {activeMarker.inlineDialogue && (() => {
              const askedIds = inlineDialogueOrder[activeMarker.id] ?? [];
              const remainingOptions = activeMarker.inlineDialogue.options.filter(isInlineOptionAvailable);
              return (
                <div className="space-y-2 pt-0.5">
                  <div className="rounded-lg bg-[#1A1F2B] border border-white/10 p-2.5 space-y-2 max-h-60 overflow-y-auto">
                    <div className="text-xs md:text-sm text-[#F3F4F6] leading-relaxed whitespace-pre-line">
                      <div className="text-[10px] uppercase tracking-wider text-[#E5B85C] font-semibold mb-0.5">
                        {activeMarker.npcName || activeMarker.label}
                      </div>
                      {activeMarker.inlineDialogue.greeting}
                    </div>
                    {askedIds.map((optId) => {
                      const entry = inlineOptionResults[optId];
                      if (!entry) return null;
                      return (
                        <div key={optId} className="space-y-1.5 pt-1.5 border-t border-white/10">
                          <div className="text-xs text-[#9CA3AF] leading-relaxed">
                            <span className="font-semibold text-[#E5B85C]">{entry.pcName}:</span>{' '}
                            {entry.question}
                          </div>
                          <div
                            className={`text-xs md:text-sm leading-relaxed whitespace-pre-line ${
                              entry.isSecret ? 'text-[#E5B85C] italic' : 'text-[#D1D5DB]'
                            }`}
                          >
                            <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF] font-semibold mr-1.5">
                              {entry.speaker}:
                            </span>
                            {entry.text}
                          </div>
                          {dmMode && entry.gmDetail && (
                            <div className={`text-[11px] ${DM_DIM_TEXT_CLASS}`}>
                              <DmTag /> {entry.gmDetail}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {remainingOptions.length > 0 && (
                    <div className="space-y-1.5">
                      {remainingOptions.map((opt) => {
                        const actor = resolveSkillActor(opt.skill);
                        const mod = opt.skill ? actor.skills?.[opt.skill]?.modifier ?? 0 : 0;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            {...longPressProps(() => ({
                              title: opt.label,
                              subtitle: `${activeMarker.npcName || activeMarker.label}${opt.topicTag ? ` · ${opt.topicTag}` : ''}`,
                              badge: opt.skill ? formatMod(mod) : 'Free',
                              accent: 'gold',
                              stats: [
                                { label: 'Speaker', value: actor.name },
                                ...(opt.skill
                                  ? [
                                      { label: 'Skill', value: `${opt.skill} ${formatMod(mod)}` },
                                      { label: 'Target DC', value: opt.isSecret ? 'Secret' : `DC ${opt.dc ?? '—'}` },
                                      ...(opt.isSecret ? [{ label: 'True DC', value: `DC ${opt.dc ?? '—'}`, dmOnly: true }] : []),
                                    ]
                                  : [{ label: 'Check', value: 'No roll required' }]),
                              ],
                              sections: [
                                {
                                  heading: 'Dialogue Approach',
                                  body: opt.skill
                                    ? opt.isSecret
                                      ? `Attempts a Secret ${opt.skill} check using ${actor.name}'s modifier (${formatMod(mod)}).`
                                      : `Attempts an open ${opt.skill} check (${formatMod(mod)}) against DC ${opt.dc}.`
                                    : 'Direct conversation question — no skill check required.',
                                },
                              ],
                            }))}
                            onClick={() => handleInlineDialogueOption(activeMarker, opt)}
                            className="w-full text-left px-3 py-2 min-h-[38px] rounded-md border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 bg-[#1A1F2B] hover:bg-white/5 border-white/15 text-[#F3F4F6] cursor-pointer"
                          >
                            <span className="text-xs font-semibold flex items-center gap-1.5 flex-wrap">
                              <MessageSquare className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />
                              {opt.topicTag && (
                                <span className="text-[11px] font-medium text-[#E5B85C]">
                                  {opt.topicTag} ·
                                </span>
                              )}
                              <span>{opt.label} · {formatDuration(dialogueMinutes(opt))}</span>
                              {opt.choice && (
                                <span
                                  className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded bg-[#62C38E]/15 text-[#8FD9AE] text-[10px] font-bold uppercase tracking-wider"
                                  title="A role-play decision. The chronicle remembers it."
                                >
                                  <Feather className="w-2.5 h-2.5" />
                                  {opt.choice.scope === 'character' ? `${actor.name}'s choice` : 'Choice'}
                                </span>
                              )}
                            </span>
                            {opt.skill && (
                              <span className="text-[11px] font-mono tabular-nums text-[#E5B85C] shrink-0">
                                {isAutoBest ? `${actor.name} · ` : ''}
                                {opt.isSecret
                                  ? `${opt.skill} (${formatMod(mod)})`
                                  : `${opt.skill} ${formatMod(mod)} vs DC ${opt.dc}`}
                                {dmMode && opt.isSecret && (
                                  <span className={`ml-1 ${DM_DIM_TEXT_CLASS}`}>[DM: DC {opt.dc}]</span>
                                )}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Case 3: Hub Lead Launch */}
            {activeHubLead && onSelectHubLead && (
              <div className="space-y-2 pt-0.5">
                <div className="text-[11px] text-[#9CA3AF]">
                  {activeHubLead.category} · {activeHubLead.location} ·{' '}
                  {visitedLeadIds.includes(activeHubLead.id)
                    ? 'Completed'
                    : `${activeHubLead.timeCostSegments} Time Segment`}
                </div>
                <p className="text-xs md:text-sm text-[#D1D5DB] leading-relaxed">
                  {activeHubLead.description}
                </p>
                {(() => {
                  const visited = visitedLeadIds.includes(activeHubLead.id);
                  const outOfTime =
                    !visited &&
                    timeRemaining !== undefined &&
                    activeHubLead.timeCostSegments > timeRemaining;
                  return (
                    <button
                      type="button"
                      disabled={outOfTime}
                      onClick={() => onSelectHubLead(activeHubLead)}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <span>
                        {visited
                          ? 'Revisit Location'
                          : outOfTime
                          ? 'No Time Remaining'
                          : `Enter ${activeHubLead.title}`}
                      </span>
                      {!outOfTime && <ArrowRight className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })()}
              </div>
            )}

            {/* Case 4: Exit / Climax Scene Transition */}
            {(activeMarker.kind === 'exit' || activeMarker.kind === 'climax') &&
              activeMarker.targetNodeId &&
              onNavigateNode && (() => {
                const lockReason =
                  activeMarker.kind === 'climax' ? climaxLockedReason : exitLockedReason;
                return (
                  <div className="pt-0.5 space-y-1.5">
                    {lockReason && (
                      <div className="text-xs text-[#E5B85C] bg-[#D4A24C]/12 border border-[#D4A24C]/35 rounded-md px-2.5 py-1.5">
                        {lockReason}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={Boolean(lockReason)}
                      onClick={() => onNavigateNode(activeMarker.targetNodeId!)}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] disabled:cursor-not-allowed text-[#11141B] text-xs md:text-sm font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <span>{activeMarker.subtitle || `Proceed to ${activeMarker.label}`}</span>
                      {!lockReason && <ArrowRight className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  </div>
                );
              })()}
          </div>
        )}

        {/* Collapsible Landmark Quick-Travel Directory */}
        <div className="pt-1 border-t border-white/10">
          <button
            type="button"
            onClick={() => setShowDirectory((v) => !v)}
            className="w-full flex items-center justify-between gap-2 py-0.5 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6]"
          >
            <span className="flex items-center gap-1.5">
              {showDirectory ? (
                <ChevronDown className="w-3.5 h-3.5 text-[#D4A24C]" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[#D4A24C]" />
              )}
              <span>Points of Interest ({visibleMarkers.length})</span>
            </span>
            <span className="text-[11px] font-normal">
              {showDirectory ? 'Collapse' : 'Show All'}
            </span>
          </button>

          {showDirectory && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 pt-1.5">
              {visibleMarkers.map((m) => {
                const resolved = isMarkerResolved(m);
                const isActive = activeMarkerId === m.id;
                const isSecret = isMarkerSecret(m);
                return (
                  <button
                    key={m.id}
                    type="button"
                    {...longPressProps(() => buildMarkerInspect(m))}
                    onClick={() => movePartyTo(m.xPct, m.yPct, m.id)}
                    className={`text-left px-2.5 py-2 min-h-[36px] rounded-md border text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[#D4A24C]/15 border-[#D4A24C]/55 text-[#F3F4F6]'
                        : isSecret
                        ? 'bg-[#0E2430]/70 hover:bg-[#0E2430] border-[#67D5E8]/35 text-[#D5F5FB]'
                        : 'bg-[#11141B] hover:bg-white/5 border-white/10 text-[#D1D5DB]'
                    }`}
                  >
                    <span className="font-semibold truncate">{m.label}</span>
                    <span
                      className={`text-[11px] shrink-0 ${
                        resolved
                          ? 'text-[#62C38E]'
                          : isSecret
                          ? 'text-[#67D5E8]'
                          : 'text-[#E5B85C]'
                      }`}
                    >
                      {resolved ? 'Done' : isSecret ? 'Found' : 'Go'}
                    </span>
                  </button>
                );
              })}
              {dmHiddenMarkers.map((m) => (
                <div
                  key={`dm-dir-${m.id}`}
                  className={`px-2.5 py-2 min-h-[36px] text-xs flex items-center justify-between gap-2 text-[#DDD6FE] ${DM_DIM_CLASS}`}
                  title={describeHiddenReveal(m)}
                >
                  <span className="font-semibold truncate">{m.label}</span>
                  <DmTag label="DM · Hidden" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};
