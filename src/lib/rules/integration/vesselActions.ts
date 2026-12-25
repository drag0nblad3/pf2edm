import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {EffectDuration} from '../effects/durations';
import type {StrikeGeometry} from './atomicStrike';
import type {NumericModifier} from '../resolution/modifiers';
import {scaleBasicPackets} from '../../spellEffects';
import {liveEffectRules} from '../imports/liveEffectRules';
import {refreshScopedEffect} from '../effects/sourceScopedEffects';
import {creatureDistanceFt,getTileElevationFt} from '../combat/gridGeometry';
import {areaCatches,getBurstCells} from '../combat/areaGeometry';
import {getAreaCoverBonus} from '../combat/armorClass';
import {checkCreatureLine} from '../combat/visibility';
import {resolveRolledEffectSave} from '../combat/statistics';
import {validateSpellPoint} from './spellTargeting';
import {applyCombatHealing} from './combatHealing';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {vesselSpellDC} from './vesselDefenses';
import {formsOf} from './battleFormState';
import {changeBattleForm} from './battleForms';
import {BILE_BURST,CHANGE_SHAPE,EARTHS_BILE,FOREST_FORM,GARDEN,GARDEN_PULSE,PROPHETS,TOXIC_PROPHECY,giftOpenFor,spendGift} from './sustainedGifts';

/** What an action of the shared table hands over to run. */
interface Run {
 readonly state:readonly Combatant[];readonly actor:Combatant;readonly target?:Combatant;readonly g:StrikeGeometry;readonly mode?:string;
 readonly roll:(sides:number)=>number;note(row:{detail:string;degree?:import('../../../types/pf2e').DegreeOfSuccess;targetId?:string}):void;
}
const patch=(state:readonly Combatant[],id:string,fn:(c:Combatant)=>Combatant)=>state.map(c=>c.id===id?fn(c):c);
const running=(actor:Combatant,sourceId:string)=>liveEffectRules(actor).find(r=>r.id===sourceId);
const dice=(r:Run,count:number)=>Array.from({length:count},()=>r.roll(4)).reduce((n,x)=>n+x,0);

// ---- Garden of Healing
const CALM_SECONDS=600;
const healedBy='healed:',lasting='garden-still-there';
/** Everyone the garden has healed carries the lingering calm. It counts as
 * running until the end of the caster's next turn, as the spell itself does. */
function lingering(c:Combatant,casterId:string,castId:string,g:StrikeGeometry):Combatant{
 const mark=(option:string,duration:EffectDuration)=>{c={...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:c.id,targetId:casterId,sourceId:GARDEN,option},duration)};};
 mark(healedBy+castId,g.nowSeconds===undefined?{kind:'encounter',encounterId:g.encounter.id}:{kind:'elapsed',expiresAtSeconds:g.nowSeconds+CALM_SECONDS});
 mark(lasting,{kind:'turns',actorId:casterId,boundary:'end',remaining:2});
 return c;
}
const calmed=(c:Combatant)=>(c.sourceScopedEffects??[]).filter(e=>e.sourceId===GARDEN&&e.option.startsWith(healedBy));
/** +1 circumstance to saves against emotion for 10 minutes once the garden is gone. */
export const gardenCalmModifiers=(c:Combatant,traits?:readonly string[]):NumericModifier[]=>
 c.sourceScopedEffects?.length&&traits?.some(t=>t.trim().toLowerCase()==='emotion')&&calmed(c).some(e=>!c.sourceScopedEffects!.some(s=>s.sourceId===GARDEN&&s.option===lasting&&s.targetId===e.targetId))?
  [{source:'Garden of Healing',type:'circumstance',value:1}]:[];
function gardenPulse(r:Run):Combatant[]|string{
 const garden=running(r.actor,GARDEN);
 if(!garden||!giftOpenFor(r.actor,GARDEN))return 'The garden heals when you cast it and the first time you Sustain it each round';
 const amount=dice(r,garden.rank),castId=garden.groupId;
 // Whoever this cast healed before is still under it.
 let next=patch(r.state,r.actor.id,c=>spendGift(c,GARDEN)).map(c=>calmed(c).some(e=>e.option===healedBy+castId)?lingering(c,r.actor.id,castId,r.g):c);
 for(const one of r.state){
  if(one.defeated&&one.side==='enemy'||one.mergedFamiliar||creatureDistanceFt(r.actor,one)>10||one.id!==r.actor.id&&checkCreatureLine(r.actor,one,r.g.tileMap).blocked)continue;
  if(explicitEffectTraitImmunities(one,['emotion','healing','mental'],'area',r.actor).length){r.note({detail:one.name+' is immune.',targetId:one.id});continue;}
  if(calmed(one).some(e=>e.option!==healedBy+castId)){r.note({detail:one.name+' still has the calm of an earlier garden and is not healed.',targetId:one.id});continue;}
  const healed=applyCombatHealing(next,one.id,amount,{nowSeconds:r.g.nowSeconds});
  next=patch(healed.state,one.id,c=>lingering(c,r.actor.id,castId,r.g));
  r.note({detail:`${one.name} regains ${healed.restored} HP.`,targetId:one.id});
 }
 return next;
}

// ---- Crown of Prophets
function toxicProphecy(r:Run):Combatant[]|string{
 const crown=running(r.actor,PROPHETS),t=r.target;
 if(!crown||!giftOpenFor(r.actor,PROPHETS))return 'Toxic Prophecy comes with casting Crown of Prophets or the first time you Sustain it each round';
 if(!t||!r.actor.damageSourceIdsSinceTurnEnd?.includes(t.id))return 'Choose a creature that damaged you since the end of your last turn';
 if(creatureDistanceFt(r.actor,t)>15||checkCreatureLine(r.actor,t,r.g.tileMap).blocked)return 'The creature must be within 15 feet';
 return blast(r,patch(r.state,r.actor.id,c=>spendGift(c,PROPHETS)),[t],{sourceId:PROPHETS,traits:['animist','poison'],save:'fortitude',packets:[{type:'poison',amount:dice(r,crown.rank+1)}]});
}

