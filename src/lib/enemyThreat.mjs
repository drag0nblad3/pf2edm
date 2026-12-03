// Single-square grid threat and flanking helpers. No multi-square footprint approximation.
export function maxMeleeReach(weapons){return weapons.reduce((max,w)=>!w.isRanged&&Number.isFinite(w.reachFt)&&w.reachFt>=0?Math.max(max,w.reachFt):max,-1);}

export function firstMeleeInReach(weapons,distance){return weapons.find(w=>!w.isRanged&&Number.isFinite(w.reachFt)&&distance<=w.reachFt);}

export function oppositeSquareEdges(a,b,t){
 const ax=a.x-t.x,ay=a.y-t.y,bx=b.x-t.x,by=b.y-t.y;
 const crosses=(u,v,p,q)=>{
  if(u>v)return crosses(v,u,q,p);
  if(u>-.5||v<.5)return false;
  const at=edge=>p+(q-p)*(edge-u)/(v-u);
  return Math.abs(at(-.5))<=.5+1e-9&&Math.abs(at(.5))<=.5+1e-9;
 };
 return crosses(ax,bx,ay,by)||crosses(ay,by,ax,bx);
}

/** A fixed range is a hard cap; range increments allow at most six increments. */
export function rangedLimit(weapon,preferred=false){
 if(!weapon.isRanged)return -1;
 const inc=weapon.rangeIncrementFt, max=weapon.maxRangeFt;
 const hasInc=Number.isFinite(inc)&&inc>0,hasMax=Number.isFinite(max)&&max>0;
 return Math.min(hasMax?max:Infinity,hasInc?inc*(preferred?2:6):hasMax?max:60*(preferred?2:6));
}
export function firstRangedInReach(weapons,distance,preferred=false,reloadActions=0){
 return weapons.find(w=>w.isRanged&&distance<=rangedLimit(w,preferred)&&
 (reloadActions>0?w.reload>0&&w.loaded===false&&w.reload<=reloadActions:!(w.reload>0&&w.loaded===false)));
}
