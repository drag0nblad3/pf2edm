import {areaCatches} from '../combat/areaGeometry';
import type {Combatant,CombatEncounterData,ConditionInstance,DegreeOfSuccess,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {TransactionReceipt} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import type {RegenerationDamageAuthority} from './combatDamage';
import {equalJson,isJson} from '../core/predicates';
import {availableHands} from '../../playerEquipmentRules';
import {CALTROPS,compiledSnare,snareChoices,snareDamage,type CompiledSnare,type SnareHold} from '../effects/compiledSnares';
import {compiledBomb} from '../effects/compiledBombs';
import {resolveCombatSkillCheck} from '../../combatEngine';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {settleForcedTerrainContacts} from './forcedTerrainContacts';
import {bindTemporaryTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';
import {spendItemUse} from '../resolution/itemUses';
import {avoidsSaveDamage,scaleDamageRoll} from '../resolution/damage';
import {checkedDie,evaluateCheckDegree,type DieRoller} from '../resolution/checks';
import {resolveRolledEffectSave} from '../combat/statistics';
import {cannotAct} from '../combat/conditionState';
import {contactsGroundDuringMove} from '../combat/groundContact';
import {getConeCells,getEmanationCells,getLineCells} from '../combat/areaGeometry';
import {creatureDistanceFt,creatureSizeRank,footprintCells,getTileElevationFt,tileKey,type Footprint} from '../combat/gridGeometry';
import {combatActionRestrictions} from './combatConditionProjection';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {movementSaveContext} from './deadweightMutagenRules';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {resolveExplicitSaveOutcome} from './spellSaveOutcomes';

/** Snares (Player Core 2 "Snares"): set in one square, they stay there until a
 * creature springs them. Most are destroyed when they are sprung. Caltrops lie
 * on the ground the same way, in the open. */
export interface PlacedSnare {readonly id:string;readonly sourceId:string;readonly encounterId:string;readonly x:number;readonly y:number;readonly elevationFt:number;readonly dc:number;
 /** The version its maker chose, and the way it points. */
 readonly choice?:string;readonly toward?:readonly [number,number];
 /** Sprung, and still working until then. */
 readonly untilSeconds?:number}
export const SET_SNARE='basic:set-snare',SET_SNARE_FAST='basic:set-snare-fast',SCATTER='basic:scatter-caltrops',PRIME_MINE='basic:prime-mine',DISARM_SNARE='basic:disarm-own-snare';
export const SNARE_PLACE='snare.place',SNARE_REMOVE='snare.disarm',SNARE_SPRUNG='snare.sprung';
const definition=(id:string,name:string,amount:number,effect:string):ActionDefinition=>({id,source:{id,kind:'basic',name},automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:id+':cost',resource:'actions',amount}],target:{min:0,max:0,kind:'self'},effects:[{id:id+':effect',type:effect,data:{}}]});
export const snareDefinitions:readonly ActionDefinition[]=[definition(SET_SNARE,'Set Snare',3,SNARE_PLACE),definition(SET_SNARE_FAST,'Set Snare',1,SNARE_PLACE),definition(SCATTER,'Scatter Caltrops',1,SNARE_PLACE),definition(PRIME_MINE,'Prime Mine',2,SNARE_PLACE),definition(DISARM_SNARE,'Disarm Own Snare',1,SNARE_REMOVE)];
type Board=Pick<CombatEncounterData,'id'|'gridWidth'|'gridHeight'>;
export type SnareGeometry=Pick<StrikeGeometry,'encounter'|'tileMap'|'turnOwnerId'|'nowSeconds'>;

