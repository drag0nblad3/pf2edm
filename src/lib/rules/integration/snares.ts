import type {Combatant,CombatEncounterData,ConditionInstance,DegreeOfSuccess,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {TransactionReceipt} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import type {RegenerationDamageAuthority} from './combatDamage';
import {equalJson,isJson} from '../core/predicates';
import {availableHands} from '../../playerEquipmentRules';
import {compiledSnare,type CompiledSnare} from '../effects/compiledSnares';
import {spendItemUse} from '../resolution/itemUses';
import {avoidsSaveDamage,scaleDamageRoll} from '../resolution/damage';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {resolveRolledEffectSave} from '../combat/statistics';
import {cannotAct} from '../combat/conditionState';
import {contactsGroundDuringMove} from '../combat/groundContact';
import {getEmanationCells} from '../combat/areaGeometry';
import {creatureDistanceFt,creatureSizeRank,footprintCells,getTileElevationFt,tileKey,type Footprint} from '../combat/gridGeometry';
import {combatActionRestrictions} from './combatConditionProjection';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {movementSaveContext} from './deadweightMutagenRules';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {resolveExplicitSaveOutcome} from './spellSaveOutcomes';

/** Snares (Player Core 2 "Snares"): set in one square, they stay there until a
 * creature springs them. Each is destroyed when it is sprung. */
export interface PlacedSnare {readonly id:string;readonly sourceId:string;readonly encounterId:string;readonly x:number;readonly y:number;readonly elevationFt:number;readonly dc:number}
export const SET_SNARE='basic:set-snare',SET_SNARE_FAST='basic:set-snare-fast',DISARM_SNARE='basic:disarm-own-snare';
export const SNARE_PLACE='snare.place',SNARE_REMOVE='snare.disarm',SNARE_SPRUNG='snare.sprung';
const definition=(id:string,name:string,amount:number,effect:string):ActionDefinition=>({id,source:{id,kind:'basic',name},automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:id+':cost',resource:'actions',amount}],target:{min:0,max:0,kind:'self'},effects:[{id:id+':effect',type:effect,data:{}}]});
export const snareDefinitions:readonly ActionDefinition[]=[definition(SET_SNARE,'Set Snare',3,SNARE_PLACE),definition(SET_SNARE_FAST,'Set Snare',1,SNARE_PLACE),definition(DISARM_SNARE,'Disarm Own Snare',1,SNARE_REMOVE)];
type Board=Pick<CombatEncounterData,'id'|'gridWidth'|'gridHeight'>;
export type SnareGeometry=Pick<StrikeGeometry,'encounter'|'tileMap'|'turnOwnerId'|'nowSeconds'>;

const owns=(a:Combatant,...names:string[])=>!!a.feats?.some(f=>f.level<=a.level&&names.includes(f.name.trim()));
/** Crafting a snare takes a minute, so in a fight only these feats can do it. */
export const snareSetAction=(a:Combatant):string|undefined=>owns(a,'Lightning Snares')?SET_SNARE_FAST:owns(a,'Quick Snares','Snarecrafter Dedication','Snare Genius')?SET_SNARE:undefined;
/** The published DC, or the setter's class DC when a feat lets them use it. */
export const snareDC=(a:Combatant,snare:CompiledSnare)=>owns(a,'Snarecrafter Dedication','Powerful Snares')?Math.max(snare.dc,a.classDC??0):snare.dc;
export const placedSnares=(state:readonly Combatant[],encounterId:string)=>state.flatMap(owner=>(owner.snares??[]).filter(s=>s.encounterId===encounterId).map(snare=>({owner,snare})));
/** Squares where a snare this creature's side set, and so knows of, would
 * spring on it. */
export function knownSnareKeys(state:readonly Combatant[],encounterId:string,actor:Pick<Combatant,'side'|'size'>):ReadonlySet<string>{
 const rank=creatureSizeRank(actor.size);
 return new Set(placedSnares(state,encounterId).flatMap(({owner,snare})=>{
  const rule=compiledSnare(snare.sourceId);
  if((owner.side==='enemy')!==(actor.side==='enemy')||!rule||rank<creatureSizeRank('Small')||rule.largest&&rank>creatureSizeRank(rule.largest))return [];
  const reach=rule.trigger==='adjacent'?1:0,keys:string[]=[];
  for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++)keys.push(tileKey(snare.x+dx,snare.y+dy));
  return keys;
 }));
}
const actingIssue=(a:Combatant|undefined,g:SnareGeometry,id:string)=>!a||a.defeated||g.turnOwnerId!==a.id||cannotAct(a)||a.mountedOnId||combatActionRestrictions(a,{id,traits:['manipulate']}).length?'Setting or disarming a snare needs an acting character':
 availableHands(a)<1?'You need a free hand':undefined;
