// Keep the original mechanical fields independently of the engine's supported projection.
// Do not copy actor lore, image paths or private notes into the open rules snapshot.
export function sourceRecord(d, { creature = false } = {}) {
 const system = structuredClone(d.system ?? {});
 if (creature && system.details) {
  for (const key of ['publicNotes','privateNotes','blurb','description','biography']) delete system.details[key];
 }
 const record = { id: d._id, name: d.name, type: d.type, system };
 if (Array.isArray(d.items)) record.items = d.items.map(item => sourceRecord(item));
 return record;
}
export function retainPrinting(existing, incoming) {
 if (!existing) return incoming;
 const preferred = incoming.rm && !existing.rm ? incoming : existing;
 const other = preferred === incoming ? existing : incoming;
 const { alternatePrintings, ...printing } = other;
 return { ...preferred, alternatePrintings: [...(preferred.alternatePrintings ?? []), printing, ...(alternatePrintings ?? [])] };
}
