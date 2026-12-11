import type {Combatant,GridTile,ImportedFeat,WeaponAttack} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {creatureDistanceFt,footprintFits,footprintsOverlap,getTileElevationFt,type OccupancyActor} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {cannotAct} from '../combat/conditionState';
import {spellCastingIssue,spellDisruptionRequirement} from './spellDisruption';
import {applyCombatHealing} from './combatHealing';
import {isValidEffectDuration,type DurationEvent,type EffectDuration} from '../effects/durations';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {planOwnedEncounterEntities,advanceOwnedEncounterEntities} from './ownedEncounterEntities';
import {CONSUME_THRALL,spendCombatDailyOwnedResource} from './dailyOwnedResources';
import {combatActionRestrictions} from './combatConditionProjection';
import {isRecord} from '../core/predicates';
import {planCastResources} from './spellCastResources';
import {resolveSpellSave,resolveSpellDC} from './spellChecks';
import {resolveExplicitSaveOutcome,settleSpellOutcomeConditions} from './spellSaveOutcomes';
import {saveResponsePossible} from './nativeSaveResponses';
import {spellEffectImmunity} from './spellDisruption';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {getTargetVisibilityState} from '../combat/visibility';
import {dieRollerFromRandom} from '../resolution/checks';
import type {GroundGeometry} from './groundMovement';
import type {RandomSource} from '../core/contracts';
import {hasCondition} from '../combat/conditionState';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const grave='class-features:oa47wZGEpPlVwPVz';
const method='class-features:lM2qUPIKrxDGp5HQ';
const fascination='class-features:PGUiN4995rreH3aU';
const puppet='class-features:vt0idZAV9EDD1UN1';
const proliferation=puppet+':thrall-proliferation';
export const CREATE_THRALL='spells:1JaRoJvlf8EPvnnD';
export const COMMAND_THRALL='actions:Gja1hFvwLUVkcQC9';
export const THRALL_CHARGE='spells:NWDTNTpfPEc821pu';
export const DEAD_WEIGHT='spells:4kQMFyRKj5Gv13zl';
const create=CREATE_THRALL;
const fascinationIds={
 bone:'class-features:4Y2Bt7bvuOeptAqS',blood:'class-features:gyN8OZZ3txxIAKLf',
 flesh:'class-features:nJLKij2UY2nxVmb9',spirit:'class-features:qle7hjEReQK0nByC',
} as const;
type Fascination=keyof typeof fascinationIds;
type Owner=Pick<Combatant,'id'|'side'|'className'|'level'|'feats'|'focusSpells'>;
function exact(f:ImportedFeat,id:string){
 return f.level===1&&f.publishedFeatSourceId===id&&(!f.sourceLink||f.sourceLink.documentId===id&&f.sourceLink.revision===revision);
}
function ownedChoice(owner:Owner,parentId:string,childId:string){
 const p=classLevelFeatureRequirements('Necromancer',1)?.find(g=>g.sourceId===parentId);
 return !!p&&!!owner.feats?.some(f=>exact(f,childId)&&f.id==='class-edge:'+p.classId+':'+p.edge+':grant:'+childId);
}
function validOwner(owner:Owner){
 return characterSourceRevision===revision&&owner.side==='pc'&&owner.className==='Necromancer'&&Number.isInteger(owner.level)&&owner.level>=1&&
  !!classLevelFeatureRequirements('Necromancer',1)?.some(edge=>edge.sourceId===grave&&owner.feats?.some(f=>exact(f,grave)&&f.actions==='passive'&&f.id==='class-edge:'+edge.classId+':'+edge.edge))&&!!owner.focusSpells?.some(s=>s.publishedSpellSourceId===create&&s.isCantrip&&s.isFocus);
}
function selectedFascination(owner:Owner):Fascination|undefined{
 const matches=(Object.keys(fascinationIds) as Fascination[]).filter(k=>ownedChoice(owner,fascination,fascinationIds[k]));
 return matches.length===1?matches[0]:undefined;
}
export type ThrallPlacement={x:number;y:number;size:'Small'|'Medium'};
/** Source: Impossible Magic pp. 27–31, class Thralls text (journal not in
 * the pinned item archive): https://conjurvtt.com/codex/class/75 .
 * A thrall is not a summoned creature or minion. Keep it out of the normal
 * combatant turn scheduler until the dedicated targeting/check adapters exist. */
