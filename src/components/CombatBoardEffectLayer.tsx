import {useMemo} from 'react';
import {buildBoardEffectAreas} from '../lib/rules/integration/boardEffectPreview';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

/** Auras and darkness read from live effect state. No duplicate lifecycle clock. */
export function CombatBoardEffectLayer({context}:{context:TacticalBoardViewContext}){
 const {encounter,tileMap,storedCombatants,darknessZones,dmMode,tilePx}=context;
 const areas=useMemo(()=>buildBoardEffectAreas(storedCombatants,encounter,tileMap,darknessZones,dmMode),[storedCombatants,encounter,tileMap,darknessZones,dmMode]);
 return <svg aria-hidden="true" className="absolute inset-0 z-[8] pointer-events-none" width={encounter.gridWidth*tilePx} height={encounter.gridHeight*tilePx}>
   {areas.map(area=>{
     const focused=context.mapLayerMode==='rules_high'||area.kind==='aura'&&(area.id.startsWith((context.activeCombatant?.id??'')+':')||area.id.startsWith((context.selectedTarget?.id??'')+':'));
     const detailed=focused&&!context.mapPresentation.aiming;
     const color=area.kind==='aura'?'#C4B5FD':'#818CF8';
     const cells=new Set(area.cells);
     const boundary:string[]=[];
     for(const key of area.cells){
       const [x,y]=key.split(',').map(Number),a=x*tilePx,b=y*tilePx,t=tilePx;
       if(!cells.has((x-1)+','+y))boundary.push('M'+a+' '+b+'v'+t);
       if(!cells.has((x+1)+','+y))boundary.push('M'+(a+t)+' '+b+'v'+t);
       if(!cells.has(x+','+(y-1)))boundary.push('M'+a+' '+b+'h'+t);
       if(!cells.has(x+','+(y+1)))boundary.push('M'+a+' '+(b+t)+'h'+t);
     }
     return <g key={area.id}>
       {detailed&&area.cells.map(k=>{const [x,y]=k.split(',').map(Number);return <rect key={k} x={x*tilePx} y={y*tilePx} width={tilePx} height={tilePx} fill={color} opacity=".065"/>;})}
       <path d={boundary.join(' ')} stroke={color} strokeWidth="1.7" strokeDasharray="5 3" fill="none" opacity={context.mapPresentation.aiming?.35:focused?.8:.45}/>
       {detailed&&tilePx>=26&&<text x={(area.origin.x+.5)*tilePx} y={Math.max(11,area.origin.y*tilePx-4)} textAnchor="middle" fill={color} fontWeight="600" fontSize={Math.max(9,tilePx*.24)} stroke="#11141B" strokeWidth="3" paintOrder="stroke">{area.label} {area.radiusFt} ft{area.duration?' · '+area.duration:''}</text>}
     </g>;
   })}
 </svg>;
}
