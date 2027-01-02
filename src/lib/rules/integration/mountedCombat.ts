import type {Combatant,GridTile,CombatEncounterData} from '../../../types/pf2e';
import {canPlaceFootprint,footprintWidth,footprintsOverlap,getTileElevationFt,occupiedSquareKeys,isNear} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {changeWeaponGrip} from '../../playerEquipmentRules';
import {publishedJoustingDie} from '../../weaponEquipmentFacts';

const sources={"Cavalier's Charge":'Vab3XIirjs3KQh3t','Born in the Saddle':'3aUlLF4V2KW7Hga5','Mounting Leap':'4k80lxXishAcELDg','Quick Mount':'G9l2g7sDpPVbZJza','Mounted Shield':'oGOxrqT7DHI43SVk','Ride':'Rq5wkA8DtsmbzoGV','Defend Mount':'sflJhnFzYfqZ2tDy',
 'Vaulting Gallop':'km8ZBNKIlvnJexgc','Dashing Pickup':'nV29YjbLgRfEPXMR','Cushion Landing':'YXyoBZFpOj3WRX3l','Reckless Riding Lunge':'ks47UekSCM8gek6M',"Cavalier's Banner":'CAaXGhHDMRM3Pt4J'};
export function ridingFeat(actor:Combatant,name:keyof typeof sources){
 return actor.feats?.some(f=>f.name.trim().replace(/’/g,"'").toLowerCase()===name.toLowerCase()&&f.level<=actor.level&&
   (!f.publishedFeatSourceId||[sources[name],'feats:'+sources[name]].includes(f.publishedFeatSourceId)));
}
export function landingSquare(a:Combatant,m:Combatant,state:readonly Combatant[],board:CombatEncounterData,tiles:Map<string,GridTile>,forced=false){
 let free={...a,chargeStrike:undefined,mountedOnId:undefined,mountedWidth:undefined,lastRideFt:0};
 // A voluntary dismount may restore the ordinary two-handed grip for free.
 // Without a free hand the weapon remains carried, not ready to Strike.
 if(!forced)for(const w of a.weapons){if(publishedJoustingDie(w)===undefined||free.heldWeaponHands?.[w.id]!==1)continue;
  const grip=changeWeaponGrip(free,w,2);if(grip)free={...free,...grip};
 }
 const w=footprintWidth(m),r=footprintWidth(free);
 const options:Combatant[]=[];
 for(let y=m.y-r;y<=m.y+w;y++)for(let x=m.x-r;x<=m.x+w;x++){
  const pos={...free,x,y,zFt:getTileElevationFt(x,y,tiles)};
  if(footprintsOverlap(pos,m)||!canPlaceFootprint(pos,board,tiles,state)||!isNear(pos,m,5)||
   Math.abs(pos.zFt-m.zFt)>(forced?0:5)||checkCreatureLine(m,pos,tiles,5,true).blocked)continue;
  if(occupiedSquareKeys(pos).some(k=>tiles.get(k)?.terrain==='hazard'||(tiles.get(k)?.elevationFt??0)!==pos.zFt))continue;
  options.push(pos);
 }
 return options.sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y))[0];
}
export function placeSeparated(before:readonly Combatant[],next:Combatant[],board?:CombatEncounterData,tiles?:Map<string,GridTile>){
 if(!board||!tiles)return next;
 for(const prev of before){
  if(!prev.mountedOnId)continue;
  const rider=next.find(c=>c.id===prev.id),mount=next.find(c=>c.id===prev.mountedOnId);
  if(!rider||!mount||rider.mountedOnId||!footprintsOverlap(rider,mount))continue;
  const landing=landingSquare(rider,mount,next,board,tiles,true);
  if(landing){
   const upright=ridingFeat(prev,'Born in the Saddle')&&rider.currentHp>0&&!rider.defeated&&
    !prev.conditions.some(k=>k.name==='Prone')&&mount.conditions.some(k=>k.name==='Unconscious')&&mount.conditions.some(k=>k.name==='Prone');
   next=next.map(c=>c===rider&&upright?{...landing,conditions:landing.conditions.filter(k=>k.name!=='Prone')}:c===rider?landing:c);
  }
 }
 return next;
}
export function chargeBonus(a:Combatant){
 return a.chargeStrike&&a.chargeStrike===a.mountedOnId?[{source:"Cavalier's Charge",type:'circumstance' as const,value:1}]:[];
}
