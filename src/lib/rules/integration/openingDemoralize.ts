import type {Combatant,GridTile} from '../../../types/pf2e';
import {ownedSenseSource} from './publishedSenseSource';
import {ordinaryDemoralizeTarget,settleDemoralize} from './combatDemoralize';
import {creatureDistanceFt} from '../combat/gridGeometry';
import dni from '../../../data/compendium/content-dni.json';

const rootId='pathfinder-npc-core:FBq4bqtKUBpJUCMU';
const text="When the bandit rolls initiative using Deception or Stealth, they can attempt to [[/act demoralize]] one creature as a free action.";
/** Pinned Bandit's Ambush IEibCXh97z4dVqH9. The initiative owner supplies
 * the actual selected statistic, not the encounter label or a guessed roll. */
export function ownsOpeningDemoralize(actor:Combatant):boolean{
 const root=ownedSenseSource(actor);
 if(root?.id!==rootId||dni.archiveRevision!==actor.monsterSaveRoot?.revision||
  dni.entries.some(e=>e.status==='DNI'&&(e.id===rootId||('root' in e&&e.root===rootId&&'ability' in e&&e.ability==="Bandit's Ambush"))))return false;
 const source=root.abilities?.filter(a=>a.name==="Bandit's Ambush"&&a.action==='passive'&&a.actions===null&&!a.traits.length&&a.text===text)??[];
 const owned=actor.abilities?.filter(a=>a.name==="Bandit's Ambush")??[];
 return source.length===1&&owned.length===1&&owned[0].type==='passive'&&owned[0].actions==='free'&&owned[0].description==='Published rule (manual unless separately automated): '+text;
}
/** The existing encounter initialization boundary owns this free action.
 * Target policy is nearest legal known hostile, not the lowest Will DC. */
export function settleOpeningDemoralize(state:Combatant[],tiles:Map<string,GridTile>,d20:()=>number,logs:{actorName:string;summary:string;detail:string}[]){
 let working=state;
 for(const id of state.map(c=>c.id)){
  const actor=working.find(c=>c.id===id);
  if(!actor||!ownsOpeningDemoralize(actor)||!['stealth','deception'].includes(actor.initiativeStatistic??''))continue;
  const target=working.filter(t=>ordinaryDemoralizeTarget(actor,t,tiles)).sort((a,b)=>creatureDistanceFt(actor,a)-creatureDistanceFt(actor,b))[0];
  if(!target)continue;
  const result=settleDemoralize(working,actor.id,target.id,d20(),'initiative:demoralize:'+actor.id+':'+target.id);
  working=result.state;
  logs.push({actorName:actor.name,summary:"Initiative · Bandit's Ambush",detail:target.name+': Demoralize '+result.check.degree+'.'});
 }
 return working;
}
