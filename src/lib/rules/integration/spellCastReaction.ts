import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {PreparedAction} from '../core/actionResolver';
import type {ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,RuleEvent} from '../core/contracts';
import type {MutationPort} from '../core/transactions';
import type {GroundGeometry} from './groundMovement';
import {CONCENTRATE_WINDOW,concentrateThreats,createManipulateReactionDriver,castCounterChoices,manipulateThreats,rangedAttackThreats} from './manipulateReactionDriver';
import type {Countercast} from './preparedCounteractReaction';
import {spellActionTraits,reactionSpellRecovery} from './spellDisruption';
import {dieRollerFromRandom} from '../resolution/checks';

/** Casting a Manipulate spell, or a ranged spell attack, next to a Reactive
 * Strike threat opens the shared window after payment (the same driver as
 * Interact and ordinary ranged Strikes). A critical hit disrupts a Manipulate
 * cast; a ranged-attack trigger never disrupts. The caster's disruption flat
 * check (`disruptionStart`) runs after the window settles. */
export function createCastReactionStart(ground:GroundGeometry,request:ActionRequest,castingSpell:Pick<SpellEntry,'id'|'traits'|'isSpellAttack'>|boolean|'concentrate',rangedAttack:boolean,
 mutate:MutationPort<Combatant[]>,disruptionStart:(state:readonly Combatant[],random:RandomSource)=>EventResolution,countercast?:Countercast,recovers=true){
 const driver=createManipulateReactionDriver(ground,mutate,recovers?(actor,random)=>reactionSpellRecovery(actor,dieRollerFromRandom(random)):undefined,countercast);
 const finish=(state:readonly Combatant[],resolution:EventResolution,random:RandomSource):EventResolution=>{
  if(resolution.status!=='continue')return resolution;
  const prior=resolution.changes??[],working=prior.reduce((s,c)=>mutate(s,c),[...state]);
  const after=disruptionStart(working,random);
  return {...after,changes:[...prior,...after.changes??[]],events:[...resolution.events??[],...after.events??[]]};
 };
 return {
  open(state:readonly Combatant[],action:PreparedAction,random:RandomSource):EventResolution{
   const caster=state.find(c=>c.id===request.actorId),instance=action.context.instance;
   const window=!caster||!instance?undefined:castingSpell==='concentrate'?concentrateThreats(state,caster,ground).length?CONCENTRATE_WINDOW:undefined:(typeof castingSpell==='boolean'?castingSpell:spellActionTraits(castingSpell).includes('manipulate'))&&manipulateThreats(state,caster,ground).length?'equipment-manipulate':rangedAttack&&rangedAttackThreats(state,caster,ground).length?'ranged-attack':undefined;
   const started:RuleEvent={id:request.id+':cast-trigger',type:'action.started',transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:[request.actorId],instance,data:{window:window??'cast-counteract'}};
   if(!window&&(!countercast||!ground.strike||!caster||!instance||!castCounterChoices(state,started,countercast,ground.strike).length))return disruptionStart(state,random);
   const result=driver.open([...state],action,started,random).resolution as EventResolution;
   return finish(state,{...result,events:[started,...result.events??[]]},random);
  },
  resume(state:readonly Combatant[],action:PreparedAction,continuation:Json,response:ReactionDecision,random:RandomSource):EventResolution{
   return finish(state,driver.resume([...state],action,continuation,response,random).resolution as EventResolution,random);
  },
 };
}
