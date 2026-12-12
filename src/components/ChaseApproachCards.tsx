import type {CharacterSheet,ChaseObstacle} from '../types/pf2e';
import type {ChaseApproach,infiltrationApproachCheck} from '../lib/campaigns/infiltrationSkillChecks';
import {formatMod} from '../lib/pf2eRules';
import {useInspect} from './InspectOverlay';

interface Props{
 currentObstacle:ChaseObstacle;
 approachCheck:(approach:ChaseApproach)=>ReturnType<typeof infiltrationApproachCheck>;
 handleAttempt:(actor:CharacterSheet,approach:ChaseApproach)=>void;
 isAutoBest:boolean;
}
/** Present the currently legal approach cards; the parent still owns all
 * chase actions, dice, Hero Points, checkpoint and progress. */
export function ChaseApproachCards({currentObstacle,approachCheck,handleAttempt,isAutoBest}:Props){
 const {longPressProps}=useInspect();
 return (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
    {currentObstacle.approaches.map((ap) => {
      const check=approachCheck(ap),actor=check?.actor;
      if(!check||!actor)return <div key={ap.id} className="rounded-lg border border-white/10 p-2 text-xs opacity-60">{ap.label} · No eligible character</div>;
      return (
        <button
          key={ap.id}
          type="button"
          {...longPressProps(() => ({
            title: ap.label,
            subtitle: `Chase Approach · ${currentObstacle.title}`,
            badge: `${formatMod(check.modifier)} vs DC ${ap.dc}`,
            accent: 'gold',
            stats: [
              { label: 'Agent', value: actor.name },
              { label: 'Skill', value: `${check.label} ${formatMod(check.modifier)}` },
              { label: 'Target DC', value: `${ap.dc}` },
            ],
            sections: [
              { heading: 'Maneuver', body: ap.flavor },
              ...(ap.ropeClimb?[{heading:'Equipment',body:ap.ropeClimb.anchor.kind==='thrown-hook'?'Accessible rope and grappling hook. Secret anchor attack before the public Athletics check.':'Accessible rope; fixed anchor on the map.'}]:[]),
              {
                heading: 'PF2e Chase Points',
                body: 'Critical Success: +2 CP · Success: +1 CP · Failure: 0 CP · Critical Failure: −1 CP (failures can use a Hero Point reroll).',
              },
            ],
          }))}
          onClick={() => handleAttempt(actor, ap)}
          className="text-left p-2.5 sm:p-3 min-h-[62px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-white/10 hover:border-[#D4A24C]/55 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
        >
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-[#F3F4F6]">{ap.label}</div>
            <p className="text-[11px] text-[#9CA3AF] leading-snug">{ap.flavor}</p>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5 text-[11px] font-mono tabular-nums">
            <span className="text-[#9CA3AF] capitalize">
              {check.label} DC {ap.dc}
            </span>
            <span className="text-[#E5B85C] font-semibold">
              {isAutoBest ? `${actor.name} · ` : ''}
              {formatMod(check.modifier)}
            </span>
          </div>
        </button>
      );
    })}
  </div>
 );
}