export interface ThrallEntity extends ThrallPlacement {
 id:string;ownerId:string;encounterId:string;sourceId:typeof create;zFt:number;
 duration:Extract<EffectDuration,{kind:'turns'}>;
 /** Absent for standing tokens and older saves. */
 prone?:true;
}
export function thrallProfile(owner:Owner){
 const f=selectedFascination(owner);
 if(!validOwner(owner)||!f)return;
 return {level:-1,hp:1,traits:['mindless','undead'],immunities:['bleed','death','disease','mental','poison'],
  speedFt:f==='bone'?20:15,damageDice:1+Math.floor((owner.level-1)/4),dieSides:6,
  damageTypes:f==='spirit'?['bludgeoning','piercing','slashing','spirit','void']:['bludgeoning','piercing','slashing'],
  bloodHealing:f==='blood'?Math.ceil(owner.level/4):0};
}
export function validThrall(t:ThrallEntity,encounterId:string){
 return !!t&&typeof t.id==='string'&&!!t.id&&typeof t.ownerId==='string'&&!!t.ownerId&&t.encounterId===encounterId&&t.sourceId===create&&Number.isInteger(t.x)&&Number.isInteger(t.y)&&Number.isFinite(t.zFt)&&
  ['Small','Medium'].includes(t.size)&&(t.prone===undefined||t.prone===true)&&isValidEffectDuration(t.duration)&&t.duration.kind==='turns'&&
  t.duration.actorId===t.ownerId&&t.duration.boundary==='start'&&t.duration.remaining<=10;
}
export type ThrallGeometry={gridWidth:number;gridHeight:number;tiles:Map<string,GridTile>};
export type ThrallSnapshot={combatants:readonly Combatant[];thralls:readonly ThrallEntity[]};
export type CreateThrallRequest={ownerId:string;turnOwnerId:string;occurrenceId:string;placements:readonly ThrallPlacement[];clock:AbilityClock};
/** Atomic two-thrall creation mode. Optional third placement consumes the
 * Puppeteer's once-per-round grant. No partial spawn or payment on failure.
 * One-thrall + immediate Command mode needs the shared nested action owner. */
export function planCreateThralls(state:ThrallSnapshot,g:ThrallGeometry,r:CreateThrallRequest){
 return createThrallPlacement(state,g,r,2);
}
/** Internal placement primitive; the one-plus-Command route must validate
 * the entire subordinate activity before exposing the paid result. */
export function createThrallPlacement(state:ThrallSnapshot,g:ThrallGeometry,r:CreateThrallRequest,baseCount:1|2,alreadyPaid=false){
 const owner=state.combatants.find(c=>c.id===r.ownerId);
 if(!owner||r.ownerId!==r.turnOwnerId||cannotAct(owner)||!thrallProfile(owner)||!r.occurrenceId||
  !r.clock.encounterId||!Number.isSafeInteger(r.clock.round)||r.clock.round<1)return;
 const spell=owner.focusSpells!.find(s=>s.publishedSpellSourceId===create)!;
 if(spellCastingIssue(owner,spell)||spellDisruptionRequirement(owner,spell))return;
 if(state.thralls.some(t=>!validThrall(t,r.clock.encounterId))||new Set(state.thralls.map(t=>t.id)).size!==state.thralls.length)return;
 if(r.placements.length!==baseCount&&r.placements.length!==baseCount+1)return;
 const extra=r.placements.length===baseCount+1;
 if(extra&&(!ownedChoice(owner,method,puppet)||roundUseIssue(owner,proliferation,r.clock)))return;
 const debit=alreadyPaid?undefined:planCombatActionDebit(state.combatants,owner.id,1,0,'ordinary');
 if(!alreadyPaid&&!debit)return;
 const created=planOwnedEncounterEntities(state.combatants,state.thralls,g,{ownerId:owner.id,encounterId:r.clock.encounterId,occurrenceId:r.occurrenceId,sourceId:create,placements:r.placements,rangeFt:30,allowedSizes:['Small','Medium'] as const,duration:{kind:'turns',actorId:owner.id,boundary:'start',remaining:10} as const});
 if(!created)return;
 const paid=debit?applyCombatActionDebit(state.combatants,debit):[...state.combatants];
 return {combatants:extra?paid.map(c=>c.id===owner.id?spendRoundUse(c,proliferation,r.clock):c):paid,thralls:[...state.thralls,...created],created};
}
/** Existing duration primitive returns destruction occurrences to the caller.
 * Encounter cleanup is separate from destruction and never triggers healing. */
