import { formatMod } from '../lib/pf2eRules';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

/** Everything still missing, each with a way back to it, then the finished sheet. */
export function CharacterBuilderReviewStep({context}: {context:CharacterBuilderViewContext}) {
  const { STEPS, livePreview, issues, openPicks, goTo } = context;
  const name=(id:string)=>STEPS.find(s=>s.id===id)?.label;
  const row='flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2 min-h-[44px] text-left text-sm text-[#F3F4F6]';
  return (
            <div className="space-y-4">
              {issues.length>0&&<section className="space-y-1.5" data-testid="builder-issues">
                <h3 className="text-sm font-semibold text-[#F0A46C]">Needed before you can create this character</h3>
                {issues.map((issue,i)=><button key={i} type="button" onClick={()=>goTo(issue.step,issue.tab)} className={`${row} border-[#F0A46C]/50 bg-[#F0A46C]/10`}>
                  <span>{issue.message}</span><span className="shrink-0 text-xs text-[#F0A46C]">{name(issue.step)}</span>
                </button>)}
              </section>}
              {openPicks.length>0&&<section className="space-y-1.5" data-testid="builder-open-picks">
                <h3 className="text-sm font-semibold text-[#E5B85C]">Picks you have not used yet</h3>
                {openPicks.map((pick,i)=><button key={i} type="button" onClick={()=>goTo(pick.step,pick.tab)} className={`${row} border-white/15 bg-[#11141B]`}>
                  <span>{pick.message}</span><span className="shrink-0 text-xs text-[#E5B85C]">{name(pick.step)}</span>
                </button>)}
              </section>}
              <div className="space-y-2 text-sm text-[#B4BAC6]">
                <div className="font-semibold text-[#E5B85C]">{livePreview.name}</div>
                <p>
                  Level {livePreview.level}{' '}
                  {livePreview.ancestry} ({livePreview.heritage}) {livePreview.className}
                  {livePreview.subclass ? ` · ${livePreview.subclass}` : ''} · {livePreview.background} · {livePreview.faction}
                </p>
                <p>
                  Weapons: {livePreview.weapons.map((w) => `${w.name} (${formatMod(w.attackBonus)})`).join(', ')}
                  {livePreview.shield ? ` · Shield: ${livePreview.shield.name}` : ''}
                </p>
                <p>
                  Feats ({livePreview.feats.length}): {livePreview.feats.map((f) => f.name).join(', ')}
                </p>
                {livePreview.companions && livePreview.companions.length > 0 && (
                  <p className="text-[#62C38E]">
                    Partner Attached: {livePreview.companions[0].name} ({livePreview.companions[0].subtype})
                  </p>
                )}
              </div>
            </div>
  );
}
