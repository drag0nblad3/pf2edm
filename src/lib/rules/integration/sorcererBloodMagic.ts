import type {MapChoiceSquare} from './boardMapChoice';
import type { Combatant, SpellEntry, DegreeOfSuccess } from '../../../types/pf2e';
import type { CastKind } from '../../spellcasting';
import { sorcererBloodline } from '../spellcasting/sorcererAcquisition';
import { normalizeRulesName } from '../../pf2eRulesCompendium';
import { removeCompiledEffect, type CompiledEffectDefinition } from '../effects/compiledEffects';
import { applyLiveCompiledEffect } from './liveCompiledEffects';
import { acquiredClassFeat } from '../../playerClassFeatOwnership';
import type { CombatEncounterData, GridTile } from '../../../types/pf2e';
import { reactionStepPlans } from './publishedScuttle';
import { projectGroundMove } from './groundMovement';
import { settleRadialForcedMovement } from '../combat/legacyBoardMovement';
import { tileKey } from '../combat/gridGeometry';
import { grantCombatTemporaryHp } from './combatTemporaryHp';
import { applyCombatDamage } from './combatDamage';

export interface BloodMagicChoice { id:string; label:string; recipient:'self'|'target'|'anointed'; selectors:readonly string[]; value:number; movement?:'step'|'move-target'; tempHpPerRank?:number; damagePerRank?:{type:string;perRank:number} }
/** Propelling Sorcery (PC2): a free Step to a chosen square, or the target
 * moved 5 feet in a chosen grid direction. Chosen with the cast. */
export type BloodMove={x:number;y:number}|{vector:readonly [number,number]};
export function bloodMoveChoice(value:unknown):BloodMove|undefined{
 if(!value||typeof value!=='object')return undefined;
 const v=value as Record<string,unknown>;
 if(Array.isArray(v.vector)&&v.vector.length===2){
  const [dx,dy]=v.vector.map(Number);
  return [dx,dy].every(n=>n===-1||n===0||n===1)&&(dx||dy)?{vector:[dx,dy]}:undefined;
 }
 return Number.isSafeInteger(v.x)&&Number.isSafeInteger(v.y)?{x:v.x as number,y:v.y as number}:undefined;
}
const propelling=[{id:'propelling-step',label:'Propelling Sorcery: Step (free)',recipient:'self',selectors:[],value:0,movement:'step'},
 {id:'propelling-move',label:'Propelling Sorcery: move the target 5 feet',recipient:'target',selectors:[],value:0,movement:'move-target'}] as const satisfies readonly BloodMagicChoice[];
/** Anoint Ally (PC2): a self effect may be forgone and granted to the ally
 * carrying the caster's blood rune ('Anointed' condition sourced to them). */
export const ANOINTED_SUFFIX='@anointed';
const choice=(id:string,label:string,recipient:BloodMagicChoice['recipient'],selectors:readonly string[],value:number):BloodMagicChoice=>({id,label,recipient,selectors,value});
const saves=['fortitude','reflex','will'];
/** PC2 & Battlecry! blood magic, bounded numeric, temp HP, and damage effects.
 * Non-numeric alternatives remain manual, not silently substituted with these choices. */
