import {ownedConstructClimb} from './constructCompanion';
import type {Combatant,GridTile,SaveKey} from '../../../types/pf2e';
import type {RuleEvent,StateChange,RandomSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MovementPoint} from './movementWindows';
import {occupiedSquareKeys,getTileElevationFt} from '../combat/gridGeometry';
import {resolveRolledEffectSave} from '../combat/statistics';
import {dieRollerFromRandom} from '../resolution/checks';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {parseDamageFormula} from '../resolution/damageFormula';
import {canonicalDamageType} from '../../damagePackets';
import {getLevelDC,rollFormula} from '../../pf2eRules';
import {ancestryFallingDamage} from '../../ancestryHeritageRules';
import {applyCombatDamage,type RegenerationDamageAuthority} from './combatDamage';
import {nativeRegenerationIssue,directRegenerationDamageAuthority} from './nativeRegenerationAuthority';
import {combatActionRestrictions} from './combatConditionProjection';
import {planDamageTriggeredRetaliation} from './ruggedTravel';

export interface MovementConsequenceAuthority {
 readonly encounterLevel:number;
 readonly hazardsDisabled:boolean;
 readonly turnOwnerId:string;
}
export function enteredHazardTiles(actor:Combatant,from:MovementPoint,to:MovementPoint,tiles:Map<string,GridTile>){
 const previous=new Set(occupiedSquareKeys({...actor,...from}));
 return occupiedSquareKeys({...actor,...to}).flatMap(key=>{
   const tile=tiles.get(key);
   return !previous.has(key)&&tile?.terrain==='hazard'?[{key,tile}]:[];
 });
}
const hazardDamageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','untyped']);
/** Existing tile data may contain an explicit damage-type suffix. Preserve
 * force and Reflex defaults for old untyped tile profiles; reject unknown
 * formulas/types rather than silently rolling zero or substituting force. */
