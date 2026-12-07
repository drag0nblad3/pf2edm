import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {heldDamageEffect,morayHoldModifiers,type HeldDamagePolicy} from './heldDamageDefinitions';
import type {StrikeGeometry} from './atomicStrike';
import {reviewedMorayPharyngealJaws,reviewedHeldTarget,pharyngealJawsBonus} from './monsterGrab';
import {canOfferReaction} from '../../playerRules';

export const MORAY_PHARYNGEAL_JAWS='creature:moray-pharyngeal-jaws';
const source={id:MORAY_PHARYNGEAL_JAWS,kind:'creature' as const,name:'Pharyngeal Jaws'};
export const morayHeldDamagePolicy:HeldDamagePolicy={save:null,die:6,bonus:4,dc:0,damageType:'piercing',attack:false,require:'grabbed',holdModifiers:morayHoldModifiers};
export const morayJawsDefinition:ActionDefinition={id:MORAY_PHARYNGEAL_JAWS,source,automation:'automated',traits:{action:[]},costs:[{id:MORAY_PHARYNGEAL_JAWS+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[heldDamageEffect(MORAY_PHARYNGEAL_JAWS+':effect',morayHeldDamagePolicy)]};
export function morayJawsRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:MORAY_PHARYNGEAL_JAWS,targetIds:[targetId]};}
export function planMorayHeldDamage(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry){
 const hold=reviewedHeldTarget(state,actorId,targetId,g),w=hold&&reviewedMorayPharyngealJaws(hold.a);
 // The printed requirement explicitly names Grabbed. Keep other condition
 // interpretations manual rather than treating an unrelated hold as eligible.
 if(!hold||!w||hold.existing?.name!=='Grabbed'||hold.w.id!==w.id)return;
 if(state.some(c=>c.side==='pc'&&c.hasChampionsReaction&&canOfferReaction(c)))return;
 return {...hold,delta:w.attackBonus-15};
}
export function chooseMorayJaws(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):string|undefined{
 if(a.actionsRemaining<2||!reviewedMorayPharyngealJaws(a))return;
 return state.find(t=>!pharyngealJawsBonus(a,t)&&!!planMorayHeldDamage(state,a.id,t.id,g))?.id;
}
