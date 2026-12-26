import type {CombatEncounterData,Combatant,GridTile} from '../../../types/pf2e';
import {initializeEncounterWithExploration} from '../combat/encounterInitialization';
import {buildTileMap} from '../combat/gridGeometry';
import {auraKeptUp,keepable,KINETIC_AURA,ON,standingEffectsFor,type ExplorerSheet} from '../exploration/standingEffects';
import {l4StandingAction} from './l4ClassFeatActions';

type Start=ReturnType<typeof initializeEncounterWithExploration>;
/** Renew what each hero keeps up as the fight begins. What cannot be used here is left out and said why. */
function startStandingEffects(state:readonly Combatant[],party:readonly ExplorerSheet[],board:{encounter:CombatEncounterData;tileMap:Map<string,GridTile>},log:{actorName:string;summary:string;detail:string}[]):Combatant[]{
 let next=[...state];
 for(const pc of party){
  const actor=next.find(c=>c.sourceCharacterId===pc.id&&!c.masterCombatantId);
  if(!pc.keptUp||!actor||actor.defeated||actor.currentHp<=0)continue;
  const effects=standingEffectsFor(pc,party),on:string[]=[];
  if(auraKeptUp(pc)&&effects.some(e=>e.id===KINETIC_AURA)){next=next.map(c=>c.id===actor.id?{...c,kineticAuraActive:true}:c);on.push('Kinetic aura');}
  for(const {id,keepUp} of keepable){
   const mode=pc.keptUp[id],effect=effects.find(e=>e.id===id),label=effect?.modes.find(m=>m.key===mode)?.label;
   if(!effect||!label)continue;
   const user=keepUp!.eidolon?next.find(c=>c.masterCombatantId===actor.id&&c.companionKind==='eidolon'):actor;
   const target=keepUp!.party?next.find(c=>c.sourceCharacterId===mode&&!c.masterCombatantId):undefined;
   if(!user||keepUp!.party&&!target)continue;
   const result=l4StandingAction(next,user.id,id,target?.id,keepUp!.party||mode===ON?undefined:mode,{...board,lightSources:[],darknessZones:[],round:1,turnOwnerId:user.id});
   if(typeof result==='string')log.push({actorName:pc.name,summary:'Exploration · '+effect.name,detail:'Not up when the fight began: '+(result.startsWith('Choose an option')?label+' is not possible with what is in hand':result)+'.'});
   else {next=result;on.push(effect.name+(effect.modes.length>1?' ('+label+')':''));}
  }
  if(on.length)log.push({actorName:pc.name,summary:'Exploration · Kept up',detail:on.join(', ')+'.'});
 }
 return next;
}
/** A fight as the party walks into it: everyone placed and in order, with what each hero kept up already running. */
export function startEncounter(...args:Parameters<typeof initializeEncounterWithExploration>):Start{
 const start=initializeEncounterWithExploration(...args),[party,encounter]=args,explorationLogs=[...start.explorationLogs];
 return {...start,combatants:startStandingEffects(start.combatants,party,{encounter,tileMap:buildTileMap(encounter.terrainTiles)},explorationLogs),explorationLogs};
}
