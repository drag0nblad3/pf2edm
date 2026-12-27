import {LANGUAGE_ACCESS} from '../data/characterBuilder/languages';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

/** Extra starting languages. Also shown beside Multilingual, which raises their number. */
export function BuilderLanguagePicker({context}: {context:CharacterBuilderViewContext}) {
  const { draft, setDraft, languagePlan } = context;
  return (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#E5B85C]">Languages — {languagePlan.selected.length}/{Math.min(languagePlan.maximum,languagePlan.options.length)} extra choices</p>
                <p className="text-[11px] text-[#9CA3AF]">Starting: {languagePlan.base.join(', ')}. {languagePlan.ordinaryMaximum} ancestry/Intelligence choices{languagePlan.multilingual?` + ${languagePlan.multilingual} from Multilingual`:''}. In the Inner Sea, Common is Taldane.</p>
                <p className="text-xs text-[#B4BAC6]">Regional familiarity and language exposure (select those your character has; this does not increase the number of languages)</p>
                <div className="flex flex-wrap gap-1">{LANGUAGE_ACCESS.map(a=>{const active=draft.languageAccess?.includes(a.id);return <button type="button" key={a.id} onClick={()=>setDraft(prev=>({...prev,languageAccess:active?(prev.languageAccess??[]).filter(id=>id!==a.id):[...(prev.languageAccess??[]),a.id]}))} className={`px-2 py-1 border rounded text-xs ${active?'bg-[#62C38E]/15 border-[#62C38E]/40':'bg-[#11141B] border-white/10'}`}>{a.label}</button>;})}</div>
                <div className="flex flex-wrap gap-1">{languagePlan.options.map(n=>{
                  const active=languagePlan.selected.includes(n);
                  return <button type="button" key={n} data-builder-language={n} aria-pressed={active} disabled={!languagePlan.selectable.includes(n)}
                    onClick={()=>setDraft(prev=>({...prev,additionalLanguages:active?languagePlan.selected.filter(l=>l!==n):[...languagePlan.selected,n]}))}
                    className={`px-2 py-2 border rounded text-xs ${active?'bg-[#62C38E]/15 border-[#62C38E]/40':'bg-[#11141B] border-white/10'}`}>{n}</button>;
                })}</div>
              </div>
  );
}