export function tileHazardProfile(tile:GridTile,encounterLevel:number){
 const saveType:SaveKey=tile.hazardSaveType??'reflex';
 const dc=tile.hazardDC??getLevelDC(encounterLevel);
 const text=tile.hazardDamage??'1d8';
 if(typeof text!=='string'||!['fortitude','reflex','will'].includes(saveType)||!Number.isSafeInteger(dc)||dc<1)return;
 const suffix=/^(.*?)\s+([a-z]+)$/i.exec(text.trim());
 const formula=suffix?suffix[1].trim():text.trim();
 const damageType=suffix?canonicalDamageType(suffix[2]):'force';
 if(!hazardDamageTypes.has(damageType)||!parseDamageFormula(formula))return;
 return {formula,damageType,saveType,dc};
}
/** Existing authored tile-hazard policy, not a generic hazard stat-block interpreter. */
export function movementConsequenceIssue(actor:Combatant,path:readonly string[],tiles:Map<string,GridTile>,authority:MovementConsequenceAuthority,state:readonly Combatant[],regeneration?:RegenerationDamageAuthority){
 if(!Number.isFinite(authority.encounterLevel)||!authority.turnOwnerId||!state.some(c=>c.id===authority.turnOwnerId))return 'Missing movement consequence authority';
 if(regeneration&&nativeRegenerationIssue(state,regeneration.encounterId,regeneration))return 'Invalid regeneration movement authority';
 if(actor.regenerationState&&!regeneration||actor.companionKind==='eidolon'||state.some(c=>c.masterCombatantId===actor.id&&c.companionKind==='eidolon'&&c.regenerationState))return 'Movement damage requires reviewed linked-pool/regeneration authority';
 for(const key of path){
   const [x,y]=key.split(',').map(Number),zFt=getTileElevationFt(x,y,tiles);
   if(occupiedSquareKeys({...actor,x,y}).some(k=>(tiles.get(k)?.elevationFt??0)!==zFt))return 'Mixed-height footprint requires manual movement';
 }
 if(!authority.hazardsDisabled)for(let i=1;i<path.length;i++){
   const point=(key:string)=>{const [x,y]=key.split(',').map(Number);return {x,y,zFt:getTileElevationFt(x,y,tiles)};};
   for(const {tile} of enteredHazardTiles(actor,point(path[i-1]),point(path[i]),tiles))if(!tileHazardProfile(tile,authority.encounterLevel))return 'Unsupported authored tile hazard profile';
 }
 return undefined;
}
/** Replay authorized damage without drawing fresh dice. */
export function applyMovementEntryDamage(state:readonly Combatant[],change:StateChange,regeneration?:RegenerationDamageAuthority,tiles?:Map<string,GridTile>){
 const d=change.data,amount=d.amount,tape=d.recoveryDice;
 if(change.type!=='movement.entry-damage'||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<0||!Array.isArray(tape)||!tape.every(n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=1)||typeof d.turnOwnerId!=='string'||typeof d.damageType!=='string'||!hazardDamageTypes.has(d.damageType)||d.falling===true&&d.damageType!=='bludgeoning')throw Error('Invalid movement entry damage');
 const boneArmor=planDamageTriggeredRetaliation(state,change.entityId,[{type:d.damageType,amount}],tiles);
 if(JSON.stringify(d.boneArmor)!==JSON.stringify(boneArmor))throw Error('Movement retaliation plan differs from authoritative geometry');
 const authority=directRegenerationDamageAuthority(regeneration,change.entityId,!!boneArmor);
 if((d.regenerationBound===true)!==!!authority)throw Error('Movement regeneration receipt authority mismatch');
 const dice=[...tape] as number[];
 const result=applyCombatDamage([...state],{targetId:change.entityId,rawDamage:amount,damageType:String(d.damageType),isCrit:d.critical===true,extra:{falling:d.falling===true,boneArmor}},d.turnOwnerId,sides=>{const n=dice.shift();if(n===undefined||n>sides)throw Error('Invalid movement recovery die');return n;},authority);
 if(dice.length)throw Error('Unused movement recovery dice');
 return result.state;
}
/** Settle each entered tile before any subsequent departure. */
export function resolveMovementEntry(state:readonly Combatant[],invocation:EffectInvocation,from:MovementPoint,to:MovementPoint,index:number,tiles:Map<string,GridTile>,authority:MovementConsequenceAuthority,random:RandomSource,regeneration?:RegenerationDamageAuthority){
 const instance=invocation.action.context.instance!,actorId=instance.actorId;
 let working=[...state];
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 const roll=dieRollerFromRandom(random);
 const emit=(id:string,type:RuleEvent['type'],data:RuleEvent['data'])=>events.push({id,type,transactionId:instance.rootId,actorId,actionId:'movement:entry-consequence',targetIds:[actorId],instance,data});
 const get=()=>working.find(c=>c.id===actorId);
 const able=()=>{const a=get();return !!a&&!a.defeated&&a.currentHp>0&&!combatActionRestrictions(a,{id:invocation.action.definition.id==='basic:crawl'?'crawl':'stride',traits:['move']}).length;};
 const damage=(id:string,raw:number,damageType:string,critical:boolean,falling:boolean,label:string,key:string)=>{
   if(raw<=0)return;
   const recoveryDice:number[]=[];
   const boneArmor=planDamageTriggeredRetaliation(working,actorId,[{type:damageType,amount:raw}],tiles);
   const regen=directRegenerationDamageAuthority(regeneration,actorId,!!boneArmor);
   const result=applyCombatDamage(working,{targetId:actorId,rawDamage:raw,damageType,isCrit:critical,extra:{falling,boneArmor}},authority.turnOwnerId,sides=>{const n=roll(sides);recoveryDice.push(n);return n;},regen);
   changes.push({id:id+':damage',type:'movement.entry-damage',entityId:actorId,source:invocation.action.definition.source,data:{amount:raw,damageType,critical,falling,turnOwnerId:authority.turnOwnerId,recoveryDice,...(boneArmor?{boneArmor:JSON.parse(JSON.stringify(boneArmor))}:{}),...(regen?{regenerationBound:true}:{})}});
   working=result.state;
   emit(id+':after','damage.after',{amount:result.damage,hpLost:result.hpDamage,damageType,label,square:key,x:to.x,y:to.y,zFt:to.zFt});
   for(const hit of result.boneArmor?.hits??[]){
    const base={transactionId:instance.rootId,actorId,actionId:'creature:bone-armor',targetIds:[hit.targetId],instance};
    events.push({...base,id:id+':bone-armor:save:'+hit.targetId,type:'check.degree',data:{degree:hit.degree,saveType:'reflex'}},
     {...base,id:id+':bone-armor:damage:'+hit.targetId,type:'damage.after',data:{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'}});
   }
 };
 const drop=Math.max(0,from.zFt-to.zFt);
 const controlledDescent=invocation.action.definition.id==='basic:climb'&&!!get()&&ownedConstructClimb(working,get()!,authority.turnOwnerId);
 if(drop>=5&&get()&&!controlledDescent){
   const id=invocation.occurrenceId+':entry:'+index+':fall';
   damage(id,ancestryFallingDamage(get()!,drop),'bludgeoning',false,true,'Fall '+drop+' ft',to.x+','+to.y);
 }
 // A fallen, prone creature still entered the tile. Only incapacitation skips its later triggers.
 if(!authority.hazardsDisabled&&get()&&!get()!.defeated&&get()!.currentHp>0){
   for(const {key,tile} of enteredHazardTiles(get()!,from,to,tiles)){
     const actor=get()!,id=invocation.occurrenceId+':entry:'+index+':hazard:'+key;
     const profile=tileHazardProfile(tile,authority.encounterLevel);
     if(!profile)throw Error('Unsupported authored tile hazard profile');
     const {dc,saveType,damageType,formula}=profile;
     const natural=roll(20),save=resolveRolledEffectSave(actor,saveType,natural,dc,tile.hazardKind==='trap'?['trap']:[]);
     const total=save.rollTotal,degree=save.degree,label=tile.label??'Hazard';
     emit(id+':save','check.degree',{degree,natural,total,dc,saveType,label,square:key,x:to.x,y:to.y,zFt:to.zFt});
     const amount=scaleDamage(Math.max(0,rollFormula(formula,roll).total),basicSaveMultiplier(degree));
     damage(id,amount,damageType,degree==='criticalFailure',false,label,key);
     if(get()!.defeated||get()!.currentHp<=0)break;
   }
 }
 return {status:able()?'continue' as const:'disrupted' as const,changes,events,trace:[]};
}
