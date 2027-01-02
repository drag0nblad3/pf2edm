import {RIVER} from './sustainedGifts';
import {ITEM_ACTIVITY} from '../effects/compiledItemActivities';
import {TERRAIN_CONSUMABLE,TERRAIN_CONSUMABLE_EFFECT,smokeBallRadius} from './terrainConsumableSources';
import type {Combatant,CombatEncounterData,DarknessZone,GridTile,SaveKey} from '../../../types/pf2e';
import {creatureDistanceFt,footprintCells,getTileElevationFt,isNear,tileKey,type Footprint} from '../combat/gridGeometry';
import {bindDurationTemplate,type DurationBindingContext} from '../effects/durationBinding';
import {advanceDuration,isValidDurationEvent,isValidEffectDuration,type DurationEvent,type EffectDuration} from '../effects/durations';
import {lowerReviewedDuration} from '../effects/reviewedDurationTranslation';
import {isReviewedAmountFormula} from './reviewedPrimitiveValues';
import {findCompiledEntry} from '../imports/compiledEntries';
import {boundSpellArea,spellAreaHeight,type AreaMoves,type SpellAreaBinding} from '../imports/compiledSpellAreas';
import {compiledAmmunition} from '../effects/compiledAmmunition';
import {compiledTrails,trailFormulas} from '../imports/compiledCreatureStrikes';
import {compiledSnare} from '../effects/compiledSnares';
import type {TransactionReceipt} from '../core/transactions';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {RAVEL_OF_THORNS,WINTER_SLEET,hasStanceTerrain,stanceTerrain} from './auraStanceTerrain';

/** 'sustain' fires only from the owner's Sustain action (terrainSustain.ts), never from movement or turn boundaries. */
export type TerrainDamageTrigger='enter-square'|'enter-area'|'start-turn'|'end-turn'|'enter-area-or-start-turn'|'enter-square-or-start-turn'|'sustain';
export interface TerrainDamagePolicy {
 readonly formula:string;
 readonly type:string;
 readonly trigger:TerrainDamageTrigger;
 readonly save?:{readonly statistic:SaveKey;readonly basic:true};
}
import {SPELLSHAPE_RIDER,snowdriftGrant} from './spellshapeRiders';
import {LENS_RANGE_FT,LENS_SIZE_FT,validLens,type LensPolicy} from '../combat/distortionLens';
export interface TerrainBalancePolicy {readonly statistic:'reflex';readonly alternativeSkill:'acrobatics'}
/** Barriers anyone can Interact to clear, one square at a time (clearDebris.ts); some float in the way of fliers too. */
export interface TerrainBarriers {readonly clearedBy:'interact';readonly fliers:boolean}
export interface TerrainIgnition {readonly by:'fire';readonly persistent:{readonly formula:string;readonly type:'fire'}}
export interface TemporaryTerrainPolicy {
 readonly anchor:'target-space'|'target-and-adjacent'|'cast-area';
 readonly difficult:boolean;
 readonly damage?:TerrainDamagePolicy;
 /** Moving onto the surface with a move action (not Step or Crawl) requires Balance (Grease). */
 readonly balance?:TerrainBalancePolicy;
 /** A cloud (smoke): creatures inside are concealed and everything is concealed to them. */
 readonly concealment?:true;
 /** No light enters these squares, and the squares around them are dim. */
 readonly darkness?:true;

 /** It burns up, with whoever stands on it, when a creature there takes fire damage (ignitingGround.ts). */
 readonly ignites?:TerrainIgnition;
 readonly barriers?:TerrainBarriers;
 /** Creatures that meet the area save against this spell (creatureSaveAuras.ts). */
 readonly contact?:SpellAreaBinding;
 readonly lens?:LensPolicy;
 readonly ward?:WardPolicy;
 readonly duration:{readonly boundary:'start'|'end';readonly owner:'origin'|'recipient';readonly turn:'next'}|{readonly value:number;readonly unit:'round'};
 /** Sustained cast area: the round value is the spell's cap and the zone also needs Sustain. */
 readonly sustained?:true;
 /** The caster can spend 1 action (concentrate) to Dismiss the area. */
 readonly dismissible?:true;
}
/** Remaster Sustain window for a cast area: it lasts until the end of the
 * owner's next turn unless Sustained; spent marks this round's repeat as used. */
