import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {initializeCampaignStorage} from './lib/campaigns/indexedSaveStorage';
import {DmModeProvider} from './lib/dmMode';
import './index.css';

if (import.meta.env.PROD) {
  registerSW({immediate: true});
} else if ('serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) void reg.unregister();
  });
}

const root=createRoot(document.getElementById('root')!);
root.render(<p role="status">Opening campaign saves…</p>);
void initializeCampaignStorage().then(()=>{
 root.render(<DmModeProvider><App /></DmModeProvider>);
}).catch(error=>{
 root.render(<main role="alert"><h1>Unable to open campaign saves</h1><p>{String(error)}</p><p>Your existing data has not been replaced. Close other game tabs and retry.</p><button onClick={()=>location.reload()}>Retry</button></main>);
});
