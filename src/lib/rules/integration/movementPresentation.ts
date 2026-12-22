import type {RuleEvent,StateChange} from '../core/contracts';
export type MotionPoint={x:number;y:number;hold:boolean;jump:boolean};
export type RouteMotion={id:string;points:MotionPoint[];durationMs:number};
/** Only actual committed/working movement mutations, never the intended path.
 * Break a route if another effect displaced the mover between its steps. */
export function movementMotions(changes:readonly StateChange[],events:readonly RuleEvent[]):Record<string,RouteMotion>{
 const routes:Record<string,RouteMotion>={};
 const hazards=new Set(events.filter(e=>e.actionId==='movement:entry-consequence').map(e=>e.actorId+':'+e.data.x+','+e.data.y));
 for(const change of changes){
   if(change.type!=='ground.move')continue;
   const {x,y,fromX,fromY,mode}=change.data;
   if(typeof x!=='number'||typeof y!=='number'||typeof fromX!=='number'||typeof fromY!=='number'||![x,y,fromX,fromY].every(Number.isFinite)||x===fromX&&y===fromY)continue;
   const route=routes[change.entityId],last=route?.points.at(-1);
   const points=last?.x===fromX&&last.y===fromY?route.points:[{x:fromX,y:fromY,hold:false,jump:false}];
   points.push({x,y,hold:hazards.has(change.entityId+':'+x+','+y),jump:mode==='leap'||mode==='quick_jump'||mode==='long_jump'});
   routes[change.entityId]={id:change.id,points,durationMs:0};
 }
 for(const motion of Object.values(routes)){
   const steps=motion.points.length-1,holds=motion.points.filter(p=>p.hold).length;
   motion.durationMs=Math.min(1200,Math.max(180,steps*100+holds*120+(motion.points.some(p=>p.jump)?140:0)));
 }
 return routes;
}
/** Fractional time and grid-relative positions. Pauses and jump arcs are purely
 * presentational and cannot affect the rules' binary ground-contact model. */
export function motionFrames(motion:RouteMotion):{x:number;y:number;offset:number;lift:number}[]{
 const points=motion.points,frames=[{x:points[0].x,y:points[0].y,offset:0,lift:0}];
 let time=0;
 for(let i=1;i<points.length;i++){
   const p=points[i],prev=points[i-1],weight=p.jump?2.4:1;
   if(p.jump)frames.push({x:(p.x+prev.x)/2,y:(p.y+prev.y)/2,offset:time+weight/2,lift:.3});
   time+=weight;frames.push({x:p.x,y:p.y,offset:time,lift:0});
   if(p.hold){time+=1.2;frames.push({x:p.x,y:p.y,offset:time,lift:0});}
 }
 return frames.map(f=>({...f,offset:time?f.offset/time:1}));
}
/** Deduplicate work exposed during pending decisions when it later appears in
 * the final receipt. The caller owns the per-transaction seen set. */
export function unseenMovementChanges(changes:readonly StateChange[],seen:Set<string>){
 const fresh=changes.filter(c=>!seen.has(c.id));
 for(const c of changes)seen.add(c.id);
 return fresh;
}

/** Grid distance of a drawn route: every second diagonal counts double. */
export function routeDistanceFt(motion:RouteMotion|undefined):number{
 let squares=0,diagonals=0;
 for(let i=1;i<(motion?.points.length??0);i++){
   const a=motion!.points[i-1],b=motion!.points[i],dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y),diagonal=Math.min(dx,dy);
   squares+=Math.max(dx,dy)+Math.floor((diagonals+diagonal)/2)-Math.floor(diagonals/2);diagonals+=diagonal;
 }
 return squares*5;
}
