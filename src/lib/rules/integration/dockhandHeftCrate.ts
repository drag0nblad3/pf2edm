import {verifiedTemplateModifier} from '../core/creatureTemplate';
import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleIssue,RuleEvent} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {dockhandRootId} from './dockhandSwig';
import {combatActionRestrictions} from './combatConditionProjection';
import {rootManipulateReactionIssue} from './manipulateReactionDriver';
import type {GroundGeometry} from './groundMovement';
import type {PreparedAction} from '../core/actionResolver';
import {checkLineAndCover} from '../combat/visibility';
import {getPf2eDistanceFt,tileKey} from '../combat/gridGeometry';
import {occupiedSquareKeys,sizeSquares} from '../combat/areaGeometry';
import {getAreaCoverBonus,resolveRolledEffectSave} from '../combat/statistics';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {applyCombatDamage} from './combatDamage';
import {planBoneArmor,type BoneArmorPlan} from './ruggedTravel';
import {HEFT_CRATE,CRATE_TERRAIN_CHANGE,readCrateThrow,crateTerrainPlan,validateCrateTerrainChange,type CrateThrow} from './battlefieldObjects';

const source={id:HEFT_CRATE,kind:'creature' as const,name:'Heft Crate'};
const text="Published rule (manual unless separately automated): Requirements The dockhand is adjacent to a crate\nEffect The dockhand picks up a crate and heaves it up to 15 feet. Upon landing, the crate breaks open in a @Template[type:burst|distance:5]. Each creature in the area takes @Damage[2d6[bludgeoning]|options:area-damage] damage with a @Check[reflex|dc:13|basic|options:area-effect] save, and the area is difficult terrain until cleared.";
function heftTemplate(actor:Combatant,requireLiving=true):number|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||requireLiving&&(actor.defeated||actor.currentHp<=0)||root?.parentId!==dockhandRootId||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId||
 actor.abilities?.filter(a=>a.name==='Heft Crate'&&a.actions===2&&a.description===text&&a.traits?.length===1&&a.traits[0]==='manipulate').length!==1)return;
 const fists=actor.weapons.filter(w=>w.id==='CN4GwNgOryN6LNFo'&&!w.isRanged&&w.damageType==='bludgeoning'&&w.damageDice===1&&w.damageDie===4);
 if(fists.length!==1)return;
 const delta=fists[0].attackBonus-7;
 return verifiedTemplateModifier(actor.effectiveCreatureTemplate,delta)!==undefined&&fists[0].damageBonus===3+delta?delta:undefined;
}
type Plan={choice:CrateThrow;cells:string[];targets:Combatant[];dc:number;delta:number;impactTiles:Map<string,GridTile>};
export function planHeftCrate(actor:Combatant,state:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,choice:CrateThrow,nativeGeometry?:GroundGeometry):Plan|undefined{
 const delta=heftTemplate(actor);
 if(delta===undefined||actor.zFt!==0||sizeSquares(actor.size)!==1||actor.mountedOnId||actor.mountedRiderId||
 combatActionRestrictions(actor,{id:HEFT_CRATE,traits:['manipulate']}).length||actor.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled','Disarmed'].includes(c.name)))return;
 if(getPf2eDistanceFt(actor.x,actor.y,choice.crateX,choice.crateY)!==5||getPf2eDistanceFt(actor.x,actor.y,choice.x,choice.y)>15||
 checkLineAndCover(actor.x,actor.y,choice.crateX,choice.crateY,tileMap).blocked||checkLineAndCover(actor.x,actor.y,choice.x,choice.y,tileMap).blocked)return;
 if(state.some(c=>!c.defeated&&occupiedSquareKeys(c).includes(tileKey(choice.crateX,choice.crateY))))return;
 if(rootManipulateReactionIssue(state,actor,{encounter,tileMap,strike:nativeGeometry?.strike}))return;
 const terrain=crateTerrainPlan(encounter,tileMap,choice);
 if(!terrain)return;
 const targets=state.filter(c=>!c.defeated&&occupiedSquareKeys(c).some(k=>terrain.cells.includes(k)));
 // Shared-pool and airborne recipients need their own area settlement.
 if(targets.some(c=>c.zFt!==0||c.companionKind==='eidolon'||state.some(p=>p.masterCombatantId===c.id&&p.companionKind==='eidolon')||c.mountedOnId||c.mountedRiderId))return;
 return {choice,cells:terrain.cells,targets,dc:13+delta,delta,impactTiles:terrain.impactTiles};
}
export function chooseHeftCrate(actor:Combatant,state:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,nativeGeometry?:GroundGeometry):CrateThrow|undefined{
 if(actor.actionsRemaining<2||heftTemplate(actor)===undefined)return;
 let best:{choice:CrateThrow;score:number}|undefined;
 for(const tile of tileMap.values()){
  if(tile.objectKind!=='crate'||getPf2eDistanceFt(actor.x,actor.y,tile.x,tile.y)!==5)continue;
  for(let y=actor.y-3;y<=actor.y+3;y++)for(let x=actor.x-3;x<=actor.x+3;x++){
   const choice={crateX:tile.x,crateY:tile.y,x,y};
   const p=planHeftCrate(actor,state,encounter,tileMap,choice,nativeGeometry);
   if(!p)continue;
   const score=p.targets.reduce((n,t)=>n+(t.side==='enemy'?-3:2),0);
   if(score>0&&(!best||score>best.score))best={choice,score};
  }
 }
 return best?.choice;
}
export const heftCrateDefinition:ActionDefinition={id:HEFT_CRATE,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:HEFT_CRATE+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[{id:HEFT_CRATE+':effect',type:HEFT_CRATE,data:{}}]};
export function heftCrateRequest(id:string,actorId:string,choice:CrateThrow):ActionRequest{return {id,actorId,actionId:HEFT_CRATE,targetIds:[],choices:{...choice}};}
function damageState(state:readonly Combatant[],targetId:string,actorId:string,amount:number,critical:boolean,roll:DieRoller,boneArmor?:BoneArmorPlan){
 if(!amount)return {state:[...state],damage:0,hpDamage:0,boneArmor:undefined};
 return applyCombatDamage([...state],{targetId,rawDamage:amount,damageType:'bludgeoning',isCrit:critical,extra:{attackerId:actorId,criticalAttack:false,boneArmor,damageSource:{magical:false,ghostTouch:false,materials:[]}}},actorId,roll);
}
export function applyHeftCrateChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 if(change.type===CRATE_TERRAIN_CHANGE){
  validateCrateTerrainChange(change);
  const actor=state.find(c=>c.id===change.entityId);
  if(!actor||heftTemplate(actor)===undefined||actor.x!==d.originX||actor.y!==d.originY)throw Error('Invalid crate terrain actor');
  // Terrain is projected from this committed receipt, not from a second
  // mutable state store. A failed transaction publishes neither component.
  return [...state];
 }
 const actor=state.find(c=>c.id===d.actorId),delta=actor?heftTemplate(actor,false):undefined;
 if(change.type!=='dockhand.crate-damage'||change.source.id!==HEFT_CRATE||typeof d.actorId!=='string'||typeof d.amount!=='number'||!Number.isSafeInteger(d.amount)||d.amount<0||delta===undefined||d.amount>2*(12+delta)||typeof d.critical!=='boolean'||!Array.isArray(d.recoveryDice)||!state.some(c=>c.id===change.entityId))throw Error('Invalid crate damage');
 const tape=[...d.recoveryDice];
 const result=damageState(state,change.entityId,d.actorId,d.amount,d.critical,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid crate recovery die');return n;},d.boneArmor===undefined?undefined:d.boneArmor as unknown as BoneArmorPlan);
 if(tape.length)throw Error('Unused crate recovery dice');
 return result.state;
}
/** The same complete target plan is re-derived before and after a reaction. */
export function readHeftCratePlan(state:readonly Combatant[],action:PreparedAction,g:StrikeGeometry){
 const actor=state.find(c=>c.id===action.context.actorId),f=action.context.facts;
 const choice=readCrateThrow({crateX:f['crate.crateX'],crateY:f['crate.crateY'],x:f['crate.x'],y:f['crate.y']});
 return actor&&actor.id===g.turnOwnerId&&choice?planHeftCrate(actor,state,g.encounter,g.tileMap,choice,{encounter:g.encounter,tileMap:g.tileMap,strike:g}):undefined;
}
export function createHeftCrateHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>readHeftCratePlan(state,i.action,g);
 return {type:HEFT_CRATE,validate(state,i):RuleIssue[]{return read(state,i)?[]:[{code:'crate-unavailable',ruleId:HEFT_CRATE,message:'Requires adjacent liftable crate, legal landing and supported recipients',source}];},
 begin(state,i,random){
  const p=read(state,i),actorId=i.action.context.actorId,actor=state.find(c=>c.id===actorId);
  if(!p||!actor)throw Error('Heft Crate unavailable');
  const roll=dieRollerFromRandom(random),base=Math.max(1,roll(6)+roll(6)+p.delta),changes:StateChange[]=[{id:i.occurrenceId+':terrain',type:CRATE_TERRAIN_CHANGE,entityId:actorId,source,data:{...p.choice,originX:actor.x,originY:actor.y,cells:p.cells}}],events:RuleEvent[]=[];
  const requestId=i.action.context.instance!.rootId;
  let working=[...state];
  for(const target of p.targets){
   const cover=getAreaCoverBonus(target,p.choice.x,p.choice.y,p.impactTiles);
   const check=resolveRolledEffectSave(target,'reflex',roll(20),p.dc,['manipulate'],cover?[{source:'Area cover',type:'circumstance',value:cover}]:[]);
   const amount=scaleDamage(base,basicSaveMultiplier(check.degree,target,'reflex')),recoveryDice:number[]=[];
   const current=working.find(c=>c.id===target.id)!;
   const armor=amount>0?planBoneArmor(current,working,p.impactTiles):undefined;
   const result=damageState(working,target.id,actorId,amount,check.degree==='criticalFailure',sides=>{const n=roll(sides);recoveryDice.push(n);return n;},armor);
   working=result.state;
   changes.push({id:i.occurrenceId+':damage:'+target.id,type:'dockhand.crate-damage',entityId:target.id,source,data:{actorId,amount,critical:check.degree==='criticalFailure',recoveryDice,...(armor===undefined?{}:{boneArmor:JSON.parse(JSON.stringify(armor))})}});
   const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:i.occurrenceId+':'+suffix+':'+target.id,type,transactionId:requestId,actorId,actionId:HEFT_CRATE,targetIds:[target.id],data});
   events.push(event('save','check.degree',{subjectId:target.id,degree:check.degree}),event('damage','damage.after',{amount:result.damage,hpLost:result.hpDamage}));
   for(const hit of result.boneArmor?.hits??[]){
    const reaction=(type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({...event('bone-armor:'+type+':'+hit.targetId,type,data),actorId:target.id,actionId:'creature:bone-armor',targetIds:[hit.targetId]});
    events.push(reaction('check.degree',{degree:hit.degree,saveType:'reflex'}),reaction('damage.after',{amount:hit.amount,hpLost:hit.hpLost}));
   }
  }
  return {status:'continue',changes,events,trace:[{phase:'effect',ruleId:HEFT_CRATE,outcome:'applied',detail:'Crate thrown; '+base+' base bludgeoning, basic Reflex DC '+p.dc+'; burst becomes difficult terrain',source}]};
 }};
}
