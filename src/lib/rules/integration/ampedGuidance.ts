import {noteCast} from './recentCasts';
import type {Combatant,GridTile} from '../../../types/pf2e';
import type {ReactionChoice,StateChange} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {isPsychicMainCaster,ownsPsiCantrip} from '../spellcasting/psychicCantrips';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';

/** Guidance's amp (The Infinite Eye): a reaction and 1 Focus Point when an ally within
 * 120 feet fails or critically fails and +1 status would change that. It neither causes
 * nor heeds Guidance's immunity. The bonus is +2 once the cantrip reaches 6th rank. */
export const AMPED_GUIDANCE='reaction:amped-guidance',AMPED_GUIDANCE_PAYMENT='strike.amped-guidance';
const source={id:'spells:izcxFQFwf3woCnFs',kind:'spell' as const,name:'Guidance'};
export const ampedGuidanceBonus=(caster:Pick<Combatant,'level'>):NumericModifier=>({source:source.id,type:'status',value:caster.level>=11?2:1});
type Windows={tileMap:ReadonlyMap<string,GridTile>;outcomeWindows?:boolean};
export const failed=(degree:string)=>degree==='failure'||degree==='criticalFailure';
const action={id:AMPED_GUIDANCE,traits:['cantrip','concentrate'],reaction:true};
const focusLeft=(a:Combatant)=>(a.focusPointsCurrent??0)-(a.daily?.graveFocusRestricted?1:0)-(a.daily?.restrictedFocus?1:0);
const ready=(a:Combatant,ally:Combatant)=>a.side==='pc'&&ally.side===a.side&&a.id!==ally.id&&!a.masterCombatantId&&!a.defeated&&a.currentHp>0&&focusLeft(a)>0&&
 !!a.spellcasters?.some(sc=>isPsychicMainCaster(a,sc)&&sc.spells.some(s=>s.name==='Guidance'&&ownsPsiCantrip(a,sc,s)))&&
 combatReactionEligible(a,action)&&creatureDistanceFt(a,ally)<=120;
/** Every psychic who could still save this ally's roll. */
export const ampedGuidanceCasters=(state:readonly Combatant[],allyId:string,tileMap:ReadonlyMap<string,GridTile>):Combatant[]=>{
 const ally=state.find(a=>a.id===allyId);
 return ally&&!ally.defeated?state.filter(a=>ready(a,ally)&&!checkCreatureLine(a,ally,tileMap as Map<string,GridTile>,120).blocked):[];
};
/** The reactions to offer on an ally's failed check, given what the bonus would make of it. */
export const guidedChoices=(state:readonly Combatant[],allyId:string,g:Windows|undefined,eventId:string,degree:string,lifted:(bonus:NumericModifier)=>string):ReactionChoice[]=>
 !g?.outcomeWindows||!failed(degree)?[]:ampedGuidanceCasters(state,allyId,g.tileMap).filter(c=>lifted(ampedGuidanceBonus(c))!==degree)
  .map(c=>({id:JSON.stringify([eventId,c.id,'amped-guidance']),eventId,reactorId:c.id,actionId:AMPED_GUIDANCE}));
export function payAmpedGuidance(state:readonly Combatant[],casterId:unknown,allyId:string):Combatant[]{
 const caster=state.find(a=>a.id===casterId),ally=state.find(a=>a.id===allyId);
 if(!caster||!ally||!ready(caster,ally))throw Error('Amped Guidance unavailable');
 return noteCast(state.map(a=>a.id===caster.id?{...spendCombatReaction(a,action),focusPointsCurrent:(a.focusPointsCurrent??0)-1}:a),caster.id);
}
export const ampedGuidancePayment=(id:string,casterId:string,allyId:string,eventId:string):StateChange=>({id,type:AMPED_GUIDANCE_PAYMENT,entityId:casterId,source,data:{allyId,eventId}});
export function applyAmpedGuidancePayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 if(change.source.id!==source.id||typeof change.data.eventId!=='string')throw Error('Invalid amped Guidance payment');
 return payAmpedGuidance(state,change.entityId,String(change.data.allyId));
}
