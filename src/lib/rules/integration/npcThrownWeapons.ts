import type {Combatant,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {npcThrownProfiles,reviewedNpcThrown,BONE_MELEE_DAGGER,type NpcThrownKind} from './npcCreatureProfiles';
import {npcStockKey,npcStockPolicy} from './npcCombatInventory';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock} from './abilityResources';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkLineAndCover} from '../combat/visibility';

export const NPC_DRAW_THROWN='creature:npc-draw-thrown';
const source={id:NPC_DRAW_THROWN,kind:'basic' as const,name:'Draw weapon'};
export function npcThrownStockIssue(a:Combatant,kind:NpcThrownKind,clock:AbilityClock):string|undefined{
 if(!reviewedNpcThrown(a,kind))return 'Exact carried weapon unavailable';
 return abilityResourceIssue(a.abilityResources,a.id,npcStockKey(kind),npcStockPolicy(kind),clock);
}
export function npcThrownDrawIssue(a:Combatant,kind:NpcThrownKind,state:readonly Combatant[],clock:AbilityClock,tiles:Map<string,GridTile>):string|undefined{
 if(reviewedNpcThrown(a,kind)?.loaded!==false)return 'Requires stowed carried weapon';
 if(combatActionRestrictions(a,{id:'interact',traits:['manipulate']}).length||a.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled','Disarmed'].includes(c.name)))return 'Cannot safely draw weapon';
 if(reactiveStrikeCandidates(a,a,state,'manipulate',(r,p)=>!checkLineAndCover(r.x,r.y,p.x,p.y,tiles).blocked).length)return 'Manipulate reaction not migrated';
 return npcThrownStockIssue(a,kind,clock);
}
function setHeld(a:Combatant,kind:NpcThrownKind,held:boolean):Combatant{
 return {...a,weapons:a.weapons.map(w=>w.id===npcThrownProfiles[kind].weaponId||kind==='dagger'&&w.id===BONE_MELEE_DAGGER?{...w,loaded:held}:w)};
}
export function spendNpcThrown(a:Combatant,kind:NpcThrownKind,clock:AbilityClock):Combatant{
 if(reviewedNpcThrown(a,kind)?.loaded!==true||npcThrownStockIssue(a,kind,clock))throw Error('No carried drawn weapon');
 return {...setHeld(a,kind,false),abilityResources:spendAbilityResource(a.abilityResources,a.id,npcStockKey(kind),npcStockPolicy(kind),clock)};
}
export const npcDrawThrownDefinition:ActionDefinition={id:NPC_DRAW_THROWN,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:NPC_DRAW_THROWN+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:NPC_DRAW_THROWN+':effect',type:NPC_DRAW_THROWN,data:{}}]};
export function npcDrawThrownRequest(id:string,actorId:string,kind:NpcThrownKind):ActionRequest{return {id,actorId,actionId:NPC_DRAW_THROWN,targetIds:[],choices:{kind}};}
export function applyNpcThrownDraw(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===change.entityId),kind=d.kind;
 if(!a||change.source.id!==NPC_DRAW_THROWN||change.type!=='npc.thrown-draw'||(kind!=='dagger'&&kind!=='javelin')||typeof d.encounterId!=='string'||typeof d.round!=='number'||reviewedNpcThrown(a,kind)?.loaded!==false||npcThrownStockIssue(a,kind,{encounterId:d.encounterId,round:d.round}))throw Error('Invalid carried weapon draw');
 return state.map(c=>c.id===a.id?setHeld(c,kind,true):c);
}
export function createNpcDrawThrownHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const clock={encounterId:g.encounter.id,round:g.round};
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
  const actor=state.find(c=>c.id===i.action.context.actorId),kind=i.action.context.facts['npc.thrownKind'];
  if(!actor||actor.id!==g.turnOwnerId||(kind!=='dagger'&&kind!=='javelin'))return {issue:'Invalid carried weapon selection'};
  return {actor,kind:kind as NpcThrownKind,issue:npcThrownDrawIssue(actor,kind,state,clock,g.tileMap)};
 };
 return {type:NPC_DRAW_THROWN,validate(state,i){const {issue}=read(state,i);return issue?[{code:'npc-draw-unavailable',ruleId:NPC_DRAW_THROWN,message:issue,source}]:[];},
 begin(state,i){const {actor,kind,issue}=read(state,i);if(!actor||!kind||issue)throw Error(issue??'Invalid draw');
 return {status:'continue',changes:[{id:i.occurrenceId,type:'npc.thrown-draw',entityId:actor.id,source,data:{kind,...clock}}],events:[],trace:[{phase:'effect',ruleId:NPC_DRAW_THROWN,outcome:'applied',detail:'Draws carried '+npcThrownProfiles[kind].name,source}]};}};
}
