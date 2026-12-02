# Installing Wayfinder Chronicle

Wayfinder Chronicle is a Progressive Web App (PWA). No APK is required. Deploy the full Express application at an HTTPS origin (root path) so the Pathbuilder proxy and optional Gemini-backed features remain available.

## Production build

Use Bun with the checked-in lockfile:

```sh
bun install --frozen-lockfile
bun run lint
bun run build
NODE_ENV=production PORT=3000 bun run start
```

Host the server behind HTTPS. Configure `GEMINI_API_KEY` as a server-side secret if AI features are needed; never include it in the frontend or build artifact. AI Studio/Cloud Run can provide this environment. Static hosting alone does not provide the Express API routes.

The **Build installable web app** GitHub Actions workflow type-checks, builds and checks the PWA assets and production server. It uploads the static build as an artifact, not as a complete backend or public deployment.

## Android

1. Open the deployed HTTPS app in Chrome.
2. Open the three-dot menu and choose **Install app** or **Add to Home screen**.
3. Launch Wayfinder Chronicle from the home screen.

The bundled manifest specifies standalone display and icons. The service worker caches app assets, but API calls still require connectivity. Keep the same hosting origin to preserve access to local campaign saves. A new hosting origin has separate browser storage.

## Updates

Redeploy to the same HTTPS origin after changes. The service worker is registered for automatic updates. Verify the deployed app and back up important saves before upgrading.