const effects:Record<string,readonly BloodMagicChoice[]>={
 Imperial:[choice('imperial-ac','Self: +1 AC','self',['ac'],1),choice('imperial-saves','Self: +1 saves','self',saves,1)],
 Draconic:[choice('draconic-self','Self: +1 AC','self',['ac'],1),choice('draconic-target','Target: +1 AC','target',['ac'],1)],
 Angelic:[choice('angelic-self','Self: +1 saves','self',saves,1),choice('angelic-target','Target: +1 saves','target',saves,1)],
 Aberrant:[choice('aberrant-self','Self: +2 Will','self',['will'],2),choice('aberrant-target','Target: −1 Will','target',['will'],-1)],
 Demonic:[choice('demonic-self','Self: +2 Intimidation','self',['intimidation'],2),choice('demonic-target','Target: −1 AC','target',['ac'],-1)],
 Diabolic:[choice('diabolic-self','Self: +2 Deception','self',['deception'],2)],
 Elemental:[choice('elemental-self','Self: +2 Intimidation','self',['intimidation'],2)],
 Fey:[choice('fey-self','Self: +2 Performance','self',['performance'],2)],
 Undead:[{id:'undead-self',label:'Self: temp HP equal to spell rank',recipient:'self',selectors:[],value:0,tempHpPerRank:1},{id:'undead-target',label:'Target: 1 void damage per spell rank',recipient:'target',selectors:[],value:0,damagePerRank:{type:'void',perRank:1}}],
 Aesir:[choice('aesir-self','Self: +2 Reflex','self',['reflex'],2),{id:'aesir-target',label:'Target: 1 electricity damage per spell rank',recipient:'target',selectors:[],value:0,damagePerRank:{type:'electricity',perRank:1}}],
};
export interface BloodMagicCast {spell:SpellEntry;castKind:CastKind;casterIndex:number}
type Owner=Pick<Combatant,'side'|'className'|'playerSubclass'|'level'|'spellcasters'|'focusSpells'|'feats'>&Partial<Pick<Combatant,'playerHeritage'>>;
/** Ancestral Blood Magic (APG, feats:avCmIwmwJH7d7gri): a non-cantrip innate
 * spell gained from an owned ancestry feat or heritage triggers blood magic. */
function ancestralInnateEligible(actor:Owner,cast:BloodMagicCast):boolean{
 if(cast.castKind!=='innate'||!cast.spell.isInnate||cast.spell.isCantrip||cast.spell.rank<1)return false;
 if(!acquiredClassFeat(actor,'sorcerer','ancestral blood magic',1))return false;
 const pool=actor.spellcasters?.[cast.casterIndex];
 if(!pool||pool.castingType!=='innate')return false;
 const spellName=normalizeRulesName(cast.spell.name);
 if(!pool.spells.some(s=>s.isInnate&&!s.isCantrip&&s.rank>=1&&normalizeRulesName(s.name)===spellName))return false;
 const baseName=pool.name.endsWith(' (Innate)')?normalizeRulesName(pool.name.slice(0,-' (Innate)'.length)):normalizeRulesName(pool.name);
 if(actor.playerHeritage&&normalizeRulesName(actor.playerHeritage)===baseName)return true;
 return Boolean(actor.feats?.some(f=>f.category==='Ancestry'&&
  ((pool.grantedByFeatSourceId&&f.publishedFeatSourceId===pool.grantedByFeatSourceId)||normalizeRulesName(f.name)===baseName)));
}
/** Only a resolved cast plan may supply castKind/index. This guards ownership
 * before choices are shown; a paid cast still needs a resolution outcome. */
