import {useMemo} from 'react';
import type {Combatant} from '../types/pf2e';
import {hasCondition} from '../lib/rules/combat/conditionState';
import {skillFreeActionAvailable} from '../lib/rules/combat/skillActionContributions';
import {previewBasicAction,executeBasicAction,shieldRequest,standRequest,type CombatantSnapshot} from '../lib/rules/integration/basicCombatActions';
import type {GroundGeometry} from '../lib/rules/integration/groundMovement';

type Inputs={
 activeCombatant:Combatant|null|undefined;
 pendingReaction:unknown;pendingHeroReroll:unknown;battleOutcome:string;
 combatantSnapshot:CombatantSnapshot;
 setCombatantSnapshot:(update:(previous:CombatantSnapshot)=>CombatantSnapshot)=>void;
 pilotSequence:{current:number};
 setSpellshapeActive:(value:null)=>void;
 nativeRegeneration?:boolean;
 boardStrikeGeometry:()=>GroundGeometry;
};

/** Native self-condition actions share board preview and revision-safe settlement. */
export function useBoardConditionActions({activeCombatant,pendingReaction,pendingHeroReroll,battleOutcome,combatantSnapshot,setCombatantSnapshot,pilotSequence,setSpellshapeActive,nativeRegeneration,boardStrikeGeometry}:Inputs){
  const previewRaiseShield = useMemo(() => activeCombatant?.shield && !pendingReaction && !pendingHeroReroll && battleOutcome === 'active'
    ? previewBasicAction(combatantSnapshot, shieldRequest('preview:shield', activeCombatant.id),nativeRegeneration?boardStrikeGeometry():undefined) : null,
    [activeCombatant, pendingReaction, pendingHeroReroll, battleOutcome, combatantSnapshot]);
  const canRaiseShield = previewRaiseShield?.route === 'resolver' && previewRaiseShield.result.allowed;
  const raiseShield = () => {
    if (!activeCombatant || !canRaiseShield) return;
    const request = shieldRequest('board:shield:' + (++pilotSequence.current), activeCombatant.id);
    const expectedRevision = combatantSnapshot.revision;
    setSpellshapeActive(null);
    setCombatantSnapshot(previous => executeBasicAction(previous, request, expectedRevision,nativeRegeneration?boardStrikeGeometry():undefined));
  };
  const standFree=!!activeCombatant&&activeCombatant.side==='pc'&&skillFreeActionAvailable(activeCombatant,'feat:kip-up');
  const previewStand = useMemo(() => activeCombatant && hasCondition(activeCombatant,'Prone') && !pendingReaction && !pendingHeroReroll && battleOutcome==='active'
    ? previewBasicAction(combatantSnapshot,standRequest('preview:stand',activeCombatant.id,standFree),nativeRegeneration||standFree?boardStrikeGeometry():undefined) : null,
    [activeCombatant,pendingReaction,pendingHeroReroll,battleOutcome,combatantSnapshot,standFree]);
  const canStand = previewStand?.route==='resolver' && previewStand.result.allowed;
  const stand = () => {
    if(!activeCombatant||!canStand)return;
    const request=standRequest('board:stand:'+(++pilotSequence.current),activeCombatant.id,standFree);
    const expectedRevision=combatantSnapshot.revision;
    setSpellshapeActive(null);
    setCombatantSnapshot(previous=>executeBasicAction(previous,request,expectedRevision,nativeRegeneration||standFree?boardStrikeGeometry():undefined));
  };
  return {canRaiseShield,raiseShield,canStand,standFree,stand};
}
