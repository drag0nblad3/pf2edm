import type { CharacterSheet, ConditionInstance, ConsumableItem, ImportedFeat, SpellEntry, WeaponAttack } from '../types/pf2e';
import { formatMod } from '../lib/pf2eRules';
import {weaponRangeLabel as rangeLabel} from '../lib/rules/combat/weaponRange';
import type { InspectDetail } from './InspectOverlay';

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