export function advanceThrallLifetime(thralls:readonly ThrallEntity[],event:DurationEvent,encounterId:string){
 if(thralls.some(t=>!validThrall(t,encounterId)))throw Error('Invalid thrall lifecycle state');
 return advanceOwnedEncounterEntities(thralls,event,encounterId);
}
/** Shared owned sacrifice/removal preflight, not a focus or action debit.
 * The enclosing grave spell must settle its own outcome atomically. */
export function planThrallSacrifice(state:ThrallSnapshot,ownerId:string,thrallId:string,encounterId:string,tiles:Map<string,GridTile>,rangeFt=30){
 const owner=state.combatants.find(c=>c.id===ownerId),hits=state.thralls.filter(t=>t.id===thrallId);
 if(!owner||!validOwner(owner)||hits.length!==1||!Number.isFinite(rangeFt)||rangeFt<0)return;
 const t=hits[0],profile=thrallProfile(owner);
 if(!profile||!validThrall(t,encounterId)||t.ownerId!==ownerId||creatureDistanceFt(owner,t)>rangeFt||checkCreatureLine(owner,t,tiles,rangeFt).blocked)return;
 return {thralls:state.thralls.filter(x=>x.id!==t.id),destroyed:t,bloodHealing:profile.bloodHealing};
}

/** Shared destruction settlement: each exact destroyed occurrence may heal
 * its Blood owner once. Flesh terrain is returned as a choice request to
 * the terrain owner rather than silently applied or fabricated. */
export function settleThrallDestruction(state:ThrallSnapshot,ids:readonly string[],encounterId:string){
 if(!ids.length||new Set(ids).size!==ids.length||
  state.thralls.some(t=>!validThrall(t,encounterId))||new Set(state.thralls.map(t=>t.id)).size!==state.thralls.length)return;
 const destroyed=ids.map(id=>state.thralls.find(t=>t.id===id));
 if(destroyed.some(t=>!t))return;
 let combatants=[...state.combatants];
 const healing:{ownerId:string;thrallId:string;restored:number}[]=[];
 const fleshChoices:{ownerId:string;thrallId:string;x:number;y:number;durationSeconds:600}[]=[];
 for(const t of destroyed as ThrallEntity[]){
  const owner=combatants.find(c=>c.id===t.ownerId);
  if(!owner||!validOwner(owner))return;
  const profile=thrallProfile(owner);if(!profile)return;
  if(profile.bloodHealing){
   const healed=applyCombatHealing(combatants,owner.id,profile.bloodHealing);
   combatants=healed.state;healing.push({ownerId:owner.id,thrallId:t.id,restored:healed.restored});
  }
  if(selectedFascination(owner)==='flesh')fleshChoices.push({ownerId:owner.id,thrallId:t.id,x:t.x,y:t.y,durationSeconds:600});
 }
 return {combatants,thralls:state.thralls.filter(t=>!ids.includes(t.id)),destroyed:destroyed as ThrallEntity[],healing,fleshChoices};
}
/** Free action, daily acquisition debit and exact owned destruction commit together. */
export function planConsumeThrall(state:ThrallSnapshot,ownerId:string,thrallId:string,encounterId:string,tiles:Map<string,GridTile>){
 const owner=state.combatants.find(c=>c.id===ownerId);
 if(!owner||cannotAct(owner)||!thrallProfile(owner)||owner.focusPointsCurrent!==0||!Number.isSafeInteger(owner.focusPointsMax)||owner.focusPointsMax!<1||owner.daily?.graveFocusRestricted||
  combatActionRestrictions(owner,{id:CONSUME_THRALL,traits:['concentrate','necromancer','occult']}).length||!planThrallSacrifice(state,ownerId,thrallId,encounterId,tiles))return;
 const daily=spendCombatDailyOwnedResource(owner,CONSUME_THRALL,'consume-thrall',1);
 if(!daily)return;
 const destroyed=settleThrallDestruction(state,[thrallId],encounterId);
 if(!destroyed)return;
 return {...destroyed,combatants:destroyed.combatants.map(c=>c.id===ownerId?{...c,focusPointsCurrent:1,daily:{...daily,graveFocusRestricted:true as const}}:c)};
}
/** Owner-start expiry is destruction under RAW, not just deletion. */
export function settleThrallBoundary(state:ThrallSnapshot,event:DurationEvent,encounterId:string){
 const clock=advanceThrallLifetime(state.thralls,event,encounterId);
 if(!clock.expired.length)return {combatants:[...state.combatants],thralls:clock.active,healing:[],fleshChoices:[]};
 const result=settleThrallDestruction(state,clock.expired.map(t=>t.id),encounterId);
 return result?{...result,thralls:clock.active}:undefined;
}


