import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {DmModeProvider} from './lib/dmMode';
import './index.css';

registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(
  <DmModeProvider>
    <App />
  </DmModeProvider>
);
