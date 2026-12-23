import type {CharacterSheet,Combatant} from '../../../types/pf2e';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';
import {projectWornSkillState} from './wornItemModifiers';
import {wornItem,wornMatches,wornRevision} from './wornCatalog';

type Mover=Partial<Pick<Combatant,'battleForm'>>&Pick<Combatant,'side'|'companionKind'|'masterCombatantId'|'wornSkillState'|'conditions'>;
/** The wearer's own items. An eidolon shares skill bonuses, never Speeds. */
function movementItems(actor:Mover){
 const state=actor.wornSkillState;
 // A battle form has its own Speeds, which items do not adjust.
 if(actor.battleForm||actor.side!=='pc'||actor.companionKind||actor.masterCombatantId||!state||state.sharedOwner!==undefined||state.revision!==wornRevision||!Array.isArray(state.sourceIds))return [];
 return [...new Set(state.sourceIds)].flatMap(id=>wornItem(id)??[]);
}
/** Bonuses to one Speed. The caller stacks them with every other source. */
export function wornSpeedModifiers(actor:Mover,speed:'land'|'climb'|'swim'|'fly'):NumericModifier[]{
 const options=actor.conditions.map(c=>'self:condition:'+c.name.toLowerCase());
 return movementItems(actor).flatMap(item=>item.speedModifiers.filter(m=>(m.selector===speed+'-speed'||m.selector==='all-speeds')&&wornMatches(m.predicate,options,{}))
  .map(m=>({source:item.id+'/rule:'+m.index,type:m.type,value:m.value})));
}
/** A climb or swim Speed equal to this share of the live land Speed. */
export function wornLandSpeedFraction(actor:Mover,mode:'climb'|'swim'):number|undefined{
 const shares=movementItems(actor).flatMap(item=>item.speeds.filter(s=>s.mode===mode).map(s=>s.landFraction));
 return shares.length?Math.max(...shares):undefined;
}
/** What the character's own confirmed items add to land Speed, for the sheet. */
export const wornLandSpeedBonus=(pc:CharacterSheet):number=>
 stackModifiers(wornSpeedModifiers({side:'pc',conditions:[],wornSkillState:projectWornSkillState(pc)},'land')).total;
