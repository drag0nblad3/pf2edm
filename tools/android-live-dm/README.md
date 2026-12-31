# Wayfinder Chronicle Live — Android proof of concept

This is an **experimental native host** for the existing web application, not a replacement for GitHub Pages. It runs bundled assets at a local HTTPS WebView origin with the existing `VITE_LIVE_DM=1` flag. The ordinary PWA build still omits live AI. It has its own Android package ID, storage and saves. It does not access the user's browser or PWA storage.

## Build explicitly

Prerequisites: the repository's locked Bun dependencies, JDK 17, Gradle 8.11.1, Android SDK 35, build tools 35.0.0. From the repository root:

```sh
bun install --frozen-lockfile
tools/android-live-dm/build-web.sh
gradle -p tools/android-live-dm :app:assembleDebug
```

Local debug APK: `tools/android-live-dm/app/build/outputs/apk/debug/app-debug.apk`. Or manually dispatch the existing **Build installable web app** workflow with target `android-live`. It builds a consistently signed release APK (`wayfinder-chronicle-live-android-release`) using the repository's GitHub Actions secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) and monotonic `versionCode`, uploads an APK artifact only, and does not deploy Pages. The default `pwa` target is unchanged. No native package is built by ordinary CI.

Local debug-signed builds are for testing on a spare save only because debug keys differ across machines. Release-signed CI builds share a stable signing key so newer APKs can install as in-place updates without wiping app-local saves; backup export through Android's document picker and a real-device migration test remain recommended before moving an existing campaign to the APK. Native import uses the standard Android file picker; use a copy of a PWA backup for testing.

## Connection

