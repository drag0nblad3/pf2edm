import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Eye, X } from 'lucide-react';
import { CharacterSheet, Combatant, ConditionInstance, ConsumableItem, ImportedFeat, SpellEntry, WeaponAttack } from '../types/pf2e';
import { formatMod } from '../lib/pf2eRules';
import { getCombatantConditionSummary } from '../lib/conditionBadges';
import {
  formatEnemyAcLabel,
  formatEnemyHpStatus,
  formatNumericBound,
  getEnemyKnowledge,
  getRecallEscalationInfo,
} from '../lib/enemyIntel';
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

interface InspectContextValue {
  inspect: (detail: InspectDetail) => void;
  closeInspect: () => void;
  longPressProps: (getDetail: () => InspectDetail | null) => {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerMove: (e: React.PointerEvent) => void;
    onPointerUp: () => void;
    onPointerCancel: () => void;
    onPointerLeave: () => void;
    onContextMenu: (e: React.MouseEvent) => void;
    onClickCapture: (e: React.MouseEvent) => void;
  };
}

const InspectContext = createContext<InspectContextValue | null>(null);

const LONG_PRESS_MS = 420;
const MOVE_CANCEL_PX = 9;

export const InspectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [detail, setDetail] = useState<InspectDetail | null>(null);
  const { dmMode } = useDmMode();
  const suppressClickUntilRef = useRef<number>(0);

  const inspect = useCallback((next: InspectDetail) => {
    setDetail(next);
  }, []);

  const closeInspect = useCallback(() => {
    setDetail(null);
  }, []);

  useEffect(() => {
    if (!detail) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetail(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detail]);

  const longPressProps = useCallback(
    (getDetail: () => InspectDetail | null) => {
      let timer: number | null = null;
      let startX = 0;
      let startY = 0;

      const clear = () => {
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
      };

      const fireInspect = () => {
        const d = getDetail();
        if (!d) return;
        suppressClickUntilRef.current = Date.now() + 450;
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(14);
          } catch {
            // ignore unsupported vibration
          }
        }
        setDetail(d);
      };

      return {
        onPointerDown: (e: React.PointerEvent) => {
          // Only primary touch/mouse button initiates long press
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          clear();
          startX = e.clientX;
          startY = e.clientY;
          timer = window.setTimeout(() => {
            timer = null;
            fireInspect();
          }, LONG_PRESS_MS);
        },
        onPointerMove: (e: React.PointerEvent) => {
          if (timer === null) return;
          if (Math.hypot(e.clientX - startX, e.clientY - startY) > MOVE_CANCEL_PX) {
            clear();
          }
        },
        onPointerUp: clear,
        onPointerCancel: clear,
        onPointerLeave: clear,
        onContextMenu: (e: React.MouseEvent) => {
          const d = getDetail();
          if (!d) return;
          e.preventDefault();
          e.stopPropagation();
          clear();
          setDetail(d);
        },
        onClickCapture: (e: React.MouseEvent) => {
          if (Date.now() < suppressClickUntilRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        },
      };
    },
    []
  );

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
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect ${detail.title}`}
          onClick={closeInspect}
          className="fixed inset-0 z-[90] bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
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
            <div className="px-4 py-3 overflow-y-auto space-y-3 text-xs sm:text-sm">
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
      longPressProps: () => ({
        onPointerDown: () => {},
        onPointerMove: () => {},
        onPointerUp: () => {},
        onPointerCancel: () => {},
        onPointerLeave: () => {},
        onContextMenu: () => {},
        onClickCapture: () => {},
      }),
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
    lines.push(`Ability: ${a.name} [${a.actions}] — ${a.description}`);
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

export function buildCombatantInspect(c: Combatant, flanked = false, distFt?: number): InspectDetail {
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
    { label: 'AC', value: `${c.ac}${flanked ? ' (Flanked)' : ''}` },
    { label: 'Speed', value: `${c.speedFt} ft` },
    {
      label: 'Saves (F/R/W)',
      value: `${formatMod(c.saves.fortitude)} / ${formatMod(c.saves.reflex)} / ${formatMod(c.saves.will)}`,
    },
    { label: 'Perception', value: formatMod(c.perception) },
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

  if (c.weapons.length > 0) {
    sections.push({
      heading: 'Equipped Weapons',
      body: c.weapons
        .map(
          (w) =>
            `• ${w.name}: ${formatMod(w.attackBonus)} (${w.damageDice}d${w.damageDie}${
              w.damageBonus >= 0 ? `+${w.damageBonus}` : w.damageBonus
            } ${w.damageType}${w.isRanged ? `, ${w.rangeIncrementFt ?? 30} ft` : `, ${w.reachFt} ft reach`})`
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
      { label: w.isRanged ? 'Range Inc.' : 'Reach', value: w.isRanged && w.rangeIncrementFt == null ? 'Not recorded' : `${w.isRanged ? w.rangeIncrementFt : w.reachFt} ft` },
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

export function buildSpellInspect(sp: SpellEntry): InspectDetail {
  const stats: Array<{ label: string; value: string }> = [
    { label: 'Actions', value: sp.actions === 'variable' ? '1–3◆' : `${sp.actions}◆` },
    { label: 'Range', value: sp.rangeFt > 0 ? `${sp.rangeFt} ft` : 'Self / Touch' },
  ];
  if (sp.areaRadiusFt) stats.push({ label: 'Area', value: `${sp.areaRadiusFt} ft` });
  if (sp.saveType) stats.push({ label: 'Defense', value: `${sp.saveType.toUpperCase()} Save` });
  else if (sp.isSpellAttack) stats.push({ label: 'Roll', value: 'Spell Attack vs AC' });
  if (sp.damageFormula) stats.push({ label: 'Damage', value: `${sp.damageFormula} ${sp.damageType ?? ''}` });
  if (sp.healFormula) stats.push({ label: 'Healing', value: sp.healFormula });

  const sections: Array<{ heading?: string; body: string }> = [{ heading: 'Spell Effect', body: sp.description }];
  if (sp.persistentDamage) {
    sections.push({
      heading: 'Persistent Damage',
      body: `Inflicts ${sp.persistentDamage.formula} persistent ${sp.persistentDamage.type} damage (DC 15 flat check at end of afflicted creature's turn to end).`,
    });
  }
  if (sp.conditionApplied) {
    sections.push({
      heading: 'Condition Applied',
      body: `${sp.conditionApplied.name}${sp.conditionApplied.value ? ` ${sp.conditionApplied.value}` : ''}${
        sp.conditionApplied.durationRounds ? ` for ${sp.conditionApplied.durationRounds} round(s)` : ''
      }.`,
    });
  }

  return {
    title: sp.name,
    subtitle: `${sp.tradition.toUpperCase()} · ${sp.isFocus ? 'Focus Spell' : sp.isCantrip ? 'Cantrip' : `Rank ${sp.rank}`}`,
    badge: sp.actions === 'variable' ? '1–3◆' : `${sp.actions}◆`,
    accent: 'purple',
    stats,
    sections,
  };
}

