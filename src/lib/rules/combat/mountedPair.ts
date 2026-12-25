import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {independentRideMount} from '../integration/creatureForms';
import {panic} from '../integration/mountCommand';
import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {canPlaceFootprint,creatureSizeRank,footprintWidth,getTileElevationFt} from './gridGeometry';

/** An animal companion, or an eidolon whose summoner has Steed Form. */
export const bodyToRide=(r:Combatant,m:Combatant)=>m.companionKind==='animal_companion'||m.companionKind==='eidolon'&&acquiredClassFeat(r,'summoner','steed form',2);
export function rideable(r:Combatant,m:Combatant){
 return r.id!==m.id&&!r.sourceEnemyId&&!r.masterCombatantId&&!r.companionKind&&r.side==='pc'&&m.side===r.side&&
  bodyToRide(r,m)&&m.masterCombatantId===r.id&&!m.sourceCharacterId&&!m.isSummoned&&
  !r.mountedOnId&&!r.mountedRiderId&&!m.mountedOnId&&!m.mountedRiderId&&creatureSizeRank(m.size)>creatureSizeRank(r.size)&&
  ![r,m].some(c=>c.defeated||c.currentHp<=0||c.conditions.some(k=>['Prone','Unconscious','Dying'].includes(k.name)));
}
/** Source-authorized hostile ride: a physical pair, not a controlled minion.
 * Its two actors retain their own initiative, actions, reactions and MAP. */
export function independentRidePair(r:Combatant,m:Combatant){
 return r.side!==m.side&&r.side==='pc'&&!r.masterCombatantId&&!r.companionKind&&independentRideMount(m);
}
export function independentPassenger(m:Combatant,state:readonly Combatant[]){
 return !!m.mountedRiderId&&state.some(r=>r.id===m.mountedRiderId&&r.mountedOnId===m.id&&independentRidePair(r,m));
}
export function compelledRideable(r:Combatant,m:Combatant){
 return independentRidePair(r,m)&&r.conditions.some(c=>c.compelledApproach&&c.sourceId===m.id)&&
 !r.mountedOnId&&!r.mountedRiderId&&!m.mountedOnId&&!m.mountedRiderId&&creatureSizeRank(m.size)>creatureSizeRank(r.size)&&
 ![r,m].some(c=>c.defeated||c.currentHp<=0||c.conditions.some(k=>['Prone','Unconscious','Dying'].includes(k.name)));
}
export function joinPair(state:readonly Combatant[],r:Combatant,m:Combatant){
 const independent=independentRidePair(r,m);
 const attacksThisTurn=Math.max(r.attacksThisTurn,m.attacksThisTurn);
 return state.map(c=>c===r?{...r,x:m.x,y:m.y,zFt:m.zFt,mountedOnId:m.id,mountedWidth:footprintWidth(m),lastRideFt:0,attacksThisTurn:independent?r.attacksThisTurn:attacksThisTurn}:
  c===m?{...m,mountedRiderId:r.id,attacksThisTurn:independent?m.attacksThisTurn:attacksThisTurn}:c);
}
export function deployMounted(state:Combatant[],id:string,board:CombatEncounterData,tiles:Map<string,GridTile>){
 const m=state.find(c=>c.id===id),r=state.find(c=>c.id===m?.masterCombatantId);
 if(!m||!r||!rideable(r,m))return state;
 const w=footprintWidth(m);
 for(let dy=0;dy<w;dy++)for(let dx=0;dx<w;dx++){
  const x=r.x-dx,y=r.y-dy;
  const placed={...m,x,y,zFt:getTileElevationFt(x,y,tiles)};
  if(canPlaceFootprint(placed,board,tiles,state.filter(c=>c!==r))){
   const next=state.map(c=>c===m?placed:c);
   return joinPair(next,r,placed);
  }
 }
 return state;
}
// A displaced rider separates. A moving mount carries its rider unless
// the pair was explicitly split by the movement effect.
export function reconcileMounts(state:Combatant[],before:readonly Combatant[]){
 if(state.some(c=>c.purchasedMount&&!c.purchasedMount.war))state=state.map(c=>{
  if(!c.purchasedMount||c.purchasedMount.war||c.defeated)return c;
  const prev=before.find(p=>p.id===c.id);
  return prev&&prev.currentHp>c.currentHp?panic(c):c;
 });
 if(!state.some(c=>c.mountedOnId||c.mountedRiderId))return state;
 const changed=new Map<string,Combatant>();
 for(const r of state){
  if(!r.mountedOnId)continue;
  const m=state.find(c=>c.id===r.mountedOnId);
  const old=before.find(c=>c.id===r.id);
  const displaced=old?.mountedOnId===r.mountedOnId&&(old.x!==r.x||old.y!==r.y||old.zFt!==r.zFt);
  const separated=!m||m.mountedRiderId!==r.id||m.sourceCharacterId||(!independentRidePair(r,m)&&((m.side!==r.side||m.side==='pc'&&!bodyToRide(r,m)||m.side==='enemy'&&(!r.sourceEnemyId||!m.sourceEnemyId))||m.masterCombatantId!==r.id))||
   creatureSizeRank(m.size)<=creatureSizeRank(r.size)||displaced&&(r.x!==m.x||r.y!==m.y||r.zFt!==m.zFt);
  const fallen=!separated&&[r,m!].some(c=>c.defeated||c.currentHp<=0||c.conditions.some(k=>k.name==='Prone'||k.name==='Unconscious'));
  if(separated||fallen){
   changed.set(r.id,{...r,chargeStrike:undefined,mountedOnId:undefined,mountedWidth:undefined,
    conditions:fallen&&!r.conditions.some(k=>k.name==='Prone')?[...r.conditions,{name:'Prone'}]:r.conditions});
  }else if(m)changed.set(r.id,{...r,x:m.x,y:m.y,zFt:m.zFt,mountedWidth:footprintWidth(m)});
 }
 return state.map(c=>{
  const rider=c.mountedRiderId&&state.find(r=>r.id===c.mountedRiderId);
  if(c.mountedRiderId&&(!rider||(changed.get(rider.id)??rider).mountedOnId!==c.id))return {...c,mountedRiderId:undefined,...(c.side==='enemy'?{masterCombatantId:undefined}:{})};
  return changed.get(c.id)??c;
 });
}
export function mountedDeployment(state:Combatant[],party:readonly import('../../../types/pf2e').CharacterSheet[],board:CombatEncounterData,tiles:Map<string,GridTile>){
 state=state.map(c=>c.purchasedMount&&!c.purchasedMount.war?panic(c):c);
 for(const pc of party){
  const preferred=pc.companions?.find(c=>c.startMounted&&c.kind==='animal_companion');
  if(preferred)state=deployMounted(state,'comb-comp-'+preferred.id,board,tiles);
 }
 return state;
}