// ---- Earth's Bile
export const bileCaught=(state:readonly Combatant[],at:{x:number;y:number},g:Pick<StrikeGeometry,'encounter'|'tileMap'>)=>{
 const cells=getBurstCells(at.x,at.y,10,g.encounter,g.tileMap),aim={...at,zFt:getTileElevationFt(at.x,at.y,g.tileMap)};
 return state.filter(c=>!c.defeated&&!c.mergedFamiliar&&areaCatches({shape:'burst',sizeFt:10,origin:at,aim,cells},c,[]));
};
function bileBurst(r:Run):Combatant[]|string{
 const bile=running(r.actor,EARTHS_BILE),at=/^(\d+),(\d+)$/.exec(r.mode??'');
 if(!bile||!giftOpenFor(r.actor,EARTHS_BILE))return 'The bile bursts when you cast it and the first time you Sustain it each round';
 if(!at)return 'Choose the center of the 10-foot burst';
 const spot={x:Number(at[1]),y:Number(at[2])};
 if(!validateSpellPoint(r.actor,spot,30,r.g.encounter,r.g.tileMap).ok)return 'The burst must be within 30 feet and in line of effect';
 const count=Math.ceil(bile.rank/2);
 return blast(r,patch(r.state,r.actor.id,c=>spendGift(c,EARTHS_BILE)),bileCaught(r.state,spot,r.g),{sourceId:EARTHS_BILE,traits:['animist','earth','fire'],save:'reflex',area:spot,
  packets:[{type:'fire',amount:dice(r,count)},{type:'bludgeoning',amount:dice(r,count)}],persistent:count});
}

interface Blast {sourceId:string;traits:readonly string[];save:'fortitude'|'reflex';packets:readonly {type:string;amount:number}[];area?:{x:number;y:number};persistent?:number}
/** One damage roll, a basic save for each creature. */
function blast(r:Run,state:Combatant[],caught:readonly Combatant[],b:Blast):Combatant[]{
 const dc=vesselSpellDC(r.actor);
 if(!caught.length)r.note({detail:'No creature is caught in it.'});
 for(const {id} of caught){
  const t=state.find(c=>c.id===id)!;
  if(explicitEffectTraitImmunities(t,b.traits,b.area?'area':'limited',r.actor).length){r.note({detail:t.name+' is immune.',targetId:id});continue;}
  const cover=b.area?getAreaCoverBonus(t,b.area.x,b.area.y,r.g.tileMap):0;
  const save=resolveRolledEffectSave(t,b.save,r.roll(20),dc,b.traits,cover?[{source:'Cover',type:'circumstance',value:cover}]:[],r.actor.traits,{damaging:true,magical:true,originId:r.actor.id,allCombatants:state});
  const failed=save.degree==='failure'||save.degree==='criticalFailure',lasting=b.persistent&&failed?b.persistent*(save.degree==='criticalFailure'?2:1):0;
  const settled=settleSaveOutcome(state,{packets:save.degree==='criticalSuccess'?[]:scaleBasicPackets([...b.packets],save.degree),conditions:[] as ConditionInstance[],persistent:lasting?[{formula:String(lasting),type:'fire'}]:[]},
   {originId:r.actor.id,applicationId:'vessel:'+b.sourceId+':'+(r.g.round??0),targetId:id,turnOwnerId:r.g.turnOwnerId,nowSeconds:r.g.nowSeconds,fallbackDamageType:b.packets[0].type,saveDegree:save.degree,criticalDamage:save.degree==='criticalFailure',magical:true,spell:true,spellSourceId:b.sourceId,
    area:!!b.area,dealsDamage:true,damageSource:{magical:true,directEffectTraits:[...b.traits]},tileMap:r.g.tileMap,regeneration:r.g.regeneration},r.roll);
  state=settled.state;
  r.note({detail:`${t.name}: ${b.save==='reflex'?'Reflex':'Fortitude'} ${save.rollTotal} vs DC ${dc}, ${settled.damage} damage${lasting?` and ${lasting} persistent fire`:''}`,degree:save.degree,targetId:id});
 }
 return state;
}
// ---- Darkened Forest Form
export const otherShapes=(actor:Combatant):{key:string;label:string}[]=>
 (formsOf(actor.battleForm?.sourceId,actor.battleForm?.rank)?.forms??[]).filter(f=>f.key!==actor.battleForm!.form).map(f=>({key:f.key,label:f.name}));
function changeShape(r:Run):Combatant[]|string{
 if(!giftOpenFor(r.actor,FOREST_FORM)||r.actor.battleForm?.sourceId!==FOREST_FORM)return 'You can change shape each time you Sustain the spell';
 const next=changeBattleForm(patch(r.state,r.actor.id,c=>spendGift(c,FOREST_FORM)),r.actor.id,r.mode??'',{encounter:r.g.encounter,tileMap:r.g.tileMap});
 if(typeof next!=='string')r.note({detail:'Changes shape: '+next.find(c=>c.id===r.actor.id)!.conditions.find(c=>c.name==='Battle Form')!.note+'.'});
 return next;
}
export const VESSEL_ACTIONS:Readonly<Record<string,(r:Run)=>Combatant[]|string>>={[GARDEN_PULSE]:gardenPulse,[TOXIC_PROPHECY]:toxicProphecy,[BILE_BURST]:bileBurst,[CHANGE_SHAPE]:changeShape};