export interface TerrainSustainWindow {readonly remainingEnds:1|2;readonly spent:boolean}
type TurnDuration=Extract<EffectDuration,{kind:'turns'}>;
export interface TemporaryTerrainCell {readonly x:number;readonly y:number;readonly elevationFt:number}
export interface TemporaryTerrainGrant {
 readonly id:string;
 readonly sourceId:string;
 readonly originId:string;
 readonly encounterId:string;
 readonly cells:readonly TemporaryTerrainCell[];
 readonly difficult:boolean;
 readonly damage?:TerrainDamagePolicy;
 readonly balance?:TerrainBalancePolicy;
 readonly concealment?:true;
 readonly darkness?:true;
 readonly contact?:SpellAreaBinding;
 /** Warped space (combat/distortionLens.ts). */
 readonly lens?:LensPolicy;
 readonly ward?:WardPolicy;
 readonly ignites?:TerrainIgnition;
 readonly barriers?:TerrainBarriers;
 readonly saveDC?:number;
 readonly sourceTraits?:readonly string[];
 readonly duration:TurnDuration;
 readonly sustain?:TerrainSustainWindow;
 readonly dismissible?:true;
 readonly heightFt?:number;
 readonly snow?:true;
 /** Where an area its caster can move was aimed last. `used`: moved this round, for one that needs no Sustain to last. */
 readonly place?:TerrainPlace;
}
/** A monument: whoever is this near it has a status bonus to saves against one tradition. */
export interface WardPolicy {readonly against:'arcane'|'divine'|'occult';readonly feet:number;readonly bonus:number}
export interface TerrainPlace {readonly x:number;readonly y:number;readonly used?:true}
const BOOMERANG='kineticist:aerial-boomerang';
/** The action that brings an Aerial Boomerang back. */
export const BOOMERANG_RETURN='feats:jSSN8WF65RqNcZhF:return';
export const TERRAIN_SUSTAIN_CHANGE='terrain.sustain';
export const TERRAIN_DISMISS_CHANGE='terrain.dismiss';
/** An Interact that clears one square, of debris or of a spell's barriers. */
export const DEBRIS_CLEAR_CHANGE='battlefield.clear-debris';
/** What a creature's own save activity leaves in its area. */
export const LINGERING_AREA='lingering-area',LINGERING_AREA_CHANGE='ability.lingering-area';
/** What a creature leaves beside itself for whoever comes there (creatureCloud.ts). */
export const CREATURE_CLOUD='creature:cloud';
const exactKeys=(v:unknown,keys:string[])=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
type Board=Pick<CombatEncounterData,'id'|'gridWidth'|'gridHeight'>;
const validId=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const int=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v);
const types=['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'];
const validDamage=(d:TerrainDamagePolicy|undefined)=>!d||isReviewedAmountFormula(d.formula)&&types.includes(d.type)&&['enter-square','enter-area','start-turn','end-turn','enter-area-or-start-turn','enter-square-or-start-turn','sustain'].includes(d.trigger)&&(!d.save||d.save.basic===true&&['fortitude','reflex','will'].includes(d.save.statistic));
const validBalance=(b:TerrainBalancePolicy|undefined)=>!b||isRecord(b)&&Object.keys(b).length===2&&b.statistic==='reflex'&&b.alternativeSkill==='acrobatics';
export const validIgnites=(i:unknown):i is TerrainIgnition=>exactKeys(i,['by','persistent'])&&isRecord(i)&&i.by==='fire'&&exactKeys(i.persistent,['formula','type'])&&isRecord(i.persistent)&&isReviewedAmountFormula(i.persistent.formula)&&i.persistent.type==='fire';
export const validBarriers=(b:unknown):b is TerrainBarriers=>exactKeys(b,['clearedBy','fliers'])&&isRecord(b)&&b.clearedBy==='interact'&&typeof b.fliers==='boolean';
const validWindow=(w:unknown)=>exactKeys(w,['remainingEnds','spent'])&&isRecord(w)&&(w.remainingEnds===1||w.remainingEnds===2)&&typeof w.spent==='boolean';
const validContact=(c:SpellAreaBinding|undefined,sourceId?:string)=>c===undefined||exactKeys(c,['entry','rank',...(c.choice!==undefined?['choice']:[])])&&(sourceId===undefined||c.entry===sourceId)&&!!boundSpellArea(c);
/** What a spell's own area deals to whoever is there, without a save. */
export const contactDamage=(area:ReturnType<typeof boundSpellArea>):TerrainDamagePolicy|undefined=>area?.data.lingering&&area.rank.lingers?{formula:area.rank.lingers.formula,type:area.rank.lingers.type,trigger:area.data.lingering}:undefined;
const sameDamage=(a:TerrainDamagePolicy|undefined,b:TerrainDamagePolicy|undefined)=>!a===!b&&(!a||!b||!a.save&&a.formula===b.formula&&a.type===b.type&&a.trigger===b.trigger);
/** A spell's own area ends unless Sustained when its text says so. */
const validSustain=(g:{ward?:WardPolicy;damage?:TerrainDamagePolicy;contact?:SpellAreaBinding;sustain?:TerrainSustainWindow;difficult:boolean;balance?:TerrainBalancePolicy;lens?:LensPolicy;concealment?:true;darkness?:true})=>g.ward!==undefined?g.difficult&&!g.contact&&!g.damage&&!g.balance&&!g.lens&&!g.concealment&&!g.darkness&&validWindow(g.sustain):g.lens!==undefined?validLens(g.lens)&&!g.contact&&!g.damage&&!g.balance&&!g.difficult&&!g.concealment&&!g.darkness&&!g.lens.fixed===!!g.sustain&&(!g.sustain||validWindow(g.sustain)):g.contact?sameDamage(g.damage,contactDamage(boundSpellArea(g.contact)))&&!g.balance&&!!boundSpellArea(g.contact)?.data.sustained===!!g.sustain&&(!g.sustain||validWindow(g.sustain)):g.sustain===undefined?g.damage?.trigger!=='sustain':
 (g.damage?.trigger==='sustain'&&!!g.damage.save||g.damage?.trigger==='enter-square'&&!g.damage.save)&&!g.difficult&&!g.balance&&validWindow(g.sustain);
/** How its spell lets the caster move this area. */
export const areaMoves=(g:Pick<TemporaryTerrainGrant,'contact'|'lens'>):AreaMoves|undefined=>g.lens?g.lens.fixed?undefined:{inRange:true,soon:true}:g.contact&&boundSpellArea(g.contact)?.data.moves;
/** How large such an area is and how far from its caster it can lie. */
export function areaReach(g:Pick<TemporaryTerrainGrant,'contact'|'lens'>):{sizeFt:number;rangeFt:number}|undefined{
 const area=g.contact&&boundSpellArea(g.contact);
 return g.lens?{sizeFt:LENS_SIZE_FT,rangeFt:LENS_RANGE_FT}:area?{sizeFt:area.rank.sizeFt,rangeFt:area.data.target.rangeFt}:undefined;
}
/** Whether the point an area was aimed at matters later: it moves from there, or draws creatures there. */
const keepsPlace=(g:Pick<TemporaryTerrainGrant,'contact'|'lens'>)=>!!areaMoves(g)||!!(g.contact&&boundSpellArea(g.contact)?.data.draws);
/** A burst lies around the grid corner it was aimed at. */
const validPlace=(g:Pick<TemporaryTerrainGrant,'contact'|'lens'|'place'|'cells'|'sustain'>)=>{
 const p=g.place,n=(areaReach(g)?.sizeFt??0)/5;
 return !!p===keepsPlace(g)&&(!p||exactKeys(p,['x','y',...(p.used!==undefined?['used']:[])])&&int(p.x)&&int(p.y)&&(p.used===undefined||p.used===true&&!g.sustain)&&g.cells.every(c=>c.x>=p.x-n&&c.x<p.x+n&&c.y>=p.y-n&&c.y<p.y+n));
};
const needsDC=(p:{damage?:TerrainDamagePolicy;balance?:TerrainBalancePolicy;contact?:SpellAreaBinding})=>!!p.damage?.save||!!p.balance||!!p.contact;
const inside=(c:{x:number;y:number},b:Board)=>int(c.x)&&int(c.y)&&c.x>=0&&c.y>=0&&c.x<b.gridWidth&&c.y<b.gridHeight;
/** Snapshot the target footprint and all adjacent ground cells, clipped to legal board cells. */
export function adjacentTerrainCells(target:Footprint,board:Board,tiles:Map<string,GridTile>){
 const cells=new Map<string,{x:number;y:number}>();
 for(const p of footprintCells(target))for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const c={x:p.x+dx,y:p.y+dy},key=tileKey(c.x,c.y);
  if(inside(c,board)&&tiles.get(key)?.terrain!=='wall')cells.set(key,c);
 }
 return [...cells.values()];
}
const validDC=(dc:unknown):dc is number=>int(dc)&&dc>0;
const validTraits=(v:unknown)=>v===undefined||Array.isArray(v)&&v.length<=32&&v.every(validId)&&new Set(v).size===v.length;
/** Capture the independently selected cast cells, not a moving creature.
 * A successful root transaction supplies the occurrence ID, reviewed policy,
 * original save DC, geometry and combat clock. No mutation or resource payment. */
