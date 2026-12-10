import type {Combatant,GridTile,ImportedFeat} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {creatureDistanceFt,footprintsOverlap,footprintFits,getTileElevationFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {cannotAct} from '../combat/conditionState';
import {spellCastingIssue,spellDisruptionRequirement} from './spellDisruption';
import {applyCombatHealing} from './combatHealing';
import {advanceEffects,isValidEffectDuration,type DurationEvent,type EffectDuration} from '../effects/durations';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const grave='class-features:oa47wZGEpPlVwPVz';
const method='class-features:lM2qUPIKrxDGp5HQ';
const fascination='class-features:PGUiN4995rreH3aU';
const puppet='class-features:vt0idZAV9EDD1UN1';
const proliferation=puppet+':thrall-proliferation';
const create='spells:1JaRoJvlf8EPvnnD';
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
  !!owner.feats?.some(f=>exact(f,grave)&&f.actions==='passive')&&!!owner.focusSpells?.some(s=>s.publishedSpellSourceId===create&&s.isCantrip&&s.isFocus);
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
 return !!t.id&&!!t.ownerId&&t.encounterId===encounterId&&t.sourceId===create&&Number.isInteger(t.x)&&Number.isInteger(t.y)&&Number.isFinite(t.zFt)&&
  ['Small','Medium'].includes(t.size)&&isValidEffectDuration(t.duration)&&t.duration.kind==='turns'&&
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
export function createThrallPlacement(state:ThrallSnapshot,g:ThrallGeometry,r:CreateThrallRequest,baseCount:1|2){
 const owner=state.combatants.find(c=>c.id===r.ownerId);
 if(!owner||r.ownerId!==r.turnOwnerId||cannotAct(owner)||!thrallProfile(owner)||!r.occurrenceId||
  !r.clock.encounterId||!Number.isSafeInteger(r.clock.round)||r.clock.round<1)return;
 const spell=owner.focusSpells!.find(s=>s.publishedSpellSourceId===create)!;
 if(spellCastingIssue(owner,spell)||spellDisruptionRequirement(owner,spell))return;
 if(state.thralls.some(t=>!validThrall(t,r.clock.encounterId))||new Set(state.thralls.map(t=>t.id)).size!==state.thralls.length)return;
 if(r.placements.length!==baseCount&&r.placements.length!==baseCount+1)return;
 const extra=r.placements.length===baseCount+1;
 if(extra&&(!ownedChoice(owner,method,puppet)||roundUseIssue(owner,proliferation,r.clock)))return;
 const debit=planCombatActionDebit(state.combatants,owner.id,1,0,'ordinary');
 if(!debit)return;
 const created:ThrallEntity[]=[];
 for(const [i,p] of r.placements.entries()){
  if(!['Small','Medium'].includes(p.size)||!footprintFits(p,g,g.tiles))return;
  const pos={...p,zFt:getTileElevationFt(p.x,p.y,g.tiles)};
  if(creatureDistanceFt(owner,pos)>30||checkCreatureLine(owner,pos,g.tiles,30).blocked||
    state.combatants.some(c=>!c.defeated&&footprintsOverlap(c,pos))||
    [...state.thralls,...created].some(t=>footprintsOverlap(t,pos)))return;
  const id=JSON.stringify([r.clock.encounterId,owner.id,r.occurrenceId,i]);
  if(state.combatants.some(c=>c.id===id)||state.thralls.some(t=>t.id===id))return;
  created.push({...pos,id,ownerId:owner.id,encounterId:r.clock.encounterId,sourceId:create,
    duration:{kind:'turns',actorId:owner.id,boundary:'start',remaining:10}});
 }
 const paid=applyCombatActionDebit(state.combatants,debit);
 return {combatants:extra?paid.map(c=>c.id===owner.id?spendRoundUse(c,proliferation,r.clock):c):paid,thralls:[...state.thralls,...created],created};
}
/** Existing duration primitive returns destruction occurrences to the caller.
 * Encounter cleanup is separate from destruction and never triggers healing. */
export function advanceThrallLifetime(thralls:readonly ThrallEntity[],event:DurationEvent,encounterId:string){
 if(thralls.some(t=>!validThrall(t,encounterId)))throw Error('Invalid thrall lifecycle state');
 if(event.kind==='encounter-end'&&event.encounterId===encounterId)return {active:[] as ThrallEntity[],expired:[] as ThrallEntity[]};
 const result=advanceEffects(thralls,event);
 return {active:result.active as ThrallEntity[],expired:result.expired};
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
/** Owner-start expiry is destruction under RAW, not just deletion. */
export function settleThrallBoundary(state:ThrallSnapshot,event:DurationEvent,encounterId:string){
 const clock=advanceThrallLifetime(state.thralls,event,encounterId);
 if(!clock.expired.length)return {combatants:[...state.combatants],thralls:clock.active,healing:[],fleshChoices:[]};
 const result=settleThrallDestruction(state,clock.expired.map(t=>t.id),encounterId);
 return result?{...result,thralls:clock.active}:undefined;
}