export function setSnareIssue(state:readonly Combatant[],actorId:string|undefined,itemId:unknown,x:unknown,y:unknown,g:SnareGeometry,actionId?:string):string|undefined{
 const a=state.find(c=>c.id===actorId),acting=actingIssue(a,g,SET_SNARE);
 if(!a||acting)return acting;
 const item=a.consumables?.find(i=>i.id===itemId);
 if(!item||item.quantity<=item.usedThisSession||!compiledSnare(item.equipmentSourceId))return 'You have no unspent snare of this kind';
 const action=snareSetAction(a);
 if(!action)return 'Without Quick Snares, Snarecrafter Dedication, Snare Genius or Lightning Snares, a snare takes 1 minute to set';
 if(actionId!==undefined&&actionId!==action)return 'This is not how you set snares';
 if(typeof x!=='number'||typeof y!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x<0||y<0||x>=g.encounter.gridWidth||y>=g.encounter.gridHeight)return 'Choose a square on the map';
 const at=square(x,y,g.tileMap),tile=g.tileMap.get(tileKey(x,y));
 if(creatureDistanceFt(a,at)>5)return 'Choose your own square or one next to you';
 if(tile&&!['open','difficult'].includes(tile.terrain)||tile?.objectKind)return 'Choose clear ground';
 if(state.some(c=>c.id!==a.id&&!c.defeated&&footprintCells(c).some(p=>p.x===x&&p.y===y)))return 'That square is occupied';
 if(placedSnares(state,g.encounter.id).some(p=>p.snare.x===x&&p.snare.y===y))return 'There is already a snare in that square';
}
export function disarmSnareIssue(state:readonly Combatant[],actorId:string|undefined,snareId:unknown,g:SnareGeometry):string|undefined{
 const a=state.find(c=>c.id===actorId),acting=actingIssue(a,g,DISARM_SNARE);
 if(!a||acting)return acting;
 const snare=a.snares?.find(s=>s.id===snareId&&s.encounterId===g.encounter.id);
 if(!snare)return 'You can only disarm a snare you set this way';
 return creatureDistanceFt(a,square(snare.x,snare.y,g.tileMap))>5?'Move next to the snare first':undefined;
}
export const setSnareRequest=(id:string,actor:Combatant,itemId:string,x:number,y:number):ActionRequest=>({id,actorId:actor.id,actionId:snareSetAction(actor)??SET_SNARE,targetIds:[],choices:{itemId,x,y}});
export const disarmSnareRequest=(id:string,actorId:string,snareId:string):ActionRequest=>({id,actorId,actionId:DISARM_SNARE,targetIds:[],choices:{snareId}});
export function snareFacts(actionId:string,choices:ActionRequest['choices'],facts:Record<string,unknown>){
 if([SET_SNARE,SET_SNARE_FAST,DISARM_SNARE].includes(actionId))for(const k of ['itemId','x','y','snareId'])if(typeof choices?.[k]==='string'||typeof choices?.[k]==='number')facts['snare.'+k]=choices[k];
}
type Facts=Readonly<Record<string,unknown>>;
export function snareActionIssue(state:readonly Combatant[],actionId:string,actorId:string,f:Facts,g:SnareGeometry|undefined){
 return !g?'Snares need a battlefield':actionId===DISARM_SNARE?disarmSnareIssue(state,actorId,f['snare.snareId'],g):setSnareIssue(state,actorId,f['snare.itemId'],f['snare.x'],f['snare.y'],g,actionId);
}
function handler(type:string,g:SnareGeometry|undefined):EffectHandler<Combatant[]>{
 const check=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['begin']>[1])=>snareActionIssue(state,i.action.definition.id,i.action.context.actorId,i.action.context.facts,g);
 return {type,validate(state,i){const message=check(state,i);return message?[{code:'snare-unavailable',ruleId:i.action.definition.id,message}]:[];},
 begin(state,i){
  const issue=check(state,i),f=i.action.context.facts,a=state.find(c=>c.id===i.action.context.actorId)!;
  if(issue||!g)throw Error(issue);
  const item=a.consumables?.find(c=>c.id===f['snare.itemId']),x=Number(f['snare.x']),y=Number(f['snare.y']);
  const data:Record<string,Json>=type===SNARE_REMOVE?{snareId:String(f['snare.snareId'])}:{itemId:item!.id,snare:{id:i.occurrenceId,sourceId:item!.equipmentSourceId!,encounterId:g.encounter.id,x,y,elevationFt:getTileElevationFt(x,y,g.tileMap),dc:snareDC(a,compiledSnare(item!.equipmentSourceId)!)}};
  return {status:'continue',events:[],trace:[],changes:[{id:i.occurrenceId,type,entityId:a.id,source:i.action.definition.source,data}]};
 }};
}
export const snareHandlers=(g:SnareGeometry|undefined)=>[handler(SNARE_PLACE,g),handler(SNARE_REMOVE,g)];
export function applySnareAction(state:readonly Combatant[],change:StateChange,g:SnareGeometry|undefined):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),d=change.data;
 if(!g||!a)throw Error('Missing snare geometry');
 if(change.type===SNARE_REMOVE){
  if(change.source.id!==DISARM_SNARE||disarmSnareIssue(state,a.id,d.snareId,g))throw Error('Invalid snare disarming');
  return withoutSnare(state,a.id,String(d.snareId));
 }
 const s=d.snare as unknown as PlacedSnare,item=a.consumables?.find(i=>i.id===d.itemId),snare=compiledSnare(item?.equipmentSourceId);
 if(!s||!item||!snare||setSnareIssue(state,a.id,item.id,s.x,s.y,g,change.source.id)||s.id!==change.id||s.sourceId!==item.equipmentSourceId||s.encounterId!==g.encounter.id||s.elevationFt!==getTileElevationFt(s.x,s.y,g.tileMap)||s.dc!==snareDC(a,snare))throw Error('Invalid snare placement');
 return state.map(c=>c.id===a.id?{...c,consumables:spendItemUse(a,item.id).consumables,snares:[...(c.snares??[]),s]}:c);
}
const withoutSnare=(state:readonly Combatant[],ownerId:string,snareId:string)=>state.map(c=>{
 if(c.id!==ownerId)return c;
 const snares=c.snares?.filter(s=>s.id!==snareId);
 return {...c,snares:snares?.length?snares:undefined};
});

