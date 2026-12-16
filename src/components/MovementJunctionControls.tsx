import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {airJunctionDestinations,waterJunctionPaths,type MovementJunctionChoice} from '../lib/rules/integration/kineticistMovementJunctions';
import {availableBlastJunction,ownsCriticalBlastJunction} from '../lib/rules/integration/kineticistJunctions';
import type {CriticalBlastChoice} from '../lib/rules/integration/nativeElementalBlast';
import {blastElements,blastDamageTypes} from '../lib/playerRules';
export function MovementJunctionControls({context}:{context:TacticalBoardViewContext}){
 const [mode,setMode]=useState<'step'|'stride'>('step'),[timing,setTiming]=useState<'before'|'after'>('after'),[destination,setDestination]=useState('');
 const [critical,setCritical]=useState<'default'|CriticalBlastChoice>('default');
 const {activeCombatant:a,blastChoice,storedCombatants:state,boardStrikeGeometry,encounter,round,canPay,castElementalBlast}=context;
 if(!a||blastChoice?.actorId!==a.id||blastChoice.channel||!blastChoice.targetId)return null;
 const target=state.find(c=>c.id===blastChoice.targetId&&!c.defeated),g=boardStrikeGeometry().strike;
 if(!target||!g)return null;
 const clock={encounterId:encounter.id,round};
 const element=(['air','water'] as const).find(e=>availableBlastJunction(a,e,blastElements[e].types[0],2,clock,undefined,e)===e);
 if(!element)return null;
 const keys=element==='air'?airJunctionDestinations(state,a,mode,timing,g).map(p=>p.x+','+p.y):[...waterJunctionPaths(state,target,g).keys()];
 const ownsCritical=ownsCriticalBlastJunction(a,element);
 const selectedCritical=ownsCritical&&critical!=='default'&&(element==='air'||critical==='skip')?critical:undefined;
 const ready=keys.includes(destination)&&canPay(a,2);
 const execute=(damageType:string,attackMode:'melee'|'ranged')=>{
  if(!ready)return;
  const [x,y]=destination.split(',').map(Number);
  const choice:MovementJunctionChoice=element==='air'?{kind:'air',mode,timing,destination:{x,y}}:{kind:'water',destination:{x,y}};
  castElementalBlast(element,damageType,attackMode,2,undefined,choice,selectedCritical);
 };
 return <div className="rounded border border-white/15 p-2 space-y-1 text-xs">
  <div className="font-semibold">{element==='air'?'Air':'Water'} impulse junction · 2 actions</div>
  {element==='air'?<div className="flex gap-1">
    <select aria-label="Air movement type" className="bg-black/30" value={mode} onChange={e=>{setMode(e.target.value==='stride'?'stride':'step');setDestination('');}}><option value="step">Step</option><option value="stride">Half-Speed Stride</option></select>
    <select aria-label="Air movement timing" className="bg-black/30" value={timing} onChange={e=>{setTiming(e.target.value==='before'?'before':'after');setDestination('');}}><option value="before">Before Blast</option><option value="after">After Blast</option></select>
  </div>:<div>Move the target after a successful Blast.</div>}
  {ownsCritical&&<select aria-label="Critical junction with movement" className="w-full bg-black/30" value={selectedCritical??'default'} onChange={e=>setCritical(e.target.value as 'default'|CriticalBlastChoice)}><option value="default">Apply critical junction normally</option><option value="skip">Decline critical junction</option>{element==='air'&&<option value="push-5">Push 5 feet on critical hit</option>}</select>}
  <select aria-label="Junction destination" className="w-full bg-black/30" value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choose destination</option>{keys.map(k=><option key={k} value={k}>Square {k}</option>)}</select>
  <div className="flex flex-wrap gap-1">{blastDamageTypes(a,element).flatMap(type=>(['melee','ranged'] as const).map(m=><button key={type+m} type="button" disabled={!ready} className="px-2 min-h-[44px] rounded border border-white/20 disabled:opacity-40" onClick={()=>execute(type,m)}>{type} {m} + junction</button>))}</div>
 </div>;
}
