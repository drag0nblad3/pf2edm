import {applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {commanderTrainingSpeed,MOUNTAINEERING_TRAINING} from '../lib/rules/integration/commanderTacticAuthority';
import {GunslingerOpeningMovement} from './GunslingerOpeningMovement';
import {BurrowControls} from './BurrowControls';
import {TapIntoBloodControls} from './TapIntoBloodControls';
import {waterFootprint} from '../lib/rules/combat/waterMovement';
import {constructClimbSpeed} from '../lib/rules/integration/constructCompanion';
import {autonomousConstructAction} from '../lib/rules/integration/constructCompanion';
import {isPrototypeConstruct} from '../lib/rules/integration/constructCompanion';
import {reviewedSwimSpeed} from '../lib/rules/combat/waterMovement';
import {ancestryFlight} from '../lib/rules/combat/ancestryFlight';
import {roundUseIssue} from '../lib/rules/integration/abilityResources';
import {reviewedFlySpeed} from '../lib/rules/combat/reachability';
import {BOUNCE_BOOST,bounceBoost,quickJumpAvailable,horizontalLeapDistance} from '../lib/rules/combat/jumping';
import {canBounceBoost,l4ClassFeatRequest} from '../lib/rules/integration/l4ClassFeatActions';
import {
  hasCondition,
} from '../lib/combatEngine';
import { assuranceResult } from '../lib/rules/exploration/medicineFeats';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardMovementTab({context}: {context:TacticalBoardViewContext}) {
  const { longPressProps, setCombatants, moveMode, setMoveModeRaw, moveAssurance, setMoveAssurance, setMoveMode, actionTab, activeCombatant, activeActionsRemaining, canPay, pushLog, canStand, standFree, stand, spendActions, movementActions,tileMap } = context;
  if(!activeCombatant)return null;
  const burst=ancestryFlight(activeCombatant);
  const canFly=reviewedFlySpeed(activeCombatant,context.inspectionNowSeconds)!==undefined&&
    (!burst||!roundUseIssue(activeCombatant,burst.key,{encounterId:context.encounter.id,round:context.round}));
  const canWalk=activeCombatant.companionKind==="familiar"||!!burst||!canFly||activeCombatant.speedFt>0||isPrototypeConstruct(activeCombatant);
  return (<>
                        {/* TAB: Movement */}
                        {actionTab === 'move' && (
                          <div className="grid grid-cols-3 sm:grid-cols-2 gap-1.5">
                            <GunslingerOpeningMovement context={context}/>
                            <TapIntoBloodControls context={context}/>
                            <BurrowControls context={context}/>
                            {movementActions.filter(m=>!autonomousConstructAction(activeCombatant)||m.mode==='stride').filter(m=>hasCondition(activeCombatant,'Prone')?m.mode==='crawl':m.mode!=='crawl'&&(m.mode!=='quick_jump'||quickJumpAvailable(activeCombatant))&&(m.mode!=='leap'||horizontalLeapDistance(activeCombatant,context.inspectionNowSeconds)>0)&&(m.mode!=='swim'||waterFootprint(activeCombatant,tileMap)&&(!isPrototypeConstruct(activeCombatant)||reviewedSwimSpeed(activeCombatant)!==undefined))&&(m.mode==='fly'?canFly:canWalk)).map((m) => (
                              <button
                                key={m.mode}
                                type="button"
                                {...longPressProps(() => ({
                                  title: `${m.label} (${m.mode==='long_jump'?2:1}◆)`,
                                  subtitle: 'Movement Action',
                                  badge: m.shortDesc,
                                  accent: 'green',
                                  sections: [{ heading: 'PF2e Movement Rule', body: m.rules }],
                                }))}
                                disabled={!canPay(activeCombatant,m.mode==='long_jump'?2:1,m.mode)}
                                onClick={() => setMoveMode(moveMode === m.mode&&!moveAssurance ? 'none' : m.mode)}
                                className={`px-2 py-2 min-h-[44px] rounded-lg text-left border text-xs cursor-pointer ${
                                  moveMode === m.mode&&!moveAssurance
                                    ? 'bg-[#62C38E]/20 border-[#62C38E] text-[#F3F4F6]'
                                    : 'bg-[#11141B] border-white/10 text-[#F3F4F6]'
                                }`}
                              >
                                <div className="font-semibold leading-tight truncate">{m.label}</div>
                                <div className="text-[10px] text-[#9CA3AF] truncate">{m.shortDesc}</div>
                              </button>
                            ))}
                            {!hasCondition(activeCombatant,'Prone')&&(['climb','tumble','quick_jump','sneak'] as const).map(mode=>{
                              const skill=mode==='tumble'?'acrobatics':mode==='sneak'?'stealth':'athletics';
                              if(mode==='quick_jump'&&!quickJumpAvailable(activeCombatant)||mode==='climb'&&(constructClimbSpeed(activeCombatant)!==undefined||commanderTrainingSpeed(activeCombatant,MOUNTAINEERING_TRAINING)!==undefined))return null;
                              const fixed=assuranceResult(activeCombatant,skill,activeCombatant.level,activeCombatant.skillRanks?.[skill]??0);
                              if(fixed===undefined)return null;
                              const chosen=moveAssurance?.actorId===activeCombatant.id&&moveAssurance.mode===mode&&moveMode===mode;
                              return <button key={'assurance-'+mode} type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>{if(chosen){setMoveMode('none');return;}setMoveModeRaw(mode);setMoveAssurance({actorId:activeCombatant.id,mode});}} className={`px-2 py-2 min-h-[44px] rounded-lg text-left border text-xs disabled:opacity-40 ${chosen?'bg-[#62C38E]/20 border-[#62C38E]':'bg-[#D4A24C]/10 border-[#D4A24C]/50'}`}><div className="font-semibold">{mode==='climb'?'Climb':mode==='tumble'?'Tumble':mode==='sneak'?'Sneak':'Quick Jump'} Assurance</div><div className="text-[10px] text-[#E5B85C]">{skill} · {fixed}</div></button>;
                            })}
                            {!hasCondition(activeCombatant,'Prone')&&activeCombatant.side==='pc'&&context.combatantSnapshot.state.filter(ally=>canBounceBoost(ally,activeCombatant)).map(ally=><button key={'bounce-'+ally.id} type="button" onClick={()=>context.dispatchBoardTransaction(l4ClassFeatRequest('board:bounce:'+(++context.pilotSequence.current),ally.id,BOUNCE_BOOST,[activeCombatant.id]),context.boardStrikeGeometry())} className="px-2 py-2 min-h-[44px] rounded-lg text-left border text-xs bg-[#D4A24C]/10 border-[#D4A24C]/50 text-[#F3F4F6]">
                              <div className="font-semibold leading-tight">Bounce Boost</div>
                              <div className="text-[10px] text-[#9CA3AF]">{ally.name}’s reaction, before you jump</div>
                            </button>)}
                            {bounceBoost(activeCombatant)>0&&<div className="px-2 py-2 min-h-[44px] rounded-lg border border-[#62C38E]/50 text-[11px] text-[#F3F4F6]">Bounce Boost ready: +{bounceBoost(activeCombatant)} to your next Long Jump, 5 feet farther</div>}
                            {hasCondition(activeCombatant, 'Prone') ? (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: standFree?'Kip Up (free)':'Stand Up (1◆)',
                                  subtitle: 'Move Action',
                                  accent: 'gold',
                                  sections: [{ heading: 'PF2e Rule', body: standFree?'Stand as a free action without triggering reactions. The normal standing-space restriction still applies.':'Remove Prone if your space is not occupied by another non-Tiny creature. Crawl or Shove to clear your space first. Triggers Reactive Strike from foes within reach.' }],
                                }))}
                                disabled={!canStand}
                                onClick={stand}
                                className="px-2 py-2 min-h-[44px] rounded-lg bg-[#D4A24C]/20 border border-[#D4A24C]/50 text-xs font-semibold text-[#E5B85C] cursor-pointer"
                              >
                                {standFree?'Kip Up (free)':'Stand (1◆)'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: 'Take Cover (1◆)',
                                  subtitle: 'Defensive Action',
                                  badge: '+2/+4 AC',
                                  accent: 'blue',
                                  sections: [{ heading: 'PF2e Rule', body: 'Take Cover raises standard cover to greater cover (+4 circumstance to AC, Reflex and Stealth), or gives +2 when you have no cover (or +4 against ranged attacks while prone). Lasts until you move, attack, become unconscious, or end it.' }],
                                }))}
                                disabled={activeActionsRemaining < 1||!canPay(activeCombatant,1)}
                                onClick={() => {
                                  spendActions(activeCombatant.id, 1);
                                  setCombatants((prev) =>
                                    prev.map((c) =>
                                      c.id === activeCombatant.id
                                        ? applyCombatConditionGrants(c,[{name:'Taking Cover'}])
                                        : c
                                    )
                                  );
                                  pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Take Cover (1◆)', detail: 'Taking Cover: +4 behind standard cover (or prone vs ranged), otherwise +2.' });
                                }}
                                className="px-2 py-2 min-h-[44px] rounded-lg bg-[#11141B] border border-white/10 text-left text-xs text-[#F3F4F6] cursor-pointer"
                              >
                                <div className="font-semibold leading-tight truncate">Cover</div>
                                <div className="text-[10px] text-[#9CA3AF]">+2/+4 AC</div>
                              </button>
                            )}
                          </div>
                        )}

  </>);
}
