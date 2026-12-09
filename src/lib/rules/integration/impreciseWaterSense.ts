import type {Combatant,GridTile} from '../../../types/pf2e';
import {footprintCells,tileKey,getTileElevationFt,creatureDistanceFt} from '../combat/gridGeometry';
import {isSedacthyRoot} from './sedacthy';

/** Pinned Monster Core Sedacthy Scout and Speaker, perception.senses
 * wavesense, imprecise, 30 feet. These exact glossary entries are imported
 * as passive ability occurrences rather than a new Combatant flag. */
export function hasReviewedWavesense(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&!!root&&isSedacthyRoot(root.parentId)&&root.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&
  root.actorId===actor.id&&!!root.placementId&&root.placementId===actor.sourceEnemyId&&
  actor.abilities?.filter(a=>a.name==='Wavesense (Imprecise) 30 feet'&&a.ruleSlug==='wavesense'&&a.type==='passive'&&a.actions==='free'&&
   a.traits?.length===0&&['Published rule (manual unless separately automated): [Reference: Wavesense]','Published rule (manual unless separately automated): @Localize[PF2E.NPC.Abilities.Glossary.Wavesense]'].includes(a.description)).length===1;
}
/** Ordinary water terrain is the board's only water-depth representation.
 * Require both creatures at the same water elevation and connected water
 * within the sense radius. Land or walls cannot transmit the sense.
 * This supplies imprecise detection only; the normal Seek check owns
 * improvement from undetected to hidden. */
export function waterSenseReaches(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>,rangeFt=30):boolean{
 if(!Number.isSafeInteger(rangeFt)||rangeFt<=0||rangeFt>30||observer.zFt!==target.zFt||creatureDistanceFt(observer,target)>rangeFt)return false;
 const water=(x:number,y:number)=>tiles.get(tileKey(x,y))?.terrain==='water'&&getTileElevationFt(x,y,tiles)===(observer.zFt??0);
 const start=footprintCells(observer).filter(p=>water(p.x,p.y));
 const destinations=new Set(footprintCells(target).filter(p=>water(p.x,p.y)).map(p=>tileKey(p.x,p.y)));
 if(!start.length||!destinations.size)return false;
 const queue=start.map(p=>({...p,steps:0})),seen=new Set(start.map(p=>tileKey(p.x,p.y)));
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(destinations.has(tileKey(p.x,p.y)))return true;
  if((p.steps+1)*5>rangeFt)continue;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const x=p.x+dx,y=p.y+dy,k=tileKey(x,y);
   if(!seen.has(k)&&water(x,y)){seen.add(k);queue.push({x,y,steps:p.steps+1});}
  }
 }
 return false;
}
