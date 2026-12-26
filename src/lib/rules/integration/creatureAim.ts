import type {Combatant} from '../../../types/pf2e';
import {blastDamageDice,blastElements} from '../../playerRules';
import {creatureDistanceFt,occupiesSquare} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import type {StrikeGeometry} from './atomicStrike';
import {visiblePlanningTarget} from './boardActionPlanning';
import {elementalBlastDice} from './dedicationCombatEffects';
import {canExtractElement} from './kineticistExtractElement';
import {l4ActionTargets} from './l4ClassFeatActions';
import {L4_CLASS_FEAT_ACTION_SPECS} from './l4ClassFeatActionSpecs';
import {blastActorIssue,blastReachIssue,type BlastActionChoice} from './nativeElementalBlast';
import {freshProduceReaches} from './nativeFreshProduce';
import {oceansBalmReaches} from './nativeOceansBalm';
import type {AreaAbilityAim,AreaAim} from './playerSaveAbilities';
import {blastReachFt} from './weaponInfusion';

/** A junction's movement that follows the blast; its square is asked once the target is confirmed. */
export type BlastMove='step'|'stride'|'water';
/** Abilities with one target, picked on the map before anything is spent. */
export type CreatureAbility={kind:'oceans-balm'|'fresh-produce'|'extract'}|{kind:'feat-target';actionId:string}|{kind:'elemental-blast';blast:BlastActionChoice;after?:BlastMove};
export const isCreatureAbility=(ability:{kind:string}):ability is CreatureAbility=>['oceans-balm','fresh-produce','extract','feat-target','elemental-blast'].includes(ability.kind);

interface Picks {label:string;actions:number;summary:string;issue?:string;legal:readonly Combatant[];use:(targetId:string)=>Partial<AreaAbilityAim>}
function picksFor(state:readonly Combatant[],actor:Combatant,ability:CreatureAbility,g:StrikeGeometry):Picks{
 if(ability.kind==='elemental-blast'){
  const {blast,after}=ability,reach=blastReachFt(blast.mode,blastElements[blast.element].range,blast.infusion);
  return {label:blast.channel?'Channel Elements and Blast':'Elemental Blast',actions:blast.cost,
   summary:[blast.element,blast.infusion?.damageType??blast.damageType,blast.mode].join(' ')+' · '+elementalBlastDice(actor,blastDamageDice)+'d'+blastElements[blast.element].die+' · '+reach+' ft',
   issue:blastActorIssue(actor,blast),legal:state.filter(t=>t.side==='enemy'&&!blastReachIssue(state,actor,t,blast,g)),
   use:targetId=>({blast:{choice:blast,targetId,...(after?{after}:{})}})};
 }
 if(ability.kind==='feat-target'){
  const spec=L4_CLASS_FEAT_ACTION_SPECS.find(s=>s.id===ability.actionId)!;
  return {label:spec.name,actions:spec.cost??1,summary:spec.ally?'One ally':'One creature',legal:l4ActionTargets(state,actor.id,spec.id,g),use:targetId=>({feat:{actionId:spec.id,targetId}})};
 }
 if(ability.kind==='extract')return {label:'Extract Element',actions:1,summary:'A creature of your element within 30 ft: Fortitude DC '+actor.classDC,
  legal:state.filter(t=>canExtractElement(actor,t)&&creatureDistanceFt(actor,t)<=30&&!checkCreatureLine(actor,t,g.tileMap).blocked),use:targetId=>({choice:{kind:'extract',targetId}})};
 const kind=ability.kind,reaches=kind==='oceans-balm'?oceansBalmReaches:freshProduceReaches;
 return {label:kind==='oceans-balm'?'Ocean’s Balm':'Fresh Produce',actions:1,summary:kind==='oceans-balm'?'Heals you or a creature you touch':'Food for you or an ally within 10 ft',
  legal:state.filter(t=>reaches(actor,t,g.tileMap)),use:targetId=>({choice:{kind,targetId}})};
}
export function aimCreature(state:readonly Combatant[],actor:Combatant,ability:CreatureAbility,{aim,targetId}:AreaAim,g:StrikeGeometry):AreaAbilityAim{
 const {label,actions,summary,issue,legal,use}=picksFor(state,actor,ability,g),open=legal.filter(t=>visiblePlanningTarget(actor,t));
 const base={label,actions,summary,around:false,pickable:open.map(t=>t.id),targetIds:[]};
 if(issue)return {...base,issue};
 if(!open.length)return {...base,issue:'No valid target in range'};
 const here=aim?open.filter(t=>occupiesSquare(t,aim.x,aim.y)):[],target=here.find(t=>t.id===targetId)??here[0];
 return target?{...base,targetIds:[target.id],...use(target.id)}:{...base,issue:aim?'Choose an available target':'Choose a target'};
}
