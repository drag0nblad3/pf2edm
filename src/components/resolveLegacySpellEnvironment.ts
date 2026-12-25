import { Combatant, SpellEntry } from '../types/pf2e';
import { getTileElevationFt, nearestLegalAnchor } from '../lib/combatEngine';
import { asThoughtform, THOUGHTFORM_NOTE } from '../lib/rules/integration/thoughtformSummoning';
import { createSummonedMinionCombatant } from '../lib/pf2eCompanions';
import { playSfx } from '../lib/sfx';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

type Ports=Pick<TacticalBoardViewContext,"encounter"|"tileMap"|"combatants"|"turnOwner"|"setCombatants"|"setControlledUnitId"|"spawnVfx"|"focusActionAndReturn"|"showResultBanner"|"pushLog"|"setDarknessZones"|"setLightSources">;
/** Called only after the parent cast commits costs and disruption checks. True means handled. */
export function resolveLegacySpellEnvironment(ports:Ports,activeCombatant:Combatant,spell:SpellEntry,cost:1|2|3,chosenTarget:Combatant|null|undefined,chosenTile:{x:number;y:number}|null|undefined,thoughtform=false):boolean {
  const {encounter,tileMap,combatants,turnOwner,setCombatants,setControlledUnitId,spawnVfx,focusActionAndReturn,showResultBanner,pushLog,setDarknessZones,setLightSources}=ports;
    // Summon Spells
    if (spell.summonSubtype && turnOwner) {
      const anchor = chosenTile ?? (chosenTarget ? { x: chosenTarget.x, y: chosenTarget.y } : { x: activeCombatant.x, y: activeCombatant.y });
      const openPos = nearestLegalAnchor({...anchor,size:'Medium'},encounter,tileMap,combatants,4);
      if(!openPos){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'No legal space for the summoned creature.'});return true;}
      const spawnZ = getTileElevationFt(openPos.x, openPos.y, tileMap);
      const called = createSummonedMinionCombatant(
        spell.summonSubtype,
        Math.max(1, spell.rank),
        turnOwner,
        openPos.x,
        openPos.y,
        spawnZ
      );
      const summoned = thoughtform ? asThoughtform(called) : called;
      setCombatants((prev) => [...prev, summoned]);
      setControlledUnitId(summoned.id);
      spawnVfx(
        {
          kind: 'buff_aura',
          fromX: openPos.x,
          fromY: openPos.y,
          toX: openPos.x,
          toY: openPos.y,
          color: '#A78BFA',
          secondaryColor: '#EDE9FE',
        },
        860
      );
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, openPos], 950);
      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: `${spell.name} (${cost}◆)`,
        headline: `Summoned ${summoned.name}!`,
        highlightValue: `${summoned.maxHp} HP`,
        detail: `Conjured with 2 immediate Minion actions! Sustain (1◆) on future turns.`,
        tone: 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `${spell.name} (${cost}◆)`,
        detail: `Conjured ${summoned.name} (HP ${summoned.maxHp}, AC ${summoned.ac}) with 2 immediate Minion actions!${thoughtform ? ' '+THOUGHTFORM_NOTE : ''} Sustain (1◆) on future turns to keep it manifested.`,
      });
      return true;
    }

    // Dynamic Light / Darkness Spells
    if (spell.lightEffect === 'darkness') {
      const tx = chosenTile?.x ?? chosenTarget?.x ?? activeCombatant.x;
      const ty = chosenTile?.y ?? chosenTarget?.y ?? activeCombatant.y;
      setDarknessZones((prev) => [
        ...prev,
        { id: `dz-${Date.now()}`, x: tx, y: ty, radiusFt: spell.areaRadiusFt ?? 20, level: 'dark' },
      ]);
      spawnVfx(
        {
          kind: 'spell_burst',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: tx,
          toY: ty,
          color: '#6366F1',
          secondaryColor: '#C4B5FD',
          radiusFt: spell.areaRadiusFt ?? 20,
        },
        860
      );
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: tx, y: ty }], 950);
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Magical Darkness Conjured',
        highlightValue: `${spell.areaRadiusFt ?? 20} ft`,
        detail: `Centered at (${tx}, ${ty}).`,
        tone: 'debuff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Conjured a ${spell.areaRadiusFt ?? 20}-ft sphere of magical Darkness centered at (${tx}, ${ty})!`,
      });
      return true;
    }
    if (spell.lightEffect && typeof spell.lightEffect === 'object') {
      setLightSources((prev) => [
        ...prev.filter((l) => l.attachedToCombatantId !== activeCombatant.id),
        {
          id: `ls-spell-${Date.now()}`,
          magical: true,
          x: activeCombatant.x,
          y: activeCombatant.y,
          brightRadiusFt: spell.lightEffect && typeof spell.lightEffect === 'object' ? spell.lightEffect.brightRadiusFt : 20,
          dimRadiusFt: spell.lightEffect && typeof spell.lightEffect === 'object' ? spell.lightEffect.dimRadiusFt : 40,
          label: `${activeCombatant.name}’s Light`,
          attachedToCombatantId: activeCombatant.id,
        },
      ]);
      spawnVfx(
        {
          kind: 'buff_aura',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: activeCombatant.x,
          toY: activeCombatant.y,
          color: '#F5C563',
          secondaryColor: '#FEF9C3',
        },
        820
      );
      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Light Orb Illuminated',
        highlightValue: '20/40 ft',
        detail: 'Sheds 20 ft bright light and 40 ft dim light around the caster.',
        tone: 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Created a glowing Light orb (20 ft bright / 40 ft dim) illuminating nearby squares!`,
      });
      return true;
    }

  return false;
}
