/** Written by scripts/rules-glossary.mjs and served by the plugin in vite.config.ts. */
declare module 'virtual:rules-glossary' {
  const data: import('./src/lib/rulesGlossary').GlossaryData;
  export default data;
}
