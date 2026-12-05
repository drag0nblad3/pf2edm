


// External art agents place requested transparent PNGs at this exact filename.
// Vite bundles the files and provides a versioned URL on every new deployment.
const requestedTokenAssets: Record<string, string> = (() => {
  try {
    // Keep the direct Vite macro call: the bundler replaces it with the asset map.
    return import.meta.glob('../assets/images/requested/*.png', {
      eager: true, query: '?url', import: 'default',
    }) as Record<string, string>;
  } catch (error) {
    // Bun/Node regression tests import combat modules without Vite's transform.
    if (typeof import.meta.glob === 'function') throw error;
    return {};
  }
})();

export function resolveRequestedTokenAsset(requestId?: string): string | undefined {
  if (!requestId || !/^[a-z0-9-]+$/i.test(requestId)) return undefined;
  return requestedTokenAssets[`../assets/images/requested/${requestId}.png`];
}

