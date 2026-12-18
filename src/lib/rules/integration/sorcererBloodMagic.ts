import type { Combatant, SpellEntry, DegreeOfSuccess } from '../../../types/pf2e';
import type { CastKind } from '../../spellcasting';
import { sorcererBloodline } from '../spellcasting/sorcererAcquisition';
import { normalizeRulesName } from '../../pf2eRulesCompendium';
import { removeCompiledEffect, type CompiledEffectDefinition } from '../effects/compiledEffects';
import { applyLiveCompiledEffect } from './liveCompiledEffects';
import { acquiredClassFeat } from '../../playerClassFeatOwnership';

export interface BloodMagicChoice { id:string; label:string; recipient:'self'|'target'|'anointed'; selectors:readonly string[]; value:number }
/** Anoint Ally (PC2): a self effect may be forgone and granted to the ally
 * carrying the caster's blood rune ('Anointed' condition sourced to them). */
export const ANOINTED_SUFFIX='@anointed';
const choice=(id:string,label:string,recipient:BloodMagicChoice['recipient'],selectors:readonly string[],value:number):BloodMagicChoice=>({id,label,recipient,selectors,value});
const saves=['fortitude','reflex','will'];
/** PC2 blood magic, bounded numeric effects. Non-numeric alternatives remain
 * manual, not silently substituted with these choices. */
const effects:Record<string,readonly BloodMagicChoice[]>={
 Imperial:[choice('imperial-ac','Self: +1 AC','self',['ac'],1),choice('imperial-saves','Self: +1 saves','self',saves,1)],
 Draconic:[choice('draconic-self','Self: +1 AC','self',['ac'],1),choice('draconic-target','Target: +1 AC','target',['ac'],1)],
 Angelic:[choice('angelic-self','Self: +1 saves','self',saves,1),choice('angelic-target','Target: +1 saves','target',saves,1)],
 Aberrant:[choice('aberrant-self','Self: +2 Will','self',['will'],2),choice('aberrant-target','Target: −1 Will','target',['will'],-1)],
 Demonic:[choice('demonic-self','Self: +2 Intimidation','self',['intimidation'],2),choice('demonic-target','Target: −1 AC','target',['ac'],-1)],
 Diabolic:[choice('diabolic-self','Self: +2 Deception','self',['deception'],2)],
 Elemental:[choice('elemental-self','Self: +2 Intimidation','self',['intimidation'],2)],
 Fey:[choice('fey-self','Self: +2 Performance','self',['performance'],2)],
};
export interface BloodMagicCast {spell:SpellEntry;castKind:CastKind;casterIndex:number}
type Owner=Pick<Combatant,'side'|'className'|'playerSubclass'|'level'|'spellcasters'|'focusSpells'|'feats'>;
/** Only a resolved cast plan may supply castKind/index. This guards ownership
 * before choices are shown; a paid cast still needs a resolution outcome. */
export function bloodMagicEligible(actor:Owner,cast:BloodMagicCast):boolean{
 const b=sorcererBloodline(actor.className??'',actor.playerSubclass??'');
 const sp=cast.spell;
 if(actor.side!=='pc'||!b||actor.level<1||sp.isCantrip||sp.isInnate||sp.rank<1||sp.rank>Math.ceil(actor.level/2))return false;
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
 const base=effects[b.label.split(/[ (—]/)[0]]??[];
 if(!acquiredClassFeat(actor,'sorcerer','anoint ally',2))return base;
 return [...base,...base.filter(c=>c.recipient==='self').map(c=>({...c,id:c.id+ANOINTED_SUFFIX,label:c.label.replace(/^Self:/,'Anointed ally:'),recipient:'anointed' as const}))];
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
 clock:{encounterId:string;turnOwnerId:string;applicationId:string}):Combatant[]{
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
 const sourceId='sorcerer:blood-magic:'+originId;
 const definition:CompiledEffectDefinition={source:{id:sourceId,kind:'spell',name:'Blood Magic',origin:'Player Core 2'},duration:{kind:'origin-start-or-elapsed',rounds:1,seconds:6},members:[{id:sourceId+'/rule:'+selected.id,kind:'modifier',selectors:selected.selectors,type:'status',value:selected.value,predicate:{all:[]},requiresEffectTraits:false}]};
 const refreshed=state.map(c=>{
  if(c.id!==recipient.id||!c.compiledEffects)return c;
  const group=c.compiledEffects.groups.find(g=>g.sourceId===sourceId&&g.ownerId===originId);
  return group?{...c,compiledEffects:removeCompiledEffect(c.compiledEffects,group.id,originId).state}:c;
 });
 return applyLiveCompiledEffect(refreshed,definition,{id:clock.applicationId,originId,recipientId:recipient.id,encounterId:clock.encounterId,turnOwnerId:clock.turnOwnerId});
}
