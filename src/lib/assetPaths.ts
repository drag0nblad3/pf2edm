// Resolve historical built-in art paths on root hosting or GitHub Pages. External
// URLs and uploaded data URLs are preserved. No filename guessing outside the known assets.
const images = import.meta.glob('../assets/images/**/*.{png,jpg,jpeg,webp,gif,svg}', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>;
const currentUrls = new Set(Object.values(images));
const byRelative = new Map(Object.entries(images).map(([path,url]) => [path.slice('../assets/images/'.length),url]));
const byBasename = new Map<string,string>();
const ambiguous = new Set<string>();
for (const [path,url] of byRelative) {
  const name = path.split('/').pop()!;
  if (byBasename.has(name)) ambiguous.add(name);
  else byBasename.set(name,url);
}
for (const name of ambiguous) byBasename.delete(name);

export function rebaseLocalAsset(value: string): string {
  if (currentUrls.has(value)) return value;
  const raw = value.match(/^\/(?:pf2edm\/)?src\/assets\/images\/(.+)$/);
  if (raw) return byRelative.get(raw[1]) ?? value;
  const bundled = value.match(/^\/(?:pf2edm\/)?assets\/([^/]+)$/);
  if (bundled) {
    const name = bundled[1];
    const original = name.replace(/-[A-Za-z0-9_-]{8}(?=\.[^.]+$)/,'');
    return byBasename.get(name) ?? byBasename.get(original) ?? value;
  }
  return value;
}
export function rebaseSavedAssets<T>(value: T): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return rebaseLocalAsset(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k,item])=>[k,walk(item)]));
    return v;
  };
  return walk(value) as T;
}
