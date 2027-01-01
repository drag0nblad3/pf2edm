import {landsRolling,markLanding} from './conditionResponses';
import {ownedConstructClimb,isPrototypeConstruct} from './constructCompanion';
import {reviewedClimbSpeed} from '../combat/movementTraversal';
import {snaresSprung,snareTransition} from './snares';
import {enterAuras} from './creatureSaveAuras';
import type {StrikeGeometry} from './atomicStrike';
import {combatTerrainRoster,hasCombatTerrain,planTemporaryTerrainDamage,terrainLabel,type TerrainDamageContact} from './temporaryBattlefieldTerrain';
import {contactsGroundDuringMove} from '../combat/groundContact';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {terrainContactDamageContext,terrainContactImmune} from './terrainContactResolution';
import type {Combatant,GridTile,SaveKey,CombatEncounterData} from '../../../types/pf2e';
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
export function applyMovementEntryDamage(state:readonly Combatant[],change:StateChange,regeneration?:RegenerationDamageAuthority,tiles?:Map<string,GridTile>,board?:CombatEncounterData,nowSeconds?:number){
 const d=change.data,amount=d.amount,tape=d.recoveryDice;
 if(change.type!=='movement.entry-damage'||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<0||!Array.isArray(tape)||!tape.every(n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=1)||typeof d.turnOwnerId!=='string'||typeof d.damageType!=='string'||!hazardDamageTypes.has(d.damageType)||d.falling===true&&d.damageType!=='bludgeoning')throw Error('Invalid movement entry damage');
 let terrainContact:TerrainDamageContact|undefined;
 if(d.terrain!==undefined){
  if(!board||!tiles||!d.terrain||typeof d.terrain!=='object'||Array.isArray(d.terrain))throw Error('Missing terrain entry authority');
  const evidence=d.terrain as Record<string,unknown>,actor=state.find(a=>a.id===change.entityId),from=evidence.from as MovementPoint;
  if(!actor||!from||![from.x,from.y,from.zFt].every(n=>typeof n==='number'&&Number.isFinite(n))||typeof evidence.mode!=='string'||!contactsGroundDuringMove(actor,evidence.mode)||d.falling===true)throw Error('Invalid terrain entry geometry');
  const hit=planTemporaryTerrainDamage(combatTerrainRoster(state,board),board,tiles,{kind:'movement-entry',actor,previous:{...actor,...from}}).find(h=>h.grantId===evidence.grantId&&JSON.stringify(h.cells)===JSON.stringify(evidence.cells));
  if(!hit||hit.damageType!==d.damageType||hit.originId!==evidence.originId)throw Error('Unbound terrain entry receipt');
  if(terrainContactImmune(actor,hit,state))throw Error('Immune terrain recipient cannot receive entry damage');
  terrainContact=hit;
 }
 const boneArmor=planDamageTriggeredRetaliation(state,change.entityId,[{type:d.damageType,amount}],tiles);
 if(JSON.stringify(d.boneArmor)!==JSON.stringify(boneArmor))throw Error('Movement retaliation plan differs from authoritative geometry');
 const authority=directRegenerationDamageAuthority(regeneration,change.entityId,!!boneArmor);
 if((d.regenerationBound===true)!==!!authority)throw Error('Movement regeneration receipt authority mismatch');
 const dice=[...tape] as number[];
 const result=applyCombatDamage([...state],{targetId:change.entityId,rawDamage:amount,damageType:String(d.damageType),isCrit:d.critical===true,extra:{nowSeconds,falling:d.falling===true,boneArmor,...(terrainContact?terrainContactDamageContext(terrainContact):{})}},d.turnOwnerId,sides=>{const n=dice.shift();if(n===undefined||n>sides)throw Error('Invalid movement recovery die');return n;},authority);
 if(dice.length)throw Error('Unused movement recovery dice');
 return result.state;
}
/** Settle each entered tile before any subsequent departure. */
export function resolveMovementEntry(state:readonly Combatant[],invocation:EffectInvocation,from:MovementPoint,to:MovementPoint,index:number,tiles:Map<string,GridTile>,authority:MovementConsequenceAuthority,random:RandomSource,regeneration?:RegenerationDamageAuthority,board?:CombatEncounterData,nowSeconds?:number,strike?:StrikeGeometry){
 const instance=invocation.action.context.instance!,actorId=instance.actorId;
 let working=[...state];
 const changes:StateChange[]=[],events:RuleEvent[]=[];
 const roll=dieRollerFromRandom(random);
 const emit=(id:string,type:RuleEvent['type'],data:RuleEvent['data'],targetId=actorId)=>events.push({id,type,transactionId:instance.rootId,actorId,actionId:'movement:entry-consequence',targetIds:[targetId],instance,data});
 const get=()=>working.find(c=>c.id===actorId);
 const able=()=>{const a=get();return !!a&&!a.defeated&&a.currentHp>0&&!combatActionRestrictions(a,{id:invocation.action.definition.id==='basic:crawl'?'crawl':'stride',traits:['move']}).length;};
 const damage=(id:string,raw:number,damageType:string,critical:boolean,falling:boolean,label:string,key:string,terrain?:TerrainDamageContact,recipient=actorId)=>{
   if(raw<=0)return;
   const recoveryDice:number[]=[];
   const boneArmor=planDamageTriggeredRetaliation(working,recipient,[{type:damageType,amount:raw}],tiles);
   const regen=directRegenerationDamageAuthority(regeneration,recipient,!!boneArmor);
   const result=applyCombatDamage(working,{targetId:recipient,rawDamage:raw,damageType,isCrit:critical,extra:{nowSeconds,falling,boneArmor,...(terrain?terrainContactDamageContext(terrain):{})}},authority.turnOwnerId,sides=>{const n=roll(sides);recoveryDice.push(n);return n;},regen);
   changes.push({id:id+':damage',type:'movement.entry-damage',entityId:recipient,source:invocation.action.definition.source,data:{amount:raw,damageType,critical,falling,turnOwnerId:authority.turnOwnerId,recoveryDice,...(terrain?{terrain:{grantId:terrain.grantId,originId:terrain.originId,cells:[...terrain.cells],from:{x:from.x,y:from.y,zFt:from.zFt},mode:invocation.action.definition.id.split(':').at(-1)!}}:{}),...(boneArmor?{boneArmor:JSON.parse(JSON.stringify(boneArmor))}:{}),...(regen?{regenerationBound:true}:{})}});
   working=result.state;
   emit(id+':after','damage.after',{amount:result.damage,hpLost:result.hpDamage,damageType,label,square:key,x:to.x,y:to.y,zFt:to.zFt},recipient);
   for(const hit of result.boneArmor?.hits??[]){
    const base={transactionId:instance.rootId,actorId:recipient,actionId:'creature:bone-armor',targetIds:[hit.targetId],instance};
    events.push({...base,id:id+':bone-armor:save:'+hit.targetId,type:'check.degree',data:{degree:hit.degree,saveType:'reflex'}},
     {...base,id:id+':bone-armor:damage:'+hit.targetId,type:'damage.after',data:{amount:hit.amount,hpLost:hit.hpLost,damageType:'piercing'}});
   }
 };
 const moveMode=invocation.action.definition.id.split(':').at(-1)!;
 const drop=Math.max(0,from.zFt-to.zFt);
 const climber=get();
 const controlledDescent=!!climber?.activityLeap?.intoWater||invocation.action.definition.id==='basic:climb'&&!!climber&&(isPrototypeConstruct(climber)?ownedConstructClimb(working,climber,authority.turnOwnerId):climber.id===authority.turnOwnerId&&reviewedClimbSpeed(climber)!==undefined);
 if(drop>=5&&get()&&contactsGroundDuringMove(get()!,moveMode)&&!controlledDescent){
   const id=invocation.occurrenceId+':entry:'+index+':fall';
   // Capture both occupants before damage can break the riding link.
   const rider=working.find(c=>c.id===climber?.mountedRiderId&&c.mountedOnId===actorId);
   const fall=(target:Combatant,key:string)=>{
    if(ancestryFallingDamage(target,drop)>0){hurt(target,key);return;}
    if(!landsRolling(target,drop))return;
    changes.push({id:key+':landing',type:'movement.landing',entityId:target.id,source:invocation.action.definition.source,data:{drop}});
    working=markLanding(working,target.id,drop);
   };
   const hurt=(target:Combatant,key:string)=>damage(key,ancestryFallingDamage(target,drop),'bludgeoning',false,true,'Fall '+drop+' ft',to.x+','+to.y,undefined,target.id);
   fall(get()!,id);
   if(rider)fall(rider,id+':rider');
 }
 // A fallen, prone creature still entered the tile. Only incapacitation skips its later triggers.
 if(!authority.hazardsDisabled&&get()&&!get()!.defeated&&get()!.currentHp>0&&contactsGroundDuringMove(get()!,moveMode)){
   for(const {key,tile} of enteredHazardTiles(get()!,from,to,tiles)){
     const actor=get()!,id=invocation.occurrenceId+':entry:'+index+':hazard:'+key;
     const profile=tileHazardProfile(tile,authority.encounterLevel);
     if(!profile)throw Error('Unsupported authored tile hazard profile');
     const {dc,saveType,damageType,formula}=profile;
     const natural=roll(20),save=resolveRolledEffectSave(actor,saveType,natural,dc,tile.hazardKind==='trap'?['trap']:[],[],undefined,{damaging:true,effectClock:{nowSeconds}});
     const total=save.rollTotal,degree=save.degree,label=tile.label??'Hazard';
     emit(id+':save','check.degree',{degree,natural,total,dc,saveType,label,square:key,x:to.x,y:to.y,zFt:to.zFt});
     const amount=scaleDamage(Math.max(0,rollFormula(formula,roll).total),basicSaveMultiplier(degree,actor,saveType));
     damage(id,amount,damageType,degree==='criticalFailure',false,label,key);
     if(get()!.defeated||get()!.currentHp<=0)break;
   }
 }
 // Spell-created terrain is independent of the authored-hazard disable toggle.
 if(board&&get()&&!get()!.defeated&&get()!.currentHp>0&&contactsGroundDuringMove(get()!,moveMode)&&hasCombatTerrain(working)){
  const hits=planTemporaryTerrainDamage(combatTerrainRoster(working,board),board,tiles,{kind:'movement-entry',previous:{...get()!,...from},actor:{...get()!,...to}});
  for(const [i,hit] of hits.entries()){
   if(terrainContactImmune(get()!,hit,working))continue;
   const id=invocation.occurrenceId+':entry:'+index+':terrain:'+i,label=terrainLabel(working,hit),key=hit.cells.join(';');
   let multiplier:0|0.5|1|2=1,critical=false;
   if(hit.save){
    const natural=roll(20),save=resolveRolledEffectSave(get()!,hit.save.statistic,natural,hit.save.dc,hit.sourceTraits??[],[],undefined,{damaging:true,magical:true,effectClock:{nowSeconds}});
    multiplier=basicSaveMultiplier(save.degree,get(),hit.save.statistic);critical=save.degree==='criticalFailure';
    emit(id+':save','check.degree',{degree:save.degree,natural,total:save.rollTotal,dc:hit.save.dc,saveType:hit.save.statistic,label,square:key,x:to.x,y:to.y,zFt:to.zFt});
   }
   const raw=scaleDamage(rollReviewedFormula(hit.formula,roll),multiplier);
   damage(id,raw,hit.damageType,critical,false,label,key,hit);
   if(get()!.defeated||get()!.currentHp<=0)break;
  }
 }
 let displaced=false,extraFt=0;
 // A snare is set by a creature, so the authored-hazard toggle does not reach it.
 if(board&&get()&&!get()!.defeated&&get()!.currentHp>0){
  const geometry={encounter:board,tileMap:tiles,turnOwnerId:authority.turnOwnerId,nowSeconds,regeneration};
  for(const {snare} of snaresSprung(working,board,tiles,get()!,from,to,moveMode,nowSeconds)){
   // An earlier snare may have changed whom this one can still reach.
   const live=snaresSprung(working,board,tiles,get()!,from,to,moveMode,nowSeconds).find(s=>s.snare.id===snare.id);
   if(!live||get()!.defeated||get()!.currentHp<=0)break;
   const sprung=snareTransition(working,{id:actorId,mode:moveMode,from,to},live,geometry,{id:invocation.occurrenceId+':entry:'+index,transactionId:instance.rootId,source:invocation.action.definition.source,instance},roll);
   // Difficult ground laid under a mover also costs it for the square it just entered.
   if(sprung.ground?.difficult&&!working.some(a=>a.temporaryTerrain?.some(z=>z.difficult&&z.cells.some(c=>c.x===to.x&&c.y===to.y))))extraFt+=5;
   working=sprung.state;changes.push(sprung.change);events.push(...sprung.events);
   const now=get()!;
   if(now.x!==to.x||now.y!==to.y){displaced=true;break;}
  }
 }
 // An aura reaches a flier as well, and whoever rides along.
 if(strike)for(const id of [actorId,climber?.mountedRiderId]){
  const a=working.find(c=>c.id===id);
  if(!a||a.defeated||id!==actorId&&a.mountedOnId!==actorId)continue;
  const met=enterAuras(working,a.id,{...a,...from},{...a,...to},strike,{id:invocation.occurrenceId+':entry:'+index,transactionId:instance.rootId,source:invocation.action.definition.source,instance},roll);
  working=met.state;changes.push(...met.changes);events.push(...met.events);
  const now=working.find(c=>c.id===a.id)!;
  displaced||=now.x!==a.x||now.y!==a.y;
 }
 const passenger=climber?.mountedRiderId&&working.find(c=>c.id===climber.mountedRiderId);
 const lostRider=passenger&&(passenger.defeated||passenger.currentHp<=0||passenger.conditions.some(k=>k.name==='Prone'||k.name==='Unconscious'));
 // Flight meets nothing here but auras, so only one of those can end it.
 if(moveMode==='fly'&&!changes.length)return {status:'continue' as const,changes,events,trace:[]};
 return {status:able()&&!lostRider&&!displaced?'continue' as const:'disrupted' as const,changes,events,trace:[],...(extraFt?{extraFt}:{})};
}
