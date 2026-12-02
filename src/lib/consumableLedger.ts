import type { ConsumableItem } from '../types/pf2e';

// Keep the persisted string[] format backward compatible. New events carry a
// stable stack ID and a display name, older saves carry just the name.
const prefix = 'item-use:';
export function consumableUseToken(item: Pick<ConsumableItem,'id'|'name'>): string {
  return prefix + JSON.stringify([item.id,item.name]);
}
export function decodeConsumableUse(value: string): {id:string;name:string}|undefined {
  if (!value.startsWith(prefix)) return;
  try {
    const parts: unknown = JSON.parse(value.slice(prefix.length));
    if (Array.isArray(parts) && parts.length === 2 && parts.every(p=>typeof p==='string')) return {id:parts[0],name:parts[1]};
  } catch { /* legacy/malformed value */ }
}
export function consumableUseName(value: string): string { return decodeConsumableUse(value)?.name ?? value; }
export function mayHaveUsedConsumable(item: Pick<ConsumableItem,'id'|'name'>, events: readonly string[]): boolean {
  return events.some(event => {
    const use = decodeConsumableUse(event);
    return use ? use.id === item.id : event === item.name;
  });
}
// Exact stack events are reserved first; only legacy events may match by name.
// Never consume a different same-name stack when an identified stack is absent.
export function applyConsumableUses(items: readonly ConsumableItem[], events: readonly string[]): ConsumableItem[] {
  const byId = new Map<string,number>(), byName = new Map<string,number>();
  for (const event of events) {
    const use = decodeConsumableUse(event);
    const counts = use ? byId : byName, key = use?.id ?? event;
    counts.set(key,(counts.get(key)??0)+1);
  }
  const seen = new Set<string>();
  const reserved = items.filter(item => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);return true;
  }).map(item => {
    const already = Math.max(0,Math.min(item.quantity,item.usedThisSession??0));
    const count = Math.min(Math.max(0,item.quantity-already),byId.get(item.id)??0);
    return {...item,usedThisSession:already+count};
  });
  return reserved.map(item => {
    const count = Math.min(Math.max(0,item.quantity-item.usedThisSession),byName.get(item.name)??0);
    byName.set(item.name,(byName.get(item.name)??0)-count);
    return {...item,usedThisSession:item.usedThisSession+count};
  });
}
export function settleConsumableUses(items: readonly ConsumableItem[], events: readonly string[]): ConsumableItem[] {
  return applyConsumableUses(items,events).map(item=>({...item,quantity:item.quantity-item.usedThisSession,usedThisSession:0})).filter(item=>item.quantity>0);
}
