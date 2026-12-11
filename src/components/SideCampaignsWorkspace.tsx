import React from 'react';
import { SideCampaignsStudio } from './sideCampaigns/SideCampaignsStudio';

/**
 * Standalone entry component for the three side-campaign visual prototypes.
 * Intentionally unhooked from App.tsx, TopBar.tsx, and src/data/campaigns/definitions.ts.
 */
export const SideCampaignsWorkspace: React.FC = () => <SideCampaignsStudio />;

export default SideCampaignsWorkspace;
