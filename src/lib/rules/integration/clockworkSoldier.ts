import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';

export const clockworkSoldierRoot='pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm';
export const CLOCKWORK_HALBERD='aNoJsFxQdiX8ZDqx';
export const ACTIVATE_DEFENSES='creature:clockwork-activate-defenses';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const source={id:ACTIVATE_DEFENSES,kind:'creature' as const,name:'Activate Defenses'};
const description="Published rule (manual unless separately automated): One of the soldier's external plates extends on a mechanical actuator to defend the soldier or an adjacent creature of the soldier's choice. The creature gains a +2 circumstance bonus to AC until the start of the soldier's next turn or until it is no longer adjacent to the soldier, whichever comes first. The soldier can have no more than one plate extended at a time.\n\n@UUID[Compendium.pf2e.bestiary-effects.Item.Effect: Activate Defenses]";
type Owner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'weapons'>>;
function owns(a:Owner){const r=a.monsterSaveRoot;return a.side==='enemy'&&r?.parentId===clockworkSoldierRoot&&r.revision===revision&&r.actorId===a.id&&r.placementId===a.sourceEnemyId&&!!r.placementId;}
/** Pinned actor's single +1 ordinary-material halberd, with no property runes. */
export function reviewedClockworkHalberd(a:Owner,w:WeaponAttack):boolean{
 return owns(a)&&a.weapons?.filter(v=>v.id===CLOCKWORK_HALBERD).length===1&&w.id===CLOCKWORK_HALBERD&&!w.isRanged&&w.reachFt===10&&w.damageType==='piercing'&&w.damageDice===1&&w.damageDie===10&&[-2,0,2].includes(w.attackBonus-17)&&w.damageBonus===10+w.attackBonus-17&&w.traits.length===3&&['magical','reach-10','versatile-s'].every(t=>w.traits.includes(t))&&!w.attackEffects?.length&&!w.propertyRunes.length&&w.damageComponents?.length===1&&w.damageComponents[0].type==='piercing'&&w.damageComponents[0].formula==='1d10+10'&&!w.damageComponents[0].category;
}
export function reviewedClockworkDefenses(a:Combatant):boolean{
 return owns(a)&&a.abilities?.filter(v=>v.name==='Activate Defenses').length===1&&a.abilities.some(v=>v.name==='Activate Defenses'&&v.actions===1&&v.type==='manual'&&v.traits?.length===0&&v.description===description);
}
/** Self-only route. Adjacent ally coverage requires continuous adjacency removal. */
export function clockworkDefenseIssue(a:Combatant):string|undefined{
 if(!reviewedClockworkDefenses(a)||a.defeated||a.currentHp<=0)return 'Exact living Clockwork Soldier source required';
 if(a.conditions.some(c=>c.name==='Clockwork Defenses'))return 'A defensive plate is already extended';
 if(combatActionRestrictions(a,{id:ACTIVATE_DEFENSES,traits:[]}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Cannot activate defenses';
}
export function clockworkDefenseAC(a:Combatant):number{
 if(!reviewedClockworkDefenses(a)||a.defeated)return 0;
 const rows=a.conditions.filter(c=>c.name==='Clockwork Defenses');
 return rows.length===1&&rows[0].sourceId===ACTIVATE_DEFENSES&&rows[0].value===2&&rows[0].durationRounds===1&&rows[0].expiresOnId===a.id&&rows[0].expiresAt==='start'?2:0;
}
export const clockworkDefenseDefinition:ActionDefinition={id:ACTIVATE_DEFENSES,source,automation:'automated',traits:{action:[]},costs:[{id:ACTIVATE_DEFENSES+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:ACTIVATE_DEFENSES+':effect',type:ACTIVATE_DEFENSES,data:{}}]};
export function clockworkDefenseRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:ACTIVATE_DEFENSES,targetIds:[]};}
export function applyClockworkDefense(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId);
 if(change.type!=='clockwork.defense'||change.source.id!==ACTIVATE_DEFENSES||!a||clockworkDefenseIssue(a))throw Error('Invalid Clockwork defense delta');
 return state.map(c=>c.id===a.id?{...c,conditions:[...c.conditions,{name:'Clockwork Defenses',sourceId:ACTIVATE_DEFENSES,value:2,durationRounds:1,expiresOnId:a.id,expiresAt:'start'}]}:c);
}
export function createClockworkDefenseHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const valid=(state:readonly Combatant[],id:string)=>{const a=state.find(c=>c.id===id);return a&&a.id===g.turnOwnerId&&!clockworkDefenseIssue(a);};
 return {type:ACTIVATE_DEFENSES,validate(state,i){return valid(state,i.action.context.actorId)?[]:[{code:'clockwork-defense-unavailable',ruleId:ACTIVATE_DEFENSES,message:'Reviewed soldier on its turn with no extended plate required',source}];},
 begin(state,i){const id=i.action.context.actorId;if(!valid(state,id))throw Error('Clockwork defense unavailable');
 return {status:'continue',changes:[{id:i.occurrenceId+':plate',type:'clockwork.defense',entityId:id,source,data:{}}],events:[],trace:[{phase:'effect',ruleId:ACTIVATE_DEFENSES,outcome:'applied',detail:'+2 circumstance AC until start of next turn',source}]};}};
}
