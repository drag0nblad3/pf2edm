import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {initializeCampaignStorage} from './lib/campaigns/indexedSaveStorage';
import {registerBuiltInAdventurePaths} from './data/campaigns/registerBuiltInAdventurePaths';
import {DmModeProvider} from './lib/dmMode';
import {installOptionSupport} from './lib/optionSupport';
import {repairSavedArt,setPublishedArt} from './lib/savedArt';
import './index.css';

registerBuiltInAdventurePaths();
// Campaigns must be known before saves are read.
const liveCampaigns = import.meta.env.VITE_LIVE_DM ? import('./lib/liveDm/register').then((m) => m.registerLiveCampaigns()) : undefined;
// Later entries win, so a redone .webp replaces the .jpg of the same name.
setPublishedArt([
  ...Object.values(import.meta.glob<string>('./assets/images/*.{jpg,jpeg,png}',{eager:true,query:'?url',import:'default'})),
  ...Object.values(import.meta.glob<string>('./assets/images/*.webp',{eager:true,query:'?url',import:'default'})),
]);
repairSavedArt(document);

// The live-DM build runs inside Claude, where service workers are not available.
if (import.meta.env.VITE_LIVE_DM) {
  // Nothing to register.
} else if (import.meta.env.PROD) {
  registerSW({immediate: true});
} else if ('serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) void reg.unregister();
  });
}

const root=createRoot(document.getElementById('root')!);
root.render(<p role="status">Opening campaign saves…</p>);
// The marks beside options are a guide, so the game opens without them if they fail to load. The dev server works
// them out on request, which takes a while the first time, so it does not wait.
const optionMarks=import('virtual:option-support').then(m=>installOptionSupport(m.default)).catch(error=>console.warn('Option status is unavailable.',error));
void Promise.all([initializeCampaignStorage(),liveCampaigns,import.meta.env.PROD?optionMarks:undefined]).then(()=>{
 root.render(<DmModeProvider><App /></DmModeProvider>);
}).catch(error=>{
 root.render(<main role="alert"><h1>Unable to open campaign saves</h1><p>{String(error)}</p><p>Your existing data has not been replaced. Close other game tabs and retry.</p><button onClick={()=>location.reload()}>Retry</button></main>);
});