export function bindTemporaryTerrain(policy:TemporaryTerrainPolicy,owner:{id:string;sourceId:string;saveDC?:number;sourceTraits?:readonly string[];place?:{x:number;y:number}},
 board:Board,tiles:Map<string,GridTile>,cells:readonly {x:number;y:number}[],context:DurationBindingContext):TemporaryTerrainGrant{
 if(!validId(owner.id)||!validId(owner.sourceId)||!validTraits(owner.sourceTraits)||!validId(board.id)||!int(board.gridWidth)||!int(board.gridHeight)||board.gridWidth<1||board.gridHeight<1||
  context.clock.kind!=='combat'||context.clock.encounterId!==board.id||!validId(context.originId)||!['target-space','target-and-adjacent','cast-area'].includes(policy.anchor)||typeof policy.difficult!=='boolean'||
   !policy.difficult&&!policy.damage&&!policy.balance&&!policy.contact&&!policy.lens&&policy.concealment!==true&&policy.darkness!==true||!validContact(policy.contact,owner.sourceId)||(policy.contact||policy.lens)&&policy.anchor!=='cast-area'||policy.concealment!==undefined&&policy.concealment!==true||policy.dismissible!==undefined&&(policy.dismissible!==true||policy.anchor!=='cast-area')||!validDamage(policy.damage)||!validBalance(policy.balance)||policy.barriers!==undefined&&(!validBarriers(policy.barriers)||!policy.difficult)||policy.ignites!==undefined&&(!validIgnites(policy.ignites)||!policy.difficult)||(needsDC(policy)?!validDC(owner.saveDC):owner.saveDC!==undefined)||
   !cells.length||cells.length>512||cells.some(c=>!inside(c,board)||tiles.get(tileKey(c.x,c.y))?.terrain==='wall')||
   new Set(cells.map(c=>tileKey(c.x,c.y))).size!==cells.length)throw Error('Invalid temporary terrain authority or geometry');
 if(policy.anchor==='cast-area'&&'owner' in policy.duration&&policy.duration.owner!=='origin')throw Error('Area clock requires origin or separately reviewed recipient');
 // Cast on the owner's turn: the window runs to the end of their next turn, and this round's repeat is the cast itself.
 const sustain:TerrainSustainWindow|undefined=policy.sustained===true?{remainingEnds:2,spent:!(areaMoves(policy)?.soon||policy.contact&&boundSpellArea(policy.contact)?.data.repeats==='soon'||policy.contact&&boundSpellArea(policy.contact)?.rank.squeezes)}:undefined;
 if(policy.sustained!==undefined&&policy.sustained!==true||policy.anchor!=='cast-area'&&sustain||!validSustain({...policy,sustain})||sustain&&context.clock.kind==='combat'&&context.clock.turnOwnerId!==context.originId)throw Error('Invalid sustained terrain policy');
 const lowered=lowerReviewedDuration(policy.duration,{roundPolicy:'origin-start-or-elapsed'});
 if(!lowered.ok)throw Error(lowered.reason);
 const duration=bindDurationTemplate(lowered.template,context);
 if(duration.kind!=='turns'||duration.remaining>600)throw Error('Temporary terrain requires finite combat turns');
 const ground=terrainGround(cells,tiles),place=keepsPlace(policy)&&owner.place?{place:{x:owner.place.x,y:owner.place.y}}:{};
 if(!validPlace({...policy,...place,cells:ground}))throw Error('The area needs the point it was aimed at');
 return {id:owner.id,sourceId:owner.sourceId,originId:context.originId,encounterId:board.id,cells:ground,difficult:policy.difficult,
  ...(policy.damage?{damage:policy.damage}:{}),...(policy.balance?{balance:{...policy.balance}}:{}),...(policy.concealment?{concealment:true as const}:{}),...(policy.darkness?{darkness:true as const}:{}),...(policy.contact?{contact:{...policy.contact}}:{}),...(policy.lens?{lens:{...policy.lens}}:{}),...(policy.ward?{ward:{...policy.ward}}:{}),...(policy.barriers?{barriers:{...policy.barriers}}:{}),...(policy.ignites?{ignites:{by:policy.ignites.by,persistent:{...policy.ignites.persistent}}}:{}),...(owner.saveDC!==undefined?{saveDC:owner.saveDC}:{}),...(owner.sourceTraits?.length?{sourceTraits:[...owner.sourceTraits]}:{}),duration,...(sustain?{sustain}:{}),...(policy.dismissible?{dismissible:true as const}:{}),...place};
}
/** The cells of an area as they lie, in reading order. */
export function terrainGround(cells:readonly {x:number;y:number}[],tiles:Map<string,GridTile>):TemporaryTerrainCell[]{
 const ground=cells.map(c=>({x:c.x,y:c.y,elevationFt:getTileElevationFt(c.x,c.y,tiles)})).sort((a,b)=>a.y-b.y||a.x-b.x);
 if(ground.some(c=>!Number.isFinite(c.elevationFt)))throw Error('Unknown terrain floor');
 return ground;
}
function validateRoster(grants:readonly TemporaryTerrainGrant[],board:Board){
 if(new Set(grants.map(g=>g.id)).size!==grants.length||grants.some(g=>!validId(g.id)||!validId(g.sourceId)||!validId(g.originId)||g.encounterId!==board.id||
   !isValidEffectDuration(g.duration)||g.duration.kind!=='turns'||g.duration.remaining>600||typeof g.difficult!=='boolean'||!g.difficult&&!g.damage&&!g.balance&&!g.contact&&!g.lens&&g.concealment!==true&&g.darkness!==true||g.darkness!==undefined&&g.darkness!==true||!validContact(g.contact,g.sourceId)||g.concealment!==undefined&&g.concealment!==true||g.dismissible!==undefined&&g.dismissible!==true||
   !validDamage(g.damage)||!validBalance(g.balance)||g.ignites!==undefined&&(!validIgnites(g.ignites)||!g.difficult)||g.barriers!==undefined&&(!validBarriers(g.barriers)||!g.difficult)||!validSustain(g)||!validPlace(g)||g.heightFt!==undefined&&(g.sourceId!=='kineticist:scorching-column'||g.heightFt!==30)||g.snow!==undefined&&(g.snow!==true||g.sourceId!=='kineticist:winters-clutch'||!g.difficult||!!g.damage)||!validTraits(g.sourceTraits)||(needsDC(g)?!validDC(g.saveDC):g.saveDC!==undefined)||!g.cells.length||g.cells.length>512||
   g.cells.some(c=>!inside(c,board)||!Number.isFinite(c.elevationFt))||new Set(g.cells.map(c=>tileKey(c.x,c.y))).size!==g.cells.length))
  throw Error('Invalid temporary terrain roster');
}
/** An emanation around its caster moves along; its cells are only where it began. */
export const followsCaster=(grant:Pick<TemporaryTerrainGrant,'contact'>):boolean=>!!grant.contact&&boundSpellArea(grant.contact)?.data.target.shape==='emanation';
/** Whether a footprint is in a spell's area. A cloud is as high as it is wide, and a cylinder says how tall it is. */
export function insideTerrain(grant:TemporaryTerrainGrant,actor:Footprint,tiles:Map<string,GridTile>,heightFt:number):boolean{
 const occupied=new Set(footprintCells(actor).map(c=>tileKey(c.x,c.y))),elevation=actor.zFt??getTileElevationFt(actor.x,actor.y,tiles);
 return grant.cells.some(c=>occupied.has(tileKey(c.x,c.y))&&elevation>=c.elevationFt&&elevation<c.elevationFt+heightFt);
}
function contacts(grant:TemporaryTerrainGrant,actor:Footprint,tiles:Map<string,GridTile>):TemporaryTerrainCell[]{
 // A spell's own area has a height, for those who fly in it too.
 const area=grant.contact&&boundSpellArea(grant.contact);
 if(area&&!insideTerrain(grant,actor,tiles,spellAreaHeight(area)))return [];
 const occupied=new Set(footprintCells(actor).map(c=>tileKey(c.x,c.y)));
 const elevation=actor.zFt??getTileElevationFt(actor.x,actor.y,tiles);
 return grant.cells.filter(c=>occupied.has(tileKey(c.x,c.y))&&(!!area||(grant.heightFt?elevation>=c.elevationFt&&elevation<c.elevationFt+grant.heightFt:c.elevationFt===elevation))&&getTileElevationFt(c.x,c.y,tiles)===c.elevationFt&&tiles.get(tileKey(c.x,c.y))?.terrain!=='wall');
}
export type TerrainContactEvent={readonly kind:'turn-end'|'turn-start'|'sustain';readonly actor:Footprint&{id:string}}|
 {readonly kind:'movement-entry';readonly actor:Footprint&{id:string};readonly previous:Footprint};
