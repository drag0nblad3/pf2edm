import type { Combatant } from '../types/pf2e';

export function crawlDistance(actor: Pick<Combatant,'speedFt'|'skillRanks'|'feats'|'conditions'>): number {
  const speed = Math.max(5, actor.speedFt - (actor.conditions.some(c=>c.name==='Encumbered')?10:0));
  const rank = actor.skillRanks?.acrobatics ?? 0;
  const nimble = rank >= 4 && (actor.feats ?? []).some(f=>f.name.trim().toLowerCase()==='nimble crawl');
  return nimble ? Math.max(5,Math.floor((rank>=6?speed:speed/2)/5)*5) : 5;
}
export function movementAllowedWhileProne(prone: boolean, mode: string): boolean {
  return prone ? mode==='crawl' : mode!=='crawl';
}
