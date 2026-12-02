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