export interface TerrainDamageContact {
 readonly grantId:string;
 readonly sourceId:string;
 readonly originId:string;
 readonly recipientId:string;
 readonly formula:string;
 readonly damageType:string;
 readonly cells:readonly string[];
 readonly sourceTraits?:readonly string[];
 readonly save?:{readonly statistic:SaveKey;readonly basic:true;readonly dc:number};
}
/** Plan one contact per zone for turn end/area entry, or per newly entered
 * square for square entry. A large footprint does not multiply area damage.
 * Existing damage/check kernels must settle each contact before continuing. */
export function planTemporaryTerrainDamage(grants:readonly TemporaryTerrainGrant[],board:Board,tiles:Map<string,GridTile>,event:TerrainContactEvent):TerrainDamageContact[]{
 validateRoster(grants,board);
 if(!validId(event.actor.id)||!inside(event.actor,board)||event.kind==='movement-entry'&&!inside(event.previous,board))throw Error('Invalid terrain contact actor');
 const result:TerrainDamageContact[]=[];
 for(const grant of grants){
  const d=grant.damage;if(!d)continue;
  const now=contacts(grant,event.actor,tiles).map(c=>tileKey(c.x,c.y));
  if(!now.length)continue;
  let hits:string[][]=[];
  if(event.kind==='sustain'&&d.trigger==='sustain'||event.kind==='turn-end'&&d.trigger==='end-turn'||event.kind==='turn-start'&&['start-turn','enter-area-or-start-turn','enter-square-or-start-turn'].includes(d.trigger))hits=[now];
  if(event.kind==='movement-entry'&&(d.trigger==='enter-area'||d.trigger==='enter-square'||d.trigger==='enter-area-or-start-turn'||d.trigger==='enter-square-or-start-turn')){
   const before=new Set(contacts(grant,event.previous,tiles).map(c=>tileKey(c.x,c.y)));
   if((d.trigger==='enter-area'||d.trigger==='enter-area-or-start-turn')&&!before.size)hits=[now];
   if(d.trigger==='enter-square'||d.trigger==='enter-square-or-start-turn')hits=now.filter(k=>!before.has(k)).map(k=>[k]);
  }
  for(const cells of hits)result.push({grantId:grant.id,sourceId:grant.sourceId,originId:grant.originId,recipientId:event.actor.id,
   formula:d.formula,damageType:d.type,cells,...(grant.sourceTraits?{sourceTraits:grant.sourceTraits}:{}),...(d.save?{save:{...d.save,dc:grant.saveDC!}}:{})});
 }
 return result;
}
export interface TerrainBalanceContact {readonly grantId:string;readonly sourceId:string;readonly originId:string;readonly dc:number;readonly sourceTraits?:readonly string[];readonly cells:readonly string[]}
/** The first balance surface this footprint moves onto from off it. */
export function planTemporaryTerrainBalance(grants:readonly TemporaryTerrainGrant[],board:Board,tiles:Map<string,GridTile>,actor:Footprint,previous:Footprint):TerrainBalanceContact|undefined{
 validateRoster(grants,board);
 for(const grant of grants){
  if(!grant.balance)continue;
  const now=contacts(grant,actor,tiles).map(c=>tileKey(c.x,c.y));
  // Whoever is already on the ice of Winter Sleet still slips when it moves there.
  if(now.length&&(grant.sourceId===WINTER_SLEET||!contacts(grant,previous,tiles).length))return {grantId:grant.id,sourceId:grant.sourceId,originId:grant.originId,dc:grant.saveDC!,cells:now,...(grant.sourceTraits?{sourceTraits:grant.sourceTraits}:{})};
 }
}
/** Cells of every balance surface, for a successful Balance's difficult-terrain cost. */
export function temporaryBalanceCells(grants:readonly TemporaryTerrainGrant[],board:Board,tiles:Map<string,GridTile>):ReadonlySet<string>{
 validateRoster(grants,board);
 return new Set(grants.flatMap(g=>g.balance?g.cells.filter(c=>getTileElevationFt(c.x,c.y,tiles)===c.elevationFt).map(c=>tileKey(c.x,c.y)):[]));
}
/** Independent overlay; never overwrite authored hazards, objects or water. */
export function temporaryDifficultTerrainCells(grants:readonly TemporaryTerrainGrant[],board:Board,tiles:Map<string,GridTile>):TemporaryTerrainCell[]{
 validateRoster(grants,board);
 const cells=new Map<string,TemporaryTerrainCell>();
 for(const grant of grants)if(grant.difficult)for(const c of grant.cells){
  const k=tileKey(c.x,c.y);
  if(getTileElevationFt(c.x,c.y,tiles)===c.elevationFt&&tiles.get(k)?.terrain!=='wall')cells.set(k,c);
 }
 return [...cells.values()];
}
/** Dispatch after the relevant boundary damage; expiry cannot erase the last
 * eligible end-turn contact. Encounter-end clears even turn-bound zones. */
