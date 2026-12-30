import React from 'react';
import { Beer, Compass, Home, Users, ScrollText, Swords, Plus, Eye, EyeOff } from 'lucide-react';
import { useDmMode } from '../lib/dmMode';
import { PWAInstallButton } from './PWAInstallButton';

export type AppView = 'lodge' | 'roster' | 'session' | 'arena' | 'tavern';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  hasActiveSession: boolean;
  activeSlotName?: string;
  hideMobileBottomNav?: boolean;
  onOpenImport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  hasActiveSession,
  activeSlotName,
  hideMobileBottomNav = false,
  onOpenImport,
}) => {
  const { dmMode, toggleDmMode } = useDmMode();
  const navItems: Array<{ id: AppView; label: string; mobileLabel: string; icon: React.ReactNode }> = [
    { id: 'lodge', label: 'Home', mobileLabel: 'Home', icon: <Home className="w-5 h-5 md:w-4 md:h-4" /> },
    { id: 'roster', label: 'Roster', mobileLabel: 'Roster', icon: <Users className="w-5 h-5 md:w-4 md:h-4" /> },
    {
      id: 'session',
      label: hasActiveSession ? 'Active Session' : 'Session',
      mobileLabel: 'Session',
      icon: <ScrollText className="w-5 h-5 md:w-4 md:h-4" />,
    },
    { id: 'arena', label: 'Arena', mobileLabel: 'Arena', icon: <Swords className="w-5 h-5 md:w-4 md:h-4" /> },
    ...(import.meta.env.VITE_LIVE_DM ? [{ id: 'tavern' as const, label: 'Live DM', mobileLabel: 'Live DM', icon: <Beer className="w-5 h-5 md:w-4 md:h-4" /> }] : []),
  ];

  return (
    <>
      {/* Slim top bar, replaced by the play bar on phones during a session or bout: 44px on mobile, 36px in landscape mobile, 56px on desktop */}
      <header className={`${hideMobileBottomNav ? 'topbar-in-play ' : ''}sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b border-white/10 bg-[#11141B]/95 backdrop-blur-md`}>
        <div className="max-w-[1440px] mx-auto px-2.5 md:px-6 h-11 md:h-14 topbar-compact-landscape flex items-center justify-between gap-3">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => onNavigate('lodge')}
            className="flex items-center gap-2 min-w-0 text-left group min-h-[36px] md:min-h-[44px] cursor-pointer"
          >
            <div className="w-7 h-7 md:w-8 md:h-8 rounded-lg bg-[#D4A24C]/15 border border-[#D4A24C]/40 flex items-center justify-center text-[#D4A24C] shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="font-display text-sm md:text-base font-bold tracking-wide text-[#F3F4F6] truncate">
                Wayfinder Chronicle
              </div>
              <div className="hidden lg:block text-[11px] text-[#9CA3AF] truncate max-w-[260px]">
                {activeSlotName ? `Active · ${activeSlotName}` : 'Pathfinder 2e Remastered'}
              </div>
            </div>
          </button>

          {/* Zone 2: Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'text-[#E5B85C] bg-[#D4A24C]/10'
                      : 'text-[#B4BAC6] hover:text-[#F3F4F6] hover:bg-white/5'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install App (when eligible) + Quiet Utility Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={toggleDmMode}
              aria-pressed={dmMode}
              title={
                dmMode
                  ? 'DM Mode is ON: hidden info is shown dimmed. Tap to hide it again.'
                  : 'Turn on DM Mode to see hidden info (future chapters, true enemy stats, secret rolls, hidden map areas)'
              }
              className={`inline-flex items-center gap-1.5 px-2 py-1 md:px-3 md:py-2 min-h-[32px] md:min-h-[40px] rounded-md border text-xs md:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                dmMode
                  ? 'bg-[#A78BFA]/20 border-[#A78BFA]/70 text-[#DDD6FE]'
                  : 'bg-transparent border-white/15 text-[#9CA3AF] hover:text-[#F3F4F6] hover:border-white/30'
              }`}
            >
              {dmMode ? <Eye className="w-3.5 h-3.5 md:w-4 md:h-4" /> : <EyeOff className="w-3.5 h-3.5 md:w-4 md:h-4" />}
              <span className="hidden sm:inline">{dmMode ? 'DM Mode On' : 'DM Mode'}</span>
              <span className="sm:hidden">DM</span>
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md border border-white/15 bg-white/5 hover:bg-white/10 hover:border-[#D4A24C]/50 text-[#D1D5DB] hover:text-[#F3F4F6] text-xs md:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#D4A24C]" />
              <span>Import Hero</span>
            </button>
          </div>
        </div>
      </header>

      {/* Phone-First Fixed Bottom Thumb Tab Bar (hidden during active Session/Arena to maximize playfield) */}
      {!hideMobileBottomNav && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-[#11141B]/95 backdrop-blur-md px-1 grid grid-flow-col auto-cols-fr"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 h-14 transition-colors ${
                  active ? 'text-[#E5B85C]' : 'text-[#9CA3AF]'
                }`}
              >
                {item.icon}
                <span className="text-[11px] font-medium leading-none">{item.mobileLabel}</span>
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
};
