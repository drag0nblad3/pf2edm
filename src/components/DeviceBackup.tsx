import React from 'react';
import { HardDriveDownload, HardDriveUpload } from 'lucide-react';

export interface DeviceBackupControls {
  notice?: string;
  onExport: () => void;
  onImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

const KEY = 'inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#F3F4F6] cursor-pointer';

/** Saves or restores everything on this device: all playthroughs and expeditions in progress. */
export function DeviceBackup({ backup }: { backup: DeviceBackupControls }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={backup.onExport} className={KEY}>
        <HardDriveDownload className="w-4 h-4 text-[#D4A24C]" />Back up all campaigns &amp; progress
      </button>
      <label className={KEY}>
        <HardDriveUpload className="w-4 h-4 text-[#D4A24C]" />Restore device backup
        <input className="hidden" type="file" accept=".json,application/json" onChange={backup.onImport} />
      </label>
      {backup.notice && <span role="status" className="text-xs text-[#E5B85C]">{backup.notice}</span>}
    </div>
  );
}