/** Source-owned tokens are persisted with their caster, not in initiative. */
export function liveThrallSnapshot(state:readonly Combatant[]):ThrallSnapshot{
 return {combatants:state,thralls:state.flatMap(c=>c.thralls??[])};
}
export function storeThrallSnapshot(state:ThrallSnapshot):Combatant[]{
 return state.combatants.map(c=>{
  const owned=state.thralls.filter(t=>t.ownerId===c.id);
  return owned.length||c.thralls!==undefined?{...c,thralls:owned}:c;
 });
}
/** Thralls can flank with a melee reach of 5 feet even outside a command.
 * Return only source-owned, live tokens; never synthesize initiative actors. */
export function liveThrallFlankers(state:readonly Combatant[],side:Combatant['side']):ThrallEntity[]{
 const roster=new Set(state.map(c=>c.id));
 const found=state.filter(c=>c.side===side&&thrallProfile(c)).flatMap(c=>(c.thralls??[]).filter(t=>t.ownerId===c.id&&validThrall(t,t.encounterId)&&!roster.has(t.id)));
 return found.filter(t=>found.filter(other=>other.id===t.id).length===1);
}
/** Geometry-only occupancy. No fake AC, saving throw or initiative stats. */
export function thrallOccupants(state:readonly Combatant[]):(OccupancyActor&{id:string})[]{
 return state.flatMap(c=>(c.thralls??[]).map(t=>({id:t.id,x:t.x,y:t.y,zFt:t.zFt,size:t.size,side:c.side})));
}
export function liveThrallCheckpointIssue(state:readonly Combatant[],encounter?:{id:string;gridWidth:number;gridHeight:number},tiles?:Map<string,GridTile>):string|undefined{
 if(state.some(c=>c.thralls!==undefined&&!Array.isArray(c.thralls)))return 'Malformed thrall inventory';
 const all=liveThrallSnapshot(state).thralls;
 if(!all.length)return;
 if(all.some(t=>!t||typeof t!=='object'||typeof t.id!=='string'))return 'Malformed thrall token';
 if(!encounter||!tiles||new Set([...state,...all].map(t=>t.id)).size!==state.length+all.length)return 'Missing battlefield or duplicate thrall identity';
 for(const owner of state)for(const t of owner.thralls??[]){
  if(!t||typeof t!=='object'||t.ownerId!==owner.id||!thrallProfile(owner)||!validThrall(t,encounter.id)||!footprintFits(t,encounter,tiles)||t.zFt!==getTileElevationFt(t.x,t.y,tiles)||all.some(other=>other.id!==t.id&&footprintsOverlap(t,other))||state.some(c=>!c.defeated&&footprintsOverlap(t,c)))return 'Invalid owned thrall placement or authority';
  try{const id=JSON.parse(t.id);if(!Array.isArray(id)||id.length!==4||id[0]!==encounter.id||id[1]!==owner.id||typeof id[2]!=='string'||!id[2]||!Number.isSafeInteger(id[3])||id[3]<0||id[3]>2)return 'Invalid thrall occurrence identity';}catch{return 'Invalid thrall occurrence identity';}
 }
}
export function advanceLiveThralls(state:Combatant[],ownerId:string,encounterId:string|undefined):Combatant[]{
 const snapshot=liveThrallSnapshot(state);
 if(!snapshot.thralls.length)return state;
 if(!encounterId)throw Error('Missing thrall encounter clock');
 const next=settleThrallBoundary(snapshot,{kind:'turn',actorId:ownerId,boundary:'start'},encounterId);
 if(!next)throw Error('Invalid thrall boundary');
 return storeThrallSnapshot(next);
}


