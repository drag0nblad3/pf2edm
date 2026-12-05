import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';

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
type Plate=Combatant['conditions'][number];
const validPlate=(c:Plate,ownerId:string)=>c.name==='Clockwork Defenses'&&c.sourceId===ACTIVATE_DEFENSES&&c.value===2&&c.durationRounds===1&&c.expiresOnId===ownerId&&c.expiresAt==='start';
const adjacent=(a:Combatant,t:Combatant)=>a.id===t.id||a.zFt===t.zFt&&withinCreatureReach(a,t,5);
const living=(a:Combatant)=>!a.defeated&&a.currentHp>0;
export function clockworkDefenseIssue(a:Combatant,state:readonly Combatant[]=[a]):string|undefined{
 if(!reviewedClockworkDefenses(a)||!living(a))return 'Exact living Clockwork Soldier source required';
 if(state.some(t=>t.conditions?.some(c=>validPlate(c,a.id))))return 'A defensive plate is already extended';
 if(combatActionRestrictions(a,{id:ACTIVATE_DEFENSES,traits:[]}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Cannot activate defenses';
}
export function clockworkDefenseAC(t:Combatant,state:readonly Combatant[]=[t]):number{
 if(!living(t))return 0;
 return t.conditions?.some(c=>{
  if(!c.expiresOnId||!validPlate(c,c.expiresOnId))return false;
  const a=state.find(v=>v.id===c.expiresOnId);
  return !!a&&reviewedClockworkDefenses(a)&&living(a)&&adjacent(a,t)&&
   state.reduce((n,v)=>n+(v.conditions?.filter(k=>validPlate(k,a.id)).length??0),0)===1;
 })?2:0;
}
/** A plate that loses adjacency must never reactivate if the recipient returns. */
export function reconcileClockworkPlates(state:Combatant[]):Combatant[]{
 const sources=new Map(state.filter(a=>reviewedClockworkDefenses(a)).map(a=>[a.id,a]));
 if(!sources.size)return state;
 let changed=false;
 const next=state.map(t=>{
  const conditions=t.conditions?.filter(c=>{
   if(!c.expiresOnId||!validPlate(c,c.expiresOnId))return true;
   const a=sources.get(c.expiresOnId);
   return !a||living(a)&&living(t)&&adjacent(a,t);
  });
  if(!conditions||conditions.length===t.conditions.length)return t;
  changed=true;return {...t,conditions};
 });
 return changed?next:state;
}
export const clockworkDefenseDefinition:ActionDefinition={id:ACTIVATE_DEFENSES,source,automation:'automated',traits:{action:[]},costs:[{id:ACTIVATE_DEFENSES+':cost',resource:'actions',amount:1}],target:{min:0,max:1,kind:'creature'},effects:[{id:ACTIVATE_DEFENSES+':effect',type:ACTIVATE_DEFENSES,data:{}}]};
export function clockworkDefenseRequest(id:string,actorId:string,targetId?:string):ActionRequest{return {id,actorId,actionId:ACTIVATE_DEFENSES,targetIds:targetId&&targetId!==actorId?[targetId]:[]};}
function recipient(state:readonly Combatant[],id:string,targetId?:string){
 const a=state.find(c=>c.id===id),t=state.find(c=>c.id===(targetId??id));
 if(!a||!t||clockworkDefenseIssue(a,state)||!living(t)||!adjacent(a,t)||a.mountedOnId||a.mountedRiderId||t.mountedOnId||t.mountedRiderId)return;
 return {a,t};
}
export function chooseClockworkDefense(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):string|undefined{
 if(a.actionsRemaining<1||a.id!==g.turnOwnerId||clockworkDefenseIssue(a,state))return;
 const candidates=state.filter(t=>t.side===a.side&&recipient(state,a.id,t.id)&&!clockworkDefenseAC(t,state)&&(t.id===a.id||!checkCreatureLine(a,t,g.tileMap,5,true).blocked));
 // Protect an injured adjacent ally when it is more vulnerable than the soldier.
 return candidates.sort((l,r)=>l.currentHp/Math.max(1,l.maxHp)-r.currentHp/Math.max(1,r.maxHp)||(l.id===a.id?-1:r.id===a.id?1:l.id.localeCompare(r.id)))[0]?.id;
}
export function applyClockworkDefense(state:readonly Combatant[],change:StateChange):Combatant[]{
 const targetId=change.data.targetId;
 if(change.type!=='clockwork.defense'||change.source.id!==ACTIVATE_DEFENSES||targetId!==undefined&&typeof targetId!=='string')throw Error('Invalid Clockwork defense delta');
 const p=recipient(state,change.entityId,typeof targetId==='string'?targetId:undefined);
 if(!p)throw Error('Invalid Clockwork defense delta');
 const {a,t}=p;
 return state.map(c=>c.id===t.id?{...c,conditions:[...c.conditions,{name:'Clockwork Defenses',sourceId:ACTIVATE_DEFENSES,value:2,durationRounds:1,expiresOnId:a.id,expiresAt:'start'}]}:c);
}
export function createClockworkDefenseHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const valid=(state:readonly Combatant[],id:string,targetId?:string)=>{
  const p=recipient(state,id,targetId);
  return p&&id===g.turnOwnerId&&(p.a.id===p.t.id||!checkCreatureLine(p.a,p.t,g.tileMap,5,true).blocked)?p:undefined;
 };
 return {type:ACTIVATE_DEFENSES,validate(state,i){return valid(state,i.action.context.actorId,i.action.context.targetIds[0])?[]:[{code:'clockwork-defense-unavailable',ruleId:ACTIVATE_DEFENSES,message:'Reviewed soldier on its turn, adjacent recipient and no extended plate required',source}];},
 begin(state,i){const id=i.action.context.actorId,p=valid(state,id,i.action.context.targetIds[0]);if(!p)throw Error('Clockwork defense unavailable');
 return {status:'continue',changes:[{id:i.occurrenceId+':plate',type:'clockwork.defense',entityId:id,source,data:p.t.id===id?{}:{targetId:p.t.id}}],events:[],trace:[{phase:'effect',ruleId:ACTIVATE_DEFENSES,outcome:'applied',detail:'+2 circumstance AC until next source turn or separation',source}]};}};
}
