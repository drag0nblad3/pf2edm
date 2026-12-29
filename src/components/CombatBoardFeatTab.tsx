import {longshanksStepOptions} from '../lib/rules/integration/nativeBomb';
import {FanDancerFeintControls} from './FanDancerFeintControls';
import {SupportDot} from './SupportMark';
import {meddlingFuturesRequest} from '../lib/rules/integration/meddlingFutures';
import {WingBounceControls} from './WingBounceControls';
import {investigationCheckModifier} from '../lib/rules/integration/investigatorLead';
import {PairedWeaponControls} from './PairedWeaponControls';
import {BeastChargeControls} from './BeastChargeControls';
import {DefensiveAdvanceControls} from './DefensiveAdvanceControls';
import {PartingShotControls} from './PartingShotControls';
import {MoveActivityControls} from './MoveActivityControls';
import {ManeuverFlurryControls} from './ManeuverFlurryControls';
import {ScoutsChargeControls} from './ScoutsChargeControls';
import {UnderhandedAssaultControls} from './UnderhandedAssaultControls';
import {RevivalControls} from './RevivalControls';
import {MedicVisitControls} from './MedicVisitControls';
import {ExemplarSparkActions} from './ExemplarSparkActions';
import {TAUNT,tauntModes,guardianTauntRange} from '../lib/rules/integration/guardianActions';
import {tauntRequest} from '../lib/rules/integration/guardianTauntAction';
import {previewBasicAction} from '../lib/rules/integration/basicCombatActions';
import { AlchemistOracleActions } from './AlchemistOracleActions';
import { spendArchetypeItem } from '../lib/dailyResources';
import { ArchetypeItemCounters } from './ArchetypeItemCounters';
import { lookupTactic } from '../lib/pf2eRulesCompendium';
import { CombatActionFilter, PinButton } from './CombatActionFilter';
import {
  buildFeatInspect,
} from './InspectOverlay';
import { RelicPowerControls } from './RelicPowerControls';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardFeatTab({context}: {context:TacticalBoardViewContext}) {
  const { boardStrikeGeometry, combatantSnapshot, dispatchBoardTransaction, pilotSequence, inspect, longPressProps, setCombatants, actionTab, featQuery, setFeatQuery, activeCombatant, activeActionsRemaining, selectedTarget, pushLog, spendActions, handleQuickAlchemy, handleQuickBomber, handleVialHeal, handleImproviseAdmixture, handleNudgeTheScales, handleWhispersOfWeakness, handleClassFeat, activeFeats, pinnedSet, togglePin, visibleFeats } = context;
  if(!activeCombatant)return null;
  return (<>
                        {/* TAB: Class Feats */}
                        {actionTab === 'feats' && (
                          <div className="space-y-1.5">
                            <RelicPowerControls context={context}/>
                            <MedicVisitControls key={activeCombatant.id+':'+(selectedTarget?.id??'')} context={context}/>
                            <RevivalControls key={'revival:'+activeCombatant.id} context={context}/>
                            <ExemplarSparkActions context={context}/>
                            <BeastChargeControls key={'beast:'+activeCombatant.id+':'+(selectedTarget?.id??'')} context={context}/>
                            <DefensiveAdvanceControls key={'defensive-advance:'+activeCombatant.id} context={context}/>
                            <PartingShotControls key={'parting-shot:'+activeCombatant.id} context={context}/>
                            <MoveActivityControls context={context}/>
                            <ManeuverFlurryControls context={context}/>
                            <ScoutsChargeControls key={'scouts:'+activeCombatant.id+':'+(selectedTarget?.id??'')} context={context}/>
                            <UnderhandedAssaultControls key={'ua:'+activeCombatant.id+':'+(selectedTarget?.id??'')} context={context}/>
                            <FanDancerFeintControls key={'fan-feint:'+activeCombatant.id+':'+(selectedTarget?.id??'')} context={context}/>
                            <WingBounceControls key={'wing-bounce:'+activeCombatant.id+':'+(selectedTarget?.id??'')} context={context}/>
                            <PairedWeaponControls key={'paired-weapons:'+activeCombatant.id} context={context}/>
                            {activeFeats.some(ft=>ft.publishedFeatSourceId===TAUNT)&&<div className="rounded border border-white/15 p-2 space-y-1">
                              <div className="text-xs font-semibold">Taunt · 1 action</div>
                              <div className="text-[10px] text-[#9CA3AF]">{selectedTarget?'Target: '+selectedTarget.name:'Select an enemy within '+guardianTauntRange(activeCombatant)+' ft'}</div>
                              <div className="flex flex-wrap gap-1">{tauntModes.map(mode=>{
                                const geometry=boardStrikeGeometry(),request=selectedTarget?tauntRequest('preview:taunt:'+mode,activeCombatant.id,selectedTarget.id,mode):undefined;
                                const preview=request&&previewBasicAction(combatantSnapshot,request,geometry);
                                return <button key={mode} type="button" disabled={!request||!preview||preview.route!=='resolver'||!preview.result.allowed} className="rounded border border-white/20 px-2 py-2 text-xs capitalize disabled:opacity-40" onClick={()=>selectedTarget&&dispatchBoardTransaction(tauntRequest('board:taunt:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,mode),boardStrikeGeometry())}>{mode}</button>;
                              })}</div>
                            </div>}
                            {activeCombatant.investigationTargetId&&<div className="text-xs text-[#E5B85C]">Investigating: {context.storedCombatants.find(c=>c.id===activeCombatant.investigationTargetId)?.name??'Encounter target'} · +{activeCombatant.level>=9?2:1} investigation checks</div>}
                            <AlchemistOracleActions
                              assistant={context.nativeRegeneration?undefined:context.linkedCompanions.find(c=>c.labAssistant)}
                              actor={activeCombatant}
                              actionsRemaining={activeActionsRemaining}
                              hasTarget={Boolean(selectedTarget && !selectedTarget.defeated)}
                              onQuickAlchemy={handleQuickAlchemy}
                              onQuickBomber={handleQuickBomber}
                              onLongshanks={(choice,combine)=>{
                                const g=boardStrikeGeometry().strike;
                                if(!selectedTarget||!g)return;
                                const targetId=selectedTarget.id;
                                const steps=combine?longshanksStepOptions(combatantSnapshot.state,activeCombatant,selectedTarget,g):[];
                                const run=(step?:{x:number;y:number})=>{if(!context.tryNativeBomb({kind:'quick',choice,longshanks:{combine,...(step?{step}:{})}},targetId))pushLog({actorName:activeCombatant.name,side:'pc',action:'Longshanks Slam',detail:'Requires a supported bomb, adjacent larger foe and sufficient actions. No actions spent.'});};
                                if(steps.length)context.setBoardChoice({title:'Longshanks Slam — optional Step after the Strike',options:[{label:'No Step'},...steps.map(p=>({label:'Step to '+(p.x+1)+', '+(p.y+1),square:{x:p.x,y:p.y,group:'Longshanks Slam'}}))],onPick:i=>run(i?{x:steps[i-1].x,y:steps[i-1].y}:undefined)});
                                else run();
                              }}
                              onDrawBomb={itemId=>{if(selectedTarget&&!context.tryNativeBomb({kind:'draw',itemId},selectedTarget.id))pushLog({actorName:activeCombatant.name,side:'pc',action:'Quick Bomber',detail:'Draw and throw unavailable in this context; no actions spent.'});}}
                              onVialHeal={handleVialHeal}
                              onImproviseAdmixture={handleImproviseAdmixture}
                              onNudgeTheScales={handleNudgeTheScales}
                              onWhispersOfWeakness={handleWhispersOfWeakness}
                              onForetellHarm={context.handleForetellHarm}
                              onTranceOfCelerity={context.handleTranceOfCelerity}
                              onMeddlingFutures={()=>dispatchBoardTransaction(meddlingFuturesRequest('board:meddling-futures:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry())}
                            />
                            <ArchetypeItemCounters
                              daily={activeCombatant.daily}
                              onUse={(key, label) => {
                                setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, daily: spendArchetypeItem(c.daily, key) } : c)));
                                pushLog({ actorName: activeCombatant.name, side: 'pc', action: label, detail: `Used one of today's ${label.toLowerCase()}. Resolve its effect with Adjudicate.` });
                              }}
                            />
                            {(activeCombatant.daily?.preparedTactics ?? []).map((name) => {
                              const tactic = lookupTactic(name);
                              const cost = tactic && /^[123]$/.test(tactic.a) ? Number(tactic.a) : tactic?.a === 'f' ? 0 : 1;
                              return (
                                <div key={`tactic-${name}`} className="flex items-stretch gap-1">
                                  <button
                                    type="button"
                                    {...longPressProps(() => ({
                                      title: name,
                                      subtitle: `Tactic${tactic?.t.length ? ` · ${tactic.t.join(', ')}` : ''}`,
                                      badge: tactic ? (tactic.a === 'f' ? 'Free' : tactic.a === 'r' ? 'Reaction' : `${tactic.a}◆`) : undefined,
                                      accent: 'blue',
                                      sections: [{ heading: 'Rules', body: tactic?.d ?? 'Prepared tactic.' }],
                                    }))}
                                    disabled={activeActionsRemaining < cost}
                                    onClick={() => {
                                      if (cost > 0) spendActions(activeCombatant.id, cost);
                                      pushLog({
                                        actorName: activeCombatant.name,
                                        side: 'pc',
                                        action: `${name}${cost ? ` (${cost}◆)` : ''}`,
                                        detail: `Tactic signalled. ${(tactic?.d ?? '').slice(0, 220)}`,
                                      });
                                    }}
                                    className="flex-1 min-w-0 text-left px-2.5 py-2 min-h-[42px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-[#7C8CF0]/35 text-xs cursor-pointer disabled:opacity-40"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-[#F3F4F6] truncate"><SupportDot kind="tactic" name={name}/> {name}</span>
                                      <span className="font-mono text-[#9DB4FF] shrink-0">{tactic?.a ?? ''} · tactic</span>
                                    </div>
                                    <div className="text-[10px] text-[#9CA3AF] truncate mt-0.5">{tactic?.d ?? ''}</div>
                                  </button>
                                </div>
                              );
                            })}
                            {activeFeats.length > 5 && (
                              <CombatActionFilter
                                query={featQuery}
                                onChange={setFeatQuery}
                                actionKeys={['1', '2', '3', 'f']}
                                shown={visibleFeats.length}
                                total={activeFeats.length}
                                placeholder="Search feats & abilities"
                              />
                            )}
                            {activeFeats.length === 0 ? (
                              activeCombatant.daily?.vials || activeCombatant.daily?.archetypeItems?.length || activeCombatant.daily?.preparedTactics?.length ? null : <p className="text-xs text-[#9CA3AF]">
                                {context.impulses.length>0?'Your impulses are in the Spells tab.':'No active combat feats bound yet.'} Hold any action to inspect or use Adjudicate (gavel icon).
                              </p>
                            ) : visibleFeats.length === 0 ? (
                              <p className="text-xs text-[#9CA3AF]">No feats match these filters.</p>
                            ) : (
                              visibleFeats.map((ft) => (
                                <div key={ft.id} className="flex items-stretch gap-1">
                                  <button
                                    type="button"
                                    {...longPressProps(() => buildFeatInspect(ft))}
                                    onClick={() => handleClassFeat(ft)}
                                    className="flex-1 min-w-0 text-left px-2.5 py-2 min-h-[42px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-white/10 text-xs cursor-pointer"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-[#F3F4F6] truncate"><SupportDot kind="feat" name={ft.name}/> {ft.name}</span>
                                      <span className="font-mono text-[#E5B85C] shrink-0">{ft.combatActionKey==='devise_stratagem'&&selectedTarget&&investigationCheckModifier(activeCombatant,selectedTarget.id)?'Free':ft.actions}</span>
                                    </div>
                                    <div className="text-[10px] text-[#9CA3AF] truncate mt-0.5">{ft.summary}</div>
                                  </button>
                                  <PinButton pinned={pinnedSet.has(`feat:${ft.name}`)} onToggle={() => togglePin(`feat:${ft.name}`)} />
                                </div>
                              ))
                            )}
                          </div>
                        )}

  </>);
}
