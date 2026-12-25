import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import {hasReviewedWispImmunity} from './wispSpellImmunity';

export const WISP_DARK='creature:wisp-go-dark';
const darkText="Published rule (manual unless separately automated): The will-o'-wisp extinguishes its glow, becoming @UUID[Compendium.pf2e.conditionitems.Item.Invisible]. It can end this effect with another use of this action. If it uses its shock attack while invisible, the arc of electricity lets any observer determine its location, making the will-o'-wisp only @UUID[Compendium.pf2e.conditionitems.Item.Hidden] to all observers until it moves.";
export function ownsWispGoDark(actor:Combatant):boolean{
 return hasReviewedWispImmunity(actor)&&actor.abilities?.filter(a=>a.name==='Go Dark'&&a.actions===1&&a.description===darkText&&a.traits?.length===1&&a.traits[0]==='concentrate').length===1;
}
/** One source-owned effect in the native condition list. Value 1 means
 * invisible with observer-specific known locations; 2 is Shock's temporary
 * all-observer location reveal. Neither state permits ordinary observation. */
export function wispDarkState(actor:Combatant):ConditionInstance|undefined{
 if(!ownsWispGoDark(actor))return;
 const rows=actor.conditions.filter(c=>c.name==='Wisp Go Dark');
 if(rows.length!==1)return;
 const c=rows[0];
 if(c.sourceId!==WISP_DARK||!(c.value===1||c.value===2)||!Array.isArray(c.affectedIds)||c.affectedIds.some(id=>typeof id!=='string'||!id)||new Set(c.affectedIds).size!==c.affectedIds.length)return;
 return c;
}
export function wispVisibilityIssue(actor:Combatant,ids:ReadonlySet<string>):string|undefined{
 if(!actor.conditions.some(c=>c?.name==='Wisp Go Dark'))return;
 const c=wispDarkState(actor);
 if(!c||Object.keys(c).some(k=>!['name','sourceId','value','affectedIds'].includes(k))||c.affectedIds!.some(id=>id===actor.id||!ids.has(id)))return 'Invalid source-owned Wisp visibility state';
}
export function wispUnseenFor(actor:Combatant,observer:Combatant):'hidden'|'undetected'|undefined{
 const dark=wispDarkState(actor);
 if(!dark||actor.conditions.some(c=>c.name==='Champion Revealing Light'||c.name==='Revealing Light'))return;
 return dark.value===2||dark.affectedIds!.includes(observer.id)?'hidden':'undetected';
}
export function clearWispDark(conditions:ConditionInstance[]):ConditionInstance[]{
 return conditions.filter(c=>c.name!=='Wisp Go Dark');
}
export function toggleWispDark(actor:Combatant,known:readonly string[]):ConditionInstance[]{
 if(!ownsWispGoDark(actor))throw Error('Unowned Go Dark');
 if(wispDarkState(actor))return clearWispDark(actor.conditions);
 return [...clearWispDark(actor.conditions),{name:'Wisp Go Dark',sourceId:WISP_DARK,value:1,affectedIds:[...new Set(known.filter(id=>id!==actor.id))]}];
}
export function locateDarkWisp(actor:Combatant,observerId:string):ConditionInstance[]{
 const dark=wispDarkState(actor);
 if(!dark||dark.value===2||observerId===actor.id||dark.affectedIds!.includes(observerId))return actor.conditions;
 return actor.conditions.map(c=>c===dark?{...c,affectedIds:[...dark.affectedIds!,observerId]}:c);
}
export function revealWispShock(actor:Combatant,conditions:ConditionInstance[]):ConditionInstance[]{
 const dark=wispDarkState(actor);
 return dark?conditions.map(c=>c.name==='Wisp Go Dark'?{...c,value:2}:c):conditions;
}
export function afterWispMove(actor:Combatant,conditions:ConditionInstance[]):ConditionInstance[]{
 const dark=wispDarkState(actor);
 return dark?.value===2?conditions.map(c=>c.name==='Wisp Go Dark'?{...c,value:1,affectedIds:[]}:c):conditions;
}

/** Invisible creatures cannot become Observed through ordinary Seek, even
 * on a critical success. The successful observer alone learns the location. */
export function settleWispSeek(actor:Combatant,observerId:string,degree:DegreeOfSuccess):ConditionInstance[]{
 return degree==='success'||degree==='criticalSuccess'?locateDarkWisp(actor,observerId):actor.conditions;
}


// Timed native invisibility uses the same observer-relative visibility contract
// as naturally invisible creatures, without inheriting the Wisp's Shock rule.
export const spellInvisibleState=(actor:Combatant)=>actor.conditions.find(c=>c.name==='Invisible'&&!!c.sourceId&&!!c.applicationId&&(c.value===1||c.value===2));
export const invisibleState=(actor:Combatant)=>spellInvisibleState(actor)??wispDarkState(actor);
/** Powder on an invisible creature: 1 leaves it only hidden, 2 only concealed. */
export const clingingPowder=(actor:Combatant):number=>Math.max(0,...actor.conditions.filter(c=>c.name==='Clinging Powder').map(c=>c.value??1));
export function invisibleUnseenFor(actor:Combatant,observer:Combatant):'hidden'|'undetected'|undefined{
 const powder=clingingPowder(actor),seen=unpowdered(actor,observer);
 return seen&&powder?powder===2?undefined:'hidden':seen;
}
function unpowdered(actor:Combatant,observer:Combatant):'hidden'|'undetected'|undefined{
 const invisible=spellInvisibleState(actor);
 if(!invisible)return wispUnseenFor(actor,observer);
 if(actor.id===observer.id||actor.conditions.some(c=>c.name==='Champion Revealing Light'||c.name==='Revealing Light'||c.name==='Homing Beacon'))return;
 return invisible.affectedIds?.includes(observer.id)?'hidden':'undetected';
}
export function settleInvisibleSeek(actor:Combatant,observerId:string,degree:DegreeOfSuccess):ConditionInstance[]{
 if(degree!=='success'&&degree!=='criticalSuccess')return actor.conditions;
 if(!spellInvisibleState(actor))return settleWispSeek(actor,observerId,degree);
 return actor.conditions.map(c=>c.name==='Invisible'&&c.sourceId&&c.applicationId?{...c,affectedIds:[...new Set([...(c.affectedIds??[]),observerId])]}:c);
}
