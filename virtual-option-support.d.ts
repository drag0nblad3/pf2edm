/** Written by scripts/option-support/generate.mjs and served by the plugin in vite.config.ts. */
declare module 'virtual:option-support' {
  const data: import('./src/lib/optionSupport').SupportData;
  export default data;
}
