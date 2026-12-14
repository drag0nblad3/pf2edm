import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {planWingBounce,wingBounceLandings,wingBounceRequest,type WingBounceSelection} from '../lib/rules/integration/wingBounce';
import {projectGroundMove} from '../lib/rules/integration/groundMovement';
import {previewBasicAction} from '../lib/rules/integration/basicCombatActions';

type Point=WingBounceSelection['first'];
const pointKey=(p:Point)=>p.x+','+p.y;
const modeLabel=(mode:Point['mode'])=>mode==='leap'?'Leap':'Fly';
export function WingBounceControls({context}:{context:TacticalBoardViewContext}){
 const [firstMode,setFirstMode]=useState<Point['mode']>('leap');
 const [firstKey,setFirstKey]=useState('');
 const [trip,setTrip]=useState(false);
 const [secondMode,setSecondMode]=useState<Point['mode']>('leap');
 const [secondKey,setSecondKey]=useState('');
 const {activeCombatant:a,selectedTarget:t,storedCombatants:state,combatantSnapshot,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 if(!a||!ownedArchetypeGrant(a,'wingBounce'))return null;
 const g=boardStrikeGeometry(),targetId=trip&&t&&t.side!==a.side&&!t.defeated?t.id:undefined;
 const firstFly=wingBounceLandings(state,a.id,'fly',g);
 const firstChoices=(firstMode==='fly'?firstFly:wingBounceLandings(state,a.id,'leap',g)).filter(first=>!trip||!!targetId&&!!planWingBounce(state,{actorId:a.id,targetId,first},g));
 const first=firstChoices.find(p=>pointKey(p)===firstKey);
 const base=first?{actorId:a.id,targetId,first}:undefined;
 const firstPlan=base&&planWingBounce(state,base,g);
 const projected=firstPlan?projectGroundMove(state,a.id,firstPlan,g):undefined;
 const secondFly=projected&&targetId?wingBounceLandings(projected,a.id,'fly',g):[];
 const secondChoices=projected&&targetId&&base?(secondMode==='fly'?secondFly:wingBounceLandings(projected,a.id,'leap',g)).filter(second=>!!planWingBounce(state,{...base,second},g)):[];
 const second=secondChoices.find(p=>pointKey(p)===secondKey);
 const selection=base&&(!secondKey||second)?{...base,...(second?{second}:{})}:undefined;
 const preview=selection&&previewBasicAction(combatantSnapshot,wingBounceRequest('preview:wing-bounce',selection),g);
 const allowed=!!selection&&canPay(a,2)&&(!trip||!!targetId)&&preview?.route==='resolver'&&preview.result.allowed;
 const resetLanding=()=>{setFirstKey('');setSecondKey('');};
 return <div className="rounded border border-white/15 p-2 space-y-1.5">
  <div className="text-xs font-semibold">Wing Bounce · 2 actions</div>
  <label className="flex items-center gap-2 text-xs min-h-[38px]"><input type="checkbox" checked={trip} onChange={e=>{setTrip(e.target.checked);resetLanding();}}/> Attempt Trip {t&&t.side!==a.side&&!t.defeated?'against '+t.name:'(select an enemy)'}</label>
  <label className="block text-[10px] text-[#9CA3AF]">Initial movement
   <select className="w-full bg-black/30 text-xs min-h-[38px]" value={firstMode} onChange={e=>{setFirstMode(e.target.value==='fly'?'fly':'leap');resetLanding();}}><option value="leap">Leap</option><option value="fly" disabled={!firstFly.length}>Fly</option></select>
  </label>
  <select aria-label="Initial landing" className="w-full bg-black/30 text-xs min-h-[38px]" value={firstKey} onChange={e=>{setFirstKey(e.target.value);setSecondKey('');}}><option value="">Choose landing</option>{firstChoices.map(p=><option key={pointKey(p)} value={pointKey(p)}>Square {pointKey(p)}</option>)}</select>
  {!firstChoices.length&&<div className="text-[10px] text-[#9CA3AF]">No supported landing for the current choices.</div>}
  {trip&&first&&<><label className="block text-[10px] text-[#9CA3AF]">Follow-up movement (only if Trip knocks the enemy prone)
    <select className="w-full bg-black/30 text-xs min-h-[38px]" value={secondMode} onChange={e=>{setSecondMode(e.target.value==='fly'?'fly':'leap');setSecondKey('');}}><option value="leap">Leap</option><option value="fly" disabled={!secondFly.length}>Fly</option></select></label>
   <select aria-label="Optional follow-up landing" className="w-full bg-black/30 text-xs min-h-[38px]" value={secondKey} onChange={e=>setSecondKey(e.target.value)}><option value="">No follow-up movement</option>{secondChoices.map(p=><option key={pointKey(p)} value={pointKey(p)}>Square {pointKey(p)}</option>)}</select></>}
  <button type="button" className="w-full min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40" disabled={!allowed} onClick={()=>{if(!selection||!allowed)return;if(dispatchBoardTransaction(wingBounceRequest('board:wing-bounce:'+(++pilotSequence.current),selection),g))resetLanding();}}>{modeLabel(firstMode)}{trip?', Trip':''}{second?', then '+modeLabel(secondMode):''}</button>
 </div>;
}
