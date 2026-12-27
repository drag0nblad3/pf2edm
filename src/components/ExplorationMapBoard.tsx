import type {CheckPlace} from '../lib/rules/exploration/courteousComeback';
import { Sheet, useMediaQuery } from './Sheet';
import {StoryText} from './StoryText';
import {mapExitVisible} from '../lib/campaigns/sceneRoutes';
import {hubLeadVisible} from '../lib/campaigns/hubProgress';
import {inlineDialogueActor,inlineDialogueKey,inlineDialogueSpeakers,resolveInlineDialogue,type InlineDialogueResults} from '../lib/campaigns/inlineDialogue';
import {canParticipate,bestChallengeActor} from '../lib/campaigns/challengeChecks';
import {useExplorationMapZoom} from './useExplorationMapZoom';
import {renderMarkerIcon as markerIcon,markerToneClass as markerTone,buildMarkerInspect as markerInspect} from './ExplorationMapMarkerPresentation';
import { dialogueMinutes,mapTravelMinutes,hotspotMinutes,explorationPartyTravelSpeed } from '../lib/campaigns/explorationTime';
import {isBooleanPreference,readMapPreference,writeMapPreference} from '../lib/battleMapPreferences';
import {ExplorationAtmosphereLayer} from './ExplorationAtmosphereLayer';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Eye,
  Feather,
  MessageSquare,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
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
import type {LockShot} from '../lib/campaigns/lockShots';
import { resolveExplorationCheck, resolveExplorationAssurance, requiresExplorationCheck, requiredRankLabel, resolveDialogueCheck } from '../lib/campaignExploration';
import { choiceRecorded, meetsFlagGate } from '../lib/storyChoices';
import {
  formatMod,
  rollD20,
} from '../lib/pf2eRules';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { playSfx } from '../lib/sfx';
import { buildCharacterInspect, useInspect } from './InspectOverlay';
import { CheckLine } from './CheckLine';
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
  /** What an activity costs, when that is worth the player's attention. */
  shownCost: (minutes:number)=>string|undefined;
  /** Hub leads: a number of time segments in hours. */
  segmentTime?: (segments:number)=>string;
  comebackPlace?: () => CheckPlace | undefined;
  onComeback?: (actorId: string, place: CheckPlace) => void;
  hubTravel?:boolean;
  // Exploration hotspots (optional)
  hotspots?: ExplorationHotspot[];
  hotspotResults?: Record<string, string>;
  /** Raw secret-check details per hotspot, shown only in DM Mode */
  hotspotGmDetails?: Record<string, string>;
  onInspectHotspot?: (hsId: string,useAssurance?:boolean,shot?:{pcId:string;weaponId:string}) => void;
  lockShotChoices?: (hotspot:ExplorationHotspot) => readonly LockShot[];
  inlineOptionResults: InlineDialogueResults;
  setInlineOptionResults: React.Dispatch<React.SetStateAction<InlineDialogueResults>>;
  // Inline events & mini-conversations
  onGrantFlagsSeedsLoot: (payload: {
    flags?: string[];
    seeds?: string[];
    loot?: { name: string; gpValue: number; description: string; assignedToPcId: string };
    rewardId?:string;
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


const TimeCost = ({cost}: {cost?: string}) => cost ? <span className="text-[11px] font-normal whitespace-nowrap text-[#E5B85C]"> · {cost}</span> : null;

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
  shownCost,
  segmentTime,
  comebackPlace,
  onComeback,
  hubTravel=false,
  hotspots = [],
  hotspotResults = {},
  hotspotGmDetails = {},
  onInspectHotspot,
  lockShotChoices,
  onGrantFlagsSeedsLoot,inlineOptionResults,setInlineOptionResults,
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
  const [exploreFx, setExploreFx] = useState<boolean>(() =>
    readMapPreference('exploreFx', true, isBooleanPreference)
  );
  useEffect(() => writeMapPreference('exploreFx', exploreFx), [exploreFx]);
  const [partyPos, setPartyPos] = useState<{ x: number; y: number }>({
    x: mapConfig.startXPct,
    y: mapConfig.startYPct,
  });
  const [prevPos, setPrevPos] = useState<{ x: number; y: number } | null>(null);
  const sideBySide = useMediaQuery('(min-width: 1024px), (orientation: landscape) and (max-height: 580px)');
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
  const [visitedMarkerIds, setVisitedMarkerIds] = useState<string[]>([]);
  // Pin labels are small, so the places start listed. A hub already lists its leads below.
  const [showDirectory, setShowDirectory] = useState(!hubTravel);
  const [localDiscoveredIds, setLocalDiscoveredIds] = useState<string[]>([]);
  const [discoveryToast, setDiscoveryToast] = useState<{
    marker: ExplorationMapMarker;
    reason: 'proximity' | 'unlocked';
  } | null>(null);
  const { longPressProps } = useInspect();
  const { dmMode } = useDmMode();
  const prevVisibleIdsRef = useRef<Set<string> | null>(null);

  const {zoomScale,setZoomScale,scrollWrapRef,mapStageRef,pinchStateRef,applyZoomAnchored,handlePointerDown,handlePointerMove,handlePointerUpOrCancel,MIN_ZOOM,MAX_ZOOM}=useExplorationMapZoom();
  const isMarkerSecret = (m: ExplorationMapMarker): boolean =>
    Boolean(m.hiddenByDefault || (m.hiddenUntilAnyFlag && m.hiddenUntilAnyFlag.length > 0));

  const isMarkerVisible = (m: ExplorationMapMarker): boolean => {
    const lead=hubLeads.find(l=>l.id===m.hubLeadId);
    if(lead&&!hubLeadVisible(lead,sessionFlags))return false;
    return mapExitVisible(m,sessionFlags,[...discoveredMarkerIds,...localDiscoveredIds],hotspotResults);
  };

  const visibleMarkers = useMemo(
    () => mapConfig.markers.filter((m) => isMarkerVisible(m)),
    [mapConfig.markers, discoveredMarkerIds, localDiscoveredIds, sessionFlags, hotspotResults,hubLeads]
  );
  // DM Mode: undiscovered secret waypoints, drawn as dimmed ghost pins the party cannot use
  const dmHiddenMarkers = useMemo(
    () => (dmMode ? mapConfig.markers.filter((m) => !isMarkerVisible(m)) : []),
    [dmMode, mapConfig.markers, discoveredMarkerIds, localDiscoveredIds, sessionFlags, hotspotResults,hubLeads]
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

  const movePartyTo = (nextX: number, nextY: number, explicitMarkerId?: string) => {
    const cx = Math.max(4, Math.min(96, nextX));
    const cy = Math.max(6, Math.min(94, nextY));
    const pace=explorationPartyTravelSpeed(party);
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
      const lead=hubLeads.find(l=>l.id===m.hubLeadId);
      if(lead&&!hubLeadVisible(lead,sessionFlags))continue;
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
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.querySelector('[aria-modal="true"]')) return;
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

  const inlineSpeakers=(marker:ExplorationMapMarker,opt:ExplorationInlineDialogueOption)=>inlineDialogueSpeakers(sceneId,marker.id,opt,party,inlineOptionResults,storyChoices);
  const isInlineOptionAvailable=(marker:ExplorationMapMarker,opt:ExplorationInlineDialogueOption)=>meetsFlagGate(opt,sessionFlags)&&!!inlineDialogueActor(opt,inlineSpeakers(marker,opt),selectedPcId);

  const isMarkerResolved = (m: ExplorationMapMarker): boolean => {
    if (m.hotspotId && hotspotResults[m.hotspotId]) return true;
    if (m.hubLeadId && visitedLeadIds.includes(m.hubLeadId)) return true;
    if (m.kind === 'event' && visitedMarkerIds.includes(m.id) && !m.inlineDialogue) return true;
    if (m.inlineDialogue) {
      const opts = m.inlineDialogue.options;
      if (opts.length > 0 && opts.every(o=>!meetsFlagGate(o,sessionFlags)||!inlineDialogueActor(o,inlineSpeakers(m,o),'auto'))) return true;
    }
    return false;
  };

  const isAutoBest = selectedPcId === 'auto';

  const resolveSkillActor=(skill?:SkillKey):CharacterSheet=>
    (isAutoBest?(skill?bestChallengeActor(party,skill):party.find(canParticipate)):party.find(p=>p.id===selectedPcId&&canParticipate(p)))??activePc;
  const handledInline=useRef(new Set<string>());
  const handleInlineDialogueOption=(marker:ExplorationMapMarker,opt:ExplorationInlineDialogueOption)=>{
    if(!isInlineOptionAvailable(marker,opt))return;
    const eligible=inlineSpeakers(marker,opt),actor=inlineDialogueActor(opt,eligible,selectedPcId);
    if(!actor)return;
    const key=inlineDialogueKey(sceneId,marker.id,opt,actor);
    if(handledInline.current.has(key))return;
    const result=resolveInlineDialogue(opt,eligible,actor.id,rollD20,comebackPlace?.());
    if(!result)return;
    if(result.comeback)onComeback?.(actor.id,result.comeback);
    handledInline.current.add(key);
    onAdvanceTime?.(dialogueMinutes(opt,actor,result.actionSkill),`Conversation: ${marker.npcName||marker.label}`);
    if(opt.choice&&choiceRecorded(opt.choice,result.succeeded))onRecordChoice?.(opt.choice,actor,marker.npcName||marker.label);
    if(result.succeeded)onGrantFlagsSeedsLoot({rewardId:key,flags:opt.setsFlag?[opt.setsFlag]:undefined,seeds:opt.noticesSeedId?[opt.noticesSeedId]:undefined,loot:opt.lootFound?{...opt.lootFound,assignedToPcId:actor.id}:undefined});
    if(!result.secret)playSfx(result.succeeded?'hit':'miss');
    setInlineOptionResults(prev=>({...prev,[key]:{sceneId,markerId:marker.id,speaker:result.secret?'Impression':marker.npcName||marker.label,question:opt.label,pcName:actor.name,text:result.text,isSecret:result.secret,gmDetail:result.gmDetail}}));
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

  const renderMarkerIcon = (m:ExplorationMapMarker,resolved:boolean)=>markerIcon(m,resolved,isMarkerSecret,hubLeads);
  const markerToneClass = (m:ExplorationMapMarker,resolved:boolean,isActive:boolean)=>markerTone(m,resolved,isActive,isMarkerSecret);
  const buildMarkerInspect = (m:ExplorationMapMarker)=>markerInspect(m,isMarkerResolved,isMarkerSecret,hotspots,hubLeads,location,segmentTime);

  const chatLog = useRef<HTMLDivElement>(null);
  const answers = Object.values(inlineOptionResults).filter((r) => r.sceneId === sceneId && r.markerId === activeMarkerId).length;
  const readAnswers = useRef({ markerId: activeMarkerId, count: answers });
  // A new answer lands at the end of the landmark's talk: show it from its first line.
  useEffect(() => {
    const before = readAnswers.current;
    readAnswers.current = { markerId: activeMarkerId, count: answers };
    const box = chatLog.current, entry = box?.lastElementChild;
    if (!box || !entry || before.markerId !== activeMarkerId || answers <= before.count) return;
    box.scrollTop += entry.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeMarkerId, answers]);

  const agentPicker = (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <span className="max-md:hidden text-[10px] uppercase tracking-wider font-semibold text-[#9CA3AF] shrink-0">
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
  );

  const landmarkPanel = activeMarker && (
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
                  {sideBySide && <h3 className="font-display text-base font-bold text-[#F3F4F6]">
                    {activeMarker.label}
                  </h3>}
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
                    {!hotspotResults[activeHotspot.id] && !activeHotspot.squeeze && <TimeCost cost={shownCost(hotspotMinutes(activeHotspot,hsCheck?.actor,hsCheck?.actionSkill))}/>}
                  </p>
                  {hotspotResults[activeHotspot.id] ? (
                    <div className="text-xs md:text-sm text-[#E5B85C] bg-[#D4A24C]/10 border border-[#D4A24C]/25 rounded-md p-2.5 leading-relaxed">
                      <StoryText text={hotspotResults[activeHotspot.id]}/>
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
                      className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] min-w-0 max-w-full rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold cursor-pointer"
                    >
                      {!activeHotspot.skill && <Search className="w-3.5 h-3.5 shrink-0" />}
                      <span className="flex min-w-0 items-baseline gap-[0.35em]">
                        {activeHotspot.animalEmpathy&&!hsCheck?'Requires Ranger Animal Empathy':activeHotspot.requiredRank&&!hsCheck?requiredRankLabel(activeHotspot):activeHotspot.springsTrap?'Go ahead':activeHotspot.skill
                          ? <CheckLine actor={hsActor.name} label={hsCheck?.label ?? activeHotspot.skill} modifier={hsCheck?.modifier ?? 0} dc={activeHotspot.isSecret ? undefined : hsCheck?.dc ?? activeHotspot.dc}/>
                          : `Inspect with ${hsActor.name}`}
                        {dmMode && activeHotspot.isSecret && (
                          <span className="shrink-0 whitespace-nowrap opacity-60 italic">[DM: DC {(hsCheck?.dc ?? activeHotspot.dc)}]</span>
                        )}
                      </span>
                    </button>{assurance&&<button type="button" onClick={()=>onInspectHotspot?.(activeHotspot.id,true)} className="min-w-0 max-w-full px-3 py-2 rounded-md border border-[#D4A24C]/45 text-xs text-[#E5B85C]"><CheckLine actor={assurance.actor.name} label={assurance.label}>Assurance {assurance.fixedTotal}{activeHotspot.isSecret?' (Secret)':''}</CheckLine></button>}{lockShotChoices?.(activeHotspot).map(shot=><button key={shot.actor.id+shot.weaponId} type="button" onClick={()=>onInspectHotspot?.(activeHotspot.id,false,{pcId:shot.actor.id,weaponId:shot.weaponId})} className="min-w-0 max-w-full px-3 py-2 rounded-md border border-[#D4A24C]/45 text-xs text-[#E5B85C]"><CheckLine actor={shot.actor.name} label={shot.label} modifier={shot.modifier} dc={shot.dc}/></button>)}</div>
                  )}
                </div>
              );
            })()}

            {/* Case 2: Unified Inline Multi-Topic Chat Log + Remaining Choices */}
            {activeMarker.inlineDialogue && (() => {
              const askedIds=Object.keys(inlineOptionResults).filter(key=>inlineOptionResults[key].sceneId===sceneId&&inlineOptionResults[key].markerId===activeMarker.id);
              const remainingOptions=activeMarker.inlineDialogue.options.filter(opt=>isInlineOptionAvailable(activeMarker,opt));
              return (
                <div className="space-y-2 pt-0.5">
                  <div ref={chatLog} className="rounded-lg bg-[#1A1F2B] border border-white/10 p-2.5 space-y-2 max-h-60 overflow-y-auto">
                    <div className="text-xs md:text-sm text-[#F3F4F6] leading-relaxed whitespace-pre-line">
                      <div className="text-[10px] uppercase tracking-wider text-[#E5B85C] font-semibold mb-0.5">
                        {activeMarker.npcName || activeMarker.label}
                      </div>
                      <StoryText text={activeMarker.inlineDialogue.greeting}/>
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
                            <StoryText text={entry.text}/>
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
                        const actor=inlineDialogueActor(opt,inlineSpeakers(activeMarker,opt),selectedPcId);
                        if(!actor)return null;
                        const check=resolveDialogueCheck(opt,inlineSpeakers(activeMarker,opt),actor.id);
                        const mod=check?.modifier??0, skillLabel=check?.label;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            {...longPressProps(() => ({
                              title: opt.label,
                              subtitle: `${activeMarker.npcName || activeMarker.label}${opt.topicTag ? ` · ${opt.topicTag}` : ''}`,
                              badge: check ? formatMod(mod) : 'Free',
                              accent: 'gold',
                              stats: [
                                { label: 'Speaker', value: actor.name },
                                ...(check
                                  ? [
                                      { label: 'Skill', value: `${skillLabel} ${formatMod(mod)}` },
                                      { label: 'Target DC', value: opt.isSecret ? 'Secret' : `DC ${opt.dc ?? '—'}` },
                                      ...(opt.isSecret ? [{ label: 'True DC', value: `DC ${opt.dc ?? '—'}`, dmOnly: true }] : []),
                                    ]
                                  : [{ label: 'Check', value: 'No roll required' }]),
                              ],
                              sections: [
                                {
                                  heading: 'Dialogue Approach',
                                  body: check
                                    ? opt.isSecret
                                      ? `Attempts a Secret ${skillLabel} check using ${actor.name}'s modifier (${formatMod(mod)}).`
                                      : `Attempts an open ${skillLabel} check (${formatMod(mod)}) against DC ${opt.dc}.`
                                    : 'Direct conversation question — no skill check required.',
                                },
                              ],
                            }))}
                            onClick={() => handleInlineDialogueOption(activeMarker, opt)}
                            className="w-full text-left px-3 py-2 min-h-[38px] rounded-md border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 bg-[#1A1F2B] hover:bg-white/5 border-white/15 text-[#F3F4F6] cursor-pointer"
                          >
                            <span className="text-[13px] leading-snug font-semibold flex items-start gap-2">
                              <MessageSquare className="w-3.5 h-3.5 mt-0.5 text-[#D4A24C] shrink-0" />
                              <span className="min-w-0">
                                {opt.topicTag && <span className="text-[11px] font-medium text-[#E5B85C]">{opt.topicTag} · </span>}
                                {opt.label}
                                <TimeCost cost={shownCost(dialogueMinutes(opt,actor,check?.actionSkill))}/>
                              </span>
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
                            {check && (
                              <CheckLine actor={isAutoBest ? actor.name : undefined} label={skillLabel ?? ''} modifier={mod} dc={opt.isSecret ? undefined : opt.dc}
                                className="text-[11px] text-[#E5B85C] sm:max-w-[60%] sm:shrink-0">
                                {dmMode && opt.isSecret && (
                                  <span className={DM_DIM_TEXT_CLASS}>[DM: DC {opt.dc}]</span>
                                )}
                              </CheckLine>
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
                    : segmentTime?.(activeHubLead.timeCostSegments) ?? ''}
                </div>
                <p className="text-xs md:text-sm text-[#D1D5DB] leading-relaxed">
                  {activeHubLead.description}
                </p>
                {(() => {
                  const visited = visitedLeadIds.includes(activeHubLead.id);
                  const outOfTime=Boolean(activeHubLead.requiresFlag&&!sessionFlags.includes(activeHubLead.requiresFlag))||(!visited&&timeRemaining!==undefined&&activeHubLead.timeCostSegments>timeRemaining);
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
                          ? 'Unavailable'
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
  );

  return (
    <div className="rounded-xl bg-[#1A1F2B] border border-white/10 overflow-hidden">
      <div className="explore-split">
        {/* Map Column (Top on Portrait, Left on Landscape & Desktop) */}
        <div className="explore-map-col flex flex-col">
          {/* Slim Map Header & Zoom Controls */}
          <div className="px-2.5 sm:px-3 py-1.5 border-b border-white/10 flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-baseline gap-1.5 truncate">
              <h2 className="max-md:hidden font-display text-base font-bold text-[#F3F4F6] truncate">
                {sceneTitle}
              </h2>
              <span className="text-[11px] text-[#E5B85C] font-medium shrink-0 tabular-nums">
                {discoveredCount}/{visibleMarkers.length}<span className="md:hidden"> explored</span>
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-pressed={exploreFx}
                onClick={() => setExploreFx((v) => !v)}
                className={`px-2 h-7 rounded-md border text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  exploreFx
                    ? 'bg-[#D4A24C]/18 border-[#D4A24C]/55 text-[#F5D38E]'
                    : 'bg-[#11141B] border-white/15 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
                title="Toggle ambient map atmosphere and torchlight glow"
              >
                {exploreFx ? 'FX On' : 'FX Off'}
              </button>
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
            data-map-surface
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
            {/* Clipped, so the pulsing torchlight and edge labels never add and remove scrollbars around the map. */}
            <div
              ref={mapStageRef}
              onClick={handleStageClick}
              className="relative mx-auto cursor-crosshair overflow-hidden"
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

          {/* Biome Weather, Torchlight Glow, Curved Parchment Trail & Discovery Flare */}
          <ExplorationAtmosphereLayer
            sceneTitle={sceneTitle}
            location={location}
            partyPos={partyPos}
            prevPos={prevPos}
            discoveredPos={
              discoveryToast
                ? { x: discoveryToast.marker.xPct, y: discoveryToast.marker.yPct }
                : null
            }
            enabled={exploreFx}
          />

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
        {agentPicker}

        {/* Newly Discovered / Unlocked Waypoint Banner */}
        {discoveryToast && (
          <div className="max-lg:portrait:fixed max-lg:portrait:z-[70] max-lg:portrait:inset-x-3 max-lg:portrait:bottom-[calc(4.25rem+env(safe-area-inset-bottom))] rounded-lg bg-[#0E2430] border border-[#67D5E8]/45 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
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

        {/* Selected landmark: beside the map where there is room, over it on phones */}
        {activeMarker && (sideBySide ? landmarkPanel : (
          <Sheet title={activeMarker.label} onClose={() => setActiveMarkerId(null)}>
            {agentPicker}
            {landmarkPanel}
          </Sheet>
        ))}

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
              <span>Places ({visibleMarkers.length})</span>
            </span>
            <span className="text-[11px] font-normal">
              {showDirectory ? 'Hide' : 'Show'}
            </span>
          </button>

          {showDirectory && (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-1.5 pt-1.5">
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