export function bloodMagicEligible(actor:Owner,cast:BloodMagicCast):boolean{
 const b=sorcererBloodline(actor.className??'',actor.playerSubclass??'');
 const sp=cast.spell;
 if(actor.side!=='pc'||!b||actor.level<1||sp.isCantrip||sp.rank<1||sp.rank>Math.ceil(actor.level/2))return false;
 if(sp.isInnate)return ancestralInnateEligible(actor,cast);
 const name=normalizeRulesName(sp.name);
 if(cast.castKind==='focus')return sp.isFocus===true&&name===normalizeRulesName(b.focus)&&Boolean(actor.focusSpells?.some(s=>s.isFocus&&normalizeRulesName(s.name)===name));
 if(cast.castKind!=='spontaneous'||sp.isFocus)return false;
 const pools=actor.spellcasters??[];
 const matching=pools.filter(p=>p.castingType==='spontaneous'&&p.ability==='cha'&&p.tradition===b.tradition);
 return matching.length===1&&matching[0]===pools[cast.casterIndex]&&
 b.gifts.slice(1).some((n,i)=>i+1<=sp.rank&&i+1<=Math.ceil(actor.level/2)&&normalizeRulesName(n)===name)&&
 Boolean(matching[0].spells.some(s=>!s.isFocus&&!s.isCantrip&&!s.isInnate&&normalizeRulesName(s.name)===name));
}
export function bloodMagicChoices(actor:Owner,cast:BloodMagicCast):readonly BloodMagicChoice[]{
 if(!bloodMagicEligible(actor,cast))return [];
 const b=sorcererBloodline(actor.className??'',actor.playerSubclass??'')!;
 const base=[...effects[b.label.split(/[ (—]/)[0]]??[],...(acquiredClassFeat(actor,'sorcerer','propelling sorcery',2)?propelling:[])];
 if(!acquiredClassFeat(actor,'sorcerer','anoint ally',2))return base;
 return [...base,...base.filter(c=>c.recipient==='self'&&!c.movement).map(c=>({...c,id:c.id+ANOINTED_SUFFIX,label:c.label.replace(/^Self:/,'Anointed ally:'),recipient:'anointed' as const}))];
}
/** The living ally holding this caster's current blood rune, if any. */
export function anointedAlly(state:readonly Combatant[],originId:string):Combatant|undefined{
 return state.find(c=>c.id!==originId&&!c.defeated&&c.conditions.some(k=>k.name==='Anointed'&&k.sourceId===originId));
}
export function bloodMagicChoice(actor:Owner,cast:BloodMagicCast,id:string):BloodMagicChoice|undefined{
 return bloodMagicChoices(actor,cast).find(c=>c.id===id);
}
/** Settle after the initial spell outcome, never on disrupted casts. The
 * caller owns the spell transaction and records its chosen option before
 * rolling. One recipient per cast. Reapplication refreshes the same
 * origin's effect; overlapping effects from other origins stack normally. */
export function settleBloodMagicModifier(state:readonly Combatant[],originId:string,targetId:string,cast:BloodMagicCast,id:string,
 outcome:{kind:'save'|'attack'|'no-check';degree?:DegreeOfSuccess;completed:boolean},
 clock:{encounterId:string;turnOwnerId:string;applicationId:string},
 board?:{encounter:CombatEncounterData;tileMap:Map<string,GridTile>;move?:unknown}):Combatant[]{
 const origin=state.find(c=>c.id===originId),target=state.find(c=>c.id===targetId);
 if(!origin||!target||!outcome.completed)return [...state];
 const selected=bloodMagicChoice(origin,cast,id);
 if(!selected||origin.defeated||clock.turnOwnerId!==originId)return [...state];
 const recipient=selected.recipient==='self'?origin:selected.recipient==='anointed'?anointedAlly(state,originId):target;
 if(!recipient||recipient.defeated)return [...state];
 if(recipient.side!==origin.side){
  const success=outcome.kind==='save'?(outcome.degree==='failure'||outcome.degree==='criticalFailure'):outcome.kind==='attack'?(outcome.degree==='success'||outcome.degree==='criticalSuccess'):false;
  if(!success)return [...state];
 }
 // The cast is the sorcerer's most recent action; record whether it granted them blood magic (Bleed Out).
 const recorded=recordBloodMagicCast(state,origin,cast,recipient.id===origin.id);
 if(selected.movement)return board?settleBloodMove(recorded,origin,recipient,selected.movement,bloodMoveChoice(board.move),board):recorded;
 const spellRank=Math.max(1,Math.min(cast.spell.rank,Math.ceil(origin.level/2)));
 if(selected.tempHpPerRank){
  const amount=spellRank*selected.tempHpPerRank;
  return recorded.map(c=>c.id===recipient.id?grantCombatTemporaryHp(c,amount,'Blood Magic',amount>c.tempHp,undefined,origin.id):c);
 }
 if(selected.damagePerRank){
  const rawDamage=spellRank*selected.damagePerRank.perRank;
  return applyCombatDamage(recorded,{targetId:recipient.id,rawDamage,damageType:selected.damagePerRank.type,extra:{attackerId:origin.id,spell:true,magical:true}},clock.turnOwnerId,()=>10).state;
 }
 const sourceId='sorcerer:blood-magic:'+originId;
 const definition:CompiledEffectDefinition={source:{id:sourceId,kind:'spell',name:'Blood Magic',origin:'Player Core 2'},duration:{kind:'origin-start-or-elapsed',rounds:1,seconds:6},members:[{id:sourceId+'/rule:'+selected.id,kind:'modifier',selectors:selected.selectors,type:'status',value:selected.value,predicate:{all:[]},requiresEffectTraits:false}]};
 const refreshed=recorded.map(c=>{
  if(c.id!==recipient.id||!c.compiledEffects)return c;
  const group=c.compiledEffects.groups.find(g=>g.sourceId===sourceId&&g.ownerId===originId);
  return group?{...c,compiledEffects:removeCompiledEffect(c.compiledEffects,group.id,originId).state}:c;
 });
 return applyLiveCompiledEffect(refreshed,definition,{id:clock.applicationId,originId,recipientId:recipient.id,encounterId:clock.encounterId,turnOwnerId:clock.turnOwnerId});
}

/** The legal destinations or directions for a Propelling Sorcery choice. */
export function bloodMoveIssue(state:readonly Combatant[],originId:string,choice:BloodMagicChoice,move:unknown,board:{encounter:CombatEncounterData;tileMap:Map<string,GridTile>}):string|undefined{
 if(!choice.movement)return move===undefined?undefined:'Unexpected blood magic movement';
 const m=bloodMoveChoice(move),origin=state.find(c=>c.id===originId);
 if(!m||!origin)return 'Choose where Propelling Sorcery moves';
 if(choice.movement==='step')return 'x' in m&&stepPlan(state,origin,m,board)?undefined:'Propelling Sorcery needs a safe adjacent Step destination';
 return 'vector' in m?undefined:'Propelling Sorcery needs a direction for the target';
}
function stepPlan(state:readonly Combatant[],origin:Combatant,m:{x:number;y:number},board:{encounter:CombatEncounterData;tileMap:Map<string,GridTile>}){
 return reactionStepPlans(state,origin,{encounter:board.encounter,tileMap:board.tileMap}).find(p=>p.path.at(-1)===tileKey(m.x,m.y));
}
function settleBloodMove(state:readonly Combatant[],origin:Combatant,recipient:Combatant,kind:'step'|'move-target',m:BloodMove|undefined,board:{encounter:CombatEncounterData;tileMap:Map<string,GridTile>}):Combatant[]{
 if(!m)return [...state];
 if(kind==='step'){
  const plan='x' in m?stepPlan(state,origin,m,board):undefined;
  return plan?projectGroundMove(state,origin.id,plan,{encounter:board.encounter,tileMap:board.tileMap}):[...state];
 }
 if(!('vector' in m)||recipient.id===origin.id)return [...state];
 return settleRadialForcedMovement(state,origin.id,recipient.id,{direction:'away',feet:5},board.encounter,board.tileMap,{vector:m.vector,hazardsDisabled:false}).state;
}
const COMPASS:readonly [string,[number,number]][]=[['north',[0,-1]],['northeast',[1,-1]],['east',[1,0]],['southeast',[1,1]],['south',[0,1]],['southwest',[-1,1]],['west',[-1,0]],['northwest',[-1,-1]]];
/** Every legal Propelling Sorcery movement, for the player to pick: each safe
 * Step square for the caster, or each direction to move the target. */
export function bloodMoveOptions(state:readonly Combatant[],originId:string,choice:BloodMagicChoice|undefined,board:{encounter:CombatEncounterData;tileMap:Map<string,GridTile>}):{label:string;value:BloodMove;square?:MapChoiceSquare}[]{
 const origin=state.find(c=>c.id===originId);
 if(!origin||!choice?.movement)return [];
 if(choice.movement==='move-target')return COMPASS.map(([name,vector])=>({label:'Move the target 5 ft '+name,value:{vector}}));
 return reactionStepPlans(state,origin,{encounter:board.encounter,tileMap:board.tileMap}).map(p=>{const [x,y]=p.path.at(-1)!.split(',').map(Number);return {label:'Step to square '+(x+1)+', '+(y+1),value:{x,y},square:{x,y,group:'Step'}};});
}

function recordBloodMagicCast(state:readonly Combatant[],origin:Combatant,cast:BloodMagicCast,self:boolean):Combatant[]{
 const spellRank=Math.max(1,Math.min(cast.spell.rank,Math.ceil(origin.level/2)));
 return state.map(c=>c.id===origin.id?{...c,mostRecentAction:{kind:'spell-cast',spellRank,casterIndex:cast.casterIndex,cantrip:!!cast.spell.isCantrip,grantedSelfBloodMagic:self,...(c.mostRecentAction?.damageTypes?{damageTypes:c.mostRecentAction.damageTypes}:{})}}:c);
}
/** Blood Rising (PC2 sorcerer L1 reaction): when a creature targets you with a
 * spell of your bloodline's tradition, generate a numeric blood magic effect
 * you know on yourself or that creature. A bonus to the triggering save
 * applies to it; the effect lasts until the start of your next turn. */
export function bloodRisingChoices(actor:Owner&Pick<Combatant,'feats'>,tradition:string|undefined):readonly BloodMagicChoice[]{
 const b=sorcererBloodline(actor.className??'',actor.playerSubclass??'');
 if(actor.side!=='pc'||!b||!tradition||b.tradition!==tradition||!acquiredClassFeat(actor,'sorcerer','blood rising',1))return [];
 return (effects[b.label.split(/[ (—]/)[0]]??[]).filter(c=>c.selectors.length>0);
}
export function settleBloodRising(state:readonly Combatant[],sorcererId:string,choiceId:string,tradition:string|undefined,triggerOriginId:string|undefined,clock:{encounterId:string;turnOwnerId:string;applicationId:string}):Combatant[]{
 const origin=state.find(c=>c.id===sorcererId);
 const selected=origin?bloodRisingChoices(origin,tradition).find(c=>c.id===choiceId):undefined;
 const recipient=selected?.recipient==='self'?origin:state.find(c=>c.id===triggerOriginId);
 if(!origin||!selected||!recipient||recipient.defeated)throw Error('Blood Rising unavailable');
 const sourceId='sorcerer:blood-magic:'+sorcererId+':rising';
 const definition:CompiledEffectDefinition={source:{id:sourceId,kind:'spell',name:'Blood Magic (Blood Rising)',origin:'Player Core 2'},duration:{kind:'origin-start-or-elapsed',rounds:1,seconds:6},members:[{id:sourceId+'/rule:'+selected.id,kind:'modifier',selectors:selected.selectors,type:'status',value:selected.value,predicate:{all:[]},requiresEffectTraits:false}]};
 const refreshed=state.map(c=>{
  const group=c.compiledEffects?.groups.find(g=>g.sourceId===sourceId&&g.ownerId===sorcererId);
  return group&&c.compiledEffects?{...c,compiledEffects:removeCompiledEffect(c.compiledEffects,group.id,sorcererId).state}:c;
 });
 // "Until the beginning of your next turn": bind the origin-start clock as the
 // sorcerer's own (one start boundary away), since the reaction comes off-turn.
 return applyLiveCompiledEffect(refreshed,definition,{id:clock.applicationId,originId:sorcererId,recipientId:recipient.id,encounterId:clock.encounterId,turnOwnerId:sorcererId});
}