const square=(x:number,y:number,tiles:Map<string,GridTile>):Footprint=>({x,y,zFt:getTileElevationFt(x,y,tiles),size:'Medium'});
/** Snares this step springs, in the order they were set. A creature already
 * standing in the square, or next to one that reacts to that, has not entered. */
export function snaresSprung(state:readonly Combatant[],board:Board,tiles:Map<string,GridTile>,actor:Combatant,from:Footprint,to:Footprint):{owner:Combatant;snare:PlacedSnare;rule:CompiledSnare}[]{
 return placedSnares(state,board.id).flatMap(({owner,snare})=>{
  const rule=compiledSnare(snare.sourceId);
  if(!rule)throw Error('Unknown snare: '+snare.sourceId);
  const rank=creatureSizeRank(actor.size),at={...square(snare.x,snare.y,tiles),zFt:snare.elevationFt};
  if(rank<creatureSizeRank('Small')||rule.largest&&rank>creatureSizeRank(rule.largest))return [];
  const touches=(p:Footprint)=>rule.trigger==='adjacent'?creatureDistanceFt({...actor,...p},at)<=5:(p.zFt??0)===snare.elevationFt&&footprintCells({...actor,...p}).some(c=>c.x===snare.x&&c.y===snare.y);
  return touches(to)&&!touches(from)?[{owner,snare,rule}]:[];
 });
}
export interface SnareHit {readonly recipientId:string;readonly natural?:number;readonly total?:number;readonly degree:DegreeOfSuccess|'immune';readonly amount:number;readonly hpLost:number}
/** Everything one sprung snare does. The transaction that moved the creature
 * owns the dice, and repeats this from its recorded dice when it commits. */