export function advanceTemporaryTerrain(grants:readonly TemporaryTerrainGrant[],board:Board,event:DurationEvent){
 validateRoster(grants,board);
 if(!isValidDurationEvent(event))throw Error('Invalid terrain boundary event');
 const active:TemporaryTerrainGrant[]=[],expired:TemporaryTerrainGrant[]=[];
 for(const grant of grants){
  const duration=event.kind==='encounter-end'&&event.encounterId===board.id?null:advanceDuration(grant.duration,event);
  if(!duration){expired.push(grant);continue;}
  if(duration.kind!=='turns')throw Error('Invalid terrain clock transition');
  const sustain=advanceTerrainSustain(grant,event);
  if(sustain===null){expired.push(grant);continue;}
  const place=advancePlace(grant,event);
  active.push(duration===grant.duration&&sustain===grant.sustain&&place===grant.place?grant:{...grant,duration,...(sustain?{sustain}:{}),...(place?{place}:{})});
 }
 return {active,expired};
}
function advanceTerrainSustain(grant:TemporaryTerrainGrant,event:DurationEvent):TerrainSustainWindow|undefined|null{
 const w=grant.sustain;
 if(!w||event.kind!=='turn'||event.actorId!==grant.originId)return w;
 if(event.boundary==='end')return w.remainingEnds===1?null:{...w,remainingEnds:1};
 return w.spent?{...w,spent:false}:w;
}
/** An area moved once each round can move again from its caster's next turn. */
function advancePlace({place,originId}:TemporaryTerrainGrant,event:DurationEvent):TerrainPlace|undefined{
 return place?.used&&event.kind==='turn'&&event.actorId===originId&&event.boundary==='start'?{x:place.x,y:place.y}:place;
}
export interface TerrainMove {readonly to:{readonly x:number;readonly y:number};readonly cells:readonly TemporaryTerrainCell[]}
/** The owner's successful Sustain: renew the window, spend this round's repeat and lay the area where it was moved. */
export function renewTerrainSustain(grant:TemporaryTerrainGrant,move?:TerrainMove):TemporaryTerrainGrant{
 if(!grant.sustain&&!grant.place||move&&!grant.place)throw Error('Terrain is not sustained');
 const at=move?.to??grant.place;
 return {...grant,...(move?{cells:move.cells}:{}),...(at?{place:{x:at.x,y:at.y,...(grant.sustain?{}:{used:true as const})}}:{}),...(grant.sustain?{sustain:{remainingEnds:2 as const,spent:true}}:{})};
}

/** Terrain that changes movement (difficult, damaging or Balance surfaces).
 * Concealment-only clouds leave movement alone, so movement planners that
 * cannot yet settle terrain contacts need not refuse them. */
export function hasMovementTerrain(state:readonly Combatant[]){
 return state.some(c=>c.temporaryTerrain?.some(g=>g.difficult||!!g.damage||!!g.balance||!!g.contact||!!g.lens?.fixed)||hasStanceTerrain(c));
}
/** Smoke, and not the mist of a spell or the sand of a storm. */
const isSmoke=(g:TemporaryTerrainGrant)=>g.sourceId==='feats:EOYxsteDMSSZovfV'?false:g.contact?boundSpellArea(g.contact)?.data.smoke===true:!findCompiledEntry(g.sourceId)?.actions.some(a=>a.traits.action?.some(t=>t.id==='earth'||t.id==='air'));
const isDust=(g:TemporaryTerrainGrant)=>!!findCompiledEntry(g.sourceId)?.actions.some(a=>a.traits.action?.some(t=>t.id==='earth'));
/** Concealing clouds as derived visibility zones (never stored with map darkness). */
export function terrainConcealmentZones(state:readonly Combatant[]):DarknessZone[]{
 return state.flatMap(c=>[...(c.temporaryTerrain??[]).filter(g=>g.darkness).flatMap(g=>g.cells.flatMap(({x,y},i)=>[{id:'terrain:'+g.id+':dim:'+i,x,y,radiusFt:5,level:'dim' as const,reducesOnly:true as const},{id:'terrain:'+g.id+':dark:'+i,x,y,radiusFt:0,level:'dark' as const}])),...(c.temporaryTerrain??[]).filter(g=>g.concealment&&g.cells.length).map(g=>({id:'terrain:'+g.id,x:g.cells[0].x,y:g.cells[0].y,radiusFt:0,level:'dim' as const,concealCells:g.cells.map(cell=>tileKey(cell.x,cell.y)),...(isSmoke(g)?{smoke:true as const}:{}),...(isDust(g)?{dust:true as const}:{})}))]);
}
/** Whether any zone lies on the board: one that was laid, or one a stance keeps. */
export const hasCombatTerrain=(state:readonly Combatant[])=>state.some(a=>a.temporaryTerrain?.length||hasStanceTerrain(a));
/** Every zone on the board: those laid, and those a stance keeps around its owner. */
export function combatTerrainRoster(state:readonly Combatant[],board:Board):TemporaryTerrainGrant[]{
 const roster=[...laidTerrainRoster(state,board),...state.flatMap(a=>stanceTerrain(a,board.id))];
 validateRoster(roster,board);
 return roster;
}
/** A cast-owned roster lives in the actor snapshot, not a mutable tile map.
 * The zone stays at its original cells as its owner moves or is defeated. */
export function laidTerrainRoster(state:readonly Combatant[],board:Board):TemporaryTerrainGrant[]{
 const roster=state.flatMap(actor=>{
  if(actor.temporaryTerrain===undefined)return [];
  if(!Array.isArray(actor.temporaryTerrain)||actor.temporaryTerrain.some(g=>g.originId!==actor.id||!state.some(c=>c.id===g.duration.actorId)))throw Error('Foreign terrain grant owner or clock');
  return actor.temporaryTerrain;
 });
 validateRoster(roster,board);
 return roster;
}
/** What the monuments nearby add to a save against this effect. */
export const wardSaveModifiers=(state:readonly Combatant[],recipient:Combatant,traits:readonly string[]|undefined)=>state.flatMap(o=>(o.temporaryTerrain??[]).flatMap(g=>{
 const at=g.cells[0],ward=g.ward;
 return ward&&at&&traits?.some(t=>t.trim().toLowerCase()===ward.against)&&isNear({...recipient,size:'Medium',spaceSquares:undefined,x:at.x,y:at.y,zFt:at.elevationFt},recipient,ward.feet)?[{source:'Raise Menhir',type:'status' as const,value:ward.bonus}]:[];
}));
/** A lens disappears when its caster makes another. */
const layGround=(roster:readonly TemporaryTerrainGrant[],grant:TemporaryTerrainGrant):TemporaryTerrainGrant[]=>[...roster.filter(g=>!grant.lens||!g.lens||g.originId!==grant.originId),grant];
export function grantCombatTerrain(state:readonly Combatant[],board:Board,grant:TemporaryTerrainGrant):Combatant[]{
 const roster=combatTerrainRoster(state,board);
 validateRoster(layGround(roster,grant),board);
 if(!state.some(a=>a.id===grant.originId&&!a.defeated)||!state.some(a=>a.id===grant.duration.actorId))throw Error('Missing terrain grant owner or clock');
 return state.map(a=>a.id===grant.originId?{...a,temporaryTerrain:layGround(a.temporaryTerrain??[],grant)}:a);
}
export function advanceCombatTerrain(state:Combatant[],board:Board,events:readonly DurationEvent[]):Combatant[]{
 if(!state.some(a=>a.temporaryTerrain?.length))return state;
 let roster=laidTerrainRoster(state,board);
 for(const event of events)roster=advanceTemporaryTerrain(roster,board,event).active;
 return state.map(a=>{
  if(!a.temporaryTerrain?.length)return a;
  const owned=roster.filter(g=>g.originId===a.id);
  if(owned.length===a.temporaryTerrain.length&&owned.every((g,i)=>g===a.temporaryTerrain![i]))return a;
  return {...a,temporaryTerrain:owned.length?owned:undefined};
 });
}