- In the Live DM screen select **Continue with ChatGPT**. Android opens a browser-owned Custom Tab when available (otherwise the system browser); authorize plan usage and return to the app when the callback page appears. If the local callback fails to load, copy the entire address from your browser, return to the **same pending sign-in**, and choose **Callback page failed**. Paste only into the native recovery dialog, not a chat. The address is validated against the original loopback port, path and state and exchanged locally using the same PKCE verifier. If the attempt expired or the app restarted, cancel and start again.
- The app follows the [open-source sign-in documentation](https://developers.openai.com/siwc/token-sharing-open-source/sign-in), [account/session contract](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions) and [model/streaming contract](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference). Each installation has an independent opaque ID; each registration has its own cached issued client and verified account identity. Authorization code + PKCE, state, nonce and signed ID token are validated before storage.
- If consent was granted but the earlier authorization callback was lost, **Recover an earlier registration** accepts only the previously issued `oaiapp_…` client ID on the same installation. It sends a fresh authorization request using that client ID and the existing host ID, without repeating dynamic registration. The old authorization code is not used. This still requires a valid new callback, token exchange, verified identity and granted plan scopes; only then is the account saved.
- Account credentials are encrypted with Android Keystore, atomically stored in app-private no-backup storage and never passed into the WebView. Sign-out attempts session revocation and reports when remote verification fails. No API key, shared account credentials, backend or unofficial ChatGPT endpoint.
- Select one of the account's actual visible models. The same selection serves narrative and optional memory-picking requests in this initial implementation; no hard-coded model names or automatic provider fallback.
- Native inference sends the current engine-owned turns to Responses with ephemeral history and streaming. Only a terminal successful response can be parsed as a completed DM turn. Cancellation and incomplete/error replies leave the pending turn available for retry. No change to combat, gated secrets, check rolls, interpreted ability payment, or reward authority.
- The browser version still uses Claude artifacts and does not get the native bridge. The app does not read ChatGPT conversations or project memories.

## Connection diagnostics (no credentials in the report)

Open the connection diagnostics panel and select **Start local diagnostic session (no login)** to run the loopback tests independently of registration. Stop it before attempting authorization. While diagnostics or authorization is pending, it displays the actual listening address and port, safe redirect target (without parameters), native TCP/HTTP round trip, and separate OAuth callback/rejection counts. Run these independent checks:

1. **Run callback validation tests** — exercises the real native validator with synthetic state/code and correct/wrong port, IPv4/IPv6, host, path, scheme, issuer, duplicate parameters and denial. No OAuth exchange.
2. **Test OpenAI HTTPS (no login)** — checks native DNS/TLS, discovery endpoints and public keys; no credentials or inference usage.
3. **Direct local browser test** — navigates to the health endpoint, not the OAuth endpoint.
4. **Local HTTP redirect test** — listener returns a real HTTP 302 to a harmless loopback health path.
5. **HTTPS page navigation tests** — build/deploy the ordinary Pages target first. The public diagnostic page uses only the port in a URL fragment (never a code or token) and tests a normal link, JavaScript navigation, GET form, and optional background fetch. Return to the app after each navigation to inspect the distinct counters.
6. **HTTPS automatic redirect test** — the public page automatically navigates to loopback via browser JavaScript. This is not an internet-origin HTTP 302; static hosting cannot emit one to a dynamic local port.
7. Reattempt real authorization, observe OAuth callbacks and HTTP status of token exchange and signing keys; after authorization observe model catalog and refresh status.
8. Select a model; open its settings and select **Test model (uses ChatGPT plan)**. Only sends a fixed short prompt; no campaign data or campaign mutation; requires explicit action and consumes plan usage.

With the listener running, direct success plus HTTPS navigation failure isolates browser behavior; successful HTTPS navigation plus no OAuth callbacks isolates the actual provider redirect/consent transaction. A background fetch can be blocked independently of navigation. No CORS is enabled, and none of these tests exposes the listener to the internet. Diagnostic test requests cannot satisfy or consume the active OAuth callback. Use screenshots of these counts rather than actual callback URLs.

## Device acceptance checklist (not yet certified)

1. Install debug APK on a supported Android device with a current System WebView. Open a live campaign and sign in with an eligible ChatGPT plan. Test consent allowed, denied, cancelled, and reconnect; verify the account/model list. With a browser that supports Custom Tabs and another default browser, test loopback success, failed-page local recovery, stale/wrong-state and wrong-port rejection, timeout, and cancellation.
2. Choose a model; send dialogue and check requests. Resolve a check, then a fight. Confirm the engine owns all outcomes, and that partial/cancelled responses cannot change campaign state.
3. Restart app; reconnect/select model if necessary and resume the same campaign. Check token refresh at expiry, sign out, reauthorize using the same registration, add a different account and switch back.
4. Test a lost connection, declined plan permission, usage limit and unavailable model. Verify no attempt to bill a separate API account.
5. Import a copied PWA backup; test device backup export and stable APK update/signing before real campaign migration. Verify ordinary campaigns play with airplane mode enabled.
6. Confirm the ordinary Pages artifact has no live-DM code and no credential paths in its saves.

Native Gradle compilation and live authorization require Android tooling and a consenting user; the mocked TypeScript bridge contract is not evidence that the provider or device has passed.

In diagnostics-only mode, **Synthetic callback URL test** also opens the actual local callback path with dummy values; it must increment `synthetic-callback-path` without completing OAuth, issuing a token or sending a request to OpenAI.

### Foreground, port and browser comparison

The default connection method now uses a temporary non-exported Android foreground service, IPv4 loopback port 1455, and the full external browser. The service posts a return-to-game notification (on Android 13+ it may appear only in the active-apps panel unless notifications are permitted); it is started before browser launch and ends after cancel, timeout, listener failure or completion of the authorization exchange. No credentials are stored in the service or its intent. The service protects the existing app process while the browser is visible; force-stopping the app or OS destruction of the activity still cancels the attempt. Android 14+ uses the declared special-use foreground service type; Play distribution would require review of that declared use case.

In **Connection diagnostics**, the three switches apply independently to the next diagnostic-only or authorization attempt. If port 1455 is occupied, no silent fallback occurs: stop the old session or uncheck the fixed port option. If Android rejects foreground service startup, the error is displayed and the user can uncheck it for comparison. Listener check count and longest interval help identify background suspension (socket handling can also lengthen intervals). Observe the count before launching an external browser and after returning.

Device acceptance: confirm the notification while authorizing, fixed address 127.0.0.1:1455, external browser package/resolver, and continuing listener check count; exercise no-login probes, cancel/timeout, start again on the same port, then try real consent. Repeat with each switch off individually if needed. No additional permanent connection or network exposure is created.

### Model catalog after successful sign-in

If a connected account is shown but no models are available, **Retry model list (no sign-in)** reuses the saved account and requests the model catalog again without opening OAuth. Diagnostics distinguish saved authorization, request, HTTP status, parsing, raw/visible model counts, safe error category, attempt count and elapsed time. The public HTTPS test additionally checks the API hostname without credentials (401/403 demonstrates HTTP reachability, not authorization). Do not sign out just to retry the catalog. Only eligible models in the documented account-specific catalog are admitted; a regular API-key-style catalog is not treated as proof of subscription access.
