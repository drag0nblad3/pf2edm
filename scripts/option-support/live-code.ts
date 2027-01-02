/** Finds the options the shipped app's own code acts on. The input is the app bundled from src/main.tsx with dead
 * code removed, so a helper that only a test or a report calls is not evidence. */
export interface LiveCode {
  /** True when live rules or interface code names this source ID or this exact option name. */
  has(sourceId: string | undefined, name?: string): boolean;
  /** True when a live table has a row under this unquoted word, such as `braggart: {`. */
  keyed(word: string): boolean;
  /** True when live heritage code looks for this word inside the heritage's name. */
  heritageWord(word: string): boolean;
}

/** Catalogues, search filters and name tables. Naming an option here lists it; it does not play it. */
const LISTING_ONLY = [
  /^src\/data\/(?!archetypes\/)/,
  /\.json$/,
  /^src\/lib\/compendium\/featFiltering\.ts$/,
  /^src\/lib\/publishedFeatChoices\.ts$/,
  /^src\/lib\/pf2eRulesCompendium\.ts$/,
  /^src\/lib\/iconicLevelPlans\.ts$/,
  /^src\/lib\/classDefaultCharacters\.ts$/,
  /^src\/lib\/(?:pc|companion)Sprite/,
  /^src\/lib\/merchantStock\.ts$/,
  /^src\/lib\/sideCampaign/,
  /^src\/lib\/rules\/spellcasting\/wizardTheses\.ts$/,
  /^src\/components\/CharacterBuilderClassStep\.tsx$/,
];

/** This table gives an ancestry feat its innate spells: naming one shows that the feat works, not that the spell does. */
const GRANTS_SPELLS = /^src\/lib\/ancestryFeatMagic\.ts$/;

/** Data tables whose rows are effects the engine applies, unlike the catalogs beside them. */
const EFFECT_TABLES =
  /^src\/data\/(?:characterBuilder\/(?:heritagePassives|ancestryNaturalStrikes)|compendium\/(?:ancestry-fixed-(?:lore-grants|strikes)|heritage-sheet-reference|primitive-(?:feat|spell)-actions|reviewed-formula-grants|runtime-[a-z-]*(?:rules|grants)))\.json$/;

const plain = (text: string) => text.replace(/’/g, "'").trim().toLowerCase();

/** esbuild prints `// path` before each module it keeps. */
export function splitModules(bundle: string): Map<string, string> {
  const modules = new Map<string, string[]>();
  let lines: string[] | undefined;
  for (const line of bundle.split('\n')) {
    const path = /^\s*\/\/ ((?:src|scripts|node_modules)\/\S+)$/.exec(line)?.[1];
    if (path) modules.set(path, (lines = modules.get(path) ?? []));
    else lines?.push(line);
  }
  return new Map([...modules].map(([path, text]) => [path, text.join('\n')]));
}

export function liveCode(bundles: readonly string[]): LiveCode {
  const modules = bundles.flatMap((bundle) => [...splitModules(bundle)]);
  const code = modules
    .filter(([path]) => path.startsWith('src/') && !LISTING_ONLY.some((skip) => skip.test(path)))
    .map(([path, text]) => (GRANTS_SPELLS.test(path) ? text.replace(/\bspell(?:Id)?: "(?:[^"\\]|\\.)+"/g, '') : text));
  const members = new Set(code.flatMap((text) => [...text.matchAll(/\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1])));
  const named = new Set<string>();
  for (const text of code)
    for (const line of text.split('\n')) {
      // A row `key: { id: "feats:…", … }` of a keyed table counts only when something reads `.key`.
      const key = /^\s*([A-Za-z_$][\w$]*): (?:\{ id: )?"[a-z-]+:[A-Za-z0-9]{16}"/.exec(line)?.[1];
      if (key && !members.has(key)) continue;
      for (const m of line.matchAll(/"((?:[^"\\]|\\.)+)"|'((?:[^'\\]|\\.)+)'|`([^`$]+)`/g))
        // `heritages:…/rule:1` binds one rule of that source.
        named.add(plain((m[1] ?? m[2] ?? m[3]).replace(/\\(.)/g, '$1')).replace(/\/rule:-?\d+$/, ''));
      // A name can also be tested as a pattern: /cantrip connection/i.
      for (const [, words] of line.matchAll(/\/([A-Za-z][A-Za-z' ]{4,}[a-z])\/i?[.,)]/g)) named.add(plain(words));
    }
  for (const [path, text] of modules)
    if (EFFECT_TABLES.test(path)) for (const [id] of text.matchAll(/\b[a-z-]+:[A-Za-z0-9]{16}\b/g)) named.add(plain(id));
  const keys = new Set(code.flatMap((text) => [...text.matchAll(/(?<=[{,\s])([a-z]\w*): \{/g)].map((m) => m[1])));
  const heritageWords = new Set(code.flatMap((text) => [...text.matchAll(/heritage\w*(?:\?\.toLowerCase\(\))?\??\.includes\("([a-z]+)"\)/gi)].map((m) => m[1])));
  return {
    has: (sourceId, name) => (!!sourceId && named.has(plain(sourceId))) || (!!name && named.has(plain(name))),
    keyed: (word) => keys.has(plain(word)),
    heritageWord: (word) => heritageWords.has(plain(word)),
  };
}