export function ownsCommandThrall(owner:Owner){
 const edge=classLevelFeatureRequirements('Necromancer',1)?.find(g=>g.sourceId===grave);
 return !!edge&&validOwner(owner)&&owner.feats?.filter(f=>exact(f,'actions:Gja1hFvwLUVkcQC9')&&f.actions===1&&f.id==='class-edge:'+edge.classId+':'+edge.edge+':grant:actions:Gja1hFvwLUVkcQC9').length===1;
}

/** A temporary geometry/check projection, never an independent initiative
 * entry. Only the documented thrall stats are authoritative. Zero AC/saves
 * here are placeholders and must not be used as DCs or saving throw bonuses. */
export function thrallCombatProjection(t:ThrallEntity,owner:Combatant):Combatant|undefined{
 const p=thrallProfile(owner);
 if(!p||t.ownerId!==owner.id||!validThrall(t,t.encounterId))return;
 const weapon:WeaponAttack={id:t.id+':unarmed',name:'Thrall Strike',weaponCategory:'unarmed',group:'brawling',attackBonus:0,damageDice:p.damageDice,damageDie:6,damageBonus:0,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:['unarmed']};
 return {id:t.id,name:'Thrall',side:owner.side,level:-1,traits:p.traits,vision:'normal',x:t.x,y:t.y,zFt:t.zFt,size:t.size,maxHp:1,currentHp:1,tempHp:0,ac:0,speedFt:p.speedFt,perception:0,initiative:owner.initiative,
  saves:{fortitude:0,reflex:0,will:0},skills:{},weapons:[weapon],immunities:p.immunities,
  hasReactiveStrike:false,hasShieldBlock:false,hasNimbleDodge:false,hasChampionsReaction:false,hasBattleMedicine:false,hasGangUp:false,hasCatFall:false,hasBravery:false,battleMedicineUsedOn:[],sneakAttackDice:0,
  actionsRemaining:0,reactionAvailable:false,attacksThisTurn:0,conditions:t.prone?[{name:'Prone'}]:[],heroPoints:0,tokenColor:owner.tokenColor,subtitle:'Thrall',defeated:false,masterCombatantId:owner.id};
}