export function springSnare(state:readonly Combatant[],moverId:string,{owner,snare,rule}:ReturnType<typeof snaresSprung>[number],g:SnareGeometry&{regeneration?:RegenerationDamageAuthority},applicationId:string,roll:DieRoller):{state:Combatant[];hits:SnareHit[]}{
 let working=withoutSnare(state,owner.id,snare.id);
 const at={...square(snare.x,snare.y,g.tileMap),zFt:snare.elevationFt};
 const area=rule.radiusFt===undefined?undefined:getEmanationCells(snare.x,snare.y,rule.radiusFt,g.encounter,g.tileMap);
 const recipients=working.filter(c=>!c.defeated&&(area?creatureDistanceFt(c,at)<=rule.radiusFt!&&footprintCells(c).some(p=>area.has(tileKey(p.x,p.y))):c.id===moverId)).map(c=>c.id);
 const base=rule.damage.map((p,i)=>({type:p.type,amount:rollReviewedFormula(p.formula,roll),source:String(i)})),hits:SnareHit[]=[];
 const damaging=rule.damage.length>0,movement=movementSaveContext(rule.outcomes);
 for(const recipientId of recipients){
  const target=working.find(c=>c.id===recipientId)!;
  if(target.defeated)continue;
  // A purely visual effect does nothing to a creature that cannot see.
  if(explicitEffectTraitImmunities(target,rule.traits).length||!damaging&&rule.traits.includes('visual')&&target.conditions.some(c=>c.name==='Blinded')){hits.push({recipientId,degree:'immune',amount:0,hpLost:0});continue;}
  const natural=checkedDie(roll,20),check=resolveRolledEffectSave(target,rule.save,natural,snare.dc,rule.traits,[],[],{damaging,magical:rule.magical,movement,effectClock:{nowSeconds:g.nowSeconds}});
  const said=resolveExplicitSaveOutcome(rule.outcomes,check.degree,[],{originId:owner.id,targetId:recipientId});
  const packets=avoidsSaveDamage(target,rule.save,check.degree)?[]:scaleDamageRoll(base,rule.outcomes[check.degree].damageMultiplier,'whole-roll').components.map(({source:_source,...p})=>p).filter(p=>p.amount>0);
  // On the creature's own turn, "its next turn" is the one after this.
  const conditions=said.conditions.map((c):ConditionInstance=>({...c,...(c.expiresOnId===recipientId&&c.expiresAt==='end'&&g.turnOwnerId===recipientId?{durationRounds:c.durationRounds!+1}:{}),...(c.name==='Sickened'?{spellDC:snare.dc}:{})}));
  for(const p of said.persistent)conditions.push({name:'Persistent Damage',damageFormula:p.formula,damageType:p.type,...(p.persistentMultiplier?{persistentMultiplier:p.persistentMultiplier}:{})});
  const bound=rule.bound?.[check.degree];
  if(bound)conditions.push({name:bound.immobilized?'Immobilized':'Escape-bound Speed Penalty',escapeBound:true,spellDC:bound.dc,...(bound.speedFt?{conditionSpeedPenaltyFt:bound.speedFt,...(bound.penalty==='status'?{speedPenaltyType:'status' as const}:{})}:{}),...(bound.rounds?{durationRounds:bound.rounds,expiresOnId:owner.id,expiresAt:'start' as const}:{})});
  const result=settleSaveOutcome(working,{packets,conditions,persistent:[]},{originKind:'environment',originId:'snare:'+snare.id,applicationId,targetId:recipientId,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,
   fallbackDamageType:rule.damage[0]?.type??'untyped',saveDegree:check.degree,criticalDamage:check.degree==='criticalFailure',magical:rule.magical,tileMap:g.tileMap,regeneration:g.regeneration,
   damageSource:{magical:rule.magical,ghostTouch:false,directEffectTraits:rule.traits}},roll);
  working=result.state;
  hits.push({recipientId,natural,total:check.rollTotal,degree:check.degree,amount:result.damage,hpLost:result.hpDamage});
 }
 return {state:working,hits};
}
const json=(v:unknown):Json=>{const copy:unknown=JSON.parse(JSON.stringify(v));if(!isJson(copy))throw Error('Invalid snare evidence');return copy;};
/** The change and events of one sprung snare, for the movement that sprang it. */
export function snareTransition(state:readonly Combatant[],mover:{id:string;mode:string;from:Footprint;to:Footprint},sprung:ReturnType<typeof snaresSprung>[number],g:SnareGeometry&{regeneration?:RegenerationDamageAuthority},base:{id:string;transactionId:string;source:StateChange['source'];instance?:RuleEvent['instance']},roll:DieRoller){
 const dice:{sides:number;value:number}[]=[],{snare,rule}=sprung,id=base.id+':snare:'+snare.id;
 const result=springSnare(state,mover.id,sprung,g,id,sides=>{const value=roll(sides);dice.push({sides,value});return value;});
 const place=(p:Footprint)=>({x:p.x,y:p.y,zFt:p.zFt??0});
 const change:StateChange={id,type:SNARE_SPRUNG,entityId:mover.id,source:base.source,data:{snareId:snare.id,mode:mover.mode,from:place(mover.from),to:place(mover.to),turnOwnerId:g.turnOwnerId,dice,hits:json(result.hits),...(g.regeneration?{regenerationBound:true}:{})}};
 const events:RuleEvent[]=result.hits.flatMap(h=>{
  const common={transactionId:base.transactionId,actorId:h.recipientId,actionId:'movement:entry-consequence',targetIds:[h.recipientId],...(base.instance?{instance:base.instance}:{})},where={label:rule.name,square:tileKey(snare.x,snare.y),x:snare.x,y:snare.y,zFt:snare.elevationFt};
  return h.degree==='immune'?[]:[{...common,id:id+':save:'+h.recipientId,type:'check.degree' as const,data:{degree:h.degree,natural:h.natural!,total:h.total!,dc:snare.dc,saveType:rule.save,...where}},
   ...(h.amount>0?[{...common,id:id+':after:'+h.recipientId,type:'damage.after' as const,data:{amount:h.amount,hpLost:h.hpLost,damageType:rule.damage[0].type,...where}}]:[])];
 });
 return {state:result.state,change,events};
}
export function applySprungSnare(state:readonly Combatant[],change:StateChange,g:SnareGeometry&{regeneration?:RegenerationDamageAuthority}):Combatant[]{
 const d=change.data as unknown as {snareId:string;mode:string;from:Footprint;to:Footprint;turnOwnerId:string;dice:{sides:number;value:number}[];hits:Json},mover=state.find(c=>c.id===change.entityId);
 if(!mover||d.turnOwnerId!==g.turnOwnerId||!Array.isArray(d.dice)||mover.x!==d.to.x||mover.y!==d.to.y||!contactsGroundDuringMove(mover,d.mode))throw Error('Invalid sprung snare');
 const sprung=snaresSprung(state,g.encounter,g.tileMap,mover,d.from,d.to).find(s=>s.snare.id===d.snareId);
 if(!sprung)throw Error('Unbound sprung snare');
 let used=0;
 const result=springSnare(state,mover.id,sprung,g,change.id,sides=>{const die=d.dice[used++];if(die?.sides!==sides)throw Error('Invalid snare die');return checkedDie(()=>die.value,sides);});
 if(used!==d.dice.length||!equalJson(json(result.hits),d.hits))throw Error('Snare result differs from its receipt');
 return result.state;
}
/** A saved fight may only hold snares that its own receipts set. */
export function validateSnareHistory(state:readonly Combatant[],receipts:readonly TransactionReceipt[]){
 if(!state.some(c=>c.snares!==undefined))return;
 const set=new Map(receipts.flatMap(r=>r.changes.filter(c=>c.type===SNARE_PLACE).map(c=>[c.id,{ownerId:c.entityId,snare:c.data.snare}] as const)));
 const gone=new Set(receipts.flatMap(r=>r.changes.filter(c=>c.type===SNARE_REMOVE||c.type===SNARE_SPRUNG).map(c=>c.data.snareId)));
 for(const c of state)for(const s of c.snares??[]){const made=set.get(s.id);if(!made||made.ownerId!==c.id||gone.has(s.id)||!equalJson(json(s),made.snare as Json))throw Error('Snare was never set');}
}
