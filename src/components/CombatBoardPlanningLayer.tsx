import {movementMotions} from '../lib/rules/integration/movementPresentation';
import {useMemo} from 'react';
import {mapAreaGeometry} from '../lib/rules/integration/mapOverlayGeometry';
import {checkCreatureLine} from '../lib/rules/combat/visibility';
import {visiblePlanningTarget} from '../lib/rules/integration/boardActionPlanning';
import type {ThreatRange} from '../lib/rules/combat/threatRange';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {footprintWidth} from '../lib/rules/combat/gridGeometry';

/** Non-interactive geometry overlay. Grid and token layers retain gestures. */
export function CombatBoardPlanningLayer({context,showSight,threat}:{context:TacticalBoardViewContext;showSight:boolean;threat?:ThreatRange}){
 const {encounter,tilePx,activeCombatant,movementAim,movementPreview,drawnPath,routeDetails,spellDraft,abilityDraft,combatants,selectedTarget,tileMap,spellTargetingInfo,firstChargePreview,repositionChoices,repositionPreview,forcedDraft}=context;
 const {showMovement,showArea,showReposition,showTarget}=context.mapPresentation;
 const areaCells=context.mapFocus==='spell'?spellTargetingInfo.previewCells:context.mapFocus==='ability'?context.abilityAimPreview?.area.cells:undefined;
 const outline=useMemo(()=>areaCells?mapAreaGeometry(areaCells).boundary:'',[areaCells]);
 const pending=context.combatantSnapshot.pending;
 const paused=useMemo(()=>pending?movementMotions(pending.changes,pending.events):{},[pending]);
 const pausedActor=pending?.workingState.find(c=>c.id===pending.request.actorId&&c.side!=='enemy');
 const pausedRoute=pausedActor?paused[pausedActor.id]:undefined;
 const threatened=useMemo(()=>threat?{now:mapAreaGeometry(threat.now.keys()),later:mapAreaGeometry([...threat.now.keys(),...threat.afterStride])}:undefined,[threat]);
 if(!activeCombatant)return null;
 const aim=context.mapFocus==='spell'?spellDraft?.aim:context.mapFocus==='ability'?abilityDraft?.aim:undefined;
 const path=showMovement?(drawnPath??movementPreview?.path??[]):[],width=footprintWidth(activeCombatant);
 const points=path.map(key=>{const [x,y]=key.split(',').map(Number);return {x:(x+width/2)*tilePx,y:(y+width/2)*tilePx};});
 const firstLeg=showMovement?firstChargePreview?.cell.path.map(key=>{const [x,y]=key.split(',').map(Number);return (x+width/2)*tilePx+','+(y+width/2)*tilePx;}).join(' '):undefined;
 const color=movementPreview?'#67E8F9':'#F87171';
 const targets=new Set(showArea?(context.mapFocus==='spell'?spellDraft?.targetIds:abilityDraft?.targetIds)??[]:[]);
 const aimed=spellDraft?(spellTargetingInfo.mode!=='tile'&&spellTargetingInfo.mode!=='fixed'&&targets.size===1?combatants.find(c=>targets.has(c.id)):undefined):abilityDraft?(targets.size===1?combatants.find(c=>targets.has(c.id)):undefined):selectedTarget;
 const line=showTarget&&showSight&&!showMovement&&!showReposition&&aimed&&aimed.id!==activeCombatant.id&&visiblePlanningTarget(activeCombatant,aimed)?checkCreatureLine(activeCombatant,aimed,tileMap):undefined;
 return <svg aria-hidden="true" className="absolute inset-0 z-[12] pointer-events-none" width={encounter.gridWidth*tilePx} height={encounter.gridHeight*tilePx}>
   {threatened&&<g transform={'scale('+tilePx+')'}>
     <path d={threatened.now.fill} fill="#F87171" fillOpacity=".09"/>
     <path d={threatened.now.boundary} vectorEffect="non-scaling-stroke" stroke="#F87171" strokeWidth="1" strokeOpacity=".45" fill="none"/>
     <path d={threatened.later.boundary} vectorEffect="non-scaling-stroke" stroke="#FCA5A5" strokeWidth="1" strokeOpacity=".3" strokeDasharray="2 4" fill="none"/>
   </g>}
   {context.mapFocus==='resolving'&&pausedActor&&pausedRoute&&<g><polyline points={pausedRoute.points.map(p=>(p.x+footprintWidth(pausedActor)/2)*tilePx+','+(p.y+footprintWidth(pausedActor)/2)*tilePx).join(' ')} fill="none" stroke="#67E8F9" strokeWidth="2" opacity=".65" strokeLinecap="round" strokeLinejoin="round"/><rect x={pausedActor.x*tilePx+1} y={pausedActor.y*tilePx+1} width={footprintWidth(pausedActor)*tilePx-2} height={footprintWidth(pausedActor)*tilePx-2} rx="3" fill="none" stroke="#F5C563" strokeDasharray="3 2" strokeWidth="1.5"/></g>}
   {showArea&&context.multiAreaProgress?.plans.map(p=><path key={'confirmed-area:'+p.key} d={mapAreaGeometry(p.area.cells).boundary} transform={'scale('+tilePx+')'} vectorEffect="non-scaling-stroke" stroke="#67E8F9" strokeWidth="1.7" fill="none" strokeDasharray="4 2" opacity=".9"/>)}
   {showArea&&outline&&<path d={outline} transform={'scale('+tilePx+')'} vectorEffect="non-scaling-stroke" stroke="#F5C563" strokeWidth="1.6" fill="none" opacity=".9"/>}
   {showArea&&aim&&<g transform={'translate('+((aim.x+.5)*tilePx)+' '+((aim.y+.5)*tilePx)+')'}><circle r={Math.max(3,tilePx*.16)} fill="#11141B" fillOpacity=".75" stroke="#F5C563" strokeWidth="1.5"/><path d="M-4 0h8M0 -4v8" stroke="#F5C563" strokeWidth="1"/></g>}
   {showReposition&&forcedDraft&&selectedTarget&&repositionChoices.map(p=><rect key={'force:'+p.x+','+p.y} x={p.x*tilePx+2} y={p.y*tilePx+2} width={footprintWidth(selectedTarget)*tilePx-4} height={footprintWidth(selectedTarget)*tilePx-4} rx="3" fill="#FBBF24" fillOpacity={p.distanceFt<=5?.16:.08} stroke="#FBBF24" strokeOpacity=".8" strokeDasharray={p.distanceFt>5?'4 3':undefined}/>)}
   {showReposition&&forcedDraft&&selectedTarget&&repositionPreview&&<polyline points={[selectedTarget,...repositionPreview.path].map(p=>(p.x+footprintWidth(selectedTarget)/2)*tilePx+','+(p.y+footprintWidth(selectedTarget)/2)*tilePx).join(' ')} stroke="#FBBF24" strokeWidth="3" strokeDasharray="5 3" strokeLinejoin="round" fill="none"/>}
   {line&&aimed&&<line x1={(activeCombatant.x+width/2)*tilePx} y1={(activeCombatant.y+width/2)*tilePx} x2={(aimed.x+footprintWidth(aimed)/2)*tilePx} y2={(aimed.y+footprintWidth(aimed)/2)*tilePx} stroke={line.blocked?'#F87171':line.coverBonus?'#FBBF24':'#67E8F9'} strokeWidth="2" strokeDasharray="5 3"/>}
   {firstLeg&&<polyline points={firstLeg} fill="none" stroke="#A78BFA" strokeWidth={Math.max(2,tilePx*.1)} strokeLinecap="round" strokeDasharray="5 3"/>}
   {points.length>1&&<polyline points={points.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke={color} strokeWidth={Math.max(2,tilePx*.1)} strokeLinecap="round" strokeLinejoin="round" opacity=".85"/>}
   {context.mapLayerMode==='rules_high'&&points.slice(1).map((p,i)=><circle key={path[i+1]} cx={p.x} cy={p.y} r={Math.max(2,tilePx*.09)} fill={color}/>)}
   {showMovement&&movementAim&&movementPreview&&<g>
     <rect x={movementAim.x*tilePx+2} y={movementAim.y*tilePx+2} width={width*tilePx-4} height={width*tilePx-4} rx="4" fill="#67E8F9" fillOpacity=".16" stroke="#67E8F9" strokeWidth="2" strokeDasharray="5 3"/>
     <text style={{transform:'rotate(var(--face,0deg))',transformBox:'fill-box',transformOrigin:'center'}} x={(movementAim.x+width/2)*tilePx} y={(movementAim.y+width/2)*tilePx+4} textAnchor="middle" fill="#ECFEFF" fontSize={Math.max(9,tilePx*.29)} fontWeight="700" stroke="#083344" strokeWidth="2" paintOrder="stroke">{movementPreview.cost}'</text>
   </g>}
   {showMovement&&routeDetails?.warnings.map((w,i)=>{const [x,y]=w.key.split(',').map(Number);return <g key={w.kind+w.key+i}><circle cx={(x+.8)*tilePx} cy={(y+.2)*tilePx} r={Math.max(5,tilePx*.17)} fill={w.kind==='reaction'?'#B45309':'#991B1B'} stroke="#FEF3C7"/><text style={{transform:'rotate(var(--face,0deg))',transformBox:'fill-box',transformOrigin:'center'}} x={(x+.8)*tilePx} y={(y+.2)*tilePx+3} fontSize="9" fontWeight="bold" textAnchor="middle" fill="white">!</text></g>;})}
   {combatants.filter(c=>targets.has(c.id)).map(c=>{const ally=(c.side==='enemy')===(activeCombatant.side==='enemy'),n=footprintWidth(c);return <rect key={c.id} x={c.x*tilePx+2} y={c.y*tilePx+2} width={n*tilePx-4} height={n*tilePx-4} rx="5" fill="none" stroke={ally?'#FBBF24':'#FB7185'} strokeWidth="2.5" strokeDasharray={ally?'5 3':undefined}/>;})}
 </svg>;
}
