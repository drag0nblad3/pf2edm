import {constructClimbSpeed} from '../lib/rules/integration/constructCompanion';
import {reviewedSwimSpeed} from '../lib/rules/combat/waterMovement';
import {ancestryFlight} from '../lib/rules/combat/ancestryFlight';
import {movementAllowanceFt,reviewedFlySpeed} from '../lib/rules/combat/reachability';
import type {Combatant} from '../types/pf2e';
import {isWarpedMove,warpStepSpeed} from '../lib/rules/combat/warpStep';
import {horizontalLeapDistance} from '../lib/rules/combat/jumping';
/** Player-facing movement and skill descriptions. No rule settlement. */
export function tacticalActionDescriptions(activeCombatant:Combatant|undefined,combatants:readonly Combatant[]=[],nowSeconds?:number){
  // The distance a Stride really has now, with every bonus and penalty.
  const allowance=(mode:'stride'|'sneak')=>activeCombatant?movementAllowanceFt(activeCombatant,combatants,mode,undefined,5,nowSeconds):mode==='sneak'?10:25;

  const movementActions: Array<{
    mode: 'stride' | 'step' | 'tumble' | 'climb' | 'fly' | 'crawl' | 'leap' | 'quick_jump' | 'long_jump' | 'swim' | 'sneak';
    label: string;
    shortDesc: string;
    rules: string;
  }> = [
    {
      mode: 'stride',
      label: 'Stride',
      shortDesc: activeCombatant&&isWarpedMove(activeCombatant,'stride')?`${activeCombatant.speedFt+warpStepSpeed(activeCombatant.conditions).reduce((best,m)=>Math.max(best,m.value),0)} ft · Warp Step (free)`:`${allowance('stride')} ft`,
      rules: `Move up to your Speed (${allowance('stride')} ft). Difficult terrain and +2.5 ft step-ups cost 10 ft per square. Triggers Reactive Strike if leaving a threatened square.`,
    },
    {
      mode: 'step',
      label: 'Step',
      shortDesc: '5 ft Safe',
      rules: 'Carefully move 5 feet into an open square without triggering reactions such as Reactive Strike. Cannot Step into difficult terrain.',
    },
    {
      mode: 'sneak',
      label: 'Sneak',
      shortDesc: `${allowance('sneak')} ft · Stealth`,
      rules: 'Stride up to half your Speed. Against each creature you were hidden from or undetected by, the GM rolls Stealth in secret: with cover or concealment at the end, success keeps you undetected, failure leaves you hidden; otherwise you become observed. Any other move except Step reveals you.',
    },
    {
      mode: 'crawl',
      label: 'Crawl',
      shortDesc: 'Prone · speed-based',
      rules: 'While prone with Speed at least 10 feet, move 5 feet (or farther with Nimble Crawl or Skitter). Remain prone. This can leave an occupied space so you can stand on a later action. Triggers movement reactions.',
    },
    {
      mode: 'tumble',
      label: 'Tumble',
      shortDesc: 'Acrobatics',
      rules: 'Stride up to your Speed and attempt an Acrobatics check vs an enemy’s Reflex DC to move through their space. On a failure, movement ends and triggers reactions.',
    },
    {
      mode: 'climb',
      label: 'Climb',
      shortDesc: activeCombatant&&constructClimbSpeed(activeCombatant)!==undefined?constructClimbSpeed(activeCombatant)+' ft':'Scale +7.5ft',
      rules: activeCombatant&&constructClimbSpeed(activeCombatant)!==undefined?'Use your climb Speed to ascend or descend ordinary climbable surfaces without an Athletics check.':'Scale steep ledges or +7.5 ft elevation drops using Athletics.',
    },
    {
      mode:'leap',label:'Leap',shortDesc:activeCombatant?horizontalLeapDistance(activeCombatant)+' ft':'Horizontal',rules:'Jump horizontally in a straight line without an Athletics check. This board supports level-ground trajectories.'
    },
    {mode:'swim',label:'Swim',shortDesc:activeCombatant&&reviewedSwimSpeed(activeCombatant)!==undefined?reviewedSwimSpeed(activeCombatant)+' ft · water':'Calm water · 1 action',rules:activeCombatant&&reviewedSwimSpeed(activeCombatant)!==undefined?'Use your swim Speed to move through water without an Athletics check.':'Move through calm water with automatic critical success. Quick Swim increases the distance; legendary Quick Swim grants a swim Speed equal to land Speed.'},
    {mode:'long_jump',label:'Long Jump',shortDesc:'Run + Leap · 2 actions',rules:'Stride at least 10 feet, then make an Athletics DC 15 check for a horizontal leap in the same direction. Select a landing; the board uses a straight two-square run-up.'},
    {mode:'quick_jump',label:'Quick Jump',shortDesc:'Long Jump · 1 action',rules:'Long Jump without a running start. Athletics DC 15; distance depends on result. Critical failure lands Prone.'},
    {
      mode: 'fly',
      label: activeCombatant&&ancestryFlight(activeCombatant)?.name||'Fly',
      shortDesc: activeCombatant&&reviewedFlySpeed(activeCombatant)!==undefined?reviewedFlySpeed(activeCombatant)+(ancestryFlight(activeCombatant)?' ft · once per round':' ft · airborne'):'Unavailable',
      rules: activeCombatant&&ancestryFlight(activeCombatant)?'Fly over difficult terrain once per round. Land on solid ground. Only level routes without hazards are supported.':'Move through the air ignoring ground difficult terrain, hazards, and elevation step-ups.',
    },
  ];

  const tacticalSkillInfos: Record<
    'recall' | 'hide' | 'seek' | 'demoralize' | 'trip' | 'shove' | 'reposition' | 'grapple' | 'disarm' | 'feint' | 'overextending_feint' | 'escape' | 'aid' | 'one_for_all' | 'enjoy_the_show' | 'take_cover' | 'regrip',
    { title: string; subtitle: string; body: string }
  > = {
    recall: {
      title: 'Recall Knowledge (1◆)',
      subtitle: 'Secret Check · PFS Organized Play Rules',
      body: 'Choose a specific question (Lowest/Highest Save, Weaknesses, Resistances/Immunities, Special Abilities, Armor/AC, Attacks, or Speed/Senses) and roll a secret Knowledge or Lore check (-2 Unspecific / -5 Specific Lore). Critical Success answers 2 questions. Repeat checks escalate (+0 → +2 → +5 → +10); a failed PC cannot retry on the same foe.',
    },
    hide: {
      title: 'Hide (1◆)',
      subtitle: 'Secret Stealth vs Enemy Perception DC',
      body: 'Attempt to become Hidden while behind cover or concealed. Hidden targets require a DC 11 flat check to target and make foes Off-Guard against your next attack.',
    },
    seek: {
      title: 'Seek (1◆)',
      subtitle: 'Secret Perception Check',
      body: 'Scan the area for Hidden or Undetected foes, hazards, or concealed details.',
    },
    demoralize: {
      title: 'Demoralize (1◆)',
      subtitle: 'Intimidation vs Target Will DC (30 ft)',
      body: 'Success: Target becomes Frightened 1 (-1 status penalty to all checks & AC). Critical Success: Frightened 2. Target becomes temporarily immune to your Demoralize for 10 minutes.',
    },
    trip: {
      title: 'Trip (1◆)',
      subtitle: 'Athletics vs Target Reflex DC (Attack · MAP)',
      body: 'Success: Target falls Prone (-2 circ attacks, Off-Guard, must spend 1◆ to Stand). Crit Success: +1d6 bludgeoning. Crit Failure: You fall Prone!',
    },
    shove: {
      title: 'Shove (1◆)',
      subtitle: 'Athletics vs Target Fortitude DC (Attack · MAP)',
      body: 'Push a foe 5 ft away (10 ft on Crit Success), triggering hazards or ledge falls. Crit Failure: You fall Prone!',
    },
    reposition:{title:'Reposition (1◆)',subtitle:'Athletics vs Target Fortitude DC (Attack · MAP)',body:'Choose a legal destination. Success moves the target up to 5 ft along the route; critical success up to 10 ft. The target must remain within reach and avoid obstacles. Critical failure lets the target move you.'},
    grapple: {
      title: 'Grapple (1◆)',
      subtitle: 'Athletics vs Target Fortitude DC (Attack · MAP)',
      body: 'Success: Target is Grabbed (Off-Guard & Immobilized). Crit Success: Restrained. Crit Failure: You become Off-Guard!',
    },
    disarm: {
      title: 'Disarm (1◆)',
      subtitle: 'Athletics vs Target Reflex DC (Attack · MAP)',
      body: 'Remastered Disarm: Success inflicts Disarmed (-2 circ to weapon attacks until 1◆ Interact regrip, and +2 to further Disarms). Crit Success: Disarmed & Off-Guard. Crit Failure: You become Off-Guard!',
    },
    feint: {
      title: 'Feint (1◆)',
      subtitle: 'Deception vs Target Perception DC (Melee)',
      body: 'Success: Target is Off-Guard (-2 AC) against your next melee Strike. Crit Success: Off-Guard until end of next turn. Crit Failure: You become Off-Guard!',
    },
    enjoy_the_show: {
      title:'Enjoy the Show (1◆)',subtitle:'Perform vs Will DC · one foe within 30 ft · bravado',body:'Critical success: -2 circumstance to its attacks against creatures other than you until the end of its next turn. Success: -1. Critical failure: +1 circumstance to its attacks against you.',
    },
    one_for_all: {
      title:'One for All (1◆)',subtitle:'Designate an ally within 30 ft · prepares Aid',body:'Counts as preparing to Aid that ally. When you Aid it, you can roll Diplomacy instead of the usual check, and the Aid gains bravado (panache on a success or failure).',
    },
    overextending_feint: {
      title:'Overextending / Goading Feint (1◆)',subtitle:'Deception vs Perception DC · Alternate Feint',body:'Success: target takes -2 circumstance to its next attack against you before the end of its next turn. Critical success: penalty applies to all those attacks. Replaces normal successful Feint effects.'
    },
    escape: {
      title: 'Escape (1◆)',
      subtitle: 'Athletics or Acrobatics vs Grappler DC (Attack · MAP)',
      body: 'Break free of a restraint or escapable Speed penalty. Crit Failure: You cannot attempt Escape again this turn.',
    },
    aid: {
      title: 'Aid Ally (1◆)',
      subtitle: 'Remastered DC 15 · Grants +1/+2/+3/+4 Circ',
      body: 'Roll against DC 15 to assist an ally’s next Strike or maneuver (+1 circumstance bonus on Success, +2/+3/+4 on Critical Success).',
    },
    take_cover: {
      title: 'Take Cover (1◆)',
      subtitle: 'Defensive Stance · +4 Circ AC',
      body: 'Press behind cover to gain Greater Cover (+4 circumstance bonus to AC) until you move or strike.',
    },
    regrip: {
      title: 'Interact · Regrip (1◆)',
      subtitle: 'Clears Disarmed (-2 Attack Penalty)',
      body: 'Adjust your grip on a loosened weapon to immediately remove the Disarmed condition.',
    },
  };

  return {movementActions,tacticalSkillInfos};
}