type StrikeChoice={strikeTargetId:string;damageType:string};
export type ThrallStrikeChoice=StrikeChoice&{thrallId:string};
type ThrallChargeChoice=ThrallStrikeChoice&{destination:{x:number;y:number};sacrifice:boolean};
export type ThrallSaveChoice={sacrificeThrallId:string;saveTargetId:string};
export type ThrallChoice=ThrallSaveChoice|{consumeThrallId:string}|{placements:ThrallPlacement[];destination?:{x:number;y:number};immediateStrike?:StrikeChoice}|{thrallId:string;destination:{x:number;y:number};mode?:'crawl'}|{thrallId:string;posture:'drop-prone'|'stand'}|ThrallStrikeChoice|ThrallChargeChoice;
const strikeChoice=(v:unknown):v is StrikeChoice=>isRecord(v)&&typeof v.strikeTargetId==='string'&&typeof v.damageType==='string';
export const thrallChoiceAttacks=(c:ThrallChoice)=>'strikeTargetId' in c||'placements' in c&&c.immediateStrike!==undefined;
const square=(v:unknown):v is {x:number;y:number}=>isRecord(v)&&Number.isSafeInteger(v.x)&&Number.isSafeInteger(v.y);
export function readThrallChoice(id:string,raw:unknown):ThrallChoice|undefined{
 if(!isRecord(raw))return;
 if(id===DEAD_WEIGHT&&typeof raw.sacrificeThrallId==='string'&&typeof raw.saveTargetId==='string'&&Object.keys(raw).length===2)return {sacrificeThrallId:raw.sacrificeThrallId,saveTargetId:raw.saveTargetId};
 if(id===CONSUME_THRALL&&typeof raw.consumeThrallId==='string'&&Object.keys(raw).length===1)return {consumeThrallId:raw.consumeThrallId};
 if(id===CREATE_THRALL&&Array.isArray(raw.placements)&&raw.placements.every(p=>isRecord(p)&&(p.size==='Small'||p.size==='Medium')&&square(p))&&(raw.destination===undefined||square(raw.destination))){
  if(Object.keys(raw).some(k=>!['placements','destination','immediateStrike'].includes(k)))return;
  if(raw.immediateStrike!==undefined&&(!strikeChoice(raw.immediateStrike)||Object.keys(raw.immediateStrike).some(k=>!['strikeTargetId','damageType'].includes(k))||raw.destination!==undefined))return;
  return {placements:raw.placements.map(p=>({x:p.x,y:p.y,size:(p as ThrallPlacement).size} as ThrallPlacement)),...(raw.destination===undefined?{}:{destination:raw.destination as {x:number;y:number}}),...(strikeChoice(raw.immediateStrike)?{immediateStrike:{strikeTargetId:raw.immediateStrike.strikeTargetId,damageType:raw.immediateStrike.damageType}}:{})};
 }
 if(id===THRALL_CHARGE&&typeof raw.thrallId==='string'&&typeof raw.strikeTargetId==='string'&&typeof raw.damageType==='string'&&square(raw.destination)&&typeof raw.sacrifice==='boolean'&&Object.keys(raw).every(k=>['thrallId','strikeTargetId','damageType','destination','sacrifice'].includes(k)))return {thrallId:raw.thrallId,strikeTargetId:raw.strikeTargetId,damageType:raw.damageType,destination:raw.destination,sacrifice:raw.sacrifice};
 if(id===COMMAND_THRALL&&typeof raw.thrallId==='string'){
  if(typeof raw.strikeTargetId==='string'&&typeof raw.damageType==='string'&&Object.keys(raw).every(k=>['thrallId','strikeTargetId','damageType'].includes(k)))return {thrallId:raw.thrallId,strikeTargetId:raw.strikeTargetId,damageType:raw.damageType};
  if(square(raw.destination)&&(raw.mode===undefined||raw.mode==='crawl')&&Object.keys(raw).every(k=>['thrallId','destination','mode'].includes(k)))return {thrallId:raw.thrallId,destination:raw.destination,...(raw.mode==='crawl'?{mode:'crawl' as const}:{})};
  if((raw.posture==='drop-prone'||raw.posture==='stand')&&Object.keys(raw).every(k=>['thrallId','posture'].includes(k)))return {thrallId:raw.thrallId,posture:raw.posture};
 }
}

/** Exact owned grave spell: the caster owns the debit/DC, the thrall owns
 * the secondary target origin. Unsupported reaction/linked recipient
 * windows fail closed instead of falling back to a caster-centred spell. */
