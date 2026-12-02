import type { Combatant, DegreeOfSuccess, GridTile } from '../types/pf2e';

export function crawlDistance(actor: Pick<Combatant,'speedFt'|'skillRanks'|'feats'|'conditions'>): number {
  const speed = Math.max(5, actor.speedFt - (actor.conditions.some(c=>c.name==='Encumbered')?10:0));
  const rank = actor.skillRanks?.acrobatics ?? 0;
  const nimble = rank >= 4 && (actor.feats ?? []).some(f=>f.name.trim().toLowerCase()==='nimble crawl');
  return nimble ? Math.max(5,Math.floor((rank>=6?speed:speed/2)/5)*5) : 5;
}
export function movementAllowedWhileProne(prone: boolean, mode: string): boolean {
  return prone ? mode==='crawl' : mode!=='crawl';
}

export type JumpMode = 'leap' | 'quick_long_jump' | 'quick_high_jump';
export interface JumpLimits { horizontal: number; vertical: number; verticalHorizontal: number; }
export function jumpSpeed(actor: Combatant): number {
  return Math.max(5,actor.speedFt-(actor.conditions.some(c=>c.name==='Encumbered')?10:0));
}
export function powerfulLeap(actor: Combatant): boolean {
  return (actor.skillRanks?.athletics ?? 0)>=4 && !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='powerful leap');
}
export function quickJump(actor: Combatant): boolean {
  return (actor.skillRanks?.athletics ?? 0)>=2 && !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='quick jump');
}
export function leapLimits(actor: Combatant): JumpLimits {
  const speed=jumpSpeed(actor), extra=powerfulLeap(actor)?5:0;
  return {horizontal: speed<15?0:Math.min(speed,(speed>=30?15:10)+extra), vertical:extra?5:3, verticalHorizontal:Math.min(speed,5+extra)};
}
export function jumpLimits(actor: Combatant, mode: JumpMode, degree: DegreeOfSuccess='criticalSuccess', total=100): JumpLimits {
  const base=leapLimits(actor), extra=powerfulLeap(actor)?5:0;
  if(mode==='leap'||degree==='failure'||(mode==='quick_long_jump'&&degree==='criticalFailure')) return base;
  if(mode==='quick_high_jump') {
    if(degree==='criticalFailure') return {horizontal:0,vertical:0,verticalHorizontal:0};
    return {horizontal:0,vertical:degree==='criticalSuccess'?8:5,verticalHorizontal:Math.min(jumpSpeed(actor),(degree==='criticalSuccess'?10:5)+extra)};
  }
  return {...base,horizontal:Math.min(jumpSpeed(actor),Math.floor(total/5)*5+extra),vertical:0,verticalHorizontal:0};
}
export function jumpCells(actor: Combatant, limits: JumpLimits, width: number, height: number, tiles: Map<string,GridTile>, combatants: Combatant[]): Map<string,{cost:number;dropFt?:number}> {
  const result=new Map<string,{cost:number;dropFt?:number}>();
  if(actor.defeated||actor.conditions.some(c=>['Prone','Grabbed','Restrained','Immobilized','Unconscious','Paralyzed','Petrified','Dying'].includes(c.name))) return result;
  const key=(x:number,y:number)=>`${x},${y}`;
  const occupied=new Set(combatants.filter(c=>!c.defeated&&c.id!==actor.id).map(c=>key(c.x,c.y)));
  const max=Math.ceil(Math.max(limits.horizontal,limits.verticalHorizontal)/5);
  // Direct cardinal or diagonal leaps; do not pathfind around walls.
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    if(!dx&&!dy)continue;
    for(let n=1;n<=max;n++){
      const x=actor.x+dx*n,y=actor.y+dy*n,k=key(x,y),tile=tiles.get(k);
      if(x<0||y<0||x>=width||y>=height||tile?.terrain==='wall')break;
      if(dx&&dy&&(tiles.get(key(x-dx,y))?.terrain==='wall'||tiles.get(key(x,y-dy))?.terrain==='wall'))break;
      const cost=n*5+(dx&&dy?Math.floor(n/2)*5:0);
      const rise=(tile?.elevationFt??0)-actor.zFt;
      if(rise>limits.vertical)break;
      if(occupied.has(k)||tile?.terrain==='water'||tile?.terrain==='hazard')continue;
      if(rise>0?(rise<=limits.vertical&&cost<=limits.verticalHorizontal):(cost<=limits.horizontal)){
        result.set(k,{cost,dropFt:rise<=-5?-rise:undefined});
      }
    }
  }
  return result;
}
export function jumpFallback(actor: Combatant, x: number, y: number, cells: Map<string,{cost:number;dropFt?:number}>): {x:number;y:number}|undefined {
  const dx=Math.sign(x-actor.x),dy=Math.sign(y-actor.y);
  for(let n=Math.max(Math.abs(x-actor.x),Math.abs(y-actor.y));n>=1;n--){
    const nx=actor.x+dx*n,ny=actor.y+dy*n;
    if(cells.has(`${nx},${ny}`))return {x:nx,y:ny};
  }
  return undefined;
}

/** Remaster Climb: 5 ft on success, +5 ft per 20 ft of land Speed above 20,
 * and another 5 ft on critical success. */
export function climbDistance(actor: Combatant, degree: DegreeOfSuccess): number {
  if(degree==='failure'||degree==='criticalFailure')return 0;
  return 5+Math.max(0,Math.floor((jumpSpeed(actor)-20)/20))*5+(degree==='criticalSuccess'?5:0);
}
export function combatClimber(actor: Combatant): boolean {
  return (actor.skillRanks?.athletics??0)>=2 && !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='combat climber');
}
export function canClimbWithHands(actor: Combatant): boolean {
  return actor.freeHands===undefined||actor.freeHands>=(combatClimber(actor)?1:2);
}
export function climbCells(actor: Combatant, distance: number, width: number,height: number,tiles: Map<string,GridTile>, combatants: Combatant[]): Map<string,{cost:number;dropFt?:number}> {
  const result=new Map<string,{cost:number;dropFt?:number}>();
  if(distance<=0||!canClimbWithHands(actor)||actor.defeated||actor.conditions.some(c=>['Prone','Grabbed','Restrained','Immobilized','Unconscious','Paralyzed','Petrified','Dying'].includes(c.name)))return result;
  const key=(x:number,y:number)=>`${x},${y}`;
  const occupied=new Set(combatants.filter(c=>!c.defeated&&c.id!==actor.id).map(c=>key(c.x,c.y)));
  // A Climb crosses a single represented incline/ledge, not an arbitrary chain of walkable squares.
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    if(!dx&&!dy)continue;
    const x=actor.x+dx,y=actor.y+dy,k=key(x,y),tile=tiles.get(k);
    if(x<0||y<0||x>=width||y>=height||tile?.terrain==='wall'||tile?.terrain==='water'||occupied.has(k))continue;
    if(dx&&dy&&(tiles.get(key(x-dx,y))?.terrain==='wall'||tiles.get(key(x,y-dy))?.terrain==='wall'))continue;
    const rise=Math.abs((tile?.elevationFt??0)-actor.zFt);
    if(rise===0||Math.max(5,rise)>distance)continue;
    result.set(k,{cost:Math.max(5,rise)});
  }
  return result;
}
