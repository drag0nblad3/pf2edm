import {Package} from 'lucide-react';
import type {SessionRunnerViewContext} from './SessionRunner';

export function SessionRecoveredLoot({context,spentLoot}:{context:SessionRunnerViewContext;spentLoot:ReadonlySet<string>}){
 const {lootFound,longPressProps,party,setLootFound}=context;
 return (<>
          {lootFound.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-xs font-semibold text-[#E5B85C] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" /> Recovered Expedition Loot
              </div>
              {lootFound.map((item) => (
                <div
                  key={item.id}
                  {...longPressProps(() => ({
                    title: item.name,
                    subtitle: 'Recovered Expedition Loot',
                    badge: `${item.gpValue} gp`,
                    accent: 'gold',
                    stats: [
                      { label: 'Value', value: `${item.gpValue} gp` },
                      {
                        label: 'Assigned To',
                        value: party.find((p) => p.id === item.assignedToPcId)?.name ?? 'Unassigned',
                      },
                    ],
                    sections: [{ heading: 'Description', body: item.description }],
                  }))}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#11141B] px-3 py-2 rounded"
                >
                  <span>
                    <strong className="text-[#F3F4F6]">{item.name}</strong> ({item.gpValue} gp) — <span className="text-[#9CA3AF]">{item.description}</span>
                  </span>
                  {item.delivered?<span className="text-[#62C38E]">Went to {party.find(p=>p.id===item.assignedToPcId)?.name??'the party'}</span>:<select
                    value={item.assignedToPcId}
                    disabled={spentLoot.has(item.id)} title={spentLoot.has(item.id)?'Partly used supplies remain with their current owner until debrief':undefined}
                    onChange={(e) =>
                      setLootFound((prev) =>
                        prev.map(l=>l.id===item.id&&!spentLoot.has(l.id)?{...l,assignedToPcId:e.target.value}:l)
                      )
                    }
                    className="px-2 py-1 rounded bg-[#1A1F2B] border border-white/15 text-[#E5B85C]"
                  >
                    {party.map((p) => (
                      <option key={p.id} value={p.id}>Claimed by {p.name}</option>
                    ))}
                  </select>}
                </div>
              ))}
            </div>
          )}

 </>);
}