/** Feats that lay difficult ground, and the change that records it: Flowering Path and Treacherous Earth. */
const FEAT_GROUND:Readonly<Record<string,string>>={'feats:V6b42u8dNn7K6FwJ':'movement.river-bed','feats:VQmKNh0QPHzYMmee':'class.l4-feat-action'};
const laidGrounds=(v:unknown):TemporaryTerrainGrant[]=>Array.isArray(v)?v.flatMap(laidGrounds):isRecord(v)?Object.entries(v).flatMap(([k,x])=>k==='laidGround'?[x as TemporaryTerrainGrant]:laidGrounds(x)):[];
/** Checkpoint authority: committed cast receipts introduce fixed applications;
 * turn receipts may only retain, decrement or expire those applications.
 * Pending damage windows cannot publish a terrain change. */
export function validateCombatTerrainHistory(state:readonly Combatant[],receipts:readonly TransactionReceipt[],board:Board|undefined,pending?:readonly Combatant[]){
 const relevant=state.some(a=>a.temporaryTerrain!==undefined)||pending?.some(a=>a.temporaryTerrain!==undefined)||receipts.some(r=>r.changes.some(c=>c.type==='primitive.native-terrain'||c.type===TERRAIN_SUSTAIN_CHANGE||c.type===TERRAIN_DISMISS_CHANGE||Object.hasOwn(c.data,'terrainAfter')||Object.hasOwn(c.data,'terrainGrant')||Object.hasOwn(c.data,'laidGround')));
 if(!relevant)return;
 if(!board)throw Error('Terrain checkpoint requires authoritative battlefield');
 let active:TemporaryTerrainGrant[]=[];
 const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
 for(const receipt of receipts)for(const change of receipt.changes){
  // A snare lays its ground during a walk or a push, and a shot with its Strike, wherever that is recorded.
  for(const grant of laidGrounds(change.data)){
   if(change.type==='creature.trail-laid'){
    const trail=[...compiledTrails.values()].find(t=>t.sourceId===grant.sourceId),d=grant.damage;
    if(!trail||grant.originId!==change.entityId||change.source.id!==trail.sourceId||!d||d.save||d.type!==trail.damageType||!Object.values(trailFormulas(trail)).includes(d.formula)||d.trigger!=='enter-square-or-start-turn'||
     grant.difficult||grant.darkness||grant.balance||grant.contact||grant.concealment||grant.sustain||grant.saveDC!==undefined||grant.duration.actorId!==grant.originId||grant.duration.remaining!==trail.rounds)throw Error('Invalid trail history');
    active=[...active,grant];validateRoster(active,board);continue;
   }
   const shot=compiledAmmunition(grant.sourceId)?.area?.difficult,river=change.type==='movement.river-bed'&&grant.sourceId===RIVER,feat=change.source.id===grant.sourceId&&FEAT_GROUND[grant.sourceId]===change.type,rule=shot||river||feat?{difficult:true,darkness:undefined}:compiledSnare(grant.sourceId)?.ground;
   if(!rule||grant.difficult!==!!rule.difficult||(grant.darkness===true)!==!!rule.darkness||grant.damage||grant.balance||grant.contact||grant.concealment||grant.sustain||grant.saveDC!==undefined||grant.duration.actorId!==grant.originId||grant.duration.remaining>(river?1:shot||feat?600:10))throw Error('Invalid snare ground history');
   active=[...active,grant];validateRoster(active,board);
  }
  if(change.type==='primitive.native-terrain'){
   const d=change.data,grant=d.grant as unknown as TemporaryTerrainGrant;
   const area=d.anchor==='cast-area',aim=receipt.request.choices?.areaAim;
   if(receipt.status!=='completed'||!isRecord(grant)||d.transactionId!==receipt.request.id||d.originId!==receipt.request.actorId||
    grant.originId!==d.originId||grant.sourceId!==change.source.id||change.source.kind!=='spell'||
    (area?change.entityId!==d.originId||!(followsCaster(grant)&&aim===null)&&(!isRecord(aim)||!int(aim.x)||!int(aim.y)||!inside({x:aim.x,y:aim.y},board)):d.anchor!==undefined||!receipt.request.targetIds.includes(change.entityId))||
    grant.id!==JSON.stringify(area?[d.transactionId,d.effectId]:[d.transactionId,d.effectId,change.entityId])||change.id!==grant.id+':terrain')throw Error('Invalid terrain cast history');
   if(grant.place&&!same(grant.place,aim))throw Error('Invalid terrain cast history');
   active=layGround(active,grant);validateRoster(active,board);
  }else if(change.type==='ability.impulse-terrain'&&receipt.request.actionId===BOOMERANG){
   const grant=change.data.terrainGrant as unknown as TemporaryTerrainGrant;
   if(receipt.status!=='completed'||change.source.id!==BOOMERANG||change.source.kind!=='feat'||change.entityId!==receipt.request.actorId||change.id!==receipt.request.id+':impulse-terrain'||!isRecord(grant)||grant.id!==JSON.stringify([receipt.request.id,'boomerang'])||
    grant.sourceId!==BOOMERANG||grant.originId!==change.entityId||grant.cells.length!==1||grant.difficult||grant.damage?.trigger!=='end-turn'||grant.damage.type!=='slashing'||grant.damage.save?.statistic!=='reflex'||grant.balance||grant.contact||grant.concealment||grant.sustain||
    grant.duration.actorId!==grant.originId||grant.duration.boundary!=='end'||grant.duration.remaining!==2)throw Error('Invalid boomerang history');
   active=[...active.filter(g=>g.sourceId!==BOOMERANG||g.originId!==grant.originId),grant];validateRoster(active,board);
  }else if(change.data.actionId===BOOMERANG_RETURN){
   active=active.filter(g=>g.sourceId!==BOOMERANG||g.originId!==change.entityId);
  }else if(change.type==='ability.impulse-terrain'){
   const grant=change.data.terrainGrant as unknown as TemporaryTerrainGrant;
   const snow=receipt.request.actionId==='kineticist:winters-clutch',column=receipt.request.actionId==='kineticist:scorching-column';
   if(receipt.status!=='completed'||!snow&&!column&&receipt.request.actionId!=='kineticist:tremor'||change.source.id!==receipt.request.actionId||change.source.kind!=='feat'||
    change.entityId!==receipt.request.actorId||change.id!==receipt.request.id+':impulse-terrain'||!isRecord(grant)||grant.id!==JSON.stringify([receipt.request.id,snow?'snow-terrain':column?'column-terrain':'tremor-terrain'])||
    grant.sourceId!==change.source.id||grant.originId!==change.entityId||grant.difficult===column||grant.balance!==undefined||grant.saveDC!==undefined||(!column&&(grant.damage!==undefined||grant.sustain!==undefined||grant.heightFt!==undefined))||column&&(grant.damage?.trigger!=='enter-square'||grant.damage.type!=='fire'||grant.heightFt!==30||grant.sustain?.remainingEnds!==2||!grant.sustain.spent)||snow!==(grant.snow===true)||
    grant.duration.kind!=='turns'||grant.duration.actorId!==grant.originId||grant.duration.boundary!==(column?'end':'start')||grant.duration.remaining!==(column?10:snow?600:1))throw Error('Invalid impulse terrain history');
   active=[...active,grant];validateRoster(active,board);
  }else if(change.type===LINGERING_AREA_CHANGE){
   const grant=change.data.terrainGrant as unknown as TemporaryTerrainGrant;
   if(receipt.status!=='completed'||change.source.kind!==(receipt.request.actionId.startsWith(ITEM_ACTIVITY)?'item':receipt.request.actionId.startsWith('kineticist:')?'feat':'creature')||change.source.id!==receipt.request.actionId||change.entityId!==receipt.request.actorId||change.id!==receipt.request.id+':'+LINGERING_AREA||
    !isRecord(grant)||grant.id!==JSON.stringify([receipt.request.id,LINGERING_AREA])||grant.sourceId!==change.source.id||grant.originId!==change.entityId||grant.difficult===(grant.concealment===true)||grant.damage!==undefined||grant.balance!==undefined||grant.saveDC!==undefined||
    grant.sustain!==undefined||grant.heightFt!==undefined||grant.snow!==undefined||grant.sourceTraits!==undefined||grant.duration.kind!=='turns'||grant.duration.actorId!==grant.originId||grant.duration.remaining>(change.source.kind==='item'?600:10))throw Error('Invalid lingering area history');
   active=[...active,grant];validateRoster(active,board);
  }else if(change.type===CREATURE_CLOUD){
   const grant=change.data.terrainGrant as unknown as TemporaryTerrainGrant,area=isRecord(grant)&&grant.contact?boundSpellArea(grant.contact):undefined;
   if(receipt.status!=='completed'||receipt.request.actionId!==CREATURE_CLOUD||area?.kind!=='creature'||change.source.kind!=='creature'||change.source.id!==grant.contact!.entry||grant.sourceId!==change.source.id||change.entityId!==receipt.request.actorId||grant.originId!==change.entityId||
    grant.id!==JSON.stringify([receipt.request.id,CREATURE_CLOUD])||grant.concealment!==area.data.concealment||grant.difficult||grant.damage||grant.balance||grant.sustain||grant.duration.actorId!==grant.originId||grant.duration.remaining!==area.data.rounds)throw Error('Invalid creature cloud history');
   active=[...active,grant];validateRoster(active,board);
  }else if(change.type==='attack.planned'&&Object.hasOwn(change.data,'terrainGrant')){
   // Smoke Bomb cloud: a fixed concealment cloud owned by the thrower.
   const grant=change.data.terrainGrant as unknown as TemporaryTerrainGrant;
   if(receipt.status!=='completed'||!['basic:throw-bomb','feats:xbg1scOIT7RI9Fij'].includes(receipt.request.actionId)||change.source.id!==receipt.request.actionId||
    change.entityId!==receipt.request.actorId||change.id!==receipt.request.id+':attack'||!isRecord(grant)||grant.id!==JSON.stringify([receipt.request.id,'smoke-cloud'])||
    grant.sourceId!=='feats:ODnXQHvFoK7tIVpu'||grant.originId!==change.entityId||grant.concealment!==true||grant.difficult||grant.damage!==undefined||grant.balance!==undefined||grant.saveDC!==undefined||
    grant.sustain!==undefined||grant.heightFt!==undefined||grant.snow!==undefined||grant.sourceTraits!==undefined||grant.duration.kind!=='turns'||grant.duration.actorId!==grant.originId||grant.duration.remaining!==10)throw Error('Invalid smoke cloud history');
   active=[...active,grant];validateRoster(active,board);
  }else if(change.type===SPELLSHAPE_RIDER&&Object.hasOwn(change.data,'terrainGrant')){
   active=[...active,snowdriftGrant(receipt.request,change,receipt.status==='completed')];validateRoster(active,board);
  }else if(change.type===TERRAIN_CONSUMABLE_EFFECT){
   const d=change.data,grant=d.terrainGrant as unknown as TemporaryTerrainGrant,root=receipt.request.id;
   if(receipt.status!=='completed'||receipt.request.actionId!==TERRAIN_CONSUMABLE||change.source.id!==TERRAIN_CONSUMABLE||change.source.kind!=='basic'||change.entityId!==receipt.request.actorId||change.id!==root+':terrain-dose'||d.rootId!==root||d.itemId!==receipt.request.choices?.itemId||d.x!==receipt.request.choices?.x||d.y!==receipt.request.choices?.y||!isRecord(grant)||!smokeBallRadius(grant.sourceId)||grant.id!==JSON.stringify([root,'terrain-dose'])||grant.originId!==change.entityId||grant.concealment!==true||grant.difficult||grant.damage!==undefined||grant.balance!==undefined||grant.saveDC!==undefined||grant.sustain!==undefined||grant.heightFt!==undefined||grant.snow!==undefined||grant.duration.kind!=='turns'||grant.duration.actorId!==grant.originId||grant.duration.remaining!==10)throw Error('Invalid terrain consumable history');
   active=[...active,grant];validateRoster(active,board);
  }else if(Object.hasOwn(change.data,'terrainGrant')){
   const d=change.data,grant=d.terrainGrant as unknown as TemporaryTerrainGrant,choice=receipt.request.choices?.thrall;
   if(change.type!=='entity.owned-thrall'||receipt.status!=='completed'||!isRecord(grant)||!isRecord(choice)||choice.leaveTerrain!==true||!same(d.choice,choice)||
    change.entityId!==receipt.request.actorId||change.source.id!==receipt.request.actionId||grant.originId!==change.entityId||grant.sourceId!=='class-features:nJLKij2UY2nxVmb9'||
    !grant.difficult||grant.damage!==undefined||grant.saveDC!==undefined||grant.sourceTraits!==undefined||grant.cells.length!==1||grant.duration.actorId!==grant.originId||grant.duration.boundary!=='start'||grant.duration.remaining!==100||
    typeof d.occurrenceId!=='string'||change.id!==d.occurrenceId+':thrall')throw Error('Invalid destruction terrain history');
   const tokenId=choice.sacrificeThrallId??choice.consumeThrallId??(choice.sacrifice===true?choice.thrallId:undefined);
   if(typeof tokenId!=='string'||grant.id!==JSON.stringify([d.occurrenceId,tokenId,'destruction-terrain'])||choice.sacrifice===true&&(!isRecord(choice.destination)||grant.cells[0].x!==choice.destination.x||grant.cells[0].y!==choice.destination.y))throw Error('Invalid destruction terrain occurrence');
   active=[...active,grant];validateRoster(active,board);
  }else if(change.type==='lifecycle.turn-boundary'&&(active.length||Object.hasOwn(change.data,'terrainAfter'))){
   const after=change.data.terrainAfter as unknown as TemporaryTerrainGrant[];
   if(receipt.status!=='completed'||!Array.isArray(after))throw Error('Missing terrain boundary history');
   validateRoster(after,board);
   for(const g of after){
    const prior=active.find(p=>p.id===g.id);
    const window=prior?.sustain,next=g.sustain;
    if(!prior||g.duration.remaining>prior.duration.remaining||g.duration.remaining<prior.duration.remaining-1||!window!==!next||
      window&&next&&(next.remainingEnds>window.remainingEnds||next.spent&&!window.spent)||
      !same({...prior,duration:{...prior.duration,remaining:g.duration.remaining},...(next?{sustain:next}:{}),...(prior.place?.used&&!g.place?.used?{place:{x:prior.place.x,y:prior.place.y}}:{})},g))throw Error('Invalid terrain boundary change');
   }
   if(active.some(p=>!after.some(g=>g.id===p.id)&&!p.ignites&&p.duration.remaining!==1&&p.sustain?.remainingEnds!==1))throw Error('Premature terrain expiry');
   active=after;
  }else if(change.type===DEBRIS_CLEAR_CHANGE&&change.data.barriers===true){
   const {x,y}=change.data;
   if(receipt.status!=='completed'||change.entityId!==receipt.request.actorId||!int(x)||!int(y)||!active.some(g=>g.barriers&&g.cells.some(c=>c.x===x&&c.y===y)))throw Error('Invalid barrier clearing history');
   active=withoutBarriers(active,x,y);
  }else if(change.type===TERRAIN_SUSTAIN_CHANGE){
   const prior=active.find(g=>g.id===change.data.grantId);
   const move=change.data.move as unknown as TerrainMove|undefined,far=prior&&areaMoves(prior)?.ft;
   if(receipt.status!=='completed'||!prior||!prior.sustain&&!prior.place||prior.originId!==change.entityId||change.entityId!==receipt.request.actorId||!exactKeys(change.data,['grantId','tape','decisions',...(move?['move']:[]),...(change.data.asks!==undefined?['asks']:[])])||
    move&&(!exactKeys(move,['to','cells'])||!same(move.to,receipt.request.choices?.to)||far!==undefined&&creatureDistanceFt({...prior.place!,zFt:0},{...move.to,zFt:0})>far))throw Error('Invalid terrain sustain history');
   active=active.map(g=>g===prior?renewTerrainSustain(g,move):g);validateRoster(active,board);
  }else if(change.type===TERRAIN_DISMISS_CHANGE){
   const prior=active.find(g=>g.id===change.data.grantId);
   if(receipt.status!=='completed'||!prior||!prior.dismissible||prior.originId!==change.entityId||change.entityId!==receipt.request.actorId||!exactKeys(change.data,['grantId']))throw Error('Invalid terrain dismiss history');
   active=active.filter(g=>g!==prior);validateRoster(active,board);
  }else if(Object.hasOwn(change.data,'terrainAfter'))throw Error('Foreign terrain boundary evidence');
 }
 // Any fire may have burned igniting ground away since the last turn ended; nothing brings it back.
 // What a stance keeps around its owner is derived, never laid, so no receipt records it.
 const left=(now:readonly Combatant[])=>{const roster=laidTerrainRoster(now,board);return same(sorted(active.filter(g=>!g.ignites||roster.some(z=>z.id===g.id))),sorted(roster));};
 const sorted=(g:readonly TemporaryTerrainGrant[])=>[...g].sort((a,b)=>a.id.localeCompare(b.id));
 if(!left(state)||pending&&!left(pending))throw Error('Terrain snapshot differs from committed history');
}

