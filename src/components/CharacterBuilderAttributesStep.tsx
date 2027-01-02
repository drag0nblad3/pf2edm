import type { AttributeKey } from '../types/pf2e';
import { rogueKeyAbilities } from '../lib/pf2eBuilderData';
import { formatMod } from '../lib/pf2eRules';
import { suggestedAncestryBoosts } from '../lib/characterBuilderSteps';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

const BOOST_TIERS = [
  { level: 5, field: 'freeBoostsLvl5' },
  { level: 10, field: 'freeBoostsLvl10' },
  { level: 15, field: 'freeBoostsLvl15' },
  { level: 20, field: 'freeBoostsLvl20' },
] as const;

export function CharacterBuilderAttributesStep({context}: {context:CharacterBuilderViewContext}) {
  const { ATTRS, draft, setDraft, selectedAncestry, selectedBackground, selectedClass, requiredAncestryFree, liveMods, toggleInList } = context;
  const keyOptions: readonly AttributeKey[] = selectedClass.name==='Psychic' ? [draft.keyAbility]
    : selectedClass.name==='Rogue' ? rogueKeyAbilities(draft.subclassName) : selectedClass.keyAbilities;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-6 gap-1.5 text-center" aria-label="Attribute modifiers">
        {ATTRS.map((a) => (
          <div key={a.key} className="rounded-md bg-[#11141B] border border-white/10 py-2">
            <div className="text-[11px] text-[#9CA3AF]">{a.label}</div>
            <div className="text-lg font-bold text-[#E5B85C] tabular-nums">{formatMod(liveMods[a.key])}</div>
          </div>
        ))}
      </div>
      <div>
        <label className="block text-xs font-medium text-[#B4BAC6] mb-1" htmlFor="builder-key-attribute">Class key attribute ({selectedClass.name}, +1)</label>
        <select id="builder-key-attribute" value={draft.keyAbility} disabled={keyOptions.length<2}
          onChange={(e) => setDraft({ ...draft, keyAbility: e.target.value as AttributeKey })}
          className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] uppercase disabled:opacity-70">
          {keyOptions.map((ka) => <option key={ka} value={ka}>{ka.toUpperCase()}</option>)}
        </select>
        {selectedClass.name==='Psychic'&&<p className="mt-1 text-xs text-[#9CA3AF]">Set by the subconscious mind you chose with your class.</p>}
      </div>
              {/* Remastered Attribute Boost Matrix */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#E5B85C]">
                    Attribute boosts
                  </div>
                  {selectedAncestry.fixedBoosts.length > 0 && (
                    <label className="inline-flex items-center gap-2 text-xs text-[#B4BAC6] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.useAlternateAncestryBoosts}
                        onChange={(e) => {
                          const alt = e.target.checked;
                          setDraft((prev) => ({
                            ...prev,
                            useAlternateAncestryBoosts: alt,
                            ancestryFreeBoosts: alt ? suggestedAncestryBoosts([], 2, prev.keyAbility)
                              : suggestedAncestryBoosts(selectedAncestry.fixedBoosts, selectedAncestry.freeBoosts, prev.keyAbility),
                          }));
                        }}
                      />
                      <span>Use Remastered 2 Free Ancestry Boosts</span>
                    </label>
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#9CA3AF]">
                    Ancestry ({draft.ancestryName}):{' '}
                    {!draft.useAlternateAncestryBoosts && selectedAncestry.fixedBoosts.length > 0
                      ? `Fixed ${selectedAncestry.fixedBoosts.map((k) => `+${k.toUpperCase()}`).join(' ')}${selectedAncestry.flaw ? ` / -${selectedAncestry.flaw.toUpperCase()}` : ''} + Pick ${requiredAncestryFree} Free`
                      : `Pick ${requiredAncestryFree} Free Boosts`}
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {ATTRS.map((a) => {
                      const isFixed = !draft.useAlternateAncestryBoosts && selectedAncestry.fixedBoosts.includes(a.key);
                      const isSelected = draft.ancestryFreeBoosts.includes(a.key);
                      return (
                        <button
                          key={`anc-${a.key}`}
                          type="button"
                          disabled={isFixed}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              ancestryFreeBoosts: toggleInList(prev.ancestryFreeBoosts, a.key, requiredAncestryFree),
                            }))
                          }
                          className={`py-2 min-h-[40px] rounded text-xs font-mono font-semibold border transition-colors ${
                            isFixed
                              ? 'bg-[#62C38E]/20 border-[#62C38E]/40 text-[#62C38E]'
                              : isSelected
                              ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B]'
                              : 'bg-[#11141B] border-white/10 text-[#9CA3AF]'
                          }`}
                        >
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">
                      Background Boost 1 ({selectedBackground.name})
                    </label>
                    <select
                      value={draft.backgroundFixedBoost}
                      onChange={(e) => {
                        const val = e.target.value as AttributeKey;
                        setDraft((prev) => ({
                          ...prev,
                          backgroundFixedBoost: val,
                          backgroundFreeBoost: prev.backgroundFreeBoost === val ? ATTRS.find((x) => x.key !== val)!.key : prev.backgroundFreeBoost,
                        }));
                      }}
                      className="w-full px-2.5 py-2 min-h-[42px] rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6] uppercase"
                    >
                      {selectedBackground.boostOptions.map((k) => (
                        <option key={k} value={k}>{k.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                  {(['backgroundFreeBoost','backgroundThirdBoost'] as const).slice(0,(selectedBackground.boosts??2)-1).map((slot,i)=><div key={slot}>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">
                      Background Boost {i+2} (Free, must differ)
                    </label>
                    <select
                      value={draft[slot]??''}
                      onChange={(e) => setDraft({ ...draft, [slot]: e.target.value as AttributeKey })}
                      className="w-full px-2.5 py-2 min-h-[42px] rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6] uppercase"
                    >
                      {!draft[slot]&&<option value="" disabled>Choose</option>}
                      {ATTRS.filter((a) => a.key !== draft.backgroundFixedBoost && a.key !== draft[slot==='backgroundFreeBoost'?'backgroundThirdBoost':'backgroundFreeBoost']).map((a) => (
                        <option key={a.key} value={a.key}>{a.label}</option>
                      ))}
                    </select>
                  </div>)}
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#9CA3AF]">
                    Level 1 Free Boosts (Pick 4 distinct attributes: {draft.freeBoostsLvl1.length}/4)
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {ATTRS.map((a) => {
                      const active = draft.freeBoostsLvl1.includes(a.key);
                      return (
                        <button
                          key={`l1-${a.key}`}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              freeBoostsLvl1: toggleInList(prev.freeBoostsLvl1, a.key, 4),
                            }))
                          }
                          className={`py-2 min-h-[40px] rounded text-xs font-mono font-semibold border transition-colors ${
                            active
                              ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B]'
                              : 'bg-[#11141B] border-white/10 text-[#9CA3AF]'
                          }`}
                        >
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {BOOST_TIERS.filter((tier) => draft.level >= tier.level).map(({ level, field }) => {
                  const picks = draft[field] ?? draft.freeBoostsLvl5;
                  return (
                  <div key={level} className="space-y-1.5">
                    <div className="text-[11px] text-[#9CA3AF]">
                      Level {level} Attribute Boosts (Pick 4 distinct attributes: {picks.length}/4)
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {ATTRS.map((a) => {
                        const active = picks.includes(a.key);
                        return (
                          <button
                            key={`l${level}-${a.key}`}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                [field]: toggleInList(prev[field] ?? prev.freeBoostsLvl5, a.key, 4),
                              }))
                            }
                            className={`py-2 min-h-[40px] rounded text-xs font-mono font-semibold border transition-colors ${
                              active
                                ? 'bg-[#62C38E] border-[#62C38E] text-[#11141B]'
                                : 'bg-[#11141B] border-white/10 text-[#9CA3AF]'
                            }`}
                          >
                            {a.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  );
                })}
              </div>
    </div>
  );
}
