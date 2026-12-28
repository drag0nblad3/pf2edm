import React from 'react';
import {setInventoryWornSource} from '../lib/inventoryState';
import {ChevronDown,ChevronRight,Eye,Shield,Swords} from 'lucide-react';
import type {CharacterSheet} from '../types/pf2e';
import {ALL_SKILLS,formatMod,profRankLabel} from '../lib/pf2eRules';
import {eligibleEidolonWeapon,ownedEidolonHandwraps} from '../lib/rules/imports/eidolonWeaponLink';
import {describeWornItem} from '../lib/rules/imports/wornCatalog';
import {wornLandSpeedBonus} from '../lib/rules/imports/wornMovement';
import {ownedWornItemSources,resolveWornItemModifier,reviewedInvestmentUsage,setEidolonInvestment} from '../lib/rules/imports/wornItemModifiers';
import {buildWeaponInspect,useInspect} from './InspectOverlay';
import { RosterCharacterFacts, RosterLores } from './RosterCharacterFacts';
interface OverviewProps { selected:CharacterSheet;onUpdateCharacter:(char:CharacterSheet)=>void;showStrikesSection:boolean;setShowStrikesSection:React.Dispatch<React.SetStateAction<boolean>>;showSkillsSection:boolean;setShowSkillsSection:React.Dispatch<React.SetStateAction<boolean>>;longPressProps:ReturnType<typeof useInspect>['longPressProps']; }
export function RosterOverview({selected,onUpdateCharacter,showStrikesSection,setShowStrikesSection,showSkillsSection,setShowSkillsSection,longPressProps}:OverviewProps){
 const wornSpeed=wornLandSpeedBonus(selected);
 const [wornNotice,setWornNotice]=React.useState<string|null>(null);
 return (
              <div className="space-y-3.5">
                {/* Weapons & Shield */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowStrikesSection((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] hover:text-[#F3F4F6] mb-2"
                  >
                    <span className="flex items-center gap-1.5">
                      {showStrikesSection ? <ChevronDown className="w-3.5 h-3.5 text-[#D4A24C]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#D4A24C]" />}
                      <Swords className="w-3.5 h-3.5 text-[#D4A24C]" />
                      <span>Strikes, Vision &amp; Defenses</span>
                    </span>
                    <span className="text-[11px] font-normal">{showStrikesSection ? 'Hide' : `${selected.weapons.length} weapons`}</span>
                  </button>
                  {showStrikesSection && (
                    <div className="space-y-2">
                      {selected.className.trim().toLowerCase()==='summoner'&&<label className="block text-xs text-[#B4BAC6]">
                        Invested weapon for eidolon (fundamental runes while held)
                        <span className="block text-[#9CA3AF]">Reviewed investments: {reviewedInvestmentUsage(selected).count}/{reviewedInvestmentUsage(selected).limit}. A full budget or occupied glove slot blocks a conflicting selection.</span>
                        {reviewedInvestmentUsage(selected).issues.map(issue=><span key={issue} className="block text-amber-300">{issue}</span>)}
                        <select value={selected.eidolonInvestedWeaponId??''} onChange={e=>onUpdateCharacter(setEidolonInvestment(selected,'weapon',e.target.value||undefined))} className="w-full mt-1 px-3 py-2 rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]">
                          <option value="">No confirmed weapon (legacy stats)</option>
                          {selected.weapons.filter(eligibleEidolonWeapon).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}
                        </select>
                        <span className="block mt-2">Or confirm worn and invested handwraps (always active in encounter)</span>
                        <select value={selected.eidolonInvestedHandwraps??''} onChange={e=>onUpdateCharacter(setEidolonInvestment(selected,'handwraps',e.target.value||undefined))} className="w-full mt-1 px-3 py-2 rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]">
                          <option value="">No confirmed handwraps</option>
                          {ownedEidolonHandwraps(selected).map(n=><option key={n} value={n}>{n}</option>)}
                        </select>
                      </label>}
                      {selected.weapons.map((w) => (
                        <div
                          key={w.id}
                          {...longPressProps(() =>
                            buildWeaponInspect(w, w.attackBonus, [`Base ${formatMod(w.attackBonus)}`])
                          )}
                          className="flex items-center justify-between gap-2 rounded-lg bg-[#11141B] border border-white/10 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-sm text-[#F3F4F6]">{w.name}</span>
                            <span className="text-[#9CA3AF] ml-2">
                              {w.group} · {w.isRanged ? `Range ${w.rangeIncrementFt == null ? "not recorded" : `${w.rangeIncrementFt} ft`}` : `Reach ${w.reachFt} ft`}
                              {w.reload > 0 ? ` · Reload ${w.reload}` : ''}
                            </span>
                            {(!!w.potency || !!w.striking || w.propertyRunes?.length > 0) && <div className="text-[11px] text-[#9CA3AF] mt-0.5">Runes: {[
                              !w.potency ? null : `Potency +${w.potency}`,
                              !w.striking ? null : `Striking tier ${w.striking}`,
                              ...(w.propertyRunes ?? []).map(r => r.name)
                            ].filter(Boolean).join(" · ")}</div>}
                            {w.requiresStance && <div className="text-[11px] text-[#E5B85C]">Requires stance: {w.requiresStance}</div>}
                            {w.requiresBeastkinHybrid && <div className="text-[11px] text-[#E5B85C]">Requires hybrid shape</div>}
                            {w.bestialRageAttack && <div className="text-[11px] text-[#E5B85C]">Animal Instinct rage Strike</div>}
                            {w.traits.length > 0 && (
                              <div className="text-[11px] text-[#9CA3AF] mt-0.5">{w.traits.join(' · ')}</div>
                            )}
                          </div>
                          <div className="shrink-0 text-right text-[#E5B85C] tabular-nums">
                            <span className="block font-mono text-base font-bold leading-tight">{formatMod(w.attackBonus)}</span>
                            <span className="block text-[11px]">{w.damageDice}d{w.damageDie}{w.damageBonus >= 0 ? `+${w.damageBonus}` : w.damageBonus} {w.damageType}</span>
                          </div>
                        </div>
                      ))}
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#B4BAC6] pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5 text-[#D4A24C]" /> Vision: <strong className="text-[#F3F4F6] capitalize">{selected.vision}</strong>
                        </span>
                        <span>Speed: <strong className="text-[#F3F4F6] tabular-nums">{selected.speedFt} ft</strong>{wornSpeed>0&&` (${selected.speedFt+wornSpeed} ft with worn items)`}</span>
                        {selected.shield && (
                          <span className="inline-flex items-center gap-1">
                            <Shield className="w-3.5 h-3.5 text-[#D4A24C]" /> {selected.shield.name} (+{selected.shield.acBonus} AC when raised, H{selected.shield.hardness}, {selected.shield.currentHp}/{selected.shield.maxHp} HP{selected.shield.currentHp <= (selected.shield.brokenThreshold ?? Math.floor(selected.shield.maxHp / 2)) ? ' · Broken' : ''})
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Passive worn equipment is explicitly confirmed; inventory alone is not activation. */}
                <details className="rounded border border-white/10 p-2 text-xs">
                  <summary className="cursor-pointer font-semibold text-[#E5B85C]">Passive worn equipment ({selected.wornItemRules?.length??0}) · {reviewedInvestmentUsage(selected).count}/{reviewedInvestmentUsage(selected).limit} reviewed investments</summary>
                  {selected.passiveItemBase!=='pathbuilder-skill-perception-v1'?<p className="mt-2 text-[#9CA3AF]">Existing statistic provenance is unknown. Reimport a verified Pathbuilder build before enabling item bonuses.</p>:<>
                    <p className="mt-2 text-[#9CA3AF]">Confirm worn and invested items from your owned inventory. Reviewed bonuses apply to skills, Perception, Speeds, and verified saving throws and AC in encounters. Conditional save rules require the actual effect's traits. Other item effects remain manual. Reconfirm investment each day.</p>
                    {ownedWornItemSources(selected).map(item=><label key={item.id} className="flex items-start gap-2 mt-2 p-1 rounded border border-white/5">
                      <input type="checkbox" checked={selected.wornItemRules?.some(x=>x.sourceId===item.id)??false} onChange={event=>{const result=setInventoryWornSource(selected,item.id,event.target.checked);if(result.ok){onUpdateCharacter(result.sheet);setWornNotice(null);}else setWornNotice(result.reason);}}/>
                      <span>{item.name} · {item.publication}{item.invested?' · Invested':''}<span className="block text-[#9CA3AF]">{describeWornItem(item).join(', ')}{item.unhandled?' · Other rules manual':''}</span></span>
                    </label>)}
                    {wornNotice&&<p role="alert" className="mt-2 text-amber-300">{wornNotice}</p>}
                    {!ownedWornItemSources(selected).length&&<p className="mt-2 text-[#9CA3AF]">No supported owned worn items found.</p>}
                    <p className="mt-2">Encounter Perception: {formatMod(resolveWornItemModifier(selected,'perception',selected.perception).total)}</p>
                    {selected.passiveSaveBase!=='pathbuilder-resilient-v1'&&<p className="mt-2 text-[#9CA3AF]">Save bonus provenance unknown; reimport a verified build with explicit armor rune data to enable worn save bonuses.</p>}
                  </>}
                </details>

                {/* Skills Grid */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowSkillsSection((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] hover:text-[#F3F4F6] mb-2"
                  >
                    <span className="flex items-center gap-1.5">
                      {showSkillsSection ? <ChevronDown className="w-3.5 h-3.5 text-[#D4A24C]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#D4A24C]" />}
                      <span>Skills &amp; Lores</span>
                    </span>
                    <span className="text-[11px] font-normal">{showSkillsSection ? 'Hide' : `${ALL_SKILLS.length} skills · ${selected.lores?.length ?? 0} lores`}</span>
                  </button>
                  {showSkillsSection && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                      {ALL_SKILLS.map((sk) => {
                        const entry = selected.skills[sk.key];
                        if (!entry) return <div key={sk.key} className="text-[#9CA3AF] px-2.5 py-1.5">{sk.label}: Not recorded</div>;
                        const displayed = resolveWornItemModifier(selected, sk.key, entry.modifier).total;
                        return (
                          <div
                            key={sk.key}
                            {...longPressProps(() => ({
                              title: `${sk.label} (${selected.name})`,
                              subtitle: `PF2e Skill · ${profRankLabel(entry.profRank)}`,
                              badge: formatMod(displayed),
                              accent: 'gold',
                              stats: [
                                { label: 'Sheet modifier', value: formatMod(displayed) },
                                { label: 'Stored modifier', value: formatMod(entry.modifier) },
                                { label: 'Proficiency', value: profRankLabel(entry.profRank) },
                              ],
                              sections: [
                                {
                                  heading: 'Skill Usage',
                                  body: `Used for ${sk.label} checks during Exploration, Influence, Chases, and Tactical Combat actions.`,
                                },
                              ],
                            }))}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#11141B] border border-white/5"
                          >
                            <span className={entry.profRank > 0 ? 'text-[#F3F4F6]' : 'text-[#6B7280]'}>
                              {sk.label}
                            </span>
                            <span className="font-mono tabular-nums text-[#E5B85C]">
                              {formatMod(displayed)}{' '}
                              <span className="text-[10px] text-[#9CA3AF]">{profRankLabel(entry.profRank)}</span>
                            </span>
                          </div>
                        );
                      })}
                      <RosterLores character={selected} />
                    </div>
                  )}
                </div>
                {/* Reference facts come after what the player rolls. */}
                <RosterCharacterFacts character={selected} />
              </div>
 );
}
