# Installing Wayfinder Chronicle

Wayfinder Chronicle is a Progressive Web App (PWA). The static PWA runs on GitHub Pages without an application server or AI credentials. Optionally deploy Express to enable the Pathbuilder ID proxy.

## Production build

Use Bun with the checked-in lockfile:

```sh
bun install --frozen-lockfile
bun run lint
bun run build
NODE_ENV=production PORT=3000 bun run start
```

If using the optional server, host it behind HTTPS. Static hosting does not provide the Pathbuilder ID proxy; pasted or uploaded Pathbuilder JSON works without it.

The **Build installable web app** GitHub Actions workflow type-checks, builds and checks the PWA assets and production server. Run it explicitly using Actions → Build installable web app → Run workflow. It uploads the static build as an artifact and deploys main to GitHub Pages only on a manual run of main. Routine pushes and PRs do not package or deploy the PWA; Campaign pack isolation retains the automatic source and behavioral checks.

## Android

1. Open the deployed HTTPS app in Chrome.
2. Open the three-dot menu and choose **Install app** or **Add to Home screen**.
3. Launch Wayfinder Chronicle from the home screen.

The bundled manifest specifies standalone display and icons. The service worker caches app assets, but API calls still require connectivity. Keep the same hosting origin to preserve access to local campaign saves. A new hosting origin has separate browser storage.

For experimental AI-DM play using a ChatGPT plan, see the separate [Android native host](../tools/android-live-dm/README.md). Installing the PWA from Chrome does not create that native connection.

## Updates

Redeploy to the same HTTPS origin after changes. The service worker is registered for automatic updates. Verify the deployed app and back up important saves before upgrading.
