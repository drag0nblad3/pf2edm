import type { Combatant, ConditionInstance, DegreeOfSuccess, GridTile } from '../types/pf2e';
import { evaluateDegreeOfSuccess } from './pf2eRules';

export type DetectionState = 'observed' | 'hidden' | 'undetected';
const isDetection = (c: ConditionInstance) => c.name === 'Hidden' || c.name === 'Undetected' || c.name === 'Unnoticed';

export function detectionFor(conditions: ConditionInstance[], observerId: string): DetectionState {
  const applies = (c: ConditionInstance) => !c.vsId || c.vsId === observerId;
  if (conditions.some(c => (c.name === 'Undetected' || c.name === 'Unnoticed') && applies(c))) return 'undetected';
  if (conditions.some(c => c.name === 'Hidden' && applies(c))) return 'hidden';
  return 'observed';
}

/** Change detection for one observer without accidentally revealing to everyone.
 * Expand older unscoped detection conditions against current opponents first.
 */
export function setDetectionFor(conditions: ConditionInstance[], observerId: string, state: DetectionState, observerIds: string[]): ConditionInstance[] {
  const scoped = conditions.flatMap(c => isDetection(c) && !c.vsId
    ? [...new Set([...observerIds, observerId])].map(id => ({ ...c, vsId: id }))
    : [c]);
  const next = scoped.filter(c => !isDetection(c) || c.vsId !== observerId);
  if (state !== 'observed') next.push({ name: state === 'hidden' ? 'Hidden' : 'Undetected', vsId: observerId });
  return next;
}
export function hideOutcome(previous: DetectionState, degree: DegreeOfSuccess): DetectionState {
  return previous === 'observed' && (degree === 'success' || degree === 'criticalSuccess') ? 'hidden' : previous;
}
export function seekOutcome(previous: DetectionState, degree: DegreeOfSuccess): DetectionState {
  if (degree === 'criticalSuccess') return 'observed';
  if (degree === 'success') return previous === 'undetected' ? 'hidden' : 'observed';
  return previous;
}
export function sneakOutcome(previous: DetectionState, degree: DegreeOfSuccess, sheltered: boolean, impossibleToObserve = false): DetectionState {
  if (previous === 'observed') return previous;
  if (!sheltered && !impossibleToObserve) return 'observed';
  if (degree === 'success' || degree === 'criticalSuccess') return 'undetected';
  if (degree === 'failure' || impossibleToObserve) return 'hidden';
  return 'observed';
}
export function sharedSecretRoll(natural: number, modifier: number, dc: number) {
  const total = natural + modifier;
  return { natural, modifier, total, dc, degree: evaluateDegreeOfSuccess(natural, total, dc) };
}

type StalkerTerrain = 'rubble'|'snow'|'underbrush';
export function terrainStalkerChoices(actor:Combatant): StalkerTerrain[] {
  if ((actor.skillRanks?.stealth??0)<2)return [];
  const choices:StalkerTerrain[]=['rubble','snow','underbrush'];
  return choices.filter(t=>actor.feats?.some(f=>{
    const name=f.name.trim().toLowerCase();
    return (name==='terrain stalker' && f.extra?.trim().toLowerCase()===t)||name===`terrain stalker (${t})`;
  }));
}
function stalkerTile(tile:GridTile|undefined,choice:StalkerTerrain):boolean {
  return !!tile && (tile.terrain==='difficult'||tile.terrain==='greater_difficult') && (tile.stalkerTerrain===choice || (!tile.stalkerTerrain && new RegExp(`\\b${choice}\\b`,'i').test(tile.label??'')));
}
/** A single adjacent Sneak step in matching explicitly identified terrain. */
export function terrainStalkerSneak(actor:Combatant,destination:{x:number;y:number;zFt:number},tiles:Map<string,GridTile>,others:Combatant[]):boolean {
  if (Math.max(Math.abs(destination.x-actor.x),Math.abs(destination.y-actor.y))!==1 || destination.zFt!==actor.zFt) return false;
  const start=tiles.get(`${actor.x},${actor.y}`),end=tiles.get(`${destination.x},${destination.y}`);
  if(!terrainStalkerChoices(actor).some(t=>stalkerTile(start,t)&&stalkerTile(end,t)))return false;
  const foes=others.filter(c=>c.id!==actor.id&&!c.defeated&&c.side!==actor.side);
  return foes.every(f=>{
    if(detectionFor(actor.conditions,f.id)!=='undetected')return false;
    // A conservative 2D bound includes every point of the adjacent path.
    const dx=Math.max(0,Math.min(actor.x,destination.x)-f.x,f.x-Math.max(actor.x,destination.x));
    const dy=Math.max(0,Math.min(actor.y,destination.y)-f.y,f.y-Math.max(actor.y,destination.y));
    return Math.hypot(dx,dy)*5>10;
  });
}
