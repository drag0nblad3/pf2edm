import {
  degreeColorClass,
} from '../lib/pf2eRules';
import { DM_DIM_TEXT_CLASS, DmTag } from '../lib/dmMode';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardLogTab({context}: {context:TacticalBoardViewContext}) {
  const { dmMode, round, actionTab, logs } = context;
  return (<>
                        {/* TAB: Integrated Combat Log */}
                        {actionTab === 'log' && (
                          <div className="space-y-1.5">
                            {logs.map((l) => (
                              <div key={l.id} className="text-[11px] leading-snug border-b border-white/5 pb-1">
                                <span className="text-[#6B7280] font-mono">R{l.round}</span>{' '}
                                <strong className={l.side === 'pc' ? 'text-[#62C38E]' : l.side === 'enemy' ? 'text-[#E26A66]' : 'text-[#E5B85C]'}>
                                  {l.actorName}
                                </strong>{' '}
                                {l.isBark ? (
                                  <>
                                    <span className="text-[#94A3B8]">
                                      {l.action}
                                    </span>{' '}
                                    <span className={l.barkUnderstood ? 'text-[#F1F5F9]' : 'text-[#CBD5E1] italic'}>
                                      {l.detail}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span className="text-[#9CA3AF]">[{l.action}]</span>{' '}
                                    <span className={l.isSecret ? 'text-[#E5B85C] italic' : l.degree ? degreeColorClass(l.degree) : 'text-[#D1D5DB]'}>
                                      {l.detail}
                                    </span>
                                  </>
                                )}
                                {dmMode && l.gmDetail && (
                                  <span className={`block mt-0.5 ${DM_DIM_TEXT_CLASS}`}>
                                    <DmTag /> {l.gmDetail}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
  </>);
}
