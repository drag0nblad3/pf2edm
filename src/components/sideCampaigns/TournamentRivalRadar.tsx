import React, { useState } from 'react';
import { BlankArtworkFrame } from './BlankArtworkFrame';
import { TournamentCrestBadge } from './SideCampaignArtFrame';
import { buildRadarPolygonPoints, RIVAL_RADAR_PROFILES } from './sideCampaignLayouts';
import {
  TOURNAMENT_RIVAL_SHEET_ORDER,
  TOURNAMENT_RIVAL_SPRITE_SHEETS,
  getRivalTeamSprites,
  useTournamentRivalSprite,
} from '../../data/tournamentRivalSpriteAtlas';

export interface RivalSquadItem {
  id: string;
  name: string;
  introducedAt: number;
  tactics: string;
  counterplay: string;
  homeland?: string;
  signatureHook?: string;
  members: Array<{
    id: string;
    name: string;
    classTheme: string;
    role: string;
    ancestry: string;
    golarionBio: string;
  }>;
}

interface TournamentRivalRadarProps {
  rivals: RivalSquadItem[];
  selectedRivalId: string;
  onSelectRival: (id: string) => void;
}

const PLAYER_BASELINE_RADAR = { offense: 80, defense: 78, mobility: 82, control: 76, spectacle: 85 };
const RADAR_AXES = ['Offense', 'Defense', 'Mobility', 'Control', 'Spectacle'] as const;

const RivalMemberSpritePortrait: React.FC<{ memberId: string; name: string }> = ({ memberId, name }) => {
  const spriteUrl = useTournamentRivalSprite(memberId);

  if (!spriteUrl) {
    return <BlankArtworkFrame variant="portrait" slotType="Portrait" title={name} />;
  }

  return (
    <div className="w-24 h-32 shrink-0 rounded-lg border border-[#D4A24C]/25 bg-gradient-to-b from-[#1D2433] via-[#131823] to-[#0B0E14] p-1 flex items-end justify-center overflow-hidden">
      <img
        src={spriteUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain object-bottom drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
      />
    </div>
  );
};

export const TournamentRivalRadar: React.FC<TournamentRivalRadarProps> = ({
  rivals,
  selectedRivalId,
  onSelectRival,
}) => {
  const [showAllSheets, setShowAllSheets] = useState(false);
  const selectedRival = rivals.find((r) => r.id === selectedRivalId) ?? rivals[0];
  const rivalRadar = RIVAL_RADAR_PROFILES[selectedRival.id] ?? PLAYER_BASELINE_RADAR;
  const teamPalette = getRivalTeamSprites(selectedRival.id)[0]?.palette;

  return (
    <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <p className="text-xs font-medium text-[#D4A24C]">Layer 3 · Rival Scouting Desk</p>
          <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">
            12 Rival Squads — 5-Axis Tactical Radar &amp; Roster Cards
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-[#9CA3AF] tabular-nums">
            Gold polygon: Your Squad · Blue polygon: {selectedRival.name}
          </p>
          <button
            type="button"
            onClick={() => setShowAllSheets((v) => !v)}
            className="px-2.5 py-1 rounded text-xs border border-[#D4A24C]/40 bg-[#D4A24C]/10 text-[#F3F4F6] hover:bg-[#D4A24C]/20 transition-colors"
          >
            {showAllSheets ? 'Hide 6 Rival Sprite Sheets' : 'View All 6 Sprite Sheets (48)'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {rivals.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onSelectRival(r.id)}
            className={`px-2.5 py-1 rounded text-xs border transition-colors ${
              r.id === selectedRival.id
                ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
            }`}
          >
            {r.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 rounded-lg border border-white/10 bg-[#0F131B] p-4 flex flex-col items-center">
          <svg
            viewBox="0 0 260 240"
            className="w-full max-w-[260px] h-auto"
            role="img"
            aria-label={`${selectedRival.name} 5-axis tactical radar`}
          >
            {[25, 50, 75, 100].map((ring) => (
              <polygon
                key={ring}
                points={buildRadarPolygonPoints(
                  { offense: ring, defense: ring, mobility: ring, control: ring, spectacle: ring },
                  130,
                  122,
                  82
                )}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
              />
            ))}
            {RADAR_AXES.map((label, i) => {
              const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
              const x2 = 130 + Math.cos(angle) * 82;
              const y2 = 122 + Math.sin(angle) * 82;
              const lx = 130 + Math.cos(angle) * 102;
              const ly = 122 + Math.sin(angle) * 102;
              return (
                <g key={label}>
                  <line x1="130" y1="122" x2={x2} y2={y2} stroke="rgba(255,255,255,0.12)" />
                  <text x={lx} y={ly + 3} textAnchor="middle" fill="#CBD5E1" fontSize="10">
                    {label}
                  </text>
                </g>
              );
            })}
            <polygon
              points={buildRadarPolygonPoints(PLAYER_BASELINE_RADAR, 130, 122, 82)}
              fill="rgba(229,184,92,0.18)"
              stroke="#E5B85C"
              strokeWidth="1.8"
            />
            <polygon
              points={buildRadarPolygonPoints(rivalRadar, 130, 122, 82)}
              fill="rgba(96,165,250,0.22)"
              stroke="#60A5FA"
              strokeWidth="2"
            />
          </svg>
          <div className="w-full border-t border-white/10 pt-3 mt-2 space-y-2 text-xs">
            <div className="flex items-center gap-2.5">
              <TournamentCrestBadge teamIdOrName={selectedRival.id} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-display font-semibold text-[#F3F4F6] truncate">{selectedRival.name}</p>
                {teamPalette && <p className="text-[11px] text-[#D4A24C] truncate">{teamPalette}</p>}
              </div>
            </div>
            <p className="text-[#CBD5E1]">
              <span className="text-[#9CA3AF]">Tactics:</span> {selectedRival.tactics}
            </p>
            <p className="text-[#CBD5E1]">
              <span className="text-[#9CA3AF]">Counterplay:</span> {selectedRival.counterplay}
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {selectedRival.members.map((member) => (
            <div key={member.id} className="rounded-lg border border-white/10 bg-[#0F131B] p-3 flex gap-3">
              <RivalMemberSpritePortrait memberId={member.id} name={member.name} />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-[#F3F4F6]">{member.name}</p>
                <p className="text-xs text-[#D4A24C]">
                  {member.classTheme} · {member.role}
                </p>
                <p className="text-[11px] text-[#9CA3AF]">{member.ancestry}</p>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">{member.golarionBio}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showAllSheets && (
        <div className="border-t border-white/10 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#D4A24C]">
              Master Rival Sprite Sheets · 6 Sheets · 12 Squads · 48 Tournament Standees
            </p>
            <p className="text-[11px] text-[#9CA3AF]">Click any squad tab above to inspect isolated transparent cutouts</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {TOURNAMENT_RIVAL_SHEET_ORDER.map((sheetId) => {
              const sheet = TOURNAMENT_RIVAL_SPRITE_SHEETS[sheetId];
              return (
                <div key={sheetId} className="rounded-lg border border-white/10 bg-[#0F131B] p-3 space-y-2">
                  <p className="text-xs font-medium text-[#F3F4F6]">{sheet.label}</p>
                  <div className="rounded overflow-hidden bg-white p-1">
                    <img
                      src={sheet.src}
                      alt={sheet.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-auto block"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

