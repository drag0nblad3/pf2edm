import {projectPacketDefenses} from '../lib/damagePackets';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Eye, X } from 'lucide-react';
import { CharacterSheet, Combatant, WeaponAttack } from '../types/pf2e';
import { formatMod } from '../lib/pf2eRules';
import { formatLiveCharacterStatistics } from '../lib/characterSheetPresentation';
import {weaponRangeLabel as rangeLabel} from '../lib/rules/combat/weaponRange';
import { getCombatantConditionSummary } from '../lib/conditionBadges';
import {
  formatEnemyAcLabel,
  formatEnemyHpStatus,
  formatNumericBound,
  getEnemyKnowledge,
  getRecallEscalationInfo,
} from '../lib/enemyIntel';
import { describeCreatureAbility } from '../lib/rules/effects/describeCompiled';
import { publishedRoot } from '../lib/rules/imports/creatureRevision';
import { loadRulesGlossary } from './inspectLookup';
import { resolvePress, type PressHandler } from './inspectPress';
import { DM_DIM_CLASS, DmTag, useDmMode } from '../lib/dmMode';

export interface InspectDetail {
  title: string;
  subtitle?: string;
  badge?: string;
  accent?: 'gold' | 'green' | 'red' | 'blue' | 'purple';
  stats?: Array<{ label: string; value: string; dmOnly?: boolean }>;
  traits?: string[];
  /** dmOnly sections are hidden from players and shown dimmed in DM Mode */
  sections: Array<{ heading?: string; body: string; dmOnly?: boolean }>;
  footer?: string;
}

export interface LongPressProps {
  onPointerDown: (e: React.PointerEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}
interface InspectContextValue {
  inspect: (detail: InspectDetail) => void;
  closeInspect: () => void;
  /** Gives an element details of its own. Names, traits and tooltips need none: holding those works everywhere. */
  longPressProps: (getDetail: () => InspectDetail | null) => LongPressProps;
}

const InspectContext = createContext<InspectContextValue | null>(null);

/** How long and how still a finger must be. A map is tapped, dragged and pinched all the time, so it asks for more. */
const HOLD = { ms: 420, driftPx: 9 };
const MAP_HOLD = { ms: 750, driftPx: 5 };
const onMap = (target: Element) => !!target.closest('[data-map-surface]');
const byTouch = (e: Event) => !['', 'mouse', undefined].includes((e as PointerEvent).pointerType);

interface Press {
  target: Element;
  x: number;
  y: number;
  handlers: PressHandler[];
}

export const InspectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Details opened from inside other details stack, so Back returns to the first.
  const [trail, setTrail] = useState<InspectDetail[]>([]);
  const detail = trail.at(-1) ?? null;
  const { dmMode } = useDmMode();
  const overlayRef = useRef<HTMLDivElement>(null);
  /** The press or right-click under way. Elements with details of their own add themselves as the event passes. */
  const press = useRef<Press | null>(null);

  const inspect = useCallback((next: InspectDetail) => setTrail([next]), []);
  const closeInspect = useCallback(() => setTrail([]), []);

