import React from 'react';
import {supportMark} from '../lib/optionSupport';
import type { AttributeKey, SkillKey } from '../types/pf2e';
import {dedicationPool,type DedicationChoice,type DedicationChoices,type DedicationResult} from '../lib/archetypeDedications';
import type { SpellTradition } from '../data/archetypes/dedications';

/** Choices for each dedication the draft has taken (class feat or Free Archetype slot). */
export const DedicationChoicesPanel: React.FC<{
  result: DedicationResult;
  choices: DedicationChoices;
  onChange: (next: DedicationChoices) => void;
  /** Skill feats the character qualifies for (Rogue Dedication's bonus feat). */
  skillFeatOptions?: string[];
}> = ({ result, choices, onChange, skillFeatOptions = [] }) => {
  const update = (name: string, patch: Partial<DedicationChoice>) =>
    onChange({ ...choices, [name]: { ...(choices[name] ?? {}), ...patch } });
  const selectCls = 'w-full px-2.5 py-2 min-h-[40px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]';
  const label = (s: string) => <span className="block text-[11px] text-[#9CA3AF] mb-0.5">{s}</span>;
  const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  return (
    <div className="pt-2 border-t border-white/10 space-y-2.5">
      <span className="text-xs font-semibold text-[#E5B85C]">Dedication choices</span>
      {result.applied.map((a) => {
        const name = a.def.name;
        const choice = choices[name] ?? {};
        const sc = result.spellcasting.find((s) => s.dedication === name);
        const abilityOptions: AttributeKey[] = Array.isArray(a.def.spellcasting?.ability)
          ? a.def.spellcasting!.ability as AttributeKey[]
          : (a.def.classDC?.length ?? 0) > 1 ? a.def.classDC! : [];
        const needsTradition = a.def.spellcasting && (a.def.spellcasting.tradition === 'choice'
          || (a.def.spellcasting.tradition === 'option' && !a.option?.tradition));
        return (
          <div key={name} className="rounded-md border border-white/10 bg-white/5 p-2.5 space-y-2">
            <div>
              <p className="text-xs font-medium text-[#F3F4F6]">{name}</p>
              <p className="text-[11px] text-[#B4BAC6]">{a.def.summary}</p>
              {a.blocked && <p className="text-[11px] text-[#E26A66]">{a.blocked}</p>}
            </div>
            {!a.blocked && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {a.def.option && (
                  <label>
                    {label(a.def.option.label)}
                    <select className={selectCls} value={a.option?.name ?? ''}
                      onChange={(e) => update(name, { option: e.target.value, skills: [], cantrips: [], spells: {}, signatures: [] })}>
                      {a.def.option.choices.map((o) => <option key={o.name} value={o.name}>{o.name}</option>)}
                    </select>
                  </label>
                )}
                {a.skillPicks.map((p, i) => (
                  <label key={i}>
                    {label(p.label)}
                    <select className={selectCls} value={p.chosen}
                      onChange={(e) => {
                        const skills = a.skillPicks.map((x) => x.chosen) as SkillKey[];
                        skills[i] = e.target.value as SkillKey;
                        update(name, { skills: skills.slice(0, i + 1) });
                      }}>
                      {p.options.map((k) => <option key={k} value={k}>{title(k)}</option>)}
                    </select>
                  </label>
                ))}
                {abilityOptions.length > 1 && (
                  <label>
                    {label(a.def.spellcasting ? 'Spellcasting attribute' : 'Class DC attribute')}
                    <select className={selectCls} value={sc?.ability ?? a.classDC?.attribute ?? abilityOptions[0]}
                      onChange={(e) => update(name, { ability: e.target.value as AttributeKey })}>
                      {abilityOptions.map((k) => <option key={k} value={k}>{k.toUpperCase()}</option>)}
                    </select>
                  </label>
                )}
                {a.def.bonusSkillFeat && (
                  <label>
                    {label('Bonus skill feat')}
                    <select className={selectCls} value={a.bonusSkillFeat ?? ''}
                      onChange={(e) => update(name, { feat: e.target.value || undefined })}>
                      <option value="">Choose a skill feat</option>
                      {[...new Set([...(a.bonusSkillFeat ? [a.bonusSkillFeat] : []), ...skillFeatOptions])]
                        .map((n) => <option key={n} value={n}>{supportMark('feat',n)}{n}</option>)}
                    </select>
                  </label>
                )}
                {needsTradition && sc && (
                  <label>
                    {label('Tradition')}
                    <select className={selectCls} value={sc.tradition}
                      onChange={(e) => update(name, { tradition: e.target.value as SpellTradition, cantrips: [], spells: {}, signatures: [] })}>
                      {(['arcane', 'divine', 'occult', 'primal'] as const).filter(t=>!a.def.spellcasting?.traditionAbilities||a.def.spellcasting.traditionAbilities[t]).map((t) => <option key={t} value={t}>{title(t)}</option>)}
                    </select>
                  </label>
                )}
                {sc && Array.from({ length: sc.cantripsKnown }, (_, i) => {
                  const pool = dedicationPool(a.def,a.option,sc.tradition);
                  const current = sc.cantrips[i] ?? '';
                  return (
                    <label key={`c${i}`}>
                      {label(sc.cantripsPrepared && i < sc.cantripsPrepared ? `Cantrip ${i + 1} (prepared)` : `Cantrip ${i + 1}`)}
                      <select className={selectCls} value={current}
                        onChange={(e) => {
                          const next = [...sc.cantrips];
                          next[i] = e.target.value;
                          update(name, { cantrips: next });
                        }}>
                        {[current, ...pool.filter((n) => n !== current && !sc.cantrips.includes(n))].filter(Boolean)
                          .map((n) => <option key={n} value={n}>{supportMark('spell',n)}{n}</option>)}
                      </select>
                    </label>
                  );
                })}
              </div>
            )}
            {!a.blocked && (a.def.manual?.length ?? 0) > 0 && (
              <ul className="list-disc pl-4 text-[11px] text-[#9CA3AF]">
                {a.def.manual!.map((m) => <li key={m}>{m} (track manually)</li>)}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
};
