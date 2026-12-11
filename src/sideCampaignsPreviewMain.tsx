import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SideCampaignsStudio } from './components/sideCampaigns/SideCampaignsStudio';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SideCampaignsStudio />
  </StrictMode>
);
