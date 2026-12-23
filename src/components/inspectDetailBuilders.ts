import type { ConditionInstance, ConsumableItem, ImportedFeat, SpellEntry } from '../types/pf2e';
import type { InspectDetail } from './InspectOverlay';
import { cardSections, describeSource } from '../lib/rules/effects/describeCompiled';

// Inspect builders for spells, feats, consumables and conditions (split from InspectOverlay for the source-size budget).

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

  // What the engine plays comes from the spell's compiled rules when it has them.
  const cards = describeSource(sp.publishedSpellSourceId, sp.rank);
  const sections: Array<{ heading?: string; body: string }> = [...cardSections(cards), { heading: cards.length > 0 ? 'Spell Text' : 'Spell Effect', body: sp.description }];
  if (!cards.length && sp.persistentDamage) {
    sections.push({
      heading: 'Persistent Damage',
      body: `Inflicts ${sp.persistentDamage.formula} persistent ${sp.persistentDamage.type} damage (DC 15 flat check at end of afflicted creature's turn to end).`,
    });
  }
  if (!cards.length && sp.conditionApplied) {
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

  // What the engine plays comes from the item's compiled rules when it has them.
  const cards = describeSource(item.equipmentSourceId);
  const cost = cards[0]?.cost ?? '1 action';
  const sections: Array<{ heading?: string; body: string }> =
    cards.length > 0 ? cardSections(cards) : [{ heading: 'Effect', body: item.effectNote || 'Activate in combat for 1 Action (1◆).' }];
  if (!cards.length && item.persistentDamage) {
    sections.push({
      heading: 'Persistent Damage',
      body: `Deals ${item.persistentDamage.formula} persistent ${item.persistentDamage.type} on a hit.`,
    });
  }
  if (!cards.length && item.appliesConditionToTarget) {
    sections.push({
      heading: 'Target Debuff',
      body: `Applies ${item.appliesConditionToTarget.name}${item.appliesConditionToTarget.value ? ` ${item.appliesConditionToTarget.value}` : ''} on hit.`,
    });
  }
  if (!cards.length && (item.appliesConditionToSelf || item.partyBuffCondition)) {
    const buff = item.partyBuffCondition ?? item.appliesConditionToSelf!;
    sections.push({
      heading: item.partyBuffCondition ? 'Party Aura Buff' : 'Self Buff',
      body: `Grants ${buff.name}${buff.value ? ` ${buff.value}` : ''}.`,
    });
  }
  if (!cards.length && item.removesConditions && item.removesConditions.length > 0) {
    sections.push({
      heading: 'Clears Conditions',
      body: `Immediately removes ${item.removesConditions.join(', ')}.`,
    });
  }

  return {
    title: item.name,
    subtitle: `Expedition Consumable${cost ? ` (${cost})` : ''}`,
    badge: item.priceGp ? `${item.priceGp} gp` : cost || undefined,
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