export function planThrallSave(state:readonly Combatant[],actorId:string,actionId:string,choice:ThrallSaveChoice,g?:GroundGeometry){
 const owner=state.find(c=>c.id===actorId),target=state.find(c=>c.id===choice.saveTargetId),strike=g?.strike;
 if(actionId!==DEAD_WEIGHT||!g||!strike||!owner||owner.id!==strike.turnOwnerId||!target||target.defeated||target.masterCombatantId||target.mountedOnId||target.mountedRiderId||
 state.some(c=>c.masterCombatantId===target.id)||strike.reviewedAuras||strike.reviewedStrikeRiders||strike.legacyDynamicStrike||strike.regeneration?.grants.length||liveThrallCheckpointIssue(state,g.encounter,g.tileMap)||cannotAct(owner)||hasCondition(owner,'Confused')||hasCondition(owner,'Fleeing'))return;
 if(!thrallProfile(owner)||selectedFascination(owner)!=='flesh')return;
 const spell=owner.focusSpells?.find(s=>s.publishedSpellSourceId===actionId&&s.isFocus&&!s.isCantrip);
 const caster=owner.spellcasters?.filter(c=>c.castingSource==='class'&&c.tradition==='occult'&&c.ability==='int');
 if(!spell||caster?.length!==1||!Number.isSafeInteger(caster[0].spellDC)||spellCastingIssue(owner,spell)||spellDisruptionRequirement(owner,spell)||
 reactiveStrikeCandidates(owner,owner,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...owner,...p},g.tileMap).blocked).length)return;
 const snapshot=liveThrallSnapshot(state),sacrifice=planThrallSacrifice(snapshot,actorId,choice.sacrificeThrallId,g.encounter.id,g.tileMap);
 if(!sacrifice||creatureDistanceFt(sacrifice.destroyed,target)>15||checkCreatureLine(sacrifice.destroyed,target,g.tileMap,15).blocked||
 !Number.isSafeInteger(target.saves.fortitude)||saveResponsePossible(target,{save:'fortitude',traits:spell.traits??[],magical:true}))return;
 const projected=thrallCombatProjection(sacrifice.destroyed,owner);
 if(!projected||getTargetVisibilityState(projected,target,g.encounter,g.tileMap,strike.lightSources,strike.darknessZones).flatCheckDC>0)return;
 const debit=planCastResources(owner,{actorId,optionKey:'f-'+spell.id,rank:Math.ceil(owner.level/2)});
 if(!debit.ok||debit.option.kind!=='focus'||debit.spell.publishedSpellSourceId!==actionId)return;
 const dc=resolveSpellDC(owner,caster[0].spellDC,'int',[],true).total;
 return {owner,target,spell:debit.spell,dc,resources:debit.resources,snapshot};
}
export function settleThrallSave(state:readonly Combatant[],actorId:string,actionId:string,choice:ThrallSaveChoice,occurrenceId:string,random:RandomSource,g?:GroundGeometry){
 const p=planThrallSave(state,actorId,actionId,choice,g);
 if(!p||!g)throw Error('Grave spell unavailable');
 const paid={...p.snapshot,combatants:state.map(c=>c.id===actorId?{...c,...p.resources}:c)};
 const destroyed=settleThrallDestruction(paid,[choice.sacrificeThrallId],g.encounter.id);
 if(!destroyed)throw Error('Grave spell sacrifice unavailable');
 const combatants=storeThrallSnapshot(destroyed);
 if(spellEffectImmunity(p.target,p.spell).length)return {combatants,check:undefined};
 const natural=dieRollerFromRandom(random)(20);
 const check=resolveSpellSave(p.owner,p.target,p.spell,'fortitude',natural,p.dc);
 const off={name:'Off-Guard',durationRounds:1,expiresOn:'caster',expiresAt:'start'};
 const slowed=(value:number)=>({name:'Slowed',value,durationRounds:1,expiresOn:'caster',expiresAt:'start'});
 const table={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[off]},failure:{damageMultiplier:0,conditions:[off,slowed(1)]},criticalFailure:{damageMultiplier:0,conditions:[off,slowed(2)]}};
 const outcome=resolveExplicitSaveOutcome(table,check.degree,[],{originId:actorId,targetId:p.target.id,rank:p.spell.rank});
 return {combatants:settleSpellOutcomeConditions(combatants,p.target.id,outcome.conditions,{sourceId:actorId,applicationId:occurrenceId}),check};
}
