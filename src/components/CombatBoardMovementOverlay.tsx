import {BoardActionConfirm} from './BoardActionConfirm';
import {Footprints} from 'lucide-react';
import {suddenChargeRequest} from '../lib/rules/integration/basicCombatActions';
import {suddenChargeStrikeChoices} from '../lib/rules/integration/suddenCharge';
import type {ThreatRange} from '../lib/rules/combat/threatRange';
import {shortNames} from '../lib/rules/combat/combatFeedback';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
export function CombatBoardMovementOverlay({context,threat}:{context:TacticalBoardViewContext;threat?:ThreatRange}){
 const {pendingSpellCast,moveMode,activeCombatant,chargeDraft,canDrawMovement,drawnPath,movementAim,movementPreview,movementDraft,routeDetails,clearMovementPreview,confirmMovementAim,setMoveMode,boardStrikeGeometry,storedCombatants,dispatchBoardTransaction,pilotSequence,setChargeDraft}=context;
 const names=shortNames(storedCombatants),destination=movementAim&&movementPreview?movementAim.x+','+movementAim.y:undefined;
 const reachedBy=destination&&threat?(threat.now.get(destination)??[]).map(id=>names.get(id)):undefined;
 return <>              {/* Active Movement Mode Strip */}
              {!pendingSpellCast && moveMode !== 'none' && activeCombatant && (
                <div className="pointer-events-auto rounded-lg bg-[#0F1E18]/94 backdrop-blur-md border border-[#62C38E]/65 px-2 py-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] shadow-lg">
                  <Footprints className="w-3.5 h-3.5 text-[#62C38E] shrink-0" />
                  <span className="text-[#D1FAE5] font-medium">
                    {moveMode==='sudden_charge'?(chargeDraft?.second?'Choose a melee Strike or finish without attacking.':chargeDraft?.first?'Choose second Stride destination.':'Choose first Stride destination.'):<span><strong className="capitalize">{moveMode.replace(/_/g, ' ')}</strong>{!movementPreview?' · Tap destination':''}</span>}
                  </span>
                  {!movementPreview&&canDrawMovement&&<span className="text-[10px] text-white/65">or draw from token</span>}
                  {routeDetails&&<><span className="font-mono font-semibold text-[#D1FAE5] whitespace-nowrap">{routeDetails.costFt}{routeDetails.budgetFt===undefined?'':' / '+routeDetails.budgetFt} ft</span>{routeDetails.budgetFt!==undefined&&routeDetails.budgetFt>0&&<span aria-label={routeDetails.costFt+' of '+routeDetails.budgetFt+' feet'} className="inline-block h-1 w-7 rounded-full bg-white/20 overflow-hidden"><span className="block h-full rounded-full bg-[#62C38E]" style={{width:Math.min(100,routeDetails.costFt/routeDetails.budgetFt*100)+'%'}}/></span>}{routeDetails.dropFt?<span className="text-[#FCA5A5]">↓ {routeDetails.dropFt} ft drop</span>:null}<details className="text-[10px] text-white/75"><summary>Details</summary><span>{routeDetails.distanceFt} ft traveled{routeDetails.extraFt>0?' · +'+routeDetails.extraFt+' ft terrain':''}{routeDetails.remainingFt===undefined?'':' · '+routeDetails.remainingFt+' ft left'}</span></details></>}
                  {reachedBy&&<span className={reachedBy.length?'text-[#FCA5A5]':'text-[#A7F3D0]'}>{reachedBy.length?'In reach of '+reachedBy.join(', '):'Out of melee reach'}</span>}
                  {(drawnPath||movementPreview)&&<button type="button" onClick={clearMovementPreview} className="min-h-[40px] px-1.5 rounded bg-white/10">Redraw</button>}
                  {movementDraft&&!(moveMode==='sudden_charge'&&chargeDraft?.second)&&<BoardActionConfirm draft={movementDraft} onConfirm={confirmMovementAim} verb={moveMode==='sudden_charge'?'Set waypoint':'Confirm movement'}/>}
                  <button
                    type="button"
                    onClick={() => setMoveMode('none')}
                    className="min-h-[40px] px-1.5 rounded bg-white/10 text-[10px] text-[#F3F4F6] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {!pendingSpellCast&&moveMode==='sudden_charge'&&activeCombatant&&chargeDraft?.actorId===activeCombatant.id&&chargeDraft.first&&chargeDraft.second&&(()=>{
                const selection={actorId:activeCombatant.id,first:chargeDraft.first,second:chargeDraft.second};
                const geometry=boardStrikeGeometry();
                const choices=suddenChargeStrikeChoices(storedCombatants,selection,geometry);
                const submit=(strike?:{targetId:string;weaponId:string})=>{
                  if(dispatchBoardTransaction(suddenChargeRequest('board:charge:'+(++pilotSequence.current),{...selection,strike}),geometry)){setChargeDraft(null);setMoveMode('none');}
                };
                return <div className="pointer-events-auto max-w-[440px] rounded-lg border border-[#62C38E]/65 bg-[#0F1E18]/95 p-2 flex flex-wrap gap-1 text-xs">
                  {choices.map(choice=><button key={choice.targetId+':'+choice.weaponId} className="border border-white/20 rounded px-2 py-2" type="button" onClick={()=>submit(choice)}>{choice.weaponName} → {choice.targetName}</button>)}
                  <button type="button" className="border border-white/20 rounded px-2 py-2" onClick={()=>submit()}>Finish without Strike</button>
                </div>;
              })()}

</>;
}
