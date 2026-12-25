import type {Combatant} from '../types/pf2e';
import type {BoardChoice} from './useTacticalBoardPresentationState';
import {occupiesSquare} from '../lib/rules/combat/gridGeometry';
import {visiblePlanningTarget} from '../lib/rules/integration/boardActionPlanning';

/** Options that are squares, drawn as a small map per kind of move instead of a long list. */
export function BoardChoiceSquares({choice,viewer,combatants,onPick}:{choice:BoardChoice;viewer:Combatant|undefined;combatants:readonly Combatant[];onPick:(index:number)=>void}){
  const placed=choice.options.flatMap((o,index)=>o.square?[{...o.square,index,label:o.label}]:[]);
  if(!placed.length)return null;
  const shown=combatants.filter(c=>!c.defeated&&(!viewer||c.side===viewer.side||visiblePlanningTarget(viewer,c)));
  return <>{[...new Set(placed.map(p=>p.group))].map(group=>{
    const squares=placed.filter(p=>p.group===group),xs=squares.map(p=>p.x),ys=squares.map(p=>p.y);
    const left=Math.min(...xs),top=Math.min(...ys),width=Math.max(...xs)-left+1,height=Math.max(...ys)-top+1;
    return <div key={group} role="group" aria-label={group}>
      <p className="text-xs text-[#D1D5DB] mb-1">{group}: tap a square</p>
      <div className="grid gap-px mx-auto" style={{gridTemplateColumns:`repeat(${width},minmax(0,1fr))`,maxWidth:width*40}}>
        {Array.from({length:width*height},(_,i)=>{
          const x=left+i%width,y=top+Math.floor(i/width),here=squares.find(p=>p.x===x&&p.y===y),creature=shown.find(c=>occupiesSquare(c,x,y));
          return here?<button key={i} type="button" aria-label={here.label} title={here.label} className="aspect-square rounded-sm border border-[#62C38E]/60 bg-[#62C38E]/20 hover:bg-[#62C38E]/50" onClick={()=>onPick(here.index)}/>
            :<span key={i} title={creature?.name} className={`aspect-square rounded-sm flex items-center justify-center text-[10px] font-bold ${creature?(creature.side==='enemy'?'bg-[#C65D4E]/50 text-white':'bg-[#D4A24C]/50 text-white'):'bg-[#11141B]'}`}>{creature?.name.slice(0,2)}</span>;
        })}
      </div>
    </div>;
  })}</>;
}