  useEffect(() => {
    if (!detail) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTrail([]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detail]);

  // One listener for the whole app, so a hold works on whatever is pressed, not only on elements wired for it.
  useEffect(() => {
    let timer = 0;
    /** The hold opened details, so the click or menu that ends it must not act on what is underneath. */
    let opened = false;
    const held = document.documentElement.classList;
    const begin = (e: MouseEvent) => {
      press.current = e.target instanceof Element ? { target: e.target, x: e.clientX, y: e.clientY, handlers: [] } : null;
    };
    const end = () => {
      window.clearTimeout(timer);
      press.current = null;
      held.remove('inspect-held');
    };
    const open = (p: Press) => {
      const next = resolvePress(p.target, p.x, p.y, p.handlers);
      if (!next) return false;
      const inside = overlayRef.current?.contains(p.target);
      setTrail((prior) => (inside ? (prior.at(-1)?.title === next.title ? prior : [...prior, next]) : [next]));
      return true;
    };
    const onPointerDown = (e: PointerEvent) => {
      end();
      opened = false;
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      begin(e);
      const p = press.current;
      if (!p) return;
      const show = () => {
        if (press.current !== p || !open(p)) return;
        opened = true;
        held.add('inspect-held');
        window.getSelection()?.removeAllRanges();
        navigator.vibrate?.(14);
      };
      timer = window.setTimeout(() => {
        // While the page was busy, a lift or a drag may be waiting its turn. Let it arrive before calling this a hold.
        window.requestAnimationFrame(() => window.setTimeout(() => void loadRulesGlossary().then(show)));
      }, (onMap(p.target) ? MAP_HOLD : HOLD).ms);
    };
    const onPointerMove = (e: PointerEvent) => {
      const p = press.current;
      if (!p || opened) return;
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > (onMap(p.target) ? MAP_HOLD : HOLD).driftPx) end();
    };
    const onPointerUp = () => {
      end();
      // The click, if there is one, comes right after.
      window.setTimeout(() => { opened = false; }, 350);
    };
    const onMenuStart = (e: MouseEvent) => {
      if (opened) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // A phone sends this partway through any touch that stays put. Only the hold above decides what a finger opens.
      if (byTouch(e)) {
        if (e.target instanceof Element && onMap(e.target)) e.preventDefault();
        return;
      }
      end();
      begin(e);
    };
    const onMenu = (e: MouseEvent) => {
      if (byTouch(e)) return;
      const p = press.current;
      end();
      if (p && !e.defaultPrevented && open(p)) e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      if (!opened) return;
      opened = false;
      e.preventDefault();
      e.stopPropagation();
    };
    // Capture runs before any element, and the bubbling menu listener after all of them.
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    window.addEventListener('contextmenu', onMenuStart, true);
    window.addEventListener('contextmenu', onMenu);
    window.addEventListener('click', onClick, true);
    // Right-clicks cannot wait for the text, so have it ready.
    const warm = window.setTimeout(() => void loadRulesGlossary(), 3000);
    return () => {
      end();
      window.clearTimeout(warm);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerUp, true);
      window.removeEventListener('contextmenu', onMenuStart, true);
      window.removeEventListener('contextmenu', onMenu);
      window.removeEventListener('click', onClick, true);
    };
  }, []);

  const longPressProps = useCallback((getDetail: () => InspectDetail | null): LongPressProps => {
    const add = (e: React.MouseEvent) => {
      press.current?.handlers.push({ el: e.currentTarget, getDetail });
    };
    return { onPointerDown: add, onContextMenu: add };
  }, []);

  const accentColor =
    detail?.accent === 'green'
      ? 'text-[#62C38E]'
      : detail?.accent === 'red'
      ? 'text-[#FCA5A5]'
      : detail?.accent === 'blue'
      ? 'text-[#93C5FD]'
      : detail?.accent === 'purple'
      ? 'text-[#D8B4FE]'
      : 'text-[#E5B85C]';

  return (
    <InspectContext.Provider value={{ inspect, closeInspect, longPressProps }}>
      {children}
      {detail && (
        <div
          ref={overlayRef}
          role="dialog"
          data-inspect-overlay
          aria-modal="true"
          aria-label={`Inspect ${detail.title}`}
          onClick={closeInspect}
          className="fixed inset-0 z-[220] bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[82dvh] rounded-t-2xl sm:rounded-2xl bg-[#161B26] border-t sm:border border-white/15 shadow-2xl flex flex-col overflow-hidden vfx-banner-pop"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden flex justify-center pt-2 pb-1">
              <div className="w-9 h-1 rounded-full bg-white/20" />
            </div>

            {/* Header */}
            <div className="px-4 py-3 border-b border-white/10 flex items-start justify-between gap-3">
              <div className="min-w-0">
                {detail.subtitle && (
                  <div className={`text-[11px] font-medium ${accentColor} truncate`}>
                    {detail.subtitle}
                  </div>
                )}
                <h3 className="font-display text-base sm:text-lg font-bold text-[#F3F4F6] leading-tight">
                  {detail.title}
                </h3>
                {detail.traits && detail.traits.length > 0 && (
                  <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                    {detail.traits.join(' · ')}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {trail.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setTrail((prior) => prior.slice(0, -1))}
                    className="h-9 px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#E5B85C] cursor-pointer"
                  >
                    Back
                  </button>
                )}
                {detail.badge && (
                  <span className="font-mono text-xs font-bold text-[#E5B85C] tabular-nums">
                    {detail.badge}
                  </span>
                )}
                <button
                  type="button"
                  onClick={closeInspect}
                  aria-label="Close inspector"
                  className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div key={trail.length + detail.title} className="px-4 py-3 overflow-y-auto space-y-3 text-xs sm:text-sm">
              {detail.stats && detail.stats.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {detail.stats.filter((st) => dmMode || !st.dmOnly).map((st, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg bg-[#11141B] px-2.5 py-1.5 ${st.dmOnly ? DM_DIM_CLASS : 'border border-white/10'}`}
                    >
                      <div className="text-[10px] text-[#9CA3AF] flex items-center gap-1">
                        {st.dmOnly && <DmTag />}
                        <span>{st.label}</span>
                      </div>
                      <div className="font-mono text-xs font-semibold text-[#F3F4F6] tabular-nums">
                        {st.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {detail.sections.filter((sec) => dmMode || !sec.dmOnly).map((sec, idx) => (
                <div key={idx} className={`space-y-1 ${sec.dmOnly ? `${DM_DIM_CLASS} px-2 py-1.5` : ''}`}>
                  {(sec.heading || sec.dmOnly) && (
                    <div className={`text-[11px] font-semibold flex items-center gap-1.5 ${sec.dmOnly ? 'text-[#C4B5FD]' : 'text-[#E5B85C]'}`}>
                      {sec.dmOnly && <DmTag />}
                      {sec.heading && <span>{sec.heading}</span>}
                    </div>
                  )}
                  <p className="text-xs sm:text-[13px] text-[#D1D5DB] leading-relaxed whitespace-pre-line">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>

            {/* Footer hint */}
            <div className="px-4 py-2 border-t border-white/10 bg-[#11141B]/70 flex items-center justify-between text-[11px] text-[#9CA3AF]">
              <span className="inline-flex items-center gap-1.5 truncate">
                <Eye className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />
                <span>{detail.footer ?? 'Hold (or right-click) any element to inspect'}</span>
              </span>
              <button
                type="button"
                onClick={closeInspect}
                className="text-xs font-semibold text-[#E5B85C] hover:underline shrink-0 ml-2 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </InspectContext.Provider>
  );
};

export const useInspect = (): InspectContextValue => {
  const ctx = useContext(InspectContext);
  if (!ctx) {
    return {
      inspect: () => {},
      closeInspect: () => {},
      longPressProps: () => ({ onPointerDown: () => {}, onContextMenu: () => {} }),
    };
  }
  return ctx;
};

// ==================== PF2e Domain Inspector Builders ====================

function buildEnemyDmStatblock(c: Combatant): string {
  const lines: string[] = [];
  lines.push(
    `Level ${c.level}${c.traits && c.traits.length > 0 ? ` · ${c.traits.join(', ')}` : ''}`,
    `HP ${c.currentHp}/${c.maxHp}${c.tempHp > 0 ? ` (+${c.tempHp} temp)` : ''} · AC ${c.ac} · Speed ${c.speedFt} ft`,
    `Fort ${formatMod(c.saves.fortitude)} · Ref ${formatMod(c.saves.reflex)} · Will ${formatMod(c.saves.will)} · Perception ${formatMod(c.perception)} (${c.vision})`
  );
  const skills = Object.entries(c.skills ?? {})
    .filter(([, v]) => typeof v === 'number')
    .map(([k, v]) => `${k} ${formatMod(v as number)}`);
  if (skills.length > 0) lines.push(`Skills: ${skills.join(', ')}`);
  for (const w of c.weapons ?? []) {
    const dmg = `${w.damageDice}d${w.damageDie}${w.damageBonus ? (w.damageBonus > 0 ? `+${w.damageBonus}` : w.damageBonus) : ''} ${w.damageType}`;
    lines.push(`Strike: ${w.name} ${formatMod(w.attackBonus)} (${dmg}${w.traits.length > 0 ? `; ${w.traits.join(', ')}` : ''})`);
  }
  for (const a of c.abilities ?? []) {
    const played = describeCreatureAbility(publishedRoot(c), a.name);
    lines.push(`Ability: ${a.name} [${a.actions}] — ${played.length > 0 ? played.join(' · ') : a.description}`);
  }
  if (c.weaknesses && c.weaknesses.length > 0) {
    lines.push(`Weaknesses: ${c.weaknesses.map((w) => `${w.type} ${w.value}`).join(', ')}`);
  }
  if (c.resistances && c.resistances.length > 0) {
    lines.push(`Resistances: ${c.resistances.map((r) => `${r.type} ${r.value}`).join(', ')}`);
  }
  if (c.immunities && c.immunities.length > 0) lines.push(`Immunities: ${c.immunities.join(', ')}`);
  const reactions = [
    c.hasReactiveStrike ? 'Reactive Strike' : null,
    c.hasShieldBlock ? 'Shield Block' : null,
  ].filter(Boolean);
  if (reactions.length > 0) lines.push(`Reactions: ${reactions.join(', ')}`);
  if (c.recallKnowledgeDC !== undefined) {
    lines.push(
      `Recall Knowledge DC ${c.recallKnowledgeDC}${
        c.recallKnowledgeSkills && c.recallKnowledgeSkills.length > 0 ? ` (${c.recallKnowledgeSkills.join(', ')})` : ''
      }`
    );
  }
  if (c.tactics) {
    lines.push(`AI Tactics: ${c.tactics.replace(/_/g, ' ')}`);
  }
  return lines.join('\n');
}

export function buildCombatantInspect(c: Combatant, flanked = false, distFt?: number,allCombatants:readonly Combatant[]=[c]): InspectDetail {
  const summary = getCombatantConditionSummary(c, flanked);

  // Enemies NEVER reveal un-deduced raw stats! Only combat deductions & Recall Knowledge.
  if (c.side === 'enemy') {
    const intel = getEnemyKnowledge(c);
    const esc = getRecallEscalationInfo(intel);
    const hpStatus = formatEnemyHpStatus(c);
    const acStr = formatEnemyAcLabel(c);
    const maxHpBound = formatNumericBound(intel.maxHp, false);
    const formatEnemySave = (k: 'fortitude' | 'reflex' | 'will') => {
      const bStr = formatNumericBound(intel.saves[k], true);
      const tag =
        intel.knownLowestSave === k
          ? 'Lowest'
          : intel.knownHighestSave === k
          ? 'Highest'
          : null;
      if (bStr !== '?' && tag) return `${bStr} (${tag})`;
      if (bStr !== '?') return bStr;
      if (tag) return tag;
      return '?';
    };

    const stats: Array<{ label: string; value: string }> = [
      { label: 'Condition', value: hpStatus },
      {
        label: 'Base AC',
        value:
          acStr === '?'
            ? flanked
              ? 'Unknown (Flanked -2)'
              : 'Unknown'
            : flanked
            ? `${acStr} (Flanked -2)`
            : acStr,
      },
      {
        label: 'Speed',
        value:
          intel.observedSpeedFt !== undefined
            ? intel.knownSpeedExact
              ? `${intel.observedSpeedFt} ft`
              : `≥${intel.observedSpeedFt} ft`
            : 'Unknown',
      },
      {
        label: 'Saves (F/R/W)',
        value: `${formatEnemySave('fortitude')} / ${formatEnemySave('reflex')} / ${formatEnemySave('will')}`,
      },
      {
        label: 'Perception',
        value:
          intel.perception.exact !== undefined ||
          intel.perception.min !== undefined ||
          intel.perception.max !== undefined
            ? formatNumericBound(intel.perception, true)
            : 'Unknown',
      },
      {
        label: 'Elevation / Senses',
        value: `${c.zFt >= 0 ? `+${c.zFt}` : c.zFt} ft · ${
          intel.knownVision
            ? c.vision === 'darkvision'
              ? 'Darkvision'
              : c.vision === 'low-light'
              ? 'Low-Light'
              : 'Normal'
            : 'Senses ?'
        }`,
      },
    ];
    if (maxHpBound !== '?') {
      stats.push({ label: 'Est. Max HP', value: maxHpBound });
    }
    if (distFt !== undefined) {
      stats.push({ label: 'Distance', value: `${distFt} ft` });
    }

    const sections: InspectDetail['sections'] = [];

    if (summary.persistentDamages.length > 0 || summary.statBadges.length > 0 || c.conditions.length > 0) {
      const condLines: string[] = [];
      for (const pd of summary.persistentDamages) {
        condLines.push(`• Persistent ${pd.formula} ${pd.damageType} — ${pd.tooltip}`);
      }
      for (const sb of summary.statBadges) {
        condLines.push(`• ${sb.stat} ${sb.deltaLabel} (${sb.modType ?? 'untyped'}) — ${sb.tooltip}`);
      }
      if (condLines.length === 0) {
        for (const cond of c.conditions) {
          condLines.push(`• ${cond.name}${cond.value ? ` ${cond.value}` : ''}`);
        }
      }
      sections.push({ heading: 'Active Conditions & Modifiers', body: condLines.join('\n') });
    }

    const defenseLines: string[] = [];
    if (intel.knownWeaknesses.length > 0) {
      defenseLines.push(
        `• Weaknesses: ${intel.knownWeaknesses
          .map((w) => (w.value !== undefined ? `${w.type} ${w.value}` : w.type))
          .join(', ')}`
      );
    } else if (intel.noWeaknessesKnown) {
      defenseLines.push('• Weaknesses: None known');
    }
    if (intel.knownResistances.length > 0) {
      defenseLines.push(
        `• Resistances: ${intel.knownResistances
          .map((r) => (r.value !== undefined ? `${r.type} ${r.value}` : r.type))
          .join(', ')}`
      );
    } else if (intel.noResistancesKnown && intel.knownImmunities.length === 0) {
      defenseLines.push('• Resistances / Immunities: None known');
    }
    if (intel.knownImmunities.length > 0) {
      defenseLines.push(`• Immunities: ${intel.knownImmunities.join(', ')}`);
    }
    if (defenseLines.length > 0) {
      sections.push({ heading: 'Deduced Defenses & Vulnerabilities', body: defenseLines.join('\n') });
    }

    const observedLines: string[] = [];
    if (intel.observedWeapons.length > 0) {
      observedLines.push(`• Weapons seen: ${intel.observedWeapons.join(', ')}`);
    }
    if (intel.observedAbilities.length > 0) {
      observedLines.push(`• Abilities / Reactions: ${intel.observedAbilities.join(', ')}`);
    } else if (intel.knownReactiveStrike === false) {
      observedLines.push('• No Reactive Strike confirmed.');
    }
    if (observedLines.length > 0) {
      sections.push({ heading: 'Observed Attacks & Abilities', body: observedLines.join('\n') });
    }

    if (intel.recalledFacts.length > 0) {
      sections.push({
        heading: `Recalled Knowledge (${esc.exhausted ? 'Exhausted' : `Next DC: ${esc.label}`})`,
        body: intel.recalledFacts
          .map((f) => `• ${f.questionLabel} (${f.askedByName}, ${f.skillUsed}): ${f.text}`)
          .join('\n'),
      });
    } else {
      sections.push({
        heading: `Tactical Dossier (Recall Knowledge: ${esc.label})`,
        body: 'Stats remain hidden until deduced through combat rolls or uncovered with Recall Knowledge (1◆ in Tactics). Attack rolls narrow AC bounds automatically.',
      });
    }

    // DM Mode: the real statblock, hidden from players (rendered dimmed by the overlay)
    sections.push({ dmOnly: true, heading: 'True Statblock', body: buildEnemyDmStatblock(c) });
    const falseFacts = intel.recalledFacts.filter((f) => f.isFalse);
    if (falseFacts.length > 0) {
      sections.push({
        dmOnly: true,
        heading: 'False Recall Knowledge (crit failure)',
        body: falseFacts.map((f) => `• ${f.askedByName} believes: ${f.text}`).join('\n'),
      });
    }

    const traitList: string[] = [c.size ?? 'Medium'];
    if (intel.knownTraits && intel.knownTraits.length > 0) {
      traitList.push(...intel.knownTraits);
    }
    if (intel.knownVision) {
      traitList.push(
        c.vision === 'darkvision'
          ? 'Darkvision'
          : c.vision === 'low-light'
          ? 'Low-Light Vision'
          : 'Normal Vision'
      );
    }

    return {
      title: c.name,
      subtitle:
        intel.knownTraits && intel.knownTraits.length > 0
          ? `${intel.knownTraits.join(' ')} · Hostile`
          : 'Hostile Combatant',
      badge: intel.knownLevel || c.defeated ? `Lvl ${c.level}` : 'Hostile',
      accent: 'red',
      traits: traitList,
      stats,
      sections,
    };
  }

  // PCs & Allies: full exact stats visible
  const stats: Array<{ label: string; value: string }> = [
    { label: 'HP', value: `${c.currentHp}/${c.maxHp}${c.tempHp > 0 ? ` (+${c.tempHp})` : ''}` },
    { label: 'Stored AC', value: String(c.ac) },
    { label: 'Speed', value: `${c.speedFt} ft` },
    {
      label: 'Stored Saves (F/R/W)',
      value: `${formatMod(c.saves.fortitude)} / ${formatMod(c.saves.reflex)} / ${formatMod(c.saves.will)}`,
    },
    { label: 'Stored Perception', value: formatMod(c.perception) },
    { label: 'Elevation / Vision', value: `${c.zFt >= 0 ? `+${c.zFt}` : c.zFt} ft · ${c.vision}` },
  ];
  if (distFt !== undefined) {
    stats.push({ label: 'Distance', value: `${distFt} ft` });
  }
  if (c.shield) {
    stats.push({
      label: c.shield.name,
      value: `+${c.shield.acBonus} AC · Hard ${c.shield.hardness} (${c.shield.currentHp}/${c.shield.maxHp} HP)`,
    });
  }

  const sections: InspectDetail['sections'] = [{heading:'Live defenses & checks (no attacker, geometry or effect context)',body:formatLiveCharacterStatistics(c,allCombatants)}];
  const defenses=projectPacketDefenses(c);
  const mitigationLines=[
    ...defenses.resistances.map(r=>'Resistance: '+r.type+' '+r.value),
    ...defenses.weaknesses.map(w=>'Weakness: '+w.type+' '+w.value),
    ...defenses.immunities.map(i=>'Immunity: '+i),
  ];
  if(mitigationLines.length)sections.push({heading:'Damage defenses (packet-stage, before event-specific adjustments)',body:mitigationLines.join('\n')});

  if (summary.persistentDamages.length > 0 || summary.statBadges.length > 0 || c.conditions.length > 0) {
    const condLines: string[] = [];
    for (const pd of summary.persistentDamages) {
      condLines.push(`• Persistent ${pd.formula} ${pd.damageType} — ${pd.tooltip}`);
    }
    for (const sb of summary.statBadges) {
      condLines.push(`• ${sb.stat} ${sb.deltaLabel} (${sb.modType ?? 'untyped'}) — ${sb.tooltip}`);
    }
    if (condLines.length === 0) {
      for (const cond of c.conditions) {
        condLines.push(`• ${cond.name}${cond.value ? ` ${cond.value}` : ''}`);
      }
    }
    sections.push({ heading: 'Active Conditions & Modifiers', body: condLines.join('\n') });
  }

  if (c.weapons.length > 0) {
    sections.push({
      heading: 'Equipped Weapons',
      body: c.weapons
        .map(
          (w) =>
            `• ${w.name}: ${formatMod(w.attackBonus)} (${w.damageDice}d${w.damageDie}${
              w.damageBonus >= 0 ? `+${w.damageBonus}` : w.damageBonus
            } ${w.damageType}${', '+rangeLabel(w)})`
        )
        .join('\n'),
    });
  }

  return {
    title: c.name,
    subtitle: `${c.subtitle} · Pathfinder Agent`,
    badge: `Lvl ${c.level}`,
    accent: 'green',
    traits: [c.size ?? 'Medium', c.vision === 'darkvision' ? 'Darkvision' : c.vision === 'low-light' ? 'Low-Light' : 'Normal Vision'],
    stats,
    sections,
  };
}

export function buildCharacterInspect(pc: CharacterSheet): InspectDetail {
  const topSkills = Object.entries(pc.skills ?? {})
    .sort((a, b) => (b[1]?.modifier ?? 0) - (a[1]?.modifier ?? 0))
    .slice(0, 6)
    .map(([key, val]) => `${key.charAt(0).toUpperCase() + key.slice(1)} ${formatMod(val?.modifier ?? 0)}`)
    .join(' · ');

  const sections: Array<{ heading?: string; body: string }> = [
    { heading: 'Top stored skills', body: topSkills || 'No skills recorded' },
    { heading: 'Named Lore', body: pc.lores?.map(lore => `${lore.name} ${formatMod(lore.modifier)}`).join(' · ') || 'None recorded' },
    { heading: 'Languages', body: pc.languages?.join(' · ') || 'None recorded' },
    { heading: 'Exploration Activity', body: pc.explorationActivity },
  ];
  if (pc.backgroundSummary) {
    sections.push({ heading: 'Background', body: pc.backgroundSummary });
  }
  if (pc.personalHooks) {
    sections.push({ heading: 'Personal Hook', body: pc.personalHooks });
  }

  return {
    title: pc.name,
    subtitle: `${pc.ancestry} ${pc.className} · ${pc.faction}`,
    badge: `Lvl ${pc.level}`,
    accent: 'gold',
    stats: [
      { label: 'HP', value: `${pc.currentHp}/${pc.maxHp}` },
      { label: 'AC', value: `${pc.ac}` },
      { label: 'Perception', value: formatMod(pc.perception) },
      {
        label: 'Saves (F/R/W)',
        value: `${formatMod(pc.saves.fortitude)} / ${formatMod(pc.saves.reflex)} / ${formatMod(pc.saves.will)}`,
      },
      { label: 'Speed', value: `${pc.speedFt} ft` },
      { label: 'Temp HP', value: pc.tempHp == null ? 'Not recorded' : String(pc.tempHp) },
      { label: 'Class DC', value: pc.classDC == null ? 'Not recorded' : String(pc.classDC) },
      { label: 'Hero Pts', value: `${pc.heroPoints}` },
    ],
    sections,
  };
}

export function buildWeaponInspect(w: WeaponAttack, effectiveBonus: number, breakdown: string[]): InspectDetail {
  const dmgText = `${w.damageDice}d${w.damageDie}${w.damageBonus >= 0 ? `+${w.damageBonus}` : w.damageBonus} ${w.damageType}`;
  return {
    title: w.name,
    subtitle: w.isRanged ? 'Ranged Weapon Strike (1◆)' : 'Melee Weapon Strike (1◆)',
    badge: formatMod(effectiveBonus),
    accent: 'gold',
    traits: w.traits.length > 0 ? w.traits : [w.group],
    stats: [
      { label: 'Attack', value: formatMod(effectiveBonus) },
      { label: 'Damage', value: dmgText },
      { label: w.isRanged?'Range':'Reach', value: rangeLabel(w) },
      ...(w.reload > 0 ? [{ label: 'Reload', value: `${w.reload}◆ (${w.loaded === false ? 'Unloaded' : 'Loaded'})` }] : []),
    ],
    sections: [
      { heading: 'Attack Modifier Breakdown', body: breakdown.join(' · ') || `Base ${formatMod(w.attackBonus)}` },
      {
        heading: 'PF2e Strike Rules',
        body: 'Critical Success (beat AC by 10+ or Nat 20 upgraded) doubles damage; applicable weapon traits and authorized critical specialization can also apply. Multiple Attack Penalty applies on subsequent attacks this turn.',
      },
    ],
  };
}

export { buildSpellInspect, buildFeatInspect, buildConsumableInspect, buildConditionInspect } from './inspectDetailBuilders';
