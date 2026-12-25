import {applyCombatConditionGrants} from './combatConditionGrants';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {getConditionValue,hasCondition,removeCondition} from '../combat/conditionState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {magicShieldHardness} from '../../playerRules';

/** The layers left in an amped Shield. It outlasts each raised shield, and
 * Sustaining it raises the shield again. */
export const LAYERED_SHIELD='Layered Shield' as const;
/** Read the active spell barrier; no physical shield item is required. */
export function magicShieldHardnessFor(actor:Combatant):number|undefined{
 const hardness=getConditionValue(actor,'Magic Shield');
 return hasCondition(actor,'Magic Shield')&&Number.isSafeInteger(hardness)&&hardness>0?hardness:undefined;
}
const layersOf=(holder:Combatant,shield:ConditionInstance)=>holder.conditions.find(c=>c.name===LAYERED_SHIELD&&c.sourceId===shield.sourceId);
/** Hardness when one, two or three layers break together. */
const LAYER_HARDNESS=[(h:number)=>h,(h:number)=>Math.floor(h*1.5),(h:number)=>h*2] as const;
export const isMagicShieldHardness=(base:number,hardness:unknown):boolean=>LAYER_HARDNESS.some(of=>of(base)===hardness);
export const magicShieldBlockAction=(layers:number):string=>'reaction:magic-shield-block'+(layers>1?':'+layers:'');
export interface MagicShieldBlock {actionId:string;reactorId:string;layers:number;hardness:number}
/** Whoever cast the shield blocks with it, using their own reaction, even when an ally holds it. */
export function magicShieldBlocks(state:readonly Combatant[],holder:Combatant):MagicShieldBlock[]{
 const base=magicShieldHardnessFor(holder),shield=holder.conditions.find(c=>c.name==='Magic Shield');
 if(base===undefined||!shield)return [];
 const blocker=state.find(c=>c.id===shield.sourceId)??holder;
 if(blocker.side!=='pc'||blocker.defeated||!combatReactionEligible(blocker))return [];
 return LAYER_HARDNESS.slice(0,layersOf(holder,shield)?.value??1).map((of,i)=>({actionId:magicShieldBlockAction(i+1),reactorId:blocker.id,layers:i+1,hardness:of(base)}));
}
/** Shared paid response. Trigger authority and event-only hardness settlement
 * belong to the caller. The shield drops; once no layer is left its caster
 * cannot cast it again for 10 minutes. */
export function consumeMagicShieldBlock(state:readonly Combatant[],holderId:string,hardness:number,nowSeconds?:number):Combatant[]|undefined{
 const holder=state.find(c=>c.id===holderId),block=holder&&magicShieldBlocks(state,holder).find(b=>b.hardness===hardness);
 if(!holder||!block)return;
 if(nowSeconds!==undefined&&(!Number.isSafeInteger(nowSeconds)||nowSeconds<0||!Number.isSafeInteger(nowSeconds+600)))throw Error('Invalid Shield cooldown clock');
 const layered=layersOf(holder,holder.conditions.find(c=>c.name==='Magic Shield')!),left=(layered?.value??1)-block.layers;
 return state.map(c=>{
  let next=c;
  if(c.id===holderId)next={...next,conditions:removeCondition(c.conditions,'Magic Shield').flatMap(k=>k!==layered?[k]:left>0?[{...k,value:left}]:[])};
  if(c.id!==block.reactorId)return next;
  next=spendCombatReaction(next);
  return left>0?next:applyCombatConditionGrants({...next,conditions:removeCondition(next.conditions,'Shield Spell Immunity')},[{name:'Shield Spell Immunity',...(nowSeconds===undefined?{durationRounds:100}:{expiresAtSeconds:nowSeconds+600})}],undefined,undefined,false,nowSeconds);
 });
}
/** Sustaining the amped spell raises the shield until its caster's next turn. */
export function raiseLayeredShield(holder:Combatant,layered:ConditionInstance,caster:Combatant|undefined):Combatant{
 if(layered.sustainBenefit!=='raise-shield'||!caster)return holder;
 return {...holder,conditions:[...removeCondition(holder.conditions,'Magic Shield'),{name:'Magic Shield',value:magicShieldHardness(caster.level),durationRounds:1,expiresOnId:caster.id,expiresAt:'start',sourceId:caster.id,...(layered.applicationId?{applicationId:layered.applicationId}:{})}]};
}
