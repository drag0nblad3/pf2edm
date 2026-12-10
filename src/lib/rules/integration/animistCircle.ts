import type {CharacterSheet,Combatant,ImportedFeat,SpellEntry} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {GroundGeometry} from './groundMovement';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {validApparitions,primaryVessel,replacePrimaryVessel} from '../../animistApparitions';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';

export const CIRCLE_OF_SPIRITS='feats:M8jbV0il124Ve5oV';
const source={id:CIRCLE_OF_SPIRITS,kind:'feat',name:'Circle of Spirits'} as const;
const traits=['animist','apparition','concentrate'];
const effect='class.primary-apparition';
type Owner={id:string;className?:string;level:number;feats?:readonly ImportedFeat[];side?:string};
export function ownsCircleOfSpirits(a:Owner){
 return a.className==='Animist'&&ownsClassChoice(a,{className:'Animist',level:1,parentId:'class-features:P3rO6yeGY7YbccRG',choiceId:'class-features:Zz7FPvmAaOpebHbu',action:{id:CIRCLE_OF_SPIRITS,cost:1}});
}
export type ApparitionAuthority={ids:readonly string[];focusSpells:readonly SpellEntry[];level:number};
export function apparitionAuthority(pc:CharacterSheet):ApparitionAuthority|undefined{
 if(pc.source!=='builder'||!ownsCircleOfSpirits(pc)||!validApparitions(pc.level,pc.animistApparitions))return;
 const vessel=primaryVessel(pc.animistApparitions!,pc.level);
 if(!vessel||pc.focusSpells.filter(s=>s.publishedSpellSourceId===vessel.publishedSpellSourceId).length!==1)return;
 return {ids:[...pc.animistApparitions!],focusSpells:[...pc.focusSpells],level:pc.level};
}
export function apparitionStateIssue(a:Combatant,trusted:ApparitionAuthority|undefined):string|undefined{
 if(!trusted)return a.animistApparitions===undefined?undefined:'Unowned apparition state';
 if(a.side!=='pc'||a.masterCombatantId||!ownsCircleOfSpirits(a)||a.level!==trusted.level||!validApparitions(a.level,a.animistApparitions))return 'Invalid apparition ownership';
 const ids=a.animistApparitions!;
 if(ids.length!==trusted.ids.length||ids.some(id=>!trusted.ids.includes(id)))return 'Attuned apparitions differ from encounter start';
 const expected=replacePrimaryVessel(trusted.ids,trusted.focusSpells,a.level,ids[0]);
 if(!expected||JSON.stringify(expected.focusSpells)!==JSON.stringify(a.focusSpells))return 'Primary apparition vessel differs from authorized focus spells';
}
export const circleOfSpiritsDefinition:ActionDefinition={id:CIRCLE_OF_SPIRITS,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:CIRCLE_OF_SPIRITS+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:CIRCLE_OF_SPIRITS+':switch',type:effect,data:{}}]};
export function circleIssue(a:Combatant,next:unknown,clock:AbilityClock,ownerId:string|undefined){
 if(a.side!=='pc'||a.masterCombatantId||!ownsCircleOfSpirits(a)||a.defeated||a.id!==ownerId||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Requires the acquired Circle of Spirits on the Animist turn';
 if(!validApparitions(a.level,a.animistApparitions)||typeof next!=='string'||next===a.animistApparitions![0]||!replacePrimaryVessel(a.animistApparitions!,a.focusSpells??[],a.level,next))return 'Choose another attuned apparition';
 if(combatActionRestrictions(a,{id:CIRCLE_OF_SPIRITS,traits}).length||actionDisruption(projectCombatConditions(a),{id:CIRCLE_OF_SPIRITS,traits}))return 'Circle of Spirits is restricted';
 return roundUseIssue(a,CIRCLE_OF_SPIRITS,clock);
}
export function circleRequest(id:string,actorId:string,next:string):ActionRequest{
 return {id,actorId,actionId:CIRCLE_OF_SPIRITS,targetIds:[],choices:{primaryApparition:next}};
}
export function applyCircleChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===change.entityId);
 if(change.type!==effect||change.source.id!==CIRCLE_OF_SPIRITS||!a||typeof d.primary!=='string'||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid apparition change');
 const clock={encounterId:d.encounterId,round:d.round};
 if(circleIssue(a,d.primary,clock,a.id))throw Error('Unavailable apparition change');
 const next=replacePrimaryVessel(a.animistApparitions!,a.focusSpells??[],a.level,d.primary)!;
 return state.map(c=>c.id===a.id?{...spendRoundUse(c,CIRCLE_OF_SPIRITS,clock),...next}:c);
}
export function createCircleHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 function issue(state:readonly Combatant[],i:EffectInvocation){
  const ctx=i.action.context,a=state.find(c=>c.id===ctx.actorId),s=g?.strike;
  return !s||!a||ctx.instance?.mode!=='ordinary'?'Requires supported ordinary encounter turn':circleIssue(a,ctx.facts['animist.primary'],{encounterId:s.encounter.id,round:s.round},s.turnOwnerId);
 }
 return {type:effect,validate(state,i){const reason=issue(state,i);return reason?[{code:'circle-unavailable',ruleId:CIRCLE_OF_SPIRITS,message:reason,source}]:[];},
 begin(state,i){if(issue(state,i))throw Error('Circle of Spirits unavailable');const s=g!.strike!,ctx=i.action.context;
  return {status:'continue',changes:[{id:i.occurrenceId,type:effect,entityId:ctx.actorId,source,data:{primary:ctx.facts['animist.primary'],encounterId:s.encounter.id,round:s.round}}],events:[],trace:[]};}};
}
