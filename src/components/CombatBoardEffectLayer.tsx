import {useMemo} from 'react';
import type {BoardEffectArea} from '../lib/rules/integration/boardEffectPreview';
import {mapAreaGeometry} from '../lib/rules/integration/mapOverlayGeometry';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

/** Use a single shared area projection for map rendering and inspection.
 * Precompute path geometry independent of zoom; no per-cell React elements. */
export function CombatBoardEffectLayer({context,areas}:{context:TacticalBoardViewContext;areas:readonly BoardEffectArea[]}){
 const {encounter,tilePx}=context;
 const geometry=useMemo(()=>areas.map(area=>({area,...mapAreaGeometry(area.cells)})),[areas]);
 return <svg aria-hidden="true" className="absolute inset-0 z-[8] pointer-events-none" width={encounter.gridWidth*tilePx} height={encounter.gridHeight*tilePx}>
   {geometry.map(({area,boundary,fill})=>{
     const focused=context.mapLayerMode==='rules_high'||area.kind==='aura'&&(area.id.startsWith((context.activeCombatant?.id??'')+':')||area.id.startsWith((context.selectedTarget?.id??'')+':'));
     const detailed=focused&&!context.mapPresentation.aiming;
     const color=area.kind==='aura'?'#C4B5FD':'#818CF8';
     return <g key={area.id}>
       <g transform={'scale('+tilePx+')'}>
         {detailed&&<path d={fill} fill={color} opacity=".065"/>}
         <path d={boundary} vectorEffect="non-scaling-stroke" stroke={color} strokeWidth="1.5" strokeDasharray="4 3" fill="none" opacity={context.mapPresentation.aiming?.35:focused?.8:.45}/>
       </g>
       {detailed&&context.mapLayerMode==='rules_high'&&tilePx>=26&&<text x={(area.origin.x+.5)*tilePx} y={Math.max(11,area.origin.y*tilePx-4)} textAnchor="middle" fill={color} fontWeight="600" fontSize={Math.max(9,tilePx*.24)} stroke="#11141B" strokeWidth="3" paintOrder="stroke">{area.label} {area.radiusFt} ft{area.duration?' · '+area.duration:''}</text>}
     </g>;
   })}
 </svg>;
}
