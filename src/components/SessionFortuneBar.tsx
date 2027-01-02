import { canUseFeysFortune } from '../lib/campaigns/sessionFortune';
import type { SessionRunnerViewContext } from './SessionRunner';

/** Scenes whose skill checks read the readied fortune. In a fight it is an action on the character's own turn. */
const SCENES = new Set(['exploration', 'hub', 'conversation', 'influence', 'infiltration', 'chase']);

/** Lets a player declare Fey's Fortune before the character's next skill check. */
export function SessionFortuneBar({ context }: { context: SessionRunnerViewContext }) {
  const { currentNode, liveParty, readiedFortune, setReadiedFortune } = context;
  const owners = liveParty.filter(canUseFeysFortune);
  if (!owners.length || !SCENES.has(currentNode.type)) return null;
  return <div className="flex flex-wrap gap-2">
    {owners.map((pc) => {
      const ready = readiedFortune === pc.id;
      return <button key={pc.id} type="button" aria-pressed={ready} onClick={() => setReadiedFortune(ready ? undefined : pc.id)}
        className={`min-h-[36px] px-3 rounded-md border text-xs font-semibold cursor-pointer ${ready ? 'bg-[#D4A24C] text-[#11141B] border-[#D4A24C]' : 'bg-white/5 text-[#F3F4F6] border-white/20'}`}>
        {ready ? `Fey's Fortune ready: ${pc.name} rolls the next skill check twice` : `Fey's Fortune: roll ${pc.name}'s next skill check twice`}
      </button>;
    })}
  </div>;
}
