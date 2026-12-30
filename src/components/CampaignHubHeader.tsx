import { useState } from 'react';
import { ChevronDown, HardDriveUpload } from 'lucide-react';
import { ASSET_IMAGES } from '../data/initialCampaign';
import { formatGpAmount } from '../lib/campaignEngine';
import { resolveAdventurePathTheme } from '../lib/campaigns/apFramework/registry';
import { CampaignHubLibrary, NewPlaythroughSheet } from './CampaignHubLibrary';
import { DeviceBackup, type DeviceBackupControls } from './DeviceBackup';
import { ResolvedArtImg } from './ResolvedArtImg';
import { Sheet } from './Sheet';
import type { CampaignHubViewContext } from './CampaignHub';

/** Which playthrough is loaded. Tapping it opens every other one, new playthroughs and the backups. */
export function CampaignHubHeader({ context, backup }: { context: CampaignHubViewContext; backup: DeviceBackupControls }) {
  const { campaign, allCampaigns, treasuryGp, quickRestoreError, quickRestoreNotice, handleQuickRestoreBackup } = context;
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
    context.setShowNewSlotCreator(false);
  };
  const library: CampaignHubViewContext = {
    ...context,
    onSelectCampaignSlot: (id) => { context.onSelectCampaignSlot(id); close(); },
    handleCreateSlotSubmit: () => { context.handleCreateSlotSubmit(); close(); },
  };
  const bannerUrl =
    resolveAdventurePathTheme(campaign.campaignDefinitionId)?.bannerImageUrl ??
    ASSET_IMAGES.grandLodgeHero;
  return (<>
    <header className="relative rounded-xl overflow-hidden border border-white/10 bg-[#1A1F2B]">
      <ResolvedArtImg src={bannerUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-55" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#11141B]/95 via-[#11141B]/65 to-[#11141B]/25" />
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="relative w-full min-h-[64px] md:min-h-[92px] px-3 md:px-5 py-2 flex items-center justify-between gap-3 text-left cursor-pointer">
        <span className="min-w-0">
          <span className="block truncate text-[11px] text-[#E5B85C] font-semibold">{campaign.campaignTitle}</span>
          <span role="heading" aria-level={1} className="block truncate font-display text-lg md:text-2xl font-bold leading-tight text-[#F3F4F6]">{campaign.partyName || campaign.campaignTitle}</span>
          <span className="block truncate text-[11px] text-[#D1D5DB] tabular-nums">
            {formatGpAmount(treasuryGp)} · {campaign.completedSessions.length} {campaign.completedSessions.length === 1 ? 'chronicle' : 'chronicles'} · {campaign.arcTitle}
          </span>
        </span>
        <span className="shrink-0 inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-md border border-white/20 bg-[#11141B]/80 text-xs font-semibold text-[#F3F4F6]">
          Switch<ChevronDown className="w-4 h-4 text-[#E5B85C]" />
        </span>
      </button>
    </header>
    {open && !context.showNewSlotCreator && (
      <Sheet wide title={`Playthroughs (${allCampaigns.length})`} onClose={close}>
        {quickRestoreNotice && <p role="status" className="rounded-lg bg-[#62C38E]/10 border border-[#62C38E]/35 px-3 py-2 text-xs text-[#62C38E]">{quickRestoreNotice}</p>}
        {quickRestoreError && <p role="alert" className="rounded-lg bg-[#E26A66]/10 border border-[#E26A66]/35 px-3 py-2 text-xs text-[#E26A66]">{quickRestoreError}</p>}
        <CampaignHubLibrary context={library} />
        <section className="space-y-2 pt-1 border-t border-white/10">
          <h3 className="font-display text-sm font-bold text-[#F3F4F6]">Backups</h3>
          <DeviceBackup backup={backup} />
          <label className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#F3F4F6] cursor-pointer">
            <HardDriveUpload className="w-4 h-4 text-[#D4A24C]" />Load one campaign's backup
            <input type="file" accept=".json,application/json" onChange={handleQuickRestoreBackup} className="hidden" />
          </label>
        </section>
      </Sheet>
    )}
    {open && <NewPlaythroughSheet context={library} />}
  </>);
}
