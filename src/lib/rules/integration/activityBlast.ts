import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {NumericModifier} from '../resolution/modifiers';
import {scaleBasicPackets} from '../../spellEffects';
import {getAreaCoverBonus} from '../combat/armorClass';
import {resolveRolledEffectSave} from '../combat/statistics';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {settleSaveOutcome} from './saveOutcomeSettlement';

/** An action's damage against a basic save, for the shared table of class feat actions. */
export interface ActivityBlast {
 /** Names the use in receipts, such as "vessel" or "impulse". */
 readonly kind:string;readonly sourceId:string;readonly traits:readonly string[];readonly save:'fortitude'|'reflex';readonly dc:number;
 readonly packets:readonly {type:string;amount:number}[];
 /** Where the area spreads from, for cover. `true` for an area without one point. */
 readonly area?:{x:number;y:number}|true;
 /** Persistent fire on a failure, doubled on a critical one. */
 readonly persistent?:number;readonly spell?:true;
 readonly saveModifiers?:(target:Combatant)=>readonly NumericModifier[];
}
export interface BlastRun {readonly actor:Combatant;readonly g:StrikeGeometry;readonly roll:(sides:number)=>number;note(row:{detail:string;degree?:DegreeOfSuccess;targetId?:string}):void}

/** One damage roll, a basic save for each creature. Returns what each of them got. */
export function settleActivityBlast(r:BlastRun,state:Combatant[],caught:readonly Combatant[],b:ActivityBlast):{state:Combatant[];degrees:ReadonlyMap<string,DegreeOfSuccess>}{
 const degrees=new Map<string,DegreeOfSuccess>(),point=typeof b.area==='object'?b.area:undefined;
 if(!caught.length)r.note({detail:'No creature is caught in it.'});
 for(const {id} of caught){
  const t=state.find(c=>c.id===id)!;
  if(explicitEffectTraitImmunities(t,b.traits,b.area?'area':'limited',r.actor).length){r.note({detail:t.name+' is immune.',targetId:id});continue;}
  const cover=point?getAreaCoverBonus(t,point.x,point.y,r.g.tileMap):0;
  const save=resolveRolledEffectSave(t,b.save,r.roll(20),b.dc,b.traits,[...(cover?[{source:'Cover',type:'circumstance' as const,value:cover}]:[]),...(b.saveModifiers?.(t)??[])],r.actor.traits,{damaging:true,magical:true,originId:r.actor.id,allCombatants:state});
  const failed=save.degree==='failure'||save.degree==='criticalFailure',lasting=b.persistent&&failed?b.persistent*(save.degree==='criticalFailure'?2:1):0;
  const settled=settleSaveOutcome(state,{packets:save.degree==='criticalSuccess'?[]:scaleBasicPackets([...b.packets],save.degree),conditions:[] as ConditionInstance[],persistent:lasting?[{formula:String(lasting),type:'fire'}]:[]},
   {originId:r.actor.id,applicationId:b.kind+':'+b.sourceId+':'+(r.g.round??0),targetId:id,turnOwnerId:r.g.turnOwnerId,nowSeconds:r.g.nowSeconds,fallbackDamageType:b.packets[0].type,saveDegree:save.degree,criticalDamage:save.degree==='criticalFailure',magical:true,...(b.spell?{spell:true,spellSourceId:b.sourceId}:{}),
    area:!!b.area,dealsDamage:true,damageSource:{magical:true,directEffectTraits:[...b.traits]},tileMap:r.g.tileMap,regeneration:r.g.regeneration},r.roll);
  state=settled.state;degrees.set(id,save.degree);
  r.note({detail:`${t.name}: ${b.save==='reflex'?'Reflex':'Fortitude'} ${save.rollTotal} vs DC ${b.dc}, ${settled.damage} damage${lasting?` and ${lasting} persistent fire`:''}`,degree:save.degree,targetId:id});
 }
 return {state,degrees};
}
