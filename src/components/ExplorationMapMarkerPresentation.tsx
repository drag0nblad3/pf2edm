import {Check,Eye,MessageSquare,Search,DoorOpen,Swords,Compass,Sparkles} from 'lucide-react';
import type {ExplorationMapMarker,ExplorationHotspot,HubLead} from '../types/pf2e';
import type {InspectDetail} from './InspectOverlay';

export const renderMarkerIcon = (m: ExplorationMapMarker, resolved: boolean, isMarkerSecret: (m:ExplorationMapMarker)=>boolean, hubLeads:readonly HubLead[]) => {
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

export const markerToneClass = (m: ExplorationMapMarker, resolved: boolean, isActive: boolean, isMarkerSecret:(m:ExplorationMapMarker)=>boolean) => {
    const ring = isActive ? 'ring-2 ring-white/90 scale-110' : 'ring-1 ring-[#11141B]';
    if (resolved) return `bg-[#62C38E] ${ring}`;
    if (isMarkerSecret(m)) return `bg-[#67D5E8] ${ring}`;
    if (m.kind === 'exit' || m.kind === 'climax') return `bg-[#E5B85C] ${ring}`;
    if (m.kind === 'conversation') return `bg-[#E5B85C] ${ring}`;
    if (m.kind === 'hub_lead') return `bg-[#D4A24C] ${ring}`;
    return `bg-[#F3D18A] ${ring}`;
  };

export const buildMarkerInspect = (m: ExplorationMapMarker, isMarkerResolved:(m:ExplorationMapMarker)=>boolean, isMarkerSecret:(m:ExplorationMapMarker)=>boolean, hotspots:readonly ExplorationHotspot[], hubLeads:readonly HubLead[], location:string, segmentTime?:(segments:number)=>string): InspectDetail => {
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
      stats.push({ label: 'Time Cost', value: segmentTime?.(linkedLead.timeCostSegments) ?? '—' });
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

