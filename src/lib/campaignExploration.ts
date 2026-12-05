import type { SqueezeProgress } from './rules/exploration/squeeze';
import type { CharacterSheet, ExplorationHotspot, ExplorationScene } from '../types/pf2e';
export const normalizeLore = (name: string) => name.trim().toLowerCase().replace(/\s+lore$/, '').replace(/^lore[: ]+/, '');
export type ExplorationCheck = { actor: CharacterSheet; label: string; modifier: number; dc: number };
/** The Ranger feat permits Diplomacy with animals, not arbitrary animal
 * control, hostile-combat pacification, or advanced conversation. */
export function hasRangerAnimalEmpathy(actor:CharacterSheet):boolean{
 return actor.className?.trim().toLowerCase()==='ranger'&&actor.level>=2&&
  actor.feats?.some(f=>f.category==='Class'&&f.level<=actor.level&&/^animal empathy(?: \(ranger\))?$/i.test(f.name.trim()))===true;
}
export function resolveExplorationCheck(hotspot: ExplorationHotspot, party: CharacterSheet[], selectedPcId: string): ExplorationCheck | undefined {
  const actors = selectedPcId === 'auto' ? party : party.filter(pc => pc.id === selectedPcId);
  const checks: ExplorationCheck[] = [];
  for (const actor of actors) {
    if(hotspot.animalEmpathy){
      const context=hotspot.animalEmpathy;
      if(hasRangerAnimalEmpathy(actor)&&hotspot.skill==='diplomacy'&&Number.isFinite(hotspot.dc)&&hotspot.dc!>0&&
        Number.isFinite(context.minutes)&&context.minutes>=1&&['make-impression','simple-request'].includes(context.action))
        checks.push({actor,label:'Diplomacy · Animal Empathy',modifier:actor.skills?.diplomacy?.modifier??0,dc:hotspot.dc!});
      continue; // Lore and unqualified Diplomacy cannot bypass the permission.
    }
    if (hotspot.skill && hotspot.dc !== undefined) checks.push({ actor, label: hotspot.skill, modifier: actor.skills?.[hotspot.skill]?.modifier ?? 0, dc: hotspot.dc });
    if (hotspot.alternateLore) for (const lore of actor.lores ?? []) {
      if (lore.profRank > 0 && hotspot.alternateLore.names.some(name => normalizeLore(name) === normalizeLore(lore.name))) checks.push({ actor, label: lore.name.toLowerCase().endsWith('lore') ? lore.name : lore.name + ' Lore', modifier: lore.modifier, dc: hotspot.alternateLore.dc });
    }
  }
  return checks.sort((a,b) => (b.modifier-b.dc)-(a.modifier-a.dc))[0];
}
export const APPROACH_UNAVAILABLE = 'Unavailable: the party already committed to another approach.';
export function hotspotAttempted(results: Record<string,string>, id: string) { return Boolean(results[id] && results[id] !== APPROACH_UNAVAILABLE); }
export function explorationLock(scene: ExplorationScene, results: Record<string,string>, squeezeProgress:Record<string,SqueezeProgress>={}) {
  if(scene.hotspots.some(h=>squeezeProgress[h.id]?.stuck))return 'Free the stuck Pathfinder before leaving this scene.';
  const resolved = scene.hotspots.filter(h => hotspotAttempted(results,h.id)).length;
  const missingGroups = (scene.requiredAttemptGroups ?? []).filter(group => !scene.hotspots.some(h => h.exclusiveGroup === group && hotspotAttempted(results,h.id)));
  if (missingGroups.length || resolved < (scene.minHotspotsRequired ?? 0)) return scene.minHotspotsHint ?? 'Complete the required investigations before continuing.';
  return null;
}
export function commitHotspotResult(scene: ExplorationScene, results: Record<string,string>, hotspot: ExplorationHotspot, result: string) {
  const next = {...results,[hotspot.id]:result};
  if (hotspot.exclusiveGroup) for (const other of scene.hotspots) if (other.id !== hotspot.id && other.exclusiveGroup === hotspot.exclusiveGroup && !next[other.id]) next[other.id] = APPROACH_UNAVAILABLE;
  return next;
}
