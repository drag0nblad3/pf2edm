import type {Combatant,GridTile,SpellEntry} from '../../../types/pf2e';
import {hasCondition} from '../combat/conditionState';
import {footprintWidth,getTileElevationFt} from '../combat/gridGeometry';
import type {StrikeGeometry} from './atomicStrike';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {validateSpellPoint} from './spellTargeting';

/** Warp Space (feats:eJPu2Sj7XYCM0h0R): an amp for a cantrip with a range. The psychic picks a
 * square within 30 feet; range, line of effect, line of sight and cover are measured from it. */
export const WARP_SPACE_FT=30;
export interface WarpPoint {readonly x:number;readonly y:number;/** Spell Relay: the creature whose space it is. */readonly relayId?:string}
export function warpPoint(v:unknown):WarpPoint|undefined{
 const p=v as {x?:unknown;y?:unknown;relayId?:unknown}|null|undefined,relayId=p?.relayId;
 return p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>k==='x'||k==='y'||k==='relayId')&&(relayId===undefined||typeof relayId==='string'&&!!relayId)&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)?{x:Number(p.x),y:Number(p.y),...(relayId===undefined?{}:{relayId:relayId as string})}:undefined;
}
/** The caster as the spell sees them: standing in the chosen square. For geometry only. */
export const warpedCaster=<T extends Combatant>(caster:T,from:WarpPoint|undefined,tileMap:Map<string,GridTile>):T=>
 from?{...caster,x:from.x,y:from.y,zFt:getTileElevationFt(from.x,from.y,tileMap),size:'Medium',spaceSquares:undefined}:caster;
export const warpedState=<T extends Combatant>(state:readonly T[],casterId:string,from:WarpPoint|undefined,tileMap:Map<string,GridTile>):readonly T[]=>
 from?state.map(c=>c.id===casterId?warpedCaster(c,from,tileMap):c):state;
type Ground=Pick<StrikeGeometry,'encounter'|'tileMap'>;
export const warpSquareOk=(caster:Combatant,p:WarpPoint,g:Ground):boolean=>!hasCondition(caster,'Blinded')&&validateSpellPoint(caster,p,WARP_SPACE_FT,g.encounter,g.tileMap).ok;
/** Every square the player may pick. */
export function warpSquares(caster:Combatant,g:Ground):WarpPoint[]{
 const out:WarpPoint[]=[];
 for(let y=0;y<g.encounter.gridHeight;y++)for(let x=0;x<g.encounter.gridWidth;x++)if((x!==caster.x||y!==caster.y)&&warpSquareOk(caster,{x,y},g))out.push({x,y});
 return out;
}

/** Spell Relay (sorcerer level 6): as a reaction, an ally within the spell's range becomes its point of
 * origin. The ally's player agrees by choosing it; range and cover come from the ally's space. */
export const SPELL_RELAY='feats:zwEaXGKqnlBTllfE',SPELL_RELAY_DEBIT='spell.relay';
const RELAY_ACTION={id:SPELL_RELAY,traits:['concentrate'],reaction:true};
const grounded=(c:Combatant,g:Ground)=>c.zFt===undefined||c.zFt===getTileElevationFt(c.x,c.y,g.tileMap);
type Relayed=Pick<SpellEntry,'warpSpace'|'rangeFt'|'targetType'|'itemActivation'>;
/** A spell with a range of its own. Emanations, cones and lines start at the caster instead. */
const relays=(spell:Relayed)=>!spell.warpSpace&&!spell.itemActivation&&spell.rangeFt>0&&!['self','emanation','aoeCone','aoeLine'].includes(spell.targetType);
export function spellRelayAllies(state:readonly Combatant[],caster:Combatant,spell:Relayed,g:Ground):Combatant[]{
 return !relays(spell)?[]:state.filter(c=>c.id!==caster.id&&c.side===caster.side&&!c.defeated&&!c.mergedFamiliar&&footprintWidth(c)===1&&
  ownsPublishedFeat(c,SPELL_RELAY)&&grounded(c,g)&&combatReactionEligible(c,RELAY_ACTION)&&validateSpellPoint(caster,c,spell.rangeFt,g.encounter,g.tileMap).ok);
}
export const relayPoint=(ally:Combatant):WarpPoint=>({x:ally.x,y:ally.y,relayId:ally.id});
export const relayOk=(state:readonly Combatant[],casterId:string,spell:Relayed,p:WarpPoint,g:Ground):boolean=>{
 const caster=state.find(c=>c.id===casterId);
 return !!caster&&spellRelayAllies(state,caster,spell,g).some(c=>c.id===p.relayId&&c.x===p.x&&c.y===p.y);
};
export const payForRelay=(state:readonly Combatant[],allyId:string):Combatant[]=>state.map(c=>c.id===allyId?spendCombatReaction(c,RELAY_ACTION):c);