const owns=(a:Combatant,...names:string[])=>!!a.feats?.some(f=>f.level<=a.level&&names.includes(f.name.trim()));
/** Crafting a snare takes a minute, so in a fight only these feats can do it. */
export const snareSetAction=(a:Combatant):string|undefined=>owns(a,'Lightning Snares')?SET_SNARE_FAST:owns(a,'Quick Snares','Snarecrafter Dedication','Snare Genius')?SET_SNARE:undefined;
/** The published DC, or the setter's class DC when a feat lets them use it. */
export const snareDC=(a:Combatant,snare:CompiledSnare)=>snare.save&&!snare.mine&&owns(a,'Snarecrafter Dedication','Powerful Snares')?Math.max(snare.dc!,a.classDC??0):snare.dc??0;
/** Caltrops and mines are laid by anyone; a snare is set by those who can do it in a fight. */
export const placingAction=(a:Combatant,rule:CompiledSnare)=>rule.scattered?SCATTER:rule.mine?PRIME_MINE:snareSetAction(a);
/** What laying it costs in a fight. */
export const placingCost=(actionId:string|undefined)=>snareDefinitions.find(d=>d.id===(actionId??SET_SNARE))!.costs[0].amount as number;
/** The squares it covers. */
export const snareCells=(s:Pick<PlacedSnare,'x'|'y'|'toward'>,rule:CompiledSnare):{x:number;y:number}[]=>rule.wide?corner(s):[{x:s.x,y:s.y}];
/** The 10-foot square that this square and the one it points at make up. */
const corner=({x,y,toward}:Pick<PlacedSnare,'x'|'y'|'toward'>)=>[0,1].flatMap(j=>[0,1].map(i=>({x:x+i*(toward?.[0]??1),y:y+j*(toward?.[1]??1)})));
/** Whether everyone can see it: it lies in the open, or has already gone off. */
export const snareInOpen=(s:PlacedSnare)=>s.untilSeconds!==undefined||!!compiledSnare(s.sourceId)?.scattered||!!compiledSnare(s.sourceId)?.mine;
const catches=(rule:CompiledSnare,c:Pick<Combatant,'size'|'traits'>)=>{
 const rank=creatureSizeRank(c.size);
 return rank>=creatureSizeRank('Small')&&(!rule.largest||rank<=creatureSizeRank(rule.largest))&&(!rule.needs||!!c.traits?.some(t=>t.trim().toLowerCase()===rule.needs));
};
export const placedSnares=(state:readonly Combatant[],encounterId:string)=>state.flatMap(owner=>(owner.snares??[]).filter(s=>s.encounterId===encounterId).map(snare=>({owner,snare})));
/** Squares where a snare this creature's side set, and so knows of, would
 * spring on it. */
export function knownSnareKeys(state:readonly Combatant[],encounterId:string,actor:Pick<Combatant,'side'|'size'|'traits'>):ReadonlySet<string>{
 return new Set(placedSnares(state,encounterId).flatMap(({owner,snare})=>{
  const rule=compiledSnare(snare.sourceId);
  if(!rule||(owner.side==='enemy')!==(actor.side==='enemy')&&!snareInOpen(snare)||!catches(rule,actor))return [];
  const reach=rule.trigger==='adjacent'?1:0,keys:string[]=[];
  for(const c of snareCells(snare,rule))for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++)keys.push(tileKey(c.x+dx,c.y+dy));
  return keys;
 }));
}
const actingIssue=(a:Combatant|undefined,g:SnareGeometry,id:string)=>!a||a.defeated||g.turnOwnerId!==a.id||cannotAct(a)||a.mountedOnId||combatActionRestrictions(a,{id,traits:['manipulate']}).length?'Setting or disarming a snare needs an acting character':
 availableHands(a)<1?'You need a free hand':undefined;