export function buildFeatInspect(ft: ImportedFeat): InspectDetail {
  const stats: Array<{ label: string; value: string }> = [{ label: 'Level', value: String(ft.level) }];
  if (ft.slot) stats.push({ label: 'Slot', value: ft.slot });
  if (ft.frequency) stats.push({ label: 'Frequency', value: ft.frequency });
  const sections: Array<{ heading?: string; body: string }> = [];
  if (ft.prerequisites) sections.push({ heading: 'Prerequisites', body: ft.prerequisites });
  if (ft.trigger) sections.push({ heading: 'Trigger', body: ft.trigger });
  sections.push({ heading: ft.rulesText ? 'Rules Text' : 'Rules Effect', body: ft.rulesText ?? ft.summary });
  if (ft.rulesText && ft.ruleStatus === 'automated') {
    sections.push({ heading: 'In-App Automation', body: ft.summary });
  }
  return {
    title: ft.name,
    subtitle: `PF2e ${ft.category} Feat${ft.isFreeArchetype ? ' · Free Archetype' : ''}${ft.extra ? ` · ${ft.extra}` : ''}`,
    stats,
    traits: ft.traits,
    footer: ft.sourceBook,
    badge:
      ft.actions !== undefined
        ? typeof ft.actions === 'number'
          ? `${ft.actions}◆`
          : ft.actions
        : undefined,
    accent: 'gold',
    sections,
  };
}

export function buildConsumableInspect(item: ConsumableItem): InspectDetail {
  const stats: Array<{ label: string; value: string }> = [
    { label: 'Category', value: item.category },
    { label: 'Remaining', value: `${Math.max(0, item.quantity - item.usedThisSession)} / ${item.quantity}` },
  ];
  if (item.priceGp !== undefined) stats.push({ label: 'Price', value: `${item.priceGp} gp` });
  if (item.damageFormula) stats.push({ label: 'Damage', value: `${item.damageFormula} ${item.damageType ?? ''}` });
  if (item.splashDamage) stats.push({ label: 'Splash', value: `${item.splashDamage} ${item.damageType ?? ''}` });
  if (item.healFormula) stats.push({ label: 'Restores', value: `${item.healFormula} HP` });

  const sections: Array<{ heading?: string; body: string }> = [
    { heading: 'Effect', body: item.effectNote || 'Activate in combat for 1 Action (1◆).' },
  ];
  if (item.persistentDamage) {
    sections.push({
      heading: 'Persistent Damage',
      body: `Deals ${item.persistentDamage.formula} persistent ${item.persistentDamage.type} on a hit.`,
    });
  }
  if (item.appliesConditionToTarget) {
    sections.push({
      heading: 'Target Debuff',
      body: `Applies ${item.appliesConditionToTarget.name}${item.appliesConditionToTarget.value ? ` ${item.appliesConditionToTarget.value}` : ''} on hit.`,
    });
  }
  if (item.appliesConditionToSelf || item.partyBuffCondition) {
    const buff = item.partyBuffCondition ?? item.appliesConditionToSelf!;
    sections.push({
      heading: item.partyBuffCondition ? 'Party Aura Buff' : 'Self Buff',
      body: `Grants ${buff.name}${buff.value ? ` ${buff.value}` : ''}.`,
    });
  }
  if (item.removesConditions && item.removesConditions.length > 0) {
    sections.push({
      heading: 'Clears Conditions',
      body: `Immediately removes ${item.removesConditions.join(', ')}.`,
    });
  }

  return {
    title: item.name,
    subtitle: 'Expedition Consumable (1◆)',
    badge: item.priceGp ? `${item.priceGp} gp` : '1◆',
    accent: item.damageFormula ? 'red' : 'green',
    stats,
    sections,
  };
}

export function buildConditionInspect(cond: ConditionInstance): InspectDetail {
  return {
    title: `${cond.name}${cond.value ? ` ${cond.value}` : ''}`,
    subtitle: 'PF2e Remastered Condition',
    accent: 'purple',
    sections: [
      {
        heading: 'Duration & Details',
        body: cond.durationRounds
          ? `Active for ${cond.durationRounds} round(s).`
          : 'Remains active until cleared, healed, or recovered.',
      },
    ],
  };
}