/** Shared search/live traversal projection. No authored terrain is overwritten;
 * greater difficult terrain still wins and natural-terrain exemptions cannot
 * accidentally waive magical difficult terrain. */
export function temporaryTerrainMovementKeys(state:readonly Combatant[],board:Board,tiles:Map<string,GridTile>,flying=false,ignores?:(grant:TemporaryTerrainGrant)=>boolean):ReadonlySet<string>|undefined{
 const slows=(g:TemporaryTerrainGrant)=>ignores?.(g)?false:flying?(g.difficult&&g.barriers?.fliers===true||!!(g.contact&&boundSpellArea(g.contact)?.data.difficultForFliers)):g.difficult;
 if(!state.some(a=>a.temporaryTerrain?.some(slows)||hasStanceTerrain(a)&&stanceTerrain(a,board.id).some(slows)))return;
 return new Set(temporaryDifficultTerrainCells(combatTerrainRoster(state,board).filter(slows).map(g=>flying?{...g,difficult:true}:g),board,tiles).map(c=>tileKey(c.x,c.y)));
}
/** Whether a creature stands inside a lasting spell area that suppresses scent (e.g. Ash Cloud). */
export function scentSuppressedAt(state:readonly Combatant[],actor:Footprint,tiles:Map<string,GridTile>):boolean{
 return state.some(o=>o.temporaryTerrain?.some(z=>{const area=z.contact&&boundSpellArea(z.contact);return !!area?.data.suppressesScent&&insideTerrain(z,actor,tiles,spellAreaHeight(area));}));
}
/** Whether barriers stand in this square. */
export const hasBarriers=(state:readonly Combatant[],x:number,y:number)=>state.some(a=>a.temporaryTerrain?.some(g=>g.barriers&&g.cells.some(c=>c.x===x&&c.y===y)));
const withoutBarriers=(grants:readonly TemporaryTerrainGrant[],x:number,y:number)=>grants.map(g=>g.barriers&&g.cells.some(c=>c.x===x&&c.y===y)?{...g,cells:g.cells.filter(c=>c.x!==x||c.y!==y)}:g).filter(g=>g.cells.length);
/** One square cleared of every barrier; ground with none left is gone. */
export function clearBarriers(state:readonly Combatant[],x:number,y:number):Combatant[]{
 return state.map(a=>{
  if(!a.temporaryTerrain?.some(g=>g.barriers&&g.cells.some(c=>c.x===x&&c.y===y)))return a;
  const left=withoutBarriers(a.temporaryTerrain,x,y);
  return {...a,temporaryTerrain:left.length?left:undefined};
 });
}
/** The spell or ability that made a zone, from its owner's own lists. */
export function terrainName(owner:Combatant|undefined,zone:{readonly sourceId:string}):string|undefined{
 if(zone.sourceId==='kineticist:scorching-column')return 'Scorching Column';
 if(zone.sourceId.startsWith('kineticist:driving-rain'))return 'Driving Rain';
 if(zone.sourceId===BOOMERANG)return 'Aerial Boomerang';
 if(zone.sourceId===RAVEL_OF_THORNS)return 'Ravel of Thorns';
 if(zone.sourceId===WINTER_SLEET)return 'Winter Sleet';
 if(zone.sourceId==='feats:BuVIM4cV7qhVZ2WF')return 'Raise Menhir';
 const trail=[...compiledTrails.values()].find(t=>t.sourceId===zone.sourceId);
 if(trail)return trail.name;
 return [...(owner?.spellcasters??[]).flatMap(c=>c.spells),...(owner?.focusSpells??[])].find(s=>s.publishedSpellSourceId===zone.sourceId.split('#')[0]||s.id===zone.sourceId)?.name;
}
/** What the log calls a zone that hurts someone: "Kyra: Dust Storm". */
export function terrainLabel(state:readonly Combatant[],hit:{readonly sourceId:string;readonly originId:string}):string{
 const owner=state.find(c=>c.id===hit.originId),name=terrainName(owner,hit);
 return owner&&name?owner.name+': '+name:'Temporary terrain: '+hit.sourceId;
}