/** How it is set, beyond its square. */
export interface SnareForm {readonly choice?:unknown;readonly dx?:unknown;readonly dy?:unknown}
const aims={direction:'Choose which way it points',corner:'Choose which 10-foot square it forms',square:'Choose the square it throws into'};
function formIssue(rule:CompiledSnare,x:number,y:number,form:SnareForm,g:SnareGeometry):string|undefined{
 const choices=snareChoices(rule),{dx,dy,choice}=form;
 if(choices.length?!choices.some(c=>c.id===choice):choice!==undefined)return rule.bombs?'Choose the bombs it is made from':'Choose its form';
 if(!rule.aim)return dx===undefined&&dy===undefined?undefined:'This snare does not point anywhere';
 if(![-1,0,1].includes(dx as number)||![-1,0,1].includes(dy as number)||rule.aim==='direction'&&!dx&&!dy||rule.aim==='corner'&&!(dx&&dy))return aims[rule.aim];
 const covered=rule.aim==='corner'?corner({x,y,toward:[Number(dx),Number(dy)]}):rule.aim==='square'?[{x:x+Number(dx),y:y+Number(dy)}]:[];
 if(covered.some(c=>c.x<0||c.y<0||c.x>=g.encounter.gridWidth||c.y>=g.encounter.gridHeight||g.tileMap.get(tileKey(c.x,c.y))?.terrain==='wall'))return aims[rule.aim]+' on open ground';
}
export function setSnareIssue(state:readonly Combatant[],actorId:string|undefined,itemId:unknown,x:unknown,y:unknown,g:SnareGeometry,actionId?:string,form:SnareForm={}):string|undefined{
 const a=state.find(c=>c.id===actorId),acting=actingIssue(a,g,SET_SNARE);
 if(!a||acting)return acting;
 const item=a.consumables?.find(i=>i.id===itemId),rule=compiledSnare(item?.equipmentSourceId);
 if(!item||item.quantity<=item.usedThisSession||!rule)return 'You have no unspent snare of this kind';
 const action=placingAction(a,rule);
 if(!action)return 'Without Quick Snares, Snarecrafter Dedication, Snare Genius or Lightning Snares, a snare takes 1 minute to set';
 if(actionId!==undefined&&actionId!==action)return 'This is not how you set snares';
 if(typeof x!=='number'||typeof y!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x<0||y<0||x>=g.encounter.gridWidth||y>=g.encounter.gridHeight)return 'Choose a square on the map';
 const at=square(x,y,g.tileMap),shape=formIssue(rule,x,y,form,g);
 if(creatureDistanceFt(a,at)>5)return rule.scattered?'Choose a square next to you':'Choose your own square or one next to you';
 // Its form comes last on screen, but decides which squares have to be clear.
 for(const c of rule.wide&&!shape?corner({x,y,toward:[Number(form.dx),Number(form.dy)]}):[{x,y}]){
  const tile=g.tileMap.get(tileKey(c.x,c.y));
  if(tile&&!['open','difficult'].includes(tile.terrain)||tile?.objectKind)return 'Choose clear ground';
  if(state.some(o=>(o.id!==a.id||rule.scattered)&&!o.defeated&&footprintCells(o).some(p=>p.x===c.x&&p.y===c.y)))return 'That square is occupied';
  if(placedSnares(state,g.encounter.id).some(p=>snareCells(p.snare,compiledSnare(p.snare.sourceId)!).some(q=>q.x===c.x&&q.y===c.y)))return 'There is already a snare in that square';
 }
 return shape;
}
export function disarmSnareIssue(state:readonly Combatant[],actorId:string|undefined,snareId:unknown,g:SnareGeometry):string|undefined{
 const a=state.find(c=>c.id===actorId),acting=actingIssue(a,g,DISARM_SNARE);
 if(!a||acting)return acting;
 const snare=a.snares?.find(s=>s.id===snareId&&s.encounterId===g.encounter.id);
 if(!snare||compiledSnare(snare.sourceId)?.mine)return 'You can only disarm a snare you set this way';
 return creatureDistanceFt(a,square(snare.x,snare.y,g.tileMap))>5?'Move next to the snare first':undefined;
}
export const setSnareRequest=(id:string,actor:Combatant,itemId:string,x:number,y:number,form:{choice?:string;dx?:number;dy?:number}={}):ActionRequest=>{
 const rule=compiledSnare(actor.consumables?.find(i=>i.id===itemId)?.equipmentSourceId);
 return {id,actorId:actor.id,actionId:(rule&&placingAction(actor,rule))??SET_SNARE,targetIds:[],choices:{itemId,x,y,...form}};
};
export const disarmSnareRequest=(id:string,actorId:string,snareId:string):ActionRequest=>({id,actorId,actionId:DISARM_SNARE,targetIds:[],choices:{snareId}});
export function snareFacts(actionId:string,choices:ActionRequest['choices'],facts:Record<string,unknown>){
 if([SET_SNARE,SET_SNARE_FAST,SCATTER,PRIME_MINE,DISARM_SNARE].includes(actionId))for(const k of ['itemId','x','y','snareId','choice','dx','dy'])if(typeof choices?.[k]==='string'||typeof choices?.[k]==='number')facts['snare.'+k]=choices[k];
}
type Facts=Readonly<Record<string,unknown>>;
const formOf=(f:Facts):SnareForm=>({choice:f['snare.choice'],dx:f['snare.dx'],dy:f['snare.dy']});
export function snareActionIssue(state:readonly Combatant[],actionId:string,actorId:string,f:Facts,g:SnareGeometry|undefined){
 return !g?'Snares need a battlefield':actionId===DISARM_SNARE?disarmSnareIssue(state,actorId,f['snare.snareId'],g):setSnareIssue(state,actorId,f['snare.itemId'],f['snare.x'],f['snare.y'],g,actionId,formOf(f));
}
function handler(type:string,g:SnareGeometry|undefined):EffectHandler<Combatant[]>{
 const check=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['begin']>[1])=>snareActionIssue(state,i.action.definition.id,i.action.context.actorId,i.action.context.facts,g);
 return {type,validate(state,i){const message=check(state,i);return message?[{code:'snare-unavailable',ruleId:i.action.definition.id,message}]:[];},
 begin(state,i){
  const issue=check(state,i),f=i.action.context.facts,a=state.find(c=>c.id===i.action.context.actorId)!;
  if(issue||!g)throw Error(issue);
  const item=a.consumables?.find(c=>c.id===f['snare.itemId']),x=Number(f['snare.x']),y=Number(f['snare.y']);
  const data:Record<string,Json>=type===SNARE_REMOVE?{snareId:String(f['snare.snareId'])}:{itemId:item!.id,snare:{id:i.occurrenceId,sourceId:item!.equipmentSourceId!,encounterId:g.encounter.id,x,y,elevationFt:getTileElevationFt(x,y,g.tileMap),dc:snareDC(a,compiledSnare(item!.equipmentSourceId)!),...(typeof f['snare.choice']==='string'?{choice:f['snare.choice']}:{}),...(f['snare.dx']===undefined?{}:{toward:[Number(f['snare.dx']),Number(f['snare.dy'])]})}};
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
 if(!s||!item||!snare||setSnareIssue(state,a.id,item.id,s.x,s.y,g,change.source.id,{choice:s.choice,dx:s.toward?.[0],dy:s.toward?.[1]})||s.untilSeconds!==undefined||s.id!==change.id||s.sourceId!==item.equipmentSourceId||s.encounterId!==g.encounter.id||s.elevationFt!==getTileElevationFt(s.x,s.y,g.tileMap)||s.dc!==snareDC(a,snare))throw Error('Invalid snare placement');
 return state.map(c=>c.id===a.id?{...c,consumables:spendItemUse(a,item.id).consumables,snares:[...(c.snares??[]),s]}:c);
}
const changeSnares=(state:readonly Combatant[],ownerId:string,change:(snares:readonly PlacedSnare[])=>readonly PlacedSnare[])=>state.map(c=>{
 if(c.id!==ownerId)return c;
 const snares=change(c.snares??[]);
 return {...c,snares:snares.length?[...snares]:undefined};
});
const withoutSnare=(state:readonly Combatant[],ownerId:string,snareId:string)=>changeSnares(state,ownerId,list=>list.filter(s=>s.id!==snareId));

const square=(x:number,y:number,tiles:Map<string,GridTile>):Footprint=>({x,y,zFt:getTileElevationFt(x,y,tiles),size:'Medium'});
const working=(s:PlacedSnare,nowSeconds:number|undefined)=>s.untilSeconds===undefined||nowSeconds===undefined||nowSeconds<s.untilSeconds;
const stands=(actor:Combatant,p:Footprint,snare:PlacedSnare,rule:CompiledSnare)=>(p.zFt??0)===snare.elevationFt&&footprintCells({...actor,...p}).some(c=>snareCells(snare,rule).some(q=>q.x===c.x&&q.y===c.y));
export interface SprungSnare {readonly owner:Combatant;readonly snare:PlacedSnare;readonly rule:CompiledSnare;
 /** Where the creature came from. */
 readonly from?:Footprint}
/** Snares this step springs, in the order they were set. A creature already
 * standing in the square, or next to one that reacts to that, has not entered.
 * One made for incorporeal creatures also catches those that float by. */
export function snaresSprung(state:readonly Combatant[],board:Board,tiles:Map<string,GridTile>,actor:Combatant,from:Footprint,to:Footprint,mode:string,nowSeconds?:number):SprungSnare[]{
 const grounded=contactsGroundDuringMove(actor,mode);
 return placedSnares(state,board.id).flatMap(({owner,snare})=>{
  const rule=compiledSnare(snare.sourceId);
  if(!rule)throw Error('Unknown snare: '+snare.sourceId);
  if(!grounded&&rule.needs!=='incorporeal'||!catches(rule,actor)||!working(snare,nowSeconds))return [];
  const at={...square(snare.x,snare.y,tiles),zFt:snare.elevationFt};
  const touches=(p:Footprint)=>rule.trigger==='adjacent'?creatureDistanceFt({...actor,...p},at)<=5:stands(actor,p,snare,rule);
  return touches(to)&&!touches(from)?[{owner,snare,rule,from}]:[];
 });
}
/** Snares that hurt a creature again when it ends its turn on them. */
export const snaresAtTurnEnd=(state:readonly Combatant[],board:Board,actor:Combatant,nowSeconds:number|undefined):SprungSnare[]=>!contactsGroundDuringMove(actor,'stride')?[]:placedSnares(state,board.id).flatMap(({owner,snare})=>{
 const rule=compiledSnare(snare.sourceId)!;
 return snare.untilSeconds!==undefined&&rule.again?.on.includes('end')&&catches(rule,actor)&&working(snare,nowSeconds)&&stands(actor,actor,snare,rule)?[{owner,snare,rule}]:[];
});
/** Snares whose time has run out are gone. */
export const expireSnares=(state:Combatant[],nowSeconds:number|undefined):Combatant[]=>state.some(c=>c.snares?.some(s=>!working(s,nowSeconds)))?state.map(c=>c.snares?.some(s=>!working(s,nowSeconds))?changeSnares([c],c.id,l=>l.filter(s=>working(s,nowSeconds)))[0]:c):state;

export interface SnareHit {readonly recipientId:string;readonly natural?:number;readonly total?:number;readonly degree:DegreeOfSuccess|'immune';readonly amount:number;readonly hpLost:number;readonly label:string;readonly dc?:number;readonly check?:string;readonly damageType?:string}
type SpringGeometry=SnareGeometry&{regeneration?:RegenerationDamageAuthority};
const effectGrant=(modifiers:NonNullable<ConditionInstance['checkModifiers']>,rounds:number,ownerId:string):ConditionInstance=>({name:'Item Effect',checkModifiers:modifiers,durationRounds:rounds,expiresOnId:ownerId,expiresAt:'start'});
/** A hold as the condition that carries it until the creature Escapes. */
function heldBy(h:SnareHold,ownerId:string):ConditionInstance{
 const lasts=h.rounds?{durationRounds:h.rounds,expiresOnId:ownerId,expiresAt:'start' as const}:{},bound={escapeBound:true as const,spellDC:h.dc,...lasts};
 return h.name?{name:h.name,...bound}:h.attack!==undefined?{name:'Item Effect',...bound,checkModifiers:[{kind:'check',selector:'attack',type:h.penalty!,value:h.attack}]}:
  {name:'Escape-bound Speed Penalty',...bound,conditionSpeedPenaltyFt:h.speedFt!,...(h.penalty==='status'?{speedPenaltyType:'status' as const}:{})};
}
/** Everything one sprung snare does. The transaction that moved the creature
 * owns the dice, and repeats this from its recorded dice when it commits. */
export function springSnare(state:readonly Combatant[],moverId:string,sprung:SprungSnare,g:SpringGeometry,applicationId:string,roll:DieRoller):{state:Combatant[];hits:SnareHit[];ground?:TemporaryTerrainGrant;gone:boolean}{
 const {owner,snare,rule,from}=sprung,at={...square(snare.x,snare.y,g.tileMap),zFt:snare.elevationFt},hits:SnareHit[]=[];
 const until=rule.again&&(snare.untilSeconds??(g.nowSeconds??0)+rule.again.seconds);
 let working=rule.scattered?[...state]:changeSnares(state,owner.id,l=>l.flatMap(s=>s.id!==snare.id?[s]:until===undefined?[]:[{...s,untilSeconds:until}]));
 if(rule.scatters){
  // The canister bursts: what it held is a hazard of its own, in the square chosen.
  const caltrops=scattered(snare,g.tileMap);
  working=changeSnares(working,owner.id,l=>[...l,caltrops]);
  const there=working.find(c=>!c.defeated&&!c.mountedOnId&&stands(c,{...c},caltrops,compiledSnare(CALTROPS)!)&&contactsGroundDuringMove(c,'stride'));
  if(!there)return {state:working,hits:[{recipientId:moverId,degree:'immune',amount:0,hpLost:0,label:rule.name}],gone:true};
  const now=springSnare(working,there.id,{owner:working.find(c=>c.id===owner.id)!,snare:caltrops,rule:compiledSnare(CALTROPS)!},g,applicationId,roll);
  return {...now,gone:true};
 }
 const ground=rule.ground&&snareGround(sprung,g,roll);
 if(ground)working=working.map(c=>c.id===owner.id?{...c,temporaryTerrain:[...(c.temporaryTerrain??[]),ground]}:c);
 const outcomes=rule.outcomes;
 if(!outcomes)return {state:working,hits:[],gone:true,...(ground?{ground}:{})};
 const [dx,dy]=from?[Math.sign(from.x-snare.x),Math.sign(from.y-snare.y)]:[0,0];
 const aimed=rule.area&&(dx||dy)?(rule.area.shape==='line'?getLineCells:getConeCells)(snare.x,snare.y,snare.x+dx,snare.y+dy,rule.area.feet,g.encounter as CombatEncounterData,g.tileMap):undefined;
 const reach=rule.area?.feet??rule.radiusFt,area=rule.area?aimed??new Set<string>():rule.radiusFt===undefined?undefined:getEmanationCells(snare.x,snare.y,rule.radiusFt,g.encounter,g.tileMap);
 // Whoever sprang it is always caught.
 const recipients=working.filter(c=>!c.defeated&&(c.id===moverId||area&&areaCatches({shape:rule.area?.shape==='line'?'line':rule.area?'cone':'emanation',sizeFt:reach!,origin:at,aim:rule.area?{x:snare.x+dx,y:snare.y+dy,zFt:snare.elevationFt}:at,cells:area},c,[]))).map(c=>c.id);
 const listed=snareDamage(rule,snare.choice),base=listed.map((p,i)=>({type:p.type,amount:rollReviewedFormula(p.formula,roll),source:String(i)})),type=listed[0]?.type;
 const damaging=listed.length>0,movement=movementSaveContext(outcomes);let ruined=false;
 for(const recipientId of recipients){
  const target=working.find(c=>c.id===recipientId)!;
  if(target.defeated)continue;
  // A purely visual effect does nothing to a creature that cannot see.
  if(explicitEffectTraitImmunities(target,rule.traits).length||!damaging&&rule.traits.includes('visual')&&target.conditions.some(c=>c.name==='Blinded')){hits.push({recipientId,degree:'immune',amount:0,hpLost:0,label:rule.name});continue;}
  const natural=checkedDie(roll,20),effectClock={nowSeconds:g.nowSeconds};
  const check=rule.save?resolveRolledEffectSave(target,rule.save,natural,snare.dc,rule.traits,[],[],{damaging,magical:rule.magical,movement,effectClock}):
   (total=>({rollTotal:total,degree:evaluateCheckDegree(natural,total,snare.dc)}))(natural+resolveCombatSkillCheck(target,rule.skill!,[],'rolled-skill',undefined,undefined,effectClock).total);
  const leaves=rule.leaves?.[check.degree],source={sourceId:'snare:'+snare.id,applicationId};
  const said=resolveExplicitSaveOutcome(outcomes,check.degree,[],{originId:owner.id,targetId:recipientId});
  const packets=rule.save&&avoidsSaveDamage(target,rule.save,check.degree)?[]:scaleDamageRoll(base,outcomes[check.degree].damageMultiplier,'whole-roll').components.map(({source:_source,...p})=>p).filter(p=>p.amount>0);
  // On the creature's own turn, "its next turn" is the one after this.
  const conditions=said.conditions.map((c):ConditionInstance=>({...c,...(c.expiresOnId===recipientId&&c.expiresAt==='end'&&g.turnOwnerId===recipientId?{durationRounds:c.durationRounds!+1}:{}),...(c.name==='Sickened'?{spellDC:snare.dc}:{})}));
  for(const p of said.persistent)conditions.push({name:'Persistent Damage',damageFormula:p.formula,damageType:p.type,...(p.persistentMultiplier?{persistentMultiplier:p.persistentMultiplier}:{}),...source});
  if(leaves?.whilePersistent)conditions.push({...leaves.whilePersistent,...source,expiresWithCondition:{name:'Persistent Damage',...source,damageType:said.persistent[0].type}});
  for(const h of rule.holds?.[check.degree]??[])conditions.push(heldBy(h,owner.id));
  if(leaves?.slowsUntilHealed)conditions.push({name:'Item Effect',conditionSpeedPenaltyFt:-leaves.slowsUntilHealed,endsWhenHealed:true,...source});
  if(leaves?.saves){const {trait,type,value,rounds}=leaves.saves;conditions.push(effectGrant((['save','reflex'] as const).map(selector=>({kind:'check',selector,type,value,anyEffectTraits:[trait]})),rounds,owner.id));}
  if(leaves?.powder)conditions.push({name:'Clinging Powder',value:leaves.powder==='hidden'?1:2});
  if(leaves?.bombEffects)conditions.push(...bombHit(snare.choice!,owner.id,recipientId,g.turnOwnerId,source));
  if(rule.bleeds&&packets.length)conditions.push({name:'Persistent Damage',damageFormula:rule.bleeds.formula,damageType:rule.bleeds.type,conditionSpeedPenaltyFt:rule.bleeds.speedPenaltyFt,persistentRecoveryInteract:'pending',interactRecovery:'self',...source});
  const result=settleSaveOutcome(working,{packets,conditions,persistent:[]},{originKind:'environment',originId:'snare:'+snare.id,applicationId,targetId:recipientId,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,
   fallbackDamageType:type??'untyped',saveDegree:check.degree,criticalDamage:!!rule.save&&check.degree==='criticalFailure',magical:rule.magical,tileMap:g.tileMap,regeneration:g.regeneration,
   damageSource:{magical:rule.magical,ghostTouch:false,directEffectTraits:rule.traits}},roll);
  working=result.state;ruined||=result.damage>0;
  hits.push({recipientId,natural,total:check.rollTotal,degree:check.degree,amount:result.damage,hpLost:result.hpDamage,label:rule.name,dc:snare.dc,check:rule.save??rule.skill!,...(type?{damageType:type}:{})});
  if(leaves?.pushFt&&!working.find(c=>c.id===recipientId)!.defeated)working=pushAlong(working,owner.id,recipientId,leaves.pushFt,snare.toward!,g,roll,hits);
 }
 if(rule.scattered&&ruined)working=withoutSnare(working,owner.id,snare.id);
 return {state:working,hits,gone:rule.scattered?ruined:until===undefined,...(ground?{ground}:{})};
}
/** What the bomb inside does to a creature it hits, apart from its damage. */
function bombHit(sourceId:string,ownerId:string,recipientId:string,turnOwnerId:string|undefined,source:{sourceId:string;applicationId:string}):ConditionInstance[]{
 const {persistent:p,rider:r}=compiledBomb(sourceId)!,out:ConditionInstance[]=[];
 if(p)out.push({name:'Persistent Damage',damageFormula:p.formula,damageType:p.type,...(p.speedPenaltyFt?{conditionSpeedPenaltyFt:p.speedPenaltyFt}:{}),...(p.recoveryInteract?{persistentRecoveryInteract:'pending' as const,interactRecovery:'self' as const}:{}),...source});
 if(r)out.push({name:(r.name==='Speed penalty'?'Frost Vial':r.name) as ConditionInstance['name'],...(r.value?{value:r.value}:{}),...(r.until==='thrower-turn-start'?{durationRounds:1,expiresOnId:ownerId,expiresAt:'start' as const}:r.until==='own-turn-end'?{durationRounds:turnOwnerId===recipientId?2:1,expiresOnId:recipientId,expiresAt:'end' as const}:{})});
 return out;
}
/** Pushed the way the snare points, through anything on the way. */
function pushAlong(state:readonly Combatant[],ownerId:string,targetId:string,feet:number,toward:readonly [number,number],g:SpringGeometry,roll:DieRoller,hits:SnareHit[]):Combatant[]{
 // The jet is nobody and takes no room; only its direction counts.
 const jet={...state.find(c=>c.id===targetId)!,id:'snare:jet',x:-100,y:-100,defeated:false,mountedOnId:undefined,mountedRiderId:undefined} as Combatant;
 const moved=settleRadialForcedMovement([...state,jet],jet.id,targetId,{direction:'away',feet},g.encounter as CombatEncounterData,g.tileMap,{vector:toward,hazardsDisabled:false});
 if(moved.status!=='moved')return [...state];
 const settled=settleForcedTerrainContacts(state,targetId,moved.path??[],g as Parameters<typeof settleForcedTerrainContacts>[3],roll);
 for(const h of settled.hits)hits.push({recipientId:h.recipientId??targetId,degree:h.check?.degree??'immune',amount:h.amount,hpLost:h.hpLost,label:compiledSnare(h.sourceId)?.name??'Terrain',damageType:h.damageType,...(h.check?{natural:h.check.natural,total:h.check.total,dc:h.check.dc,check:h.check.saveType}:{})});
 return settled.hits.length?settled.state:moved.state.filter(c=>c.id!==jet.id);
}
/** What a caltrop canister leaves behind. */
const scattered=(s:PlacedSnare,tiles:Map<string,GridTile>|undefined):PlacedSnare=>{
 const x=s.x+(s.toward?.[0]??0),y=s.y+(s.toward?.[1]??0);
 return {id:s.id+':scattered',sourceId:CALTROPS,encounterId:s.encounterId,x,y,elevationFt:tiles?getTileElevationFt(x,y,tiles):s.elevationFt,dc:compiledSnare(CALTROPS)!.dc!};
};
/** The ground a snare changes, timed by its maker's turns. */
function snareGround({owner,snare,rule}:SprungSnare,g:SpringGeometry,roll:DieRoller):TemporaryTerrainGrant{
 const {rounds,difficult,darkness}=rule.ground!,cells=(difficult?corner(snare):[{x:snare.x,y:snare.y}]).filter(c=>g.tileMap.get(tileKey(c.x,c.y))?.terrain!=='wall');
 return bindTemporaryTerrain({anchor:'cast-area',difficult:!!difficult,...(darkness?{darkness}:{}),duration:{value:rollReviewedFormula(rounds,roll),unit:'round'}},{id:JSON.stringify([snare.id,'snare-ground']),sourceId:snare.sourceId},g.encounter,g.tileMap,cells,
  {originId:owner.id,recipientId:owner.id,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId??owner.id,phase:'during-turn',turnCapOnly:true}});
}
const notices={noise:'It makes a loud noise. Everyone within hearing knows something set it off.',flare:'A flare shoots into the sky.',mark:'It leaves a mark that shows its maker that something came this way.'};
const json=(v:unknown):Json=>{const copy:unknown=JSON.parse(JSON.stringify(v));if(!isJson(copy))throw Error('Invalid snare evidence');return copy;};
/** What happened, for whoever tells the players. */
export function snareEvents(sprung:SprungSnare,result:Pick<ReturnType<typeof springSnare>,'hits'|'ground'>,moverId:string,base:{id:string;transactionId:string;actionId:string;instance?:RuleEvent['instance']}):RuleEvent[]{
 const {snare,rule}=sprung,where={square:tileKey(snare.x,snare.y),x:snare.x,y:snare.y,zFt:snare.elevationFt};
 const common=(id:string)=>({transactionId:base.transactionId,actorId:id,actionId:base.actionId,targetIds:[id],...(base.instance?{instance:base.instance}:{})});
 const said=rule.alert?notices[rule.alert]:rule.ground?.darkness?'Unnatural darkness fills its square.':rule.ground?'The ground around it becomes difficult terrain.':rule.scatters?'Caltrops scatter over the ground.':undefined;
 return [...(said?[{...common(moverId),id:base.id+':notice',type:'check.after' as const,data:{kind:'class-feat',label:rule.name,detail:said}}]:[]),
  ...result.hits.flatMap((h,i):RuleEvent[]=>h.degree==='immune'?[]:[{...common(h.recipientId),id:base.id+':save:'+h.recipientId+(i&&result.hits.findIndex(o=>o.recipientId===h.recipientId)<i?':'+i:''),type:'check.degree',data:{degree:h.degree,natural:h.natural!,total:h.total!,dc:h.dc!,saveType:h.check!,label:h.label,...where}},
   ...(h.amount>0?[{...common(h.recipientId),id:base.id+':after:'+i+':'+h.recipientId,type:'damage.after' as const,data:{amount:h.amount,hpLost:h.hpLost,damageType:h.damageType!,label:h.label,...where}}]:[])])];
}
/** The change and events of one sprung snare, for the movement that sprang it. */
export function snareTransition(state:readonly Combatant[],mover:{id:string;mode:string;from:Footprint;to:Footprint},sprung:SprungSnare,g:SpringGeometry,base:{id:string;transactionId:string;source:StateChange['source'];instance?:RuleEvent['instance']},roll:DieRoller){
 const dice:{sides:number;value:number}[]=[],{snare}=sprung,id=base.id+':snare:'+snare.id;
 const result=springSnare(state,mover.id,sprung,g,id,sides=>{const value=roll(sides);dice.push({sides,value});return value;});
 const place=(p:Footprint)=>({x:p.x,y:p.y,zFt:p.zFt??0});
 const change:StateChange={id,type:SNARE_SPRUNG,entityId:mover.id,source:base.source,data:{snareId:snare.id,mode:mover.mode,from:place(mover.from),to:place(mover.to),turnOwnerId:g.turnOwnerId,dice,hits:json(result.hits),...(result.gone?{}:{stays:true}),...(result.ground?{laidGround:json(result.ground)}:{}),...(g.regeneration?{regenerationBound:true}:{})}};
 return {state:result.state,change,ground:result.ground,events:snareEvents(sprung,result,mover.id,{...base,id,actionId:'movement:entry-consequence'})};
}
export function applySprungSnare(state:readonly Combatant[],change:StateChange,g:SpringGeometry):Combatant[]{
 const d=change.data as unknown as {snareId:string;mode:string;from:Footprint;to:Footprint;turnOwnerId:string;dice:{sides:number;value:number}[];hits:Json;stays?:true;laidGround?:Json},mover=state.find(c=>c.id===change.entityId);
 if(!mover||d.turnOwnerId!==g.turnOwnerId||!Array.isArray(d.dice)||mover.x!==d.to.x||mover.y!==d.to.y)throw Error('Invalid sprung snare');
 const sprung=snaresSprung(state,g.encounter,g.tileMap,mover,d.from,d.to,d.mode,g.nowSeconds).find(s=>s.snare.id===d.snareId);
 if(!sprung)throw Error('Unbound sprung snare');
 let used=0;
 const result=springSnare(state,mover.id,sprung,g,change.id,sides=>{const die=d.dice[used++];if(die?.sides!==sides)throw Error('Invalid snare die');return checkedDie(()=>die.value,sides);});
 if(used!==d.dice.length||!equalJson(json(result.hits),d.hits)||result.gone===(d.stays===true)||!!result.ground!==!!d.laidGround||result.ground&&!equalJson(json(result.ground),d.laidGround!))throw Error('Snare result differs from its receipt');
 return result.state;
}
/** A saved fight may only hold snares that its own receipts set. */
export function validateSnareHistory(state:readonly Combatant[],receipts:readonly TransactionReceipt[]){
 if(!state.some(c=>c.snares!==undefined))return;
 const set=new Map(receipts.flatMap(r=>r.changes.filter(c=>c.type===SNARE_PLACE).map(c=>[c.id,{ownerId:c.entityId,snare:c.data.snare}] as const)));
 const gone=new Set(receipts.flatMap(r=>r.changes.filter(c=>c.type===SNARE_REMOVE||c.type===SNARE_SPRUNG&&c.data.stays!==true).map(c=>c.data.snareId)));
 for(const c of state)for(const s of c.snares??[]){
  // Caltrops thrown by a canister are known by the snare that threw them.
  const {untilSeconds,...as}=s,thrown=s.id.endsWith(':scattered'),made=set.get(thrown?s.id.slice(0,-':scattered'.length):s.id),maker=made&&made.snare as unknown as PlacedSnare,rule=compiledSnare(maker?.sourceId);
  const expected=!maker||!rule?undefined:thrown?rule.scatters&&{...scattered(maker,undefined),elevationFt:s.elevationFt}:maker;
  if(!expected||made!.ownerId!==c.id||gone.has(s.id)||untilSeconds!==undefined&&(!rule!.again||!Number.isFinite(untilSeconds))||!equalJson(json(as),json(expected)))throw Error('Snare was never set');
 }
}
