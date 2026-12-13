import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {creatureSizeRank,canPlaceFootprint} from './gridGeometry';
import {joinPair} from './mountedPair';
import {cannotAct,hasCondition} from './conditionState';

// References are encounter placement IDs. Never infer a pairing from proximity or species.
export function deployCavalry(state:Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 const enemy=(id:string)=>state.filter(c=>c.side==='enemy'&&c.sourceEnemyId===id);
 for(const row of encounter.enemies){
  if(!row.mountEnemyId||row.mountEnemyId===row.id)continue;
  const riders=enemy(row.id),mounts=enemy(row.mountEnemyId);
  if(riders.length!==1||mounts.length!==1)continue;
  const [r]=riders,[m]=mounts;
  if(!m.traits?.some(t=>['animal','beast'].includes(t.toLowerCase()))||
   [r,m].some(c=>c.sourceCharacterId||c.masterCombatantId||c.mountedOnId||c.mountedRiderId||c.isSummoned||c.currentHp<=0||cannotAct(c)||hasCondition(c,'Prone'))||
   creatureSizeRank(m.size)<=creatureSizeRank(r.size)||!canPlaceFootprint(m,encounter,tiles,state.filter(c=>c!==r)))continue;
  const linked={...m,masterCombatantId:r.id,actionsRemaining:0,initiative:r.initiative};
  state=joinPair(state.map(c=>c===m?linked:c),r,linked);
 }
 return state;
}
export function cavalryMount(r:Combatant,state:readonly Combatant[]){
 return r.side==='enemy'&&r.mountedOnId?state.find(c=>c.side==='enemy'&&c.id===r.mountedOnId&&c.masterCombatantId===r.id&&c.mountedRiderId===r.id&&!c.sourceCharacterId):undefined;
}
