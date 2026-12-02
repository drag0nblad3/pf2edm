# External art and Pathbuilder workflow

## Character combat tokens

In Roster → Token & Portrait Studio, select Request New Token Art. The request is saved with the character. It can be cancelled until fulfilled. Existing art stays visible while waiting. Uploading or linking an image cancels the outstanding request.

Export Party (Markdown or JSON) or the next-session handoff. Pending requests from the entire roster are included, even reserve agents. Give the export to an external art agent such as Gemini in a repository-capable coding session. It should generate the requested full-body transparent PNGs at the exact outputPath values in the export, commit only the images, and redeploy the app. No Gemini API call is made by this token workflow.

Each request has its own durable identifier. Vite discovers the exact PNG in src/assets/images/requested/ and bundles it. On next app launch the saved character uses the new image. Completed requests no longer appear in exports. Do not delete old requested images while saves might refer to them. A regular Gemini chat without repository access can provide the PNG for manual upload instead.

## Pathbuilder

Use Menu → Export Character → Export JSON. Depending on platform, Pathbuilder supplies an ID/link instead of a local file. Open its JSON link, copy the complete JSON or save it as a .json file, then paste or upload into Wayfinder. No server or Gemini is needed for that import. The same route works for updates and uses the existing before/after preview.

ID import first attempts a direct browser fetch and then the optional same-origin server proxy. Direct fetching depends on Pathbuilder's cross-origin response headers and service availability. No third-party public CORS proxy is used.

The parser retains the original raw build and source level in pathbuilderBlueprint for later level scaling. The party JSON includes full character sheets and their blueprints; it is not a Pathbuilder-compatible reverse export, nor a full campaign backup. The Markdown handoff is a session-writing and manual synchronization aid, not a complete save. Review the import report for unrecognized mechanics; custom packs and game-specific state may not round-trip. Exporting a fresh higher-level build and updating the existing character is recommended.

## Remaining backend

The optional Gemini rules-resolver endpoint and the optional Pathbuilder ID proxy are still present. This change removes the live portrait generation endpoint only. Static deployment remains a separate task.
