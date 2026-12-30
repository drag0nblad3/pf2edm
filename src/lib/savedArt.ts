/**
 * Saved games keep the published address of a creature's picture, such as
 * /assets/token_orc_brute_1796266462310-Ab12Cd34.jpg. When the picture is redone
 * that address is gone, so it is looked up again by the picture's own name.
 * A Claude artifact saves full web addresses, which stop working when it is published again.
 */
let current: ReadonlyMap<string, string> = new Map();

const pictureName = (url: string) => /([^/?#]+?)(?:-[\w-]{8})?\.(?:jpe?g|png|webp)(?:[?#].*)?$/.exec(url)?.[1];

/** Tells the lookup where each picture is published now. */
export function setPublishedArt(urls: Iterable<string>) {
  current = new Map([...urls].flatMap(url => { const name = pictureName(url); return name ? [[name, url] as const] : []; }));
}

/** Where the picture is now, or the address unchanged when nothing newer is known. */
export function currentArtUrl<T extends string | undefined>(url: T): T {
  if (!url || url.startsWith('data:') || !current.size) return url;
  const name = pictureName(url);
  return ((name && current.get(name)) ?? url) as T;
}

/** Repairs any picture on the page that fails to load from an old address. */
export function repairSavedArt(page: Document) {
  page.addEventListener('error', event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    const from = image.getAttribute('src') ?? '', to = currentArtUrl(from);
    if (to !== from) image.src = to;
  }, true);
}
