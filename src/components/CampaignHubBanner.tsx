import { AUTHORED_CAMPAIGN_DEFINITIONS, STARSTONE_CAMPAIGN_ID } from '../data/campaigns/definitions';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpCircle,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Download,
  FileJson,
  HardDriveUpload,
  Map,
  Pencil,
  Play,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wand2,
} from 'lucide-react';
import { ASSET_IMAGES, NPC_PORTRAITS } from '../data/initialCampaign';
import type { CampaignHubViewContext } from './CampaignHub';

export function CampaignHubBanner({context}: {context:CampaignHubViewContext}) {
  const { campaign, quickRestoreError, quickRestoreNotice, campaignLibrary, openNewPlaythrough, handleQuickRestoreBackup } = context;
  return (<>
      {/* Compact Editorial Banner */}
      <section className="relative rounded-xl overflow-hidden border border-white/10 bg-[#1A1F2B]">
        <div className="h-28 md:h-36 w-full relative">
          <img
            src={ASSET_IMAGES.grandLodgeHero}
            alt="Grand Lodge of Absalom"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#11141B] via-[#11141B]/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#11141B]/90 via-[#11141B]/35 to-transparent" />
          <div className="absolute inset-x-4 bottom-3 md:inset-x-5 md:bottom-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
            <div className="space-y-0.5 max-w-2xl">
              <div className="text-[11px] uppercase tracking-widest text-[#E5B85C] font-semibold">
                {campaign.lodgeName} · Pathfinder 2e Remastered
              </div>
              <h1 className="font-display text-xl md:text-3xl font-bold text-[#F3F4F6] tracking-tight">
                {campaign.campaignTitle}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openNewPlaythrough(campaignLibrary.find(g => g.authored && g.saves.some(slot => slot.id === campaign.id))?.definitionId ?? STARSTONE_CAMPAIGN_ID)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Playthrough</span>
              </button>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md bg-[#11141B]/85 hover:bg-[#11141B] border border-white/20 text-[#F3F4F6] text-xs font-medium whitespace-nowrap cursor-pointer">
                <HardDriveUpload className="w-3.5 h-3.5 text-[#D4A24C]" />
                <span>Load Backup</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleQuickRestoreBackup}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </section>

      {quickRestoreNotice && (
        <div className="rounded-lg bg-[#62C38E]/10 border border-[#62C38E]/35 px-3.5 py-2 text-xs text-[#62C38E]">
          {quickRestoreNotice}
        </div>
      )}
      {quickRestoreError && (
        <div className="rounded-lg bg-[#E26A66]/10 border border-[#E26A66]/35 px-3.5 py-2 text-xs text-[#E26A66]">
          {quickRestoreError}
        </div>
      )}
  </>);
}
