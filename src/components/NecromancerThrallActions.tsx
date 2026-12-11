import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {CREATE_THRALL,thrallProfile,liveThrallSnapshot,type ThrallPlacement} from '../lib/rules/integration/thrallLifecycle';
import {COMMAND_THRALL,nativeThrallAvailable,thrallActionRequest,thrallStrideOptions} from '../lib/rules/integration/thrallCommands';
import {creatureDistanceFt,footprintsOverlap,footprintFits,getTileElevationFt} from '../lib/rules/combat/gridGeometry';
import {checkCreatureLine} from '../lib/rules/combat/visibility';

export function NecromancerThrallActions({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,storedCombatants,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 const [first,setFirst]=useState(''),[second,setSecond]=useState(''),[third,setThird]=useState(''),[size,setSize]=useState<'Small'|'Medium'>('Medium'),[thrallId,setThrallId]=useState(''),[destination,setDestination]=useState('');
 if(!a||!thrallProfile(a))return null;
 const g=boardStrikeGeometry(),snapshot=liveThrallSnapshot(storedCombatants);
 const squares:{key:string;x:number;y:number}[]=[];
 for(let y=Math.max(0,a.y-7);y<Math.min(g.encounter.gridHeight,a.y+8);y++)for(let x=Math.max(0,a.x-7);x<Math.min(g.encounter.gridWidth,a.x+8);x++){
  const p={x,y,size,zFt:getTileElevationFt(x,y,g.tileMap)};
  if(footprintFits(p,g.encounter,g.tileMap)&&creatureDistanceFt(a,p)<=30&&!checkCreatureLine(a,p,g.tileMap,30).blocked&&![...storedCombatants.filter(c=>!c.defeated),...snapshot.thralls].some(t=>footprintsOverlap(t,p)))squares.push({key:x+','+y,x,y});
 }
 const placements=[first,second,third].flatMap(key=>{const p=squares.find(s=>s.key===key);return p?[{x:p.x,y:p.y,size}]:[];}) as ThrallPlacement[];
 const chosen=a.thralls?.find(t=>t.id===thrallId)??a.thralls?.[0];
 const routes=chosen?thrallStrideOptions(storedCombatants,a.id,chosen.id,g):[];
 const route=routes.find(p=>p.x+','+p.y===destination);
 const run=(id:string,choice:Parameters<typeof thrallActionRequest>[3])=>dispatchBoardTransaction(thrallActionRequest('board:thrall:'+(++pilotSequence.current),a.id,id,choice),boardStrikeGeometry());
 const select=(label:string,value:string,change:(v:string)=>void)=><label className="block">{label}<select className="block w-full bg-[#11141B] border rounded p-1" value={value} onChange={e=>change(e.target.value)}><option value="">Choose square</option>{squares.map(p=><option key={p.key} value={p.key}>{p.x+1}, {p.y+1}</option>)}</select></label>;
 return <div className="rounded border border-violet-400/50 p-2 space-y-2 text-xs">
  <p className="font-semibold">Create Thrall (1◆)</p>
  <label>Size <select value={size} onChange={e=>setSize(e.target.value as 'Small'|'Medium')} className="bg-[#11141B] border rounded"><option>Small</option><option>Medium</option></select></label>
  {select('Thrall 1',first,setFirst)}{select('Thrall 2',second,setSecond)}{select('Optional Puppeteer extra',third,setThird)}
  <button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!first||!second||!canPay(a,1)||!nativeThrallAvailable(storedCombatants,a.id,CREATE_THRALL,{placements},g)} onClick={()=>run(CREATE_THRALL,{placements})}>Create thralls</button>
  <p className="font-semibold">Command a Thrall · Stride (1◆)</p>
  {chosen?<><select aria-label="Thrall" className="block w-full bg-[#11141B] border rounded p-1" value={chosen.id} onChange={e=>{setThrallId(e.target.value);setDestination('');}}>{a.thralls!.map((t,i)=><option key={t.id} value={t.id}>T{i+1}: {t.x+1}, {t.y+1} · {t.duration.remaining} rounds</option>)}</select>
  <select aria-label="Stride destination" className="block w-full bg-[#11141B] border rounded p-1" value={route?destination:''} onChange={e=>setDestination(e.target.value)}><option value="">Choose destination</option>{routes.map(p=><option key={p.x+','+p.y} value={p.x+','+p.y}>{p.x+1}, {p.y+1}</option>)}</select>
  <button type="button" className="border rounded p-2 disabled:opacity-40" disabled={!route||!canPay(a,1)} onClick={()=>route&&run(COMMAND_THRALL,{thrallId:chosen.id,destination:route})}>Command Stride</button></>:<p>No active thralls.</p>}
  <p>Other commands, enemy targeting and destruction effects requiring a choice remain manual.</p>
 </div>;
}
